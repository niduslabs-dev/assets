/**
 * Builds every Nidus Labs asset from the mark's geometry and Manrope, so the
 * SVGs carry outlined text (no font needed to view them) and every PNG comes
 * from the same source. Run `npm run build`; the output is committed.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { Resvg } from '@resvg/resvg-js';
import opentype from 'opentype.js';

import { keysIcon, keysMark, keysWebIcon } from './keys-icon.mjs';
import { deviceColors, deviceIcon, deviceMark, deviceWebIcon } from './device-icon.mjs';
import { paneIcon, paneLayers, paneMark, paneWebIcon } from './pane-icon.mjs';
import {
  splitoAndroid,
  splitoIcon,
  splitoIconComposer,
  splitoIconComposerAssets,
  splitoIconDark,
  splitoIosPngs,
  splitoLayers,
  splitoMark,
  splitoMarkAt,
  splitoPlayIcon,
  splitoMarkModule,
  splitoMarkScript,
  splitoMarkTwoTone,
  splitoSplash,
} from './splito-icon.mjs';
import { shelfIcon, shelfMark, shelfWebIcon } from './shelf-icon.mjs';
import { loadBrandTokens } from './tokens/brand.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const tokens = loadBrandTokens(join(root, 'tokens.json'));
const tokensRaw = JSON.parse(readFileSync(join(root, 'tokens.json'), 'utf8'));
const { ink, paper, moss, mossOnDark, muted, mutedOnDark } = tokens.color;
const byline = tokens.byline;

const font = (file) => opentype.parse(readFileSync(join(root, 'scripts/fonts', file)).buffer);
const extraBold = font('Manrope-ExtraBold.ttf');
const medium = font('Manrope-Medium.ttf');
const instrumentBold = font('InstrumentSans_700Bold.ttf');
const instrumentSemiBold = font('InstrumentSans_600SemiBold.ttf');

/** Tracking for the wordmark, in em (the design's -0.02em). */
const tracking = -0.02;

/**
 * The mark in a 100-unit box: an app tile with a seed settling into it. The
 * tile's outer edge runs 12–88 in both weights. `small` is the heavier cut for
 * 48 px and below, where the regular stroke thins out.
 */
function markShapes({ tile, seed, small = false }) {
  const [inset, stroke, corner, seedY, seedR] = small ? [18, 12, 21, 61, 11] : [16, 8, 24, 62, 9];
  const side = 100 - inset * 2;
  return (
    `<rect x="${inset}" y="${inset}" width="${side}" height="${side}" rx="${corner}" fill="none" stroke="${tile}" stroke-width="${stroke}"/>` +
    `<circle cx="50" cy="${seedY}" r="${seedR}" fill="${seed}"/>`
  );
}

/** The mark's tight box: the tile's outer edge. */
const markBox = { x: 12, size: 76 };

/** Outlined text as one SVG path, with kerning and the wordmark's tracking. */
function textPath(face, text, x, baseline, size, letterSpacing = 0) {
  const scale = size / face.unitsPerEm;
  const glyphs = face.stringToGlyphs(text);
  const parts = [];
  let pen = x;
  glyphs.forEach((glyph, i) => {
    parts.push(glyph.getPath(pen, baseline, size).toPathData(2));
    const next = glyphs[i + 1];
    pen += glyph.advanceWidth * scale + letterSpacing * size;
    if (next) pen += face.getKerningValue(glyph, next) * scale;
  });
  return { d: parts.join(''), width: pen - x - letterSpacing * size };
}

/** "Nidus Labs" at a font size, starting at x on a baseline; returns paths and width. */
function wordmark(x, baseline, size, colors) {
  const nidus = textPath(extraBold, 'Nidus', x, baseline, size, tracking);
  const space = extraBold.charToGlyph(' ').advanceWidth * (size / extraBold.unitsPerEm);
  const labs = textPath(medium, 'Labs', x + nidus.width + space, baseline, size, tracking);
  return {
    svg: `<path d="${nidus.d}" fill="${colors.word}"/><path d="${labs.d}" fill="${colors.labs}"/>`,
    width: nidus.width + space + labs.width,
  };
}

const capHeight = (size) => (extraBold.tables.os2.sCapHeight / extraBold.unitsPerEm) * size;

/** The mark beside the wordmark, caps centred on the mark. */
function lockup(colors) {
  const markSize = 100;
  const size = 64;
  const gap = 28;
  const baseline = markSize / 2 + capHeight(size) / 2;
  const word = wordmark(markSize + gap, baseline, size, colors);
  const width = Math.ceil(markSize + gap + word.width);
  const scale = markSize / markBox.size;
  return svgDoc(
    width,
    markSize,
    `<g transform="scale(${scale}) translate(${-markBox.x} ${-markBox.x})">${markShapes(colors)}</g>${word.svg}`,
  );
}

function svgDoc(width, height, body, background) {
  const ground = background ? `<rect width="${width}" height="${height}" fill="${background}"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${ground}${body}</svg>\n`;
}

/** The mark alone in its tight box. */
function mark(colors) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${markBox.x} ${markBox.x} ${markBox.size} ${markBox.size}">${markShapes(colors)}</svg>\n`;
}

/**
 * A square icon: the mark centred on a ground. `share` is how much of the
 * side the mark takes; avatars and maskable icons keep it inside the circle.
 * `shapes` draws the mark (the Nidus mark by default) in the 100-unit box.
 */
function icon(side, { ground, colors, share, radius = 0, small = false, shapes = markShapes }) {
  const markSide = side * share;
  const offset = (side - markSide) / 2;
  const scale = markSide / markBox.size;
  const groundShape = `<rect width="${side}" height="${side}" rx="${radius}" fill="${ground}"/>`;
  return svgDoc(
    side,
    side,
    `${groundShape}<g transform="translate(${offset} ${offset}) scale(${scale}) translate(${-markBox.x} ${-markBox.x})">${shapes({ ...colors, small })}</g>`,
  );
}

