// Renders the GitHub README cards (one PNG per card, light and dark) into
// readme/cards/. GitHub strips CSS from READMEs, so each card is an image.
// Text is outlined with the Manrope fonts in scripts/fonts. Run with
// `npm run render:readme`.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { Resvg } from '@resvg/resvg-js';
import opentype from 'opentype.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'readme/cards');

const font = (file) => opentype.parse(readFileSync(join(root, 'scripts/fonts', file)).buffer);
const extraBold = font('Manrope-ExtraBold.ttf');
const medium = font('Manrope-Medium.ttf');

/** Light and dark values of a colour role from tokens.json. */
function role(name) {
  const tokens = JSON.parse(readFileSync(join(root, 'tokens.json'), 'utf8'));
  const token = tokens.color.role[name];
  const dark = token.$extensions?.['dev.niduslabs.modes']?.dark;
  return { light: token.$value.hex, dark: (dark ?? token.$value).hex };
}

const brand = JSON.parse(readFileSync(join(root, 'tokens.json'), 'utf8')).color.brand;
const palette = {
  card: { light: brand.paper.$value.hex, dark: role('surfaceBase').dark },
  border: { light: '#17161C1A', dark: '#F4F4F61F' },
  title: role('textPrimary'),
  body: role('textSecondary'),
  link: role('link'),
  badge: role('actionPrimary'),
  onBadge: { light: '#FFFFFF', dark: '#FFFFFF' },
  tile: { light: brand.ink.$value.hex, dark: brand.paper.$value.hex },
  seed: { light: brand.moss.$value.hex, dark: brand.mossOnDark.$value.hex },
};

/** Card size in points; PNGs render at 2x. The gutter is transparent so two cards sit apart. */
const card = { width: 440, height: 168, gutter: 6, radius: 18, pad: 24, icon: 64 };
const scale = 2;
const type = {
  title: { face: extraBold, size: 23, tracking: -0.02 },
  body: { face: medium, size: 15.5, tracking: 0, lineHeight: 22 },
  eyebrow: { face: extraBold, size: 11, tracking: 0.08 },
  link: { face: medium, size: 14, tracking: 0 },
};

/**
 * Icon kinds: `mac` icons carry Apple's built-in padding (an 824 of 1024 body),
 * so they're scaled up to fill the slot; `tile` icons are full-bleed squares
 * and get rounded corners; `mark` is the Nidus mark, drawn here.
 */
const macBody = 824 / 1024;

const cards = [
  {
    id: 'work',
    icon: { kind: 'tile', file: 'readme/logos/headout.png' },
    eyebrow: 'At work',
    title: 'Headout',
    body: 'Software Engineer on the Distribution team.',
    link: 'jatinkumar.dev',
  },
  {
    id: 'nidus',
    icon: { kind: 'mark' },
    eyebrow: 'After hours',
    title: 'Nidus Labs',
    body: 'A home for little ideas. My one-person studio making small apps.',
    link: 'github.com/niduslabs-dev',
  },
  {
    id: 'pane',
    icon: { kind: 'mac', file: 'apps/pane/png/icon-512.png' },
    eyebrow: 'Mac',
    title: 'Pane',
    body: 'The Android emulator in a clean Mac window, inside a device frame.',
    link: 'niduslabs.dev/pane',
  },
  {
    id: 'drop',
    icon: { kind: 'mac', file: 'apps/drop/Drop.iconset/icon_256x256@2x.png' },
    eyebrow: 'Mac',
    title: 'Drop',
    body: 'Install Mac apps from a disk image in one click, without mounting it.',
    link: 'niduslabs.dev/drop',
  },
  {
    id: 'shelf',
    icon: { kind: 'tile', file: 'apps/shelf/icon-512.png' },
    eyebrow: 'Web',
    title: 'Shelf',
    body: 'A small registry of Chromium extensions for Helium and ungoogled-chromium.',
    link: 'shelf.niduslabs.dev',
  },
  {
    id: 'device',
    icon: { kind: 'mac', file: 'apps/device/png/icon-512.png' },
    eyebrow: 'Command line',
    title: 'Device',
    body: 'Let your coding agent use an app on the iOS Simulator or Android emulator.',
    link: 'github.com/niduslabs-dev/device',
  },
  {
    id: 'splito',
    icon: { kind: 'tile', file: 'apps/splito/google-play-icon-512.png' },
    eyebrow: 'Mobile',
    title: 'Splito',
    body: 'Split expenses. Stay friends. Settle up over UPI, on iPhone and Android.',
    link: 'niduslabs.dev/splito',
  },
  {
    id: 'keys',
    icon: { kind: 'mac', file: 'apps/keys/Keys.iconset/icon_256x256@2x.png' },
    eyebrow: 'Self-hosted',
    title: 'Keys',
    body: 'A vault that knows what a .p8 is. End-to-end encrypted.',
    link: 'github.com/jatindotdev/keys',
  },
];

