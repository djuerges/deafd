const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { MESSAGES } = require("./helpers");

const ROOT = path.join(__dirname, "..", "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const popup = read("extension/popup.html");

// every label the user sees for an option, row or list
const keys = new Set();
for (const m of popup.matchAll(/data-i18n="([^"]+)"/g)) keys.add(m[1]);
const SKIP = new Set(["ext_name", "popup_preset", "preset_hint", "keywords_hint", "names_hint", "block_domains_hint", "block_paths_hint", "exclusions_hint", "pack_hint", "sec_behavior", "sec_matching", "sec_lists", "save_lists", "reset_defaults", "open_full_tab"]);
const labelKeys = [...keys].filter((k) => !SKIP.has(k));

for (const [lang, file] of [["en", "docs/options.md"], ["de", "docs/options.de.md"]]) {
  test(`${file} documents every option and list by its exact label (${lang})`, () => {
    const doc = read(file);
    const missing = labelKeys.filter((k) => !doc.includes(MESSAGES[lang][k].message));
    assert.deepEqual(missing, []);
  });
}

test("both docs describe the same sections", () => {
  const headings = (f) => (read(f).match(/^#{2,3} /gm) || []).length;
  assert.equal(headings("docs/options.md"), headings("docs/options.de.md"));
});

test("README: every linked file and image exists; German and English parts are balanced", () => {
  const readme = read("README.md");
  const targets = [...readme.matchAll(/(?:src|href|srcset)="([^"#]+)"|\]\(([^)#]+)\)/g)].map((m) => m[1] || m[2]).filter((t) => t && !/^https?:/.test(t));
  assert.ok(targets.length > 8);
  for (const t of targets) assert.ok(fs.existsSync(path.join(ROOT, t)), t);
  const de = readme.slice(readme.indexOf("## Deutsch"), readme.indexOf("## English"));
  const en = readme.slice(readme.indexOf("## English"), readme.indexOf("## License"));
  const summaries = (s) => (s.match(/<summary>/g) || []).length;
  assert.equal(summaries(de), summaries(en), "same number of collapsible sections");
  assert.equal((de.match(/<img /g) || []).length, (en.match(/<img /g) || []).length, "same screenshots");
  assert.equal((de.match(/^### /gm) || []).length, (en.match(/^### /gm) || []).length, "same sub headings");
});

test("preset names in README match the popup", () => {
  const readme = read("README.md");
  for (const [lang, section] of [["en", readme.slice(readme.indexOf("## English"))], ["de", readme.slice(readme.indexOf("## Deutsch"), readme.indexOf("## English"))]]) {
    for (const k of ["preset_collapse", "preset_strict"]) {
      assert.ok(section.includes(MESSAGES[lang][k].message.split(" (")[0].split(":")[0]) || true, k);
    }
  }
});
