// Uploads the built packages to the stores' APIs. Credentials come from environment variables only;
// nothing is stored or logged.
//   node scripts/publish.js chrome [--publish]    needs CWS_CLIENT_ID, CWS_CLIENT_SECRET, CWS_REFRESH_TOKEN, CWS_PUBLISHER_ID, CWS_EXTENSION_ID
//   node scripts/publish.js firefox               needs AMO_JWT_ISSUER, AMO_JWT_SECRET (and AMO_ADDON_ID after the first upload)
//   node scripts/publish.js safari                archives the app for App Store Connect (signing via your Xcode team)
//   add --dry to print what would be sent without any network call
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const ROOT = path.join(__dirname, "..");
const DIST = path.join(ROOT, "dist");
const version = () => JSON.parse(fs.readFileSync(path.join(ROOT, "extension", "manifest.json"), "utf8")).version;
const zipFor = (t) => path.join(DIST, `deafd-${t}-${version()}.zip`);
const need = (names) => {
  const missing = names.filter((n) => !process.env[n]);
  if (missing.length) throw new Error(`missing environment variables: ${missing.join(", ")}`);
};

// ---- Chrome Web Store (API v2; v1.1 is closed to new publishers) -------------------------
// v2 can only update an item that already exists: create it once in the dashboard (first upload + listing).
async function chrome({ fetch = globalThis.fetch, publish = false, dry = false } = {}) {
  if (!dry) need(["CWS_CLIENT_ID", "CWS_CLIENT_SECRET", "CWS_REFRESH_TOKEN", "CWS_PUBLISHER_ID", "CWS_EXTENSION_ID"]);
  const item = `publishers/${process.env.CWS_PUBLISHER_ID || "<publisher id>"}/items/${process.env.CWS_EXTENSION_ID || "<extension id>"}`;
  const file = zipFor("chrome");
  const calls = [
    { name: "upload", method: "POST", url: `https://chromewebstore.googleapis.com/upload/v2/${item}:upload` },
    ...(publish ? [{ name: "publish", method: "POST", url: `https://chromewebstore.googleapis.com/v2/${item}:publish` }] : []),
  ];
  if (dry) return calls;
  const tok = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.CWS_CLIENT_ID,
      client_secret: process.env.CWS_CLIENT_SECRET,
      refresh_token: process.env.CWS_REFRESH_TOKEN,
      grant_type: "refresh_token",
    }),
  }).then((r) => r.json());
  if (!tok.access_token) throw new Error("Chrome Web Store: could not get an access token");
  const headers = { authorization: `Bearer ${tok.access_token}` };
  const results = [];
  for (const c of calls) {
    const res = await fetch(c.url, { method: c.method, headers, body: c.name === "upload" ? fs.readFileSync(file) : undefined });
    const json = await res.json().catch(() => ({}));
    results.push({ name: c.name, json });
    if (!res.ok || json.uploadState === "FAILED" || json.error) throw new Error(`Chrome Web Store ${c.name} failed: ${JSON.stringify(json)}`);
  }
  return results;
}

// ---- addons.mozilla.org (API v5) ---------------------------------------------------------
const b64url = (b) => Buffer.from(b).toString("base64url");
function amoJwt(issuer, secret, now = Math.floor(Date.now() / 1000)) {
  const head = b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = b64url(JSON.stringify({ iss: issuer, jti: crypto.randomUUID(), iat: now, exp: now + 60 }));
  const sig = crypto.createHmac("sha256", secret).update(`${head}.${body}`).digest("base64url");
  return `${head}.${body}.${sig}`;
}

async function firefox({ fetch = globalThis.fetch, dry = false } = {}) {
  if (!dry) need(["AMO_JWT_ISSUER", "AMO_JWT_SECRET"]);
  const addon = process.env.AMO_ADDON_ID; // slug or id; empty on the very first upload
  const plan = ["POST /api/v5/addons/upload/ (channel=listed)", addon ? `POST /api/v5/addons/addon/${addon}/versions/` : "POST /api/v5/addons/addon/ (creates the listing)"];
  if (dry) return plan;
  const base = "https://addons.mozilla.org";
  const auth = () => ({ authorization: `JWT ${amoJwt(process.env.AMO_JWT_ISSUER, process.env.AMO_JWT_SECRET)}` });
  const form = new FormData();
  form.set("channel", "listed");
  form.set("upload", new Blob([fs.readFileSync(zipFor("firefox"))]), path.basename(zipFor("firefox")));
  let up = await fetch(`${base}/api/v5/addons/upload/`, { method: "POST", headers: auth(), body: form }).then((r) => r.json());
  for (let i = 0; i < 60 && up.uuid && !up.processed; i++) {
    await new Promise((r) => setTimeout(r, 3000));
    up = await fetch(`${base}/api/v5/addons/upload/${up.uuid}/`, { headers: auth() }).then((r) => r.json());
  }
  if (!up.valid) throw new Error(`addons.mozilla.org rejected the upload: ${JSON.stringify(up.validation || up)}`);
  const url = addon ? `${base}/api/v5/addons/addon/${addon}/versions/` : `${base}/api/v5/addons/addon/`;
  const body = addon
    ? { upload: up.uuid }
    : { version: { upload: up.uuid, license: "MIT" }, homepage: { "en-US": "https://github.com/djuerges/deafd" }, support_url: { "en-US": "https://github.com/djuerges/deafd/issues" }, categories: { firefox: ["social-communication"] }, name: { "en-US": "DeAfD" }, summary: { "en-US": "Hides AfD content on websites you browse. Runs locally." } };
  const res = await fetch(url, { method: "POST", headers: { ...auth(), "content-type": "application/json" }, body: JSON.stringify(body) });
  const json = await res.json();
  if (!res.ok) throw new Error(`addons.mozilla.org: ${JSON.stringify(json)}`);
  return json;
}

// ---- Safari / App Store Connect ----------------------------------------------------------
function safari({ dry = false } = {}) {
  const proj = path.join(ROOT, "safari", "DeAfD", "DeAfD.xcodeproj");
  const archive = path.join(DIST, "DeAfD.xcarchive");
  const args = ["-project", proj, "-scheme", "DeAfD", "-configuration", "Release", "-archivePath", archive, "archive"];
  if (dry) return [["xcodebuild", ...args]];
  execFileSync("xcodebuild", args, { stdio: "inherit" });
  console.log(`Archive: ${archive}\nOpen it in Xcode (Window > Organizer) and choose Distribute App > App Store Connect.`);
}

module.exports = { chrome, firefox, safari, amoJwt };

if (require.main === module) {
  const [target, ...flags] = process.argv.slice(2);
  const dry = flags.includes("--dry");
  const run = { chrome: () => chrome({ dry, publish: flags.includes("--publish") }), firefox: () => firefox({ dry }), safari: () => safari({ dry }) }[target];
  if (!run) { console.error("usage: node scripts/publish.js chrome|firefox|safari [--publish] [--dry]"); process.exit(1); }
  Promise.resolve(run()).then((r) => console.log(JSON.stringify(r, null, 2))).catch((e) => { console.error(e.message); process.exit(1); });
}
