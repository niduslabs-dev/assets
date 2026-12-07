// Reads icons.consumers.json and makes, copies and checks every icon copy it lists.
// Format: README, "Where the icons go".

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

import { Resvg } from '@resvg/resvg-js';

/** The root a destination uses when it names none. */
const DEFAULT_ROOT = 'workspace';

/**
 * The config with every path resolved. A root's path is relative to the assets repo;
 * `ICONS_ROOT_<NAME>` (say `ICONS_ROOT_KEYS`) overrides it.
 */
export function loadConsumers(assetsDir, { file = 'icons.consumers.json', env = process.env } = {}) {
  const config = JSON.parse(readFileSync(join(assetsDir, file), 'utf8'));
  const roots = Object.fromEntries(
    Object.entries(config.roots).map(([name, path]) => [name, resolve(assetsDir, env[`ICONS_ROOT_${name.toUpperCase()}`] ?? path)]),
  );
  const entries = Object.entries(config.apps).flatMap(([app, list]) =>
    list.map((entry) => {
      const [rootName, rel] = entry.to.includes(':') ? entry.to.split(/:(.*)/s, 2) : [DEFAULT_ROOT, entry.to];
      if (!(rootName in roots)) throw new Error(`${app}: unknown root "${rootName}" in ${entry.to}`);
      const output = entry.out ?? entry.from;
      return { app, ...entry, output, source: join(assetsDir, output), rootName, root: roots[rootName], rel, dest: join(roots[rootName], rel) };
    }),
  );
  return { roots, entries };
}

const sha = (path) => createHash('sha256').update(readFileSync(path)).digest('hex');
const sameFile = (a, b) => existsSync(b) && sha(a) === sha(b);

/** The first folder of a destination: the repo it lands in, or the root's own repo for a root-level file. */
export function repoOf(entry) {
  const first = entry.rel.split('/')[0];
  const inRepo = existsSync(join(entry.root, first, '.git'));
  return inRepo ? join(entry.root, first) : entry.root;
}

/**
 * Compares every destination with its build output. A root that isn't checked out is skipped.
 * Returns the stale (different), missing and skipped entries.
 */
export function checkConsumers({ entries }, { only } = {}) {
  const result = { ok: [], stale: [], missing: [], skipped: [] };
  for (const entry of entries) {
    if (only && entry.app !== only) continue;
    if (!existsSync(entry.source)) throw new Error(`${entry.app}: build output ${entry.output} is missing; run npm run build`);
    if (!existsSync(join(entry.root, entry.rel.split('/')[0]))) result.skipped.push(entry);
    else if (!existsSync(entry.dest)) result.missing.push(entry);
    else if (!sameFile(entry.source, entry.dest)) result.stale.push(entry);
    else result.ok.push(entry);
  }
  return result;
}

/** Copies every output whose destination differs or is missing. Returns the copied and skipped entries. */
export function syncConsumers(config, { only } = {}) {
  const { stale, missing, skipped } = checkConsumers(config, { only });
  const copied = [...stale, ...missing];
  for (const entry of copied) {
    mkdirSync(dirname(entry.dest), { recursive: true });
    copyFileSync(entry.source, entry.dest);
  }
  return { copied, skipped };
}

/** Each repo's destination files that differ from its last commit. */
export function needsCommit(entries) {
  const byRepo = new Map();
  for (const entry of entries) {
    const repo = repoOf(entry);
    if (!existsSync(repo)) continue;
    if (!byRepo.has(repo)) byRepo.set(repo, []);
    byRepo.get(repo).push(entry.dest);
  }
  const out = [];
  for (const [repo, files] of byRepo) {
    const status = execFileSync('git', ['-C', repo, 'status', '--porcelain', '--', ...new Set(files)], { encoding: 'utf8' });
    const changed = status.split('\n').filter(Boolean).map((line) => line.slice(3));
    if (changed.length) out.push({ repo, changed });
  }
  return out;
}

// Making outputs.

