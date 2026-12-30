/**
 * Builds every framework's tokens from `tokens.json` (Design Tokens Format
 * Module 2025.10). Outputs go to `dist/tokens/` and are committed, so an app
 * can copy one without running this. Run `npm run build:tokens`; never edit
 * the outputs. `--check` exits 1 when a committed output is stale.
 *
 * Each app with a palette (`app.<name>.palette`) also gets its own outputs in
 * `dist/tokens/<name>/`: its two 12-step scales (`scale.accent.*`,
 * `scale.neutral.*`) and every `color.role` mapped to a step (`palette.mjs`).
 * Every palette must pass the contrast gate in all four looks, or the build
 * and the check fail.
 *
 * Every output carries a stamp (`stamp.mjs`): the version of the tokens it was
 * built from and a hash of its own text.
 *
 * A build ends by saving which apps are now behind (`save-status.mjs`).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { cssFile } from './emit-css.mjs';
import { kitJson } from './emit-json.mjs';
import { palettesJson } from './emit-palettes.mjs';
import { swiftFile } from './emit-swift.mjs';
import { typescriptFile } from './emit-ts.mjs';
import { splitoFile, splitoTokens } from './emit-splito.mjs';
import { flatten, rgba, scopedGroups } from './model.mjs';
import { MODES, STEPS, appGate, checkRoles, gate, generate, isPaletteInput, paletteInputs } from './palette.mjs';
import { saveStatus } from './save-status.mjs';
import { hash, sourceOf, stamped } from './stamp.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const outDir = join(root, 'dist', 'tokens');
const source = JSON.parse(readFileSync(join(root, 'tokens.json'), 'utf8'));
const all = flatten(source).filter((token) => !isPaletteInput(token.path));
const scopedOutputs = scopedGroups(source);
/** The outputs a token is limited to: its own list, else its app group's, else `null` (every output). */
const outputsOf = (token) =>
  token.outputs ??
  Object.entries(scopedOutputs).find(([prefix]) => token.path.startsWith(`${prefix}.`))?.[1] ??
  null;
/** The studio's shared tokens: everything but the tokens limited to some outputs. */
const tokens = all.filter((token) => outputsOf(token) === null);
/** The shared tokens plus those limited to outputs that include `output` (`kit`: `app.boards`, board-only values; `css`: `app.artifacts`, the site's own). */
const tokensWith = (output) =>
  all.filter((token) => {
    const outputs = outputsOf(token);
    return outputs === null || outputs.includes(output);
  });
const kitTokens = tokensWith('kit');

// ---- Palettes: generate, gate, check the tokens that must match a role.
checkRoles(tokens);
const inputs = paletteInputs(source);
const palettes = {};
let failures = 0;
const fail = (message) => {
  failures += 1;
  console.error(message);
};
for (const [name, input] of Object.entries(inputs)) {
  const { roles: palette, scales, statusHue, distance } = generate(input);
  const gates = Object.fromEntries(MODES.map((mode) => [mode, gate(palette, mode)]));
  for (const mode of MODES) {
    for (const row of gates[mode].filter((r) => !r.pass)) {
      fail(`contrast: ${name} ${mode}: ${row.fg} on ${row.bg} ${row.ratio.toFixed(2)}:1, needs ${row.min}:1`);
    }
  }
  const ownGate = appGate(palette, input.gate, all);
  for (const row of ownGate.filter((r) => !r.pass)) {
    fail(`contrast: ${name} ${row.mode}: ${row.fg} on ${row.bg} ${row.ratio.toFixed(2)}:1, needs ${row.min}:1 (${row.why})`);
  }
  for (const [path, role] of Object.entries(input.matches)) {
    const token = all.find((t) => t.path === path);
    if (!token) {
      fail(`palette ${name}: no token ${path} to match ${role}`);
      continue;
    }
    for (const mode of MODES) {
      const want = rgba(colourValue(palette[role][mode]));
      const have = rgba(token.modes[mode]);
      if (want.hex !== have.hex || want.alpha !== have.alpha) {
        fail(`palette ${name}: ${path} ${mode} is ${have.hex}, its palette's ${role} is ${want.hex}`);
      }
    }
  }
  palettes[name] = { input, palette, scales, statusHue, distance, gates };
}

