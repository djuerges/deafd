// Loads the real content script into a jsdom page with a stubbed chrome.* API.
const { JSDOM } = require("jsdom");
const fs = require("fs");
const path = require("path");

const EXT = path.join(__dirname, "..", "..", "extension");
const read = (f) => fs.readFileSync(path.join(EXT, f), "utf8");
const DEFAULTS_SRC = read("defaults.js");
const ANIMALS_SRC = read("animals.js");
const CONTENT_SRC = read("content.js");

const loadMessages = (loc) => JSON.parse(fs.readFileSync(path.join(EXT, "_locales", loc, "messages.json"), "utf8"));
const MESSAGES = { en: loadMessages("en"), de: loadMessages("de") };

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * @param {string} body  inner HTML of <body>
 * @param {object} opts  { settings, local, url, head }
 */
function load(body, opts = {}) {
  const { settings = {}, locale = "en", url = "https://www.example.de/", head = "" } = opts;
  const dom = new JSDOM(`<!DOCTYPE html><html><head>${head}</head><body>${body}</body></html>`, {
    url,
    runScripts: "outside-only",
  });
  const w = dom.window;
  const sync = { ...settings };
  const listeners = [];
  w.chrome = {
    runtime: { onMessage: { addListener() {} } },
    i18n: {
      getMessage: (key, sub) => {
        const m = MESSAGES[locale][key];
        if (!m) return "";
        return m.message.replace(/\$COUNT\$/g, sub === undefined ? "" : [].concat(sub)[0]);
      },
      getUILanguage: () => locale,
    },
    storage: {
      onChanged: { addListener: (f) => listeners.push(f) },
      local: { get: (d, cb) => cb({ ...d, ...sync }) },
    },
  };
  w.eval(DEFAULTS_SRC + ";window.DEAFD_DEFAULTS_X = DEAFD_DEFAULTS;");
  w.eval("var DEAFD_DEFAULTS = window.DEAFD_DEFAULTS_X;");
  w.eval(ANIMALS_SRC + ";window.DEAFD_ANIMALS_X = DEAFD_ANIMALS;");
  w.eval("var DEAFD_ANIMALS = window.DEAFD_ANIMALS_X;");
  w.eval(CONTENT_SRC);
  const doc = w.document;
  return {
    w,
    doc,
    $: (sel) => doc.querySelector(sel),
    hidden: (sel) => doc.querySelector(sel).hasAttribute("data-deafd"),
    state: (sel) => doc.querySelector(sel).getAttribute("data-deafd"),
    overlay: () => doc.querySelector("[data-deafd-overlay]"),
    // simulate the user changing settings in the popup
    async change(patch) {
      Object.assign(sync, patch);
      listeners.forEach((f) => f({}, "local"));
      await wait(10);
    },
    async settle(ms = 450) { await wait(ms); },
    close: () => w.close(),
  };
}

module.exports = { load, wait, DEFAULTS_SRC, MESSAGES };
