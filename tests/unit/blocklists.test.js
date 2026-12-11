const { test } = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers");

const link = (id, href) => `<li id="${id}"><a href="${href}">Programm</a></li>`;

test("blocked domain: exact, subdomain; not look-alikes, not own site", () => {
  const p = load(`<ul>
    ${link("exact", "https://afd.de/programm")}
    ${link("sub", "https://www.afd.de/programm")}
    ${link("deep", "https://thueringen.afd.de/x")}
    ${link("fake", "https://notafd.de/x")}
    ${link("other", "https://example.org/story")}
  </ul>`, { settings: { mode: "hide", blockDomains: ["afd.de"] } });
  assert.ok(p.hidden("#exact"));
  assert.ok(p.hidden("#sub"));
  assert.ok(p.hidden("#deep"));
  assert.ok(!p.hidden("#fake"));
  assert.ok(!p.hidden("#other"));
});

test("blocked domain entries are normalised (scheme, www, path)", () => {
  const p = load(`<ul>${link("a", "https://news.example.net/story")}</ul>`, {
    settings: { mode: "hide", blockDomains: ["https://www.News.Example.net/some/path"] },
  });
  assert.ok(p.hidden("#a"));
});

test("path patterns: substring, wildcard, case-insensitive", () => {
  const p = load(`<ul>
    ${link("a", "/thema/afd/")}
    ${link("b", "/Politik/2026/AfD-Parteitag-Bericht")}
    ${link("c", "/sport/fussball")}
  </ul>`, { settings: { mode: "hide", matchAttributes: false, blockPaths: ["/thema/afd", "/politik/*parteitag*"] } });
  assert.ok(p.hidden("#a"));
  assert.ok(p.hidden("#b"));
  assert.ok(!p.hidden("#c"));
});

test("visiting a blocked domain shows the full-page block", () => {
  const p = load("<p>hello</p>", { url: "https://www.afd.de/start", settings: { blockDomains: ["afd.de"] } });
  assert.ok(p.overlay());
  assert.match(p.overlay().textContent, /block list/);
});

test("blocked path on current page shows the overlay on article pages", () => {
  const p = load("<article><h1>Wetter</h1></article>", {
    url: "https://www.example.de/thema/afd/neu",
    head: '<meta property="og:type" content="article">',
    settings: { blockPaths: ["/thema/afd"], articleOverlay: true },
  });
  assert.ok(p.overlay());
});

test("empty block lists do nothing", () => {
  const p = load(`<ul>${link("a", "https://afd.de/x")}</ul>`, { settings: { mode: "hide", blockDomains: [], matchAttributes: false } });
  assert.ok(!p.hidden("#a"));
});
