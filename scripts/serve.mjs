import { createServer } from "node:http";
import fs from "node:fs";
import { extname, resolve } from "node:path";
createServer((req, res) => {
  let path = new URL(req.url, "http://localhost").pathname.replace(
      /^\/paulo-musica\//,
      "/",
    ),
    file = resolve("dist-demo", "." + (path === "/" ? "/index.html" : path));
  if (
    !file.startsWith(resolve("dist-demo") + "/") ||
    !fs.existsSync(file) ||
    !fs.statSync(file).isFile()
  ) {
    res.writeHead(404);
    res.end();
    return;
  }
  let size = fs.statSync(file).size,
    range = req.headers.range?.match(/bytes=(\d+)-(\d*)/),
    start = range ? +range[1] : 0,
    end = Number(range?.[2] || size - 1);
  res.setHeader(
    "Content-Type",
    {
      ".html": "text/html",
      ".js": "text/javascript",
      ".json": "application/json",
      ".css": "text/css",
      ".mp3": "audio/mpeg",
      ".png": "image/png",
      ".gif": "image/gif",
      ".webp": "image/webp",
      ".webmanifest": "application/manifest+json",
    }[extname(file)] || "application/octet-stream",
  );
  res.setHeader("Accept-Ranges", "bytes");
  if (range) {
    res.statusCode = 206;
    res.setHeader("Content-Range", `bytes ${start}-${end}/${size}`);
  }
  res.setHeader("Content-Length", end - start + 1);
  fs.createReadStream(file, { start, end }).pipe(res);
}).listen(4282, "127.0.0.1");
