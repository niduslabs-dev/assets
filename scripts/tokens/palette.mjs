/**
 * The palette engine: two 12-step tonal scales per app (accent and neutral),
 * designed separately for light and dark, and every colour role (`color.role.*`)
 * mapped to a step. Status colours get scales of their own, tuned to each
 * palette. In the spirit of Radix Colors' step meanings and Linear's
 * three-input theme (base, accent, contrast); the curves are our own.
 *
 * Steps: 1–2 app and subtle backgrounds; 3–5 component backgrounds (normal,
 * hover, pressed); 6–8 borders (subtle, normal, strong: 8 is the one that
 * meets 3:1 for controls); 9–10 the solid fill and its hover; 11–12 low and
 * high contrast text. Steps 8, 9, 11 and 12 are solved for contrast rather
 * than read from a table, so every palette meets the gate by construction and
 * the `contrast` input moves them all at once.
 *
 * Dark is not light inverted. Its ground is a near-black at the app's own
 * lightness (`darkGround`), tinted toward the neutral's temperature; raised
 * surfaces step lighter; chroma is lower; and the solid either glows (a
 * lighter fill with dark text on it) or stays deep (a mid fill with off-white
 * text), per app.
 *
 * Settled with Jatin on 2026-12-04 (`studio/plans/app-palettes.md` and the
 * Identity › App palettes boards, in the workspace repo).
 */
import { contrast, deltaE, fromOklch, hex, luminance, over, parse, toOklch } from './colour.mjs';
import { rgba } from './model.mjs';
import { apcaContrast } from './apca.mjs';

export const PALETTE_EXTENSION = 'dev.niduslabs.palette';
export const MODES = ['light', 'dark', 'lightContrast', 'darkContrast'];
export const STEPS = 12;
export const isDark = (mode) => mode.startsWith('dark');
const isMore = (mode) => mode.endsWith('Contrast');
/** Increase Contrast is the same recipe with the contrast input raised by this much. */
export const MORE_CONTRAST = 0.6;

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const lerp = (a, b, t) => a + (b - a) * t;

// ---- The curves. Index 0 is step 1.

/** Light lightness of steps 1–7 (OKLCH L). 6 and 7 are borders and move with `contrast`. */
const LIGHT_L = {
  neutral: [0.993, 0.982, 0.963, 0.944, 0.925, 0.9, 0.866],
  accent: [0.994, 0.983, 0.962, 0.938, 0.911, 0.877, 0.83],
};
/** Dark steps 1–7 as lifts above the ground: each surface a visible step lighter. */
const DARK_LIFT = {
  neutral: [0, 0.045, 0.085, 0.115, 0.145, 0.185, 0.24],
  accent: [0.008, 0.045, 0.1, 0.145, 0.175, 0.205, 0.255],
};
/** Chroma of each step as a share of the input chroma. Accent peaks at the solid; dark runs lower. */
const CHROMA = {
  accent: {
    light: [0.03, 0.07, 0.14, 0.22, 0.3, 0.38, 0.48, 0.66, 1, 0.97, 0.88, 0.5],
    dark: [0.1, 0.14, 0.24, 0.32, 0.38, 0.44, 0.54, 0.7, 0.96, 0.92, 0.7, 0.3],
  },
  status: {
    light: [0.03, 0.07, 0.14, 0.22, 0.3, 0.38, 0.48, 0.66, 1, 0.97, 0.95, 0.6],
    dark: [0.12, 0.16, 0.3, 0.4, 0.46, 0.52, 0.6, 0.72, 0.9, 0.88, 0.9, 0.45],
  },
  neutral: {
    light: [0.25, 0.45, 0.7, 0.8, 0.9, 1, 1, 1, 1, 1, 1, 0.9],
    dark: [0.45, 0.55, 0.65, 0.75, 0.8, 0.85, 0.9, 1, 1, 1, 0.75, 0.35],
  },
};
/** Accent tints (steps 1–7) lean this many degrees toward the neutral hue, so a pale copper reads sand, not salmon. */
const TINT_DRIFT = 8;
/** How far `contrast` (0 to 1) spreads the border steps from the ground. */
const BORDER_SPREAD = [0.85, 1.15];
/** Contrast targets (WCAG ratios) the solved steps meet, from `contrast` 0 to 1. */
const TARGET = {
  light: {
    border: [3.2, 4.2],
    solid: [4.8, 5.6],
    icon: [3.3, 4],
    accentText: [5, 7],
    statusText: [5, 7],
    neutralText: [5.6, 7.6],
    accentStrong: [11, 15],
    neutralStrong: [14, 17],
  },
  // Light text on a dark ground needs more WCAG ratio to read as well (APCA shows it), so dark asks more.
  dark: {
    border: [3.6, 4.6],
    solidGlow: [7.5, 9],
    solidDeep: [4.8, 5.6],
    icon: [3.3, 4],
    accentText: [7, 9],
    // Status text stays lower in dark so it keeps its colour: a pale red reads as pink.
    statusText: [6.8, 8],
    neutralText: [7.8, 10],
    accentStrong: [12, 15],
    neutralStrong: [14, 16],
  },
};
/** The hover and pressed steps sit this far from the solid, in L. */
const SOLID_STEP = 0.038;
/**
 * A solid also drawn as text on its tint (`solidIsText`) aims this far above 4.5:1, so rounding to 8-bit hex never
 * drops it under.
 */
