#!/usr/bin/env node
/**
 * Renders Splito's store art from apps/splito/store-art/art.html:
 * six App Store frames (1320×2868), six Play frames (1080×1920) and the Play
 * feature graphic (1024×500), as 24-bit RGB PNGs with no alpha.
 *
 * The art is HTML and CSS (shadows, SVG filters, web fonts), so it is drawn by a
 * browser: Helium through agent-browser, the studio's browser for automation.
 * agent-browser must be on PATH. The script serves the art folder on a free
 * localhost port, renders in its own agent-browser session and closes both.
 *
 * Run by hand: `npm run render:splito`. With `--header`, renders only the App Store
 * product-page Header options (frames `hdr*`, at 5244×2950 and 3840×1646, each also
 * with Apple's art safe area drawn over it, `&ov=1`) into `.claude/screens/store-header/`,
 * a gitignored scratch folder, until one is approved. Header PNGs carry an sRGB ICC profile.
 */
import { execFile } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { deflateSync } from 'node:zlib';
import { PNG } from 'pngjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const artDir = join(root, 'apps/splito/store-art');
const session = `splito-store-art-${process.pid}`;

/** Frame keys in store order, with the file name each is written to. */
const frames = [
  ['1', '01-owed'],
  ['2', '02-group-chat'],
  ['3', '03-by-items'],
  ['4', '04-payments'],
  ['5', '05-settled'],
  ['6', '06-activity'],
];

/**
 * Each target: the viewport in CSS pixels and the device scale that lands on the
 * store's exact size. Play frames are authored 440 wide and zoomed to 360 by the page.
 */
const targets = [
  { dir: 'apps/splito/screenshots/app-store', query: '', viewport: [440, 956, 3], size: [1320, 2868] },
  { dir: 'apps/splito/screenshots/play', query: '&p=play', viewport: [360, 640, 3], size: [1080, 1920] },
];

/** Header options: frame key and file name. Rendered only with `--header`. */
const headerFrames = [
  ['hdr1', 'hdr1-phones'],
  ['hdr2', 'hdr2-owed'],
  ['hdr3', 'hdr3-receipt'],
  ['hdr3big', 'hdr3big-receipt'],
];

/** Header sizes App Store Connect accepts, authored at half size and rendered at 2x. */
const headerTargets = [
  { suffix: 'wide', query: '&s=wide', viewport: [2622, 1475, 2], size: [5244, 2950] },
  { suffix: 'ultra', query: '&s=ultra', viewport: [1920, 823, 2], size: [3840, 1646] },
];
const headerDir = '.claude/screens/store-header';
const headerOnly = process.argv.includes('--header');

const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain',
};

const server = createServer((request, response) => {
  const path = normalize(decodeURIComponent(new URL(request.url, 'http://x').pathname)).replace(/^\/+/, '');
  const file = join(artDir, path);
  if (!file.startsWith(artDir)) {
    response.writeHead(403).end();
    return;
  }
  try {
    const body = readFileSync(file);
    response.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' }).end(body);
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}/art.html`;

const run = promisify(execFile);

/**
 * One agent-browser command in this script's own session. Async, so this process's
 * server keeps answering the browser while the command runs.
 */
async function browser(...args) {
  const { stdout } = await run('agent-browser', ['--session', session, ...args], { encoding: 'utf8' });
  return stdout;
}

/** Opens a frame (once more if the first navigation is aborted, as a fresh session's can be), waits for its fonts and images, and returns the screenshot as a PNG buffer. */
async function capture(query, scratch) {
  await browser('open', `${base}?${query}`).catch(() => browser('open', `${base}?${query}`));
  await browser('eval', 'document.fonts.ready.then(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {})))).then(() => true)');
  await browser('wait', '300');
  const file = join(scratch, 'shot.png');
  await browser('screenshot', file);
  return readFileSync(file);
}

/** Re-encodes a screenshot as 24-bit RGB (colour type 2), checking its size. */
function toRgb(buffer, [width, height], name) {
  const image = PNG.sync.read(buffer);
  if (image.width !== width || image.height !== height) {
    throw new Error(`${name}: rendered ${image.width}×${image.height}, expected ${width}×${height}`);
  }
  return PNG.sync.write(image, { colorType: 2, inputHasAlpha: true });
}

/** macOS's sRGB ICC profile, embedded in the header PNGs so App Store Connect reads their colours as sRGB. */
const srgbProfile = '/System/Library/ColorSync/Profiles/sRGB Profile.icc';

/** Inserts an `iCCP` chunk (the sRGB profile, deflated) right after the PNG's IHDR chunk. */
function withSrgb(png) {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (bytes) => {
    let c = 0xffffffff;
    for (const b of bytes) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const body = Buffer.concat([Buffer.from('iCCP'), Buffer.from('sRGB\0\0', 'latin1'), deflateSync(readFileSync(srgbProfile))]);
  const chunk = Buffer.alloc(body.length + 8);
  chunk.writeUInt32BE(body.length - 4, 0);
  body.copy(chunk, 4);
  chunk.writeUInt32BE(crc(body), body.length + 4);
  const ihdrEnd = 8 + 8 + 13 + 4;
  return Buffer.concat([png.subarray(0, ihdrEnd), chunk, png.subarray(ihdrEnd)]);
}

const scratch = mkdtempSync(join(tmpdir(), 'splito-store-art-'));
const write = (path, data) => {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), data);
  console.log(`wrote ${path}`);
};

try {
  await browser('open', 'about:blank').catch(() => {});
  if (headerOnly) {
    for (const target of headerTargets) {
      await browser('set', 'viewport', ...target.viewport.map(String));
      for (const [key, name] of headerFrames) {
        for (const [overlay, tail] of [['', ''], ['&ov=1', '-overlay']]) {
          const file = `${name}-${target.suffix}${tail}`;
          write(`${headerDir}/${file}.png`, withSrgb(toRgb(await capture(`f=${key}${target.query}${overlay}`, scratch), target.size, file)));
        }
      }
    }
  }
  for (const target of headerOnly ? [] : targets) {
    await browser('set', 'viewport', ...target.viewport.map(String));
    for (const [key, name] of frames) {
      const png = await capture(`f=${key}${target.query}`, scratch);
      write(`${target.dir}/${name}.png`, toRgb(png, target.size, name));
    }
  }
  if (!headerOnly) {
    await browser('set', 'viewport', '512', '250', '2');
    write('apps/splito/google-play-feature-graphic.png', toRgb(await capture('f=fg', scratch), [1024, 500], 'feature graphic'));
  }
} finally {
  try {
    await browser('close');
  } catch {
    /* the session may already be gone */
  }
  server.close();
  rmSync(scratch, { recursive: true, force: true });
}
