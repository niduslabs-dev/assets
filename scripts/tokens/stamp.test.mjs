import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import { readStamp, sourceOf, stamped } from './stamp.mjs';

const dist = join(import.meta.dirname, '..', '..', 'dist', 'tokens');
const files = readdirSync(dist, { recursive: true }).filter((name) => /\.(swift|ts|css|json)$/.test(name));
const size = (path, value, description) => ({ path, type: 'dimension', value: { value, unit: 'px' }, description });

test('every built file has an intact stamp on its second line', () => {
  assert.ok(files.length > 0);
  for (const name of files) {
    const text = readFileSync(join(dist, name), 'utf8');
    assert.match(text.split('\n')[1], /tokens-stamp: /, name);
    assert.equal(readStamp(text)?.intact, true, name);
  }
});

test('an edit anywhere breaks the stamp, on a value or a comment', () => {
  for (const name of files) {
    const text = readFileSync(join(dist, name), 'utf8');
    assert.equal(readStamp(`${text} `).intact, false, name);
    assert.equal(readStamp(text.replace('Generated', 'generated')).intact, false, name);
  }
});

test('JSON stays JSON', () => {
  for (const name of files.filter((file) => file.endsWith('.json'))) {
    assert.match(JSON.parse(readFileSync(join(dist, name), 'utf8')).$stamp, /^tokens-stamp: /);
  }
});

test('the source changes with a value or a new token, not with order or a description', () => {
  const base = sourceOf([size('a', 1), size('b', 2)]);
  assert.equal(sourceOf([size('b', 2), size('a', 1, 'why')]), base);
  assert.notEqual(sourceOf([size('a', 1), size('b', 3)]), base);
  assert.notEqual(sourceOf([size('a', 1), size('b', 2), size('c', 3)]), base);
});

test('a file without a stamp reads as null, an unknown type throws', () => {
  assert.equal(readStamp('plain\n'), null);
  assert.throws(() => stamped('tokens.xml', 'a\n', 'x'));
});