/** A generated colour as a token-file value. */
function colourValue({ r, g, b, a }) {
  const value = { colorSpace: 'srgb', components: [r, g, b] };
  if (a !== undefined && a < 1) value.alpha = a;
  return value;
}

/** A palette role's value in each look, as token-file values. */
function roleModes(palette, role) {
  return Object.fromEntries(MODES.map((mode) => [mode, colourValue(palette[role][mode])]));
}

const SCALE_NAMES = { accent: 'its accent', neutral: 'its neutral' };
/** An app's two scales as colour tokens, `scale.accent.1` to `scale.neutral.12`, a value per look. */
function scaleTokens(name, scales) {
  return Object.keys(SCALE_NAMES).flatMap((which) =>
    Array.from({ length: STEPS }, (_, i) => {
      const modes = Object.fromEntries(MODES.map((mode) => [mode, colourValue(scales[mode][which][i])]));
      return {
        path: `scale.${which}.${i + 1}`,
        type: 'color',
        value: modes.light,
        modes,
        description: `Step ${i + 1} of ${SCALE_NAMES[which]} scale (palette.mjs).`,
      };
    }),
  );
}

/** An app's tokens: the shared ones with each role from its palette, its scales, and its own `app.<name>` group. */
function appTokens(name, palette, scales) {
  const own = all.filter((token) => token.path.startsWith(`app.${name}.`) && outputsOf(token) !== null);
  return [...tokens, ...scaleTokens(name, scales), ...own].map((token) => {
    const role = token.path.startsWith('color.role.') && token.path.slice('color.role.'.length);
    if (!role) return token;
    const modes = roleModes(palette, role);
    return { ...token, value: modes.light, modes };
  });
}

const APP_OUTPUTS = {
  css: ['tokens.css', cssFile],
  ts: ['tokens.ts', typescriptFile],
  swift: ['ThemeTokens.swift', swiftFile],
};

const outputs = {};
const write = (file, text, source) => {
  outputs[file] = stamped(file, text, source);
};
const writeTokens = (file, emit, list) => write(file, emit(list), sourceOf(list));

writeTokens('ThemeTokens.swift', swiftFile, tokens);
writeTokens('tokens.css', cssFile, tokensWith('css'));
writeTokens('tokens.ts', typescriptFile, tokens);
writeTokens('tokens.kit.json', kitJson, kitTokens);
const palettesText = palettesJson(palettes);
write('palettes.kit.json', palettesText, hash(palettesText));
for (const [name, { input, palette, scales }] of Object.entries(palettes)) {
  for (const output of input.outputs) {
    if (output === 'splito') {
      const roles = Object.entries(input.roleKeys).map(([key, role]) => ({ path: key, type: 'color', modes: roleModes(palette, role) }));
      const source = sourceOf([...splitoTokens(all, input.roleKeys), ...roles]);
      write('splito.ts', splitoFile(all, palette, input.roleKeys), source);
      continue;
    }
    if (!APP_OUTPUTS[output]) throw new Error(`app.${name}.palette: unknown output ${output}`);
    const [file, emit] = APP_OUTPUTS[output];
    writeTokens(`${name}/${file}`, emit, appTokens(name, palette, scales));
  }
}

const check = process.argv.includes('--check');
if (failures > 0 && !check) {
  console.error(`${failures} palette failure(s): fix the inputs in tokens.json. Nothing was written.`);
  process.exit(1);
}
let stale = 0;
for (const [name, text] of Object.entries(outputs)) {
  const path = join(outDir, name);
  if (check) {
    let current = '';
    try {
      current = readFileSync(path, 'utf8');
    } catch {
      current = '';
    }
    if (current !== text) {
      stale += 1;
      console.error(`stale: dist/tokens/${name}`);
    }
  } else {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
    console.log(`dist/tokens/${name}`);
  }
}
console.log(`${all.length} tokens (${tokens.length} shared); palettes: ${Object.keys(palettes).join(', ')}`);
if (failures > 0) console.error(`${failures} palette failure(s): fix the inputs in tokens.json.`);
if (stale > 0 || failures > 0) process.exit(1);
if (!check) saveStatus(root);
