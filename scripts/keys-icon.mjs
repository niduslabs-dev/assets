/**
 * Keys' icon: the Seal with a classic keyhole, copper wax on Keys' dark ground, with the lighter step-2 finish
 * (V2: broad soft sheen, a shallow raised ring, the keyhole cut clean, a small soft shadow).
 *
 * - `keysIcon()`: the macOS icon on the studio's Mac recipe (Apple's 1024 grid, Pane's drop shadow, Drop's faint
 *   white edge). Used from 64 px up.
 * - `keysSmallIcon(32)`, `keysSmallIcon(16)`: their own pixel-grid cuts, flat copper wax with fewer, bigger lobes
 *   and the keyhole cut through to the ground (whole pixels at 16).
 * - `keysMark()`, `keysSmallMark(cut)`: one colour (black, the keyhole a hole).
 * - `keysWebIcon(kind)`: the web icons in a 100 box: 'tile' (the rounded tile filling the canvas), 'touch' (full
 *   bleed, iOS rounds it), 'maskable' (full bleed, the seal inside the 80% safe circle).
 *
 * The seal is mirror-symmetric: nine even lobes. Colours are the icon's own shading, not tokens.
 */

/** Apple's macOS icon grid: artwork 824 square at 100,100 in a 1024 canvas. */
export const keysGrid = { canvas: 1024, inset: 100, art: 824, corner: 0.224 };

/** Pane's drop shadow on the 1024 grid: offset down, blur, opacity. */
const shadow = { dy: 16, blur: 16, opacity: 0.3 };

/** Drop's edge on a dark tile, in the 100-unit tile: a white hairline. */
const edge = { opacity: 0.14, opacity16: 0.16, width: 1.2 };

/** Keys' ground, the flat wax of the small cuts, and the V2 finish's shading stops. */
const colour = {
  groundTop: '#1a1612',
  ground: '#0f0d0b',
  waxLight: '#c96c37',
  waxDark: '#7d3b14',
  wax: ['#e8915a', '#c06b36', '#9a4f24'],
  ring: ['#ffd8be', '#cc7641', '#84401a'],
  floor: ['#c9743f', '#a6592a'],
  floorShadow: '#5a280c',
  hole: ['#140703', '#2a1006'],
  holeEdge: '#ffc8a4',
  sealEdge: '#ffe3d2',
};

/** Two decimals, trailing zeros dropped. */
const f = (n) => {
  const s = n.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
  return s === '-0' ? '0' : s;
};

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

/** The lobed wax outline: `lobes` even lobes of depth `depth` (a share of r), `per` points per lobe. */
function seal(cx, cy, r, { lobes, depth, per }) {
  const count = lobes * per;
  const points = [];
  for (let i = 0; i < count; i++) {
    const t = (2 * Math.PI * i) / count;
    const rr = r * (1 + depth * Math.cos(lobes * (t + Math.PI / 2)));
    points.push([cx + rr * Math.cos(t), cy + rr * Math.sin(t)]);
  }
  return smooth(points);
}

/** A round head (centre hy, radius r) and a tapered foot from half-width w0 to w1 at yb. */
function keyhole(cx, hy, r, w0, w1, yb) {
  const yj = hy + Math.sqrt(r * r - w0 * w0);
  return `M${f(cx - w0)} ${f(yj)}A${f(r)} ${f(r)} 0 1 1 ${f(cx + w0)} ${f(yj)}L${f(cx + w1)} ${f(yb)}L${f(cx - w1)} ${f(yb)}Z`;
}

/** The mark in its 256 box (step 1's seal and keyhole): centre, radius, lobes, keyhole. */
const mark = {
  cx: 128,
  cy: 127,
  r: 104,
  lobes: { lobes: 9, depth: 0.04, per: 4 },
  hole: { r: 25.65, w0: 11.2, w1: 24.99, hy: 104, yb: 178 },
};

/** The seal in the 100-unit tile: mark units to tile units, and its centre. */
const tile = { scale: 0.31, cx: 50, cy: 49.5 };