const SOLID_TEXT_MARGIN = 0.05;
/** Text is never pure white: the lightest step stops here. */
const TOP_L = 0.95;
/** Light step 1 never goes above this, so a palette's ground is never quite white. */
const NEUTRAL_TOP = 0.8;
const TAPER_CURVE = 0.6;

/** Neutral chroma eases off toward white, as paper does. */
export function taper(L) {
  if (L >= 1) return 0;
  return L > NEUTRAL_TOP ? ((1 - L) / (1 - NEUTRAL_TOP)) ** TAPER_CURVE : 1;
}

/**
 * The L between `lo` and `hi` nearest `from` whose colour meets `target`
 * against `ground`. Searches away from the ground.
 */
function solve(hue, chroma, ground, target, { lighter, cap = 1, floor = 0, start }) {
  const meets = (L) => contrast(fromOklch({ L, C: chroma, H: hue }), ground) >= target;
  let near = start;
  let far = lighter ? cap : floor;
  if (meets(near)) return near;
  if (!meets(far)) return far;
  for (let i = 0; i < 40; i += 1) {
    const mid = (near + far) / 2;
    if (meets(mid)) far = mid;
    else near = mid;
  }
  return far;
}

/**
 * One 12-step scale: `{ steps: [{L, C, H} × 12], pressed }`. `kind` is
 * `accent`, `status` (the accent's curve, with more chroma in its text) or `neutral`; `solidText` is the colour the solid
 * carries, which sets how light the solid is.
 */
