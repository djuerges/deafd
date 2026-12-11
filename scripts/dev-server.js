// Tiny static server for fixtures/ plus generated placeholder images (extensions only run on http/https).
//   /                     -> fixtures/test.html (card feed)
//   /politik/...          -> fixtures/article-slug.html (neutral headline, AfD only in URL)
//   /article-afd, /article-ok -> fixtures/article-*.html
//   /img/<name>.svg       -> generated placeholder picture
const http = require("http");
const fs = require("fs");
const path = require("path");
const dir = path.join(__dirname, "..", "fixtures");

function route(url) {
  const p = url.split("?")[0];
  if (p === "/") return "test.html";
  if (p === "/demo") return "demo.html";
  if (p === "/grid") return "grid.html";
  if (p.startsWith("/site/")) return "sites/" + p.slice(6).replace(/[^a-z]/g, "") + ".html";
  if (p === "/en/demo") return "demo-en.html";
  if (p === "/en/article-afd") return "article-afd-en.html";
  if (p.startsWith("/politik/")) return "article-slug.html";
  if (p === "/article-afd") return "article-afd.html";
  if (p === "/article-ok") return "article-ok.html";
  return null;
}

function createServer() {
  return http.createServer((req, res) => {
    if (req.url.startsWith("/pic/")) {
      // decorative gradient "photos" for the demo page, stable per name
      const name = decodeURIComponent(req.url.slice(5));
      let h = 0;
      for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
      const a = h % 360, b = (a + 50) % 360;
      res.setHeader("content-type", "image/svg+xml");
      return res.end(`<svg xmlns="http://www.w3.org/2000/svg" width="480" height="300"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${a},55%,62%)"/><stop offset="1" stop-color="hsl(${b},60%,48%)"/></linearGradient></defs><rect width="480" height="300" fill="url(#g)"/><circle cx="${100 + (h % 280)}" cy="${90 + (h % 90)}" r="${50 + (h % 40)}" fill="rgba(255,255,255,.28)"/><rect x="0" y="210" width="480" height="90" fill="rgba(0,0,0,.18)"/></svg>`);
    }
    if (req.url.startsWith("/img/")) {
      const label = decodeURIComponent(req.url.slice(5)).replace(/\.svg$/, "").replace(/[<>&"]/g, "");
      res.setHeader("content-type", "image/svg+xml");
      return res.end(`<svg xmlns="http://www.w3.org/2000/svg" width="480" height="280"><rect width="480" height="280" fill="#7a8fa6"/><text x="24" y="150" fill="#fff" font-size="28" font-family="sans-serif">${label}</text></svg>`);
    }
    if (req.url.split("?")[0] === "/big") {
      // long feed for the performance check: 3000 cards, every 10th mentions the AfD
      const cards = Array.from({ length: 3000 }, (_, i) => `<article class="teaser"><a href="/n/${i}"><h3>${i % 10 === 0 ? "AfD fordert Neuwahlen " : "Wetter und Verkehr "}${i}</h3></a><p>Kurzer Text zu Meldung ${i}.</p></article>`).join("");
      res.setHeader("content-type", "text/html; charset=utf-8");
      return res.end(`<!doctype html><meta charset=utf-8><title>big</title><body><main>${cards}</main>`);
    }
    const name = route(req.url);
    if (!name) { res.statusCode = 404; return res.end("not found"); }
    fs.readFile(path.join(dir, name), (err, buf) => {
      if (err) { res.statusCode = 500; return res.end("error"); }
      res.setHeader("content-type", "text/html; charset=utf-8");
      res.end(buf);
    });
  });
}

module.exports = { createServer };

if (require.main === module) {
  const port = Number(process.env.PORT || 8765);
  createServer().listen(port, () => console.log(`fixtures on http://localhost:${port}`));
}
