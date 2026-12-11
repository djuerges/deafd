// Generates the README screenshots from the local test page with the real extension loaded.
//   node scripts/screenshots.js        (needs Chrome for Testing, see README)
const { chromium } = require("playwright");
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");
const { createServer } = require("./dev-server");

// Chrome on macOS takes its UI language (and with it chrome.i18n) from the app's AppleLanguages
// preference, not from --lang. Set it for the screenshot run and always remove it again.
const BUNDLE = process.env.CHROME_BUNDLE_ID || "com.google.chrome.for.testing";
const setUiLanguage = (lang) => process.platform === "darwin" && execFileSync("defaults", ["write", BUNDLE, "AppleLanguages", "-array", lang]);
const resetUiLanguage = () => {
  if (process.platform !== "darwin") return;
  try { execFileSync("defaults", ["delete", BUNDLE, "AppleLanguages"], { stdio: "ignore" }); } catch { /* not set */ }
};
process.on("SIGINT", () => { resetUiLanguage(); process.exit(130); });

const ROOT = path.join(__dirname, "..");
const EXT = path.join(ROOT, "extension");
const OUT = path.join(ROOT, "assets", "screenshots");
const extId = [...crypto.createHash("sha256").update(EXT).digest("hex").slice(0, 32)]
  .map((c) => String.fromCharCode(97 + parseInt(c, 16)))
  .join("");

function findChrome() {
  if (process.env.CHROME_BIN) return process.env.CHROME_BIN;
  const base = path.join(os.homedir(), "Library/Caches/ms-playwright");
  const dirs = fs.existsSync(base) ? fs.readdirSync(base).filter((d) => d.startsWith("chromium-")).sort().reverse() : [];
  for (const d of dirs) {
    const bin = path.join(base, d, "chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing");
    if (fs.existsSync(bin)) return bin;
  }
  throw new Error("No Chrome for Testing found (set CHROME_BIN)");
}

async function session(lang, colorScheme, fn) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "deafd-shots-"));
  setUiLanguage(lang);
  let ctx;
  try {
  ctx = await chromium.launchPersistentContext(profile, {
    headless: false,
    executablePath: findChrome(),
    colorScheme,
    locale: lang,
    env: { ...process.env, LANGUAGE: lang, LANG: `${lang}.UTF-8` },
    deviceScaleFactor: 2,
    args: [`--lang=${lang}`, `--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, "--headless=new", "--use-mock-keychain", "--password-store=basic"],
    viewport: { width: 900, height: 700 },
  });
    await fn(ctx);
  } finally {
    resetUiLanguage();
    if (ctx) await ctx.close();
    fs.rmSync(profile, { recursive: true, force: true });
  }
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const server = createServer();
  await new Promise((r) => server.listen(0, r));
  const base = `http://localhost:${server.address().port}`;

  for (const [lang, scheme] of [["de", "light"], ["de", "dark"], ["en", "light"], ["en", "dark"]]) {
    const pre = lang === "en" ? "/en" : "";
    await session(lang, scheme, async (ctx) => {
      const set = async (obj) => {
        const p = await ctx.newPage();
        await p.goto(`chrome-extension://${extId}/popup.html`);
        await p.evaluate((o) => chrome.storage.local.clear().then(() => chrome.storage.local.set(o)), obj);
        await p.close();
      };
      const page = async (url = "/demo") => {
        url = pre + url;
        const p = await ctx.newPage();
        await p.setViewportSize({ width: 900, height: 700 });
        await p.goto(base + url);
        await p.waitForTimeout(900);
        return p;
      };
      const shot = async (p, name) => scheme === "light" && p.screenshot({ path: path.join(OUT, `${name}.${lang}.png`) });

      await set({ enabled: false });
      let p = await page();
      await shot(p, "feed-before");
      await p.close();

      await set({});
      p = await page();
      await shot(p, "feed-collapsed");
      await p.locator("[data-deafd-placeholder]").first().hover();
      await p.waitForTimeout(250);
      await shot(p, "hover-preview");
      await p.close();

      await set({ target: "images", mode: "replace" });
      p = await page();
      await shot(p, "replace-animals");
      await p.close();

      await set({ target: "all", mode: "hide", scope: "everything" });
      p = await page();
      await shot(p, "feed-hidden");
      await p.close();

      await set({});
      p = await page("/article-afd");
      await shot(p, "article-block");
      await p.close();

      await set({});
      p = await ctx.newPage();
      await p.setViewportSize({ width: 420, height: 900 });
      await p.goto(`chrome-extension://${extId}/popup.html`);
      await p.waitForTimeout(300);
      await p.screenshot({ path: path.join(OUT, `popup-${scheme}.${lang}.png`), fullPage: true });
      await p.close();
    });
  }
  server.close();
  console.log("screenshots written to", OUT);
})();