/** Text outlined as one SVG path, with kerning and tracking (in em). */
function textPath(style, text, x, baseline) {
  const { face, size, tracking } = style;
  const unit = size / face.unitsPerEm;
  const glyphs = face.stringToGlyphs(text);
  const parts = [];
  let pen = x;
  glyphs.forEach((glyph, i) => {
    parts.push(glyph.getPath(pen, baseline, size).toPathData(2));
    pen += glyph.advanceWidth * unit + tracking * size;
    const next = glyphs[i + 1];
    if (next) pen += face.getKerningValue(glyph, next) * unit;
  });
  return { d: parts.join(''), width: pen - x - tracking * size };
}

/** Splits text into lines no wider than maxWidth. */
function wrap(style, text, maxWidth) {
  const lines = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && textPath(style, next, 0, 0).width > maxWidth) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  lines.push(line);
  return lines;
}

const dataUri = (file) => `data:image/png;base64,${readFileSync(join(root, file)).toString('base64')}`;

function iconSvg(icon, x, y, size, mode) {
  if (icon.kind === 'mac') {
    const full = size / macBody;
    const offset = (full - size) / 2;
    return `<image href="${dataUri(icon.file)}" x="${x - offset}" y="${y - offset}" width="${full}" height="${full}"/>`;
  }
  if (icon.kind === 'tile') {
    const r = size * 0.225;
    return (
      `<clipPath id="tile"><rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${r}"/></clipPath>` +
      `<image href="${dataUri(icon.file)}" x="${x}" y="${y}" width="${size}" height="${size}" clip-path="url(#tile)"/>` +
      `<rect x="${x + 0.5}" y="${y + 0.5}" width="${size - 1}" height="${size - 1}" rx="${r}" fill="none" stroke="${palette.border[mode]}"/>`
    );
  }
  const s = size / 100;
  const tile = palette.tile[mode];
  const seed = palette.seed[mode];
  return (
    `<g transform="translate(${x} ${y}) scale(${s})">` +
    `<rect x="12" y="12" width="76" height="76" rx="24" fill="none" stroke="${tile}" stroke-width="8"/>` +
    `<circle cx="50" cy="62" r="9" fill="${seed}"/></g>`
  );
}

function cardSvg(c, mode) {
  const { width, height, gutter, radius, pad, icon } = card;
  const inner = { x: gutter, y: gutter, w: width - gutter * 2, h: height - gutter * 2 };
  const textX = inner.x + pad + icon + 18;
  const right = inner.x + inner.w - pad;
  const top = inner.y + pad;
  const parts = [
    `<rect x="${inner.x + 0.5}" y="${inner.y + 0.5}" width="${inner.w - 1}" height="${inner.h - 1}" rx="${radius}" fill="${palette.card[mode]}" stroke="${palette.border[mode]}"/>`,
    iconSvg(c.icon, inner.x + pad, top, icon, mode),
  ];

  const eyebrow = c.eyebrow.toUpperCase();
  const eyebrowWidth = textPath(type.eyebrow, eyebrow, 0, 0).width;
  if (c.badge) {
    const padX = 8;
    const h = 20;
    const x = right - eyebrowWidth - padX * 2;
    parts.push(`<rect x="${x}" y="${top}" width="${eyebrowWidth + padX * 2}" height="${h}" rx="${h / 2}" fill="${palette.badge[mode]}"/>`);
    parts.push(`<path d="${textPath(type.eyebrow, eyebrow, x + padX, top + 14).d}" fill="${palette.onBadge[mode]}"/>`);
  } else {
    parts.push(`<path d="${textPath(type.eyebrow, eyebrow, right - eyebrowWidth, top + 14).d}" fill="${palette.body[mode]}"/>`);
  }

  const titleBaseline = top + 22;
  parts.push(`<path d="${textPath(type.title, c.title, textX, titleBaseline).d}" fill="${palette.title[mode]}"/>`);

  const lines = wrap(type.body, c.body, right - textX);
  if (lines.length > 2) throw new Error(`${c.id}: body needs ${lines.length} lines; shorten it to fit 2`);
  lines.forEach((line, i) => {
    const baseline = titleBaseline + 28 + i * type.body.lineHeight;
    parts.push(`<path d="${textPath(type.body, line, textX, baseline).d}" fill="${palette.body[mode]}"/>`);
  });

  const linkText = `${c.link}  →`;
  parts.push(`<path d="${textPath(type.link, linkText, textX, inner.y + inner.h - pad + 2).d}" fill="${palette.link[mode]}"/>`);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${parts.join('')}</svg>`;
}

mkdirSync(outDir, { recursive: true });
for (const c of cards) {
  for (const mode of ['light', 'dark']) {
    const png = new Resvg(cardSvg(c, mode), { fitTo: { mode: 'width', value: card.width * scale } }).render().asPng();
    writeFileSync(join(outDir, `${c.id}-${mode}.png`), png);
  }
}
console.log(`Wrote ${cards.length * 2} cards to readme/cards/`);
