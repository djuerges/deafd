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
  if (p.startsWith("/politik/")) return "article-slug.html";
  if (p === "/article-afd") return "article-afd.html";
  if (p === "/article-ok") return "article-ok.html";
  return null;
}

function createServer() {
  return http.createServer((req, res) => {
    if (req.url.startsWith("/img/")) {
      const label = decodeURIComponent(req.url.slice(5)).replace(/\.svg$/, "").replace(/[<>&"]/g, "");
      res.setHeader("content-type", "image/svg+xml");
      return res.end(`<svg xmlns="http://www.w3.org/2000/svg" width="480" height="280"><rect width="480" height="280" fill="#7a8fa6"/><text x="24" y="150" fill="#fff" font-size="28" font-family="sans-serif">${label}</text></svg>`);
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
