/**
 * Pane's macOS app icon, "Behind glass": a dark phone with a moss screen, and an upright
 * square pane of glass over its lower right. Under the glass the phone shows again, paler
 * and shifted up and right, which is how the slab refracts without blend modes. The phone is
 * a real phone (about 1 to 2.2, one camera hole) and the glass a clear slab, never an
 * outline, so the pair never reads as the copy symbol.
 *
 * One geometry (in the 100-unit tile) feeds every file: the depth icon on Apple's 1024 grid
 * (64 px and up), the 32 and 16 px cuts drawn on their own pixel grids, the web favicon, the
 * one-colour marks, and the flat layers for Icon Composer.
 *
 * Callers pass the studio colours from tokens.json; nothing here reads files.
 */

/** Apple's macOS icon grid: artwork 824 square at 100,100 in a 1024 canvas. */
export const paneGrid = { canvas: 1024, inset: 100, art: 824, corner: 0.224 };

/** The phone seen through the glass, and the ground's shading. Pane's drawing colours, not studio tokens. */
export const paneGlass = {
  frame: '#5F756C',
  mintTop: '#BCE5CD',
  mintBottom: '#84C5A2',
  camera: '#3E5249',
  edge: '#8DA99B',
  tint: '#E8F6EF',
  shade: '#0E2A1E',
};

/** Where the phone and glass sit in the 100-unit tile. */
export const paneLayout = {
  phone: { x: 19, y: 12, w: 33, h: 72, r: 8.5, bezel: 2.3 },
  glass: { x: 38, y: 46, s: 43, r: 10 },
  /** How far the phone shows shifted under the glass. */
  shift: [4.6, -3.0],
  camera: { dy: 5.4, r: 1.45 },
};

/** A number in SVG: rounded to three decimals, no trailing zeros. */
const f = (v) => String(Number(v.toFixed(3)));

