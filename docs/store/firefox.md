# Firefox (addons.mozilla.org)

```
npm run build:firefox          # dist/firefox/ and dist/deafd-firefox-<version>.zip
npx web-ext lint -s dist/firefox   # optional check before uploading
npx web-ext run -s dist/firefox    # try it in a temporary Firefox profile
```

What differs from the Chrome package (done by `scripts/build.js`):
- `background.scripts` (event page) instead of `background.service_worker`
- `browser_specific_settings.gecko`: add-on id (override with `GECKO_ID=...`), minimum Firefox 128, `data_collection_permissions: none`
- `host_permissions` for http/https, which Firefox prompts for at install

Upload the zip at https://addons.mozilla.org/developers/. The listing texts in `listing.en.md` / `listing.de.md` work as they are.
