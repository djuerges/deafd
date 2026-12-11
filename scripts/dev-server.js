// Tiny static server for fixtures/ plus generated placeholder images (extensions only run on http/https).
const http = require("http");
const fs = require("fs");
const path = require("path");
const port = Number(process.env.PORT || 8765);
const dir = path.join(__dirname, "..", "fixtures");
http
  .createServer((req, res) => {
    if (req.url.startsWith("/img/")) {
      const label = decodeURIComponent(req.url.slice(5)).replace(/\.svg$/, "");
      res.setHeader("content-type", "image/svg+xml");
      return res.end(`<svg xmlns="http://www.w3.org/2000/svg" width="480" height="280"><rect width="480" height="280" fill="#7a8fa6"/><text x="24" y="150" fill="#fff" font-size="28" font-family="sans-serif">${label}</text></svg>`);
    }
    const file = path.join(dir, req.url === "/" || req.url.startsWith("/politik") ? "test.html" : req.url);
    fs.readFile(file, (err, buf) => {
      if (err) { res.statusCode = 404; return res.end("not found"); }
      res.setHeader("content-type", "text/html; charset=utf-8");
      res.end(buf);
    });
  })
  .listen(port, () => console.log(`fixtures on http://localhost:${port}`));
