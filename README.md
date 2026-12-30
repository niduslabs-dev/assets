# Nidus Labs assets

The studio's logo, icons, social images, store art and design tokens.

- *Nidus* is Latin for "nest". The mark is an app tile with a seed settling into it.
- Byline: **A home for little ideas.**

![Nidus Labs](social/github-social-preview.png)

## What's here

**`logo/`**

- Files: `mark`, `lockup` (mark + wordmark), each `on-dark`, `mono-black`, `mono-white` (SVG). PNGs in `logo/png/`.
- Use: anywhere the logo appears. Prefer the SVG.

**`logo/artifacts-mark*`**

- Files: `artifacts-mark.svg`, `artifacts-mark-on-dark.svg`. PNGs in `logo/png/`.
- Use: the Artifacts site's mark, "Grid": the Nidus tile holding three cards, the seed in the fourth slot.

**`avatar/`**

- Files: `avatar.svg`, `avatar-1024.png`, `avatar-512.png`.
- Use: GitHub, npm and other profile pictures. Safe for a circle crop.

**`web/`**

- Files: `favicon.svg`, `favicon.ico` (16, 32, 48), `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`.
- Use: websites and web app manifests.

**`social/`**

- Files: `og-image.png` (1200×630), `github-social-preview.png` (1280×640).
- Use: link previews and the GitHub social preview.

**`readme/`**

