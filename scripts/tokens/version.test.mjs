import assert from 'node:assert/strict';
import { test } from 'node:test';

import { changedOn, versionOf } from './version.mjs';

const file = (value, description) =>
  JSON.stringify({ space: { $type: 'dimension', s: { $value: { value, unit: 'px' }, $description: description } } });

test('a version follows the values, not the descriptions', () => {
  assert.equal(versionOf(file(8, 'Small.')), versionOf(file(8, 'Smaller.')));
  assert.notEqual(versionOf(file(8, 'Small.')), versionOf(file(9, 'Small.')));
});

test('the day is the commit that brought the values in', () => {
  const versions = { d: 'new', c: 'new', b: 'old', a: 'new' };
  const commits = Object.keys(versions).map((id) => ({ id, day: `day ${id}` }));
  assert.equal(changedOn('new', commits, (id) => versions[id]), 'day c');
  assert.equal(changedOn('not committed', commits, (id) => versions[id]), null);
});
