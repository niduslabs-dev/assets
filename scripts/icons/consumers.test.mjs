import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, describe, it } from 'node:test';

import { checkConsumers, loadConsumers, syncConsumers } from './consumers.mjs';

const base = mkdtempSync(join(tmpdir(), 'icons-test-'));
after(() => rmSync(base, { recursive: true, force: true }));

/** A workspace with an assets repo, one sibling repo and an outside root, plus the given files. */
function fixture(name, files) {
  const dir = join(base, name);
  const put = (path, text) => {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  };
  put('ws/assets/icons.consumers.json', JSON.stringify({
    roots: { workspace: '..', keys: '../../keys' },
    apps: {
      drop: [
        { from: 'apps/drop/a.png', to: 'drop/Resources/a.png' },
        { from: 'apps/drop/b.png', to: 'website/public/b.png' },
      ],
      keys: [{ from: 'apps/keys/k.svg', to: 'keys:public/k.svg' }],
    },
  }));
  put('ws/assets/apps/drop/a.png', 'A');
  put('ws/assets/apps/drop/b.png', 'B');
  put('ws/assets/apps/keys/k.svg', 'K');
  for (const [path, text] of Object.entries(files)) put(path, text);
  return { assets: join(dir, 'ws/assets'), dir };
}

const paths = (entries) => entries.map((entry) => entry.to).sort();

describe('icon copies check', () => {
  it('passes when every copy matches', () => {
    const { assets } = fixture('ok', { 'ws/drop/Resources/a.png': 'A', 'ws/website/public/b.png': 'B', 'keys/public/k.svg': 'K' });
    const result = checkConsumers(loadConsumers(assets, { env: {} }));
    assert.equal(result.ok.length, 3);
    assert.deepEqual([...result.stale, ...result.missing, ...result.skipped], []);
  });

  it('lists stale and missing copies', () => {
    const { assets } = fixture('stale', { 'ws/drop/Resources/a.png': 'old', 'ws/website/public/.keep': '', 'keys/public/k.svg': 'K' });
    const result = checkConsumers(loadConsumers(assets, { env: {} }));
    assert.deepEqual(paths(result.stale), ['drop/Resources/a.png']);
    assert.deepEqual(paths(result.missing), ['website/public/b.png']);
  });

  it('skips a repo that is not checked out', () => {
    const { assets } = fixture('skip', { 'ws/drop/Resources/a.png': 'A', 'ws/website/public/b.png': 'B' });
    const result = checkConsumers(loadConsumers(assets, { env: {} }));
    assert.deepEqual(paths(result.skipped), ['keys:public/k.svg']);
    assert.deepEqual([...result.stale, ...result.missing], []);
  });

  it('reads a root from ICONS_ROOT_<NAME>', () => {
    const { assets, dir } = fixture('env', { 'elsewhere/public/k.svg': 'K' });
    const config = loadConsumers(assets, { env: { ICONS_ROOT_KEYS: join(dir, 'elsewhere') } });
    assert.deepEqual(paths(checkConsumers(config, { only: 'keys' }).ok), ['keys:public/k.svg']);
  });

  it('sync copies what differs, then the check passes', () => {
    const { assets, dir } = fixture('sync', { 'ws/drop/Resources/a.png': 'old', 'ws/website/.keep': '', 'keys/public/k.svg': 'K' });
    const config = loadConsumers(assets, { env: {} });
    assert.deepEqual(paths(syncConsumers(config).copied), ['drop/Resources/a.png', 'website/public/b.png']);
    assert.equal(readFileSync(join(dir, 'ws/drop/Resources/a.png'), 'utf8'), 'A');
    const after = checkConsumers(config);
    assert.deepEqual([...after.stale, ...after.missing], []);
  });

  it('fails when a build output is missing', () => {
    const { assets } = fixture('nobuild', {});
    rmSync(join(assets, 'apps/drop/a.png'));
    assert.throws(() => checkConsumers(loadConsumers(assets, { env: {} })), /npm run build/);
  });
});