- Files: `cards/<card>-light.png` and `-dark.png`, one per app plus Work, Nidus Labs and Keys; `logos/headout.png` (Headout's GitHub avatar).
- Use: the cards on the GitHub profile READMEs (`niduslabs-dev/.github` and `jatindotdev/jatindotdev`). Edit the copy in `scripts/readme-cards.mjs`; `npm run build` renders them and `npm run icons:sync` copies them into those repos.

**`stores/`**

- Files: `google-play-header.png` (4096×2304), `google-play-icon-512.png`.
- Use: the Google Play developer page.
- 24-bit PNGs (Play refuses transparency).

**`apps/splito/`**

- Files: `google-play-icon-512.png`, `google-play-feature-graphic.png` (1024×500), `screenshots/app-store/` (six, 1320×2868), `screenshots/play/` (six, 1080×1920).
- App Store Header: live header is option 1, the phones: `screenshots/app-store-header/header-5244x2950.png` (universal, uploaded; sRGB, from `npm run render:splito-header`, frame `hdr1`).
- Option 3 (torn bill, frame `hdr3`) is kept as an alternative: `header-option3-5244x2950.png` and `header-option3-3840x1646.png`.
- Use: Splito's store listing.
- All 24-bit RGB, no alpha. See [Splito's store art](#splitos-store-art).

**`apps/splito/` (app icon)**

- Files: `icon.svg` and `icon-dark.svg` (1024, Apple's grid), `mark.svg` (one colour), `layers/` (flat layers), `Splito.icon/` (Icon Composer), `ios/` (1024 PNG fallbacks: light, dark, tinted), `android/` (adaptive foreground, background, monochrome), `google-play-icon-512.png`.
- Use: Splito's app icon; the app copies `Splito.icon/` and `android/`. See [App icons](#app-icons).

**`apps/splito/web/favicon.svg`, `favicon-32.png`, `favicon.ico` (16, 32, 48)**

- The full icon with rounded corners, for browser tabs. `apple-touch-icon.png` stays square, since iOS rounds it.

**`apps/splito/web/og.png`**

- Splito's link-preview image (1200×630): the headline beside its page's example bill, cut into a strip per friend. The faces are in `card-art/`.
- Made by `npm run build` (`splitoOg` in `scripts/build.mjs`); `icons:sync` copies it to `website/public/splito/og.png`.

**`apps/splito/store-art/`**

- Files: `art.html`, `captures/` (real iOS and Android captures), `fonts/` (Manrope, JetBrains Mono; OFL), `splito-wordmark.svg`.
- Use: source of Splito's store art.
- It may leave the app's design kit (Splito's `AGENTS.md` › Design deviations), but every screen in it is a real capture.

**`apps/drop/`**

- Files: `icon.svg`, `Drop.iconset/` (every macOS size), `Drop.icns`, `mark.svg` (one colour).
- Use: Drop's app icon. See [App icons](#app-icons).

**`apps/pane/`**

- Files: `icon.svg`, `png/` (1024, 512, 256, 128), `Pane.iconset/`, `Pane.icns`, `AppIcon.appiconset/`, `favicon.svg`, `favicon-32.png`, `mark.svg` (one colour), `layers/` (flat layers for Icon Composer).
- Use: Pane's app icon. See [App icons](#app-icons).

**`apps/device/`**

- Files: `icon.svg`, `png/` (1024, 512, 256, 128), `Device.iconset/`, `Device.icns`, `favicon.svg`, `favicon-32.png`, `mark.svg` (one colour), `web/` (`apple-touch-icon.png`, `og.png`).
- Use: Device’s product page, README icon and GitHub social preview. See [App icons](#app-icons).

**`apps/shelf/`**

- Files: `icon.svg` (1024, Apple's grid), `mark.svg` (one colour), `favicon.svg`, `favicon.ico` (16, 32, 48), `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`.
- Use: shelf.niduslabs.dev's favicon and web app icons. See [App icons](#app-icons).

**`apps/keys/`**

- Files: `icon.svg`, `Keys.iconset/` (every macOS size), `Keys.icns`, `mark.svg` (one colour), `web/` (`favicon.svg`, `icon.svg`, `icon-maskable.svg`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`).
- Use: Keys' Mac icon (the CLI's Touch ID helper) and keys.jatinkumar.dev's web icons. See [App icons](#app-icons).

**`apps/artifacts/`**

- Files: `icon.svg`, `favicon-32.png`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`.
- Use: artifacts.niduslabs.dev's favicon and web app icons. See [App icons](#app-icons).

**`tokens.json`**

- Holds: brand colours, byline, wordmark type, and the shared design tokens: spacing, type scale, radii, colour roles (light, dark, Increase Contrast), motion, component sizes, app palettes.
- Use: the single source (DTCG 2025.10). See [Design tokens](#design-tokens).

**`dist/tokens/`**

- Files: `ThemeTokens.swift`, `tokens.css`, `tokens.ts`, `tokens.kit.json`, `splito.ts`, `palettes.kit.json`, and each app's palette in `<app>/`.
- Use: generated from `tokens.json` for Swift, the web, React Native and the kit page. Never edit.
- Each app holds a copy, kept in step by `scripts run tokens` ([Apps' copies](#apps-copies)).

## App icons

**Drop**

- Icon: "The Slot": an app tile with a moss seed, tipped 15°, sinks into a glowing moss slot on an ink ground, on Apple's 1024 grid.
- Drawn in `scripts/build.mjs` (`dropArt`).
- Every size, 16 px included, is the full icon scaled down: no separate small drawings.
- One colour: `mark.svg` (the seed is a hole).
- `npm run build` packs `Drop.icns` (on a Mac).

**Pane**

- Icon: "Behind glass": a dark phone with a moss screen, and an upright pane of glass over its lower right; under the glass the phone shows shifted up and right. On a paper tile on Apple's 1024 grid.
- Drawn in `scripts/pane-icon.mjs`.
- Every size, 16 px included, is the full icon scaled down: no separate small drawings.
- One colour: `mark.svg`.
- `layers/`: phone, glass, phone seen through, for an Icon Composer `.icon` (not made yet).
- `npm run build` packs `Pane.icns` (on a Mac).
- The favicon is the full icon's tile filling the canvas, scaled down.

**Shelf**

- Icon: "the Tick": two books lean into a tick above a shelf, the long one in Shelf's ochre (`app.shelf.color.accent`), on an ink tile.
- Drawn in `scripts/shelf-icon.mjs`.
- Every size is the full icon scaled down: no separate small drawings.
- `favicon.svg` and `favicon.ico` (16, 32, 48): the rounded tile filling the canvas, as `icon-192.png`.
- `apple-touch-icon.png` and `icon-maskable-512.png`: the depth icon, full bleed. `icon-192.png` and `icon-512.png`: the rounded tile filling the canvas.

**Device**

- Icon: "the Badge": a light device (rounded square) on Apple's ink tile, with one blue badge (`#97B4F9`) seated in a notch at its corner: the single agent that holds the device. Blue, never red, with the notch hugging it, so it reads as a seat and not an unread count.
- Drawn in `scripts/device-icon.mjs`, in the Device page's own ink, paper and blue, not the studio's moss.
- Every size, 16 px included, is the full icon scaled down: no separate small drawings.
- One colour: `mark.svg`.
- `web/og.png`: the link card (`appCard` in `scripts/build.mjs`, with the page's blue as its accent), also Device's GitHub social preview.
- `npm run build` packs `Device.icns` (on a Mac).

**Keys**

- Icon: the Seal with a classic keyhole: copper wax on Keys' dark ground, with a light finish (soft sheen, a shallow raised ring, the keyhole cut clean, a small soft shadow). Mirror-symmetric, nine even lobes.
- Drawn in `scripts/keys-icon.mjs`.
- Mac: Apple's 1024 grid with Pane's shadow and Drop's faint white edge.
- Every size, 16 px included, is the full icon scaled down: no separate small drawings.
- One colour: `mark.svg`.
- `npm run build` packs `Keys.icns` (on a Mac).
- Web (`web/`): `favicon.svg` and `icon.svg`, `icon-192.png`, `icon-512.png` are the rounded tile filling the canvas; `apple-touch-icon.png` is full bleed; the maskable icons keep the seal inside the safe circle.
- `Keys-helper.icns`: the Mac icon without its 32 px sizes, for Keys' Touch ID helper (the prompt draws a 32 px image inside a thick plate).

**Artifacts**

- Icon: the Artifacts mark.
- `icon.svg` follows `prefers-color-scheme`.
- `favicon-32.png` is the fallback for browsers without SVG favicons: the mark on the solid ink favicon tile (as `web/favicon.*`), so it reads on light and dark tab bars.
- `apple-touch-icon.png` (180), `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`: the mark on a full ink square (as `web/icon-*`); the maskable one keeps the mark inside the safe zone.

**Splito**

- Icon: "Split coin": two half discs, flat sides facing, slid apart and offset, white and lilac on Splito's flat brand purple (`brandPurple`, as the icon before it).
- Dark mode: lilac halves (`brandNightLilac`, `brandLilac`) on Splito's dark page background (`background`, dark).
- Drawn in `scripts/splito-icon.mjs`; the colours and the dark ground are set in `build.mjs`.
- Every size, 16 px included, is the full icon scaled down: no separate small drawings.
- `Splito.icon/`: the Icon Composer file for iOS. The ground is its fill (flat brand purple; dark: the dark background), the halves are flat SVG layers with Liquid Glass. Tinted and clear come from the system.
- Check it with Icon Composer's `ictool` (`…/Icon Composer.app/Contents/Executables/ictool Splito.icon --export-image --rendition Dark …`) or `xcrun actool`.
- `ios/`: PNG fallbacks for an asset catalog; the app uses the `.icon`. The dark PNG has no ground, as Apple's dark icon spec asks.
- `android/`: the adaptive layers on the 108 dp canvas, the mark inside the 66 dp safe circle; `monochrome.png` is the themed icon.

## Where the icons go

Every copy of an icon file outside this repo is listed in `icons.consumers.json`. Nothing is resized or drawn by hand anywhere else.

- **Commands:**
  - `npm run build` makes every output, then checks every copy (fails on a stale or missing one; a repo that isn't checked out is skipped with a warning).
  - `npm run icons:sync [app]` copies every output to its destinations and prints the repos with files to commit. It never commits or pushes.
  - `npm run icons:check [app]` compares every destination with its output by hash; exits 1 listing stale and missing files.
- **After an icon change:** build, `icons:sync`, then commit the copies in each repo it lists (site repos deploy on push).
- **Store art** (the Play icon, screenshots, the feature graphic) is uploaded to the stores by hand; it has no copy in a repo.
- **Not listed on purpose:** the design boards' images (`studio/<app>/boards/img/`), which show the icon as it was when drawn.

**Format**

```json
{
  "roots": { "workspace": "..", "keys": "../../keys", "jatindotdev": "../../jatindotdev" },
  "apps": {
    "drop": [
      { "from": "apps/drop/Drop.icns", "to": "drop/Resources/AppIcon.icns" },
      { "from": "apps/drop/icon.svg", "make": { "png": 180 }, "out": "apps/drop/web/apple-touch-icon.png", "to": "website/public/drop/apple-touch-icon.png" }
    ]
  }
}
```

- `roots`: folders relative to this repo. `ICONS_ROOT_<NAME>` (say `ICONS_ROOT_KEYS`) overrides one.
- `to`: the destination, relative to the workspace root, or to another root as `<root>:<path>` (`keys:public/icon.svg`).
- `from`: a build output, copied as it is.
- `make` and `out`: the build makes `out` from `from` (`scripts/icons/consumers.mjs`), and `out` is copied:
  - `{ "png": 180 }`: rendered at that width; `"crop": [x, y, w, h]` first crops to that box (the Mac icons' 824 tile).
  - `{ "webp": 256 }`: the same, encoded with `cwebp -q 90` (the studio tiles).
  - `{ "ico": [16, 32, 48] }`: an .ico of those sizes.
  - `{ "icns": { "omit": [...] } }`: an `.icns` from an `.iconset`, without the named files (iconutil).
- A new consumer gets a line here in the same change. `scripts/sync-icon.sh` in Drop, Pane and Keys calls `icons:sync` for that app.

## Colours

| Token | Hex | Use |
| --- | --- | --- |
| `ink` | `#17161C` | The tile, text, dark grounds |
| `paper` | `#F4F4F6` | Light grounds; the tile on dark |
| `moss` | `#4F7A4A` | The seed, on light |
| `mossOnDark` | `#8DBB82` | The seed, on dark |
| `muted` | `#6B6A73` | "Labs" and secondary text, on light |
| `mutedOnDark` | `#B9B8C2` | The same, on dark |

- The mark is ink first, so it sits beside any app's own colours.
- Moss is only for the seed.

## Wordmark

- Manrope: **Nidus** in ExtraBold (800), Labs in Medium (500), tracking −0.02em.
- The SVGs have the text outlined, so no font needs installing.

## Using the mark

- Clear space: at least the seed's diameter all round.
- From 48 px up, use the regular mark. Below that, use `web/favicon.svg` or `favicon.ico` (a heavier cut for small sizes).
- On photos or colour, use a mono version.
- Don't recolour the seed (moss or the mono colour only), stretch the tile, or set the wordmark in another typeface.

## Design tokens

`tokens.json` holds every shared design value, in the [Design Tokens Format Module 2025.10](https://www.designtokens.org/tr/2025.10/format/).

- Why this format and generator, and how app palettes work: [docs/tokens.md](docs/tokens.md).
- How apps use it (in the workspace repo): `../studio/design/language.md`, `../studio/design/token-adoption.md`.

**Groups**

- `color.brand`, `color.role` (named by job), `font`, `space`, `type`, `lineHeight` (multiples of the font size, for web text), `radius`, `border`, `opacity`, `shadow`, `motion`, `size` (component sizes off the spacing scale), `app.<name>` (values one app owns).

**Modes**

- A colour's `$value` is light.
- Dark and the two Increase Contrast values sit in `$extensions["dev.niduslabs.modes"]`.
- A missing mode falls back: `darkContrast` to `dark`, the others to light.

**Springs**

- Two numbers, `response` and `damping` (SwiftUI's damping fraction).
- The TypeScript output adds stiffness, damping and mass.

**Units**

- Dimensions are px (points on Apple platforms).
- A count with no unit is a `number`: `size.readingMeasure` is 68 characters; CSS makes it a width with `calc(var(--size-reading-measure) * 1ch)`.

**Brand text**

- Name, byline and app names, in the root `$extensions["dev.niduslabs.brand"]`.
- `scripts/tokens/brand.mjs` hands the artwork build the plain shape it reads.

Which outputs get a value (`$extensions["dev.niduslabs.outputs"]`):
- **An app with its own language** (Splito) marks its group. The shared outputs leave it out; its own emitter (`scripts/tokens/emit-splito.mjs`) writes `dist/tokens/splito.ts`. Its shadows may carry a dark mode too.
- **Values only some outputs need:**

  | Group | Outputs | Holds |
  | --- | --- | --- |
  | `app.boards` | `["kit"]` | Drawing values, only in `tokens.kit.json` |
  | `app.artifacts` | `["css", "kit"]` | The artifacts viewer's own sizes |
  | `app.drop`, `app.shelf`, `app.arca` | `["css", "kit"]` | Those apps' accents, used only by the viewer's Apps home so far |

- **One token can name its own outputs,** replacing its group's list: `app.splito.color.primary` is `["splito", "css", "kit"]`, so the viewer's Apps home can use Splito's violet without the rest of Splito's palette.

### Apps' copies

Each app commits its own copy, so it builds without this repo. `token-consumers.json` lists every copy. One command compares and updates them (`~/.config/scripts/tokens.ts`):

| Command | Does |
| --- | --- |
| `scripts run tokens -- status` | Each app: up to date, behind and by which tokens, or edited by hand. `--json` for tools |
| `scripts run tokens -- diff <app>` | Every value, before and after |
| `scripts run tokens -- sync <app>` (or `all`) | Updates the copy, runs the app's checks, prints what changed. Never commits |

- **The Tokens page shows how the apps stand** (https://artifacts.niduslabs.dev/design/tokens ). `status` of all apps and `sync` save it in the workspace repo, in `studio/design/tokens/status.json`. Commit it there.
  - `npm run build:tokens` ends with `status`, so a token change saves which apps it left behind. In a worktree it reads and saves in the worktrees of the same name.
  - `--no-save` only looks.
  - `scripts/tokens/version.mjs` says which token values `tokens.json` holds and since when.
- `--worktree <name>` uses each repo's `.claude/worktrees/<name>`; `--root <repo>=<path>` names one checkout.
- Exit codes: 0 up to date, 1 behind or a check failed, 2 wrong usage, 3 needs a person.
- **The stamp** is the second line of every generated file: `tokens-stamp: source=… body=…` (`scripts/tokens/stamp.mjs`).
  - `source` is a hash of the token values that file uses. Another app's token doesn't change it.
  - `body` is a hash of the rest of the file. Each app's own check compares it, so an edit by hand fails there.

**Adding an app**
1. Give it a palette in `tokens.json` (`app.<name>.palette`), and build. An app without its own palette takes a shared file instead, as the website does with `tokens.css`.
2. Add an entry to `consumers` in `token-consumers.json`:
   - `repo`: its folder, relative to the workspace;
   - `files`: the file in `dist/tokens/`, and where the app keeps it;
   - `checks`: the commands `sync` runs afterwards;
   - `title`, when the Tokens page should show another name than the key; `check`, when the raw-value check calls it something else.
   - A file another script makes goes in `prints` instead: its path, and a command that prints it with a stamp.
3. Run `scripts run tokens -- sync <name>`.
4. Copy the hand-edit check into the app: `drop/scripts/check-tokens.sh` for Swift, `keys/scripts/tokens-stamp.test.ts` or `website/test/tokens.test.js` for TypeScript and CSS. Leave the file out of the app's formatter.

## Build

Everything is generated from `scripts/` and `tokens.json`. Change those, never the outputs.

```sh
npm install
npm run build
```

| Command | Does |
| --- | --- |
| `npm run build` | Artwork (`scripts/build.mjs`), the README cards, the icon copies' outputs, tokens, then `icons:check` |
| `npm run icons:sync` | Copies the icons to every consumer ([Where the icons go](#where-the-icons-go)) |
| `npm run icons:check` | Checks every copy matches |
| `npm run build:tokens` | Writes `dist/tokens/`, then saves which apps are behind. Fails if a palette misses the contrast gate |
| `npm run check:tokens` | Checks outputs and palettes (below). Run before committing |
| `npm test` | Palette and icon-copy tests |
| `npm run render:splito` | Splito's store art (below) |

- `npm run check:tokens` fails when a committed output is stale, a palette misses the contrast gate, or the palette tests fail.
- The build outlines text from the Manrope, Plus Jakarta Sans and (Pane's link card) Instrument Sans files in `scripts/fonts/` (SIL Open Font License; see the `OFL-*.txt` files there) and renders PNGs with resvg.
- The token generator (`scripts/tokens/`) has no dependencies.

### Splito's store art

```sh
npm run render:splito
```

- `scripts/render-splito-store-art.mjs` renders `apps/splito/store-art/art.html` to:
  - `apps/splito/screenshots/app-store/` (01–06, 1320×2868);
  - `apps/splito/screenshots/play/` (01–06, 1080×1920);
  - `apps/splito/google-play-feature-graphic.png` (1024×500).
- Re-encoded as 24-bit RGB with `pngjs`.
- Run it by hand after changing the art or its captures. `npm run build` doesn't touch these files.
- **Engine:** Helium, through the `agent-browser` CLI (must be on `PATH`). The art is HTML and CSS (shadows, SVG paper filters, web fonts), which resvg can't draw. The script serves the folder on a free localhost port, renders in its own agent-browser session, then closes the session and the server. Never Playwright or headless Chrome.
- **Preview:** serve `apps/splito/store-art/` with any static server and open `art.html?f=1` to `?f=6`, or `?f=fg` for the feature graphic. Add `&p=play` for the Play layout.
- **Captures:** `captures/` holds the screens shown in the frames, all from one state of the local Splito stack, so the numbers agree across frames. Retaking one means retaking all from the same state, then checking frame 3's strips against the bill's breakdown.

## Part of the Nidus Labs workspace

This repo lives in the Nidus Labs workspace (`~/Work/personal/niduslabs`). Working in it: start with the workspace guide `../AGENTS.md` and `../STATUS.md`, then this repo's [AGENTS.md](AGENTS.md).
