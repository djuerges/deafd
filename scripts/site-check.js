// Loads real news front pages with the extension, saves screenshots and a hit report.
//   node scripts/site-check.js [name ...]      output: $OUT (default ./site-check-out)
// Sites that block automated browsing are skipped, not circumvented.
const { chromium } = require("playwright");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { findChrome } = require("./chrome-path");

const EXT = path.join(__dirname, "..", "extension");
const OUT = process.env.OUT || path.join(process.cwd(), "site-check-out");
const SITES = {
  spiegel: "https://www.spiegel.de/",
  faz: "https://www.faz.net/aktuell/",
  taz: "https://taz.de/",
  sz: "https://www.sueddeutsche.de/",
  tagesschau: "https://www.tagesschau.de/",
  welt: "https://www.welt.de/",
  focus: "https://www.focus.de/",
  stern: "https://www.stern.de/",
  ntv: "https://www.n-tv.de/",
  tagesspiegel: "https://www.tagesspiegel.de/",
  zdf: "https://www.zdf.de/nachrichten",
  dlf: "https://www.deutschlandfunk.de/",
  mdr: "https://www.mdr.de/nachrichten/index.html",
  tonline: "https://www.t-online.de/nachrichten/",
  bild: "https://www.bild.de/",
  rnd: "https://www.rnd.de/",
  fr: "https://www.fr.de/",
  merkur: "https://www.merkur.de/",
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SITES);
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "deafd-sites-"));
  const ctx = await chromium.launchPersistentContext(profile, {
    headless: false,
    executablePath: findChrome(),
    ignoreDefaultArgs: ["--disable-extensions"],
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, "--headless=new", "--disable-features=DisableLoadExtensionCommandLineSwitch", "--use-mock-keychain", "--password-store=basic"],
    viewport: { width: 1280, height: 900 },
    locale: "de-DE",
  });
  for (const name of names) {
    const p = await ctx.newPage();
    try {
      const res = await p.goto(SITES[name], { waitUntil: "domcontentloaded", timeout: 30000 });
      await p.waitForTimeout(4000);
      // consent walls cover everything: remove them for the screenshot (never click "accept")
      await p.evaluate(() => {
        for (const e of document.querySelectorAll("body *")) {
          if (e.closest("[data-deafd-placeholder],[data-deafd-pop],[data-deafd-tag]")) continue;
          const cs = getComputedStyle(e);
          if (cs.position !== "fixed") continue;
          const r = e.getBoundingClientRect();
          if (r.width > innerWidth * 0.3 && r.height > innerHeight * 0.3 && (+cs.zIndex > 100 || e.tagName === "IFRAME")) e.remove();
        }
        for (const e of [document.documentElement, document.body]) { e.style.setProperty("overflow", "auto", "important"); e.style.setProperty("position", "static", "important"); }
        document.querySelectorAll("[class*=backdrop],[class*=overlay],[id*=sp_message],[id*=consent],[id*=cmp],[id*=usercentrics]").forEach((n) => { if (getComputedStyle(n).position === "fixed") n.remove(); });
      });
      await p.waitForTimeout(500);
      await p.evaluate(() => window.scrollTo(0, 0));
      const info = await p.evaluate(() => {
        const q = (s) => document.querySelectorAll(s).length;
        const bars = [...document.querySelectorAll("[data-deafd-placeholder]")];
        return {
          title: document.title.slice(0, 60),
          hidden: q("[data-deafd]"),
          bars: bars.length,
          tallBars: bars.filter((b) => b.getBoundingClientRect().height > 60).map((b) => Math.round(b.getBoundingClientRect().height)),
          // what was hidden: the element's own text, to judge false positives
          heads: [...document.querySelectorAll("[data-deafd]")].slice(0, 60).map((e) => `${e.tagName.toLowerCase()}:${(e.getAttribute("data-deafd"))}:${(e.innerText || e.getAttribute("alt") || e.getAttribute("href") || "").replace(/\s+/g, " ").trim().slice(0, 90)}`),
        };
      });
      console.log(name, res && res.status(), JSON.stringify(info));
      await p.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: false });
      // pop the first bar (if any) into view for a second shot
      // up to three shots centred on bars spread over the page
      const n = await p.evaluate(() => [...document.querySelectorAll("[data-deafd-placeholder]")].filter((x) => x.getBoundingClientRect().height > 0).length);
      const picks = n <= 3 ? [...Array(n).keys()] : [0, Math.floor(n / 2), n - 1];
      let k = 0;
      for (const i of picks) {
        await p.evaluate((i) => {
          const b = [...document.querySelectorAll("[data-deafd-placeholder]")].filter((x) => x.getBoundingClientRect().height > 0)[i];
          b.scrollIntoView({ block: "center" });
        }, i);
        await p.waitForTimeout(400);
        await p.screenshot({ path: path.join(OUT, `${name}-hit${++k}.png`) });
      }
    } catch (e) {
      console.log(name, "FAILED", String(e.message).split("\n")[0]);
    }
    await p.close();
  }
  await ctx.close();
  fs.rmSync(profile, { recursive: true, force: true });
})();
