#!/usr/bin/env node
// Regenerates the parliament block of `names` in extension/defaults.js.
//   Bundestag:  official open data (MdB-Stammdaten.zip), current term, party AfD
//   Landtage:   German Wikipedia member lists (wikitext rows with party AfD)
//   (Local councils: thousands of members, no reliable open dataset -> not covered.
//    Add local politicians by hand to the curated list above the marker.)
//
// Usage: node scripts/update-names.js [--dry]     (needs network + `unzip`)
//
// False-positive policy: every member is added with the FULL name (+ ASCII twin
// for umlauts). Bare surnames are NOT added by default: even rare ones collide with
// famous people (Kretschmann, Haseloff, Gottschalk ...). Prominent politicians with a
// distinctive surname belong in the curated list above the marker. `--surnames`
// opts in to long, unique, non-common surnames (review the diff before committing!).

const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");

const DEFAULTS = path.join(__dirname, "..", "extension", "defaults.js");
const BEGIN = "    // BEGIN GENERATED parliament members (node scripts/update-names.js)";
const END = "    // END GENERATED";
const UA = { "User-Agent": "deafd-name-updater/1.0 (open source browser extension)" };
const DRY = process.argv.includes("--dry");
const SURNAMES = process.argv.includes("--surnames");

// title, candidate legislative terms (highest existing page with AfD rows wins)
const LANDTAGE = [
  ["Baden-Württemberg", "Liste der Mitglieder des Landtags von Baden-Württemberg ({n}. Wahlperiode)", [19, 18, 17]],
  ["Bayern", "Liste der Mitglieder des Bayerischen Landtags ({n}. Wahlperiode)", [20, 19, 18]],
  ["Berlin", "Liste der Mitglieder des Abgeordnetenhauses von Berlin ({n}. Wahlperiode)", [20, 19]],
  ["Brandenburg", "Liste der Mitglieder des Landtags Brandenburg ({n}. Wahlperiode)", [9, 8, 7]],
  ["Bremen", "Liste der Mitglieder der Bremischen Bürgerschaft ({n}. Wahlperiode)", [22, 21, 20]],
  ["Hamburg", "Liste der Mitglieder der Hamburgischen Bürgerschaft ({n}. Wahlperiode)", [24, 23, 22]],
  ["Hessen", "Liste der Mitglieder des Hessischen Landtags ({n}. Wahlperiode)", [22, 21, 20]],
  ["Mecklenburg-Vorpommern", "Liste der Mitglieder des Landtages Mecklenburg-Vorpommern ({n}. Wahlperiode)", [10, 9, 8]],
  ["Niedersachsen", "Liste der Mitglieder des Niedersächsischen Landtages ({n}. Wahlperiode)", [20, 19, 18]],
  ["Nordrhein-Westfalen", "Liste der Mitglieder des Landtages Nordrhein-Westfalen ({n}. Wahlperiode)", [19, 18, 17]],
  ["Rheinland-Pfalz", "Liste der Mitglieder des Landtages Rheinland-Pfalz ({n}. Wahlperiode)", [20, 19, 18]],
  ["Saarland", "Liste der Mitglieder des Landtages des Saarlandes ({n}. Wahlperiode)", [18, 17, 16]],
  ["Sachsen", "Liste der Mitglieder des Sächsischen Landtags ({n}. Wahlperiode)", [9, 8, 7]],
  ["Sachsen-Anhalt", "Liste der Mitglieder des Landtages von Sachsen-Anhalt ({n}. Wahlperiode)", [9, 8]],
  ["Schleswig-Holstein", "Liste der Mitglieder des Landtages Schleswig-Holstein ({n}. Wahlperiode)", [20]], // AfD not in parliament since 2022
  ["Thüringen", "Liste der Mitglieder des Thüringer Landtags ({n}. Wahlperiode)", [9, 8, 7]],
];

// very common surnames; never added as a bare surname
const COMMON = new Set(`müller schmidt schneider fischer weber meyer wagner becker schulz hoffmann koch richter klein wolf schröder neumann schwarz zimmermann braun krüger hofmann hartmann lange schmitt werner krause meier lehmann schmid schulze maier köhler herrmann könig walter mayer huber kaiser fuchs peters lang scholz möller weiß jung hahn vogel friedrich keller günther frank berger winkler roth beck lorenz baumann franke albrecht schuster simon ludwig böhm winter kraus martin schumacher krämer vogt stein jäger otto sommer groß seidel heinrich brandt haas schreiber graf schulte dietrich ziegler kuhn kühn pohl engel horn busch bergmann thomas voigt sauer arnold wolff pfeiffer`.split(" "));
// plus a few rare names that are also famous non-AfD people or ordinary words
const EXTRA_BLOCK = new Set(["merz", "scholz", "lindner", "habeck", "söder", "wüst", "kretschmer", "woidke", "voss", "rhein"]);

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const UML = { ä: "ae", ö: "oe", ü: "ue", Ä: "Ae", Ö: "Oe", Ü: "Ue" };
const ascii = (s) => s.replace(/[äöüÄÖÜ]/g, (c) => UML[c]);

