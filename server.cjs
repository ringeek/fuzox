// Minimal static file server for local dev (v59).
// Serves the repo root on http://127.0.0.1:4173 (or PORT env).
const http = require("http");
const fs = require("fs");
const path = require("path");
const root = __dirname;
const port = Number(process.env.PORT || 4173);
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
};
const server = http.createServer((req, res) => {
  let urlPath = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  if (urlPath === "/") urlPath = "/index.html";
  const file = path.join(root, urlPath);
  if (!file.startsWith(root)) { res.writeHead(403); res.end(); return; }
  fs.stat(file, (err, stat) => {
    if (!err && stat.isDirectory()) {
      /* v73: directory URLs (/admin/ etc.) serve their index.html,
         matching how the production hosting behaves. */
      const indexFile = path.join(file, "index.html");
      fs.stat(indexFile, (indexErr, indexStat) => {
        if (indexErr || !indexStat.isFile()) {
          res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
          res.end("404: " + urlPath);
          return;
        }
        res.writeHead(200, { "content-type": types[".html"], "cache-control": "no-store" });
        fs.createReadStream(indexFile).pipe(res);
      });
      return;
    }
    if (err || !stat.isFile()) {
      res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
      res.end("404: " + urlPath);
      return;
    }
    const type = types[path.extname(file).toLowerCase()] || "application/octet-stream";
    res.writeHead(200, { "content-type": type, "cache-control": "no-store" });
    fs.createReadStream(file).pipe(res);
  });
});
server.listen(port, "127.0.0.1", () => {
  console.log("FUZOX dev server on http://127.0.0.1:" + port);
});
