// End-to-end: real Chrome for Testing + the unpacked extension + fixtures served over http.
const { test, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { createServer } = require("../../scripts/dev-server");

const EXT = path.join(__dirname, "..", "..", "extension");

const { findChrome } = require("../../scripts/chrome-path");

// the extension id is read from the background service worker once the browser is up
let extId;

const chromeBin = findChrome();
const skip = chromeBin ? false : "no Chrome for Testing found (set CHROME_BIN)";
let ctx, server, base, profile;

before(async () => {
  if (skip) return;
  server = createServer();
  await new Promise((r) => server.listen(0, r));
  base = `http://localhost:${server.address().port}`;
  profile = fs.mkdtempSync(path.join(os.tmpdir(), "deafd-e2e-"));
  ctx = await chromium.launchPersistentContext(profile, {
    headless: false,
    executablePath: chromeBin,
    ignoreDefaultArgs: ["--disable-extensions"],
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, "--headless=new", "--disable-features=DisableLoadExtensionCommandLineSwitch", "--use-mock-keychain", "--password-store=basic"],
    viewport: { width: 1200, height: 900 },
  });
  const sw = ctx.serviceWorkers()[0] || (await ctx.waitForEvent("serviceworker", { timeout: 15000 }));
  extId = new URL(sw.url()).host;
});

after(async () => {
  if (ctx) await ctx.close();
  if (server) server.close();
  if (profile) fs.rmSync(profile, { recursive: true, force: true });
});

async function popup() {
  const p = await ctx.newPage();
  await p.goto(`chrome-extension://${extId}/popup.html`);
  // settings load asynchronously: handlers only exist once the lists are rendered
  await p.waitForFunction(() => document.getElementById("keywords").value.length > 0);
  return p;
}
async function setSettings(obj) {
  const p = await popup();
  await p.evaluate((o) => chrome.storage.local.set(o), obj);
  await p.close();
}
async function reset() {
  const p = await popup();
  await p.evaluate(() => Promise.all([chrome.storage.local.clear(), chrome.storage.local.clear()]));
  await p.close();
}
async function open(url) {
  const p = await ctx.newPage();
  await p.goto(base + url);
  await p.waitForTimeout(700);
  return p;
}
// which fixture articles (by order) are hidden
const hiddenCards = (p) =>
  p.evaluate(() => [...document.querySelectorAll("article")].map((a) => a.hasAttribute("data-deafd")));

beforeEach(async () => { if (!skip) await reset(); });

test("extension loads and default settings hide the right cards", { skip }, async () => {
  const p = await open("/");
  // headline, URL slug, image file name, Satire-AfD, blocked-domain link hidden; cake visible
  assert.deepEqual(await hiddenCards(p), [true, true, true, false, true, true]);
  assert.ok(await p.locator("[data-deafd-placeholder]").first().isVisible());
  await p.close();
});

test("collapse bar: stays compact, headline appears in a popover on hover, click reveals", { skip }, async () => {
  const p = await open("/");
  const bar = p.locator("[data-deafd-placeholder]").first();
  const before = await bar.boundingBox();
  const pop = p.locator("[data-deafd-pop]");
  assert.equal(await pop.count(), 0);
  await bar.hover();
  await p.waitForTimeout(200);
  assert.equal(await pop.isVisible(), true);
  assert.match(await pop.textContent(), /AfD gewinnt Wahl/);
  const after = await bar.boundingBox();
  assert.deepEqual([after.width, after.height], [before.width, before.height], "no layout shift on hover");
  const box = await pop.boundingBox();
  assert.ok(box.x >= 0 && box.x + box.width <= 1200, "popover stays inside the viewport");
  await p.mouse.move(5, 5);
  await p.waitForTimeout(100);
  assert.equal(await pop.isVisible(), false);
  await bar.click();
  assert.equal(await p.locator("article").first().evaluate((e) => e.hasAttribute("data-deafd")), false);
  await p.close();
});

test("popup: exceptions list keeps the Satire card visible", { skip }, async () => {
  const pop = await popup();
  await pop.locator("summary", { hasText: "Exceptions" }).click();
  await pop.fill("#exclusions", "Satire");
  await pop.click("#save");
  await pop.close();
  const p = await open("/");
  assert.deepEqual(await hiddenCards(p), [true, true, true, false, false, true]);
  await p.close();
});