function clean(raw) {
  let n = raw.replace(/\(.*?\)/g, "").replace(/<[^>]*>/g, "").replace(/\b(Dr|Prof|Dipl|Ing|h\. ?c|med|jur|phil|rer|nat|habil)\.?(?=\s)/g, "").replace(/\s+/g, " ").trim();
  n = n.replace(/^(Dr|Prof)\.?\s+/g, "").trim();
  return n;
}
const PARTICLE = new Set(["von", "van", "de", "der", "zu", "zur", "zum", "vom", "den", "du", "la"]);
function isPerson(n) {
  const t = n.split(" ");
  if (t.length < 2 || t.length > 5) return false;
  if (/\d|Wahlkreis|Landtag|Fraktion|Partei|Liste|Bundestag|Abgeordnet|Bürgerschaft|Kreis|Stadt|Land\b/.test(n)) return false;
  return t.every((w) => PARTICLE.has(w) || /^[A-ZÄÖÜ][\p{L}'.-]+$/u.test(w));
}
const surnameOf = (n) => {
  const t = n.split(" ");
  let i = t.length - 1;
  while (i > 0 && PARTICLE.has(t[i - 1])) i--;
  return t.slice(i).join(" ");
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CACHE = path.join(os.tmpdir(), "deafd-names-cache.json");
const cache = fs.existsSync(CACHE) && !process.argv.includes("--fresh") ? JSON.parse(fs.readFileSync(CACHE, "utf8")) : {};

async function api(params) {
  const u = "https://de.wikipedia.org/w/api.php?" + new URLSearchParams({ format: "json", formatversion: "2", ...params });
  for (let i = 0; i < 6; i++) {
    const r = await fetch(u, { headers: UA });
    if (r.status === 429 || r.status >= 500) { await sleep(2000 * 2 ** i); continue; }
    if (!r.ok) throw new Error(r.status + " " + u);
    return r.json();
  }
  throw new Error("giving up (rate limited): " + u.slice(0, 120));
}
// Fetches wikitext for many titles in few requests (follows redirects); null if page missing.
async function wikitexts(titles) {
  const todo = titles.filter((t) => !(t in cache));
  for (let i = 0; i < todo.length; i += 8) {
    const chunk = todo.slice(i, i + 8);
    const j = await api({ action: "query", prop: "revisions", rvprop: "content", rvslots: "main", redirects: "1", titles: chunk.join("|") });
    const redirect = {};
    for (const x of [...(j.query.normalized || []), ...(j.query.redirects || [])]) redirect[x.from] = x.to;
    const byTitle = {};
    for (const pg of j.query.pages) byTitle[pg.title] = pg.missing ? null : pg.revisions[0].slots.main.content;
    for (const t of chunk) {
      let k = t;
      for (let n = 0; n < 3 && redirect[k]; n++) k = redirect[k];
      cache[t] = byTitle[k] || null;
    }
    await sleep(500);
  }
  fs.writeFileSync(CACHE, JSON.stringify(cache));
  return Object.fromEntries(titles.map((t) => [t, cache[t]]));
}

const stripRefs = (w) => w.replace(/<ref[^>]*\/>/g, "").replace(/<ref[^>]*>[\s\S]*?<\/ref>/g, "").replace(/<!--[\s\S]*?-->/g, "");
const AFD_CELL = /Partei(\/DE)?\|AfD\||(^|[|!\n])\s*(\[\[Alternative für Deutschland\|)?AfD(\]\])?\s*(\|\||\n|$)/;

function personIn(text) {
  const pz = /\{\{PersonZelle\|([^|}]+)\|([^|}]+)/.exec(text);
  if (pz) { const n = clean(pz[1] + " " + pz[2]); if (isPerson(n)) return n; }
  for (const m of text.matchAll(/\[\[(?!Datei:|File:|Bild:)([^\]|#]+)(?:\|([^\]]+))?\]\]/g)) {
    const n = clean(m[2] || m[1]);
    if (isPerson(n)) return n;
  }
  return null;
}

// (1) member tables: one row per person with a party cell "AfD"
// (2) faction sections: heading mentioning AfD, then person links until the next heading
function afdRows(w0) {
  const w = stripRefs(w0);
  const names = new Set();
  for (const row of w.split(/\n\|-/)) {
    if (!AFD_CELL.test(row)) continue;
    if (/\{\{PersonZelle/.test(row) || (row.match(/\[\[/g) || []).length <= 8) {
      const n = personIn(row);
      if (n) names.add(n);
    }
  }
  if (names.size < 3) {
    const parts = w.split(/\n(?==+[^=\n]*==+\s*\n)/);
    for (const sec of parts) {
      const head = /^=+\s*([^=\n]*)=+/.exec(sec);
      if (!head || !/\bAfD\b|Alternative für Deutschland/.test(head[1])) continue;
      for (const m of sec.slice(head[0].length).matchAll(/\[\[(?!Datei:|File:)([^\]|#]+)(?:\|([^\]]+))?\]\]/g)) {
        const n = clean(m[2] || m[1]);
        if (isPerson(n)) names.add(n);
      }
    }
  }
  return [...names];
}

function bundestag() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mdb-"));
  const zip = path.join(dir, "mdb.zip");
  return fetch("https://www.bundestag.de/resource/blob/472878/MdB-Stammdaten.zip", { headers: UA })
    .then((r) => { if (!r.ok) throw new Error("bundestag " + r.status); return r.arrayBuffer(); })
    .then((b) => {
      fs.writeFileSync(zip, Buffer.from(b));
      execFileSync("unzip", ["-o", "-q", zip, "MDB_STAMMDATEN.XML", "-d", dir]);
      const xml = fs.readFileSync(path.join(dir, "MDB_STAMMDATEN.XML"), "utf8");
      const wps = [...xml.matchAll(/<WP>(\d+)<\/WP>/g)].map((m) => +m[1]);
      const cur = Math.max(...wps);
      const out = [];
      for (const m of xml.matchAll(/<MDB>[\s\S]*?<\/MDB>/g)) {
        const b = m[0];
        const wp = new RegExp(`<WP>${cur}</WP>[\\s\\S]*?(?:<MDBWP_BIS/>|<MDBWP_BIS>(.*?)</MDBWP_BIS>)`).exec(b);
        if (!wp || wp[1]) continue; // not in current term, or already left
        if (!new RegExp("<PARTEI_KURZ>AfD</PARTEI_KURZ>").test(b)) continue;
        const f = /<VORNAME>(.*?)<\/VORNAME>/.exec(b), l = /<NACHNAME>(.*?)<\/NACHNAME>/.exec(b);
        const pre = /<PRAEFIX>(.*?)<\/PRAEFIX>/.exec(b);
        if (f && l) out.push(clean(`${f[1]} ${pre ? pre[1] + " " : ""}${l[1]}`));
      }
      return { term: cur, names: out };
    });
}

async function main() {
  const src = fs.readFileSync(DEFAULTS, "utf8");
  const bi = src.indexOf(BEGIN);
  if (bi < 0) throw new Error("marker block missing in defaults.js");
  const curated = new Set((src.slice(0, bi).match(/"([^"]+)"/g) || []).map((s) => s.slice(1, -1).toLowerCase()));

  const groups = [];
  const bt = await bundestag();
  groups.push([`Bundestag (${bt.term}. Wahlperiode)`, bt.names]);
  const texts = await wikitexts(LANDTAGE.flatMap(([, tpl, terms]) => terms.map((n) => tpl.replace("{n}", n))));
  for (const [land, tpl, terms] of LANDTAGE) {
    let got = null;
    for (const n of terms) {
      const w = texts[tpl.replace("{n}", n)];
      if (!w) continue;
      const names = afdRows(w);
      if (names.length >= 3) { got = [`${land} (${n}. WP)`, names]; break; }
    }
    if (got) groups.push(got); else console.warn(`note: no AfD members found for ${land}`);
  }

  const all = new Map(); // lower full name -> name
  for (const [, ns] of groups) for (const n of ns) all.set(n.toLowerCase(), n);
  const sur = new Map();
  for (const n of all.values()) { const s = surnameOf(n); sur.set(s.toLowerCase(), (sur.get(s.toLowerCase()) || 0) + 1); }

  const seen = new Set(curated);
  const lines = [];
  const add = (s) => { if (!seen.has(s.toLowerCase())) { seen.add(s.toLowerCase()); lines.push(`    "${s.replace(/"/g, '\\"')}",`); } };
  let bare = 0;
  for (const [label, ns] of groups) {
    lines.push(`    // ${label}: ${ns.length}`);
    for (const n of [...new Set(ns)].sort((a, b) => a.localeCompare(b, "de"))) {
      add(n);
      if (ascii(n) !== n) add(ascii(n));
      if (n.includes("ß")) add(ascii(n).replace(/ß/g, "ss"));
      const s = surnameOf(n), k = s.toLowerCase();
      if (SURNAMES && s.length >= 8 && !s.includes(" ") && sur.get(k) === 1 && !COMMON.has(k) && !EXTRA_BLOCK.has(k)) {
        add(s); bare++;
        if (ascii(s) !== s) add(ascii(s));
      }
    }
  }
  const body = lines.join("\n").replace(/,$/, "");
  const block = `${BEGIN}\n${body}\n${END}`;
  console.log(groups.map(([l, n]) => `${l}: ${n.length}`).join("\n"));
  console.log(`total ${all.size} members, ${bare} bare surnames, ${lines.filter((l) => l.trim().startsWith('"')).length} entries`);
  if (DRY) return console.log("--dry: not written");
  const ei = src.indexOf(END, bi);
  fs.writeFileSync(DEFAULTS, src.slice(0, bi) + block + src.slice(ei + END.length));
  console.log("written", DEFAULTS);
}

module.exports = { clean, isPerson, surnameOf, afdRows, ascii };
if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
