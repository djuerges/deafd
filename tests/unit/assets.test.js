const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

const ROOT = path.join(__dirname, "..", "..");

// first pixel of a PNG (RGBA, 8 bit). Row 0 has no row above and no left pixel, so every PNG
// filter type reduces to the raw bytes for pixel 0.
function firstPixel(file) {
  const b = fs.readFileSync(path.join(ROOT, file));
  assert.equal(b.readUInt8(25), 6, file + " must be RGBA");
  let off = 8, idat = [];
  while (off < b.length) {
    const len = b.readUInt32BE(off), type = b.toString("ascii", off + 4, off + 8);
    if (type === "IDAT") idat.push(b.subarray(off + 8, off + 8 + len));
    off += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(idat));
  return [...raw.subarray(1, 5)];
}

test("logo mark and icons have a transparent background", () => {
  for (const f of ["assets/logo-mark.png", "extension/icons/icon16.png", "extension/icons/icon48.png", "extension/icons/icon128.png"]) {
    assert.equal(firstPixel(f)[3], 0, f + " corner pixel must be transparent");
  }
});

test("the inline logo in the collapse bar is transparent too", () => {
  const css = fs.readFileSync(path.join(ROOT, "extension/content.css"), "utf8");
  const m = /data:image\/png;base64,([A-Za-z0-9+/=]+)/.exec(css);
  assert.ok(m);
  const tmp = path.join(require("os").tmpdir(), "deafd-ico.png");
  fs.writeFileSync(tmp, Buffer.from(m[1], "base64"));
  const b = fs.readFileSync(tmp);
  assert.equal(b.readUInt8(25), 6);
  let off = 8, idat = [];
  while (off < b.length) {
    const len = b.readUInt32BE(off), type = b.toString("ascii", off + 4, off + 8);
    if (type === "IDAT") idat.push(b.subarray(off + 8, off + 8 + len));
    off += 12 + len;
  }
  assert.equal(zlib.inflateSync(Buffer.concat(idat))[4], 0);
});

test("animals.js is built from assets/animals and has plenty of valid drawings", () => {
  const dir = path.join(ROOT, "assets", "animals");
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".svg")).sort();
  assert.ok(files.length >= 15, "at least 15 animals");
  for (const n of ["giraffe", "elephant", "tiger", "lion", "penguin", "koala"]) assert.ok(files.includes(n + ".svg"), n);
  const src = fs.readFileSync(path.join(ROOT, "extension", "animals.js"), "utf8");
  const uris = [...src.matchAll(/"data:image\/svg\+xml;base64,([^"]+)"/g)].map((m) => m[1]);
  assert.equal(uris.length, files.length, "animals.js out of date: run node scripts/build-animals.js");
  uris.forEach((u, i) => {
    const svg = Buffer.from(u, "base64").toString();
    assert.equal(svg, fs.readFileSync(path.join(dir, files[i]), "utf8").trim(), files[i] + " out of sync");
    assert.match(svg, /^<svg [^>]*viewBox="0 0 400 400"/, files[i]);
    assert.ok(svg.endsWith("</svg>"), files[i]);
    assert.ok(!/<script|onload|href=/i.test(svg), files[i] + " must be plain shapes");
  });
});
