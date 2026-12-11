<p align="center">
  <img src="assets/logo-wordmark.png" alt="DeAfD" width="360">
</p>

<p align="center">
  <a href="https://github.com/djuerges/deafd/actions/workflows/test.yml"><img src="https://github.com/djuerges/deafd/actions/workflows/test.yml/badge.svg" alt="tests"></a>
</p>

<p align="center">
  <a href="#deutsch">Deutsch</a> · <a href="#english">English</a>
</p>

---

## Deutsch

Browser-Erweiterung für Chrome (auch Edge, Brave), Firefox und Safari, die AfD-Inhalte (Schlagzeilen, Beiträge, Videos, Kommentare, Suchergebnisse, Bilder) auf den Seiten ausblendet, die du besuchst. Läuft komplett lokal, ohne Tracking.

<table>
  <tr>
    <td align="center"><b>Einklappen</b><br><img src="assets/screenshots/preset-collapse.de.png" width="400" alt="Voreinstellung Einklappen"></td>
    <td align="center"><b>Strikt</b><br><img src="assets/screenshots/preset-strict.de.png" width="400" alt="Voreinstellung Strikt"></td>
  </tr>
  <tr>
    <td align="center"><b>Verpixeln</b><br><img src="assets/screenshots/preset-blur.de.png" width="400" alt="Voreinstellung Verpixeln"></td>
    <td align="center"><b>Tiere</b><br><img src="assets/screenshots/preset-animals.de.png" width="400" alt="Voreinstellung Tiere"></td>
  </tr>
  <tr>
    <td align="center"><b>Nur Bilder ausblenden</b><br><img src="assets/screenshots/preset-imagesOnly.de.png" width="400" alt="Voreinstellung Nur Bilder ausblenden"></td>
    <td align="center"><b>Nur Text ausblenden</b><br><img src="assets/screenshots/preset-textOnly.de.png" width="400" alt="Voreinstellung Nur Text ausblenden"></td>
  </tr>
</table>

<p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/screenshots/popup-dark.de.png">
    <img src="assets/screenshots/popup-light.de.png" width="300" alt="Das Popup mit Voreinstellungen und Optionen">
  </picture>
</p>

### Schnellstart