export function scale({ kind, hue, chroma, mode, contrast: c, ground, solid, solidText, iconSolid = false, tintHue = hue, darkTint = 1, lightGround, solidOnStep }) {
  const dark = isDark(mode);
  const curve = kind === 'neutral' ? 'neutral' : 'accent';
  const profile = CHROMA[kind][dark ? 'dark' : 'light'];
  const spread = lerp(...BORDER_SPREAD, c);
  const at = (t) => lerp(...t, c);
  // darkTint strengthens dark accent tints (steps 2–7) for an app whose accent tiles must stay rich, as Splito's do.
  const tint = (i) => (dark && kind === 'accent' && i >= 1 && i <= 6 ? darkTint : 1);
  const chromaAt = (i, L) => chroma * profile[i] * tint(i) * (kind === 'neutral' && !dark ? taper(L) : 1);
  const L = [];
  for (let i = 0; i < 7; i += 1) {
    const border = i >= 5;
    if (dark) L.push(ground + DARK_LIFT[curve][i] * (border ? spread : 1));
    else if (i === 0 && kind === 'neutral' && lightGround !== undefined) L.push(lightGround);
    else L.push(1 - (1 - LIGHT_L[curve][i]) * (border ? spread : 1));
  }
  const colourAt = (i) => fromOklch({ L: L[i], C: chromaAt(i, L[i]), H: hue });
  const base = colourAt(0);
  const third = colourAt(2);
  const lighter = dark;
  const T = TARGET[dark ? 'dark' : 'light'];
  const text = (i, target) =>
    solve(hue, chroma * profile[i], third, at(target), {
      lighter,
      start: L[6],
      cap: TOP_L,
      floor: 0,
    });
  // 11 and 12: text, solved against step 3 (the darkest ground text sits on in light, the lightest in dark).
  const L11 = text(10, { neutral: T.neutralText, accent: T.accentText, status: T.statusText }[kind]);
  const L12 = text(11, kind === 'neutral' ? T.neutralStrong : T.accentStrong);
  let L8;
  let L9;
  let L10;
  if (kind === 'neutral') {
    L8 = solve(hue, chroma * profile[7], dark ? third : base, at(T.border), { lighter, start: L[6], cap: TOP_L });
    L9 = lerp(L8, L11, 0.35);
    L10 = lerp(L8, L11, 0.7);
  } else {
    const glow = dark && solid === 'glow';
    const target = !dark ? (iconSolid ? T.icon : T.solid) : glow ? T.solidGlow : T.solidDeep;
    // A glowing solid rises from its dark text; every other solid sinks from its light text.
    const solved = solve(hue, chroma * profile[8], solidText, at(target), {
      lighter: glow,
      start: glow ? ground : TOP_L,
      cap: TOP_L,
    });
    // An app that draws its solid as text on its own tint (`solidOnStep`, light only) deepens the solid until that
    // text reads too. In dark the glowing solid already stands well off its dark tint.
    const asText =
      solidOnStep && !dark
        ? solve(hue, chroma * profile[8], colourAt(solidOnStep - 1), TEXT_MIN + SOLID_TEXT_MARGIN, { lighter: false, start: solved, floor: 0 })
        : solved;
    // Hover lightens in dark. A deep solid's hover nears its off-white text, so the hover is the solved step.
    L9 = dark && !glow ? asText - SOLID_STEP : Math.min(solved, asText);
    L10 = dark ? L9 + SOLID_STEP : L9 - SOLID_STEP;
    // A deep dark solid can sit below the border steps at high contrast: the borders give way.
    if (dark) for (let i = 6; i >= 1; i -= 1) L[i] = Math.min(L[i], (i === 6 ? L9 : L[i + 1]) - SOLID_STEP / 2);
    L8 = lerp(L[6], L9, 0.45);
  }
  L.push(L8, L9, L10);
  // Text never lands on the solid's own lightness: in dark it stays above the hover step. Status
  // scales are exempt: their text is a signal colour, and a pale red above a glowing solid reads pink.
  const keepOrder = kind !== 'status';
  const L11ordered = !keepOrder ? L11 : dark ? Math.max(L11, L10 + SOLID_STEP) : Math.min(L11, L10 - SOLID_STEP / 2);
  L.push(L11ordered, L12);
  const drift = clamp(arc(hue, tintHue), -TINT_DRIFT, TINT_DRIFT);
  const steps = L.map((l, i) => ({ L: l, C: chromaAt(i, l), H: i < 7 && kind === 'accent' ? hue + drift : hue }));
  const pressedL = !dark ? L10 - SOLID_STEP : L9 - SOLID_STEP;
  return { steps, pressed: { L: pressedL, C: steps[9].C, H: hue } };
}

// ---- Status colours.

