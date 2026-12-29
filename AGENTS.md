# Nidus Labs assets — Agent Guide

> Part of the Nidus Labs workspace (`~/Work/personal/niduslabs`). Start with the workspace guide `../AGENTS.md` and `../STATUS.md`; this file covers this repo only.

The studio's logo, icons, social images and store screenshots. What's here and how it's generated is in `README.md` (`pnpm build` runs `scripts/build.mjs`).

- **Icons: one build makes every file, and every consumer gets it** (Jatin, 2026-12-07). The icon scripts generate every size and format any app, site or store needs; nothing is resized or drawn by hand elsewhere. Any icon change updates every place that uses it in the same piece of work: the app repos, websites, org profile, studio tiles, dashboard, store art. Where the copies go is listed in one place in this repo (see README "App icons"); keep that list complete when a new consumer appears.
- **Generated files come from their sources.** Edit the source and rebuild, rather than hand-editing exports.
- **Brand:** the mark is an app tile with a moss seed; the wordmark is Manrope (Nidus 800, Labs 500); the byline is "A home for little ideas."
- **Design tokens:** `tokens.json` is the single source for every app's shared design values (DTCG format). `npm run build:tokens` regenerates `dist/tokens/` (Swift, CSS, TypeScript, kit JSON, and each app palette in `dist/tokens/<app>/`); it fails if a palette misses the contrast gate. Commit source and outputs together, and run `npm run check:tokens` before committing. Then update the apps' copies with `scripts run tokens -- sync <app|all>`; every copy is listed in `token-consumers.json` (README, Apps' copies). Rules for changing a token: `../studio/design/language.md`; why this format and generator: `docs/tokens.md`.
