const { test } = require("node:test");
const assert = require("node:assert/strict");

const { load: baseLoad } = require("./helpers");
// the full-page block is opt-in (default off), so overlay tests switch it on
const load = (body, o = {}) => baseLoad(body, { ...o, settings: { articleOverlay: true, ...(o.settings || {}) } });
const ART = '<meta property="og:type" content="article">';

test("headline match on an article page shows the overlay and locks scroll", () => {
  const p = load("<article><h1>Neue Umfrage zur AfD</h1></article>", { head: ART });
  assert.ok(p.overlay());
  assert.match(p.overlay().textContent, /Headline matches/);
  assert.ok(p.doc.documentElement.hasAttribute("data-deafd-lock"));
});

test("URL-only match shows the overlay", () => {
  const p = load("<article><h1>Neutral</h1></article>", { head: ART, url: "https://www.example.de/politik/2026-12/afd-verbot-debatte" });
  assert.match(p.overlay().textContent, /URL matches/);
});

test("og:title and JSON-LD headline count as headline signals", () => {
  const a = load("<article><h1>Neutral</h1></article>", { head: '<meta property="og:type" content="article"><meta property="og:title" content="Weidel spricht">' });
  assert.ok(a.overlay());
  const b = load("<div>x</div>", { head: '<script type="application/ld+json">{"@type":"NewsArticle","headline":"Höcke im Interview"}</script>' });
  assert.ok(b.overlay());
});

test("normal article: no overlay", () => {
  const p = load("<article><h1>Wetter am Wochenende</h1></article>", { head: ART, url: "https://www.example.de/wetter" });
  assert.equal(p.overlay(), null);
});

test("non-article pages (search results, feeds) never get the overlay", () => {
  const p = load("<h1>afd - Suche</h1><ul><li>x</li></ul>", { head: "<title>AfD - Google Search</title>", url: "https://www.example.de/search?q=AfD" });
  assert.equal(p.overlay(), null);
});

test("tags only count with scope 'everything'", () => {
  const head = ART + '<meta name="keywords" content="Wahl, AfD, Sachsen-Anhalt">';
  const body = "<article><h1>Wahlnachlese</h1></article>";
  assert.equal(load(body, { head }).overlay(), null);
  const p = load(body, { head, settings: { scope: "everything" } });
  assert.match(p.overlay().textContent, /Tags match/);
});

test("exceptions suppress the overlay", () => {
  const p = load("<article><h1>Satire: Die AfD</h1></article>", { head: ART, settings: { exclusions: ["Satire"] } });
  assert.equal(p.overlay(), null);
});

test("articleOverlay off, or target images/text: no overlay", () => {
  const body = "<article><h1>AfD</h1></article>";
  assert.equal(load(body, { head: ART, settings: { articleOverlay: false } }).overlay(), null);
  assert.equal(load(body, { head: ART, settings: { target: "images" } }).overlay(), null);
  assert.equal(load(body, { head: ART, settings: { target: "text" } }).overlay(), null);
});

test("'Show anyway' removes the overlay and unlocks scroll; hide mode has no such button", () => {
  const p = load("<article><h1>AfD</h1></article>", { head: ART });
  const buttons = [...p.overlay().querySelectorAll("button")].map((b) => b.textContent);
  assert.deepEqual(buttons, ["Go back", "Show anyway"]);
  p.overlay().querySelectorAll("button")[1].click();
  assert.equal(p.overlay(), null);
  assert.ok(!p.doc.documentElement.hasAttribute("data-deafd-lock"));

  const h = load("<article><h1>AfD</h1></article>", { head: ART, settings: { mode: "hide" } });
  assert.deepEqual([...h.overlay().querySelectorAll("button")].map((b) => b.textContent), ["Go back"]);
});

test("the overlay text itself is never scanned and hidden", async () => {
  const p = load("<article><h1>AfD</h1></article>", { head: ART, settings: { mode: "hide" } });
  await p.settle();
  assert.ok(p.overlay());
  assert.ok(!p.overlay().hasAttribute("data-deafd"));
  assert.equal(p.doc.querySelectorAll("[data-deafd-placeholder]").length, 0);
});

test("disabling the extension removes the overlay", async () => {
  const p = load("<article><h1>AfD</h1></article>", { head: ART });
  assert.ok(p.overlay());
  await p.change({ enabled: false });
  assert.equal(p.overlay(), null);
});
