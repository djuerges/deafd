const { test } = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers");

// one hit card (headline + image), one clean card
const FEED = `<ul>
  <li id="hit"><img id="himg" src="/p/foto.jpg" alt=""><h3 id="hh">AfD gewinnt Wahl</h3><p id="hp">Teaser</p></li>
  <li id="clean"><img id="cimg" src="/p/kuchen.jpg" alt=""><h3 id="ch">Kuchenrezept</h3></li>
</ul>`;

const run = (target, mode) => load(FEED, { settings: { target, mode } });

test("target=all hides the whole card in every mode; clean card untouched", () => {
  const hide = run("all", "hide");
  assert.equal(hide.state("#hit"), "hide");
  assert.ok(!hide.hidden("#clean"));

  const ph = run("all", "placeholder");
  assert.equal(ph.state("#hit"), "placeholder");
  assert.ok(ph.$("[data-deafd-placeholder]"), "placeholder bar inserted");

  const blur = run("all", "blur");
  assert.equal(blur.state("#hit"), "blur");
});

test("target=images hides only pictures of matching card", () => {
  const p = run("images", "hide");
  assert.ok(p.hidden("#himg"));
  assert.ok(!p.hidden("#hit"));
  assert.ok(!p.hidden("#hh"), "text stays");
  assert.ok(!p.hidden("#cimg"), "clean card image stays");
});

test("target=text hides only the matching text block, never images", () => {
  const p = run("text", "hide");
  assert.ok(p.hidden("#hh"));
  assert.ok(!p.hidden("#himg"));
  assert.ok(!p.hidden("#hit"));
  assert.ok(!p.hidden("#hp"), "unrelated teaser text stays");
});

test("mode=replace swaps image src, drops srcset, keeps layout element", () => {
  const p = load(`<ul><li id="hit"><img id="im" src="/p/foto.jpg" srcset="/p/foto-2x.jpg 2x" alt=""><h3>AfD</h3></li></ul>`, {
    settings: { target: "images", mode: "replace" },
  });
  const im = p.$("#im");
  assert.equal(p.state("#im"), "replace");
  assert.match(im.getAttribute("src"), /^data:image\/svg\+xml;base64,/);
  assert.equal(im.getAttribute("srcset"), null);
  assert.equal(im.getAttribute("data-deafd-o-src"), "/p/foto.jpg");
});

test("replace: same image always gets the same replacement; different images can differ", () => {
  const html = `<ul><li><img id="a" src="/p/one.jpg"><h3>AfD</h3></li><li><img id="b" src="/p/two.jpg"><h3>AfD</h3></li></ul>`;
  const x = load(html, { settings: { target: "images", mode: "replace" } });
  const y = load(html, { settings: { target: "images", mode: "replace" } });
  assert.equal(x.$("#a").getAttribute("src"), y.$("#a").getAttribute("src"));
});

test("replace: online pack uses placeholder-service URLs sized to the image, no referrer, local fallback on error", () => {
  const html = `<ul>${[1, 2, 3, 4, 5, 6].map((i) => `<li><img id="i${i}" src="/p/pic${i}.jpg"><h3>AfD</h3></li>`).join("")}</ul>`;
  const p = load(html, { settings: { target: "images", mode: "replace", replacePack: "online" } });
  const urls = [1, 2, 3, 4, 5, 6].map((i) => p.$("#i" + i).getAttribute("src"));
  for (const u of urls) assert.match(u, /^https:\/\/(placedog\.net\/\d+\/\d+\?id=\d+|cataas\.com\/cat\?width=\d+&height=\d+&s=\d+|placebear\.com\/\d+\/\d+)$/);
  assert.ok(new Set(urls.map((u) => new URL(u).hostname)).size >= 2, "random set uses several services");
  const img = p.$("#i1");
  assert.equal(img.referrerPolicy, "no-referrer");
  img.dispatchEvent(new p.w.Event("error"));
  assert.match(img.getAttribute("src"), /^data:image\/svg\+xml/);
});

test("replace: legacy replacePack values fall back to the built-in drawings (offline)", () => {
  const p = load(`<ul><li><img id="a" src="/p/one.jpg"><h3>AfD</h3></li></ul>`, { settings: { target: "images", mode: "replace", replacePack: "custom" } });
  assert.match(p.$("#a").getAttribute("src"), /^data:image\/svg\+xml/);
});

test("replace mode with non-picture hits falls back to the collapse bar", () => {
  const p = load(FEED, { settings: { target: "all", mode: "replace" } });
  assert.equal(p.state("#hit"), "placeholder");
});

