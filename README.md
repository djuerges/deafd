<p align="center">
  <img src="assets/logo-wordmark.png" alt="DeAfD" width="360">
</p>

<p align="center">
  <a href="#deutsch">Deutsch</a> · <a href="#english">English</a>
</p>

---

## Deutsch

Chrome-Erweiterung, die AfD-Inhalte (Schlagzeilen, Beiträge, Videos, Kommentare, Suchergebnisse, Bilder) auf den Seiten ausblendet, die du besuchst. Läuft komplett lokal, ohne Tracking.

### Funktionen

- **Stichwörter und Namen**: Partei- und Politikernamen werden im Seitentext erkannt, auch bei nachgeladenen Inhalten (Endlos-Scrollen, Single-Page-Apps). Eigene Listen für Stichwörter, Politiker und Ausnahmen.
- **Auch ohne Text**: Link-URLs (`/politik/afd-...`), Bilddateinamen, `alt`-/`title`-Texte werden geprüft, sodass auch reine Bild-Teaser verschwinden.
- **Ganze Artikel**: Artikelseiten mit passender Schlagzeile, URL oder Tags werden mit einer Vollbild-Sperre abgedeckt („Trotzdem anzeigen" / „Zurück").
- **Sperrlisten**: Domains (Links werden ausgeblendet, Besuch wird blockiert) und URL-Pfade mit `*`-Platzhaltern.
- **Was blockiert wird**: alles, nur Bilder & Videos oder nur Text.
- **Wie es aussieht**: eingeklappte Leiste (Schlagzeile beim Darüberfahren, immer oder gar nicht), komplett ausblenden, verpixeln oder Bilder ersetzen (eingebaute Tierzeichnungen offline, optional zufällige Tierfotos online).
- **Voreinstellungen** zum schnellen Umschalten, Deaktivieren pro Seite, Zähler im Popup.
- **Kein Flackern**: Treffer werden ausgeblendet, bevor sie gezeichnet werden.
- Oberfläche auf Deutsch und Englisch (folgt der Browsersprache).
- Karten-Erkennung für YouTube, Reddit, X/Twitter, Google, FAZ, Spiegel, Tagesspiegel, taz, Zeit sowie generisches `article`/`li`/Karten-Markup.

### Installation (Entwicklung)

1. `chrome://extensions` öffnen und den Entwicklermodus aktivieren
2. „Entpackte Erweiterung laden" und den Ordner `extension/` wählen
3. Das Erweiterungs-Symbol anheften (Puzzle-Symbol in der Symbolleiste). Alle Einstellungen sind im Popup, oder über „In eigenem Tab öffnen".

### Datenschutz

Standardmäßig keine Netzwerkanfragen, kein Tracking. Nur wenn du „Zufällige Tierfotos (online)" wählst, lädt der Browser Bilder von placedog.net, cataas.com und placebear.com; diese sehen deine IP-Adresse, aber nicht die besuchte Seite. Details in [PRIVACY.md](PRIVACY.md).

### Grenzen

- Stichwortbasiert: keine inhaltliche (semantische) Erkennung, kein Text in Bildern; Bilder werden nur nach Dateiname und Alt-Text beurteilt.
- Ganze Artikel werden nur gesperrt, wenn Schlagzeile, URL oder (im Modus „Jede Erwähnung") Tags passen, nicht bei einer Erwähnung mitten im Text.
- Einzelne Nachnamen können selten Fehltreffer erzeugen. Die Listen im Popup sind bearbeitbar, „Ausnahmen" hilft.
- Nachträglich per Lazy-Loading gesetzte Bilder können einzeln durchrutschen.

### Entwicklung

```bash
npm install
scripts/test.sh          # Unit-Tests (jsdom) + End-to-End-Tests (echtes Chrome for Testing + Erweiterung)
scripts/dev-browser.sh   # öffnet ein Chrome mit der Erweiterung und Testseiten
```

Die End-to-End-Tests brauchen Chrome for Testing (`npx playwright install chromium` oder `CHROME_BIN` setzen); das normale Chrome ab Version 137 ignoriert `--load-extension`.

### Chrome Web Store

```bash
python3 scripts/make_icons.py   # nur nötig, wenn sich die Icons ändern (überschreibt die aktuellen Logo-Icons!)
./scripts/package.sh            # -> dist/deafd-<version>.zip
```

Die ZIP-Datei im [Developer Dashboard](https://chrome.google.com/webstore/devconsole) hochladen. `PRIVACY.md` dient als Datenschutzerklärung, `assets/` enthält Grafiken für den Store-Eintrag.

---

## English

Chrome extension that hides AfD content (headlines, posts, videos, comments, search results, images) on the sites you browse. Runs entirely locally, no tracking.

### Features

- **Keywords and names**: party and politician names are matched in page text, including content loaded later (infinite scroll, SPAs). Editable lists for keywords, politicians and exceptions.
- **Beyond text**: link URL slugs (`/politik/afd-...`), image file names and `alt`/`title` text are matched too, so image-only teasers disappear as well.
- **Whole articles**: article pages with a matching headline, URL or tags get a full-page block ("Show anyway" / "Go back").
- **Block lists**: domains (links hidden, visits blocked) and URL path patterns with `*` wildcards.
- **What gets blocked**: everything, images & videos only, or text only.
- **How it looks**: collapse bar (headline on hover, always, or never), hide completely, blur, or replace pictures (built-in animal drawings offline, optionally random animal photos online).
- **Presets** for one-click switching, per-site disable, hidden-item counter in the popup.
- **No flash**: matches are hidden before they are painted.
- UI in English and German (follows the browser language).
- Card detection for YouTube, Reddit, X/Twitter, Google, FAZ, Spiegel, Tagesspiegel, taz, Zeit plus generic `article`/`li`/card markup.

### Install (development)

1. Open `chrome://extensions` and enable Developer mode
2. Load unpacked and select the `extension/` folder
3. Pin the extension (puzzle icon in the toolbar). All settings live in the popup, or "Open in full tab".

### Privacy

By default there are no network requests and no tracking. Only if you choose "Random animal photos (online)" does the browser load pictures from placedog.net, cataas.com and placebear.com; they see your IP address but not the page you are on. See [PRIVACY.md](PRIVACY.md).

### Limitations

- Keyword based: no semantic detection, no text inside images; images are judged by file name and alt text only.
- A whole article is blocked only when headline, URL or (scope "Any mention") tags match, not for a passing mention in the body.
- Single-word surnames may rarely give false positives. Edit the lists in the popup; the "Exceptions" list helps.
- Images set later by lazy-loaders can occasionally slip through.

### Development

```bash
npm install
scripts/test.sh          # unit tests (jsdom) + end-to-end tests (real Chrome for Testing + the extension)
scripts/dev-browser.sh   # opens a Chrome with the extension and test pages
```

The end-to-end tests need Chrome for Testing (`npx playwright install chromium`, or set `CHROME_BIN`); branded Chrome 137+ ignores `--load-extension`.

### Chrome Web Store

```bash
python3 scripts/make_icons.py   # only if you change icons (overwrites the current logo icons!)
./scripts/package.sh            # -> dist/deafd-<version>.zip
```

Upload the zip in the [Developer Dashboard](https://chrome.google.com/webstore/devconsole). Use `PRIVACY.md` as the privacy policy and `assets/` for listing graphics.

---

## License

MIT
