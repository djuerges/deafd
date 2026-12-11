// Shared by content script and popup.
// Keyword rules:
//  - one term per line
//  - a term with an uppercase letter after its first character (e.g. "AfD") matches case-sensitively
//  - every other term matches case-insensitively
//  - terms match whole words; German genitive "s" is tolerated ("Weidels")
const DEAFD_DEFAULTS = {
  enabled: true,
  // "placeholder": collapse into a click-to-show bar | "hide": remove silently (display:none) | "blur": blur, click to reveal
  // | "replace": swap pictures for other pictures (non-picture items fall back to "placeholder")
  mode: "placeholder",
  // What to block: "all" = whole item (text + images), "images" = only pictures/videos of matching items, "text" = only the matching text
  target: "all",
  // Pictures used by mode "replace": "animals" (built in) | "custom" (your own, uploaded in the popup)
  replacePack: "animals",
  // "headlines": only headlines, links, titles, short text | "everything": any mention, hides whole paragraph/card
  scope: "headlines",
  disabledSites: [],
  // Hide whole article pages whose headline / URL / tags match
  articleOverlay: true,
  // Also match link URLs (slugs), image file names, alt/title/aria-label
  matchAttributes: true,
  // Links to these domains (and their subdomains) are hidden; visiting them shows the full-page block
  blockDomains: ["afd.de", "afdbundestag.de"],
  // One per line. Substring of the link path, case-insensitive, "*" = wildcard. e.g. /thema/afd
  blockPaths: [],
  // If an item also contains one of these, it is NOT hidden (same rules as keywords)
  exclusions: [],
  keywords: [
    "AfD",
    "AFD",
    "Alternative für Deutschland",
    "Alternative fuer Deutschland",
    "Alternative for Germany",
    "Alice Weidel",
    "Weidel",
    "Tino Chrupalla",
    "Chrupalla",
    "Björn Höcke",
    "Bjoern Hoecke",
    "Höcke",
    "Hoecke",
    "Beatrix von Storch",
    "Alexander Gauland",
    "Maximilian Krah",
    "Stephan Brandner",
    "Jörg Meuthen"
  ]
};
