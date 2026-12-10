# DeAfD

Chrome extension that hides AfD content (headlines, feed posts, videos, comments, search results) on the sites you browse. Runs locally, no network, no tracking.

## Features

- Matches keywords (party name, leading politicians) in page text, including content loaded later (infinite scroll, SPAs).
- Hides the surrounding card/post/paragraph. Modes: collapse with click-to-show, hide completely, blur.
- Scope: headlines/titles only (default) or any mention.
- Editable keyword list, per-site disable, hidden-item counter in the popup.
- Card detection tuned for YouTube, Reddit, X/Twitter, Google results plus generic `article`/`li`/card markup.

## Install (development)

1. `chrome://extensions` → enable Developer mode
2. Load unpacked → select the `extension/` folder

## Publish to Chrome Web Store

```bash
python3 scripts/make_icons.py   # only if you change icons
./scripts/package.sh            # -> dist/deafd-<version>.zip
```

Upload the zip in the [Developer Dashboard](https://chrome.google.com/webstore/devconsole). Use `PRIVACY.md` as the privacy policy (host it via GitHub, link the raw/rendered URL). Store listing needs screenshots (1280x800) and a short description.

## Limitations

- Keyword based: no semantic detection, no images/video content, no text inside images.
- On a full article page about the AfD only the headline/card is hidden, not the whole page.
- Single-word names (e.g. "Weidel") may rarely give false positives; edit the list in the popup.

## License

MIT
