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
