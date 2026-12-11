const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { load, MESSAGES } = require("./helpers");

const EXT = path.join(__dirname, "..", "..", "extension");
const read = (f) => fs.readFileSync(path.join(EXT, f), "utf8");

test("de and en define exactly the same message keys", () => {
  assert.deepEqual(Object.keys(MESSAGES.de).sort(), Object.keys(MESSAGES.en).sort());
});

test("every message is non-empty and de differs from en where it is real text", () => {
  const same = [];
  for (const [k, v] of Object.entries(MESSAGES.en)) {
    assert.ok(v.message.trim(), `en ${k}`);
    assert.ok(MESSAGES.de[k].message.trim(), `de ${k}`);
    if (v.message === MESSAGES.de[k].message) same.push(k);
  }
  // brand name and a few identical words are fine; anything else is an untranslated string
  const allowed = new Set(["ext_name"]);
  assert.deepEqual(same.filter((k) => !allowed.has(k)), []);
});

test("placeholders ($COUNT$) are present in both languages", () => {
  for (const loc of ["en", "de"]) {
    for (const [k, v] of Object.entries(MESSAGES[loc])) {
      const uses = /\$COUNT\$/.test(v.message);
      assert.equal(!!v.placeholders, uses, `${loc} ${k}`);
    }
  }
});

test("every key used in popup.html, popup.js, content.js and manifest exists", () => {
  const used = new Set();
  for (const m of read("popup.html").matchAll(/data-i18n="([^"]+)"/g)) used.add(m[1]);
  for (const f of ["popup.js", "content.js"]) for (const m of read(f).matchAll(/\bt\("([a-z_A-Z]+)"/g)) used.add(m[1]);
  for (const m of read("manifest.json").matchAll(/__MSG_([A-Za-z0-9_]+)__/g)) used.add(m[1]);
  assert.ok(used.size > 40);
  for (const k of used) assert.ok(MESSAGES.en[k], `missing in en: ${k}`);
});

test("no message key is unused (keeps the files clean)", () => {
  const src = ["popup.html", "popup.js", "content.js", "manifest.json"].map(read).join("\n");
  const unused = Object.keys(MESSAGES.en).filter((k) => !src.includes(`"${k}"`) && !src.includes(`__MSG_${k}__`));
  // preset_* keys are looked up via data-i18n; all appear literally, so nothing should remain
  assert.deepEqual(unused, []);
});

test("manifest has default_locale and localized name/description", () => {
  const m = JSON.parse(read("manifest.json"));
  assert.equal(m.default_locale, "en");
  assert.equal(m.name, "__MSG_ext_name__");
  assert.equal(m.description, "__MSG_ext_description__");
});

test("content script speaks German when the browser is German", () => {
  const p = load(`<ul><li id="a"><h3>AfD gewinnt</h3></li></ul>`, { locale: "de", settings: { mode: "placeholder" } });
  assert.equal(p.$("[data-deafd-placeholder] .deafd-label").textContent, "Zum Vorschauen darüberfahren");
  p.$("[data-deafd-placeholder]").dispatchEvent(new p.w.Event("mouseenter"));
  assert.equal(p.$("[data-deafd-pop-hint]").textContent, "Zum Anzeigen klicken");
  const o = load("<article><h1>AfD</h1></article>", { locale: "de", settings: { articleOverlay: true }, head: '<meta property="og:type" content="article">' });
  assert.match(o.overlay().textContent, /Schlagzeile passt/);
  assert.deepEqual([...o.overlay().querySelectorAll("button")].map((b) => b.textContent), ["Zurück", "Trotzdem anzeigen"]);
});

test("extra party-name spellings are in the default keywords", () => {
  const { DEFAULTS_SRC } = require("./helpers");
  const d = new Function(DEFAULTS_SRC + "; return DEAFD_DEFAULTS;")();
  for (const k of ["Alternative pour l'Allemagne", "Alternatief voor Duitsland", "Alternativa para Alemania"]) assert.ok(d.keywords.includes(k), k);
  const p = load(`<ul><li id="a"><h3>Alternativa para Alemania gana</h3></li><li id="b"><h3>L'Alternative pour l'Allemagne progresse</h3></li></ul>`, { settings: { mode: "hide" } });
  assert.ok(p.hidden("#a") && p.hidden("#b"));
});
