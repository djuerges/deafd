# Chrome Web Store listing (English)

Paste these texts into the Developer Dashboard. Screenshots: `assets/store/en-*.png` (1280×800).

## Name
DeAfD

## Short description (max. 132 characters)
Hides AfD content (headlines, posts, videos, comments) on websites you browse. Everything runs locally.

## Category
Productivity (alternative: Social & Communication)

## Detailed description
DeAfD hides content about the AfD on the websites you browse: news sites, search results, social media and video platforms. Everything runs locally in your browser. There is no account, no tracking and no server.

What it does
• Finds the party name, its abbreviations and a long list of politicians (Bundestag, Landtage, state governments) in headlines, links, image names, alt texts and teaser summaries
• Hides the whole teaser card, including its picture, instead of leaving half of it behind
• Blocks full articles with a clear "Show anyway" button, and blocks links to party and AfD-aligned media domains
• Works on infinite scroll and single-page apps, and hides content before it is painted (no flash)

How it looks (your choice)
• Collapse into a small bar, with the headline on hover and a click to show it
• Hide completely, or blur and reveal on click
• Replace pictures with cute animal drawings (offline) or, optionally, random animal photos
• Block everything, only images and videos, or only text

Presets switch everything with one click. Every list (keywords, names, blocked domains, URL paths, exceptions) is editable. The interface is available in English and German.

Privacy
No network requests by default and no analytics. Optional animal photos load from placedog.net, cataas.com or placebear.com. Details: https://github.com/djuerges/deafd/blob/main/PRIVACY.md

Open source: https://github.com/djuerges/deafd

## Single purpose
Hide content related to the AfD on web pages according to the user's own keyword, name and domain lists.

## Permission justifications
- **storage**: saves the user's settings and list changes on this device.
- **activeTab**: lets the popup show how many items were hidden on the current page and offers "disable on this site".
- **Content script on http/https pages (all sites)**: the extension has to read page text and link addresses on any website to find matching content; nothing is sent anywhere. It cannot be limited to a fixed list of sites because the user decides where they read.
- **Remote code**: none. All code is in the package.

## Privacy policy URL
https://github.com/djuerges/deafd/blob/main/PRIVACY.md

## Promo images
Small tile (440×280, required): `assets/store/promo-en-440x280.png`. Marquee (1400×560, optional): `assets/store/promo-en-1400x560.png`. Regenerate: `node scripts/promo-tiles.js`.