const sealPath = seal(tile.cx, tile.cy, mark.r * tile.scale, mark.lobes);
const holePath = keyhole(
  tile.cx,
  tile.cy + (mark.hole.hy - mark.cy) * tile.scale,
  mark.hole.r * tile.scale,
  mark.hole.w0 * tile.scale,
  mark.hole.w1 * tile.scale,
  tile.cy + (mark.hole.yb - mark.cy) * tile.scale,
);

/** V2's shapes in the tile: the raised ring (radius, width) and the floor inside it. */
const finish = { ringR: 23.4, ringW: 3.4, floorR: 21.7 };

const blurFilter = (id, sd) =>
  `<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${sd}"/></filter>`;

/** The tile's gradient, sheen and clips; `rx` is the tile corner (0 for full bleed). */
function tileDefs(u, rx) {
  return (
    `<linearGradient id="${u}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${colour.groundTop}"/><stop offset="1" stop-color="${colour.ground}"/></linearGradient>` +
    `<linearGradient id="${u}sh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.1"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/></linearGradient>` +
    `<clipPath id="${u}tc"><rect width="100" height="100" rx="${rx}"/></clipPath>` +
    `<clipPath id="${u}kc"><path d="${holePath}"/></clipPath>` +
    `<clipPath id="${u}sc"><path d="${sealPath}"/></clipPath>`
  );
}

/** V2's defs, the shadow under the seal (inside the tile), and the seal over it. */
function finishParts(u) {
  const { cx, cy } = tile;
  const { ringR, ringW, floorR } = finish;
  const defs =
    blurFilter(`${u}b2`, 1.6) +
    blurFilter(`${u}b25`, 2.6) +
    blurFilter(`${u}b1`, 1) +
    blurFilter(`${u}b06`, 0.6) +
    blurFilter(`${u}b03`, 0.3) +
    `<radialGradient id="${u}wax" cx=".36" cy=".3" r=".9"><stop offset="0" stop-color="${colour.wax[0]}"/><stop offset=".55" stop-color="${colour.wax[1]}"/><stop offset="1" stop-color="${colour.wax[2]}"/></radialGradient>` +
    `<linearGradient id="${u}ring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${colour.ring[0]}"/><stop offset=".5" stop-color="${colour.ring[1]}"/><stop offset="1" stop-color="${colour.ring[2]}"/></linearGradient>` +
    `<radialGradient id="${u}floor" cx=".55" cy=".6" r=".75"><stop offset="0" stop-color="${colour.floor[0]}"/><stop offset="1" stop-color="${colour.floor[1]}"/></radialGradient>` +
    `<linearGradient id="${u}hole" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${colour.hole[0]}"/><stop offset="1" stop-color="${colour.hole[1]}"/></linearGradient>` +
    `<linearGradient id="${u}edge" x1="0" y1="0" x2="1" y2="1"><stop offset=".45" stop-color="${colour.holeEdge}" stop-opacity="0"/><stop offset="1" stop-color="${colour.holeEdge}" stop-opacity=".9"/></linearGradient>` +
    `<radialGradient id="${u}sheen"><stop offset="0" stop-color="#fff" stop-opacity=".32"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>` +
    `<clipPath id="${u}fc"><circle cx="${cx}" cy="${cy}" r="${floorR}"/></clipPath>`;
  const under = `<path d="${sealPath}" transform="translate(1 2)" fill="#000" opacity=".55" filter="url(#${u}b2)"/>`;
  const over =
    `<path d="${sealPath}" fill="url(#${u}wax)"/>` +
    // A broad soft sheen on the top-left lobes, and a lit hairline just inside the edge.
    `<g clip-path="url(#${u}sc)">` +
    `<ellipse cx="${f(cx - 11)}" cy="${f(cy - 15)}" rx="22" ry="13" transform="rotate(-35 ${f(cx - 11)} ${f(cy - 15)})" fill="url(#${u}sheen)"/>` +
    `<path d="${sealPath}" fill="none" stroke="${colour.sealEdge}" stroke-opacity=".4" stroke-width=".8" transform="translate(.45 .45)" filter="url(#${u}b03)"/>` +
    `</g>` +
    // The floor inside the ring, with the top-left wall's soft shadow.
    `<circle cx="${cx}" cy="${cy}" r="${floorR}" fill="url(#${u}floor)"/>` +
    `<g clip-path="url(#${u}fc)"><circle cx="${f(cx + 1)}" cy="${f(cy + 1)}" r="${floorR + 1.4}" fill="none" stroke="${colour.floorShadow}" stroke-opacity=".55" stroke-width="3" filter="url(#${u}b1)"/></g>` +
    // The shallow raised ring.
    `<circle cx="${cx}" cy="${cy}" r="${ringR}" fill="none" stroke="url(#${u}ring)" stroke-width="${ringW}"/>` +
    `<circle cx="${cx}" cy="${cy}" r="${ringR + ringW / 2}" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width=".4" filter="url(#${u}b03)"/>` +
    // The keyhole: dark, a soft shadow inside the top-left edge, a thin lit edge bottom-right.
    `<path d="${holePath}" fill="url(#${u}hole)"/>` +
    `<g clip-path="url(#${u}kc)"><path d="${holePath}" fill="none" stroke="#000" stroke-opacity=".6" stroke-width="2.2" transform="translate(.6 .6)" filter="url(#${u}b06)"/>` +
    `<path d="${holePath}" fill="none" stroke="url(#${u}edge)" stroke-width=".9"/></g>` +
    // One soft specular near the top-left.
    `<path d="M${f(cx - 21)} ${f(cy - 14)}A26 26 0 0 1 ${f(cx - 11)} ${f(cy - 23.5)}" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.3" stroke-linecap="round" filter="url(#${u}b06)"/>`;
  return { defs, under, over };
}