/** Each status's home hue and chroma. Their meaning never changes; their weight follows the palette. */
export const STATUS = {
  danger: { hue: 25, chroma: 0.19 },
  // Nothing sits on warning's solid, so in light it only needs to read as an icon (3:1) and stays amber, not brown.
  warning: { hue: 80, chroma: 0.15, iconSolid: true },
  success: { hue: 152, chroma: 0.14 },
};
/** Status hues lean toward the accent by this share of the gap, at most STATUS_CAP degrees. */
export const STATUS_SHARE = 0.1;
export const STATUS_CAP = 5;
/** A status must sit at least this far (ΔE in OKLab ×100) from the accent's solid and text, or its hue turns away. */
export const STATUS_MIN_DE = 10;
const REPEL_MAX = 15;
/** A turn that gains less ΔE than this isn't worth bending the status's hue. */
const REPEL_WORTH = 1;
/** Status chroma follows the accent's, inside these bounds. */
const STATUS_WEIGHT = [0.85, 1.1];
const STATUS_REFERENCE_CHROMA = 0.12;

const arc = (a, b) => ((((b - a) % 360) + 540) % 360) - 180;
export const nudge = (hue, accentHue) => clamp(STATUS_SHARE * arc(hue, accentHue), -STATUS_CAP, STATUS_CAP);

/** The roles each status shows as, and the accent roles it must not be mistaken for. */
export const STATUS_ROLES = {
  danger: ['status.danger', 'recording'],
  warning: ['status.warning'],
  success: ['status.success', 'status.good'],
};
const ACCENT_ROLES = ['actionPrimary', 'link'];

/** The closest a status comes to the accent, as used: ΔE (OKLab ×100) over its roles against the accent's, in light and dark. */
export function statusDistance(roles, name) {
  let best = { dE: Infinity };
  for (const mode of ['light', 'dark']) {
    for (const s of STATUS_ROLES[name]) {
      for (const a of ACCENT_ROLES) {
        const dE = deltaE(roles[s][mode], roles[a][mode]);
        if (dE < best.dE) best = { dE, mode, status: s, accent: a };
      }
    }
  }
  return best;
}

// ---- Roles.

/**
 * Every role as `[scale, step, alpha?]` per look, `scale` one of `n` (neutral),
 * `a` (accent), `danger`, `warning`, `success`, or a fixed colour. `more`
 * overrides for the Increase Contrast looks. `pressed` is the solid's
 * pressed step (one past 10). Every `color.role` token must be listed.
 */
