// Chrome Web Store promo images: small tile 440x280 and marquee 1400x560 (en + de).
//   node scripts/promo-tiles.js   -> assets/store/promo-<lang>-<w>x<h>.png
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const { findChrome } = require("./chrome-path");

const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "assets", "store");
const logo = "data:image/png;base64," + fs.readFileSync(path.join(ROOT, "assets", "logo-wordmark-transparent.png")).toString("base64");
const TEXT = {
  en: { line: "Hide AfD content on the sites you read.", sub: "Local. No tracking. Free." },
  de: { line: "AfD-Inhalte dort ausblenden, wo du liest.", sub: "Lokal. Ohne Tracking. Kostenlos." },
};
const SIZES = [[440, 280], [1400, 560]];

const page = (w, h, lang) => {
  const k = w / 440; // everything scales from the small tile
  return `<!doctype html><meta charset=utf-8><style>
  html,body{margin:0;width:${w}px;height:${h}px;background:#faf7ef;font-family:-apple-system,system-ui,"Segoe UI",sans-serif;overflow:hidden}
  .bar{height:${8 * k}px;background:linear-gradient(90deg,#e54,#f90,#fc0,#4b4,#29d,#74c)}
  .c{height:${h - 8 * k}px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:${10 * k}px;text-align:center;padding:0 ${24 * k}px}
  img{width:${w > 600 ? 560 : 300}px;display:block}
  .l{font-weight:700;font-size:${(w > 600 ? 15 : 17) * k * (w > 600 ? 1 : 1)}px;color:#1f2430;line-height:1.25}
  .s{font-size:${12.5 * k}px;color:#5b6270}
  </style><div class=bar></div><div class=c><img src="${logo}"><div class=l>${TEXT[lang].line}</div><div class=s>${TEXT[lang].sub}</div></div>`;
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ executablePath: findChrome() });
  for (const lang of Object.keys(TEXT)) {
    for (const [w, h] of SIZES) {
      const p = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
      await p.setContent(page(w, h, lang));
      await p.screenshot({ path: path.join(OUT, `promo-${lang}-${w}x${h}.png`) });
      await p.close();
    }
  }
  await browser.close();
  console.log("written to", OUT);
})();
