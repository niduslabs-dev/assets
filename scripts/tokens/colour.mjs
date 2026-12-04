/**
 * Colour maths for the palette generator (`palette.mjs`): sRGB hex, OKLab and OKLCH
 * (Björn Ottosson's matrices), gamut mapping by chroma reduction, alpha
 * compositing, WCAG 2 contrast and ΔE in OKLab. No dependencies.
 */

const CHANNEL_MAX = 255;

/** sRGB transfer: encoded 0..1 to linear. */
const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
/** Linear 0..1 to encoded sRGB. */
const toGamma = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

export function parse(input) {
  if (typeof input === 'object') return input;
  const s = input.trim();
  let m = s.match(/^#([0-9a-f]{6})$/i);
  if (m) {
    const n = Number.parseInt(m[1], 16);
    return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255, a: 1 };
  }
  m = s.match(/^rgba?\(([^)]+)\)$/i);
  if (m) {
    const [r, g, b, a = 1] = m[1].split(',').map((x) => Number.parseFloat(x));
    return { r: r / 255, g: g / 255, b: b / 255, a };
  }
  if (s === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
  throw new Error(`can't parse colour ${input}`);
}

export function hex({ r, g, b }) {
  return `#${[r, g, b]
    .map((c) => Math.round(Math.min(1, Math.max(0, c)) * CHANNEL_MAX).toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()}`;
}

/** CSS text: hex when opaque, else rgba() with the channels rounded. */
export function css(colour) {
  const c = parse(colour);
  if (c.a === undefined || c.a >= 1) return hex(c);
  const ch = [c.r, c.g, c.b].map((x) => Math.round(x * CHANNEL_MAX));
  return `rgba(${ch.join(', ')}, ${Math.round(c.a * 1000) / 1000})`;
}

export function toOklab({ r, g, b }) {
  const [lr, lg, lb] = [r, g, b].map(toLinear);
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  return {
    L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  };
}

/** OKLab to linear sRGB, unclamped. */
function oklabToLinear({ L, a, b }) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

export function toOklch(colour) {
  const { L, a, b } = toOklab(parse(colour));
  const C = Math.hypot(a, b);
  let H = (Math.atan2(b, a) * 180) / Math.PI;
  if (H < 0) H += 360;
  return { L, C, H };
}

const EPS = 1e-6;
const inGamut = (lin) => lin.every((c) => c >= -EPS && c <= 1 + EPS);

/**
 * OKLCH to sRGB. Out-of-gamut colours keep L and H and lose chroma
 * (binary search), which is how CSS Color 4 maps in spirit.
 */
export function fromOklch({ L, C, H }, alpha = 1) {
  const rad = (H * Math.PI) / 180;
  const at = (c) => oklabToLinear({ L, a: c * Math.cos(rad), b: c * Math.sin(rad) });
  let lin = at(C);
  if (!inGamut(lin)) {
    let lo = 0;
    let hi = C;
    for (let i = 0; i < 30; i += 1) {
      const mid = (lo + hi) / 2;
      if (inGamut(at(mid))) lo = mid;
      else hi = mid;
    }
    lin = at(lo);
  }
  const [r, g, b] = lin.map((c) => toGamma(Math.min(1, Math.max(0, c))));
  // Round to 8-bit so every later measurement sees the colour we'd ship.
  const q = (x) => Math.round(x * CHANNEL_MAX) / CHANNEL_MAX;
  return { r: q(r), g: q(g), b: q(b), a: alpha };
}

/** `top` over an opaque `bottom`. */
export function over(top, bottom) {
  const t = parse(top);
  const u = parse(bottom);
  const a = t.a ?? 1;
  return { r: t.r * a + u.r * (1 - a), g: t.g * a + u.g * (1 - a), b: t.b * a + u.b * (1 - a), a: 1 };
}

/** Flattens a stack of colours, first is the bottom (must be opaque). */
export function stack(...layers) {
  return layers.slice(1).reduce((acc, layer) => over(layer, acc), parse(layers[0]));
}

export function luminance(colour) {
  const { r, g, b } = parse(colour);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function contrast(x, y) {
  const a = luminance(x);
  const b = luminance(y);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/** ΔE in OKLab, scaled ×100 (about 2 is the smallest difference most people see side by side). */
export function deltaE(x, y) {
  const p = toOklab(parse(x));
  const q = toOklab(parse(y));
  return 100 * Math.hypot(p.L - q.L, p.a - q.a, p.b - q.b);
}

export const fmtLch = ({ L, C, H }) => `${(L * 100).toFixed(1)}% ${C.toFixed(3)} ${H.toFixed(0)}`;
