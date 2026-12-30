/**
 * Prints which token values `tokens.json` holds and since when: `{ "version", "changed" }`.
 * `version` is a hash of every token's value; descriptions and order don't count. `changed` is
 * the day of the commit that brought these values in, or `null` while they aren't committed.
 * `scripts run tokens` saves both for the Tokens page.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { flatten } from './model.mjs';
import { sourceOf } from './stamp.mjs';

const root = join(import.meta.dirname, '..', '..');
const FILE = 'tokens.json';
const MAX_BUFFER = 64 * 1024 * 1024;

export const versionOf = (text) => sourceOf(flatten(JSON.parse(text)));

/** The day the newest run of commits with `version` began. `commits` is newest first, `[{ id, day }]`. */
export function changedOn(version, commits, versionAt) {
  let day = null;
  for (const commit of commits) {
    if (versionAt(commit.id) !== version) break;
    day = commit.day;
  }
  return day;
}

const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: MAX_BUFFER });

/** `null` for a commit whose file these scripts can't read. */
function versionAtCommit(id) {
  try {
    return versionOf(git('show', `${id}:${FILE}`));
  } catch {
    return null;
  }
}

if (import.meta.main) {
  const version = versionOf(readFileSync(join(root, FILE), 'utf8'));
  const commits = git('log', '--format=%H %cs', '--', FILE)
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const [id, day] = line.split(' ');
      return { id, day };
    });
  console.log(JSON.stringify({ version, changed: changedOn(version, commits, versionAtCommit) }));
}
