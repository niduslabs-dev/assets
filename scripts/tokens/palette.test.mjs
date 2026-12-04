import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import { deltaE, over } from './colour.mjs';
import { flatten } from './model.mjs';
import { MODES, ROLES, gate, generate, readSteps, sharedPalette, toOklchInputs } from './palette.mjs';

const root = join(import.meta.dirname, '..', '..');
const tokens = flatten(JSON.parse(readFileSync(join(root, 'tokens.json'), 'utf8')));
const shared = sharedPalette(tokens);
const steps = readSteps(shared, shared.actionPrimary.light);
/** Drop's ceiling for any role in any look: barely visible side by side. */
const BARELY = 1;

test('moss and ink in give the shared palette back', () => {
  const drop = generate(toOklchInputs(shared), steps);
  for (const role of ROLES) {
    for (const mode of MODES) {
      const ground = shared.surfaceBaseSolid[mode];
      const dE = deltaE(over(drop[role][mode], ground), over(shared[role][mode], ground));
      assert.ok(dE < BARELY, `${role} ${mode}: ΔE ${dE.toFixed(2)}`);
    }
  }
});

test('the gate measures 30 pairs and the shared palette passes it', () => {
  for (const mode of MODES) {
    const rows = gate(shared, mode);
    assert.equal(rows.length, 30);
    assert.deepEqual(rows.filter((row) => !row.pass), [], mode);
  }
});

test('a palette too pale for white text fails the gate', () => {
  const pale = generate({ accentHue: 100, accentChroma: 0.05, neutralHue: 100, neutralTint: 0, overrides: [{ role: 'actionPrimary', value: '#C8E0C0' }] }, steps);
  assert.ok(gate(pale, 'light').some((row) => row.fg === 'onAction' && row.bg === 'actionPrimary' && !row.pass));
});
