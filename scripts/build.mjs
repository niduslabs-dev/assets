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

import { keysIcon, keysMark, keysSmallIcon, keysSmallMark, keysWebIcon } from './keys-icon.mjs';
import { paneIcon, paneLayers, paneMark, paneMarkSmall, paneSmallIcon } from './pane-icon.mjs';
import {
  splitoAndroid,
  splitoIcon,
  splitoIconComposer,
  splitoIconComposerAssets,
  splitoIconDark,
  splitoIosPngs,
  splitoLayers,
  splitoMark,
  splitoPlayIcon,
} from './splito-icon.mjs';
import { shelfFavicon, shelfFlat48, shelfIcon, shelfMark, shelfSmallIcon, shelfWebIcon } from './shelf-icon.mjs';
import { loadBrandTokens } from './tokens/brand.mjs';
import { rgba } from './tokens/model.mjs';
import { generate, paletteInputs } from './tokens/palette.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const tokens = loadBrandTokens(join(root, 'tokens.json'));
const tokensRaw = JSON.parse(readFileSync(join(root, 'tokens.json'), 'utf8'));
const { ink, paper, moss, mossOnDark, muted, mutedOnDark } = tokens.color;
const byline = tokens.byline;

const font = (file) => opentype.parse(readFileSync(join(root, 'scripts/fonts', file)).buffer);
const extraBold = font('Manrope-ExtraBold.ttf');
const medium = font('Manrope-Medium.ttf');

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

// Social cards.
write('social/og-image.png', png(socialCard(1200, 630), 1200));
write('social/github-social-preview.png', png(socialCard(1280, 640), 1280));

// Store pages.
write('stores/google-play-header.png', opaquePng(banner(4096, 2304), 4096));
write('stores/google-play-icon-512.png', opaquePng(icon(512, { ground: ink, colors: dark, share: 0.5 }), 512));

// Splito: the app icon ("Split coin"), drawn in scripts/splito-icon.mjs: the depth icon (every size,
// 16 px included, is it scaled down), the one-colour mark, the Icon Composer `.icon` and its layers,
// the iOS PNG fallbacks, Android's adaptive layers and the Play icon. The screenshots and the feature
// graphic come from apps/splito/store-art (npm run render:splito).
const splitoTokens = tokens.apps.splito.color;
/** Splito's dark page background (`background` in its dark palette), the icon's dark-mode ground. */
const splitoDarkBackground = (() => {
  const input = paletteInputs(tokensRaw).splito;
  const { r, g, b, a } = generate(input).roles[input.roleKeys.background].dark;
  return rgba({ colorSpace: 'srgb', components: [r, g, b], alpha: a }).hex;
})();
const splitoColors = {
  purple: splitoTokens.brandPurple,
  lilac: splitoTokens.brandLilac,
  white: splitoTokens.onPrimary,
  dark: { ground: splitoDarkBackground, left: splitoTokens.brandNightLilac, right: splitoTokens.brandLilac },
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
  backLipSmall: '#5E8A57',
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

/**
 * Drop's small cuts, drawn on their own pixel grids (tile 14 at 1,1 or 26 at 3,3): no seed, the
 * tile tipped 20° over a dark well, a moss back lip behind it and the moss front lip below.
 * `tile` is x, side, corner; `glyph` the tile's x, y, side, corner and the turn's centre;
 * `well`, `backLip` and `lip` are x, y, width, height; `edge` is the 32 cut's lit lip line.
 */
const dropSmallCuts = {
  16: { tile: [1, 14, 3.136], blur: 0.25, above: 10, glyph: [4.5, 2.5, 7, 0.75, 8, 6], well: [2, 8, 12, 2], backLip: [2, 7, 12, 1], lip: [2, 10, 12, 2] },
  32: { tile: [3, 26, 5.824], blur: 0.5, above: 20, glyph: [9, 5, 14, 3, 16, 12], well: [5, 17, 22, 3], backLip: [5, 15, 22, 2], lip: [5, 20, 22, 4], edge: [7, 20, 18, 1] },
};

function dropSmallIcon(n) {
  const { tile: [o, side, rx], blur, above, glyph: [gx, gy, gs, gr, cx, cy], well, backLip, lip, edge } = dropSmallCuts[n];
  const box = ([x, y, w, h]) => `x="${x}" y="${y}" width="${w}" height="${h}"`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${n}" height="${n}" viewBox="0 0 ${n} ${n}">` +
    `<defs><filter id="s" x="-20%" y="-20%" width="140%" height="150%"><feGaussianBlur stdDeviation="${blur}"/></filter>` +
    `<linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${drop.groundTop}"/><stop offset="1" stop-color="${drop.groundBottom}"/></linearGradient>` +
    `<clipPath id="t"><rect x="${o}" y="${o}" width="${side}" height="${side}" rx="${rx}"/></clipPath>` +
    `<clipPath id="a"><rect width="${n}" height="${above}"/></clipPath></defs>` +
    `<rect x="${o}" y="${o + blur}" width="${side}" height="${side}" rx="${rx}" fill="#000" opacity="0.3" filter="url(#s)"/>` +
    `<g clip-path="url(#t)"><rect x="${o}" y="${o}" width="${side}" height="${side}" fill="url(#g)"/>` +
    `<rect ${box(well)} fill="${drop.well}"/>` +
    `<rect ${box(backLip)} fill="${drop.backLipSmall}"/>` +
    `<g clip-path="url(#a)"><rect x="${gx}" y="${gy}" width="${gs}" height="${gs}" rx="${gr}" fill="${paper}" transform="rotate(-20 ${cx} ${cy})"/></g>` +
    `<rect ${box(lip)} rx="${lip[3] / 2}" fill="${mossOnDark}"/>` +
    (edge ? `<rect ${box(edge)} fill="${drop.slotLight}"/>` : '') +
    `</g><rect x="${o + 0.5}" y="${o + 0.5}" width="${side - 1}" height="${side - 1}" rx="${+(rx - 0.4).toFixed(3)}" fill="none" stroke="#FFFFFF" stroke-opacity="0.15"/></svg>`
  );
}

