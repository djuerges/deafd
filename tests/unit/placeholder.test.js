const { test } = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers");

const FEED = `<ul><li id="hit"><h3>AfD gewinnt Wahl in Sachsen-Anhalt</h3><p>Teaser text</p></li><li id="clean"><h3>Kuchen</h3></li></ul>`;
const ph = (p) => p.$("[data-deafd-placeholder]");

test("placeholder has label, headline peek and action; default info is 'hover'", () => {
  const p = load(FEED, { settings: { mode: "placeholder" } });
  const bar = ph(p);
  assert.equal(bar.getAttribute("data-deafd-placeholder"), "hover");
  assert.equal(bar.querySelector(".deafd-label").textContent, "Hover to preview");
  assert.equal(bar.querySelector(".deafd-peek").textContent, "AfD gewinnt Wahl in Sachsen-Anhalt");
  assert.equal(bar.querySelector(".deafd-act").textContent, "Show");
  assert.equal(bar.getAttribute("role"), "button");
  assert.equal(bar.getAttribute("tabindex"), "0");
});

test("placeholderInfo variants: headline, label, minimal", () => {
  const h = ph(load(FEED, { settings: { mode: "placeholder", placeholderInfo: "headline" } }));
  assert.equal(h.getAttribute("data-deafd-placeholder"), "headline");
  assert.ok(h.querySelector(".deafd-peek"));
  const l = ph(load(FEED, { settings: { mode: "placeholder", placeholderInfo: "label" } }));
  assert.equal(l.getAttribute("data-deafd-placeholder"), "label");
  assert.equal(l.querySelector(".deafd-peek"), null, "label-only never carries the headline text");
  const m = ph(load(FEED, { settings: { mode: "placeholder", placeholderInfo: "minimal" } }));
  assert.equal(m.querySelector(".deafd-peek"), null);
});

test("headline falls back to trimmed text when no heading exists", () => {
  const p = load(`<ul><li id="x"><span>AfD ${"sehr lang ".repeat(30)}</span></li></ul>`, { settings: { mode: "placeholder", scope: "everything" } });
  const t = ph(p).querySelector(".deafd-peek").textContent;
  assert.ok(t.length <= 141 && t.endsWith("…"));
});

test("image placeholder uses alt text as headline", () => {
  const p = load(`<ul><li><img id="i" src="/img/afd-x.jpg" alt="Parteitag in Magdeburg"></li></ul>`, {
    settings: { mode: "placeholder", target: "images" },
  });
  assert.equal(ph(p).querySelector(".deafd-peek").textContent, "Parteitag in Magdeburg");
});

test("inline targets get an inline placeholder", () => {
  const p = load(`<div><p>Text <a id="l" style="display:inline" href="/thema/afd-x">hier</a> mehr Text mehr Text mehr Text mehr Text mehr Text.</p></div>`, {
    settings: { mode: "placeholder" },
  });
  assert.ok(ph(p).hasAttribute("data-inline"));
});

test("headline text inside the bar is never scanned again", async () => {
  const p = load(FEED, { settings: { mode: "placeholder" } });
  await p.settle();
  assert.equal(p.doc.querySelectorAll("[data-deafd-placeholder]").length, 1);
});

