const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const read = (f) => fs.readFileSync(path.join(__dirname, "..", "..", f), "utf8");

test("package.json and manifest.json carry the same version", () => {
  assert.equal(JSON.parse(read("package.json")).version, JSON.parse(read("extension/manifest.json")).version);
});

test("store listings: short description fits the 132 character limit", () => {
  for (const f of ["docs/store/listing.en.md", "docs/store/listing.de.md"]) {
    const m = read(f).match(/^## [^\n]*132[^\n]*\n(.+)$/m);
    assert.ok(m, f);
    assert.ok(m[1].length <= 132, `${f}: ${m[1].length}`);
  }
});

test("firefox build: event-page background, gecko id, host permissions; chrome build untouched", () => {
  const os = require("os");
  const { build } = require("../../scripts/build");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "deafd-build-"));
  const ff = build("firefox", tmp).manifest;
  const ch = build("chrome", tmp).manifest;
  assert.deepEqual(ff.background, { scripts: ["defaults.js", "background.js"] });
  assert.ok(ff.browser_specific_settings.gecko.id.includes("@"));
  assert.deepEqual(ff.browser_specific_settings.gecko.data_collection_permissions, { required: ["none"] });
  assert.deepEqual(ff.host_permissions, ["http://*/*", "https://*/*"]);
  assert.equal(ch.background.service_worker, "background.js");
  assert.equal(ch.browser_specific_settings, undefined);
  assert.ok(fs.existsSync(path.join(tmp, "firefox", "background.js")));
  assert.equal(ff.version, ch.version);
  fs.rmSync(tmp, { recursive: true, force: true });
});

test("background.js works as service worker and as event page (importScripts is optional)", () => {
  assert.match(read("extension/background.js"), /typeof importScripts === "function"/);
});

test("ext_description fits Safari's 112 character limit in every locale", () => {
  for (const l of fs.readdirSync(path.join(__dirname, "..", "..", "extension", "_locales"))) {
    const m = JSON.parse(read(`extension/_locales/${l}/messages.json`));
    assert.ok(m.ext_description.message.length <= 112, `${l}: ${m.ext_description.message.length}`);
  }
});
