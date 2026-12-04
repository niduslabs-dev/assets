# Design tokens: why they are built this way

The decisions behind `tokens.json` and its generator (`scripts/tokens/`), settled 2026-11-17. Moved here from the workspace plan "Design language in git" (`studio/plans/design-language.md`, deleted 2026-11-19 once it shipped; git keeps it). How to change a token: `../studio/design/language.md`. Which values were settled and why (Drop's shipped values, the contrast fixes): `../tools/design/MIGRATION.md`.


- **Token format: Design Tokens Format Module 2025.10 (DTCG)**, the W3C community group's first stable version. Colours are sRGB objects with a hex; lengths and durations carry units; aliases are `{group.token}`. It is the one format Style Dictionary, Terrazzo and Figma-side tools all read, so the file outlives our scripts. The file keeps the name `tokens.json` (the spec prefers `.tokens.json`, and allows this) because guides and the artwork build already point at it.
- **Modes** (dark, and Increase Contrast for light and dark) sit in `$extensions["dev.niduslabs.modes"]` on each colour. The format has no modes of its own; its separate Resolver module does, with one file per mode, which is heavier than four values beside each other.
- **Generator: our own, about 450 lines, no dependencies.** Considered (versions checked on npm, 2026-11-17):
  - *Style Dictionary 5.8.0* (maintained, reads DTCG, 13 dependencies). Its stock Swift, CSS and React Native outputs don't do colours with four appearances, springs or nested Swift enums, so all four outputs would be custom formats inside it; it would add a dependency tree to do reference resolution, which is 40 lines.
  - *Terrazzo 2.10.0* (DTCG-native, maintained, modes built in, 18 dependencies for the CLI). Its Swift plugin writes asset catalogs, which a Swift package without an Xcode project can't use; same custom work for React Native.
  - *Doing nothing* (keep values in the guide and each `Theme.swift`): what let Pane drift.
  The source stays standard, so moving to either tool later is a config file, not a rewrite.
- **Springs** are two number tokens (`response`, `damping`): the format has no spring type. The TypeScript output adds stiffness, damping and mass.
- **Contracts are YAML**, one file each, checked by a JSON Schema (ajv 8.20.0) and a validator that refuses raw numbers in value fields. Dependencies in `tools/design/`: `yaml` 2.9.1, `ajv` 8.20.0, `oxlint` 1.90.0, `oxfmt` 0.75.0, pinned. The two linters are a few versions behind latest because pnpm's release-age guard holds back packages published in the last days.
- **The guide is generated where it repeats contracts or tokens** (46 blocks between markers); prose stays hand-written.
- **Pane's GlassToolbar, ModePill and MenuPanel are kit primitives** (Jatin, 2026-11-17); their tokens moved from `app.pane` to `color.role`, `opacity` and `size`. DeviceFrame, FrameButton and ToolChip stay Pane's one-offs.
- **Splito keeps its own palette** (Jatin, 2026-11-17), as `app.splito` in the same source. The group names its own outputs (`dev.niduslabs.outputs`), so the shared outputs leave it out and `emit-splito.mjs` writes `splito.ts` in Splito's shape.
- **The kit page measures contrast in the browser**, and treats glass at its worst (pure black and pure white behind it).
- **The measured check reads, never drives**: accessibility tree plus one window capture; identifiers map controls to contracts.


## App palettes (2026-12-04)

Each app gets its own colours from one recipe, so the apps differ but read as one family. Approved by Jatin on 2026-12-04 (`../studio/plans/app-palettes.md`, Identity › App palettes boards).

- **Inputs** sit in `tokens.json` as `app.<name>.palette`: four number tokens, `accentHue`, `accentChroma`, `neutralHue` and `neutralTint` (OKLCH). Its `$extensions["dev.niduslabs.palette"]` holds:
  - `outputs`: which files to write (`css`, `ts`, `swift`, or `splito`);
  - `overrides` (optional): `{ role, mode?, value }` for a role an app sets by hand;
  - `matches` (optional): tokens that must equal a role, such as `app.keys.color.accent` and `actionPrimary`; the build fails if one drifts;
  - `roleKeys` (Splito only): Splito's palette keys mapped to roles.
- **The recipe** (`scripts/tokens/palette.mjs`) reads its steps from the shared `color.role` tokens, which are the moss palette. Each role keeps its OKLCH lightness and alpha per look (light, dark, Increase Contrast, dark Increase Contrast).
  - Accent roles take the accent hue, and the accent chroma times the role's own factor.
  - Neutral roles take the neutral hue and tint, eased to zero at white and black.
  - Status roles keep their lightness and chroma; their hue moves toward the accent by a tenth of the gap, at most 5°.
  - `onAction` stays white.
  - So moss in gives the shared palette out (Drop: ΔE under 0.35 in every role and look), and a new role only needs a family in `FAMILY`.
- **The contrast gate:** 30 pairs in each of the four looks, measured the way the kit page does: text 4.5:1, controls, icons and focus rings 3:1, on the surfaces they sit on, with glass over pure black and pure white. `npm run build:tokens` writes nothing and `npm run check:tokens` fails on any miss.
- **The two dark fixes** (2026-12-04) are in the shared roles, so every palette inherits them: `link` and `focusRing` dark rose from L 74.4 to 78.5 (`#8DBB82` to `#97C991`; 4.26:1 on a card over dark glass before), `controlBoundary` dark from L 58.0 to 62.0 (`#7A7983` to `#86858E`; 2.59:1 before).
- **Outputs:** `dist/tokens/<app>/` holds the same files as the shared outputs (`tokens.css`, `tokens.ts`, `ThemeTokens.swift`), with the same names, each role from the app's palette, plus the app's own `app.<name>` tokens. An app copies its own file instead of the shared one; nothing else in it changes. A folder per app, not `keys.css`, so every framework's file keeps its usual name. Splito's mapped keys go into `splito.ts` in its own shape; its other keys stay hand-set in `app.splito.color`. `palettes.kit.json` gives the kit page every palette, its inputs and the gate's figures.
- **The shared outputs stay moss** for anything that still reads them (the kit page, the artifacts viewer, the boards).
- **Seeds (2026-12-04):** Drop moss on ink greys (as today); Keys verdigris 170, 0.09 on its paper greys at 80; Splito its purple, 286.7, 0.138; Pane signal blue 245, 0.125, greys 0.008.
