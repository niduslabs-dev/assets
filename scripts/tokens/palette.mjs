/**
 * The palette recipe: every colour role (`color.role.*`) for one app, in light,
 * dark, Increase Contrast and dark Increase Contrast, from four inputs.
 *
 * The steps are read from the shared roles, which are the moss palette: each
 * role keeps its OKLCH lightness and alpha per look. Accent roles take the
 * app's accent hue and its chroma times the role's factor (the role's chroma
 * over moss's). Neutral roles take the neutral hue and tint, eased to zero at
 * white and black. Status roles keep their lightness and chroma and move their
 * hue toward the accent by a tenth of the gap, at most 5°. `onAction` is fixed.
 * So moss in gives the shared palette out, and every palette has the same steps.
 *
 * Settled with Jatin on 2026-12-04 (`studio/plans/app-palettes.md` and the
 * Identity › App palettes boards, in the workspace repo).
 */
import { contrast, css, fromOklch, over, parse, toOklch } from './colour.mjs';

export const PALETTE_EXTENSION = 'dev.niduslabs.palette';
export const MODES = ['light', 'dark', 'lightContrast', 'darkContrast'];

/** Which family each role is in. Every `color.role` token must be listed. */
export const FAMILY = {
  textPrimary: 'neutral',
  textSecondary: 'neutral',
  link: 'accent',
  actionPrimary: 'accent',
  actionPrimaryHover: 'accent',
  actionPrimaryPressed: 'accent',
  onAction: 'fixed',
  actionSecondary: 'neutral',
  surfaceBase: 'neutral',
  surfaceBaseSolid: 'neutral',
  surfaceCard: 'neutral',
  surfaceRaised: 'neutral',
  surfaceMenu: 'neutral',
  hairline: 'neutral',
  controlBoundary: 'neutral',
  focusRing: 'accent',
  switchOff: 'neutral',
  highlight: 'accent',
  openRing: 'accent',
  track: 'neutral',
  glassTint: 'neutral',
  scrim: 'neutral',
  disabledFill: 'neutral',
  toolbarIcon: 'neutral',
  surfacePill: 'neutral',
  toolbarShade: 'neutral',
  recording: 'status',
  'status.success': 'status',
  'status.good': 'status',
  'status.warning': 'status',
  'status.warningText': 'status',
  'status.warningFill': 'status',
  'status.danger': 'status',
  'status.dangerFill': 'status',
};
export const ROLES = Object.keys(FAMILY);
const ROLE_PREFIX = 'color.role.';

/** Status hues move toward the accent by this share of the gap, at most STATUS_CAP degrees. */
export const STATUS_SHARE = 0.1;
export const STATUS_CAP = 5;

/** Neutral chroma eases off near white and black, as paper and pure white do. */
const TAPER_TOP = 0.8;
const TAPER_BOTTOM = 0.12;
const TAPER_CURVE = 0.6;
export function taper(L) {
  if (L >= 1) return 0;
  if (L > TAPER_TOP) return ((1 - L) / (1 - TAPER_TOP)) ** TAPER_CURVE;
  if (L < TAPER_BOTTOM) return Math.max(0, L / TAPER_BOTTOM);
  return 1;
}

/** Shortest signed arc from hue a to hue b, in degrees. */
const arc = (a, b) => ((((b - a) % 360) + 540) % 360) - 180;
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
export const nudge = (hue, accentHue) => clamp(STATUS_SHARE * arc(hue, accentHue), -STATUS_CAP, STATUS_CAP);

/** A token-file colour value as `{r, g, b, a}`. */
const fromToken = (value) => {
  const [r, g, b] = value.components;
  return { r, g, b, a: value.alpha ?? 1 };
};

/** The shared roles from the flattened tokens: role → mode → `{r, g, b, a}`. */
export function sharedPalette(tokens) {
  const roleTokens = tokens.filter((token) => token.path.startsWith(ROLE_PREFIX));
  const unknown = roleTokens.map((token) => token.path.slice(ROLE_PREFIX.length)).filter((role) => !(role in FAMILY));
  if (unknown.length) throw new Error(`palette.mjs: give these roles a family in FAMILY: ${unknown.join(', ')}`);
  return Object.fromEntries(
    ROLES.map((role) => {
      const token = roleTokens.find((t) => t.path === `${ROLE_PREFIX}${role}`);
      if (!token) throw new Error(`palette.mjs: no token ${ROLE_PREFIX}${role}`);
      return [role, Object.fromEntries(MODES.map((mode) => [mode, fromToken(token.modes[mode])]))];
    }),
  );
}

