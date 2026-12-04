/**
 * Builds every framework's tokens from `tokens.json` (Design Tokens Format
 * Module 2025.10). Outputs go to `dist/tokens/` and are committed, so an app
 * can copy one without running this. Run `npm run build:tokens`; never edit
 * the outputs. `--check` exits 1 when a committed output is stale.
 *
 * Each app with a palette (`app.<name>.palette`) also gets its own outputs in
 * `dist/tokens/<name>/`, with every `color.role` generated from its inputs
 * (`palette.mjs`). Every palette must pass the contrast gate in all four
 * looks, or the build and the check fail.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { cssFile } from './emit-css.mjs';
import { kitJson } from './emit-json.mjs';
import { palettesJson } from './emit-palettes.mjs';
import { swiftFile } from './emit-swift.mjs';
import { typescriptFile } from './emit-ts.mjs';
import { splitoFile } from './emit-splito.mjs';
import { flatten, rgba, scopedGroups } from './model.mjs';
import { MODES, gate, generate, isPaletteInput, paletteInputs, readSteps, sharedPalette } from './palette.mjs';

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
const shared = sharedPalette(tokens);
const steps = readSteps(shared, shared.actionPrimary.light);
const inputs = paletteInputs(source);
const palettes = {};
let failures = 0;
const fail = (message) => {
  failures += 1;
  console.error(message);
};
for (const [name, input] of Object.entries(inputs)) {
  const palette = generate(input, steps);
  const gates = Object.fromEntries(MODES.map((mode) => [mode, gate(palette, mode)]));
  for (const mode of MODES) {
    for (const row of gates[mode].filter((r) => !r.pass)) {
      fail(`contrast: ${name} ${mode}: ${row.fg} on ${row.bg} ${row.ratio.toFixed(2)}:1, needs ${row.min}:1`);
    }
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
  palettes[name] = { input, palette, gates };
}

/** A generated colour as a token-file value. */
function colourValue({ r, g, b, a }) {
  const value = { colorSpace: 'srgb', components: [r, g, b] };
  if (a !== undefined && a < 1) value.alpha = a;
  return value;
}

/** An app's tokens: the shared ones with each role from its palette, plus its own `app.<name>` group. */
function appTokens(name, palette) {
  const own = all.filter((token) => token.path.startsWith(`app.${name}.`) && outputsOf(token) !== null);
  return [...tokens, ...own].map((token) => {
    const role = token.path.startsWith('color.role.') && token.path.slice('color.role.'.length);
    if (!role) return token;
    const modes = Object.fromEntries(MODES.map((mode) => [mode, colourValue(palette[role][mode])]));
    return { ...token, value: modes.light, modes };
  });
}

const APP_OUTPUTS = {
  css: (name, t) => [`${name}/tokens.css`, cssFile(t)],
  ts: (name, t) => [`${name}/tokens.ts`, typescriptFile(t)],
  swift: (name, t) => [`${name}/ThemeTokens.swift`, swiftFile(t)],
};

const outputs = {
  'ThemeTokens.swift': swiftFile(tokens),
  'tokens.css': cssFile(tokensWith('css')),
  'tokens.ts': typescriptFile(tokens),
  'tokens.kit.json': kitJson(kitTokens),
  'palettes.kit.json': palettesJson(palettes),
};
for (const [name, { input, palette }] of Object.entries(palettes)) {
  for (const output of input.outputs) {
    if (output === 'splito') {
      outputs['splito.ts'] = splitoFile(all, palette, input.roleKeys);
      continue;
    }
    if (!APP_OUTPUTS[output]) throw new Error(`app.${name}.palette: unknown output ${output}`);
    const [file, text] = APP_OUTPUTS[output](name, appTokens(name, palette));
    outputs[file] = text;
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