const rect = (x, y, w, h, r, rest = '') => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="${f(r)}" ${rest}/>`;

const rr = (x, y, w, h, r) =>
  `M${f(x + r)} ${f(y)}H${f(x + w - r)}A${f(r)} ${f(r)} 0 0 1 ${f(x + w)} ${f(y + r)}V${f(y + h - r)}` +
  `A${f(r)} ${f(r)} 0 0 1 ${f(x + w - r)} ${f(y + h)}H${f(x + r)}A${f(r)} ${f(r)} 0 0 1 ${f(x)} ${f(y + h - r)}` +
  `V${f(y + r)}A${f(r)} ${f(r)} 0 0 1 ${f(x + r)} ${f(y)}Z`;

function phone(id, frameFill, screenFill, cam, { dx = 0, dy = 0, gloss = true } = {}) {
  const p = paneLayout.phone;
  const x = p.x + dx;
  const y = p.y + dy;
  const b = p.bezel;
  let s = rect(x, y, p.w, p.h, p.r, `fill="${frameFill}"`);
  s += rect(x + b, y + b, p.w - 2 * b, p.h - 2 * b, p.r - b + 0.3, `fill="${screenFill}"`);
  if (gloss) s += rect(x + b, y + b, p.w - 2 * b, (p.h - 2 * b) * 0.42, p.r - b + 0.3, `fill="url(#${id}sg)"`);
  s += `<circle cx="${f(x + p.w / 2)}" cy="${f(y + paneLayout.camera.dy)}" r="${paneLayout.camera.r}" fill="${cam}"/>`;
  return s;
}

const glassRect = (rest, dx = 0, dy = 0, grow = 0) => {
  const g = paneLayout.glass;
  return rect(g.x + dx - grow, g.y + dy - grow, g.s + 2 * grow, g.s + 2 * grow, g.r + grow, rest);
};

function depthArt({ ink, moss }, id) {
  const g = paneLayout.glass;
  const ph = paneLayout.phone;
  const { frame, mintTop, mintBottom, camera, shade } = paneGlass;
  const defs =
    `<linearGradient id="${id}tg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FCFCFD"/><stop offset="0.6" stop-color="#EEEEF1"/><stop offset="1" stop-color="#E0E0E2"/></linearGradient>` +
    `<radialGradient id="${id}th" cx="0.28" cy="0.10" r="0.8"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0.9"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></radialGradient>` +
    `<linearGradient id="${id}fr" x1="0" y1="0" x2="0.3" y2="1"><stop offset="0" stop-color="#34333D"/><stop offset="1" stop-color="${ink}"/></linearGradient>` +
    `<linearGradient id="${id}sc" x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" stop-color="#6A9264"/><stop offset="1" stop-color="#40653C"/></linearGradient>` +
    `<linearGradient id="${id}sg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0.22"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></linearGradient>` +
    `<linearGradient id="${id}mt" x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" stop-color="${mintTop}"/><stop offset="1" stop-color="${mintBottom}"/></linearGradient>` +
    `<linearGradient id="${id}pg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0.6"/><stop offset="0.45" stop-color="#FFFFFF" stop-opacity="0.04"/><stop offset="1" stop-color="${shade}" stop-opacity="0.08"/></linearGradient>` +
    `<linearGradient id="${id}pe" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="0.55" stop-color="#FFFFFF" stop-opacity="0.5"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0.2"/></linearGradient>` +
    `<linearGradient id="${id}ed" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#E9F4EE"/><stop offset="1" stop-color="#9FB9AC"/></linearGradient>` +
    `<radialGradient id="${id}ca" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#BFEBD3" stop-opacity="0.85"/><stop offset="1" stop-color="#BFEBD3" stop-opacity="0"/></radialGradient>` +
    `<filter id="${id}b22" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.2"/></filter>` +
    `<filter id="${id}b24" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.4"/></filter>` +
    `<filter id="${id}b04" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="0.5"/></filter>` +
    `<clipPath id="${id}gc">${glassRect('')}</clipPath>`;
  const ground = `<rect width="100" height="100" fill="url(#${id}tg)"/><rect width="100" height="100" fill="url(#${id}th)"/>`;
  const phoneShadow = rect(ph.x + 0.6, ph.y + 2.6, ph.w, ph.h, ph.r, `fill="#000" opacity="0.28" filter="url(#${id}b22)"`);
  const thePhone = phone(id, `url(#${id}fr)`, `url(#${id}sc)`, '#0B0A0E');
  // The glass's soft shadow, then a caustic (light the glass gathers) on the ground below it.
  const glassShadow = glassRect(`fill="${shade}" opacity="0.20" filter="url(#${id}b24)"`, 1.4, 2.8);
  const caustic = `<ellipse cx="${f(g.x + g.s * 0.62)}" cy="${f(g.y + g.s + 1.6)}" rx="${f(g.s * 0.34)}" ry="2.2" fill="url(#${id}ca)" filter="url(#${id}b04)"/>`;
  // The slab's thickness: its lower-right edge, seen past the front face.
  const edge = glassRect(`fill="url(#${id}ed)"`, 0.9, 1.3);
  // Inside the face: the ground again, then the phone shifted and paler.
  const [dx, dy] = paneLayout.shift;
  const inside =
    `<g clip-path="url(#${id}gc)">` +
    ground +
    rect(ph.x + dx + 0.5, ph.y + dy + 2.0, ph.w, ph.h, ph.r, `fill="${shade}" opacity="0.14" filter="url(#${id}b22)"`) +
    phone(id, frame, `url(#${id}mt)`, camera, { dx, dy, gloss: false }) +
    glassRect('fill="#DDF3E8" fill-opacity="0.30"') +
    '</g>';
  const face =
    glassRect(`fill="url(#${id}pg)"`) +
    glassRect(`fill="none" stroke="${shade}" stroke-opacity="0.10" stroke-width="0.8"`, 0, 0, -0.8) +
    glassRect(`fill="none" stroke="url(#${id}pe)" stroke-width="1"`) +
    `<path d="M${f(g.x + g.r * 0.6)} ${f(g.y + 2.9)}H${f(g.x + g.s * 0.6)}" stroke="#FFFFFF" stroke-opacity="0.85" stroke-width="1.3" stroke-linecap="round"/>` +
    `<path d="M${f(g.x + 2.9)} ${f(g.y + g.r * 0.8)}V${f(g.y + g.s * 0.38)}" stroke="#FFFFFF" stroke-opacity="0.6" stroke-width="1.1" stroke-linecap="round"/>`;
  return [defs, ground + phoneShadow + thePhone + glassShadow + caustic + edge + inside + face];
}

/** The depth icon on Apple's grid, in a 1024 canvas. */
export function paneIcon(colors, { id = 'p' } = {}) {
  const { canvas, inset, art, corner } = paneGrid;
  const [defs, body] = depthArt(colors, id);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${canvas}" height="${canvas}" viewBox="0 0 ${canvas} ${canvas}" role="img" aria-label="Pane">` +
    `<filter id="${id}shadow" x="-20%" y="-20%" width="140%" height="150%"><feGaussianBlur stdDeviation="16"/></filter>` +
    `<rect x="${inset}" y="${inset + 16}" width="${art}" height="${art}" rx="${f(art * corner)}" fill="#000" opacity="0.30" filter="url(#${id}shadow)"/>` +
    `<g transform="translate(${inset} ${inset}) scale(${art / 100})"><defs>${defs}<clipPath id="${id}sq"><rect width="100" height="100" rx="${f(100 * corner)}"/></clipPath></defs>` +
    `<g clip-path="url(#${id}sq)">${body}</g>` +
    `<rect x="0.4" y="0.4" width="99.2" height="99.2" rx="${f(100 * corner - 0.2)}" fill="none" stroke="${colors.ink}" stroke-opacity="0.12" stroke-width="0.8"/></g></svg>\n`
  );
}