test("popup: names list can hide an unrelated card", { skip }, async () => {
  const pop = await popup();
  await pop.locator("summary", { hasText: "Politician names" }).click();
  await pop.fill("#names", "Kuchenrezept");
  await pop.click("#save");
  await pop.close();
  const p = await open("/");
  assert.equal((await hiddenCards(p))[3], true);
  await p.close();
});

test("popup: target 'images only' + 'replace' swaps pictures, keeps text", { skip }, async () => {
  const pop = await popup();
  await pop.selectOption("#target", "images");
  await pop.selectOption("#mode", "replace");
  await pop.close();
  const p = await open("/");
  const srcs = await p.locator("article img").evaluateAll((l) => l.map((i) => i.getAttribute("src").slice(0, 10)));
  assert.deepEqual(srcs, ["data:image", "data:image", "data:image", "/img/kuche", "data:image", "/img/foto2".slice(0, 10)].slice(0, srcs.length).map((s, i) => (i === 3 ? "/img/kuche" : s)));
  assert.equal(await p.locator("h3").first().isVisible(), true);
  await p.close();
});

test("popup: 'text only' hides headlines but leaves pictures", { skip }, async () => {
  await setSettings({ target: "text", mode: "hide" });
  const p = await open("/");
  assert.equal(await p.locator("article img").first().isVisible(), true);
  assert.equal(await p.locator("article h3").first().isVisible(), false);
  await p.close();
});

test("online pack: random animal photos are linked (stubbed network), fall back to drawings when blocked", { skip }, async () => {
  await setSettings({ target: "images", mode: "replace", replacePack: "online" });
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==", "base64");
  const hosts = /placedog\.net|cataas\.com|placebear\.com/;
  await ctx.route(hosts, (r) => r.fulfill({ status: 200, contentType: "image/png", body: png }));
  let p = await open("/");
  const srcs = await p.locator("article img").evaluateAll((l) => l.map((i) => i.getAttribute("src")));
  assert.ok(srcs.filter((s) => /^https:\/\/(placedog\.net|cataas\.com|placebear\.com)/.test(s)).length >= 3);
  await p.close();
  await ctx.unroute(hosts);
  await ctx.route(hosts, (r) => r.abort());
  p = await open("/");
  await p.waitForTimeout(800);
  const after = await p.locator("article img").first().getAttribute("src");
  assert.match(after, /^data:image\/svg\+xml/);
  await p.close();
  await ctx.unroute(hosts);
});

test("article overlay: headline match, URL-only match, clean article", { skip }, async () => {
  await setSettings({ articleOverlay: true });
  const a = await open("/article-afd");
  assert.ok(await a.locator("[data-deafd-overlay]").isVisible());
  await a.close();
  const b = await open("/politik/2026-12/afd-verbot-debatte");
  assert.ok(await b.locator("[data-deafd-overlay]").isVisible());
  await b.close();
  const c = await open("/article-ok");
  assert.equal(await c.locator("[data-deafd-overlay]").count(), 0);
  await c.close();
});

test("article overlay: 'Show anyway' reveals the page", { skip }, async () => {
  await setSettings({ articleOverlay: true });
  const p = await open("/article-afd");
  await p.locator("[data-deafd-overlay] button", { hasText: "Show anyway" }).click();
  assert.equal(await p.locator("[data-deafd-overlay]").count(), 0);
  assert.equal(await p.locator("[data-deafd-placeholder]").first().isVisible(), true, "page is not blank, item is collapsed");
  await p.close();
});

test("blocked domain: visiting a blocked site shows the block page", { skip }, async () => {
  await setSettings({ blockDomains: ["localhost"] });
  const p = await open("/");
  assert.match(await p.locator("[data-deafd-overlay]").textContent(), /block list/);
  await p.close();
});

test("popup: per-site disable and master switch", { skip }, async () => {
  await setSettings({ disabledSites: ["localhost"] });
  let p = await open("/");
  assert.deepEqual(await hiddenCards(p), [false, false, false, false, false, false]);
  await p.close();
  await setSettings({ disabledSites: [], enabled: false });
  p = await open("/");
  assert.deepEqual(await hiddenCards(p), [false, false, false, false, false, false]);
  await p.close();
});

test("settings change applies live to an open page", { skip }, async () => {
  const p = await open("/");
  assert.equal((await hiddenCards(p))[0], true);
  await setSettings({ enabled: false });
  await p.waitForTimeout(500);
  assert.equal((await hiddenCards(p))[0], false);
  await p.close();
});