/** Drop's one-colour mark on the 256 grid: the tile with its seed as a hole, the back lip's ends, the front lip. */
const dropMark =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><title>Drop</title>` +
  `<defs><clipPath id="c"><rect width="256" height="158"/></clipPath></defs>` +
  `<path d="M44 138h32v12H44a6 6 0 0 1 0-12zM186 138h26a6 6 0 0 1 0 12h-26z"/>` +
  `<g clip-path="url(#c)"><path fill-rule="evenodd" transform="rotate(-15 128 116)" d="M108 66h40a28 28 0 0 1 28 28v40a28 28 0 0 1-28 28h-40a28 28 0 0 1-28-28V94a28 28 0 0 1 28-28zM128 98a16 16 0 1 0 0 32a16 16 0 1 0 0-32z"/></g>` +
  `<rect x="32" y="166" width="192" height="28" rx="14"/></svg>\n`;

/** The one-colour small cuts, on the 16 and 32 grids: no hole, the tile tipped 20°, the back lip, the front lip. */
function dropMarkSmall(n) {
  const { glyph: [gx, gy, gs, gr, cx, cy], backLip: [bx, by, bw], lip: [lx, ly, lw, lh] } = dropSmallCuts[n];
  const [clipH, backH] = n === 16 ? [9, 1] : [18, 2];
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}"><title>Drop</title>` +
    `<defs><clipPath id="c"><rect width="${n}" height="${clipH}"/></clipPath></defs>` +
    `<rect x="${bx}" y="${by}" width="${bw}" height="${backH}"/>` +
    `<g clip-path="url(#c)"><rect x="${gx}" y="${gy}" width="${gs}" height="${gs}" rx="${gr}" transform="rotate(-20 ${cx} ${cy})"/></g>` +
    `<rect x="${lx}" y="${ly}" width="${lw}" height="${lh}" rx="${lh / 2}"/></svg>\n`
  );
}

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

/** The drawing for a slot: the 16 cut at 16 px, the 32 cut at 32 px, the depth icon from 64 up. */
const dropAt = (side) => (side <= 32 ? dropSmallIcon(side <= 16 ? 16 : 32) : dropIcon());
write('apps/drop/icon.svg', dropIcon());
write('apps/drop/icon-small.svg', dropSmallIcon(32));
write('apps/drop/icon-small-16.svg', dropSmallIcon(16));
write('apps/drop/mark.svg', dropMark);
write('apps/drop/mark-small.svg', dropMarkSmall(16));
write('apps/drop/mark-small-32.svg', dropMarkSmall(32));
for (const [name, side] of iconset) {
  write(`apps/drop/Drop.iconset/${name}`, png(dropAt(side), side));
}
// iconutil ships with macOS; elsewhere the committed Drop.icns stays as it is.
if (process.platform === 'darwin') {
  execFileSync('iconutil', ['-c', 'icns', join(root, 'apps/drop/Drop.iconset'), '-o', join(root, 'apps/drop/Drop.icns')]);
  console.log('apps/drop/Drop.icns');
}