/** Drop's white edge on the 100 tile. */
function tileEdge() {
  const w = edge.width;
  const r = keysGrid.corner * 100;
  return `<rect x="${w / 2}" y="${w / 2}" width="${100 - w}" height="${100 - w}" rx="${f(r - w / 2)}" fill="none" stroke="#fff" stroke-opacity="${edge.opacity}" stroke-width="${w}"/>`;
}

/** The macOS icon on the 1024 grid. `u` prefixes its ids. */
export function keysIcon(u = 'k') {
  const { canvas, inset, art: side, corner } = keysGrid;
  const { defs, under, over } = finishParts(u);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${canvas}" height="${canvas}" viewBox="0 0 ${canvas} ${canvas}" role="img" aria-label="Keys">` +
    `<defs><filter id="${u}mac" x="-20%" y="-20%" width="140%" height="150%"><feGaussianBlur stdDeviation="${shadow.blur}"/></filter>${tileDefs(u, f(corner * 100))}${defs}</defs>` +
    `<rect x="${inset}" y="${inset + shadow.dy}" width="${side}" height="${side}" rx="${f(side * corner)}" fill="#000" opacity="${shadow.opacity}" filter="url(#${u}mac)"/>` +
    `<g transform="translate(${inset} ${inset}) scale(${side / 100})">` +
    `<g clip-path="url(#${u}tc)"><rect width="100" height="100" fill="url(#${u}g)"/><rect width="100" height="100" fill="url(#${u}sh)"/>${under}</g>` +
    `${over}${tileEdge()}</g></svg>\n`
  );
}

/** The web icons' sizes and the seal's scale in each: the maskable seal shrinks into the 80% safe circle. */
const web = {
  tile: { size: 512, bleed: false, scale: 1 },
  touch: { size: 180, bleed: true, scale: 1 },
  maskable: { size: 512, bleed: true, scale: 0.86 },
};