test("popup renders and shows controls for all settings", { skip }, async () => {
  const pop = await popup();
  for (const id of ["enabled", "target", "mode", "placeholderInfo", "scope", "articleOverlay", "matchAttributes", "keywords", "names", "blockDomains", "blockPaths", "exclusions", "save", "reset"]) {
    assert.equal(await pop.locator("#" + id).count(), 1, id);
  }
  assert.equal(await pop.inputValue("#target"), "all");
  await pop.close();
});

test("no flash: content added later is hidden before the next frame", { skip }, async () => {
  const p = await open("/");
  const hiddenAtFrame = await p.evaluate(
    () =>
      new Promise((resolve) => {
        const a = document.createElement("article");
        a.innerHTML = "<h3>Weidel kündigt an</h3>";
        document.body.append(a);
        requestAnimationFrame(() => resolve(a.hasAttribute("data-deafd")));
      })
  );
  assert.equal(hiddenAtFrame, true);
  await p.close();
});

test("no flash on load: matching cards are never visible in the first frame", { skip }, async () => {
  const p = await ctx.newPage();
  await p.addInitScript(() => {
    document.addEventListener("DOMContentLoaded", () => {
      requestAnimationFrame(() => {
        window.__firstFrame = [...document.querySelectorAll("article")].map((a) => {
          const cs = getComputedStyle(a);
          return cs.display !== "none" && cs.visibility !== "hidden";
        });
      });
    });
  });
  await p.goto(base + "/");
  await p.waitForFunction(() => window.__firstFrame);
  const visible = await p.evaluate(() => window.__firstFrame);
  // cards 0,1,2,4,5 match; none of them may be visible in the first frame
  for (const i of [0, 1, 2, 4, 5]) assert.equal(visible[i], false, "card " + i);
  await p.close();
});

test("popup: presets switch several settings at once and follow manual changes", { skip }, async () => {
  const pop = await popup();
  await pop.selectOption("#preset", "animals");
  assert.equal(await pop.inputValue("#target"), "images");
  assert.equal(await pop.inputValue("#mode"), "replace");
  assert.equal(await pop.inputValue("#replacePack"), "animals");
  await pop.waitForTimeout(200);
  const p = await open("/");
  assert.match(await p.locator("article img").first().getAttribute("src"), /^data:image/);
  await p.close();
  await pop.selectOption("#mode", "blur");
  assert.equal(await pop.inputValue("#preset"), "custom");
  await pop.selectOption("#preset", "collapse");
  assert.equal(await pop.inputValue("#mode"), "placeholder");
  await pop.close();
});

test("settings are reachable from chrome://extensions via the options page", { skip }, async () => {
  const pop = await popup();
  const opts = await pop.evaluate(() => chrome.runtime.getManifest().options_ui);
  assert.deepEqual(opts, { page: "popup.html", open_in_tab: true });
  await pop.close();
});

test("collapse bar is immune to aggressive site CSS (e.g. GitHub's .label / div rules)", { skip }, async () => {
  const p = await ctx.newPage();
  await p.addInitScript(() => {
    document.addEventListener("DOMContentLoaded", () => {
      const s = document.createElement("style");
      s.textContent = "body div { padding: 40px; border-radius: 80px; background: red; } .label, span { border: 3px solid lime; border-radius: 30px; padding: 20px; } .peek, .act { color: red; }";
      document.head.append(s);
    });
  });
  await p.goto(base + "/");
  await p.waitForTimeout(800);
  const st = await p.evaluate(() => {
    const ph = document.querySelector("[data-deafd-placeholder]");
    const cs = getComputedStyle(ph);
    const lab = getComputedStyle(ph.querySelector(".deafd-label"));
    return { pad: cs.paddingTop, radius: cs.borderTopLeftRadius, bg: cs.backgroundColor, labBorder: lab.borderTopWidth, labPad: lab.paddingTop };
  });
  assert.equal(st.pad, "4px");
  assert.equal(st.labBorder, "0px");
  assert.equal(st.labPad, "0px");
  assert.notEqual(st.bg, "rgb(255, 0, 0)");
  await p.close();
});

