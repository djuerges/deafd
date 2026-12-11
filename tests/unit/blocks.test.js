// Cases found on real front pages (scripts/site-check.js): adjacent hits in different wrappers,
// and navigation that must stay untouched.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers");

const bars = (p) => [...p.doc.querySelectorAll("[data-deafd-placeholder]")];
const cell = (title) => `<div class="cell"><article><h3><a href="/x/${encodeURIComponent(title)}">${title}</a></h3></article><div class="rule"></div></div>`;

test("hits in separate wrappers with only empty dividers between become one bar (spiegel topic list)", () => {
  const p = load(`<section><h2>Thema</h2>${cell("AfD fordert Neuwahlen")}${cell("Siegmund im Kanzleramt")}${cell("Höcke spricht in Erfurt")}</section>`);
  assert.equal(bars(p).length, 1);
  assert.match(bars(p)[0].querySelector(".deafd-label").textContent, /3 items/);
});

test("visible text between two hits keeps them apart", () => {
  const p = load(`<section>${cell("AfD fordert Neuwahlen")}<div class="cell"><p>Wetter am Wochenende</p></div>${cell("Siegmund im Kanzleramt")}</section>`);
  assert.equal(bars(p).length, 2);
});

test("a picture between two hits keeps them apart", () => {
  const p = load(`<section>${cell("AfD fordert Neuwahlen")}<div class="cell"><img src="/a.jpg"></div>${cell("Siegmund im Kanzleramt")}</section>`);
  assert.equal(bars(p).length, 2);
});

test("a heading between two hits keeps them apart", () => {
  const p = load(`<section>${cell("AfD fordert Neuwahlen")}<h2>Sport</h2>${cell("Siegmund im Kanzleramt")}</section>`);
  assert.equal(bars(p).length, 2);
});

test("merged bar reveals every merged item on click", () => {
  const p = load(`<section>${cell("AfD fordert Neuwahlen")}${cell("Siegmund im Kanzleramt")}</section>`);
  bars(p)[0].dispatchEvent(new p.w.Event("click", { bubbles: true, cancelable: true }));
  assert.equal(p.doc.querySelectorAll("[data-deafd]").length, 0);
  assert.equal(bars(p).length, 0);
});

test("navigation links are never hidden (nav element, role, class)", () => {
  const html = (wrap) => `${wrap("<a href='/thema/afd'>AfD</a><a href='/politik'>Politik</a>")}<main><article><h3>Wetter</h3></article></main>`;
  for (const wrap of [
    (x) => `<nav>${x}</nav>`,
    (x) => `<div role="navigation">${x}</div>`,
    (x) => `<div class="topic-nav">${x}</div>`,
    (x) => `<div class="header__menu"><ul><li>${x}</li></ul></div>`,
  ]) {
    const p = load(html(wrap));
    assert.equal(p.doc.querySelectorAll("[data-deafd]").length, 0, wrap("x"));
  }
});

test("content next to navigation is still hidden", () => {
  const p = load(`<nav><a href="/politik">Politik</a></nav><main><article><h3>AfD fordert Neuwahlen</h3></article></main>`);
  assert.equal(bars(p).length, 1);
});

test("a long page container named 'navigation-wrapper' is not treated as a menu", () => {
  const long = "Lorem ipsum ".repeat(60);
  const p = load(`<div class="navigation-wrapper"><article><h3>AfD fordert Neuwahlen</h3><p>${long}</p></article></div>`);
  assert.equal(bars(p).length, 1);
});

test("hits in two different sections are not merged even when nothing sits between them", () => {
  const p = load(`<section>${cell("AfD fordert Neuwahlen")}</section><section>${cell("Siegmund im Kanzleramt")}</section>`);
  assert.equal(bars(p).length, 2);
});

test("links in the page header are left alone, an article's own header is not", () => {
  const a = load(`<header class="header__top-bar"><ul><li><a href="/thema/afd">Sachsen-Anhalt AfD</a></li></ul></header><main><p>x</p></main>`);
  assert.equal(a.doc.querySelectorAll("[data-deafd]").length, 0);
  const b = load(`<main><article><header><h3>AfD fordert Neuwahlen</h3></header></article></main>`);
  assert.equal(bars(b).length, 1);
});
