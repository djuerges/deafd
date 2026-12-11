const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { clean, isPerson, surnameOf, afdRows, ascii } = require("../../scripts/update-names");
const { DEFAULTS_SRC } = require("./helpers");

const D = new Function(DEFAULTS_SRC + "; return DEAFD_DEFAULTS;")();

test("clean strips titles, parentheses and tags", () => {
  assert.equal(clean("Dr. Alice Weidel"), "Alice Weidel");
  assert.equal(clean("Klaus Esser (Politiker)"), "Klaus Esser");
  assert.equal(clean("Prof. Dr. Max Mustermann"), "Max Mustermann");
});

test("isPerson accepts names with particles and rejects places, parties and lists", () => {
  for (const ok of ["Alice Weidel", "Beatrix von Storch", "Hans-Thomas Tillschneider", "Daniel Freiherr von Lützow"]) assert.ok(isPerson(ok), ok);
  for (const bad of ["Wahlkreis Dresden 1", "Landtag Sachsen", "AfD", "Sachsen", "Liste der Mitglieder", "Bundestag 21"]) assert.ok(!isPerson(bad), bad);
});

test("surnameOf keeps particles; ascii maps umlauts but keeps ß", () => {
  assert.equal(surnameOf("Beatrix von Storch"), "von Storch");
  assert.equal(surnameOf("Alice Weidel"), "Weidel");
  assert.equal(ascii("Jörg Müller-Größer"), "Joerg Mueller-Groeßer");
});

test("afdRows: member table with PersonZelle and Wahldiagramm party cell", () => {
  const w = `{| class="wikitable"
|-
| {{PersonZelle|Martin|Braukmann}}
| 1960
| style="border-left:5px solid #{{Wahldiagramm/Partei|AfD|dunkel|DE}};"| AfD
| [[Wahlkreis Sächsische Schweiz 4|Sächsische Schweiz 4]]
|-
| {{PersonZelle|Conrad|Clemens}}
| 1983
| style="border-left:5px solid #{{Wahldiagramm/Partei|CDU|dunkel|DE}};"| CDU
|-
| {{PersonZelle|Anna|Rathert}} || 1970 || style="border-left:5px solid #{{Wahldiagramm/Partei/DE|AfD|dunkel|DE}};"| AfD || x
|-
| {{PersonZelle|Karl|Beispiel}}
| 1970
| style="border-left:5px solid #{{Wahldiagramm/Partei|AfD|dunkel|DE}};"| AfD
|}`;
  assert.deepEqual(afdRows(w).sort(), ["Anna Rathert", "Karl Beispiel", "Martin Braukmann"]);
});

test("afdRows: linked names in a faction section when there is no member table", () => {
  const w = `== Fraktionen ==
=== CDU ===
* [[Mario Voigt]]
=== AfD ===
* [[Björn Höcke]]
* [[Stefan Möller (Politiker)|Stefan Möller]]
* [[Torben Braga]]<ref>belegt</ref>
=== SPD ===
* [[Matthias Hey]]
`;
  assert.deepEqual(afdRows(w).sort(), ["Björn Höcke", "Stefan Möller", "Torben Braga"]);
});

test("defaults: generated parliament block is present and only contains full names", () => {
  const src = fs.readFileSync(path.join(__dirname, "..", "..", "extension", "defaults.js"), "utf8");
  const block = src.slice(src.indexOf("BEGIN GENERATED"), src.indexOf("END GENERATED"));
  const names = [...block.matchAll(/^\s*"([^"]+)",?$/gm)].map((m) => m[1]);
  assert.ok(names.length > 400, "expected several hundred generated names, got " + names.length);
  // never a bare surname from the generator: every entry has at least a first and a last name
  for (const n of names) assert.ok(n.includes(" "), n);
});

test("defaults: Sachsen-Anhalt cabinet is covered, common surnames only as full name", () => {
  for (const n of ["Laurens Nothdurft", "Matthias Büttner", "Peter Kurth", "Gordon Köhler", "Bennet Brämer", "René Meiß", "Mike Mohring", "Martin Reichardt"]) assert.ok(D.names.includes(n), n);
  for (const bare of ["Büttner", "Kurth", "Köhler", "Brämer", "Meiß", "Mohring", "Schulz"]) assert.ok(!D.names.includes(bare), bare);
});
