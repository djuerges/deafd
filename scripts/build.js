// Builds store packages from extension/.
//   node scripts/build.js [chrome|firefox|all]     -> dist/<target>/ and dist/deafd-<target>-<version>.zip
// Chrome/Safari use extension/manifest.json as is. Firefox needs a service-worker-free background,
// an add-on id and host permissions that are prompted at install (MV3 treats them as optional).
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const ROOT = path.join(__dirname, "..");
const SRC = path.join(ROOT, "extension");
const DIST = path.join(ROOT, "dist");
const GECKO_ID = process.env.GECKO_ID || "deafd@djuerges.github.io";

function firefoxManifest(m) {
  const out = JSON.parse(JSON.stringify(m));
  out.background = { scripts: ["defaults.js", "background.js"] };
  out.host_permissions = [...new Set(m.content_scripts.flatMap((c) => c.matches))];
  out.browser_specific_settings = {
    gecko: {
      id: GECKO_ID,
      strict_min_version: "128.0",
      data_collection_permissions: { required: ["none"] },
    },
  };
  return out;
}

const TARGETS = {
  chrome: (m) => m,
  firefox: firefoxManifest,
};

function build(target, outRoot = DIST) {
  const dir = path.join(outRoot, target);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.cpSync(SRC, dir, { recursive: true, filter: (f) => !f.endsWith(".DS_Store") });
  const manifest = TARGETS[target](JSON.parse(fs.readFileSync(path.join(SRC, "manifest.json"), "utf8")));
  fs.writeFileSync(path.join(dir, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  return { dir, manifest };
}

function zip(target, dir, version, outRoot = DIST) {
  const file = path.join(outRoot, `deafd-${target}-${version}.zip`);
  fs.rmSync(file, { force: true });
  execFileSync("zip", ["-qr", file, "."], { cwd: dir });
  return file;
}

module.exports = { build, firefoxManifest, TARGETS };

if (require.main === module) {
  const arg = process.argv[2] || "all";
  const targets = arg === "all" ? Object.keys(TARGETS) : [arg];
  for (const t of targets) {
    if (!TARGETS[t]) { console.error(`unknown target ${t} (chrome | firefox | all)`); process.exit(1); }
    const { dir, manifest } = build(t);
    console.log(t, "->", zip(t, dir, manifest.version));
  }
}