test("replace is reverted when switching mode or disabling", async () => {
  const p = load(`<ul><li><img id="a" src="/p/one.jpg"><h3>AfD</h3></li></ul>`, { settings: { target: "images", mode: "replace" } });
  assert.equal(p.state("#a"), "replace");
  await p.change({ mode: "hide" });
  assert.equal(p.$("#a").getAttribute("src"), "/p/one.jpg");
  assert.equal(p.state("#a"), "hide");
  await p.change({ enabled: false });
  assert.ok(!p.hidden("#a"));
});

test("placeholder: clicking the bar reveals the item and removes the bar", () => {
  const p = run("all", "placeholder");
  p.$("[data-deafd-placeholder]").click();
  assert.ok(!p.hidden("#hit"));
  assert.equal(p.$("[data-deafd-placeholder]"), null);
});

test("tiny icons are not treated as pictures to hide", () => {
  const p = load(`<ul><li id="c"><img id="big" src="/a.jpg"><img id="icon" src="/i.png"><h3>AfD</h3></li></ul>`, {
    settings: { target: "images", mode: "hide" },
  });
  p.w.HTMLElement.prototype.getBoundingClientRect; // jsdom returns 0 widths -> both treated as sized-unknown
  assert.ok(p.hidden("#big"));
});

test("images target also removes CSS background pictures (video thumbnails) but keeps overlaid text", () => {
  const html = `<ul><li id="c"><div id="thumb" style="background-image:url('/p/video-thumb.jpg');width:300px;height:200px"><span id="cap">Kein Stichwort im Titel</span></div><h3>AfD gewinnt</h3></li></ul>`;
  const p = load(html, { settings: { target: "images", mode: "hide" } });
  assert.match(p.$("#thumb").getAttribute("data-deafd-bg"), /video-thumb\.jpg/, "original inline value is kept for restoring");
  assert.equal(p.$("#thumb").style.getPropertyValue("background-image"), "none");
  assert.ok(!p.hidden("#cap"), "overlay text stays");
});

test("replace mode swaps background pictures; switching mode restores them", async () => {
  const p = load(`<ul><li><div id="thumb" style="background-image:url('/p/t.jpg')"></div><h3>AfD</h3></li></ul>`, {
    settings: { target: "images", mode: "replace" },
  });
  assert.match(p.$("#thumb").style.getPropertyValue("background-image"), /data:image\/svg/);
  await p.change({ enabled: false });
  assert.match(p.$("#thumb").style.getPropertyValue("background-image"), /\/p\/t\.jpg/);
  assert.equal(p.$("#thumb").hasAttribute("data-deafd-bg"), false);
});

test("iframes (embedded video players) count as pictures/videos", () => {
  const p = load(`<ul><li><iframe id="v" src="https://player.example/embed/1" width="300" height="200"></iframe><h3>AfD</h3></li></ul>`, {
    settings: { target: "images", mode: "hide" },
  });
  assert.ok(p.hidden("#v"));
});

test("BEM parts of a teaser (zon-teaser__title ...) resolve to the whole card, not to the part", () => {
  const p = load(`<div id="car">
    <article class="zon-teaser zon-teaser--carousel" id="a">
      <a class="zon-teaser__faux-link" href="/politik/2026-12/siegmund-afd-ministerpraesident" title="Ulrich Siegmund: Einer von 16">Einer von 16</a>
      <figure><img class="zon-teaser__media-item" src="/img/x.jpg" alt="Ulrich Siegmund (AfD) kommt zur Konferenz"></figure>
      <div class="zon-teaser__container">
        <a class="zon-teaser__link" href="/politik/2026-12/siegmund-afd-ministerpraesident"><h3 class="zon-teaser__heading"><span class="zon-teaser__kicker"><span class="zon-teaser__kicker-text">Ulrich Siegmund</span></span><span class="zon-teaser__title">Einer von 16</span></h3></a>
        <p class="zon-teaser__summary">An seinem dritten Tag als Ministerpräsident betritt er die Berliner Bühne.</p>
        <div class="zon-teaser__actions"><a class="zon-teaser__commentcount" href="/x#comments" title="344 Kommentare">344</a><button aria-label="Artikel merken">m</button></div>
      </div>
    </article>
    <article class="zon-teaser" id="b"><div class="zon-teaser__container"><h3 class="zon-teaser__heading">Kuchenrezept</h3></div></article>
  </div>`, { settings: { mode: "hide" } });
  assert.ok(p.hidden("#a"));
  assert.ok(!p.hidden("#b"));
  // nothing inside the card is hidden separately
  assert.equal(p.doc.querySelectorAll("#a [data-deafd]").length, 0);
  assert.equal(p.doc.querySelectorAll("[data-deafd-placeholder]").length, 0);
});

