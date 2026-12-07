/**
 * Splito's app icon, "Split coin": two half discs, flat sides facing, slid apart and offset
 * vertically, white on the left and lilac on the right, on Splito's purple ground. Dark mode
 * puts the halves in the caller's dark colours (night lilac and lilac) on the caller's dark ground
 * (Splito's dark page background), flat under the studio's subtle sheen.
 *
 * One geometry (the mark on a 256 grid) feeds every file: the flat one-colour mark, the depth
 * icon on Apple's 1024 grid (light and dark; every small size is this icon scaled down), the flat layers
 * and the Icon Composer `.icon` for iOS, the iOS PNG fallbacks, Android's adaptive layers and
 * themed-icon layer, and the Play Store 512.
 *
 * Callers pass the colours from tokens.json; nothing here reads files:
 * `{ purple, lilac, white, dark: { ground, left, right } }`.
 */

/**
 * The mark on its 256 grid: disc radius, gap between the flat sides, vertical offset of each
 * half from the centre, and the fillet on the flat side's corners.
 */
const MARK = { R: 92, gap: 26, dy: 14, fillet: 12 };

/** The mark's height as a share of the visible tile, on every platform. */
const HEIGHT_SHARE = 0.6;

/** Apple's tile corner in a 100-unit box. */
const CORNER = 22.4;

/** The face gradients' tint toward the purple, and the lilac face's lift toward white. Shading, not tokens. */
const SHADE = { whiteFace: 0.1, lilacLift: 0.22, lilacFace: 0.14 };

/** A number in SVG: three decimals at most, no trailing zeros. */
const f = (x) => {
  const s = x.toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
  return s === '-0' ? '0' : s;
};

/** Mixes two #RRGGBB colours, `t` of the way from `a` to `b`. */
function mix(a, b, t) {
  const p = (c, i) => parseInt(c.slice(1 + 2 * i, 3 + 2 * i), 16);
  let out = '#';
  for (let i = 0; i < 3; i++) {
    const v = p(a, i) + (p(b, i) - p(a, i)) * t;
    out += roundHalfEven(v).toString(16).toUpperCase().padStart(2, '0');
  }
  return out;
}

/** Rounds to the nearest integer, ties to even (as the step-2 drawing did). */
function roundHalfEven(v) {
  const r = Math.round(v);
  return Math.abs(v % 1) === 0.5 && r % 2 !== 0 ? r - 1 : r;
}

/** Half disc, flat edge on x=cx, round side left (side -1) or right (+1), its flat-edge corners filleted by fl. */
function halfDisc(cx, cy, R, fl, side) {
  const sw = side < 0 ? 0 : 1;
  if (fl <= 0) return `M${f(cx)} ${f(cy - R)} A${f(R)} ${f(R)} 0 0 ${sw} ${f(cx)} ${f(cy + R)} Z`;
  const d = Math.sqrt((R - fl) ** 2 - fl ** 2);
  const fx = cx + side * fl;
  const k = R / (R - fl);
  const tx = cx + (fx - cx) * k;
  return (
    `M${f(cx)} ${f(cy - d)} A${f(fl)} ${f(fl)} 0 0 ${sw} ${f(tx)} ${f(cy - d * k)} ` +
    `A${f(R)} ${f(R)} 0 0 ${sw} ${f(tx)} ${f(cy + d * k)} A${f(fl)} ${f(fl)} 0 0 ${sw} ${f(cx)} ${f(cy + d)} Z`
  );
}

const LEFT = halfDisc(128 - MARK.gap / 2, 128 - MARK.dy, MARK.R, MARK.fillet, -1);
const RIGHT = halfDisc(128 + MARK.gap / 2, 128 + MARK.dy, MARK.R, MARK.fillet, 1);
const MARK_H = 2 * (MARK.dy + MARK.R);

/** The transform that centres the mark on (cx, cy) at the given height, and its scale. */
function place(cx, cy, height) {
  const k = height / MARK_H;
  return [`translate(${f(cx)} ${f(cy)}) scale(${f(k)}) translate(-128 -128)`, k];
}

const svg = (w, h, body, vb = `0 0 ${w} ${h}`) =>
  `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="${vb}">${body}</svg>\n`;

const halves = (tr, a, b, extraB = '') =>
  `<g transform="${tr}"><path d="${LEFT}" fill="${a}"/><path d="${RIGHT}" fill="${b}"${extraB}/></g>`;

/** A flat ground (top, middle and bottom stops all one colour), optionally under the studio's faint white sheen. */
const flatGround = (colour, sheen = true) => ({ stops: [colour, colour, colour], sheen });

/** The light ground: Splito's brand purple, flat, under the sheen. */
const lightGround = (c) => flatGround(c.purple);