// Shelf (shelf.niduslabs.dev): the Tick, drawn in scripts/shelf-icon.mjs. Shelf is a website,
// so it gets web files only: a flat favicon, the .ico, and the depth icon for the home screen.
const shelfAccent = tokensRaw.app.shelf.color.accent;
const shelfColors = {
  ink,
  paper,
  accent: shelfAccent.$value.hex,
  accentOnDark: shelfAccent.$extensions['dev.niduslabs.modes'].dark.hex,
};
write('apps/shelf/icon.svg', shelfIcon(shelfColors));
write('apps/shelf/mark.svg', shelfMark());
write('apps/shelf/favicon.svg', shelfFavicon(shelfColors));
write(
  'apps/shelf/favicon.ico',
  ico([
    { size: 16, data: png(shelfSmallIcon(shelfColors, 16), 16) },
    { size: 32, data: png(shelfSmallIcon(shelfColors, 32), 32) },
    { size: 48, data: png(shelfFlat48(shelfColors), 48) },
  ]),
);
write('apps/shelf/apple-touch-icon.png', png(shelfWebIcon(shelfColors, 'touch'), 180));
write('apps/shelf/icon-192.png', png(shelfWebIcon(shelfColors, 'any'), 192));
write('apps/shelf/icon-512.png', png(shelfWebIcon(shelfColors, 'any'), 512));
write('apps/shelf/icon-maskable-512.png', png(shelfWebIcon(shelfColors, 'maskable'), 512));

// Pane: the macOS app icon ("Behind glass"), drawn in scripts/pane-icon.mjs. The depth icon is
// used from 64 px up; 32 and 16 px have their own pixel-grid cuts.
const paneAt = (side) => (side <= 16 ? paneSmallIcon(tokens.color, 16) : side <= 32 ? paneSmallIcon(tokens.color, 32) : paneIcon(tokens.color));
write('apps/pane/icon.svg', paneIcon(tokens.color));
write('apps/pane/icon-32.svg', paneSmallIcon(tokens.color, 32));
write('apps/pane/icon-16.svg', paneSmallIcon(tokens.color, 16));
write('apps/pane/mark.svg', paneMark());
write('apps/pane/mark-32.svg', paneMarkSmall(32));
write('apps/pane/mark-16.svg', paneMarkSmall(16));
for (const [name, svg] of Object.entries(paneLayers(tokens.color))) {
  write(`apps/pane/layers/${name}.svg`, svg);
}
for (const side of [1024, 512, 256, 128]) {
  write(`apps/pane/png/icon-${side}.png`, png(paneAt(side), side));
}
for (const [name, side] of iconset) {
  const data = png(paneAt(side), side);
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
// The website's favicon: the 32 px art on a tile that fills the canvas.
write('apps/pane/favicon.svg', paneSmallIcon(tokens.color, 'favicon'));
write('apps/pane/favicon-32.png', png(paneSmallIcon(tokens.color, 'favicon'), 32));
// iconutil ships with macOS; elsewhere the committed Pane.icns stays as it is.
if (process.platform === 'darwin') {
  execFileSync('iconutil', ['-c', 'icns', join(root, 'apps/pane/Pane.iconset'), '-o', join(root, 'apps/pane/Pane.icns')]);
  console.log('apps/pane/Pane.icns');
}

// Keys: the Seal with a keyhole, drawn in scripts/keys-icon.mjs. The full cut is used from 64 px up; 32 and
// 16 px have their own cuts. The web icons in apps/keys/web/ are copied into the keys repo by its sync script.
const keysAt = (side) => (side <= 16 ? keysSmallIcon(16) : side <= 32 ? keysSmallIcon(32) : keysIcon());
write('apps/keys/icon.svg', keysIcon());
write('apps/keys/icon-32.svg', keysSmallIcon(32));
write('apps/keys/icon-16.svg', keysSmallIcon(16));
write('apps/keys/mark.svg', keysMark());
write('apps/keys/mark-32.svg', keysSmallMark(32));
write('apps/keys/mark-16.svg', keysSmallMark(16));
for (const [name, side] of iconset) {
  write(`apps/keys/Keys.iconset/${name}`, png(keysAt(side), side));
}
write('apps/keys/web/favicon.svg', keysSmallIcon(32));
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