export const ROLE_MAP = {
  textPrimary: { light: ['n', 12], dark: ['n', 12] },
  textSecondary: { light: ['n', 11], dark: ['n', 11] },
  link: { light: ['a', 11], dark: ['a', 11] },
  actionPrimary: { light: ['a', 9], dark: ['a', 9] },
  actionPrimaryHover: { light: ['a', 10], dark: ['a', 10] },
  actionPrimaryPressed: { light: ['a', 'pressed'], dark: ['a', 'pressed'] },
  onAction: { light: ['fixed', '#FFFFFF'], dark: ['onSolid'] },
  // The knob of an on switch sits on the solid, so it takes the solid's label colour: white in light, the near-black
  // ground in dark, where a white knob on the glowing solid was about 2.3:1. The off knob stays white on switchOff.
  switchKnob: { light: ['fixed', '#FFFFFF'], dark: ['onSolid'] },
  // An on switch's track where the platform draws the knob white and won't recolour it (SwiftUI's Toggle on iOS):
  // the solid in light, and in dark the accent's step 8, the deepest that still reads as the accent, since white on
  // the glowing solid is about 2.3:1.
  switchTrackWhiteKnob: { light: ['a', 9], dark: ['a', 8] },
  actionSecondary: { light: ['n', 3], dark: ['n', 4, 0.9], more: { dark: ['n', 4] } },
  surfaceBase: { light: ['n', 1], dark: ['n', 1, 0.86], more: { dark: ['n', 1] } },
  surfaceBaseSolid: { light: ['n', 1], dark: ['n', 1] },
  // In dark a card is light laid over what it sits on (step 2 over the ground), so a selected menu row lifts off the menu.
  surfaceCard: { light: ['n', 2], dark: ['lift', 2] },
  surfaceRaised: { light: ['n', 3], dark: ['n', 3] },
  surfaceMenu: { light: ['n', 1], dark: ['n', 3, 0.96], more: { dark: ['n', 3] } },
  hairline: { light: ['n', 6], dark: ['n', 6], more: { light: ['n', 8], dark: ['n', 8] } },
  controlBoundary: { light: ['n', 8], dark: ['n', 8] },
  focusRing: { light: ['a', 9], dark: ['a', 11] },
  switchOff: { light: ['n', 7], dark: ['n', 7] },
  highlight: { light: ['a', 4], dark: ['a', 4], more: { light: ['a', 5], dark: ['a', 5] } },
  openRing: { light: ['a', 7], dark: ['a', 7], more: { light: ['a', 8], dark: ['a', 8] } },
  track: { light: ['n', 4], dark: ['n', 4] },
  glassTint: { light: ['nDark', 2], dark: ['nDark', 2] },
  scrim: { light: ['n', 12, 0.2], dark: ['fixed', 'rgba(0, 0, 0, 0.36)'] },
  disabledFill: { light: ['n', 7], dark: ['n', 7] },
  toolbarIcon: { light: ['n', 11], dark: ['n', 11], more: { light: ['n', 12], dark: ['n', 12] } },
  // The selected segment sits on the track: in light a near-white pill with a shadow, in dark a lighter step, since a
  // shadow doesn't show on black. It once shared the track's step in dark, so the selection vanished.
  surfacePill: { light: ['n', 1], dark: ['n', 6], more: { dark: ['n', 7] } },
  toolbarShade: { light: ['n', 12], dark: ['n', 12] },
  recording: { light: ['danger', 9], dark: ['danger', 11] },
  'status.success': { light: ['success', 9], dark: ['success', 9] },
  'status.good': { light: ['success', 11], dark: ['success', 11] },
  'status.warning': { light: ['warning', 9], dark: ['warning', 11] },
  'status.warningText': { light: ['warning', 11], dark: ['warning', 12] },
  'status.warningFill': { light: ['warning', 3], dark: ['warning', 3] },
  'status.danger': { light: ['danger', 11], dark: ['danger', 11] },
  'status.dangerFill': { light: ['danger', 3], dark: ['danger', 3] },
};
export const ROLES = Object.keys(ROLE_MAP);
const ROLE_PREFIX = 'color.role.';

/** Fails when a `color.role` token has no place in ROLE_MAP, or a mapped role has no token. */
export function checkRoles(tokens) {
  const have = tokens.filter((t) => t.path.startsWith(ROLE_PREFIX)).map((t) => t.path.slice(ROLE_PREFIX.length));
  const unknown = have.filter((role) => !(role in ROLE_MAP));
  if (unknown.length) throw new Error(`palette.mjs: map these roles to a step in ROLE_MAP: ${unknown.join(', ')}`);
  const missing = ROLES.filter((role) => !have.includes(role));
  if (missing.length) throw new Error(`palette.mjs: no token for ${missing.map((r) => ROLE_PREFIX + r).join(', ')}`);
}

const roleSpec = (role, mode) => {
  const look = isDark(mode) ? 'dark' : 'light';
  return (isMore(mode) && ROLE_MAP[role].more?.[look]) || ROLE_MAP[role][look];
};

/**
 * One app's palette from its inputs: `{ accentHue, accentChroma, neutralHue,
 * neutralTint, contrast, darkGround, darkSolid, overrides? }`. Returns
 * `{ roles, scales, status, distance }`: roles as role → mode → `{r, g, b, a}`;
 * scales as mode → `{ accent, neutral }` (12 colours each); the status hues
 * used; and each status's ΔE from the accent.
 */
