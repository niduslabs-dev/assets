import { css } from './colour.mjs';
import { GENERATED_NOTE } from './model.mjs';
import { MODES, ROLES } from './palette.mjs';

const RATIO_DECIMALS = 100;
/** Ratios are rounded down, so a shown figure never passes when the real one fails. */
const floor2 = (ratio) => Math.floor(ratio * RATIO_DECIMALS) / RATIO_DECIMALS;

/**
 * Every app's palette for the kit page: its inputs, each role as CSS per look,
 * and the contrast gate's 30 pairs per look as the generator measured them.
 */
export function palettesJson(palettes) {
  const out = {};
  for (const [name, { input, palette, gates }] of Object.entries(palettes)) {
    out[name] = {
      inputs: {
        accentHue: input.accentHue,
        accentChroma: input.accentChroma,
        neutralHue: input.neutralHue,
        neutralTint: input.neutralTint,
      },
      roles: Object.fromEntries(ROLES.map((role) => [role, Object.fromEntries(MODES.map((mode) => [mode, css(palette[role][mode])]))])),
      gate: Object.fromEntries(
        MODES.map((mode) => [mode, gates[mode].map(({ fg, bg, min, ratio, pass }) => ({ fg, bg, min, ratio: floor2(ratio), pass }))]),
      ),
    };
  }
  return `${JSON.stringify({ $note: GENERATED_NOTE, modes: MODES, palettes: out }, null, 2)}\n`;
}