/** A social card: lockup and byline on paper. */
function socialCard(width, height) {
  const markSize = Math.round(height * 0.22);
  const size = Math.round(markSize * 0.64);
  const gap = Math.round(markSize * 0.28);
  const left = Math.round(width * 0.09);
  const top = Math.round(height * 0.32);
  const baseline = top + markSize / 2 + capHeight(size) / 2;
  const word = wordmark(left + markSize + gap, baseline, size, { word: ink, labs: muted });
  const scale = markSize / markBox.size;
  const bylineSize = Math.round(size * 0.62);
  const line = textPath(medium, byline, left, top + markSize + bylineSize * 2.1, bylineSize, -0.01);
  return svgDoc(
    width,
    height,
    `<g transform="translate(${left} ${top}) scale(${scale}) translate(${-markBox.x} ${-markBox.x})">${markShapes({ tile: ink, seed: moss })}</g>` +
      `${word.svg}<path d="${line.d}" fill="${muted}"/>`,
    paper,
  );
}

/** Lockup and byline centred on paper, for wide banners that get cropped at the sides. */
function banner(width, height) {
  const markSize = Math.round(height * 0.2);
  const size = Math.round(markSize * 0.64);
  const gap = Math.round(markSize * 0.28);
  const bylineSize = Math.round(size * 0.5);
  const probe = wordmark(0, 0, size, { word: ink, labs: muted });
  const lockupWidth = markSize + gap + probe.width;
  const left = (width - lockupWidth) / 2;
  const blockHeight = markSize + bylineSize * 2.4;
  const top = (height - blockHeight) / 2;
  const baseline = top + markSize / 2 + capHeight(size) / 2;
  const word = wordmark(left + markSize + gap, baseline, size, { word: ink, labs: muted });
  const bylineProbe = textPath(medium, byline, 0, 0, bylineSize, -0.01);
  const line = textPath(medium, byline, (width - bylineProbe.width) / 2, top + blockHeight, bylineSize, -0.01);
  const scale = markSize / markBox.size;
  return svgDoc(
    width,
    height,
    `<g transform="translate(${left} ${top}) scale(${scale}) translate(${-markBox.x} ${-markBox.x})">${markShapes({ tile: ink, seed: moss })}</g>` +
      `${word.svg}<path d="${line.d}" fill="${muted}"/>`,
    paper,
  );
}

/** Mac app icons carry Apple's padding: the tile is 824 of the 1024 grid. */
const macIconBody = 824 / 1024;

/** The link card for a Mac app (1200 x 630): layout in px, text from the app's page. */
const APP_CARD = {
  width: 1200,
  height: 630,
  pad: 96,
  icon: 300,
  textX: 480,
  eyebrow: { size: 26, baseline: 214, tracking: 0.04 },
  name: { size: 124, baseline: 336, tracking: -0.02 },
  line: { size: 38, baselines: [404, 454], tracking: -0.005 },
  foot: { baseline: 560, mark: 44, size: 28, gap: 14 },
  /** Corner radius of a full-bleed tile icon, as a share of its side (the studio's app tile). */
  tileCornerShare: 0.224,
};

/** A link card: the app's icon, name and one line on paper, the studio lockup and address along the foot. */
function appCard({ iconFile, iconTile = false, eyebrow, name, lines, url, accent = moss }) {
  const c = APP_CARD;
  const image = readFileSync(join(root, iconFile)).toString('base64');
  const imageSide = iconTile ? c.icon : c.icon / macIconBody;
  const imageX = c.pad - (imageSide - c.icon) / 2;
  const imageY = (c.height - imageSide) / 2;
  const tileRadius = c.icon * APP_CARD.tileCornerShare;
  const path = (face, text, x, baseline, size, letterSpacing, fill) =>
    `<path d="${textPath(face, text, x, baseline, size, letterSpacing).d}" fill="${fill}"/>`;
  const markScale = c.foot.mark / markBox.size;
  const markTop = c.foot.baseline - c.foot.mark / 2 - capHeight(c.foot.size) / 2;
  const word = wordmark(c.pad + c.foot.mark + c.foot.gap, c.foot.baseline, c.foot.size, { word: ink, labs: muted });
  const urlWidth = textPath(medium, url, 0, 0, c.foot.size, 0).width;
  return svgDoc(
    c.width,
    c.height,
    (iconTile
      ? `<clipPath id="tile"><rect x="${imageX}" y="${imageY}" width="${imageSide}" height="${imageSide}" rx="${tileRadius}"/></clipPath><image href="data:image/png;base64,${image}" x="${imageX}" y="${imageY}" width="${imageSide}" height="${imageSide}" clip-path="url(#tile)"/>`
      : `<image href="data:image/png;base64,${image}" x="${imageX}" y="${imageY}" width="${imageSide}" height="${imageSide}"/>`) +
      path(extraBold, eyebrow.toUpperCase(), c.textX, c.eyebrow.baseline, c.eyebrow.size, c.eyebrow.tracking, accent) +
      path(extraBold, name, c.textX, c.name.baseline, c.name.size, c.name.tracking, ink) +
      lines.map((l, i) => path(medium, l, c.textX, c.line.baselines[i], c.line.size, c.line.tracking, muted)).join('') +
      `<g transform="translate(${c.pad} ${markTop}) scale(${markScale}) translate(${-markBox.x} ${-markBox.x})">${markShapes({ tile: ink, seed: moss })}</g>` +
      word.svg +
      path(medium, url, c.width - c.pad - urlWidth, c.foot.baseline, c.foot.size, 0, muted),
    paper,
  );
}

/**
 * Pane's link card, as its page opens: the name measured by Pane's own tools, beside the real window
 * (apps/pane/card-art/window-light.png). The numbers are the card's own pixels.
 */
const PANE_GUIDE = tokensRaw.app.pane.color.toolGuide.$value.hex;
const PANE_CARD = {
  pad: 64,
  word: { size: 300, tracking: -0.06, top: 128, inset: { x: 4, y: 5 } },
  window: { x: 806, y: 64, width: 330 },
  lines: { size: 40, tracking: -0.03, baselines: [462, 510] },
  chip: { size: 19, padX: 10, height: 31, radius: 6, gap: 7 },
  guideAt: 0.62,
  stroke: 3,
  foot: 578,
};