export function generate(inputs) {
  const scales = {};
  const statusHue = {};
  for (const [name, { hue }] of Object.entries(STATUS)) {
    const home = inputs.statusHues?.[name] ?? hue;
    statusHue[name] = home + nudge(home, inputs.accentHue);
  }
  const statusWeight = clamp(Math.sqrt(inputs.accentChroma / STATUS_REFERENCE_CHROMA), ...STATUS_WEIGHT);

  const build = (mode, hues) => {
    const c = clamp(inputs.contrast + (isMore(mode) ? MORE_CONTRAST : 0), 0, 1);
    const ground = inputs.darkGround;
    const common = { mode, contrast: c, ground, solid: inputs.darkSolid, lightGround: inputs.lightGround };
    const n = scale({ ...common, kind: 'neutral', hue: inputs.neutralHue, chroma: inputs.neutralTint });
    const toRgb = (s) => s.steps.map((x) => fromOklch(x));
    const nRgb = toRgb(n);
    const glow = isDark(mode) && inputs.darkSolid === 'glow';
    const solidText = !isDark(mode) ? parse('#FFFFFF') : glow ? nRgb[0] : nRgb[11];
    // The tint the solid is drawn on as text is whatever step `highlight` takes in this look.
    const [, highlightStep] = roleSpec('highlight', mode);
    const solidOnStep = inputs.solidIsText ? highlightStep : undefined;
    const a = scale({ ...common, kind: 'accent', hue: isDark(mode) ? (inputs.accentHueDark ?? inputs.accentHue) : inputs.accentHue, chroma: inputs.accentChroma, solidText, tintHue: inputs.neutralHue, darkTint: inputs.darkTint ?? 1, solidOnStep });
    const status = Object.fromEntries(
      Object.entries(STATUS).map(([name, { chroma, iconSolid }]) => [
        name,
        scale({ ...common, kind: 'status', hue: hues[name], chroma: chroma * statusWeight, solidText, iconSolid }),
      ]),
    );
    return { n, a, status, solidText, nRgb };
  };

  const rolesFor = (raw) => {
    const roles = {};
    for (const role of ROLES) {
      roles[role] = {};
      for (const mode of MODES) {
        const [from, step, alpha = 1] = roleSpec(role, mode);
        const s = raw[mode];
        let colour;
        if (from === 'fixed') colour = parse(step);
        else if (from === 'onSolid') colour = s.solidText;
        else if (from === 'nDark') colour = raw.dark.nRgb[step - 1];
        else if (from === 'lift') colour = liftTo(s.nRgb[step - 1], s.nRgb[0], s.nRgb[11]);
        else {
          const sc = from === 'n' ? s.n : from === 'a' ? s.a : s.status[from];
          colour = fromOklch(step === 'pressed' ? sc.pressed : sc.steps[step - 1]);
        }
        roles[role][mode] = { ...colour, a: alpha * (colour.a ?? 1) };
      }
    }
    return roles;
  };
  const buildAll = (hues) => Object.fromEntries(MODES.map((mode) => [mode, build(mode, hues)]));

  // Turn a status away from the accent, at most REPEL_MAX degrees, until it is clearly apart in light and dark.
  const distance = {};
  for (const name of Object.keys(STATUS)) {
    const home = statusHue[name];
    const away = -Math.sign(arc(home, inputs.accentHue)) || 1;
    const at = (hue) => statusDistance(rolesFor(buildAll({ ...statusHue, [name]: hue })), name);
    let hue = home;
    distance[name] = at(home);
    const start = distance[name].dE;
    while (distance[name].dE < STATUS_MIN_DE && Math.abs(hue - home) < REPEL_MAX) {
      hue += away;
      distance[name] = at(hue);
    }
    // When turning barely helps (two greens, say), the status keeps its home hue and its meaning; the report shows the gap.
    if (distance[name].dE - start < REPEL_WORTH) {
      hue = home;
      distance[name] = at(home);
    }
    statusHue[name] = hue;
  }

  const raw = buildAll(statusHue);
  const roles = rolesFor(raw);
  for (const o of inputs.overrides ?? []) {
    if (!(o.role in roles)) throw new Error(`palette override: unknown role ${o.role}`);
    for (const mode of o.mode ? [o.mode] : MODES) roles[o.role][mode] = parse(o.value);
  }
  for (const mode of MODES) {
    scales[mode] = {
      accent: raw[mode].a.steps.map((x) => fromOklch(x)),
      neutral: raw[mode].nRgb,
    };
  }
  return { roles, scales, statusHue, distance };
}

