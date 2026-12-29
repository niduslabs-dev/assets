# Design tokens: why they are built this way

The decisions behind `tokens.json` and its generator (`scripts/tokens/`).

- How to change a token: `../studio/design/language.md` (workspace repo).
- Which values were settled and why (Drop's shipped values, the contrast fixes): `../studio/design/token-adoption.md` (workspace repo).
- What's in the file and the commands: [README › Design tokens](../README.md#design-tokens).

## Format and generator

**Format: Design Tokens Format Module 2025.10 (DTCG)**, the W3C community group's first stable version

- Style Dictionary, Terrazzo and Figma-side tools all read it, so the file outlives our scripts.
- Colours are sRGB objects with a hex; lengths and durations carry units; aliases are `{group.token}`.

**File name stays `tokens.json`** (the spec prefers `.tokens.json` and allows this)

- Guides and the artwork build already point at it.

**Modes** (dark, Increase Contrast light and dark) in `$extensions["dev.niduslabs.modes"]` on each colour

- The format has no modes.
- Its separate Resolver module does, with one file per mode: heavier than four values side by side.

**Generator: our own,** about 450 lines, no dependencies

- See the options below.
- The source stays standard, so moving to a tool later is a config file, not a rewrite.

**Springs** are two number tokens (`response`, `damping`)

- The format has no spring type.
- The TypeScript output adds stiffness, damping and mass.

Generators considered (npm versions checked 2026-11-17):

**Style Dictionary 5.8.0** (maintained, reads DTCG, 13 dependencies)

- Its stock Swift, CSS and React Native outputs don't do colours with four appearances, springs or nested Swift enums.
- All four outputs would be custom formats, plus a dependency tree for reference resolution (40 lines).

**Terrazzo 2.10.0** (DTCG-native, maintained, modes built in, 18 dependencies for the CLI)

- Its Swift plugin writes asset catalogs, which a Swift package without an Xcode project can't use.
- Same custom work for React Native.

**Doing nothing** (values in the guide and each `Theme.swift`)

- What let Pane drift.

## Stamps and copies (2026-12-29)

- **Copies, not a package.** An app builds without this repo. Swift can't use npm, and a package would need a publish per change.
- **Two hashes.** `source` covers only the tokens a file uses, so an unrelated token doesn't make an app look behind. `body` lets an app's CI catch an edit by hand without this repo.
- **`source` leaves descriptions out.** A copy with the same `source` and a different `body` holds the same values.
- **The command reads values from the files themselves,** so its before and after doesn't depend on the generator being right.

## Contracts, guide and checks

- **Contracts are YAML,** one file each, checked by a JSON Schema (ajv) and a validator that refuses raw numbers in value fields.
- **Dependencies in `tools/design/`, pinned:**

  | Package | Version |
  |---|---|
  | `yaml` | 2.9.1 |
  | `ajv` | 8.20.0 |
  | `oxlint` | 1.90.0 |
  | `oxfmt` | 0.75.0 |

  The two linters sit a few versions behind latest: pnpm's release-age guard holds back packages from the last few days.
- **The guide is generated where it repeats contracts or tokens** (46 blocks between markers). Prose stays hand-written.
- **The kit page measures contrast in the browser,** and treats glass at its worst (pure black and pure white behind it).
- **The measured check reads, never drives:** accessibility tree plus one window capture. Identifiers map controls to contracts.

## Decided with Jatin (2026-11-17)

- **Pane's GlassToolbar, ModePill and MenuPanel are kit primitives.** Their tokens moved from `app.pane` to `color.role`, `opacity` and `size`. DeviceFrame, FrameButton and ToolChip stay Pane's one-offs.
- **Splito keeps its own palette,** as `app.splito` in the same source. The group names its own outputs (`dev.niduslabs.outputs`), so the shared outputs leave it out and `emit-splito.mjs` writes `splito.ts` in Splito's shape.

## App palettes: tonal scales (2026-12-04)

One engine gives each app its own colours, so the apps differ but read as one family.

- Goal: palettes that feel designed (not an accent swap), with good blacks in dark.
- Approved by Jatin on 2026-12-04 (Identity › App palettes 8e).
- Keys, Drop, Pane and Splito all use theirs.
- Engine: `scripts/tokens/palette.mjs`.

### Decided with Jatin (2026-12-04)

- **Each app picks an accent hue and a neutral tint.** Surfaces and greys lean slightly toward it, at very low chroma.
- **Shared by every app:** role names, contrast rules, spacing, type, radii and motion.
- **Status colours keep their meaning everywhere,** only nudged toward each palette.
- **Brand colours** (ink, paper, moss, muted) stay the studio's.
- **Dark grounds at L 0.16** and glowing dark solids for all four apps.
- **Light page ground:** a whisper off white for Keys and Splito (about `#FDFDFD`), white for Drop and Pane, matching macOS windows.

| App | His choice |
|---|---|
| Keys | Copper. Danger and warning at ΔE 9 to 10 from it are accepted |
| Drop | Moss, with teal for success |
| Pane | Signal blue |
| Splito | Its purple. Greys stay near-neutral |

### Scales

Two 12-step scales per app (accent and neutral), light and dark designed separately. Step meanings follow Radix Colors:

| Steps | Use |
|---|---|
| 1–2 | App and subtle backgrounds |
| 3–5 | Component backgrounds: normal, hover, pressed |
| 6–8 | Borders: subtle, normal, strong |
| 9–10 | The solid and its hover |
| 11–12 | Low and high contrast text |

- The curves are our own, studied from Radix's published scales in OKLCH (their spacing, and chroma that peaks at 9). Not copied.
- **Solved where contrast matters, tables elsewhere.** Solved for a WCAG ratio: step 8 (3:1 for controls), 9 (the solid, for the text it carries), 11 and 12 (text, against step 3). So every palette meets the gate by construction.

### Inputs

In `tokens.json` as `app.<name>.palette` (Linear's three, plus a dark ground):

- **`neutralHue`, `neutralTint`:** the base.
- **`accentHue`, `accentChroma`:** the accent.
- **`contrast`:** 0 to 1. Moves the targets for text, borders and the solid. Increase Contrast adds 0.6.
- **`darkGround`:** the dark step 1's OKLCH lightness.
- **`accentHueDark`** (optional): the accent's hue in dark, when the same hue reads wrong at a glow's lightness. Keys: 50, so copper isn't salmon.
- **`darkTint`** (optional): multiplier on the dark accent tints' chroma. Splito: 1.8, so its accent tiles stay as rich as Night's.
- **`lightGround`** (optional): the light step 1's lightness. Default 0.993, a whisper off white. Drop and Pane use 1 (pure white, as macOS windows are).

The palette's `$extensions["dev.niduslabs.palette"]` holds:

- **`darkSolid`:** `glow` (default) or `deep`. See [The dark solid](#the-dark-solid).
- **`statusHues`:** a status's home hue for this app, such as Drop's teal success at 172.
- **`outputs`:** which outputs get the palette.
- **`overrides`:** `{ role, mode?, value }`.
- **`matches`:** `{ token path: role }`. The build fails unless that token equals the palette's role in every look (see [Accent tokens](#accent-tokens)).
- **`roleKeys`, `solidIsText`, `gate`:** Splito only so far. See [An app's own pairs](#an-apps-own-pairs-gate) and [A solid drawn as text](#a-solid-drawn-as-text-solidistext).

### Dark on good blacks

- Step 1 is a near-black at `darkGround` (0.13 to 0.17, tested), tinted toward the neutral hue. Never `#000`.
- Steps 2 to 7 lift from it, so cards, inputs and menus step visibly lighter: depth from light, not borders.
- Accent chroma runs lower than in light.
- Text stops at L 0.95, never pure white.
- Accent tints (1–7) lean up to 8° toward the neutral hue, so a pale copper reads sand, not salmon.

### The dark solid

- Designed for dark, never the light one reused.
- Every app uses `glow` (the default): a lighter fill with the ground as its text, as Splito's app already does.
- `deep` (a mid fill with off-white text) stays as an option. It sat 2.5:1 off a card in Drop and Pane, so the gate now fails it.

### Roles map to steps

`ROLE_MAP` maps each role (names unchanged) to a step. Every `color.role` token must be in it or the build fails.

| Role | Step |
|---|---|
| Text | 12 and 11 |
| Link | 11 |
| Solid, hover, pressed | 9, 10, one past 10 |
| Card | 2 (dark: below) |
| Raised | 3 |
| Menu | 1 (light), 3 (dark) |
| Hairline | 6 (8 in Increase Contrast) |
| Control boundary | 8 |
| Selection (`highlight`) | 4 |
| Open ring | 7 |
| Track | 4 |

- **Card in dark:** step 12 laid over at the alpha that lands on step 2 over the ground, so a card or a selected menu row lifts whatever it sits on.
- Mac glass keeps its alpha: `surfaceBase` 0.86, `surfaceMenu` 0.96, `actionSecondary` 0.9 in dark.

### Status colours

- Danger, warning and success get scales from the same engine at their home hues (25, 80, 152).
- Chroma follows the accent's. Hue is nudged toward it (a tenth, at most 5°).
- The engine measures each against the accent as used: ΔE in OKLab ×100, status roles against `actionPrimary` and `link`, light and dark.
- Under 10, it turns the status hue away, at most 15°. It keeps the home hue when turning gains less than 1.
- Examples: copper (between red and amber) stays near 9. A green success beside moss is turned teal by input instead (`statusHues`).
- Warning's solid only needs 3:1 in light, so it stays amber, not brown.
- The figures are in `palettes.kit.json` and on the kit page.

### The gate

- 37 pairs in four looks: text 4.5:1, controls 3:1, glass over pure black and pure white.
- Includes:
  - the solid against the page and against a card, 3:1 (buttons, a switch's on track);
  - the selected segment against its track, 1.15:1 (it once shared the track's step in dark and vanished);
  - an on switch's knob against the solid, 3:1;
  - a fixed white knob against `switchTrackWhiteKnob`, which also stands 3:1 off the opaque page and a card on it.
- On any miss the build writes nothing and `check:tokens` fails.
- **APCA Lc** is reported for each text pair (`scripts/tokens/apca.mjs`: the APCA-W3 0.0.98G-4g formula, tested against its published values, no dependency). Body text aims for 75, other text for 60. Reported, not gated.

### Outputs

- `dist/tokens/<app>/` keeps its files and names, each role from the app's palette, plus the scales as tokens:

  | Output | Scale token |
  |---|---|
  | CSS (per look) | `--scale-accent-1` to `--scale-neutral-12` |
  | TypeScript | `scale.accent["1"]` |
  | Swift | `Scale.Accent.step1` |

- `palettes.kit.json` adds the scales, the status hues and distances, and APCA.
- The App palettes 8 boards' stylesheet, `studio/identity/boards/palettes-v2/proposed.css`, is generated from it by `tools/design/tools/build-palette-boards-css.mjs` (`pnpm build`; `pnpm check` fails when stale).
- The shared outputs stay moss. Each app reads its own.

### Accent tokens

- `app.keys.color.accent` is matched to Keys' copper solid.
- `app.pane.color.accent` isn't matched to Pane's palette.

### Switches

**The knob (`switchKnob`):**
- An on switch's knob sits on the solid, so it takes the solid's label colour: white in light, the near-black ground in dark.
- A white knob on the glowing dark solid was about 2.3:1. Now 8.3 to 9.1.
- The off knob stays white on `switchOff`: 8:1 or more in dark. In light it's the platform's look (about 1.5:1, as macOS and iOS draw it; a test records that figure).
- So in dark the knob changes colour as the switch turns, as Material's does and as Splito's Android switch already did.

**A white knob's track (`switchTrackWhiteKnob`):**
- For where the platform draws the on knob white and won't recolour it (SwiftUI's `Toggle` on iOS, which Splito uses). White on the glowing solid is about 2.3:1.
- The role is the solid in light, and the accent's step 8 in dark: the deepest step that still reads as the accent.
- White on it: 4.6 to 4.7:1 (4.1 in Increase Contrast). 3.8:1 or more off the opaque page and a card on it.
- Gated on opaque grounds only: an iOS control never sits on glass, and a mid-tone track can't clear glass over white as well.
- Splito reads it as `switchTrack`.
- The shared token is the solid (the shared moss solid already carries white).

### An app's own pairs (`gate`)

- An app whose own colours sit on its palette's grounds lists those pairs in its palette's extension: `{ fg, bg, min, why }`.
- Each side is a role or a token path, measured in light and dark at the hex the app draws, over the opaque page.
- The build fails on a miss, as for the shared gate.
- Splito lists three:

  | fg | bg | min | For |
  |---|---|---|---|
  | `primary` | `primarySurface` | 4.5:1 | The you and equally chips |
  | `placeholder` | `inputSurface` | 4.5:1 | Placeholder text |
  | `textTertiary` | `surfaceAlt` | 3:1 | The chevron grey |

### A solid drawn as text (`solidIsText`)

- Splito draws its solid as text on its own tint (the chips). A solid solved only for white text missed that (4.34:1).
- With `solidIsText`, the light solid is also solved to 4.5:1 (plus 0.05 for hex rounding) against whatever step `highlight` takes in that look. Hover, pressed and link move with it.
- Dark is untouched: the glowing solid stands well off its dark tint.
- Splito's light solid: `#6C60BB` → `#685CB7` (4.59:1).
