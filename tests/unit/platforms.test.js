// One source (extension/), three store packages: Chrome (as is), Firefox (generated), Safari (Xcode wrapper).
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { build } = require("../../scripts/build");

const ROOT = path.join(__dirname, "..", "..");
const SRC = path.join(ROOT, "extension");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

// every file a manifest refers to must exist in the package
function referenced(m) {
  const files = new Set(["popup.html"]);
  for (const c of m.content_scripts || []) [...(c.js || []), ...(c.css || [])].forEach((f) => files.add(f));
  if (m.background) [m.background.service_worker, ...(m.background.scripts || [])].filter(Boolean).forEach((f) => files.add(f));
  Object.values(m.icons || {}).forEach((f) => files.add(f));
  Object.values((m.action || {}).default_icon || {}).forEach((f) => files.add(f));
  if (m.options_ui) files.add(m.options_ui.page);
  if (m.action && m.action.default_popup) files.add(m.action.default_popup);
  return [...files];
}

for (const target of ["chrome", "firefox"]) {
  test(`${target} package: every file the manifest names is present, locales complete`, () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "deafd-plat-"));
    const { dir, manifest } = build(target, tmp);
    for (const f of referenced(manifest)) assert.ok(fs.existsSync(path.join(dir, f)), `${target}: missing ${f}`);
    assert.ok(fs.existsSync(path.join(dir, "_locales", manifest.default_locale, "messages.json")));
    fs.rmSync(tmp, { recursive: true, force: true });
  });
}

test("firefox: background scripts load defaults.js before background.js and never use service-worker only APIs", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "deafd-plat-"));
  const { manifest } = build("firefox", tmp);
  assert.deepEqual(manifest.background.scripts, ["defaults.js", "background.js"]);
  assert.equal(manifest.background.service_worker, undefined);
  fs.rmSync(tmp, { recursive: true, force: true });
  const bg = read("extension/background.js");
  assert.ok(!/\bself\.(clients|registration|skipWaiting)\b/.test(bg), "service worker globals");
  assert.ok(!/importScripts\(/.test(bg.replace(/typeof importScripts === "function"\) importScripts\(/, "")), "unguarded importScripts");
});

test("only APIs that Chrome, Firefox and Safari all provide are used", () => {
  const code = ["content.js", "popup.js", "background.js", "defaults.js"].map((f) => read("extension/" + f)).join("\n");
  const used = new Set([...code.matchAll(/chrome\.([a-zA-Z]+)\./g)].map((m) => m[1]));
  const allowed = new Set(["storage", "runtime", "i18n", "tabs"]);
  assert.deepEqual([...used].filter((u) => !allowed.has(u)), []);
  // chrome.tabs only to talk to the content script of the active tab (popup)
  assert.ok(!/chrome\.tabs\.(executeScript|create|remove|update)/.test(code));
});

test("safari project ships every file and folder of extension/ and nothing else", () => {
  const proj = read("safari/DeAfD/DeAfD.xcodeproj/project.xcproj");
  const inProject = new Set([...proj.matchAll(/"path": "\.\.\/\.\.\/\.\.\/extension\/([^"]+)"/g)].map((m) => m[1]));
  const onDisk = new Set(fs.readdirSync(SRC).filter((f) => f !== ".DS_Store"));
  assert.deepEqual([...onDisk].filter((f) => !inProject.has(f)), [], "add new extension files to the Safari project (rerun the converter, see safari/README.md)");
  assert.deepEqual([...inProject].filter((f) => !onDisk.has(f)), []);
});

test("safari app and extension bundle ids share a prefix", () => {
  const ids = [...read("safari/DeAfD/DeAfD.xcodeproj/project.xcproj").matchAll(/"PRODUCT_BUNDLE_IDENTIFIER": "([^"]+)"/g)].map((m) => m[1]);
  const app = ids.find((i) => !i.endsWith(".Extension"));
  assert.ok(app);
  for (const i of ids) assert.ok(i === app || i.startsWith(app + "."), `${i} vs ${app}`);
});