/** The dark ground: the caller's dark colour, flat, under the sheen. */
const darkGround = (c) => flatGround(c.dark.ground);

function groundDefs(id, ground) {
  const [top, mid, bottom] = ground.stops;
  return (
    `<linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/>` +
    `<stop offset="0.55" stop-color="${mid}"/><stop offset="1" stop-color="${bottom}"/></linearGradient>` +
    `<linearGradient id="${id}sh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0.14"/>` +
    `<stop offset="0.55" stop-color="#FFFFFF" stop-opacity="0"/></linearGradient>`
  );
}

const groundRects = (id, ground, w) =>
  `<rect width="${w}" height="${w}" fill="url(#${id}g)"/>` + (ground.sheen ? `<rect width="${w}" height="${w}" fill="url(#${id}sh)"/>` : '');

/**
 * Ground, sheen and the mark with face gradients, highlight band and contact shadow, in a size × size box.
 * `halves` are the left and right colours; `ground: null` leaves the ground out (transparent).
 */
function depthArt(c, id, { ground, halves = [c.white, c.lilac], shadows = true, faces = true, size = 100, nudge = -0.5, shadow = 0.3 }) {
  const [tr, k] = place(size / 2, size / 2 + (nudge * size) / 100, size * HEIGHT_SHARE);
  const [c1, c2] = halves;
  let defs = ground ? groundDefs(id, ground) : '';
  defs +=
    `<linearGradient id="${id}f1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c1}"/>` +
    `<stop offset="1" stop-color="${mix(c1, c.purple, SHADE.whiteFace)}"/></linearGradient>` +
    `<linearGradient id="${id}f2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mix(c2, c.white, SHADE.lilacLift)}"/>` +
    `<stop offset="0.5" stop-color="${c2}"/><stop offset="1" stop-color="${mix(c2, c.purple, SHADE.lilacFace)}"/></linearGradient>` +
    `<linearGradient id="${id}hl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0.45"/>` +
    `<stop offset="0.4" stop-color="#FFFFFF" stop-opacity="0"/></linearGradient>`;
  const u = size / 100 / k;
  defs += `<filter id="${id}cs" x="-30%" y="-30%" width="160%" height="170%"><feGaussianBlur stdDeviation="${f(2 * u)}"/></filter>`;
  let g = '';
  if (shadows) {
    g += `<g transform="translate(${f(0.8 * u)} ${f(2.2 * u)})" filter="url(#${id}cs)" opacity="${shadow}"><path d="${LEFT}"/><path d="${RIGHT}"/></g>`;
  }
  g += faces
    ? `<path d="${LEFT}" fill="url(#${id}f1)"/><path d="${RIGHT}" fill="url(#${id}f2)"/>` +
      `<path d="${LEFT}" fill="url(#${id}hl)"/><path d="${RIGHT}" fill="url(#${id}hl)"/>`
    : `<path d="${LEFT}" fill="${c1}"/><path d="${RIGHT}" fill="${c2}"/>`;
  return `<defs>${defs}</defs>${ground ? groundRects(id, ground, size) : ''}<g transform="${tr}">${g}</g>`;
}

/** Apple's 1024 grid: soft tile shadow, the 824 tile at 100,100 with Apple's corner, hairline rim. */
function appleTile(id, inner, rimOpacity = 0.1) {
  return (
    `<filter id="${id}ts" x="-20%" y="-20%" width="140%" height="150%"><feGaussianBlur stdDeviation="16"/></filter>` +
    `<rect x="100" y="116" width="824" height="824" rx="184.576" fill="#000" opacity="0.30" filter="url(#${id}ts)"/>` +
    `<g transform="translate(100 100) scale(8.24)"><clipPath id="${id}clip"><rect width="100" height="100" rx="${CORNER}"/></clipPath>` +
    `<g clip-path="url(#${id}clip)">${inner}</g>` +
    `<rect x="0.6" y="0.6" width="98.8" height="98.8" rx="22" fill="none" stroke="#FFFFFF" stroke-opacity="${rimOpacity}" stroke-width="1.2"/></g>`
  );
}

/** The depth icon on Apple's 1024 grid, light mode (64 px and up). */
export const splitoIcon = (c) => svg(1024, 1024, appleTile('s', depthArt(c, 's', { ground: lightGround(c) })));

const darkHalves = (c) => [c.dark.left, c.dark.right];

/** The depth icon in dark mode: the dark halves on the dark ground, a deeper contact shadow and a brighter rim. */
export const splitoIconDark = (c) =>
  svg(1024, 1024, appleTile('n', depthArt(c, 'n', { ground: darkGround(c), halves: darkHalves(c), shadow: 0.5 }), 0.14));