/**
 * The steps every palette shares: role → mode → `{ family, L, alpha, k?, C?, base?, value? }`.
 * `k` is an accent role's chroma factor; `base` a status role's hue before the
 * nudge, chosen so the reference accent gives the shared hue back exactly.
 */
export function readSteps(shared, reference) {
  const ref = toOklch(reference);
  const steps = {};
  for (const role of ROLES) {
    steps[role] = {};
    for (const mode of MODES) {
      const colour = shared[role][mode];
      const { L, C, H } = toOklch(colour);
      const step = { family: FAMILY[role], L, alpha: colour.a };
      if (step.family === 'accent') step.k = C / ref.C;
      if (step.family === 'status') {
        step.C = C;
        let base = H;
        for (let i = 0; i < 20; i += 1) base = H - nudge(base, ref.H);
        step.base = base;
      }
      if (step.family === 'fixed') step.value = css(colour);
      steps[role][mode] = step;
    }
  }
  return steps;
}

/**
 * One app's palette, role → mode → `{r, g, b, a}`. `inputs`: `{ accentHue,
 * accentChroma, neutralHue, neutralTint, overrides? }`; an override is
 * `{ role, mode?, value }` (all modes when `mode` is left out).
 */
export function generate(inputs, steps) {
  const palette = {};
  for (const role of ROLES) {
    palette[role] = {};
    for (const mode of MODES) {
      const step = steps[role][mode];
      let colour;
      if (step.family === 'neutral') {
        colour = fromOklch({ L: step.L, C: inputs.neutralTint * taper(step.L), H: inputs.neutralHue }, step.alpha);
      } else if (step.family === 'accent') {
        colour = fromOklch({ L: step.L, C: inputs.accentChroma * step.k, H: inputs.accentHue }, step.alpha);
      } else if (step.family === 'status') {
        colour = fromOklch({ L: step.L, C: step.C, H: step.base + nudge(step.base, inputs.accentHue) }, step.alpha);
      } else {
        colour = parse(step.value);
      }
      palette[role][mode] = colour;
    }
  }
  for (const o of inputs.overrides ?? []) {
    if (!(o.role in palette)) throw new Error(`palette override: unknown role ${o.role}`);
    for (const mode of o.mode ? [o.mode] : MODES) palette[o.role][mode] = parse(o.value);
  }
  return palette;
}

const BLACK = parse('#000000');
const WHITE = parse('#FFFFFF');
/** A surface's opaque grounds: itself, or over pure black and pure white when it is glass. */
const grounds = (colour, under = [BLACK, WHITE]) => ((colour.a ?? 1) >= 1 ? [colour] : under.map((u) => over(colour, u)));

/** Text 4.5:1; large text, controls, icons and focus rings 3:1. */
export const TEXT_MIN = 4.5;
export const CONTROL_MIN = 3;

/**
 * The contrast gate: 30 pairs, each measured on the surfaces it sits on, glass
 * over pure black and pure white with the worst figure kept. One row per pair.
 */
