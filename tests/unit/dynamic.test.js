const { test } = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers");

test("items added later (infinite scroll) are hidden", async () => {
  const p = load("<ul id='feed'></ul>", { settings: { mode: "hide" } });
  const li = p.doc.createElement("li");
  li.id = "late";
  li.innerHTML = "<h3>Weidel kündigt an</h3>";
  p.$("#feed").append(li);
  await p.settle();
  assert.ok(p.hidden("#late"));
});

test("clean items added later stay visible", async () => {
  const p = load("<ul id='feed'></ul>", { settings: { mode: "hide" } });
  const li = p.doc.createElement("li");
  li.id = "late";
  li.innerHTML = "<h3>Kuchenrezept</h3>";
  p.$("#feed").append(li);
  await p.settle();
  assert.ok(!p.hidden("#late"));
});

test("text changed in place is re-scanned", async () => {
  const p = load("<ul><li id='a'><h3 id='h'>Wetter</h3></li></ul>", { settings: { mode: "hide" } });
  p.$("#h").firstChild.nodeValue = "AfD legt zu";
  await p.settle();
  assert.ok(p.hidden("#a"));
});

test("late image with matching file name is hidden (images target)", async () => {
  const p = load("<div id='box'></div>", { settings: { mode: "hide", target: "images" } });
  const img = p.doc.createElement("img");
  img.id = "i";
  img.setAttribute("src", "/img/afd-parteitag.jpg");
  p.$("#box").append(img);
  await p.settle();
  assert.ok(p.hidden("#i"));
});

test("a placeholder is not re-scanned into more placeholders", async () => {
  const p = load("<ul><li id='a'><h3>AfD</h3></li></ul>", { settings: { mode: "placeholder" } });
  await p.settle();
  await p.settle();
  assert.equal(p.doc.querySelectorAll("[data-deafd-placeholder]").length, 1);
});

test("single-page navigation: overlay follows the URL", async () => {
  const p = load("<article><h1>AfD</h1></article>", { head: '<meta property="og:type" content="article">', url: "https://www.example.de/a", settings: { articleOverlay: true } });
  assert.ok(p.overlay());
  // client-side route change to a harmless article
  p.w.history.pushState({}, "", "/b");
  p.$("h1").textContent = "Wetter";
  p.$("article").append(p.doc.createElement("p"));
  await p.settle(1900);
  assert.equal(p.overlay(), null);
});

test("no flash: matching content is hidden within the same microtask checkpoint", async () => {
  const p = load("<ul id='feed'></ul>", { settings: { mode: "hide" } });
  const li = p.doc.createElement("li");
  li.id = "late";
  li.innerHTML = "<h3>Weidel kündigt an</h3>";
  p.$("#feed").append(li);
  await Promise.resolve(); // observer callbacks are microtasks: no timers involved
  await new Promise((r) => setImmediate(r));
  assert.ok(p.hidden("#late"));
});