test("grid / flex cells: the bar takes over the whole cell so neighbours stay put", { skip }, async () => {
  const p = await open("/grid");
  const m = await p.evaluate(() => {
    const box = (e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.width)]; };
    const gridBar = document.querySelector("#grid > [data-deafd-placeholder]");
    const rowBar = document.querySelector("#row > [data-deafd-placeholder]");
    return {
      gridBar: gridBar && box(gridBar), g2: box(document.getElementById("g2")), g3: box(document.getElementById("g3")),
      rowBar: rowBar && box(rowBar), r2: box(document.getElementById("r2")),
      barCount: document.querySelectorAll("[data-deafd-placeholder]").length,
    };
  });
  assert.equal(m.barCount, 3, "adjacent cells keep their own bar (no merging)");
  // the bar spans the width of one column (≈ the width of its neighbours), not a small pill
  assert.ok(m.gridBar[1] > m.g2[1] * 0.9, JSON.stringify(m));
  assert.ok(m.g2[0] > m.gridBar[0] + m.gridBar[1], "neighbour stays in its own column");
  assert.ok(m.rowBar[1] > m.r2[1] * 0.9, JSON.stringify(m));
  await p.close();
});

test("settings with the long default lists persist (storage.local, no 8KB sync quota)", { skip }, async () => {
  const pop = await popup();
  await pop.locator("summary", { hasText: "Politician names" }).click();
  const names = await pop.inputValue("#names");
  assert.ok(names.length > 8192, "default names list exceeds the old storage.sync item quota");
  await pop.fill("#names", names + "\nKuchenrezept");
  await pop.click("#save");
  await pop.close();
  const pop2 = await popup();
  await pop2.locator("summary", { hasText: "Politician names" }).click();
  assert.match(await pop2.inputValue("#names"), /Kuchenrezept/);
  assert.ok((await pop2.inputValue("#names")).length > 8192);
  await pop2.close();
  const p = await open("/");
  assert.equal((await hiddenCards(p))[3], true);
  await p.close();
});

test("one-line bars never get taller than a line, even inside stretching parents", { skip }, async () => {
  const p = await open("/grid");
  await p.evaluate(() => {
    const s = document.createElement("div");
    s.id = "stretch";
    s.style.cssText = "display:flex;align-items:stretch;height:300px;width:600px";
    s.innerHTML = '<article id="x1" style="flex:0 0 100px"><h3>Weidel spricht</h3></article><article style="flex:1"><h3>Wetter</h3></article>';
    document.body.append(s);
  });
  await p.waitForTimeout(300);
  const h = await p.evaluate(() => document.querySelector("#stretch > [data-deafd-placeholder]").getBoundingClientRect().height);
  assert.ok(h > 0 && h < 60, "bar height " + h);
  await p.close();
});

test("popup: dependent options adjust each other and grey out rows that have no effect", { skip }, async () => {
  const pop = await popup();
  // default: block everything + collapse bar -> overlay switch and bar style are active
  assert.equal(await pop.isDisabled("#placeholderInfo"), false);
  assert.equal(await pop.isDisabled("#articleOverlay"), false);
  // "Replace pictures" while blocking everything switches the target to images
  await pop.selectOption("#mode", "replace");
  assert.equal(await pop.inputValue("#target"), "images");
  assert.equal(await pop.isDisabled("#placeholderInfo"), true, "bar style is irrelevant for replace");
  assert.equal(await pop.isDisabled("#articleOverlay"), true, "full-page block only exists for target 'everything'");
  assert.equal(await pop.isVisible("#packBox"), true);
  // switching the target away from images drops replace again
  await pop.selectOption("#target", "text");
  assert.equal(await pop.inputValue("#mode"), "placeholder");
  assert.equal(await pop.isDisabled("#placeholderInfo"), false);
  assert.equal(await pop.isVisible("#packBox"), false);
  await pop.selectOption("#target", "all");
  assert.equal(await pop.isDisabled("#articleOverlay"), false);
  await pop.close();
});

test("hidden items stay hidden even when the site forces display with !important (taz / Bulma .is-block)", { skip }, async () => {
  await setSettings({ mode: "hide", target: "images" });
  const p = await open("/grid");
  await p.evaluate(() => {
    const st = document.createElement("style");
    st.textContent = ".is-block { display: block !important } .is-flex { display: flex !important }";
    document.head.append(st);
    const a = document.createElement("article");
    a.id = "bulma";
    a.innerHTML = '<picture class="is-block" id="pic"><img src="/img/foto1.svg" alt="Weidel im Interview"></picture><h3>Neutral</h3>';
    document.body.append(a);
  });
  await p.waitForTimeout(400);
  const d = await p.evaluate(() => getComputedStyle(document.getElementById("pic")).display);
  assert.equal(d, "none", "picture display: " + d);
  await p.close();
});

