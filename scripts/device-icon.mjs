/**
 * Device's icon, "the Badge": a device (a rounded square) with one badge seated in a notch
 * at its corner, the single agent that holds the device. The badge is blue, never red, and
 * the notch hugs it, so it reads as a seat and not as an unread count.
 *
 * One geometry (a 256 box, the square from 40 to 216) feeds every file: the depth icon on
 * Apple's 1024 grid (every size, 16 px included, is it scaled down), the web favicon (the
 * same art filling the canvas) and the one-colour mark. The depth icon is the studio recipe
 * on an ink ground: a paper face with its own gradient and highlight, a blue badge lit from
 * the top left, soft shadows falling down and right.
 *
 * The colours are the Device page's own (website/public/device/device.css), not the studio's: its ink,
 * its paper and its blue on dark. Change them together.
 */

/** Apple's macOS icon grid: artwork 824 square at 100,100 in a 1024 canvas. */
export const deviceGrid = { canvas: 1024, inset: 100, art: 824, corner: 0.224 };

/** The square, the notch cut into its top-right corner and the badge seated in it, in a 256 box. */
export const deviceLayout = {
  square: { min: 40, max: 216, r: 48 },
  notch: { cx: 180, cy: 76, r: 50 },
  badge: { r: 40 },
};

/** The Device page's dark ground, its paper, its blue on dark (the badge) and its blue on light (the link card's accent). */
export const deviceColors = { ink: '#111319', paper: '#FFFEFA', badge: '#97B4F9', accent: '#143DE0' };

/** The depth icon's shading stops around those colours. */
const shade = {
  groundTop: '#262833',
  groundBottom: '#090A0E',
  faceBottom: '#ECEADF',
  badgeLit: '#CDDBFF',
  badgeDeep: '#4463B8',
};

/** The corner of Apple's tile in a 100-unit box. */
const corner = 22.4;

/** A number in SVG with at most three decimals, trailing zeros dropped. */
const f = (v) => String(Number(v.toFixed(3)));

const circlePath = (cx, cy, r) =>
  `M${f(cx + r)} ${f(cy)}A${f(r)} ${f(r)} 0 1 0 ${f(cx - r)} ${f(cy)}A${f(r)} ${f(r)} 0 1 0 ${f(cx + r)} ${f(cy)}Z`;

/** The rounded square with the notch circle cut through its top-right corner. */
function bodyPath() {
  const { min, max, r } = deviceLayout.square;
  const { cx, cy, r: n } = deviceLayout.notch;
  const top = cx - Math.sqrt(n * n - (cy - min) ** 2);
  const right = cy + Math.sqrt(n * n - (max - cx) ** 2);
  return (
    `M${min + r} ${min}H${f(top)}A${n} ${n} 0 0 0 ${max} ${f(right)}V${max - r}A${r} ${r} 0 0 1 ${max - r} ${max}` +
    `H${min + r}A${r} ${r} 0 0 1 ${min} ${max - r}V${min + r}A${r} ${r} 0 0 1 ${min + r} ${min}Z`
  );
}

function depthArt(id) {
  const { ink, paper, badge } = deviceColors;
  const { cx, cy, r: n } = deviceLayout.notch;
  const { r: b } = deviceLayout.badge;
  const body = bodyPath();
  const defs =
    `<linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${shade.groundTop}"/><stop offset="0.55" stop-color="${ink}"/><stop offset="1" stop-color="${shade.groundBottom}"/></linearGradient>` +
    `<linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0.12"/><stop offset="0.55" stop-color="#FFFFFF" stop-opacity="0"/></linearGradient>` +
    `<linearGradient id="${id}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${paper}"/><stop offset="1" stop-color="${shade.faceBottom}"/></linearGradient>` +
    `<linearGradient id="${id}h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0.45"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></linearGradient>` +
    `<radialGradient id="${id}b" cx="0.36" cy="0.3" r="0.8"><stop offset="0" stop-color="${shade.badgeLit}"/><stop offset="0.45" stop-color="${badge}"/><stop offset="1" stop-color="${shade.badgeDeep}"/></radialGradient>` +
    `<filter id="${id}b2" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="6"/></filter>` +
    `<filter id="${id}b1" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2"/></filter>` +
    `<clipPath id="${id}c"><path d="${body}"/></clipPath>`;
  const ground = `<rect width="100" height="100" fill="url(#${id}g)"/><rect width="100" height="100" fill="url(#${id}s)"/>`;
  const art =
    `<g transform="scale(${f(100 / 256)})">` +
    `<path d="${body}" fill="#000" opacity="0.5" transform="translate(3 9)" filter="url(#${id}b2)"/>` +
    `<path d="${body}" fill="url(#${id}f)"/>` +
    `<g clip-path="url(#${id}c)"><rect x="40" y="40" width="176" height="76" fill="url(#${id}h)"/></g>` +
    `<circle cx="${cx}" cy="${cy}" r="${b + 3}" fill="#000" opacity="0.45" filter="url(#${id}b1)"/>` +
    `<circle cx="${cx}" cy="${cy}" r="${b}" fill="url(#${id}b)"/>` +
    `<path d="M${cx - 26} ${cy - 10}A28 28 0 0 1 ${cx - 6} ${cy - 27}" fill="none" stroke="#FFFFFF" stroke-opacity="0.6" stroke-width="5" stroke-linecap="round"/>` +
    '</g>';
  return [defs, ground + art];
}

/** The depth icon on Apple's grid, in a 1024 canvas. */
export function deviceIcon({ id = 'd' } = {}) {
  const { canvas, inset, art, corner: c } = deviceGrid;
  const [defs, body] = depthArt(id);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${canvas}" height="${canvas}" viewBox="0 0 ${canvas} ${canvas}" role="img" aria-label="Device">` +
    `<filter id="${id}shadow" x="-20%" y="-20%" width="140%" height="150%"><feGaussianBlur stdDeviation="16"/></filter>` +
    `<rect x="${inset}" y="${inset + 16}" width="${art}" height="${art}" rx="${f(art * c)}" fill="#000" opacity="0.30" filter="url(#${id}shadow)"/>` +
    `<g transform="translate(${inset} ${inset}) scale(${art / 100})"><defs>${defs}<clipPath id="${id}sq"><rect width="100" height="100" rx="${corner}"/></clipPath></defs>` +
    `<g clip-path="url(#${id}sq)">${body}</g>` +
    `<rect x="0.6" y="0.6" width="98.8" height="98.8" rx="22" fill="none" stroke="#FFFFFF" stroke-opacity="0.14" stroke-width="1.2"/></g></svg>\n`
  );
}

/** The web favicon: the full icon's tile filling the canvas, for browsers to scale down. */
export function deviceWebIcon({ id = 'w', size = 32 } = {}) {
  const [defs, body] = depthArt(id);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100" role="img" aria-label="Device">` +
    `<defs>${defs}<clipPath id="${id}sq"><rect width="100" height="100" rx="${corner}"/></clipPath></defs>` +
    `<g clip-path="url(#${id}sq)">${body}</g>` +
    `<rect x="0.6" y="0.6" width="98.8" height="98.8" rx="22" fill="none" stroke="#FFFFFF" stroke-opacity="0.14" stroke-width="1.2"/></svg>\n`
  );
}

/** The one-colour mark on a 256 canvas, black: the square with the notch, and the badge. */
export function deviceMark() {
  const { cx, cy } = deviceLayout.notch;
  const d = bodyPath() + circlePath(cx, cy, deviceLayout.badge.r);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><title>Device: the badge</title><path fill="#000" fill-rule="evenodd" d="${d}"/></svg>\n`;
}
