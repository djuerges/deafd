# One source, three stores

```
extension/            single source of truth (Manifest V3, works in Chrome as is)
scripts/build.js      packages: dist/chrome, dist/firefox (+ zips)         npm run build
safari/DeAfD/         Xcode project, references ../extension (no copy)     npm run build:safari
```

| | Chrome / Edge | Firefox | Safari |
|---|---|---|---|
| Package | `dist/deafd-chrome-<v>.zip` | `dist/deafd-firefox-<v>.zip` | Xcode archive |
| Manifest | `extension/manifest.json` | generated: `background.scripts`, gecko id, host permissions | same file, wrapped by the converter |
| Background | service worker | event page (`defaults.js`, `background.js`) | service worker |
| Store | Chrome Web Store | addons.mozilla.org | App Store (Mac) |

## Rules that keep it one codebase
- Only `chrome.storage`, `chrome.runtime`, `chrome.i18n` and `chrome.tabs.sendMessage/query` are used (test `platforms.test.js`). No `scripting`, `declarativeNetRequest`, `sidePanel`.
- `background.js` runs both as service worker and event page (`importScripts` is guarded).
- Adding a file to `extension/`: Chrome and Firefox pick it up automatically. For Safari rerun the converter (command in `safari/README.md`); the test fails until you do.
- Platform differences go into `scripts/build.js` (generated manifests), never into forked source files.

## Decision: why not a monorepo / separate folders per browser
The three targets differ in ~10 manifest lines and one Xcode wrapper. Forking sources would triple every fix; a generated manifest plus tests that assert the differences is cheaper. Revisit if a store forces real code differences (e.g. a Safari-only API).

## Verification status
- Chrome: unit + e2e tests (Playwright, real Chromium with the extension) in CI.
- Firefox: manifest and package contents are unit-tested; the e2e suite does not run in Firefox (Playwright cannot load Firefox extensions). Manual check: `npx web-ext run -s dist/firefox`, plus `npx web-ext lint -s dist/firefox`.
- Safari: compiles unsigned in CI (macOS runner); enable manually in Safari to smoke test.
