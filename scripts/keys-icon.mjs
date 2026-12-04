/**
 * Keys' macOS app icon: the Seal with a classic keyhole, copper wax on Keys' dark ground, on the studio's Mac
 * recipe (Apple's 1024 grid, Pane's drop shadow, Drop's faint white edge).
 *
 * Three cuts. `keysIcon` is the web icon's art (`scripts/keys-seal.svg`, a copy of keys/public/icon.svg) with its
 * lit rim removed and Apple's corner, used from 64 px up. `keysSmallIcon(32)` and `keysSmallIcon(16)` are drawn on
 * their own pixel grids: the wax silhouette in flat copper and the keyhole, no well, texture or highlights.
 *
 * Callers pass the art's SVG text; nothing here reads files.
 */

/** Apple's macOS icon grid: artwork 824 square at 100,100 in a 1024 canvas. */
export const keysGrid = { canvas: 1024, inset: 100, art: 824, corner: 0.224 };

/** Pane's drop shadow on the 1024 grid: offset down, blur, opacity. */
const shadow = { dy: 16, blur: 16, opacity: 0.3 };

/** Drop's edge on a dark tile, in the 100-unit tile: a white hairline. The 16 px cut needs it a touch stronger. */
const edge = { opacity: 0.14, opacity16: 0.16, width: 1.2 };

/** Keys' ground (the web icon's tile gradient) and the wax and keyhole colours of the copper art. */
const colour = { groundTop: '#1a1612', ground: '#0f0d0b', waxLight: '#c96c37', waxDark: '#7d3b14', hole: '#1a0903' };

/** The web icon's tile corner, as written in its art. */
const webCorner = 'rx="26"';

const f = (n) => Number(n.toFixed(2));

/** The art's contents in its 100 tile, with Apple's corner and no lit rim. */
function artBody(art) {
  const rim = /<rect[^>]*stroke="url\(#te\)"[^>]*\/>/;
  if (!rim.test(art)) throw new Error('keys-icon: lit rim not found in the art');
  if (!art.includes(webCorner)) throw new Error('keys-icon: tile corner not found in the art');
  return art
    .replace(rim, '')
    .replaceAll(webCorner, `rx="${keysGrid.corner * 100}"`)
    .replace(/^<svg[^>]*>/, '')
    .replace(/<\/svg>\s*$/, '');
}

/** The full icon on the 1024 grid, from the web icon's SVG text. */
export function keysIcon(art) {
  const { canvas, inset, art: side, corner } = keysGrid;
  const r = corner * 100;
  const w = edge.width;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${canvas}" height="${canvas}" viewBox="0 0 ${canvas} ${canvas}" role="img" aria-label="Keys">` +
    `<defs><filter id="macshadow" x="-20%" y="-20%" width="140%" height="150%"><feGaussianBlur stdDeviation="${shadow.blur}"/></filter></defs>` +
    `<rect x="${inset}" y="${inset + shadow.dy}" width="${side}" height="${side}" rx="${f(side * corner)}" fill="#000" opacity="${shadow.opacity}" filter="url(#macshadow)"/>` +
    `<g transform="translate(${inset} ${inset}) scale(${side / 100})">${artBody(art)}` +
    `<rect x="${w / 2}" y="${w / 2}" width="${100 - w}" height="${100 - w}" rx="${f(r - w / 2)}" fill="none" stroke="#fff" stroke-opacity="${edge.opacity}" stroke-width="${w}"/>` +
    `</g></svg>\n`
  );
}

/** A closed smooth path through points (Catmull-Rom as cubic Béziers). */
function smooth(points) {
  const n = points.length;
  let d = `M${f(points[0][0])} ${f(points[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`;
  }
  return `${d}Z`;
}

/** Points on the wax outline. */
const waxPoints = 40;

/** The wax outline, its wobble scaled by `k`; `lobes` 1 keeps only the big lobes. */
function wax(cx, cy, r, k, lobes) {
  const points = [];
  for (let i = 0; i < waxPoints; i++) {
    const a = (i / waxPoints) * Math.PI * 2;
    const w = 1.7 * Math.sin(5 * a + 0.4) + (lobes > 1 ? 1.1 * Math.sin(8 * a + 2.1) : 0);
    points.push([cx + (r + k * w) * Math.cos(a), cy + (r + k * w) * Math.sin(a)]);
  }
  return smooth(points);
}

/**
 * The small cuts in whole pixels of their own canvas. `tile`: inset and side (Pane's). `seal`: centre, radius,
 * wobble scale, lobe sets. `hole`: round top (centre, radius) and slot (top y, bottom y, top width, bottom width),
 * or at 16 `pixels`, the keyhole as whole-pixel steps (a 2 px cap, a 4 px head two rows tall, a 2 px neck, a 4 px foot).
 */
const small = {
  32: { canvas: 32, tile: [3, 26], seal: [16, 16, 9.6, 0.32, 2], hole: { c: [16, 14], r: 2.75, y0: 15, y1: 21, w0: 2, w1: 4 } },
  16: { canvas: 16, tile: [1, 14], seal: [8, 8, 5.5, 0.18, 1], hole: { pixels: 'M7 4h2v1h1v2h-1v2h1v3h-4v-3h1v-2h-1v-2h1z' } },
};

/** The 32 or 16 px cut. */
export function keysSmallIcon(cut) {
  const { canvas, tile, seal, hole } = small[cut];
  const [inset, side] = tile;
  const r = side * keysGrid.corner;
  const [cx, cy, sr, k, lobes] = seal;
  const blur = canvas / 64;
  const keyhole = hole.pixels
    ? `<path d="${hole.pixels}" fill="${colour.hole}"/>`
    : `<circle cx="${hole.c[0]}" cy="${hole.c[1]}" r="${hole.r}" fill="${colour.hole}"/>` +
      `<path d="M${hole.c[0] - hole.w0 / 2} ${hole.y0}H${hole.c[0] + hole.w0 / 2}L${hole.c[0] + hole.w1 / 2} ${hole.y1}H${hole.c[0] - hole.w1 / 2}Z" fill="${colour.hole}"/>`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${canvas}" height="${canvas}" viewBox="0 0 ${canvas} ${canvas}" role="img" aria-label="Keys">` +
    `<defs><filter id="ts" x="-20%" y="-20%" width="140%" height="150%"><feGaussianBlur stdDeviation="${blur}"/></filter>` +
    `<linearGradient id="tg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${colour.groundTop}"/><stop offset="1" stop-color="${colour.ground}"/></linearGradient>` +
    `<linearGradient id="wx" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${colour.waxLight}"/><stop offset="1" stop-color="${colour.waxDark}"/></linearGradient></defs>` +
    `<rect x="${inset}" y="${inset + blur}" width="${side}" height="${side}" rx="${f(r)}" fill="#000" opacity="${shadow.opacity}" filter="url(#ts)"/>` +
    `<rect x="${inset}" y="${inset}" width="${side}" height="${side}" rx="${f(r)}" fill="url(#tg)"/>` +
    `<path d="${wax(cx, cy, sr, k, lobes)}" fill="url(#wx)"/>` +
    keyhole +
    `<rect x="${inset + 0.5}" y="${inset + 0.5}" width="${side - 1}" height="${side - 1}" rx="${f(r - 0.5)}" fill="none" stroke="#fff" stroke-opacity="${cut === 16 ? edge.opacity16 : edge.opacity}"/>` +
    `</svg>\n`
  );
}
