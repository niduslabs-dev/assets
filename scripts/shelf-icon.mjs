/**
 * Shelf's icon, "the Tick": two books lean into a tick above a shelf line, the short one
 * 45° left in paper, the long one 30° right in Shelf's ochre. One geometry feeds every file:
 * the flat one-colour mark, the 16 and 32 px pixel-grid cuts, the flat favicon, and the depth
 * icon on the studio recipe (ink ground, sheen, rim, soft shadows).
 *
 * Callers pass the colours from tokens.json (`ink`, `paper`, and `accent` / `accentOnDark`,
 * Shelf's ochre light and dark); nothing here reads files.
 */

/** Ground and shading stops shared with Drop's and Keys' ink tiles. Shading, not tokens. */
const groundTop = '#2B2A33';
const groundBottom = '#0D0C11';
/** The lit side of the ochre book. Shading, not a token. */
const accentLit = '#DDB27C';
/** The plank's shading, light to dark. */
const plankMid = '#ECEBF0';
const plankDark = '#C9C8CF';
const faceBottom = '#E6E5EB';

/** Apple's tile corner in a 100-unit box. */
const corner = 22.4;

/** A number in SVG with at most two decimals, trailing zeros dropped. */
const f = (v) => v.toFixed(2).replace(/\.?0+$/, '');

/** A rounded rect standing on its bottom-centre `p`, leaning `deg` from vertical (positive leans right). */
class Book {
  constructor(p, deg, w, length, r) {
    Object.assign(this, { p, deg, w, l: length, r });
    const t = (deg * Math.PI) / 180;
    this.u = [Math.sin(t), -Math.cos(t)];
    this.n = [Math.cos(t), Math.sin(t)];
  }

  /** The point `a` across (-w/2..w/2) and `b` up (0..l). */
  pt(a, b) {
    return [this.p[0] + this.n[0] * a + this.u[0] * b, this.p[1] + this.n[1] * a + this.u[1] * b];
  }

  /** Dense outline points, for measuring. */
  outline(k = 24) {
    const pts = [];
    const hw = this.w / 2;
    const r = this.r;
    for (const [ca, cb, start] of [
      [hw - r, r, -90],
      [hw - r, this.l - r, 0],
      [-hw + r, this.l - r, 90],
      [-hw + r, r, 180],
    ]) {
      for (let i = 0; i <= k; i++) {
        const a = ((start + (90 * i) / k) * Math.PI) / 180;
        pts.push(this.pt(ca + r * Math.cos(a), cb + r * Math.sin(a)));
      }
    }
    return pts;
  }

  path() {
    const hw = this.w / 2;
    const r = this.r;
    const s = (q) => `${f(q[0])} ${f(q[1])}`;
    const a = `A${f(r)} ${f(r)} 0 0 0 `;
    const P = (x, y) => this.pt(x, y);
    return (
      `M${s(P(-hw + r, 0))}L${s(P(hw - r, 0))}${a}${s(P(hw, r))}` +
      `L${s(P(hw, this.l - r))}${a}${s(P(hw - r, this.l))}` +
      `L${s(P(-hw + r, this.l))}${a}${s(P(-hw, this.l - r))}` +
      `L${s(P(-hw, r))}${a}${s(P(-hw + r, 0))}Z`
    );
  }

  lowest() {
    return Math.max(...this.outline().map(([, y]) => y));
  }
}

const minDist = (a, b) => {
  let m = Infinity;
  for (const p of a) for (const q of b) m = Math.min(m, Math.hypot(p[0] - q[0], p[1] - q[1]));
  return m;
};

/** Places the long book, then slides the short one so both rest on one line with `gapBooks` between. */
function build({ w, r, ls, ll, gapBooks, gapShelf, shelfH, angleS = -45, angleL = 30 }) {
  const long = new Book([0, 0], angleL, w, ll, r);
  const low = long.lowest();
  const at = (x) => {
    const s = new Book([x, 0], angleS, w, ls, r);
    return new Book([x, low - s.lowest()], angleS, w, ls, r);
  };
  let lo = -200;
  let hi = 0;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (minDist(at(mid).outline(10), long.outline(10)) > gapBooks) lo = mid;
    else hi = mid;
  }
  const short = at(lo);
  const pts = [...short.outline(), ...long.outline()];
  const xs = pts.map(([x]) => x);
  const ys = pts.map(([, y]) => y);
  const shelf = [Math.min(...xs), low + gapShelf, Math.max(...xs) - Math.min(...xs), shelfH];
  const box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), shelf[1] + shelfH];
  return { short, long, shelf, box };
}

const shelfR = 8;
/** The mark in its own units: book width 42, corner 8, books 92 and 156 long. */
const { short: SHORT, long: LONG, shelf: SHELF, box: BOX } = build({
  w: 42,
  r: 8,
  ls: 92,
  ll: 156,
  gapBooks: 14,
  gapShelf: 16,
  shelfH: 22,
});