test("click and Enter reveal; keyboard accessible", () => {
  const p = load(FEED, { settings: { mode: "placeholder" } });
  ph(p).dispatchEvent(new p.w.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  assert.ok(!p.hidden("#hit"));
  assert.equal(ph(p), null);
});

test("placeholderInfo only affects the bar, hide mode shows no bar", () => {
  const p = load(FEED, { settings: { mode: "hide", placeholderInfo: "headline" } });
  assert.equal(ph(p), null);
});

test("headline is the one that matched, not a generic first heading in the container", () => {
  const p = load(`<div id="wrap"><ul><li id="r">
    <h2>Webergebnisse</h2>
    <div><a href="https://news.example/x"><h3>AfD erreicht Rekordwert in Sachsen-Anhalt</h3></a><div>Snippet text</div></div>
  </li></ul></div>`, { settings: { mode: "placeholder" } });
  assert.equal(ph(p).querySelector(".deafd-peek").textContent, "AfD erreicht Rekordwert in Sachsen-Anhalt");
});

test("hit inside a snippet (no heading) shows the matching snippet text", () => {
  const p = load(`<ul><li id="r"><h2>Webergebnisse</h2><div class="s">Die AfD liegt in Umfragen vorn</div></li></ul>`, {
    settings: { mode: "placeholder" },
  });
  assert.match(ph(p).querySelector(".deafd-peek").textContent, /Die AfD liegt in Umfragen vorn/);
});

test("adjacent hidden items share one bar; a visible item starts a new group", () => {
  const p = load(`<div id="grid">
    <article id="a"><h3>AfD eins</h3></article>
    <article id="b"><h3>AfD zwei</h3></article>
    <article id="c"><h3>AfD drei</h3></article>
    <article id="ok"><h3>Wetter</h3></article>
    <article id="d"><h3>AfD vier</h3></article>
  </div>`, { settings: { mode: "placeholder" } });
  const bars = p.doc.querySelectorAll("[data-deafd-placeholder]");
  assert.equal(bars.length, 2);
  assert.equal(bars[0].querySelector(".deafd-label").textContent, "3 items · hover to preview");
  assert.match(bars[0].querySelector(".deafd-peek").textContent, /AfD eins · AfD zwei · AfD drei/);
  assert.equal(bars[1].querySelector(".deafd-label").textContent, "Hover to preview");
});

test("clicking a merged bar reveals every item of the group", () => {
  const p = load(`<div><article id="a"><h3>AfD eins</h3></article><article id="b"><h3>AfD zwei</h3></article></div>`, { settings: { mode: "placeholder" } });
  p.$("[data-deafd-placeholder]").click();
  assert.ok(!p.hidden("#a") && !p.hidden("#b"));
  assert.equal(p.$("[data-deafd-placeholder]"), null);
});

test("merging also works for items added later", async () => {
  const p = load(`<div id="g"><article id="a"><h3>AfD eins</h3></article></div>`, { settings: { mode: "placeholder" } });
  const b = p.doc.createElement("article");
  b.innerHTML = "<h3>AfD zwei</h3>";
  p.$("#g").append(b);
  await p.settle();
  assert.equal(p.doc.querySelectorAll("[data-deafd-placeholder]").length, 1);
});

test("carousel/grid cells without known card markup are hidden as a whole", () => {
  const slide = (n, hit) => `<div class="slide"><span class="kicker">Politik</span><h3>${hit ? "Siegmund eröffnet Sitzung" : "Wetter heute"}</h3><p>Zusammenfassung des Artikels Nummer ${n} mit etwas Text.</p><a href="/a${n}">Weiterlesen</a></div>`;
  const p = load(`<div id="row">${slide(1, true)}${slide(2, false)}${slide(3, true)}</div>`, { settings: { mode: "placeholder" } });
  const slides = p.doc.querySelectorAll(".slide");
  assert.ok(slides[0].hasAttribute("data-deafd"), "first slide hidden as a whole");
  assert.ok(!slides[1].hasAttribute("data-deafd"));
  assert.ok(slides[2].hasAttribute("data-deafd"));
  assert.equal(p.doc.querySelectorAll("[data-deafd-placeholder]").length, 2, "one bar per slide, not one per fragment");
});

test("single wrappers around a hidden item are hidden too (no empty shells)", () => {
  const p = load(`<ul><li id="shell"><div class="pad"><div class="inner"><article id="a"><h3>AfD gewinnt</h3></article></div></div></li><li id="other"><h3>Wetter</h3></li></ul>`, { settings: { mode: "hide" } });
  assert.ok(p.$(".pad").hasAttribute("data-deafd"), "plain div wrappers are folded in");
  assert.ok(!p.hidden("#shell"), "but never the list item itself");
  assert.ok(!p.hidden("#other"));
});

test("feed-like containers are never hidden as a whole (infinite scroll safe)", async () => {
  const p = load(`<div id="feed"><div class="item"><h3>AfD eins</h3></div></div>`, { settings: { mode: "hide" } });
  assert.ok(!p.hidden("#feed"));
  const n = p.doc.createElement("div");
  n.className = "item";
  n.id = "later";
  n.innerHTML = "<h3>Wetter</h3>";
  p.$("#feed").append(n);
  await p.settle();
  assert.ok(!p.hidden("#later"), "later, unrelated items stay visible");
});
