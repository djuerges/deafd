const { test } = require("node:test");
const assert = require("node:assert/strict");
const { load, DEFAULTS_SRC } = require("./helpers");

const D = new Function(DEFAULTS_SRC + "; return DEAFD_DEFAULTS;")();

test("default lists have no duplicates, blanks or stray whitespace", () => {
  for (const k of ["keywords", "names", "blockDomains", "blockPaths", "exclusions"]) {
    const l = D[k];
    assert.equal(new Set(l).size, l.length, `duplicates in ${k}`);
    for (const x of l) assert.equal(x, x.trim(), `${k}: "${x}"`), assert.ok(x, k);
  }
});

test("single-word names must be distinctive (guard against false positives)", () => {
  // bare surnames that are common words or very common names must stay full names
  const forbidden = new Set(["Baumann", "Holm", "Springer", "Urban", "Hess", "Maier", "Berndt", "Kramer", "Frisch", "Otten", "Brandner", "Reichardt", "Weber", "Müller"]);
  for (const n of D.names) if (!n.includes(" ") && !n.includes("-")) assert.ok(!forbidden.has(n), n);
});

test("every umlaut name has an ASCII twin", () => {
  const map = { ä: "ae", ö: "oe", ü: "ue" };
  for (const n of D.names) {
    if (!/[äöü]/i.test(n)) continue;
    const ascii = n.replace(/[äöü]/gi, (c) => map[c.toLowerCase()]).replace(/^(.)/, "$1");
    assert.ok(D.names.some((x) => x.toLowerCase() === ascii.toLowerCase()), `${n} -> ${ascii}`);
  }
});

test("blocked domains are bare hostnames", () => {
  for (const d of D.blockDomains) assert.match(d, /^[a-z0-9-]+(\.[a-z0-9-]+)+$/, d);
});

test("default names and domains actually work end to end", () => {
  const p = load(`<ul>
    <li id="a"><h3>Frohnmaier will Ministerpräsident werden</h3></li>
    <li id="b"><h3>Ebner-Steiner kritisiert Söder</h3></li>
    <li id="c"><h3>Dirk Nockemann im Interview</h3></li>
    <li id="d"><a href="https://www.afd-bw.de/x">Landesverband</a></li>
    <li id="e"><a href="https://sub.afd.de/y">Partei</a></li>
    <li id="f"><h3>Bürgermeister Baumann eröffnet Brücke</h3></li>
    <li id="g"><h3>Holm baut Häuser</h3></li>
  </ul>`, { settings: { mode: "hide" } });
  for (const id of ["a", "b", "c", "d", "e"]) assert.ok(p.hidden("#" + id), id);
  assert.ok(!p.hidden("#f") && !p.hidden("#g"));
});

test("right-wing media domains are blocked by default, incl. subdomains, but not look-alikes", () => {
  const p = load(`<ul>
    <li id="a"><a href="https://www.compact-online.de/x">x</a></li>
    <li id="b"><a href="https://pi-news.net/y">y</a></li>
    <li id="c"><a href="https://jungefreiheit.de/politik/z">z</a></li>
    <li id="d"><a href="https://tichyseinblick-fake.example/z">z</a></li>
    <li id="e"><a href="https://journalismwatch.example/z">z</a></li>
  </ul>`, { settings: { mode: "hide", matchAttributes: false } });
  for (const id of ["a", "b", "c"]) assert.ok(p.hidden("#" + id), id);
  assert.ok(!p.hidden("#d") && !p.hidden("#e"));
});

test("youth organisation: 'Junge Alternative' and the abbreviation JA (all caps only)", () => {
  const p = load(`<ul>
    <li id="a"><h3>Junge Alternative löst sich auf</h3></li>
    <li id="b"><h3>JA-Chef kritisiert Bundesvorstand</h3></li>
    <li id="c"><h3>Ja, das Wetter wird besser</h3></li>
    <li id="d"><h3>Die JA ruft zur Demo auf</h3></li>
    <li id="e"><h3>Java und JavaScript im Vergleich</h3></li>
  </ul>`, { settings: { mode: "hide" } });
  for (const id of ["a", "b", "d"]) assert.ok(p.hidden("#" + id), id);
  assert.ok(!p.hidden("#c") && !p.hidden("#e"));
});