/** Fits the mark's box into a `size` square at `fillW` of its width, lifted by `lift`·size for the optical centre. */
function placed(size, fillW, lift = 0) {
  const bw = BOX[2] - BOX[0];
  const bh = BOX[3] - BOX[1];
  const k = (size * fillW) / bw;
  const tx = size / 2 - (BOX[0] + bw / 2) * k;
  const ty = size / 2 - (BOX[1] + bh / 2) * k - lift * size;
  return { tr: `translate(${f(tx)} ${f(ty)}) scale(${k.toFixed(5)})`, k };
}

const shelfRect = (fill) => {
  const [x, y, w, h] = SHELF;
  return `<rect fill="${fill}" x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="${f(shelfR)}"/>`;
};

const flatGlyph = (ink, acc) => `<path fill="${ink}" d="${SHORT.path()}"/><path fill="${acc}" d="${LONG.path()}"/>` + shelfRect(ink);

const svg = (size, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${body}</svg>`;

/** The one-colour mark on a 256 canvas, black, for themed and tinted icons, monochrome web and print. */
export function shelfMark() {
  return svg(256, `<title>Shelf</title><g transform="${placed(256, 0.8, 0.01).tr}">${flatGlyph('#000', '#000')}</g>`) + '\n';
}

/** The 16 px cut: whole-pixel shelf, a clear row above it, books about 2 px thick. */
function glyph16(ink, acc) {
  const s = new Book([5.6, 10.0], -45, 2.2, 4.6, 0.6);
  const l = new Book([9.9, 10.0], 30, 2.2, 7.6, 0.6);
  return `<path fill="${ink}" d="${s.path()}"/><path fill="${acc}" d="${l.path()}"/><rect fill="${ink}" x="3" y="11" width="10" height="1" rx="0.5"/>`;
}

function glyph32(ink, acc) {
  const s = new Book([10.9, 20.0], -45, 4.0, 9.6, 1.2);
  const l = new Book([19.4, 20.0], 30, 4.0, 15.6, 1.2);
  return `<path fill="${ink}" d="${s.path()}"/><path fill="${acc}" d="${l.path()}"/><rect fill="${ink}" x="7" y="22" width="18" height="2" rx="1"/>`;
}

/** The small cuts, drawn on their own pixel grids: tile 14 at 1,1 (16) or 26 at 3,3 (32). */
export function shelfSmallIcon({ ink, paper, accentOnDark }, canvas) {
  const [tile, rx, glyph] = canvas === 16 ? [14, 3.136, glyph16] : [26, 5.824, glyph32];
  const o = (canvas - tile) / 2;
  const sh = canvas === 16 ? 0.25 : 0.5;
  const body =
    `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${groundTop}"/><stop offset="1" stop-color="${ink}"/></linearGradient>` +
    `<filter id="s" x="-20%" y="-20%" width="140%" height="150%"><feGaussianBlur stdDeviation="${sh}"/></filter></defs>` +
    `<rect x="${f(o)}" y="${f(o + sh)}" width="${tile}" height="${tile}" rx="${rx}" fill="#000" opacity="0.3" filter="url(#s)"/>` +
    `<rect x="${f(o)}" y="${f(o)}" width="${tile}" height="${tile}" rx="${rx}" fill="url(#g)"/>` +
    glyph(paper, accentOnDark) +
    `<rect x="${f(o + 0.5)}" y="${f(o + 0.5)}" width="${tile - 1}" height="${tile - 1}" rx="${f(rx - 0.5)}" fill="none" stroke="#FFFFFF" stroke-opacity="0.15"/>`;
  return svg(canvas, body);
}

/** favicon.svg: the flat 32 cut with no blur, and a faint rim only when the OS is dark. */
export function shelfFavicon({ ink, paper, accentOnDark }) {
  return svg(
    32,
    '<style>.r{stroke:#FFFFFF;stroke-opacity:0}@media (prefers-color-scheme:dark){.r{stroke-opacity:.22}}</style>' +
      `<rect x="1" y="1" width="30" height="30" rx="6.72" fill="${ink}"/>` +
      glyph32(paper, accentOnDark) +
      '<rect class="r" x="1.5" y="1.5" width="29" height="29" rx="6.2" fill="none"/>',
  );
}

/** The .ico's 48 frame: the full mark, flat, on the tile. */
export function shelfFlat48({ ink, paper, accentOnDark }) {
  return svg(
    48,
    `<rect x="1" y="1" width="46" height="46" rx="10.3" fill="${ink}"/><g transform="translate(1 1) scale(${(46 / 48).toFixed(5)})"><g transform="${placed(48, 0.62, 0.01).tr}">${flatGlyph(paper, accentOnDark)}</g></g>`,
  );
}

const edge = (b, side, t0, t1) => {
  const a = b.pt(side * (b.w / 2 - 6), b.l * t0);
  const c = b.pt(side * (b.w / 2 - 6), b.l * t1);
  return `M${f(a[0])} ${f(a[1])}L${f(c[0])} ${f(c[1])}`;
};