test("popup: blur preset blurs matching cards and keeps them in place", { skip }, async () => {
  const pop = await popup();
  await pop.selectOption("#preset", "blur");
  assert.equal(await pop.inputValue("#mode"), "blur");
  assert.equal(await pop.inputValue("#target"), "all");
  await pop.close();
  const p = await open("/");
  const states = await p.evaluate(() => [...document.querySelectorAll("article")].map((a) => a.getAttribute("data-deafd")));
  assert.equal(states[0], "blur");
  assert.equal(states[3], null); // cake stays untouched
  assert.equal(await p.locator("[data-deafd-placeholder]").count(), 0);
  const filter = await p.evaluate(() => getComputedStyle(document.querySelector("article[data-deafd=blur]")).filter);
  assert.match(filter, /blur/);
  // a centred, unblurred label sits over each blurred card and disappears on click
  const tag = await p.evaluate(() => {
    const a = document.querySelector("article[data-deafd=blur]");
    const t = a.nextElementSibling;
    const ra = a.getBoundingClientRect(), rt = t.getBoundingClientRect();
    return { isTag: t.hasAttribute("data-deafd-tag"), text: t.textContent, dx: Math.abs(ra.left + ra.width / 2 - (rt.left + rt.width / 2)), dy: Math.abs(ra.top + ra.height / 2 - (rt.top + rt.height / 2)), filter: getComputedStyle(t).filter };
  });
  assert.equal(tag.isTag, true);
  assert.match(tag.text, /unblur|Entpixeln/);
  assert.ok(tag.dx < 3 && tag.dy < 3, JSON.stringify(tag));
  assert.equal(tag.filter, "none");
  await p.locator("article[data-deafd=blur]").first().click({ position: { x: 5, y: 5 } });
  assert.equal(await p.locator("[data-deafd-tag]").count(), (await p.locator("article[data-deafd=blur]").count()));
  await p.close();
});

// ---- real-markup fixtures (structure copied from zeit.de, taz.de, spiegel.de) -------------------
const siteInfo = (p) =>
  p.evaluate(() => {
    const tall = [...document.querySelectorAll("[data-deafd-placeholder]")].filter((b) => b.getBoundingClientRect().height > 60).length;
    return {
      bars: document.querySelectorAll("[data-deafd-placeholder]").length,
      tallBars: tall,
      hiddenCards: [...document.querySelectorAll("article")].map((a) => !!a.closest("[data-deafd]")),
      strayInside: document.querySelectorAll("article [data-deafd]").length,
    };
  });

test("zeit.de layout: every teaser part resolves to one card, one bar per card", { skip }, async () => {
  const p = await open("/site/zeit");
  const m = await siteInfo(p);
  // 3 AfD carousel slides + 1 wide video teaser hidden; neutral carousel slide + neutral wide stay
  assert.deepEqual(m.hiddenCards, [true, true, true, false, true, false]);
  assert.equal(m.strayInside, 0, "no parts of a hidden card are hidden separately");
  assert.equal(m.bars, 4);
  assert.equal(m.tallBars, 0, "no blob-shaped bars");
  await p.close();
});

test("zeit.de layout, images only: pictures of matching teasers go, text stays", { skip }, async () => {
  await setSettings({ target: "images", mode: "hide" });
  const p = await open("/site/zeit");
  const r = await p.evaluate(() => ({
    pics: [...document.querySelectorAll("#car article")].map((a) => getComputedStyle(a.querySelector("picture")).display === "none"),
    heads: [...document.querySelectorAll("#car article h3")].map((h) => h.getBoundingClientRect().height > 0),
    wide: getComputedStyle(document.querySelector("#wide picture")).display === "none",
    wideOk: getComputedStyle(document.querySelector("#wide-ok picture")).display === "none",
  }));
  assert.deepEqual(r.pics, [true, true, true, false]);
  assert.ok(r.heads.every(Boolean), "headlines stay visible");
  assert.equal(r.wide, true);
  assert.equal(r.wideOk, false);
  await p.close();
});

test("taz.de layout: article teasers are the cards; cells keep their place; neutral card untouched", { skip }, async () => {
  const p = await open("/site/taz");
  const m = await siteInfo(p);
  assert.deepEqual(m.hiddenCards, [true, true, true, true, false]);
  assert.equal(m.strayInside, 0);
  assert.equal(m.bars, 4, "adjacent cells are not merged");
  assert.equal(m.tallBars, 0);
  const sep = await p.evaluate(() => [...document.querySelectorAll("#s > [data-deafd-placeholder]")].map((b) => Math.round(b.getBoundingClientRect().left)));
  assert.ok(new Set(sep).size >= 2, "bars sit in different columns, like the cards did");
  await p.close();
});