export function gate(palette, mode) {
  const p = (role) => palette[role][mode];
  const base = grounds(p('surfaceBase'));
  const solid = [p('surfaceBaseSolid')];
  const on = (role, under) => under.flatMap((g) => grounds(p(role), [g]));
  const card = on('surfaceCard', base);
  const raised = on('surfaceRaised', base);
  const menu = grounds(p('surfaceMenu'));
  const pill = grounds(p('surfacePill'));
  const pairs = [
    ['textPrimary', 'surfaceBase', base, TEXT_MIN],
    ['textPrimary', 'surfaceBaseSolid', solid, TEXT_MIN],
    ['textPrimary', 'surfaceCard', card, TEXT_MIN],
    ['textPrimary', 'surfaceRaised', raised, TEXT_MIN],
    ['textPrimary', 'surfaceMenu', menu, TEXT_MIN],
    ['textPrimary', 'highlight on surfaceMenu', on('highlight', menu), TEXT_MIN],
    ['textPrimary', 'actionSecondary', on('actionSecondary', base), TEXT_MIN],
    ['textSecondary', 'surfaceBase', base, TEXT_MIN],
    ['textSecondary', 'surfaceCard', card, TEXT_MIN],
    ['textSecondary', 'surfaceRaised', raised, TEXT_MIN],
    ['textSecondary', 'surfaceMenu', menu, TEXT_MIN],
    ['link', 'surfaceBase', base, TEXT_MIN],
    ['link', 'surfaceCard', card, TEXT_MIN],
    ['onAction', 'actionPrimary', [p('actionPrimary')], TEXT_MIN],
    ['onAction', 'actionPrimaryHover', [p('actionPrimaryHover')], TEXT_MIN],
    ['onAction', 'actionPrimaryPressed', [p('actionPrimaryPressed')], TEXT_MIN],
    ['onAction', 'status.success', [p('status.success')], TEXT_MIN],
    ['status.danger', 'surfaceBase', base, TEXT_MIN],
    ['status.danger', 'status.dangerFill', on('status.dangerFill', base), TEXT_MIN],
    ['status.warningText', 'status.warningFill', on('status.warningFill', base), TEXT_MIN],
    ['status.good', 'surfaceBase', base, TEXT_MIN],
    ['status.good', 'highlight', on('highlight', base), TEXT_MIN],
    ['status.warning', 'surfaceBase', base, CONTROL_MIN],
    ['focusRing', 'surfaceBase', base, CONTROL_MIN],
    ['focusRing', 'surfaceCard', card, CONTROL_MIN],
    ['controlBoundary', 'surfaceBase', base, CONTROL_MIN],
    ['controlBoundary', 'surfaceRaised', raised, CONTROL_MIN],
    ['toolbarIcon', 'surfacePill', pill, CONTROL_MIN],
    ['toolbarIcon', 'surfaceBase', base, CONTROL_MIN],
    ['recording', 'surfacePill', pill, CONTROL_MIN],
  ];
  return pairs.map(([fg, bg, under, min]) => {
    const ratio = Math.min(...under.map((g) => contrast(over(p(fg), g), g)));
    return { fg, bg, min, ratio, pass: ratio >= min };
  });
}

/**
 * Every app's palette input from the source: `app.<name>.palette`, a group of
 * number tokens (`accentHue`, `accentChroma`, `neutralHue`, `neutralTint`)
 * whose `$extensions["dev.niduslabs.palette"]` names its outputs, overrides,
 * and tokens that must equal one of its roles.
 */
export function paletteInputs(source) {
  const out = {};
  for (const [name, group] of Object.entries(source.app ?? {})) {
    if (name.startsWith('$') || !group.palette) continue;
    const p = group.palette;
    const read = (key) => {
      const value = p[key]?.$value;
      if (typeof value !== 'number') throw new Error(`app.${name}.palette.${key}: a number is required`);
      return value;
    };
    const ext = p.$extensions?.[PALETTE_EXTENSION] ?? {};
    out[name] = {
      accentHue: read('accentHue'),
      accentChroma: read('accentChroma'),
      neutralHue: read('neutralHue'),
      neutralTint: read('neutralTint'),
      outputs: ext.outputs ?? [],
      overrides: ext.overrides ?? [],
      matches: ext.matches ?? {},
      roleKeys: ext.roleKeys ?? {},
    };
  }
  return out;
}

/** Whether a token path is a palette input, which no output carries as a token. */
export const isPaletteInput = (path) => /^app\.[^.]+\.palette\./.test(path);

/** The inputs that reproduce a palette's own accent and greys: the reference accent and the hue and tint of its text. */
export function toOklchInputs(palette) {
  const accent = toOklch(palette.actionPrimary.light);
  const ink = toOklch(palette.textPrimary.light);
  return { accentHue: accent.H, accentChroma: accent.C, neutralHue: ink.H, neutralTint: ink.C / taper(ink.L) };
}