/**
 * One colour as plain paths, no clips: the phone with the glass's corner bitten out, the
 * glass ring, and the phone's corner seen shifted inside the ring.
 * `p` is x, y, w, h, r; `g` is x, y, side, r.
 */
function monoPaths(p, g, gap, t, shift, cam) {
  const [px, py, pw, ph, pr] = p;
  const [gx, gy, gs, gr] = g;
  const [dx, dy] = shift;
  const ox = gx - gap;
  const oy = gy - gap;
  const R = gr + gap;
  const right = px + pw;
  const bottom = py + ph;
  let outside =
    `M${f(px + pr)} ${f(py)}H${f(right - pr)}A${f(pr)} ${f(pr)} 0 0 1 ${f(right)} ${f(py + pr)}V${f(oy)}` +
    `H${f(ox + R)}A${f(R)} ${f(R)} 0 0 0 ${f(ox)} ${f(oy + R)}V${f(bottom)}` +
    `H${f(px + pr)}A${f(pr)} ${f(pr)} 0 0 1 ${f(px)} ${f(bottom - pr)}V${f(py + pr)}A${f(pr)} ${f(pr)} 0 0 1 ${f(px + pr)} ${f(py)}Z`;
  if (cam) {
    const [cx, cy, cr] = cam;
    outside += `M${f(cx - cr)} ${f(cy)}A${f(cr)} ${f(cr)} 0 1 0 ${f(cx + cr)} ${f(cy)}A${f(cr)} ${f(cr)} 0 1 0 ${f(cx - cr)} ${f(cy)}Z`;
  }
  const ring = rr(gx, gy, gs, gs, gr) + rr(gx + t, gy + t, gs - 2 * t, gs - 2 * t, Math.max(gr - t, 0.5));
  const ii = t + gap;
  const ix = gx + ii;
  const iy = gy + ii;
  const ir = Math.max(gr - ii, 0.5);
  const r_ = right + dx;
  const b_ = bottom + dy;
  const seen =
    `M${f(ix + ir)} ${f(iy)}H${f(r_)}V${f(b_ - pr)}A${f(pr)} ${f(pr)} 0 0 1 ${f(r_ - pr)} ${f(b_)}H${f(ix)}` +
    `V${f(iy + ir)}A${f(ir)} ${f(ir)} 0 0 1 ${f(ix + ir)} ${f(iy)}Z`;
  return outside + ring + seen;
}

/** The one-colour mark on a 256 canvas, black, from the depth icon's geometry. */
export function paneMark() {
  const { phone: P, glass: G, shift, camera } = paneLayout;
  const k = 2.56;
  const ox = -4.6;
  const oy = -1.3;
  const p = [P.x * k + ox, P.y * k + oy, P.w * k, P.h * k, P.r * k];
  const g = [G.x * k + ox, G.y * k + oy, G.s * k, G.r * k];
  const cam = [p[0] + p[2] / 2, p[1] + (camera.dy + 0.6) * k, (camera.r + 0.7) * k];
  const d = monoPaths(p, g, 8, 11, [shift[0] * k, shift[1] * k], cam);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><title>Pane: behind glass</title><path fill="#000" fill-rule="evenodd" d="${d}"/></svg>\n`;
}

/** The 32 and 16 px one-colour cuts. The 16 is hand-placed whole pixels. */
export function paneMarkSmall(n) {
  if (n === 32) {
    const d = monoPaths([7, 4, 11, 23, 3.5], [13, 14, 15, 4], 1, 1.5, [3, -2]);
    return `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path fill-rule="evenodd" d="${d}"/></svg>\n`;
  }
  // Phone cols 2-8, glass ring cols 7-14 rows 6-13, one pixel of gap, and the phone's corner
  // seen two pixels right inside the ring.
  const px = [];
  for (let r = 1; r < 5; r++) for (let c = 2; c < 9; c++) if (!(r === 1 && (c === 2 || c === 8))) px.push([c, r]);
  for (let r = 5; r < 13; r++) for (let c = 2; c < 6; c++) px.push([c, r]);
  for (let c = 3; c < 6; c++) px.push([c, 13]);
  for (let c = 7; c < 15; c++) for (const r of [6, 13]) if (c !== 7 && c !== 14) px.push([c, r]);
  for (let r = 7; r < 13; r++) for (const c of [7, 14]) px.push([c, r]);
  for (let r = 8; r < 12; r++) for (const c of [9, 10]) if (!(c === 10 && r === 11)) px.push([c, r]);
  const d = px.map(([c, r]) => `M${c} ${r}h1v1h-1Z`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" shape-rendering="crispEdges"><path d="${d}"/></svg>\n`;
}