test("spiegel.de layout: topic heading and its 'alle Beiträge' link collapse as one block", { skip }, async () => {
  const p = await open("/site/spiegel");
  const r = await p.evaluate(() => ({
    clusterHidden: !!document.getElementById("cluster").closest("[data-deafd]"),
    inside: document.querySelectorAll("#cluster [data-deafd]").length,
    okHidden: !!document.getElementById("ok-cluster").closest("[data-deafd]") || document.querySelectorAll("#ok-cluster [data-deafd]").length > 0,
    bars: document.querySelectorAll("[data-deafd-placeholder]").length,
  }));
  assert.equal(r.clusterHidden, true);
  assert.equal(r.inside, 0);
  assert.equal(r.okHidden, false);
  assert.equal(r.bars, 1);
  await p.close();
});

test("saving a list stores only the user's changes", { skip }, async () => {
  const pop = await popup();
  await pop.locator("summary", { hasText: "Politician names" }).click();
  const names = await pop.inputValue("#names");
  await pop.fill("#names", names.replace(/^Weidel$/m, "") + "\nEigenerName");
  await pop.click("#save");
  const stored = await pop.evaluate(() => chrome.storage.local.get(null));
  assert.deepEqual(stored.namesAdd, ["Eigener" + "Name"]);
  assert.ok(stored.namesDel.includes("Weidel"));
  assert.ok(!("names" in stored), "no full copy of the shipped list");
  await pop.close();
});

test("popup 'reveal everything' shows all hidden items of the tab", { skip }, async () => {
  const p = await open("/");
  await p.waitForTimeout(500);
  assert.ok(await p.evaluate(() => document.querySelectorAll("[data-deafd]").length) > 0);
  const pop = await popup();
  // no "tabs" permission: ask every tab, only content-script tabs answer
  const res = await pop.evaluate(async () => {
    const tabs = await chrome.tabs.query({});
    const out = await Promise.all(tabs.map((t) => chrome.tabs.sendMessage(t.id, { type: "deafd-reveal-all" }).catch(() => null)));
    return out.find(Boolean);
  });
  assert.equal(res.ok, true);
  await p.waitForTimeout(300);
  const left = await p.evaluate(() => ({ hidden: document.querySelectorAll("[data-deafd]").length, bars: document.querySelectorAll("[data-deafd-placeholder]").length }));
  assert.deepEqual(left, { hidden: 0, bars: 0 });
  await pop.close();
  await p.close();
});

test("performance: 3000 cards are processed in a few seconds without freezing the page", { skip }, async () => {
  const p = await ctx.newPage();
  const t0 = Date.now();
  await p.goto(base + "/big");
  await p.waitForFunction(() => document.documentElement.hasAttribute("data-deafd-ready"), null, { timeout: 15000 });
  await p.waitForFunction(() => document.querySelectorAll("[data-deafd]").length >= 300, null, { timeout: 15000 });
  const ms = Date.now() - t0;
  const hidden = await p.evaluate(() => document.querySelectorAll("[data-deafd]").length);
  assert.ok(hidden >= 300 && hidden < 400, `hidden ${hidden}`);
  assert.ok(ms < 8000, `took ${ms}ms`);
  await p.close();
});

test("topic list: adjacent hits in separate wrappers become one bar; menu links and later blocks are untouched", { skip }, async () => {
  const p = await open("/site/topic");
  const r = await p.evaluate(() => ({
    topicBars: document.querySelectorAll("#topic [data-deafd-placeholder]").length,
    label: (document.querySelector("#topic [data-deafd-placeholder] .deafd-label") || {}).textContent,
    navHidden: document.querySelectorAll("#topnav [data-deafd]").length,
    otherBars: document.querySelectorAll("#other [data-deafd-placeholder]").length,
    weather: document.querySelector("#other a[href='/a/6']").closest("article").hasAttribute("data-deafd"),
  }));
  assert.equal(r.topicBars, 1);
  assert.match(r.label, /4 /);
  assert.equal(r.navHidden, 0);
  assert.equal(r.otherBars, 2, "the weather card between the two hits keeps them apart");
  assert.equal(r.weather, false);
  await p.close();
});
