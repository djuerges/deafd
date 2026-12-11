# DeAfD – options reference

Open the popup (toolbar icon) or the full settings page ("Open in full tab"). Changes apply immediately to open tabs.

## Presets

One click switches several options at once. If you change a single option afterwards, the preset shows "Custom".

| Preset | What it does |
|---|---|
| Collapse, headline on hover | Default. Matching items become a small bar; hover shows the headline, click shows the item. |
| Strict: hide everything | Hides items completely, matches any mention (not just headlines), blocks whole articles. |
| Blur (click to show) | Matching items stay in place but are blurred and slightly faded; click shows the item. Layout does not move. |
| Images → cute animals (built-in drawings) | Keeps the text, swaps matching pictures for built-in animal drawings (works offline). |
| Images → random animal photos (online) | Same, with random animal photos linked from placedog.net, cataas.com and placebear.com. |
| Hide images only | Matching pictures disappear, text stays. |
| Hide text only | Matching text is collapsed, pictures stay. |

## Switches

- **Enabled**: master switch.
- **Disable on** (the current site): turns the extension off for one site, e.g. a site where you research the topic.
- **Hide whole articles** (off by default; the "Strict" preset switches it on): article pages whose headline, URL or (scope "Any mention") tags match are covered by a full-page screen with "Go back" and "Show anyway".
- **Match link URLs, images, alt text**: also looks at link URLs (`/politik/afd-...`), image file names, `alt`, `title` and `aria-label`. Without it only visible text counts (blocked domains and paths still work).

- **Reveal everything on this page**: button under the hidden-counter in the popup. Shows all hidden items of the current tab until you reload it; settings stay untouched.

## Block

| Value | Effect |
|---|---|
| Everything (text + images) | The whole item (card, post, result) is hidden. |
| Images & videos only | Only pictures and videos of matching items are hidden or replaced; text stays. Tiny icons are left alone. |
| Text only | Only the matching text is hidden; pictures stay. |

Full-page article blocking only works with "Everything (text + images)".

## When found

| Value | Effect |
|---|---|
| Collapse (click to show) | A small bar replaces the item. Neighbouring bars merge ("3 items · hover to preview"). Click shows the item(s). |
| Hide completely (leave no trace) | The item is removed from view without a trace (`display: none`; the page's own scripts keep working). |
| Blur (click to show) | The item stays in place but blurred. Click to show. |
| Replace pictures | Pictures are swapped for other pictures (see below). Everything that is not a picture falls back to the collapse bar. |

### Collapse bar shows

| Value | Effect |
|---|---|
| Headline on hover | The bar stays small and never changes size. Hovering opens a floating preview with the headline(s) and the hint to click. |
| Headline always | The headline is part of the bar (up to two lines). |
| Label only | Only a generic label, no headline anywhere. |

### Replace with

| Value | Effect |
|---|---|
| Cute animals (built-in drawings) | Nine built-in drawings. Offline, nothing is loaded. |
| Random animal photos (online) | Random animal photos from placedog.net, cataas.com and placebear.com. Those services see your IP address and the requested size, not the page you are on (no referrer is sent). If a photo cannot be loaded, the built-in drawing is used. |

## Options that depend on each other

The popup keeps incompatible combinations apart:

- **Replace pictures** only works when only pictures are blocked. Choosing it switches *Block* to *Images & videos only*; choosing *Everything (text + images)* or *Text only* afterwards switches *When found* back to the collapse bar.
- **Collapse bar shows** only matters for the collapse bar and is greyed out for the other modes.
- **Hide whole articles** (and the block for blocked sites) only exists when *Block* is *Everything*; it is greyed out otherwise.

## Match

| Value | Effect |
|---|---|
| Headlines & titles | Headlines, links, titles and short text (up to about 140 characters). Fewest false positives. |
| Any mention | Any mention anywhere, including long paragraphs and article tags. |

## Lists

Each list takes one entry per line. Save with the button below the lists.

- **Keywords**: party terms. A term with a capital letter after its first letter (such as `AfD`) matches case-sensitively; all others ignore case. Terms match whole words, genitive "s" is tolerated (`Weidels`).
- **Politician names**: politicians. Same rules as keywords. Prefer full names for common surnames.
- **Blocked domains**: links to these sites are hidden everywhere (subdomains included); opening them shows the full-page block. Scheme and `www.` are ignored.
- **Blocked URL paths**: hides links whose path contains the entry, case-insensitive; `*` is a wildcard (`/thema/afd*`).
- **Exceptions**: an item or article that also contains one of these terms is never hidden. Exceptions always win.

## FAQ

**Why is a whole page blocked?** Its headline, URL or (scope "Any mention") tags matched, or the site is on the block list. "Show anyway" reveals it for that visit.

**How do I bring something back?** Click its bar. Disable the site or the extension with the switches above.

**Why does a harmless item disappear?** A keyword or name matched, often a short surname. Add an entry to "Exceptions" or remove the term.

**A normal word is hidden by mistake.** Short terms are risky. `JA` (the youth organisation) only matches in capitals, so "JA oder NEIN" headlines are hit as well; add such phrases to "Exceptions" or remove `JA` from the keywords.

**Does it send anything anywhere?** No, except for the optional online animal photos. See [PRIVACY.md](../PRIVACY.md).
