const { test } = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers");

const FEED = `<ul><li id="hit"><h3>AfD gewinnt Wahl in Sachsen-Anhalt</h3><p>Teaser text</p></li><li id="clean"><h3>Kuchen</h3></li></ul>`;
const ph = (p) => p.$("[data-deafd-placeholder]");
// hover over a bar and return the preview lines of the shared popover (without the click hint)
const preview = (p, bar = ph(p)) => {
  bar.dispatchEvent(new p.w.Event("mouseenter"));
  const pop = p.$("[data-deafd-pop]");
  return pop ? [...pop.children].filter((d) => !d.hasAttribute("data-deafd-pop-hint")).map((d) => d.textContent) : [];
};

test("placeholder has label, headline peek and action; default info is 'hover'", () => {
  const p = load(FEED, { settings: { mode: "placeholder" } });
  const bar = ph(p);
  assert.equal(bar.getAttribute("data-deafd-placeholder"), "hover");
  assert.equal(bar.querySelector(".deafd-label").textContent, "Hover to preview");
  assert.equal(bar.querySelector(".deafd-peek"), null, "hover mode keeps the bar compact, no inline headline");
  assert.deepEqual(preview(p), ["AfD gewinnt Wahl in Sachsen-Anhalt"]);
  assert.equal(p.$("[data-deafd-pop]").style.getPropertyValue("display"), "block");
  bar.dispatchEvent(new p.w.Event("mouseleave"));
  assert.equal(p.$("[data-deafd-pop]").style.getPropertyValue("display"), "none");
  assert.equal(bar.getAttribute("role"), "button");
  assert.equal(bar.getAttribute("tabindex"), "0");
});

test("placeholderInfo variants: headline, label, minimal", () => {
  const h = ph(load(FEED, { settings: { mode: "placeholder", placeholderInfo: "headline" } }));
  assert.equal(h.getAttribute("data-deafd-placeholder"), "headline");
  assert.ok(h.querySelector(".deafd-peek"));
  assert.equal(h.querySelector(".deafd-act").textContent, "Show");
  const l = ph(load(FEED, { settings: { mode: "placeholder", placeholderInfo: "label" } }));
  assert.equal(l.getAttribute("data-deafd-placeholder"), "label");
  assert.equal(l.querySelector(".deafd-peek"), null, "label-only never carries the headline text");
  const legacy = ph(load(FEED, { settings: { mode: "placeholder", placeholderInfo: "minimal" } }));
  assert.equal(legacy.getAttribute("data-deafd-placeholder"), "label", "removed 'minimal' value falls back to label only");
});

test("headline falls back to trimmed text when no heading exists", () => {
  const p = load(`<ul><li id="x"><span>AfD ${"sehr lang ".repeat(30)}</span></li></ul>`, { settings: { mode: "placeholder", scope: "everything" } });
  const t = preview(p)[0];
  assert.ok(t.length <= 141 && t.endsWith("…"));
});

test("image placeholder uses alt text as headline", () => {
  const p = load(`<ul><li><img id="i" src="/img/afd-x.jpg" alt="Parteitag in Magdeburg"></li></ul>`, {
    settings: { mode: "placeholder", target: "images" },
  });
  assert.deepEqual(preview(p), ["Parteitag in Magdeburg"]);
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
  assert.deepEqual(preview(p), ["AfD erreicht Rekordwert in Sachsen-Anhalt"]);
});

test("hit inside a snippet (no heading) shows the matching snippet text", () => {
  const p = load(`<ul><li id="r"><h2>Webergebnisse</h2><div class="s">Die AfD liegt in Umfragen vorn</div></li></ul>`, {
    settings: { mode: "placeholder" },
  });
  assert.match(preview(p)[0], /Die AfD liegt in Umfragen vorn/);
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
  assert.deepEqual(preview(p, bars[0]), ["AfD eins", "AfD zwei", "AfD drei"], "merged group lists every headline, one per line");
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

test("preview popover: one shared element, never scanned, hidden after reveal", async () => {
  const p = load(FEED, { settings: { mode: "placeholder" } });
  preview(p);
  await p.settle();
  assert.equal(p.doc.querySelectorAll("[data-deafd-pop]").length, 1);
  assert.equal(p.$("[data-deafd-pop]").hasAttribute("data-deafd"), false);
  ph(p).click();
  assert.equal(p.$("[data-deafd-pop]").style.getPropertyValue("display"), "none");
});

test("only the 'hover' info mode has a popover; label shows no headline anywhere", () => {
  for (const info of ["label"]) {
    const p = load(FEED, { settings: { mode: "placeholder", placeholderInfo: info } });
    assert.deepEqual(preview(p), []);
    assert.equal(ph(p).getAttribute("title"), null);
  }
});

test("the same headline teased twice is merged into one entry (count 1)", () => {
  const p = load(`<div id="w">
    <article><h3>AfD und BSW gegen ÖRR</h3></article>
    <article><h3>AfD und BSW gegen ÖRR</h3></article>
    <article><h3>Neue AfD Umfrage</h3></article>
  </div>`);
  const ph = p.$("[data-deafd-placeholder]");
  assert.deepEqual([...ph._heads], ["AfD und BSW gegen ÖRR", "Neue AfD Umfrage"]);
  assert.match(ph.querySelector(".deafd-label").textContent, /2/);
});
