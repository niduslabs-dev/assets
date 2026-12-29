/**
 * The stamp on every generated token file: which token values it was built
 * from (`source`) and a hash of the rest of the file (`body`). Apps check
 * `body` in CI without this repo, to catch an edit by hand; `scripts run
 * tokens` compares both with `dist/tokens/` to say which copies are behind.
 */
import { createHash } from 'node:crypto';
import { extname } from 'node:path';

import { kitEntries } from './emit-json.mjs';

const HASH_LENGTH = 12;
export const STAMP = /^.*tokens-stamp: source=([0-9a-f]{12}) body=([0-9a-f]{12}).*\n/m;

const COMMENT = {
  '.swift': (text) => `// ${text}`,
  '.ts': (text) => `// ${text}`,
  '.css': (text) => `/* ${text} */`,
  '.json': (text) => `  "$stamp": ${JSON.stringify(text)},`,
};

export const hash = (text) => createHash('sha256').update(text).digest('hex').slice(0, HASH_LENGTH);

/** The version of a set of tokens: their paths, types and values. Order and descriptions don't count. */
export function sourceOf(tokens) {
  const values = Object.entries(kitEntries(tokens)).map(([path, { description, ...entry }]) => [path, entry]);
  return hash(JSON.stringify(values.toSorted(([a], [b]) => (a < b ? -1 : 1))));
}

/** The file with its stamp as the second line. */
export function stamped(file, text, source) {
  const comment = COMMENT[extname(file)];
  if (!comment) throw new Error(`${file}: no comment style for a stamp`);
  const firstLineEnd = text.indexOf('\n') + 1;
  const line = comment(`tokens-stamp: source=${source} body=${hash(text)}`);
  return `${text.slice(0, firstLineEnd)}${line}\n${text.slice(firstLineEnd)}`;
}

/** A stamped file's parts: its stamp, and whether the rest still matches it. `null` when it has no stamp. */
export function readStamp(text) {
  const match = text.match(STAMP);
  if (!match) return null;
  return { source: match[1], body: match[2], intact: hash(text.replace(STAMP, '')) === match[2] };
}