/** `top` at the alpha that, over `ground`, matches `target`'s luminance. */
function liftTo(target, ground, top) {
  const y = luminance(target);
  const y0 = luminance(ground);
  const y1 = luminance(top);
  const lin = (alpha) => luminance(over({ ...top, a: alpha }, ground));
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 30; i += 1) {
    const mid = (lo + hi) / 2;
    if (lin(mid) < y) lo = mid;
    else hi = mid;
  }
  const alpha = y1 === y0 ? 0 : Math.round(((lo + hi) / 2) * 1000) / 1000;
  return { ...top, a: alpha };
}

const BLACK = parse('#000000');
const WHITE = parse('#FFFFFF');
/** A surface's opaque grounds: itself, or over pure black and pure white when it is glass. */
const grounds = (colour, under = [BLACK, WHITE]) => ((colour.a ?? 1) >= 1 ? [colour] : under.map((u) => over(colour, u)));

/** Text 4.5:1; large text, controls, icons and focus rings 3:1. */
export const TEXT_MIN = 4.5;
export const CONTROL_MIN = 3;
/** A surface that must read as apart from the one under it (a selected segment on its track), without text on it. */
export const SEPARATION_MIN = 1.15;
/** A gate foreground that is no role: the white knob a platform switch draws whatever the palette (SwiftUI's Toggle). */
export const FIXED_WHITE = '#FFFFFF';
/** APCA goals, reported beside the gate: body text and secondary text (Lc, absolute). */
export const APCA_BODY = 75;
export const APCA_SECONDARY = 60;

/**
 * The contrast gate: 37 pairs, each measured on the surfaces it sits on, glass
 * over pure black and pure white with the worst figure kept. The solid must
 * also stand 3:1 off the page and a card (buttons, switches' on track), which
 * a deep dark solid failed. The selected segment must stand apart from its track
 * (SEPARATION_MIN). An on switch's knob must stand 3:1 off the solid it sits on,
 * and a fixed white knob 3:1 off `switchTrackWhiteKnob`, which must also stand
 * 3:1 off the opaque page and a card on it (it is an iOS control, never on
 * glass; a mid-tone track can't clear glass over white too). One row per pair,
 * with the APCA Lc (worst ground, absolute) and its goal for text pairs.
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
    ['actionPrimary', 'surfaceBase', base, CONTROL_MIN],
    ['actionPrimary', 'surfaceCard', card, CONTROL_MIN],
    ['focusRing', 'surfaceBase', base, CONTROL_MIN],
    ['focusRing', 'surfaceCard', card, CONTROL_MIN],
    ['controlBoundary', 'surfaceBase', base, CONTROL_MIN],
    ['controlBoundary', 'surfaceRaised', raised, CONTROL_MIN],
    ['switchKnob', 'actionPrimary', [p('actionPrimary')], CONTROL_MIN],
    [FIXED_WHITE, 'switchTrackWhiteKnob', [p('switchTrackWhiteKnob')], CONTROL_MIN],
    ['switchTrackWhiteKnob', 'surfaceBaseSolid', solid, CONTROL_MIN],
    ['switchTrackWhiteKnob', 'surfaceCard on surfaceBaseSolid', on('surfaceCard', solid), CONTROL_MIN],
    ['toolbarIcon', 'surfacePill', pill, CONTROL_MIN],
    ['toolbarIcon', 'surfaceBase', base, CONTROL_MIN],
    ['recording', 'surfacePill', pill, CONTROL_MIN],
    ['surfacePill', 'track', on('track', base), SEPARATION_MIN],
  ];
  const colour = (name) => (name === FIXED_WHITE ? parse(FIXED_WHITE) : p(name));
  return pairs.map(([fg, bg, under, min]) => {
    const ratio = Math.min(...under.map((g) => contrast(over(colour(fg), g), g)));
    const row = { fg, bg, min, ratio, pass: ratio >= min };
    if (min === TEXT_MIN) {
      row.lc = Math.min(...under.map((g) => Math.abs(apcaContrast(over(colour(fg), g), g))));
      row.lcGoal = fg === 'textPrimary' ? APCA_BODY : APCA_SECONDARY;
    }
    return row;
  });
}

/** The looks an app's own pairs are measured in: the hand-set colours they may name carry light and dark only. */
export const APP_GATE_MODES = ['light', 'dark'];

