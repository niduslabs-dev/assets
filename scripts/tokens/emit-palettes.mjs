import { css } from './colour.mjs';
import { GENERATED_NOTE } from './model.mjs';
import { MODES, ROLES, STATUS_MIN_DE } from './palette.mjs';

const RATIO_DECIMALS = 100;
/** Ratios are rounded down, so a shown figure never passes when the real one fails. */
const floor2 = (ratio) => Math.floor(ratio * RATIO_DECIMALS) / RATIO_DECIMALS;

const round = (x, places = 1) => Math.round(x * 10 ** places) / 10 ** places;

/**
 * Every app's palette for the kit page and the boards: its inputs, its two
 * scales and each role as CSS per look, the contrast gate's 30 pairs per look
 * as the generator measured them (with APCA Lc for text pairs), and how far
 * each status sits from the accent.
 */
export function palettesJson(palettes) {
  const out = {};
  for (const [name, { input, palette, scales, statusHue, distance, gates }] of Object.entries(palettes)) {
    out[name] = {
      inputs: {
        accentHue: input.accentHue,
        accentChroma: input.accentChroma,
        neutralHue: input.neutralHue,
        neutralTint: input.neutralTint,
        contrast: input.contrast,
        darkGround: input.darkGround,
        darkSolid: input.darkSolid,
        ...Object.fromEntries(['accentHueDark', 'darkTint', 'lightGround'].filter((key) => input[key] !== undefined).map((key) => [key, input[key]])),
        ...(Object.keys(input.statusHues).length ? { statusHues: input.statusHues } : {}),
      },
      scales: Object.fromEntries(
        MODES.map((mode) => [mode, Object.fromEntries(Object.entries(scales[mode]).map(([which, steps]) => [which, steps.map((c) => css(c))]))]),
      ),
      roles: Object.fromEntries(ROLES.map((role) => [role, Object.fromEntries(MODES.map((mode) => [mode, css(palette[role][mode])]))])),
      status: Object.fromEntries(
        Object.entries(distance).map(([status, d]) => [
          status,
          { hue: round(statusHue[status]), dE: round(d.dE), min: STATUS_MIN_DE, closest: `${d.status} and ${d.accent}, ${d.mode}` },
        ]),
      ),
      gate: Object.fromEntries(
        MODES.map((mode) => [
          mode,
          gates[mode].map(({ fg, bg, min, ratio, pass, lc, lcGoal }) => ({
            fg,
            bg,
            min,
            ratio: floor2(ratio),
            pass,
            ...(lc === undefined ? {} : { lc: Math.floor(lc), lcGoal }),
          })),
        ]),
      ),
    };
  }
  return `${JSON.stringify({ $note: GENERATED_NOTE, modes: MODES, palettes: out }, null, 2)}\n`;
}