/**
 * The hand-tuned cuts, in whole pixels of their own canvas: `tile` is the tile's inset and
 * side, `phone` x, y, w, h, r, `glass` x, y, side, r, `shift` how far the phone shows moved
 * under the glass. The web favicon's tile fills the canvas and its art is a little larger.
 */
export const paneSmallCuts = {
  32: { canvas: 32, tile: [3, 26], phone: [7, 5, 11, 22, 3], glass: [13, 14, 14, 3.5], shift: [2, -2] },
  16: { canvas: 16, tile: [1, 14], phone: [3, 2, 6, 11, 2], glass: [6, 6, 7, 2], shift: [1, -1] },
  favicon: { canvas: 32, tile: [0, 32], phone: [6, 3, 12, 24, 3.5], glass: [13, 13, 16, 4], shift: [2, -2] },
};

/** A small cut. `cut` is a key of `paneSmallCuts`. */
export function paneSmallIcon({ ink, moss }, cut) {
  const { canvas: n, tile, phone: P, glass: G, shift } = paneSmallCuts[cut];
  const [ins, side] = tile;
  const [px, py, pw, ph, pr] = P;
  const [gx, gy, gs, gr] = G;
  const [dx, dy] = shift;
  const { frame, mintBottom, edge, tint } = paneGlass;
  const framed = ins > 0;
  const tr = side * paneGrid.corner;
  const b = 1;
  let out =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${n}" height="${n}" viewBox="0 0 ${n} ${n}" role="img" aria-label="Pane">` +
    `<defs><linearGradient id="tg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FDFDFE"/><stop offset="1" stop-color="#E4E4E7"/></linearGradient>` +
    `<clipPath id="gc">${rect(gx, gy, gs, gs, gr)}</clipPath>` +
    `<filter id="ts" x="-20%" y="-20%" width="140%" height="150%"><feGaussianBlur stdDeviation="${n / 64}"/></filter></defs>`;
  if (framed) out += rect(ins, ins + n / 64, side, side, tr, 'fill="#000" opacity="0.30" filter="url(#ts)"');
  out += rect(ins, ins, side, side, tr, 'fill="url(#tg)"');
  if (framed) out += rect(ins + 0.5, ins + 0.5, side - 1, side - 1, tr - 0.5, `fill="none" stroke="${ink}" stroke-opacity="0.15"`);
  out += rect(px, py, pw, ph, pr, `fill="${ink}"`);
  out += rect(px + b, py + b, pw - 2 * b, ph - 2 * b, Math.max(pr - b, 0.5), `fill="${moss}"`);
  // The glass: its thickness first, then the face (ground repainted, the phone shifted and
  // pale, a light tint, a white top-left edge). No closed dark outline.
  out += rect(gx + 1, gy + 1, gs, gs, gr, `fill="${edge}"`);
  out +=
    `<g clip-path="url(#gc)">${rect(ins, ins, side, side, tr, 'fill="url(#tg)"')}` +
    rect(px + dx, py + dy, pw, ph, pr, `fill="${frame}"`) +
    rect(px + dx + b, py + dy + b, pw - 2 * b, ph - 2 * b, Math.max(pr - b, 0.5), `fill="${mintBottom}"`) +
    rect(gx, gy, gs, gs, gr, `fill="${tint}" fill-opacity="0.35"`) +
    `<path d="M${gx} ${gy + gs - gr}V${gy + gr}A${gr} ${gr} 0 0 1 ${gx + gr} ${gy}H${gx + gs - gr}" fill="none" stroke="#FFFFFF" stroke-width="2"/></g>`;
  out += rect(gx + 0.5, gy + 0.5, gs - 1, gs - 1, gr - 0.5, `fill="none" stroke="${ink}" stroke-opacity="0.18"`);
  return out + '</svg>\n';
}

/**
 * The flat layers for an Icon Composer `.icon`, back to front, in a 1024 canvas with no
 * ground, blur or shadow: `1-phone`, `2-glass`, `3-seen` (the phone seen through the glass).
 */
export function paneLayers({ ink, moss }) {
  const { frame, mintBottom, camera } = paneGlass;
  const [dx, dy] = paneLayout.shift;
  const wrap = (body) =>
    `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024"><g transform="scale(10.24)">${body}</g></svg>\n`;
  return {
    '1-phone': wrap(phone('l', ink, moss, '#0B0A0E', { gloss: false })),
    '2-glass': wrap(glassRect('fill="#FFFFFF" fill-opacity="0.5"')),
    '3-seen': wrap(
      `<defs><clipPath id="gc">${glassRect('')}</clipPath></defs><g clip-path="url(#gc)">${phone('l', frame, mintBottom, camera, { dx, dy, gloss: false })}</g>`,
    ),
  };
}