/** Width and height from a PNG's header. */
function pngSize(data) {
  return { width: data.readUInt32BE(16), height: data.readUInt32BE(20) };
}

/** The source as an SVG string: an SVG file as it is, a PNG wrapped in an SVG image. */
function asSvg(path) {
  const data = readFileSync(path);
  if (path.endsWith('.svg')) return data.toString('utf8');
  const { width, height } = pngSize(data);
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><image width="${width}" height="${height}" xlink:href="data:image/png;base64,${data.toString('base64')}"/></svg>`;
}

/** Sets the SVG's view box to `[x, y, w, h]` of its own units. */
function cropSvg(svg, [x, y, w, h]) {
  return svg.replace(/<svg\b[^>]*>/, (tag) =>
    tag
      .replace(/\sviewBox="[^"]*"/, '')
      .replace(/\swidth="[^"]*"/, '')
      .replace(/\sheight="[^"]*"/, '')
      .replace(/^<svg/, `<svg width="${w}" height="${h}" viewBox="${x} ${y} ${w} ${h}"`),
  );
}

function renderPng(sourcePath, side, crop) {
  const svg = crop ? cropSvg(asSvg(sourcePath), crop) : asSvg(sourcePath);
  return new Resvg(svg, { fitTo: { mode: 'width', value: side } }).render().asPng();
}

/** An .ico holding PNGs. */
function ico(images) {
  const header = Buffer.alloc(6 + images.length * 16);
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

const hasTool = (name) => {
  try {
    execFileSync('which', [name], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
};

/** WebP quality the studio tiles use. */
const WEBP_QUALITY = 90;

/**
 * Writes every `make` output: `png` (a width, with an optional `crop`), `webp` (the same, then
 * cwebp), `ico` (a list of sizes) and `icns` (an .iconset, without the `omit` files; iconutil).
 * Without cwebp or iconutil the committed output stays and a warning is printed.
 */
export function makeOutputs(assetsDir, { entries }, log = console.log) {
  const done = new Set();
  for (const entry of entries) {
    if (!entry.make || done.has(entry.output)) continue;
    done.add(entry.output);
    const { make } = entry;
    const out = join(assetsDir, entry.output);
    const src = join(assetsDir, entry.from);
    mkdirSync(dirname(out), { recursive: true });
    if (make.png) {
      writeFileSync(out, renderPng(src, make.png, make.crop));
    } else if (make.ico) {
      writeFileSync(out, ico(make.ico.map((size) => ({ size, data: renderPng(src, size, make.crop) }))));
    } else if (make.webp) {
      if (!hasTool('cwebp')) {
        log(`warning: cwebp not found; ${entry.output} left as committed`);
        continue;
      }
      const work = mkdtempSync(join(tmpdir(), 'icons-'));
      try {
        const png = join(work, 'in.png');
        writeFileSync(png, renderPng(src, make.webp, make.crop));
        execFileSync('cwebp', ['-quiet', '-q', String(make.quality ?? WEBP_QUALITY), '-metadata', 'none', png, '-o', out]);
      } finally {
        rmSync(work, { recursive: true, force: true });
      }
    } else if (make.icns) {
      if (!hasTool('iconutil')) {
        log(`warning: iconutil not found; ${entry.output} left as committed`);
        continue;
      }
      if (!statSync(src).isDirectory()) throw new Error(`${entry.app}: icns needs an .iconset folder, got ${entry.from}`);
      const work = mkdtempSync(join(tmpdir(), 'icons-'));
      try {
        const set = join(work, 'icon.iconset');
        cpSync(src, set, { recursive: true });
        for (const name of make.icns.omit ?? []) rmSync(join(set, name), { force: true });
        execFileSync('iconutil', ['-c', 'icns', set, '-o', out]);
      } finally {
        rmSync(work, { recursive: true, force: true });
      }
    } else {
      throw new Error(`${entry.app}: unknown make ${JSON.stringify(make)}`);
    }
    log(entry.output);
  }
}