function paneCard() {
  const { pad, word, window: win, lines, chip, guideAt, stroke, foot } = PANE_CARD;
  const cap = (instrumentBold.tables.os2.sCapHeight / instrumentBold.unitsPerEm) * word.size;
  const lsb = instrumentBold.charToGlyph('P').getMetrics().xMin * (word.size / instrumentBold.unitsPerEm);
  const name = textPath(instrumentBold, 'Pane', pad + word.inset.x - lsb, word.top + word.inset.y + cap, word.size, word.tracking);
  const box = { x: pad, y: word.top, w: Math.round(name.width - lsb + word.inset.x), h: Math.round(cap + 2 * word.inset.y + word.size * 0.012) };
  const label = (text, x, y, centred = false) => {
    const width = textPath(instrumentBold, text, 0, 0, chip.size).width + 2 * chip.padX;
    const left = centred ? x - width / 2 : x;
    const baseline = y + chip.height / 2 + ((instrumentBold.tables.os2.sCapHeight / instrumentBold.unitsPerEm) * chip.size) / 2;
    return `<rect x="${left}" y="${y}" width="${width}" height="${chip.height}" rx="${chip.radius}" fill="${ink}"/><path d="${textPath(instrumentBold, text, left + chip.padX, baseline, chip.size).d}" fill="${paper}"/>`;
  };
  const right = box.x + box.w;
  const guideY = box.y + box.h * guideAt;
  const image = readFileSync(join(root, 'apps/pane/card-art/window-light.png')).toString('base64');
  const height = (win.width * 1898) / 894;
  const line = (face, text, baseline, color) => `<path d="${textPath(face, text, pad, baseline, lines.size, lines.tracking).d}" fill="${color}"/>`;
  return svgDoc(
    APP_CARD.width,
    APP_CARD.height,
    `<defs><filter id="soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="22"/></filter></defs>` +
      `<rect x="${win.x}" y="${win.y + 20}" width="${win.width}" height="${height}" rx="14" fill="${ink}" fill-opacity="0.2" filter="url(#soft)"/>` +
      `<image href="data:image/png;base64,${image}" x="${win.x}" y="${win.y}" width="${win.width}" height="${height}"/>` +
      `<path d="${name.d}" fill="${ink}"/>` +
      `<rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" rx="6" fill="${moss}" fill-opacity="0.16" stroke="${moss}" stroke-width="${stroke}"/>` +
      label(`${box.w} × ${box.h} px`, box.x - stroke / 2, box.y - chip.height - chip.gap) +
      `<path d="M${right + stroke} ${guideY}H${win.x}" stroke="${PANE_GUIDE}" stroke-width="${stroke}" stroke-dasharray="9 6"/>` +
      label(String(Math.round(win.x - right)), (right + win.x) / 2, guideY + 11, true) +
      line(instrumentSemiBold, 'The Android emulator in a clean', lines.baselines[0], ink) +
      line(instrumentSemiBold, 'Mac window. Free and open source.', lines.baselines[1], ink) +
      `<path d="${textPath(medium, 'niduslabs.dev/pane', pad, foot, 24).d}" fill="${muted}"/>`,
    paper,
  );
}