/** A web icon in a 100 box: 'tile', 'touch' or 'maskable'. `u` prefixes its ids. */
export function keysWebIcon(kind, u = 'k') {
  const { size, bleed, scale } = web[kind];
  const { cx, cy } = tile;
  const { defs, under, over } = finishParts(u);
  const g = scale === 1 ? '<g>' : `<g transform="translate(${cx} ${cy}) scale(${scale}) translate(${-cx} ${-cy})">`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100" role="img" aria-label="Keys">` +
    `<defs>${tileDefs(u, bleed ? 0 : f(keysGrid.corner * 100))}${defs}</defs>` +
    `<g clip-path="url(#${u}tc)"><rect width="100" height="100" fill="url(#${u}g)"/><rect width="100" height="100" fill="url(#${u}sh)"/>${g}${under}</g></g>` +
    `${g}${over}</g>${bleed ? '' : tileEdge()}</svg>\n`
  );
}

/** One colour, black, in the mark's 256 box. */
export function keysMark() {
  const { cx, cy, r, lobes, hole } = mark;
  const d = seal(cx, cy, r, lobes) + keyhole(cx, hole.hy, hole.r, hole.w0, hole.w1, hole.yb);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><path fill="#000" fill-rule="evenodd" d="${d}"/></svg>\n`;
}

/**
 * The small cuts on their own pixel grid: tile inset and side, the seal (centre, radius, fewer and deeper lobes),
 * the keyhole, and the shadow blur. 32 has a round head and a tapered slot; 16 is whole pixels.
 */
const small = {
  32: {
    inset: 3,
    side: 26,
    seal: [16, 16, 9.7, { lobes: 7, depth: 0.085, per: 10 }],
    hole: 'M13 14A3 3 0 1 1 19 14A3 3 0 0 1 17 16.83L18.5 21H13.5L15 16.83A3 3 0 0 1 13 14Z',
    blur: 0.5,
    edge: edge.opacity,
  },
  16: {
    inset: 1,
    side: 14,
    seal: [8, 8, 5.3, { lobes: 6, depth: 0.13, per: 12 }],
    hole: 'M7 4h2v1h1v2h-1v2h1v2h-4v-2h1v-2h-1v-2h1z',
    blur: 0.25,
    edge: edge.opacity16,
  },
};

/** The 32 or 16 px cut. */
export function keysSmallIcon(cut) {
  const { inset, side, seal: s, hole, blur, edge: rim } = small[cut];
  const r = side * keysGrid.corner;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${cut}" height="${cut}" viewBox="0 0 ${cut} ${cut}">` +
    `<defs><filter id="ts" x="-20%" y="-20%" width="140%" height="150%"><feGaussianBlur stdDeviation="${blur}"/></filter>` +
    `<linearGradient id="tg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${colour.groundTop}"/><stop offset="1" stop-color="${colour.ground}"/></linearGradient>` +
    `<linearGradient id="wx" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${colour.waxLight}"/><stop offset="1" stop-color="${colour.waxDark}"/></linearGradient></defs>` +
    `<rect x="${inset}" y="${inset + blur}" width="${side}" height="${side}" rx="${f(r)}" fill="#000" opacity="${shadow.opacity}" filter="url(#ts)"/>` +
    `<rect x="${inset}" y="${inset}" width="${side}" height="${side}" rx="${f(r)}" fill="url(#tg)"/>` +
    `<path d="${seal(...s)}" fill="url(#wx)"/><path d="${hole}" fill="${colour.ground}"/>` +
    `<rect x="${inset + 0.5}" y="${inset + 0.5}" width="${side - 1}" height="${side - 1}" rx="${f(r - 0.5)}" fill="none" stroke="#fff" stroke-opacity="${rim}"/>` +
    `</svg>\n`
  );
}

/** The 32 or 16 px cut in one colour, black, the keyhole a hole. */
export function keysSmallMark(cut) {
  const { seal: s, hole } = small[cut];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${cut}" height="${cut}" viewBox="0 0 ${cut} ${cut}"><path fill="#000" fill-rule="evenodd" d="${seal(...s)}${hole}"/></svg>\n`;
}