test("settings never use chrome.storage.sync (default lists exceed its 8KB item quota)", () => {
  const fs = require("fs");
  const path = require("path");
  const dir = path.join(__dirname, "..", "..", "extension");
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".js"))) {
    assert.ok(!/storage\.sync/.test(fs.readFileSync(path.join(dir, f), "utf8")), f);
  }
  const size = JSON.stringify(D.names).length;
  assert.ok(size > 8192, "names list size " + size + " (guard: if this shrinks below 8KB the sync quota would no longer matter)");
});

test("short terms (JA) never match lowercase URL slugs or file names", () => {
  const p = load(`<ul>
    <li id="a"><a href="https://example.com/ja/news/tokyo">Tokyo news</a></li>
    <li id="b"><a href="/politik/ja-zum-tempolimit">Tempolimit kommt</a></li>
    <li id="c"><img src="/img/ja-nein.jpg" alt="Abstimmung"></li>
    <li id="d"><a href="/politik/junge-alternative-aufgeloest">Jugend</a></li>
  </ul>`, { settings: { mode: "hide" } });
  for (const id of ["a", "b", "c"]) assert.ok(!p.hidden("#" + id), id);
  assert.ok(p.hidden("#d"));
});

test("option dependencies: replace pictures needs images-only; other targets drop it", () => {
  const dep = new Function(DEFAULTS_SRC + "; return deafdDependencies;")();
  // choosing "replace" while blocking everything / text switches the target to images
  assert.deepEqual(dep({ target: "all", mode: "replace" }, "mode"), { target: "images" });
  assert.deepEqual(dep({ target: "text", mode: "replace" }, "mode"), { target: "images" });
  assert.deepEqual(dep({ target: "images", mode: "replace" }, "mode"), {});
  // choosing another target while "replace" is active falls back to the collapse bar
  assert.deepEqual(dep({ target: "all", mode: "replace" }, "target"), { mode: "placeholder" });
  assert.deepEqual(dep({ target: "text", mode: "replace" }, "target"), { mode: "placeholder" });
  assert.deepEqual(dep({ target: "images", mode: "replace" }, "target"), {});
  // unrelated combinations are untouched
  assert.deepEqual(dep({ target: "all", mode: "blur" }, "mode"), {});
  assert.deepEqual(dep({ target: "images", mode: "hide" }, "target"), {});
});

test("every preset is a consistent combination", () => {
  const src = require("fs").readFileSync(require("path").join(__dirname, "..", "..", "extension", "popup.js"), "utf8");
  const presets = new Function(DEFAULTS_SRC + "; " + src.slice(src.indexOf("const PRESETS"), src.indexOf("const activePreset")) + "; return PRESETS;")();
  const dep = new Function(DEFAULTS_SRC + "; return deafdDependencies;")();
  for (const [name, p] of Object.entries(presets)) {
    assert.deepEqual(dep(p, "mode"), {}, name);
    assert.deepEqual(dep(p, "target"), {}, name);
  }
});

test("popup preset list and PRESETS stay in sync (incl. blur)", () => {
  const fs = require("fs");
  const path = require("path");
  const root = path.join(__dirname, "..", "..", "extension");
  const html = fs.readFileSync(path.join(root, "popup.html"), "utf8");
  const sel = html.slice(html.indexOf('<select id="preset">'), html.indexOf("</select>", html.indexOf('<select id="preset">')));
  const opts = [...sel.matchAll(/value="([^"]+)"/g)].map((m) => m[1]).filter((v) => v !== "custom");
  const src = fs.readFileSync(path.join(root, "popup.js"), "utf8");
  const presets = new Function(DEFAULTS_SRC + "; " + src.slice(src.indexOf("const PRESETS"), src.indexOf("const activePreset")) + "; return PRESETS;")();
  assert.deepEqual(opts.sort(), Object.keys(presets).sort());
  assert.deepEqual(presets.blur, { target: "all", mode: "blur", scope: "headlines", articleOverlay: true });
});