/** A 24-bit PNG (no alpha channel), for stores that refuse transparency. */
function opaquePng(svg, width) {
  const image = new Resvg(svg, { fitTo: { mode: 'width', value: width } }).render();
  const { width: w, height: h, pixels } = image;
  const rows = Buffer.alloc(h * (w * 3 + 1));
  for (let y = 0; y < h; y++) {
    const row = y * (w * 3 + 1);
    for (let x = 0; x < w; x++) {
      const from = (y * w + x) * 4;
      pixels.copy(rows, row + 1 + x * 3, from, from + 3);
    }
  }
  const chunk = (type, data) => {
    const out = Buffer.alloc(12 + data.length);
    out.writeUInt32BE(data.length, 0);
    out.write(type, 4, 'ascii');
    data.copy(out, 8);
    out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
    return out;
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(w, 0);
  header.writeUInt32BE(h, 4);
  header.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(rows, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(data) {
  let c = 0xffffffff;
  for (const byte of data) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function png(svg, width) {
  return new Resvg(svg, { fitTo: { mode: 'width', value: width } }).render().asPng();
}

/** An .ico holding PNGs (supported by every current browser and Windows). */
function ico(images) {
  const header = Buffer.alloc(6 + images.length * 16);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, data }, i) => {
    const entry = 6 + i * 16;
    header.writeUInt8(size >= 256 ? 0 : size, entry);
    header.writeUInt8(size >= 256 ? 0 : size, entry + 1);
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(data.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...images.map((image) => image.data)]);
}

function write(path, content) {
  const full = join(root, path);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, content);
  console.log(path);
}

const light = { tile: ink, seed: moss, word: ink, labs: muted };
const dark = { tile: paper, seed: mossOnDark, word: paper, labs: mutedOnDark };
const monoInk = { tile: ink, seed: ink, word: ink, labs: ink };
const monoWhite = { tile: '#FFFFFF', seed: '#FFFFFF', word: '#FFFFFF', labs: '#FFFFFF' };

// Logo: vector masters.
write('logo/mark.svg', mark(light));
write('logo/mark-on-dark.svg', mark(dark));
write('logo/mark-mono-black.svg', mark(monoInk));
write('logo/mark-mono-white.svg', mark(monoWhite));
write('logo/lockup.svg', lockup(light));
write('logo/lockup-on-dark.svg', lockup(dark));
write('logo/lockup-mono-black.svg', lockup(monoInk));
write('logo/lockup-mono-white.svg', lockup(monoWhite));

// Logo: PNG exports on transparent ground.
for (const [name, colors] of [['mark', light], ['mark-on-dark', dark]]) {
  write(`logo/png/${name}-512.png`, png(mark(colors), 512));
}
for (const [name, colors] of [['lockup', light], ['lockup-on-dark', dark]]) {
  write(`logo/png/${name}-1200.png`, png(lockup(colors), 1200));
}

/**
 * The Artifacts mark ("Grid", studio/artifacts/boards/logo-options.html, chosen
 * 2026-11-19): the Nidus tile holding three cards, the seed in the fourth
 * slot. Same 100-unit box and tight box as the Nidus mark. */
function artifactsShapes({ tile, seed }) {
  const cell = (x, y) => `<rect x="${x}" y="${y}" width="17" height="17" rx="4" fill="${tile}"/>`;
  return (
    `<rect x="16" y="16" width="68" height="68" rx="24" fill="none" stroke="${tile}" stroke-width="8"/>` +
    cell(29, 29) +
    cell(54, 29) +
    cell(29, 54) +
    `<circle cx="62.5" cy="62.5" r="8.5" fill="${seed}"/>`
  );
}

/** The Artifacts mark alone in its tight box, in one look. */
function artifactsMark(colors, size) {
  const dimensions = size ? ` width="${size}" height="${size}"` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg"${dimensions} viewBox="${markBox.x} ${markBox.x} ${markBox.size} ${markBox.size}">${artifactsShapes(colors)}</svg>\n`;
}

/**
 * The Artifacts mark that follows the viewer's colour scheme: light colours by
 * default, the on-dark ones under `prefers-color-scheme: dark`. For favicons
 * and anywhere one file has to serve both looks.
 */
function artifactsMarkAdaptive(size) {
  const dimensions = size ? ` width="${size}" height="${size}"` : '';
  const style =
    `<style>.t{fill:${light.tile}}.o{stroke:${light.tile}}.s{fill:${light.seed}}` +
    `@media (prefers-color-scheme:dark){.t{fill:${dark.tile}}.o{stroke:${dark.tile}}.s{fill:${dark.seed}}}</style>`;
  const shapes = artifactsShapes({ tile: 'TILE', seed: 'SEED' })
    .replace('fill="none" stroke="TILE"', 'fill="none" class="o"')
    .replaceAll('fill="TILE"', 'class="t"')
    .replace('fill="SEED"', 'class="s"');
  return `<svg xmlns="http://www.w3.org/2000/svg"${dimensions} viewBox="${markBox.x} ${markBox.x} ${markBox.size} ${markBox.size}">${style}${shapes}</svg>\n`;
}

write('logo/artifacts-mark.svg', artifactsMark(light));
write('logo/artifacts-mark-on-dark.svg', artifactsMark(dark));
write('logo/png/artifacts-mark-512.png', png(artifactsMark(light), 512));
write('logo/png/artifacts-mark-on-dark-512.png', png(artifactsMark(dark), 512));

/**
 * A favicon tile: the mark on a solid rounded ink square, so it reads on light
 * and dark tab bars alike (a bare mark in one look fades into one of them).
 */
const faviconTile = { share: 0.72, cornerShare: 0.22 };
const tile = (side, { small = false, shapes } = {}) =>
  icon(side, {
    ground: ink,
    colors: dark,
    share: faviconTile.share,
    radius: side * faviconTile.cornerShare,
    small,
    shapes,
  });

// The Artifacts site (artifacts.niduslabs.dev): its favicon and project icon follow the
// colour scheme; the PNG fallback, for browsers without SVG favicons, can't, so it is the
// mark on the favicon tile.
write('apps/artifacts/icon.svg', artifactsMarkAdaptive());
write('apps/artifacts/favicon-32.png', png(tile(32, { shapes: artifactsShapes }), 32));

// The installed web app (Add to Home Screen, install on the Mac): the mark on a full ink
// square, as the studio's web icons; iOS and the OS round the corners. The maskable icon
// keeps the mark inside the centre circle a mask may crop to.
const artifactsAppIcon = (side, share) =>
  png(icon(side, { ground: ink, colors: dark, share, shapes: artifactsShapes }), side);
write('apps/artifacts/apple-touch-icon.png', artifactsAppIcon(180, 0.56));
write('apps/artifacts/icon-192.png', artifactsAppIcon(192, 0.56));
write('apps/artifacts/icon-512.png', artifactsAppIcon(512, 0.56));
write('apps/artifacts/icon-maskable-512.png', artifactsAppIcon(512, 0.44));

// Avatars (GitHub, npm, social profiles): ink square, mark inside the circle crop.
const avatar = (side) => icon(side, { ground: ink, colors: dark, share: 0.5 });
write('avatar/avatar.svg', avatar(1024));
write('avatar/avatar-1024.png', png(avatar(1024), 1024));
write('avatar/avatar-512.png', png(avatar(512), 512));

// Web icons.
write('web/favicon.svg', tile(32, { small: true }));
write(
  'web/favicon.ico',
  ico([16, 32, 48].map((size) => ({ size, data: png(tile(size, { small: true }), size) }))),
);
write('web/apple-touch-icon.png', png(icon(180, { ground: ink, colors: dark, share: 0.56 }), 180));
write('web/icon-192.png', png(icon(192, { ground: ink, colors: dark, share: 0.56 }), 192));
write('web/icon-512.png', png(icon(512, { ground: ink, colors: dark, share: 0.56 }), 512));
write('web/icon-maskable-512.png', png(icon(512, { ground: ink, colors: dark, share: 0.44 }), 512));
// The PNG favicons (for the dashboard) are the favicon tile, as the .ico's frames.
for (const size of [16, 32]) write(`web/favicon-${size}.png`, png(tile(size, { small: true }), size));
// Android's themed icon (the manifest's monochrome purpose): the white mark on nothing, sized as the app icons.
write('web/icon-monochrome-512.png', png(icon(512, { ground: 'none', colors: monoWhite, share: 0.56 }), 512));

// Social cards.
write('social/og-image.png', png(socialCard(1200, 630), 1200));
write('social/github-social-preview.png', png(socialCard(1280, 640), 1280));
// X's profile header (3:1): the centred lockup keeps clear of the avatar, the back and search buttons and the side crops.
write('social/x-header.png', opaquePng(banner(1500, 500), 1500));

// Link cards for the Mac apps' pages (niduslabs.dev/drop, /pane): og:image and twitter:image.
write(
  'apps/drop/web/og.png',
  opaquePng(
    appCard({
      iconFile: 'apps/drop/Drop.iconset/icon_256x256@2x.png',
      eyebrow: 'Free and open source',
      name: 'Drop',
      lines: ['Install Mac apps from a disk', 'image in one click.'],
      url: 'niduslabs.dev/drop',
    }),
    APP_CARD.width,
  ),
);
write(
  'apps/shelf/web/og.png',
  opaquePng(
    appCard({
      iconFile: 'apps/shelf/icon-512.png',
      iconTile: true,
      eyebrow: 'Free and open source',
      name: 'Shelf',
      lines: ['Chromium extensions for Helium,', 'installed in one click.'],
      url: 'shelf.niduslabs.dev',
    }),
    APP_CARD.width,
  ),
);
write(
  'apps/pane/web/og.png',
  opaquePng(
    paneCard(),
    APP_CARD.width,
  ),
);

// Store pages.
write('stores/google-play-header.png', opaquePng(banner(4096, 2304), 4096));
write('stores/google-play-icon-512.png', opaquePng(icon(512, { ground: ink, colors: dark, share: 0.5 }), 512));

// Splito: the app icon ("Split coin"), drawn in scripts/splito-icon.mjs: the depth icon (every size,
// 16 px included, is it scaled down), the one-colour mark, the Icon Composer `.icon` and its layers,
// the iOS PNG fallbacks, Android's adaptive layers, the Play icon and the splash images. The screenshots
// and the feature graphic come from apps/splito/store-art (npm run render:splito).
const splitoTokens = tokens.apps.splito.color;
/**
 * iOS's own dark icon ground (top, middle, bottom), sampled from Icon Composer's dark rendering.
 * The `.icon` has no dark fill, so iOS draws this; the dark previews draw it behind the halves.
 */
const IOS_DARK_ICON_GROUND = ['#1F1F1F', '#161617', '#0F0F0F'];
/** The splash grounds, as in the app's expo-splash-screen config (light white, dark near-black). */
const SPLITO_SPLASH_GROUND = { light: '#FFFFFF', dark: '#0B0C0E' };
const jakartaExtraBold = font('PlusJakartaSans_800ExtraBold.ttf');
const jakartaMedium = font('PlusJakartaSans_500Medium.ttf');

/**
 * Splito's link card, as its page opens: the headline beside the bill, whose end is cut into a strip per friend.
 * A longer strip is a bigger share, in whole rupees, which still add up to the total. The people, the amounts and their tones are the page's own example
 * (website, public/splito/); the faces are the app's (apps/splito/card-art/). Sizes are pixels on the card.
 */
const SPLITO_OG = {
  width: 1200,
  height: 630,
  ground: '#6B5CF0', // the store art's purple
  paper: '#FFFDF6',
  print: '#2A2620',
  faint: '#6D665A',
  perforation: '#CFC6B2',
  pad: 60,
  brand: { mark: 44, size: 34, baseline: 92, gap: 14 },
  headline: { lines: ['Split', 'expenses.', 'Stay friends.'], size: 98, tracking: -0.055, baselines: [262, 354, 446] },
  foot: { text: 'Free, with no ads.', size: 28, baseline: 562 },
  bill: { x: 664, width: 490, tilt: 1.6, inset: 28, title: 78, rule: 104, total: 166, cut: 200, gap: 4 },
  strip: { face: 60, faceTop: 22, name: 21, amount: 26 },
  people: [
    { face: 'you', name: 'You', amount: '₹1,279', length: 322, tile: '#FFDFC6', spot: '#FFAD80' },
    { face: 'krrish', name: 'Krrish', amount: '₹1,096', length: 290, tile: '#CDF2DF', spot: '#80D9B8' },
    { face: 'rudy', name: 'Rudy', amount: '₹1,096', length: 290, tile: '#E3E6EA', spot: '#BAC1CA' },
    { face: 'sohail', name: 'Sohail', amount: '₹603', length: 206, tile: '#C6E6F6', spot: '#8EC4EE' },
    { face: 'ananya', name: 'Ananya', amount: '₹786', length: 238, tile: '#F2D2EE', spot: '#E0A2DB' },
  ],
};

function splitoOg() {
  const { width, height, ground, paper: sheet, print, faint, perforation, pad, brand, headline, foot, bill, strip, people } = SPLITO_OG;
  const white = splitoTokens.onPrimary;
  const path = (face, text, x, baseline, size, fill, tracking = -0.03) =>
    `<path d="${textPath(face, text, x, baseline, size, tracking).d}" fill="${fill}"/>`;
  const end = (face, text, right, baseline, size, fill, tracking = -0.03) =>
    path(face, text, right - textPath(face, text, 0, 0, size, tracking).width, baseline, size, fill, tracking);
  const middle = (face, text, centre, baseline, size, fill, tracking = -0.03) =>
    path(face, text, centre - textPath(face, text, 0, 0, size, tracking).width / 2, baseline, size, fill, tracking);
  const left = bill.x + bill.inset;
  const right = bill.x + bill.width - bill.inset;
  const dashes = (y, from, to) =>
    `<path d="M${from} ${y}H${to}" stroke="${perforation}" stroke-width="3" stroke-dasharray="8 6"/>`;
  const slot = (bill.width - bill.gap * (people.length - 1)) / people.length;
  const shapes = people.map((person, i) => {
    const x = bill.x + i * (slot + bill.gap);
    const bottom = bill.cut + person.length;
    const torn = [0, 8, 2, 10, 1, 7, 3].map((dip, k, all) => `L${x + slot - (slot * k) / (all.length - 1)} ${bottom - dip}`).join('');
    const centre = x + slot / 2;
    const faceY = bill.cut + strip.faceTop + strip.face / 2;
    const r = strip.face / 2;
    const art = readFileSync(join(root, `apps/splito/card-art/${person.face}.svg`)).toString('base64');
    return {
      paper: `<path d="M${x} ${bill.cut}H${x + slot}${torn}Z"/>`,
      print:
        `<clipPath id="${person.face}"><circle cx="${centre}" cy="${faceY}" r="${r}"/></clipPath><g clip-path="url(#${person.face})">` +
        `<circle cx="${centre}" cy="${faceY}" r="${r}" fill="${person.tile}"/><circle cx="${centre - r * 0.32}" cy="${faceY - r * 0.36}" r="${r * 0.62}" fill="${person.spot}"/>` +
        `<image href="data:image/svg+xml;base64,${art}" x="${centre - r}" y="${faceY - r}" width="${strip.face}" height="${strip.face * 1.06}"/></g>` +
        middle(jakartaMedium, person.name, centre, bottom - 56, strip.name, faint) +
        middle(jakartaExtraBold, person.amount, centre, bottom - 28, strip.amount, print, -0.05),
    };
  });
  return svgDoc(
    width,
    height,
    `<defs><filter id="soft" x="-20%" y="-20%" width="140%" height="150%"><feGaussianBlur stdDeviation="16"/></filter></defs>` +
      splitoMarkAt(pad + brand.mark / 2, brand.baseline - 12, brand.mark, white, splitoTokens.brandLilac) +
      path(jakartaExtraBold, 'Splito', pad + brand.mark + brand.gap, brand.baseline, brand.size, white) +
      headline.lines.map((line, i) => path(jakartaExtraBold, line, pad - 4, headline.baselines[i], headline.size, white, headline.tracking)).join('') +
      path(jakartaMedium, foot.text, pad, foot.baseline, foot.size, white, -0.01) +
      `<g transform="rotate(${bill.tilt} ${bill.x + bill.width / 2} 0)">` +
      `<g fill="#120A46" fill-opacity="0.38" filter="url(#soft)" transform="translate(0 14)"><rect x="${bill.x}" y="-60" width="${bill.width}" height="${bill.cut + 60}"/>${shapes.map((s) => s.paper).join('')}</g>` +
      `<g fill="${sheet}"><rect x="${bill.x}" y="-60" width="${bill.width}" height="${bill.cut + 60}"/>${shapes.map((s) => s.paper).join('')}</g>` +
      path(jakartaExtraBold, 'Fisherman’s Wharf', left, bill.title, 33, print, -0.04) +
      dashes(bill.rule, left, right) +
      path(jakartaExtraBold, 'Total', left, bill.total, 38, print, -0.04) +
      end(jakartaExtraBold, '₹4,860', right, bill.total, 38, print, -0.04) +
      dashes(bill.cut, bill.x, bill.x + bill.width) +
      shapes.map((s) => s.print).join('') +
      `</g>`,
    ground,
  );
}

/** A full-bleed square icon with its corners rounded like a home-screen tile. */
const roundedIcon = (svg, side) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${side} ${side}"><clipPath id="corners"><rect width="${side}" height="${side}" rx="${side * APP_CARD.tileCornerShare}"/></clipPath><g clip-path="url(#corners)">${svg.replace(/^<\?xml[^>]*>\s*/, '')}</g></svg>\n`;

const splitoColors = {
  purple: splitoTokens.brandPurple,
  lilac: splitoTokens.brandLilac,
  white: splitoTokens.onPrimary,
  dark: { ground: IOS_DARK_ICON_GROUND, left: splitoTokens.brandNightLilac, right: splitoTokens.brandLilac },
};
write('apps/splito/icon.svg', splitoIcon(splitoColors));
write('apps/splito/icon-dark.svg', splitoIconDark(splitoColors));
write('apps/splito/mark.svg', splitoMark(ink));
for (const [name, svg] of Object.entries(splitoLayers(splitoColors))) write(`apps/splito/layers/${name}.svg`, svg);
write('apps/splito/Splito.icon/icon.json', splitoIconComposer(splitoColors));
for (const [name, svg] of Object.entries(splitoIconComposerAssets(splitoColors))) write(`apps/splito/Splito.icon/Assets/${name}`, svg);
const splitoIos = splitoIosPngs(splitoColors);
write('apps/splito/ios/icon.png', opaquePng(splitoIos.light, 1024));
write('apps/splito/ios/icon-dark.png', png(splitoIos.dark, 1024));
write('apps/splito/ios/icon-tinted.png', opaquePng(splitoIos.tinted, 1024));
const splitoAdaptive = splitoAndroid(splitoColors);
write('apps/splito/android/foreground.png', png(splitoAdaptive.foreground, 1024));
write('apps/splito/android/background.png', opaquePng(splitoAdaptive.background, 1024));
write('apps/splito/android/monochrome.png', png(splitoAdaptive.monochrome, 1024));
write('apps/splito/google-play-icon-512.png', opaquePng(splitoPlayIcon(splitoColors), 512));
const splitoSplashes = splitoSplash(splitoColors, SPLITO_SPLASH_GROUND);
write('apps/splito/splash/splash-icon.png', opaquePng(splitoSplashes.light, splitoSplashes.size));
write('apps/splito/splash/splash-icon-dark.png', opaquePng(splitoSplashes.dark, splitoSplashes.size));
write('apps/splito/web/og.png', opaquePng(splitoOg(), SPLITO_OG.width));
// The website's favicon: the full icon with the corners a browser tab doesn't round itself.
const splitoFavicon = roundedIcon(splitoIos.light, 1024);
write('apps/splito/web/favicon.svg', splitoFavicon);
write('apps/splito/web/favicon-32.png', png(splitoFavicon, 32));
write('apps/splito/web/favicon.ico', ico([16, 32, 48].map((size) => ({ size, data: png(splitoFavicon, size) }))));
write('apps/splito/splito-mark.svg', splitoMarkTwoTone(splitoColors));
write('apps/splito/splito-mark.generated.ts', splitoMarkModule());
write('apps/splito/store-art/splito-mark.generated.js', splitoMarkScript());

// Drop: the macOS app icon ("The Slot"), drawn on Apple's 1024 grid.

/** Drop's own shading stops: the slot's light and the moss lips' darker sides. Shading, not tokens. */
const drop = {
  groundTop: '#2B2A33',
  groundBottom: '#0D0C11',
  slotLight: '#C3EBB8',
  well: '#050507',
  wellMoss: '#1E3A1C',
  faceBottom: '#E6E5EB',
  mossLit: '#6E9A66',
  mossDeep: '#3B5D38',
  backLipDeep: '#2F4A2C',
};

/**
 * Drop's depth artwork in a 100-unit box: an app tile with a moss seed, tipped 15°, sinks into
 * a glowing moss slot on an ink ground and darkens as it goes in. The glyph is drawn on the flat
 * mark's 256 grid, 88 units wide, centred and nudged up 1.
 */
function dropArt() {
  const turn = 'rotate(-15 128 116)';
  const defs =
    `<defs>` +
    `<filter id="objShadow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.5"/></filter>` +
    `<filter id="lipShadow" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="6"/></filter>` +
    `<linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${drop.groundTop}"/><stop offset="0.55" stop-color="${ink}"/><stop offset="1" stop-color="${drop.groundBottom}"/></linearGradient>` +
    `<linearGradient id="sheen" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0.14"/><stop offset="0.5" stop-color="#FFFFFF" stop-opacity="0"/></linearGradient>` +
    `<radialGradient id="glow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${drop.slotLight}" stop-opacity="0.6"/><stop offset="0.45" stop-color="${mossOnDark}" stop-opacity="0.3"/><stop offset="1" stop-color="${moss}" stop-opacity="0"/></radialGradient>` +
    `<linearGradient id="well" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${drop.well}"/><stop offset="1" stop-color="${drop.wellMoss}"/></linearGradient>` +
    `<linearGradient id="face" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="${drop.faceBottom}"/></linearGradient>` +
    `<linearGradient id="sink" x1="0" y1="120" x2="0" y2="158" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${drop.well}" stop-opacity="0"/><stop offset="0.65" stop-color="${drop.well}" stop-opacity="0.45"/><stop offset="1" stop-color="${drop.well}" stop-opacity="0.95"/></linearGradient>` +
    `<linearGradient id="backLip" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${drop.mossLit}"/><stop offset="1" stop-color="${drop.backLipDeep}"/></linearGradient>` +
    `<linearGradient id="frontLip" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mossOnDark}"/><stop offset="1" stop-color="${drop.mossDeep}"/></linearGradient>` +
    `<radialGradient id="seed" cx="0.38" cy="0.32" r="0.75"><stop offset="0" stop-color="${drop.mossLit}"/><stop offset="0.6" stop-color="${moss}"/><stop offset="1" stop-color="${drop.mossDeep}"/></radialGradient>` +
    `<clipPath id="sq"><rect width="100" height="100" rx="22.4"/></clipPath>` +
    `<clipPath id="above"><rect width="256" height="158"/></clipPath>` +
    `<clipPath id="tileShape"><rect x="80" y="66" width="96" height="96" rx="28" transform="${turn}"/></clipPath>` +
    `</defs>`;
  const glyph =
    `<g transform="translate(6 5) scale(0.34375)">` +
    `<ellipse cx="128" cy="150" rx="120" ry="60" fill="url(#glow)"/>` +
    `<rect x="40" y="142" width="176" height="36" rx="12" fill="url(#well)"/>` +
    `<rect x="38" y="138" width="180" height="12" rx="6" fill="url(#backLip)"/>` +
    `<rect x="44" y="138.4" width="168" height="2.4" rx="1.2" fill="${drop.slotLight}" opacity="0.5"/>` +
    `<g clip-path="url(#above)">` +
    `<rect x="80" y="66" width="96" height="96" rx="28" fill="#000" opacity="0.3" filter="url(#objShadow)" transform="translate(3.5 7) ${turn}"/>` +
    `<g clip-path="url(#tileShape)">` +
    `<rect x="40" y="40" width="176" height="140" fill="url(#face)" transform="${turn}"/>` +
    `<rect x="40" y="40" width="176" height="66" fill="#FFFFFF" opacity="0.45" transform="${turn}"/>` +
    `<circle cx="128" cy="114" r="16" fill="url(#seed)" transform="${turn}"/>` +
    `<rect x="40" y="120" width="176" height="38" fill="url(#sink)"/>` +
    `</g>` +
    `<g transform="${turn}" fill="none" stroke="#FFFFFF" stroke-linecap="round">` +
    `<path d="M117 106a14 14 0 0 1 8-6" stroke-width="2.4" opacity="0.5"/>` +
    `<path d="M90 82a26 26 0 0 1 16-12" stroke-width="3" opacity="0.8"/>` +
    `</g></g>` +
    `<rect x="40" y="182" width="180" height="16" rx="8" fill="#000" opacity="0.55" filter="url(#lipShadow)"/>` +
    `<rect x="32" y="166" width="192" height="28" rx="14" fill="url(#frontLip)"/>` +
    `<rect x="44" y="167" width="168" height="4" rx="2" fill="${drop.slotLight}" opacity="0.9"/>` +
    `</g>`;
  return (
    defs +
    `<g clip-path="url(#sq)"><rect width="100" height="100" fill="url(#g)"/><rect width="100" height="100" fill="url(#sheen)"/>${glyph}</g>` +
    `<rect x="0.6" y="0.6" width="98.8" height="98.8" rx="22" fill="none" stroke="#FFFFFF" stroke-opacity="0.14" stroke-width="1.2"/>`
  );
}

/** Apple's macOS icon grid: artwork 824 square at 100,100 in a 1024 canvas, with a soft shadow. */
const appleGrid = { canvas: 1024, inset: 100, art: 824 };

function dropIcon() {
  const { canvas, inset, art } = appleGrid;
  const scale = art / 100;
  const shadow =
    `<filter id="tileShadow" x="-20%" y="-20%" width="140%" height="150%"><feGaussianBlur stdDeviation="14"/></filter>` +
    `<rect x="${inset}" y="${inset + 12}" width="${art}" height="${art}" rx="${art * 0.224}" fill="#000" opacity="0.32" filter="url(#tileShadow)"/>`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${canvas}" height="${canvas}" viewBox="0 0 ${canvas} ${canvas}">` +
    `${shadow}<g transform="translate(${inset} ${inset}) scale(${scale})">${dropArt()}</g></svg>`
  );
}

/** Drop's one-colour mark on the 256 grid: the tile with its seed as a hole, the back lip's ends, the front lip. */
const dropMark =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><title>Drop</title>` +
  `<defs><clipPath id="c"><rect width="256" height="158"/></clipPath></defs>` +
  `<path d="M44 138h32v12H44a6 6 0 0 1 0-12zM186 138h26a6 6 0 0 1 0 12h-26z"/>` +
  `<g clip-path="url(#c)"><path fill-rule="evenodd" transform="rotate(-15 128 116)" d="M108 66h40a28 28 0 0 1 28 28v40a28 28 0 0 1-28 28h-40a28 28 0 0 1-28-28V94a28 28 0 0 1 28-28zM128 98a16 16 0 1 0 0 32a16 16 0 1 0 0-32z"/></g>` +
  `<rect x="32" y="166" width="192" height="28" rx="14"/></svg>\n`;

/** Every slot of a macOS .iconset. */
const iconset = [
  ['icon_16x16.png', 16],
  ['icon_16x16@2x.png', 32],
  ['icon_32x32.png', 32],
  ['icon_32x32@2x.png', 64],
  ['icon_128x128.png', 128],
  ['icon_128x128@2x.png', 256],
  ['icon_256x256.png', 256],
  ['icon_256x256@2x.png', 512],
  ['icon_512x512.png', 512],
  ['icon_512x512@2x.png', 1024],
];

// Every slot, 16 px included, is the full icon scaled down: never a separate small drawing.
const dropSvg = dropIcon();
write('apps/drop/icon.svg', dropSvg);
write('apps/drop/mark.svg', dropMark);
for (const [name, side] of iconset) {
  write(`apps/drop/Drop.iconset/${name}`, png(dropSvg, side));
}
// iconutil ships with macOS; elsewhere the committed Drop.icns stays as it is.
if (process.platform === 'darwin') {
  execFileSync('iconutil', ['-c', 'icns', join(root, 'apps/drop/Drop.iconset'), '-o', join(root, 'apps/drop/Drop.icns')]);
  console.log('apps/drop/Drop.icns');
}

// Shelf (shelf.niduslabs.dev): the Tick, drawn in scripts/shelf-icon.mjs. Shelf is a website,
// so it gets web files only. Every size is the full icon scaled down: the favicon and the .ico's
// 16, 32 and 48 frames are the web icon (the rounded tile filling the canvas).
const shelfAccent = tokensRaw.app.shelf.color.accent;
const shelfColors = {
  ink,
  paper,
  accent: shelfAccent.$value.hex,
  accentOnDark: shelfAccent.$extensions['dev.niduslabs.modes'].dark.hex,
};
write('apps/shelf/icon.svg', shelfIcon(shelfColors));
write('apps/shelf/mark.svg', shelfMark());
const shelfTile = shelfWebIcon(shelfColors, 'any');
write('apps/shelf/favicon.svg', shelfTile);
write('apps/shelf/favicon.ico', ico([16, 32, 48].map((size) => ({ size, data: png(shelfTile, size) }))));
write('apps/shelf/apple-touch-icon.png', png(shelfWebIcon(shelfColors, 'touch'), 180));
write('apps/shelf/icon-192.png', png(shelfWebIcon(shelfColors, 'any'), 192));
write('apps/shelf/icon-512.png', png(shelfWebIcon(shelfColors, 'any'), 512));
write('apps/shelf/icon-maskable-512.png', png(shelfWebIcon(shelfColors, 'maskable'), 512));

// Pane: the macOS app icon ("Behind glass"), drawn in scripts/pane-icon.mjs. Every size, 16 px
// included, is the full icon scaled down: never a separate small drawing.
const paneSvg = paneIcon(tokens.color);
write('apps/pane/icon.svg', paneSvg);
write('apps/pane/mark.svg', paneMark());
for (const [name, svg] of Object.entries(paneLayers(tokens.color))) {
  write(`apps/pane/layers/${name}.svg`, svg);
}
for (const side of [1024, 512, 256, 128]) {
  write(`apps/pane/png/icon-${side}.png`, png(paneSvg, side));
}
for (const [name, side] of iconset) {
  const data = png(paneSvg, side);
  write(`apps/pane/Pane.iconset/${name}`, data);
  write(`apps/pane/AppIcon.appiconset/${name}`, data);
}
/** The asset catalog's index of the same ten files, for apps that compile a catalog with actool. */
const appIconContents = {
  images: iconset.map(([filename, side]) => {
    const scale = filename.includes('@2x') ? 2 : 1;
    return { filename, idiom: 'mac', scale: `${scale}x`, size: `${side / scale}x${side / scale}` };
  }),
  info: { author: 'xcode', version: 1 },
};
write('apps/pane/AppIcon.appiconset/Contents.json', JSON.stringify(appIconContents, null, 2) + '\n');
// The website's favicon: the full icon's tile filling the canvas, scaled down.
const paneFavicon = paneWebIcon(tokens.color);
write('apps/pane/favicon.svg', paneFavicon);
write('apps/pane/favicon-32.png', png(paneFavicon, 32));
// iconutil ships with macOS; elsewhere the committed Pane.icns stays as it is.
if (process.platform === 'darwin') {
  execFileSync('iconutil', ['-c', 'icns', join(root, 'apps/pane/Pane.iconset'), '-o', join(root, 'apps/pane/Pane.icns')]);
  console.log('apps/pane/Pane.icns');
}

// Device: the CLI's icon ("the Badge"), drawn in scripts/device-icon.mjs. Every size, 16 px included, is the
// full icon scaled down: never a separate small drawing. For docs and web only: no store assets.
const deviceSvg = deviceIcon();
write('apps/device/icon.svg', deviceSvg);
write('apps/device/mark.svg', deviceMark());
for (const side of [1024, 512, 256, 128]) {
  write(`apps/device/png/icon-${side}.png`, png(deviceSvg, side));
}
for (const [name, side] of iconset) {
  write(`apps/device/Device.iconset/${name}`, png(deviceSvg, side));
}
const deviceFavicon = deviceWebIcon();
write('apps/device/favicon.svg', deviceFavicon);
write('apps/device/favicon-32.png', png(deviceFavicon, 32));
write('apps/device/web/apple-touch-icon.png', png(deviceSvg, 180));
// iconutil ships with macOS; elsewhere the committed Device.icns stays as it is.
if (process.platform === 'darwin') {
  execFileSync('iconutil', ['-c', 'icns', join(root, 'apps/device/Device.iconset'), '-o', join(root, 'apps/device/Device.icns')]);
  console.log('apps/device/Device.icns');
}

// Device's link card, after its icon PNGs are written (it reads icon-512.png).
write(
  'apps/device/web/og.png',
  opaquePng(
    appCard({
      iconFile: 'apps/device/png/icon-512.png',
      eyebrow: 'Free and open source',
      name: 'Device',
      lines: ['A CLI for agents driving', 'simulators and emulators.'],
      url: 'niduslabs.dev/device',
      accent: deviceColors.accent,
    }),
    APP_CARD.width,
  ),
);

// Keys: the Seal with a keyhole, drawn in scripts/keys-icon.mjs. Every size, 16 px included, is the full
// icon scaled down; the favicon is the web tile icon. The web icons in apps/keys/web/ are copied into the
// keys repo by its sync script.
const keysSvg = keysIcon();
write('apps/keys/icon.svg', keysSvg);
write('apps/keys/mark.svg', keysMark());
for (const [name, side] of iconset) {
  write(`apps/keys/Keys.iconset/${name}`, png(keysSvg, side));
}
write('apps/keys/web/favicon.svg', keysWebIcon('tile'));
write('apps/keys/web/icon.svg', keysWebIcon('tile'));
write('apps/keys/web/icon-maskable.svg', keysWebIcon('maskable'));
write('apps/keys/web/apple-touch-icon.png', png(keysWebIcon('touch'), 180));
write('apps/keys/web/icon-192.png', png(keysWebIcon('tile'), 192));
write('apps/keys/web/icon-512.png', png(keysWebIcon('tile'), 512));
write('apps/keys/web/icon-maskable-512.png', png(keysWebIcon('maskable'), 512));
// iconutil ships with macOS; elsewhere the committed Keys.icns stays as it is.
if (process.platform === 'darwin') {
  execFileSync('iconutil', ['-c', 'icns', join(root, 'apps/keys/Keys.iconset'), '-o', join(root, 'apps/keys/Keys.icns')]);
  console.log('apps/keys/Keys.icns');
}