Ohne Store: ZIP-Datei von der [Releases-Seite](https://github.com/djuerges/deafd/releases/latest) laden und entpacken (Chrome-ZIP für Chrome / Edge / Brave, Firefox-ZIP für Firefox). Die Store-Versionen aktualisieren sich automatisch, die ZIP-Dateien nicht.

- **Chrome / Edge / Brave:** `chrome://extensions` öffnen, Entwicklermodus aktivieren, „Entpackte Erweiterung laden" und den entpackten Ordner wählen.
- **Firefox (ab 128):** `about:debugging#/runtime/this-firefox` → „Temporäres Add-on laden" → `manifest.json` im entpackten Firefox-Ordner. Temporäre Add-ons verschwinden beim Neustart von Firefox.
- **Safari:** nur über den App Store oder aus dem Quellcode (siehe unten).

Aus dem Quellcode:

- **Chrome / Edge / Brave:** `chrome://extensions` öffnen, Entwicklermodus aktivieren, „Entpackte Erweiterung laden" und den Ordner `extension/` wählen.
- **Firefox (ab 128):** `npm run build:firefox`, dann `about:debugging#/runtime/this-firefox` → „Temporäres Add-on laden" → `dist/firefox/manifest.json`. Beim Installieren wird der Zugriff auf Webseiten abgefragt.
- **Safari (macOS):** `safari/DeAfD/DeAfD.xcodeproj` in Xcode öffnen, Team einstellen, starten und die Erweiterung in den Safari-Einstellungen aktivieren (siehe `safari/README.md`).

Danach das Symbol anheften (Puzzle-Symbol in der Symbolleiste) und bei Bedarf unter **Voreinstellung** umschalten.

### Voreinstellungen

| Voreinstellung | Kurz gesagt |
|---|---|
| Einklappen, Schlagzeile beim Darüberfahren | Standard: kleine Leiste, Vorschau beim Darüberfahren |
| Strikt: alles ausblenden | Nichts bleibt sichtbar, jede Erwähnung zählt |
| Verpixeln (Klick zum Anzeigen) | Treffer bleiben stehen, aber unscharf; Klick zeigt sie |
| Bilder → süße Tiere | Text bleibt, Bilder werden durch Tierzeichnungen ersetzt |
| Bilder → zufällige Tierfotos (online) | Wie oben, mit Fotos aus dem Netz (opt-in) |
| Nur Bilder ausblenden / Nur Text ausblenden | Genau eine Hälfte der Treffer |

Alle Optionen im Detail: **[docs/options.de.md](docs/options.de.md)**

<details>
<summary><b>Funktionen im Überblick</b></summary>

- **Stichwörter und Namen** in Seitentext, auch bei nachgeladenen Inhalten (Endlos-Scrollen, Single-Page-Apps). Eigene Listen für Stichwörter, Politiker und Ausnahmen.
- **Auch ohne Text**: Link-URLs (`/politik/afd-...`), Bilddateinamen, `alt`-/`title`-Texte und CSS-Hintergrundbilder werden geprüft, sodass auch reine Bild-Teaser verschwinden.
- **Ganze Artikel** (optional, in „Strikt" an): Artikelseiten mit passender Schlagzeile, URL oder Tags werden mit einer Vollbild-Sperre abgedeckt („Trotzdem anzeigen" / „Zurück").
- **Sperrlisten**: Domains (Links werden ausgeblendet, Besuch wird blockiert) und URL-Pfade mit `*`-Platzhaltern.
- **Was blockiert wird**: alles, nur Bilder & Videos oder nur Text.
- **Wie es aussieht**: eingeklappte Leiste, komplett ausblenden, verpixeln oder Bilder ersetzen (eingebaute Tierzeichnungen offline, optional zufällige Tierfotos online).
- **Kein Flackern**: Treffer werden ausgeblendet, bevor sie gezeichnet werden.
- Oberfläche auf Deutsch und Englisch (folgt der Browsersprache).
- Karten-Erkennung für YouTube, Reddit, X/Twitter, Google, FAZ, Spiegel, Tagesspiegel, taz, Zeit sowie generisches `article`/`li`/Karten-Markup und wiederholte Kartenraster.

</details>

<details>
<summary><b>Datenschutz</b></summary>

Standardmäßig keine Netzwerkanfragen, kein Tracking. Nur wenn du „Zufällige Tierfotos (online)" wählst, lädt der Browser Bilder von placedog.net, cataas.com und placebear.com; diese sehen deine IP-Adresse, aber nicht die besuchte Seite. Details in [PRIVACY.md](PRIVACY.md).

</details>

<details>
<summary><b>Grenzen</b></summary>

- Stichwortbasiert: keine inhaltliche (semantische) Erkennung, kein Text in Bildern; Bilder werden nur nach Dateiname und Alt-Text beurteilt.
- Ganze Artikel werden nur gesperrt, wenn Schlagzeile, URL oder (im Modus „Jede Erwähnung") Tags passen, nicht bei einer Erwähnung mitten im Text.
- Kurze Begriffe und einzelne Nachnamen können Fehltreffer erzeugen. Die Listen im Popup sind bearbeitbar, „Ausnahmen" hilft.
- Nachträglich per Lazy-Loading gesetzte Bilder können einzeln durchrutschen.

</details>

<details>
<summary><b>Entwicklung</b></summary>

```bash
npm install
scripts/test.sh          # Unit-Tests (jsdom) + End-to-End-Tests (echtes Chrome for Testing + Erweiterung)
scripts/dev-browser.sh   # öffnet ein Chrome mit der Erweiterung und Testseiten
node scripts/screenshots.js   # erzeugt die Screenshots (de + en) neu
node scripts/update-names.js  # aktualisiert die Abgeordnetenlisten (Bundestag + Landtage) in defaults.js
npm run build            # Pakete für Chrome und Firefox (dist/); npm run build:safari prüft das Xcode-Projekt (siehe docs/platforms.md)
```

Die End-to-End-Tests brauchen Chrome for Testing (`npx playwright install chromium` oder `CHROME_BIN` setzen); das normale Chrome ab Version 137 ignoriert `--load-extension`.

</details>

<details>
<summary><b>Veröffentlichen (Chrome, Firefox, Safari)</b></summary>

```bash
npm run build           # -> dist/deafd-chrome-<version>.zip und dist/deafd-firefox-<version>.zip
npm run build:safari    # prüft das Xcode-Projekt; Release über Product → Archive in Xcode
```

- Chrome: ZIP im [Developer Dashboard](https://chrome.google.com/webstore/devconsole) hochladen. Firefox: ZIP bei [addons.mozilla.org](https://addons.mozilla.org/developers/). Safari: Archiv über App Store Connect.
- `PRIVACY.md` dient als Datenschutzerklärung, Texte und Grafiken für die Einträge liegen in `docs/store/` und `assets/store/`. Aufbau und Unterschiede der Plattformen: `docs/platforms.md`.

</details>

---

## English

Browser extension for Chrome (also Edge, Brave), Firefox and Safari that hides AfD content (headlines, posts, videos, comments, search results, images) on the sites you browse. Runs entirely locally, no tracking.

<table>
  <tr>
    <td align="center"><b>Collapse</b><br><img src="assets/screenshots/preset-collapse.en.png" width="400" alt="Preset Collapse"></td>
    <td align="center"><b>Strict</b><br><img src="assets/screenshots/preset-strict.en.png" width="400" alt="Preset Strict"></td>
  </tr>
  <tr>
    <td align="center"><b>Blur</b><br><img src="assets/screenshots/preset-blur.en.png" width="400" alt="Preset Blur"></td>
    <td align="center"><b>Animals</b><br><img src="assets/screenshots/preset-animals.en.png" width="400" alt="Preset Animals"></td>
  </tr>
  <tr>
    <td align="center"><b>Hide images only</b><br><img src="assets/screenshots/preset-imagesOnly.en.png" width="400" alt="Preset Hide images only"></td>
    <td align="center"><b>Hide text only</b><br><img src="assets/screenshots/preset-textOnly.en.png" width="400" alt="Preset Hide text only"></td>
  </tr>
</table>

<p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/screenshots/popup-dark.en.png">
    <img src="assets/screenshots/popup-light.en.png" width="300" alt="The popup with presets and options">
  </picture>
</p>

### Quick start

Without a store: download the zip from the [Releases page](https://github.com/djuerges/deafd/releases/latest) and unzip it (Chrome zip for Chrome / Edge / Brave, Firefox zip for Firefox). Store versions update automatically, the zips do not.

- **Chrome / Edge / Brave:** open `chrome://extensions`, enable Developer mode, "Load unpacked" and select the unzipped folder.
- **Firefox (128+):** `about:debugging#/runtime/this-firefox` → "Load Temporary Add-on" → `manifest.json` in the unzipped Firefox folder. Temporary add-ons are removed when Firefox restarts.
- **Safari:** App Store or from source only (see below).

From source:

- **Chrome / Edge / Brave:** open `chrome://extensions`, enable Developer mode, "Load unpacked" and select the `extension/` folder.
- **Firefox (128+):** `npm run build:firefox`, then `about:debugging#/runtime/this-firefox` → "Load Temporary Add-on" → `dist/firefox/manifest.json`. Firefox asks for access to websites on install.
- **Safari (macOS):** open `safari/DeAfD/DeAfD.xcodeproj` in Xcode, set your team, run it and enable the extension in Safari settings (see `safari/README.md`).

Then pin the icon (puzzle icon in the toolbar) and switch the **Preset** if you like.

### Presets

| Preset | In short |
|---|---|
| Collapse, headline on hover | Default: small bar, preview on hover |
| Strict: hide everything | Nothing stays visible, any mention counts |
| Blur (click to show) | Matches stay in place but blurred; click reveals them |
| Images → cute animals | Text stays, pictures become animal drawings |
| Images → random animal photos (online) | Same, with photos from the web (opt-in) |
| Hide images only / Hide text only | Exactly one half of each match |

All options in detail: **[docs/options.md](docs/options.md)**

<details>
<summary><b>Features at a glance</b></summary>

- **Keywords and names** in page text, including content loaded later (infinite scroll, SPAs). Editable lists for keywords, politicians and exceptions.
- **Beyond text**: link URL slugs (`/politik/afd-...`), image file names, `alt`/`title` text and CSS background pictures are matched too, so image-only teasers disappear as well.
- **Whole articles** (optional, on in "Strict"): article pages with a matching headline, URL or tags get a full-page block ("Show anyway" / "Go back").
- **Block lists**: domains (links hidden, visits blocked) and URL path patterns with `*` wildcards.
- **What gets blocked**: everything, images & videos only, or text only.
- **How it looks**: collapse bar, hide completely, blur, or replace pictures (built-in animal drawings offline, optionally random animal photos online).
- **No flash**: matches are hidden before they are painted.
- UI in English and German (follows the browser language).
- Card detection for YouTube, Reddit, X/Twitter, Google, FAZ, Spiegel, Tagesspiegel, taz, Zeit plus generic `article`/`li`/card markup and repeated card grids.

</details>

<details>
<summary><b>Privacy</b></summary>

By default there are no network requests and no tracking. Only if you choose "Random animal photos (online)" does the browser load pictures from placedog.net, cataas.com and placebear.com; they see your IP address but not the page you are on. See [PRIVACY.md](PRIVACY.md).

</details>

<details>
<summary><b>Limitations</b></summary>

- Keyword based: no semantic detection, no text inside images; images are judged by file name and alt text only.
- A whole article is blocked only when headline, URL or (scope "Any mention") tags match, not for a passing mention in the body.
- Short terms and single-word surnames may give false positives. Edit the lists in the popup; the "Exceptions" list helps.
- Images set later by lazy-loaders can occasionally slip through.

</details>

<details>
<summary><b>Development</b></summary>

```bash
npm install
scripts/test.sh          # unit tests (jsdom) + end-to-end tests (real Chrome for Testing + the extension)
scripts/dev-browser.sh   # opens a Chrome with the extension and test pages
node scripts/screenshots.js   # regenerates the screenshots (de + en)
node scripts/update-names.js  # refreshes the member-of-parliament names (Bundestag + Landtage) in defaults.js
npm run build            # Chrome and Firefox packages (dist/); npm run build:safari checks the Xcode project (see docs/platforms.md)
```

The end-to-end tests need Chrome for Testing (`npx playwright install chromium`, or set `CHROME_BIN`); branded Chrome 137+ ignores `--load-extension`.

</details>

<details>
<summary><b>Publishing (Chrome, Firefox, Safari)</b></summary>

```bash
npm run build           # -> dist/deafd-chrome-<version>.zip and dist/deafd-firefox-<version>.zip
npm run build:safari    # checks the Xcode project; release via Product → Archive in Xcode
```

- Chrome: upload the zip in the [Developer Dashboard](https://chrome.google.com/webstore/devconsole). Firefox: upload the zip at [addons.mozilla.org](https://addons.mozilla.org/developers/). Safari: archive and upload through App Store Connect.
- `PRIVACY.md` serves as the privacy policy; listing texts and graphics are in `docs/store/` and `assets/store/`. Structure and platform differences: `docs/platforms.md`.

</details>

---

## License

MIT
