// Finds a Chrome that can load unpacked extensions (branded Chrome 137+ ignores --load-extension).
// Order: CHROME_BIN, Playwright's bundled Chromium, Chrome for Testing in the macOS Playwright cache.
const fs = require("fs");
const os = require("os");
const path = require("path");

function findChrome() {
  if (process.env.CHROME_BIN) return process.env.CHROME_BIN;
  try {
    const bin = require("playwright").chromium.executablePath();
    if (bin && fs.existsSync(bin)) return bin;
  } catch { /* playwright not installed */ }
  const base = path.join(os.homedir(), "Library/Caches/ms-playwright");
  if (fs.existsSync(base)) {
    for (const d of fs.readdirSync(base).filter((x) => x.startsWith("chromium-")).sort().reverse()) {
      const bin = path.join(base, d, "chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing");
      if (fs.existsSync(bin)) return bin;
    }
  }
  return null;
}

module.exports = { findChrome };