/** A short highlight across the top end of a book (the end that faces the light). */
const edgeCap = (b) => {
  const a = b.pt(-b.w / 2 + 9, b.l - 5);
  const c = b.pt(b.w / 2 - 9, b.l - 5);
  return `M${f(a[0])} ${f(a[1])}L${f(c[0])} ${f(c[1])}`;
};

/** The depth art in a 100-unit box. `square`: full-bleed ground with no tile clip or rim (apple-touch, maskable). */
function depthArt({ ink, paper, accent, accentOnDark }, { square = false, glyphFill = 0.64 } = {}) {
  const { tr, k } = placed(100, glyphFill, 0.015);
  const [sx, sy, sw, shh] = SHELF;
  const clip = square ? '' : ' clip-path="url(#sq)"';
  const defs =
    '<defs>' +
    `<linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${groundTop}"/><stop offset="0.55" stop-color="${ink}"/><stop offset="1" stop-color="${groundBottom}"/></linearGradient>` +
    '<linearGradient id="sheen" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0.14"/><stop offset="0.52" stop-color="#FFFFFF" stop-opacity="0"/></linearGradient>' +
    `<linearGradient id="face" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="${faceBottom}"/></linearGradient>` +
    `<radialGradient id="acc" cx="0.36" cy="0.3" r="0.85"><stop offset="0" stop-color="${accentLit}"/><stop offset="0.5" stop-color="${accentOnDark}"/><stop offset="1" stop-color="${accent}"/></radialGradient>` +
    `<linearGradient id="plank" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="0.5" stop-color="${plankMid}"/><stop offset="1" stop-color="${plankDark}"/></linearGradient>` +
    '<filter id="b2" x="-30%" y="-30%" width="160%" height="170%"><feGaussianBlur stdDeviation="2.2"/></filter>' +
    '<filter id="b1" x="-30%" y="-30%" width="160%" height="170%"><feGaussianBlur stdDeviation="1"/></filter>' +
    '<filter id="b05" x="-30%" y="-30%" width="160%" height="170%"><feGaussianBlur stdDeviation="0.6"/></filter>' +
    `<clipPath id="sq"><rect width="100" height="100" rx="${corner}"/></clipPath>` +
    '</defs>';
  let g =
    `<g${clip}><rect width="100" height="100" fill="url(#g)"/><rect width="100" height="100" fill="url(#sheen)"/>` +
    `<g transform="${tr}">` +
    // Object shadows, down and right from the one top-left light.
    `<g transform="translate(${f(1.2 / k)} ${f(2.6 / k)})" opacity="0.5" filter="url(#b2)" fill="#000">` +
    `<path d="${SHORT.path()}"/><path d="${LONG.path()}"/><rect x="${f(sx)}" y="${f(sy)}" width="${f(sw)}" height="${f(shh)}" rx="${f(shelfR)}"/></g>` +
    `<rect x="${f(sx)}" y="${f(sy)}" width="${f(sw)}" height="${f(shh)}" rx="${f(shelfR)}" fill="url(#plank)"/>` +
    `<rect x="${f(sx + 8)}" y="${f(sy + 3)}" width="${f(sw - 16)}" height="${f(shh * 0.3)}" rx="${f(shh * 0.15)}" fill="#FFFFFF" opacity="0.7"/>` +
    `<path d="${SHORT.path()}" fill="url(#face)"/>` +
    `<path d="${LONG.path()}" fill="url(#acc)"/>` +
    `<path d="${edge(LONG, -1, 0.42, 0.9)}" stroke="#FFFFFF" stroke-opacity="0.6" stroke-width="3.2" stroke-linecap="round" filter="url(#b05)"/>` +
    `<path d="${edgeCap(SHORT)}" stroke="#FFFFFF" stroke-opacity="0.8" stroke-width="3.2" stroke-linecap="round" filter="url(#b05)"/>` +
    '</g>';
  if (!square) {
    g += '<rect x="0.6" y="0.6" width="98.8" height="98.8" rx="22" fill="none" stroke="#FFFFFF" stroke-opacity="0.14" stroke-width="1.2"/>';
  }
  return defs + g + '</g>';
}

/**
 * The web icons, drawn in a 1024 canvas: `any` is the rounded tile filling the canvas
 * (192/512), `touch` a full-bleed square iOS rounds itself, `maskable` a full-bleed square
 * with the mark inside the safe circle.
 */
export function shelfWebIcon(colors, kind) {
  const opts = { any: {}, touch: { square: true, glyphFill: 0.6 }, maskable: { square: true, glyphFill: 0.56 } }[kind];
  return svg(1024, `<g transform="scale(10.24)">${depthArt(colors, opts)}</g>`);
}

/** The depth icon on Apple's 1024 grid (824 tile, soft shadow in the margin). */
export function shelfIcon(colors) {
  return svg(
    1024,
    '<filter id="shadow" x="-20%" y="-20%" width="140%" height="150%"><feGaussianBlur stdDeviation="14"/></filter>' +
      '<rect x="100" y="112" width="824" height="824" rx="184.576" fill="#000" opacity="0.32" filter="url(#shadow)"/>' +
      `<g transform="translate(100 100) scale(8.24)">${depthArt(colors)}</g>`,
  );
}
