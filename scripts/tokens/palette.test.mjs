import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import { apcaContrast } from './apca.mjs';
import { css, deltaE, over, toOklch } from './colour.mjs';
import { MODES, STEPS, gate, generate, isDark, paletteInputs } from './palette.mjs';

const root = join(import.meta.dirname, '..', '..');
const source = JSON.parse(readFileSync(join(root, 'tokens.json'), 'utf8'));
const apps = Object.entries(paletteInputs(source));
const built = Object.fromEntries(apps.map(([name, input]) => [name, generate(input)]));
/** The dark ground's band: a near-black with a little light in it. */
const GROUND_L = [0.13, 0.17];
const GROUND_C_MAX = 0.02;
/** The lightest text step in dark stays below pure white. */
const TOP_L = 0.951;

test('every app has a 12-step accent and neutral scale in every look, ordered by lightness', () => {
  for (const [name, { scales }] of Object.entries(built)) {
    for (const mode of MODES) {
      for (const which of ['accent', 'neutral']) {
        const L = scales[mode][which].map((c) => toOklch(c).L);
        assert.equal(L.length, STEPS, `${name} ${mode} ${which}`);
        for (let i = 1; i < STEPS; i += 1) {
          const ok = isDark(mode) ? L[i] >= L[i - 1] : L[i] <= L[i - 1];
          assert.ok(ok, `${name} ${mode} ${which}: step ${i + 1} (${L[i].toFixed(3)}) out of order after ${L[i - 1].toFixed(3)}`);
        }
      }
    }
  }
});

test('the accent is most colourful at its solid in light', () => {
  for (const [name, { scales }] of Object.entries(built)) {
    const C = scales.light.accent.map((c) => toOklch(c).C);
    assert.ok(C[8] >= Math.max(...C) - 0.005, `${name}: step 9 chroma ${C[8].toFixed(3)}, max ${Math.max(...C).toFixed(3)}`);
  }
});

test('dark grounds are good blacks: near-black, faintly tinted, never #000', () => {
  for (const [name, { scales, roles }] of Object.entries(built)) {
    const ground = scales.dark.neutral[0];
    const { L, C } = toOklch(ground);
    assert.ok(L >= GROUND_L[0] && L <= GROUND_L[1], `${name}: dark ground L ${L.toFixed(3)}`);
    assert.ok(C < GROUND_C_MAX, `${name}: dark ground C ${C.toFixed(3)}`);
    assert.notEqual(css(ground), '#000000');
    assert.equal(css(roles.surfaceBaseSolid.dark), css(ground));
    assert.ok(toOklch(roles.textPrimary.dark).L <= TOP_L, `${name}: dark text is pure white`);
  }
});

test('raised surfaces step lighter in dark', () => {
  for (const [name, { roles }] of Object.entries(built)) {
    const L = (role) => toOklch(roles[role].dark).L;
    const card = toOklch(over(roles.surfaceCard.dark, roles.surfaceBaseSolid.dark)).L;
    assert.ok(card > L('surfaceBaseSolid'), `${name}: card`);
    assert.ok(L('surfaceRaised') > card, `${name}: raised`);
  }
});

test("the dark solid is designed for dark, not the light one reused", () => {
  for (const [name, { roles }] of Object.entries(built)) {
    assert.ok(deltaE(roles.actionPrimary.dark, roles.actionPrimary.light) > 2, `${name}: dark solid equals light`);
  }
});

test('every palette passes the gate: 33 pairs in each look', () => {
  for (const [name, { roles }] of Object.entries(built)) {
    for (const mode of MODES) {
      const rows = gate(roles, mode);
      assert.equal(rows.length, 33);
      assert.deepEqual(rows.filter((row) => !row.pass), [], `${name} ${mode}`);
      for (const row of rows.filter((r) => r.min === 4.5)) assert.ok(row.lc > 0, `${name} ${mode} ${row.fg}: no APCA figure`);
    }
  }
});

test('a palette too pale for white text fails the gate', () => {
  const [, input] = apps[0];
  const { roles } = generate({ ...input, overrides: [{ role: 'actionPrimary', value: '#C8E0C0' }] });
  assert.ok(gate(roles, 'light').some((row) => row.fg === 'onAction' && row.bg === 'actionPrimary' && !row.pass));
});

test('the solid stands 3:1 off the page and a card, and a deep dark solid that does not fails', () => {
  for (const [name, { roles }] of Object.entries(built)) {
    for (const mode of MODES) {
      const solid = gate(roles, mode).filter((row) => row.fg === 'actionPrimary');
      assert.deepEqual(solid.map((row) => row.bg), ['surfaceBase', 'surfaceCard'], name);
      assert.ok(solid.every((row) => row.pass && row.min === 3), `${name} ${mode}`);
    }
  }
  const [, input] = apps.find(([name]) => name === 'drop');
  const { roles } = generate({ ...input, darkSolid: 'deep' });
  assert.ok(gate(roles, 'dark').some((row) => row.fg === 'actionPrimary' && !row.pass), 'a deep dark solid should fail on a card');
});

test('every app glows in dark unless it asks otherwise', () => {
  for (const [name, input] of apps) assert.equal(input.darkSolid, 'glow', name);
});

test('a dark card lifts whatever it sits on, so a selected menu row is lighter than the menu', () => {
  for (const [name, { roles }] of Object.entries(built)) {
    const menu = over(roles.surfaceMenu.dark, roles.surfaceBaseSolid.dark);
    const selected = over(roles.surfaceCard.dark, menu);
    assert.ok(toOklch(selected).L > toOklch(menu).L, name);
  }
});

test('status colours report their distance from the accent', () => {
  for (const [name, { distance }] of Object.entries(built)) {
    for (const status of ['danger', 'warning', 'success']) assert.ok(Number.isFinite(distance[status].dE), `${name} ${status}`);
  }
});

test('APCA matches the published reference values', () => {
  // From the apca-w3 README (0.0.98G-4g): text first, then background.
  const known = [
    ['#888888', '#FFFFFF', 63.056469930209424],
    ['#FFFFFF', '#888888', -68.54146436644962],
    ['#000000', '#AAAAAA', 58.146262578561334],
    ['#AAAAAA', '#000000', -56.24113336839742],
  ];
  for (const [text, bg, lc] of known) assert.ok(Math.abs(apcaContrast(text, bg) - lc) < 1e-9, `${text} on ${bg}`);
  assert.equal(apcaContrast('#777777', '#777777'), 0);
});

test('the selected segment stands apart from its track in every look', () => {
  for (const [name, { roles }] of Object.entries(built)) {
    for (const mode of MODES) {
      const row = gate(roles, mode).find((r) => r.fg === 'surfacePill' && r.bg === 'track');
      assert.ok(row?.pass, `${name} ${mode}: pill on track ${row?.ratio.toFixed(2)}`);
    }
  }
});