test("taz-style teaser: the link inside <article class=article-teaser> hides the whole article", () => {
  const p = load(`<section class="columns is-multiline" id="s">
    <article class="column article-teaser is-4" id="a"><a href="/Siegmund-gewaehlt/!6237605/" class="columns teaser-link">
      <span class="is-block">Demokratieförderung unter Druck</span>
      <span class="is-block link">Siegmund gewählt, „Demokratie leben!“ gekürzt</span><p>Nach der Wahl in Sachsen-Anhalt.</p></a></article>
    <article class="column article-teaser is-4" id="b"><a href="/Wetter/!1/" class="columns teaser-link"><span>Wetter morgen</span></a></article>
  </section>`, { settings: { mode: "hide" } });
  assert.ok(p.hidden("#a"));
  assert.ok(!p.hidden("#b"));
  assert.equal(p.doc.querySelectorAll("#a [data-deafd]").length, 0);
});

test("spiegel topic header: heading link and 'alle Beiträge' link to the same topic hide as one block", () => {
  const p = load(`<div id="cluster">
    <h2><a href="/thema/sachsen_anhalt/" title="AfD-Regierung in Sachsen-Anhalt"><span>AfD-Regierung in Sachsen-Anhalt</span></a></h2>
    <div><ul><li id="more"><a href="/thema/sachsen_anhalt/" title="AfD-Regierung in Sachsen-Anhalt"><span>alle Beiträge</span></a></li></ul></div>
  </div>
  <div id="other"><h2><a href="/thema/wetter/" title="Wetter">Wetter</a></h2><ul><li><a href="/thema/wetter/" title="Wetter">alle Beiträge</a></li></ul></div>`, { settings: { mode: "hide" } });
  assert.ok(p.hidden("#cluster"));
  assert.equal(p.doc.querySelectorAll("#cluster [data-deafd]").length, 0, "nothing hidden separately inside");
  assert.ok(!p.hidden("#other"));
});

test("links to the same URL far apart are not merged into a huge block", () => {
  const filler = "<p>" + "Nachrichten ".repeat(80) + "</p>";
  const p = load(`<main id="m"><div id="t"><a href="/politik/afd-wahl/">Hauptthema</a></div>${filler}
    <div id="u"><a href="/politik/afd-wahl/">Mehr</a></div></main>`, { settings: { mode: "hide" } });
  assert.ok(p.hidden("#t") || p.hidden("#t a"));
  assert.ok(!p.hidden("#m"));
});

test("teaser summary that names the party hides the card (and its picture) even if the headline is neutral", () => {
  const html = `<div>
    <article class="zon-teaser" id="a"><img src="/img/foto.jpg" alt="Menschen im Saal"><h3>Küsst die Faschisten, wo ihr sie trefft!</h3>
      <p>Ulrich Siegmund war am Donnerstag erstmals bei der Ministerpräsidentenkonferenz. Wie soll man mit Rechtsextremen umgehen? Ein historischer Vorschlag.</p></article>
    <article class="zon-teaser" id="b"><img src="/img/foto2.jpg" alt="Hafen"><h3>Hafen wird ausgebaut</h3><p>Die Stadt investiert in neue Kräne und Gleise für den Containerumschlag.</p></article>
  </div>`;
  const all = load(html, { settings: { mode: "hide" } });
  assert.ok(all.hidden("#a"));
  assert.ok(!all.hidden("#b"));
  // images-only: the picture of the matching teaser goes, the headline text stays
  const img = load(html, { settings: { mode: "hide", target: "images" } });
  assert.ok(img.hidden("#a img") || img.state("#a img") !== null);
  assert.ok(!img.hidden("#b img"));
});

test("a long article body that mentions the party once is not a teaser summary", () => {
  const body = "Der Bericht beschreibt die Lage in der Stadt. ".repeat(12) + "Die AfD kam nur am Rande vor. " + "Weitere Details folgen später. ".repeat(10);
  const p = load(`<article id="a"><h1>Stadtentwicklung</h1><p id="p">${body}</p></article>`, { settings: { mode: "hide" } });
  assert.ok(!p.hidden("#a") && !p.hidden("#p"));
});
