const { test } = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers");

const li = (id, inner) => `<li id="${id}">${inner}</li>`;
const page = (items) => `<ul>${items.join("")}</ul>`;

test("case-sensitive party abbreviation: AfD/AFD match, lowercase 'afd' in text does not", () => {
  const p = load(page([
    li("a", "<h3>AfD gewinnt</h3>"),
    li("b", "<h3>AFD gewinnt</h3>"),
    li("c", "<h3>afd gewinnt</h3>"),
  ]), { settings: { mode: "hide" } });
  assert.ok(p.hidden("#a"));
  assert.ok(p.hidden("#b"));
  assert.ok(!p.hidden("#c"));
});

test("whole words only; genitive s and compounds with hyphen are tolerated", () => {
  const p = load(page([
    li("gen", "<h3>Weidels Rede</h3>"),
    li("hyph", "<h3>Nach der Siegmund-Wahl</h3>"),
    li("sub", "<h3>Weidelbach liegt im Tal</h3>"),
    li("freud", "<h3>Sigmund Freud wird 170</h3>"),
    li("afdler", "<h3>AfDler im Landtag</h3>"),
  ]), { settings: { mode: "hide" } });
  assert.ok(p.hidden("#gen"));
  assert.ok(p.hidden("#hyph"));
  assert.ok(!p.hidden("#sub"));
  assert.ok(!p.hidden("#freud"));
  assert.ok(!p.hidden("#afdler"));
});

test("full names, umlaut and ASCII variants, case-insensitive names", () => {
  const p = load(page([
    li("full", "<h3>Beatrix von Storch spricht</h3>"),
    li("uml", "<h3>Björn Höcke im Interview</h3>"),
    li("ascii", "<h3>Bjoern Hoecke im Interview</h3>"),
    li("lower", "<h3>chrupalla widerspricht</h3>"),
    li("alt", "<h3>Alternative für Deutschland legt zu</h3>"),
  ]), { settings: { mode: "hide" } });
  for (const id of ["full", "uml", "ascii", "lower", "alt"]) assert.ok(p.hidden("#" + id), id);
});

test("custom names list is used, and keywords list can be replaced", () => {
  const p = load(page([li("a", "<h3>Kuchenrezept</h3>"), li("b", "<h3>AfD</h3>")]), {
    settings: { mode: "hide", names: ["Kuchenrezept"], keywords: [] },
  });
  assert.ok(p.hidden("#a"));
  assert.ok(!p.hidden("#b"), "keywords emptied -> AfD no longer matched");
});

test("scope headlines: long plain paragraph is ignored, 'everything' hides it", async () => {
  const long = "Dies ist ein sehr langer Absatz ohne Überschrift-Charakter, in dem am Rande die AfD erwähnt wird, und er ist deutlich länger als einhundertvierzig Zeichen, damit er nicht als kurzer Titel gilt.";
  const html = `<div id="wrap"><p id="p">${long}</p></div>`;
  const a = load(html, { settings: { mode: "hide", scope: "headlines" } });
  assert.ok(!a.hidden("#p"));
  const b = load(html, { settings: { mode: "hide", scope: "everything" } });
  assert.ok(b.hidden("#p"));
});

test("exceptions keep an item visible", () => {
  const p = load(page([li("a", "<h3>Satire über die AfD</h3>"), li("b", "<h3>Ernst über die AfD</h3>")]), {
    settings: { mode: "hide", exclusions: ["Satire"] },
  });
  assert.ok(!p.hidden("#a"));
  assert.ok(p.hidden("#b"));
});

test("script, style, textarea and input contents are never matched", () => {
  const p = load(`<div id="x"><textarea id="t">AfD</textarea><script>var a="AfD"</script><style>.AfD{}</style></div>`, {
    settings: { mode: "hide" },
  });
  assert.ok(!p.hidden("#x"));
  assert.ok(!p.hidden("#t"));
});

test("disabled globally, or for this site: nothing is hidden", async () => {
  const body = page([li("a", "<h3>AfD</h3>")]);
  assert.ok(!load(body, { settings: { mode: "hide", enabled: false } }).hidden("#a"));
  assert.ok(!load(body, { settings: { mode: "hide", disabledSites: ["example.de"] } }).hidden("#a"), "parent domain");
  assert.ok(!load(body, { settings: { mode: "hide", disabledSites: ["www.example.de"] } }).hidden("#a"), "exact host");
  assert.ok(load(body, { settings: { mode: "hide", disabledSites: ["other.de"] } }).hidden("#a"));
});

test("changing settings re-applies live (toggle off restores, on hides again)", async () => {
  const p = load(page([li("a", "<h3>AfD</h3>")]), { settings: { mode: "hide" } });
  assert.ok(p.hidden("#a"));
  await p.change({ enabled: false });
  assert.ok(!p.hidden("#a"));
  await p.change({ enabled: true });
  assert.ok(p.hidden("#a"));
});

test("link URL slug, image file name, alt, title and aria-label hits", () => {
  const p = load(page([
    li("slug", '<a href="/politik/2026-12/afd-verbot-debatte"><span>Ohne Stichwort</span></a>'),
    li("file", '<img src="/img/weidel-rede.jpg" alt="">'),
    li("alt", '<img src="/img/x.jpg" alt="Alice Weidel am Rednerpult">'),
    li("title", '<span title="Die AfD im Landtag">hover</span>'),
    li("aria", '<button aria-label="AfD Tag folgen">+</button>'),
    li("plain", '<a href="/sport/fussball">Fußball</a><img src="/img/ball.jpg" alt="Ball">'),
  ]), { settings: { mode: "hide" } });
  for (const id of ["slug", "file", "alt", "title", "aria"]) assert.ok(p.hidden("#" + id), id);
  assert.ok(!p.hidden("#plain"));
});

test("matchAttributes off: only visible text matters", () => {
  const p = load(page([li("slug", '<a href="/politik/afd-verbot"><span>Ohne Stichwort</span></a>')]), {
    settings: { mode: "hide", matchAttributes: false },
  });
  assert.ok(!p.hidden("#slug"));
});

test("inline link with matching URL hides only the link, not its paragraph", () => {
  const p = load(`<div><p id="p">Langer Fließtext vorher <a id="l" href="/thema/afd-x">hier</a> und nachher noch mehr Text, damit der Absatz lang ist.</p></div>`, {
    settings: { mode: "hide" },
  });
  assert.ok(p.hidden("#l"));
  assert.ok(!p.hidden("#p"));
});