/** The one-colour mark on its 256 grid: both halves one colour, the gap carries the split. */
export const splitoMark = (colour) => svg(256, 256, `<path d="${LEFT}" fill="${colour}"/><path d="${RIGHT}" fill="${colour}"/>`);

/** Where the mark sits on the iOS 1024 canvas (a hair above centre, as on the depth icon). */
const [IOS_TR] = place(512, 507, 1024 * HEIGHT_SHARE);

const layer = (d, fill) => svg(1024, 1024, `<g transform="${IOS_TR}"><path d="${d}" fill="${fill}"/></g>`);

/**
 * The flat layers on the iOS 1024 canvas, for Icon Composer: the backgrounds (light and dark,
 * for reference; the `.icon` sets its ground as a fill), and each half on transparent, with the
 * left half's dark-mode colour. The right half is lilac in both modes.
 */
export function splitoLayers(c) {
  const background = (id, ground) => svg(1024, 1024, `<defs>${groundDefs(id, ground)}</defs><rect width="1024" height="1024" fill="url(#${id}g)"/>`);
  return {
    '0-background': background('b', lightGround(c)),
    '0-background-dark': background('d', darkGround(c)),
    '1-left': layer(LEFT, c.white),
    '1-left-dark': layer(LEFT, c.dark.left),
    '2-right': layer(RIGHT, c.lilac),
  };
}

/** An Icon Composer colour: sRGB components and alpha, five decimals. */
function icColour(hex) {
  const p = (i) => (parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16) / 255).toFixed(5);
  return `srgb:${p(0)},${p(1)},${p(2)},1.00000`;
}

/**
 * The Icon Composer document (`icon.json`). The ground is the fill, solid: Splito's brand
 * purple in light, the dark ground in dark.
 * The two halves are one group of flat SVG layers with Liquid Glass, the system's specular
 * highlight and a neutral shadow; in dark the left half is filled with its dark colour. Tinted and
 * clear appearances are derived by the system from these layers.
 */
export function splitoIconComposer(c) {
  const doc = {
    'fill-specializations': [
      { value: { solid: icColour(c.purple) } },
      { appearance: 'dark', value: { solid: icColour(c.dark.ground) } },
    ],
    groups: [
      {
        layers: [
          { glass: true, 'image-name': 'right.svg', name: 'right' },
          {
            glass: true,
            'image-name': 'left.svg',
            'fill-specializations': [{ appearance: 'dark', value: { solid: icColour(c.dark.left) } }],
            name: 'left',
          },
        ],
        shadow: { kind: 'neutral', opacity: 0.5 },
        specular: true,
        translucency: { enabled: false, value: 0.5 },
      },
    ],
    'supported-platforms': { squares: ['iOS'] },
  };
  return JSON.stringify(doc, null, 2) + '\n';
}

/** The halves as the `.icon`'s layer assets: the same art as `splitoLayers`. */
export function splitoIconComposerAssets(c) {
  const l = splitoLayers(c);
  return { 'left.svg': l['1-left'], 'right.svg': l['2-right'] };
}

/**
 * The iOS PNG fallbacks (for builds without the `.icon`), 1024 full bleed:
 * light with face gradients; dark as the dark halves with face gradients on transparent (Apple's
 * asset-catalog dark icon has no ground: iOS draws its own); tinted as greyscale on black.
 */
export function splitoIosPngs(c) {
  return {
    light: svg(1024, 1024, depthArt(c, 'l', { ground: lightGround(c), shadows: false, size: 1024 })),
    dark: svg(1024, 1024, depthArt(c, 'k', { ground: null, halves: darkHalves(c), shadows: false, size: 1024 })),
    tinted: svg(1024, 1024, `<rect width="1024" height="1024" fill="#000"/>` + halves(IOS_TR, '#FFFFFF', '#A6A6A6')),
  };
}

/**
 * Android's adaptive layers on the 108 dp canvas (drawn at 4 px per dp), the mark inside the 66 dp
 * safe circle. The background is flat brand purple, no sheen (the launcher adds its own light).
 */
export function splitoAndroid(c) {
  const A = 108 * 4;
  const [tr] = place(A / 2, A / 2, 72 * 4 * HEIGHT_SHARE);
  return {
    foreground: svg(A, A, halves(tr, c.white, c.lilac)),
    background: svg(A, A, `<rect width="${A}" height="${A}" fill="${c.purple}"/>`),
    monochrome: svg(A, A, halves(tr, '#FFFFFF', '#FFFFFF')),
  };
}

/** The Play Store icon: the depth art, full square with no tile or tile shadow (Play masks it). */
export const splitoPlayIcon = (c) => svg(512, 512, depthArt(c, 'p', { ground: lightGround(c), size: 512 }));
