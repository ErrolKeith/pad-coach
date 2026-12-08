# Pad Coach

[![Deploy](https://github.com/ErrolKeith/pad-coach/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/ErrolKeith/pad-coach/actions/workflows/deploy-pages.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Pad Coach is an interactive app for learning the **Maschine Mikro MK3**. It runs in the browser (installable as a PWA) and as a desktop app (Electron).

**Try it online: <https://errolkeith.github.io/pad-coach/>**

![A beat programmed in Step mode on the virtual controller, then played back](docs/demo.gif)

| Guided lessons                                                                    | Quiz                                                                   | Cheat sheet                                                            |
| --------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| [![Lesson in progress](docs/screenshot-lessons.png)](docs/screenshot-lessons.png) | [![Quiz question](docs/screenshot-quiz.png)](docs/screenshot-quiz.png) | [![Cheat sheet](docs/screenshot-cheat.png)](docs/screenshot-cheat.png) |

## Features

- **Virtual controller**: every button, the encoder, the touch strip and 16 velocity-sensitive pads, with a working drum machine behind them (record, step sequencer, note repeat, swing, mute/solo, undo/redo, quantize, keyboard and chords modes, 16 patterns).
- **8 guided lessons** that wait for you to do each step, on screen or on your real Mikro.
- **Explore**: hover or press any control to see what it does and its SHIFT function.
- **Quiz**: "find the control" and SHIFT-function questions, with your best score saved.
- **Printable cheat sheet**: the SHIFT + pad layout, essential combos and every control.
- **Real hardware via Web MIDI**: put the Mikro in MIDI mode, connect, then use _Quick pad setup_ or _Learn all controls_. Mappings are saved.

## Run it

Toolchain versions are pinned:

- **Node 24.22.3** and **Yarn 4.19.0** with [Volta](https://volta.sh) (`volta` in `package.json`). With Volta installed, entering the repo switches to both automatically. Node 24.22.3 is the version Electron 45 runs, so the toolchain matches the desktop app.
- **Yarn 4.19.0** is also committed in the repo (`.yarn/releases/`, used via `.yarnrc.yml`; `packageManager` in `package.json`), so any `yarn`, from Volta, Corepack or a global install, runs that exact version.

To change the Yarn version, update both pins together: `yarn set version <v> --yarn-path` and `volta pin yarn@<v>`.

Without Volta, any Node in `engines` (22.12+, 24 or 26+) works; `yarn install` stops with a clear message on anything else.

```bash
yarn install
yarn playwright install chromium   # once: the browser for end-to-end tests

# Web
yarn dev              # Vite dev server with hot reload: http://localhost:5173
yarn build            # typecheck + production web build into dist/web/
yarn preview          # serve the built dist/web/ locally

# Desktop
yarn dev:desktop      # Electron with hot reload (starts the dev server, or reuses `yarn dev`)
yarn desktop          # production build, then launch it in Electron
yarn dist             # full check, then build the installer into release/

# Quality
yarn test             # unit tests (Vitest)
yarn test:e2e         # end-to-end tests (Playwright) against the built dist/web/
yarn typecheck        # app, tests, configs and Electron shell
yarn lint             # Oxlint, with type-aware rules (config: .oxlintrc.json)
yarn format           # Prettier; JSON is left to VS Code's JSON formatter
yarn check            # typecheck, lint, format, unit tests, build, e2e: the release gate
yarn icons            # re-render the PNG icons after editing public/icons/icon.svg
yarn screenshots      # re-capture the README GIF and screenshots in docs/
```

`dist/web/` is a static site, and the folder to deploy: any static host works (it needs `http(s)://`, not `file://`). Production builds carry a Content Security Policy that allows only the app's own origin.

### GitHub Pages

`.github/workflows/deploy-pages.yml` runs four stages, each only if the one before passed: **lint** (typecheck, Oxlint, Prettier check), **test** (unit tests, then end-to-end tests against a production build), **build** (the production build of `dist/web/`) and **deploy** (publish that build to GitHub Pages). It runs on every push to `main` (or by hand from the Actions tab); pull requests to `main` run lint, test and build without deploying. The build uses relative asset paths, so it works under the `/pad-coach/` sub-path as is. One-time setup: in the repo's **Settings → Pages → Build and deployment**, set **Source** to **GitHub Actions**.

## Versions and updates

`version` in `package.json` is the single source of the app version: it is shown in the page footer and becomes the desktop app's version and installer name (`Pad Coach-<version>-<os>-<arch>`).
The web app works offline; when a new version is deployed, open tabs show a _Reload_ prompt rather than reloading mid-session. The desktop app doesn't update itself: download and install the new version from [GitHub Releases](https://github.com/errolkeith/pad-coach/releases).

Desktop installers are **unsigned**. On macOS, the first launch is blocked until you allow it under System Settings → Privacy & Security ("Open Anyway"); on Windows, SmartScreen shows "unknown publisher" (More info → Run anyway).
Web MIDI needs Chrome, Edge or Opera (or the desktop app). Safari and Firefox can still use the virtual controller.

## Keyboard

Pads: `Z X C V` (1–4) · `A S D F` (5–8) · `Q W E R` (9–12) · `1 2 3 4` (13–16)
`Space` Play · `P` Rec · `O` Stop · `I` Restart · `Shift` Shift · `T` Tap · `J` Erase · `K` Select · `M` Mute · `L` Solo · `N` Note Repeat · `H` Step · `U` Keyboard · `B` Fixed Vel · `Y` Tempo · `G` Group · `,` `.` encoder · `/` encoder push · `←` `→` arrows.

With the mouse, hold-buttons (SHIFT, ERASE, SELECT, MUTE, SOLO, NOTE REPEAT...) latch when clicked; click again to release.

## Files

- `index.html`, `styles.css`: page shell and styles.
- `src/app.ts`: simulator and UI. `src/data.ts`: control reference. `src/lessons.ts`: guided lessons. `src/audio.ts`: Web Audio drum synth. `src/midi.ts`: Web MIDI and learn. `src/types.ts`: shared types. `src/history.ts`: undo history. `src/storage.ts`: safe localStorage. `src/timers.ts`: quiz auto-advance and touch-strip release timing.
- `test/`: unit tests. `e2e/`: end-to-end tests (`playwright.config.ts`).
- `public/icons/`: web icons, copied as-is into `dist/web/icons/`. `icon.svg` is the only source; the PNGs there and the desktop icon in `resources/icon.png` are rendered from it by `scripts/icons.mjs`.
- `scripts/check-node.cjs`: the Node version check run after `yarn install`.
- `scripts/screenshots.mjs`: captures `docs/demo.gif` and the screenshots from the production build.
- `docs/`: README images (generated; don't edit by hand).
- `vite.config.mts`: build config. `vite-plugin-pwa` generates the service worker and web manifest at build time.
- `electron/main.ts`: desktop shell, compiled to `dist/electron/main.js`.

## License

The code is [MIT licensed](LICENSE), © 2026 Errol Keith. The license covers this project's code only.

Pad Coach is an unofficial learning tool, not affiliated with or endorsed by Native Instruments. Maschine and Native Instruments are trademarks of Native Instruments GmbH; other product names belong to their owners. Control descriptions follow the standard Maschine Mikro MK3 workflow; check the official manual for your software version.