/**
 * An app's own pairs (`gate` in its palette's extension), beside the shared gate: `{ fg, bg, min, why }`, each side
 * a role or a token path whose colour has a value per look (`tokens`, flattened). The background is laid over the
 * opaque page (`surfaceBaseSolid`) when it is translucent, as the app draws it. Colours are rounded to 8-bit hex
 * first, as the app's file writes them. One row per pair and look.
 */
export function appGate(palette, pairs, tokens) {
  const drawn = (c) => ({ ...parse(hex(c)), a: c.a ?? 1 });
  const colourOf = (name, mode) => {
    if (name in palette) return drawn(palette[name][mode]);
    const token = tokens.find((t) => t.path === name);
    if (!token) throw new Error(`palette gate: no role or token ${name}`);
    const { hex: value, alpha } = rgba(token.modes?.[mode] ?? token.value);
    return { ...parse(value), a: alpha };
  };
  return APP_GATE_MODES.flatMap((mode) =>
    pairs.map(({ fg, bg, min, why }) => {
      const page = drawn(palette.surfaceBaseSolid[mode]);
      const ground = over(colourOf(bg, mode), page);
      const ratio = contrast(over(colourOf(fg, mode), ground), ground);
      return { mode, fg, bg, min, why, ratio, pass: ratio >= min };
    }),
  );
}

const NUMBER_INPUTS = ['accentHue', 'accentChroma', 'neutralHue', 'neutralTint', 'contrast', 'darkGround'];
const DARK_SOLIDS = ['glow', 'deep'];
/** One rule for every app (2026-12-04 review): a deep dark solid sat 2.5:1 off a card and broke the family. */
const DEFAULT_DARK_SOLID = 'glow';

/**
 * Every app's palette input from the source: `app.<name>.palette`, a group of
 * number tokens (NUMBER_INPUTS) whose `$extensions["dev.niduslabs.palette"]`
 * names its dark solid (`glow` or `deep`), outputs, overrides, and tokens that
 * must equal one of its roles.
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
    const darkSolid = ext.darkSolid ?? DEFAULT_DARK_SOLID;
    if (!DARK_SOLIDS.includes(darkSolid)) throw new Error(`app.${name}.palette: darkSolid must be one of ${DARK_SOLIDS.join(', ')}`);
    out[name] = {
      ...Object.fromEntries(NUMBER_INPUTS.map((key) => [key, read(key)])),
      darkSolid,
      ...Object.fromEntries(OPTIONAL_INPUTS.filter((key) => typeof p[key]?.$value === 'number').map((key) => [key, p[key].$value])),
      statusHues: ext.statusHues ?? {},
      solidIsText: ext.solidIsText === true,
      gate: ext.gate ?? [],
      outputs: ext.outputs ?? [],
      overrides: ext.overrides ?? [],
      matches: ext.matches ?? {},
      roleKeys: ext.roleKeys ?? {},
    };
  }
  return out;
}

/**
 * Optional number inputs: `accentHueDark`, the accent's hue in dark when the same hue reads too pink or too green at a
 * glow's lightness; `darkTint`, a multiplier on the dark accent tints' chroma (default 1); `lightGround`, the light
 * step 1's lightness (default 0.993, a whisper off white; 1 is pure white, as Mac windows are).
 */
export const OPTIONAL_INPUTS = ['accentHueDark', 'darkTint', 'lightGround'];

/** Whether a token path is a palette input, which no output carries as a token. */
export const isPaletteInput = (path) => /^app\.[^.]+\.palette\./.test(path);

/** OKLCH of a colour, for reports. */
export const lch = (colour) => toOklch(colour);
