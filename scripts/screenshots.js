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
const STORE = path.join(ROOT, "assets", "store");
const extId = [...crypto.createHash("sha256").update(EXT).digest("hex").slice(0, 32)]
  .map((c) => String.fromCharCode(97 + parseInt(c, 16)))
  .join("");

const { findChrome: find } = require("./chrome-path");
function findChrome() {
  const bin = find();
  if (!bin) throw new Error("No Chrome for Testing found (set CHROME_BIN)");
  return bin;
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
  fs.mkdirSync(STORE, { recursive: true });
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

      // one cropped preview per preset: just the first articles, no full page, no before/after
      // (mirrors PRESETS in extension/popup.js; "animalPhotos" needs the network and is left out)
      const PRESET_SHOTS = {
        collapse: { target: "all", mode: "placeholder", placeholderInfo: "hover", scope: "headlines" },
        strict: { target: "all", mode: "hide", scope: "everything" },
        blur: { target: "all", mode: "blur", scope: "headlines" },
        animals: { target: "images", mode: "replace", replacePack: "animals", scope: "headlines" },
        imagesOnly: { target: "images", mode: "hide", scope: "headlines" },
        textOnly: { target: "text", mode: "placeholder", placeholderInfo: "hover", scope: "headlines" },
      };
      for (const [name, opts] of Object.entries(PRESET_SHOTS)) {
        await set(opts);
        const p = await page();
        if (name === "collapse") {
          await p.locator("[data-deafd-placeholder]").first().hover();
          await p.waitForTimeout(250);
        }
        if (scheme === "light") {
          // clip to the first three entries (plus the hover popover that may stick out)
          const box = await p.evaluate(() => {
            const r = document.querySelector("main").getBoundingClientRect();
            const shown = [...document.querySelector("main").children].map((c) => c.getBoundingClientRect()).filter((b) => b.height > 0 && b.width > 100);
            const first = shown[0], last = shown[Math.min(2, shown.length - 1)];
            return { x: r.left - 4, y: first.top - 8, width: r.width + 8, height: last.bottom - first.top + 16 };
          });
          await p.screenshot({ path: path.join(OUT, `preset-${name}.${lang}.png`), clip: box });
        }
        await p.close();
      }

      await set({ articleOverlay: true });
      p = await page("/article-afd");
      await shot(p, "article-block");
      await p.close();

      // Chrome Web Store screenshots, 1280x800
      if (scheme === "light") {
        const store = async (fn, name) => {
          const sp = await ctx.newPage();
          await sp.setViewportSize({ width: 1280, height: 800 });
          await fn(sp);
          await sp.screenshot({ path: path.join(STORE, `${lang}-${name}.png`), scale: "css" }); // exactly 1280x800
          await sp.close();
        };
        const open = async (sp, url) => { await sp.goto(base + pre + url); await sp.waitForTimeout(900); };
        await set({});
        await store(async (sp) => { await open(sp, "/demo"); await sp.locator("[data-deafd-placeholder]").first().hover(); await sp.waitForTimeout(250); }, "1-collapse-hover");
        await set({ target: "images", mode: "replace" });
        await store((sp) => open(sp, "/demo"), "2-animals");
        await set({ mode: "blur" });
        await store((sp) => open(sp, "/demo"), "3-blur");
        await set({ articleOverlay: true });
        await store((sp) => open(sp, "/article-afd"), "4-article-block");
        await store(async (sp) => {
          await sp.goto(`chrome-extension://${extId}/popup.html`);
          await sp.waitForTimeout(300);
          await sp.addStyleTag({ content: "html{zoom:1.35;background:#e9ebf0} body{margin:0 auto}" });
        }, "5-popup");
      }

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
