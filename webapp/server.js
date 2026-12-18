import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const ORIG_MEDIA_DIR = path.join(ROOT_DIR, "media", "_orig");
const PLAYER_HTML_PATH = path.join(__dirname, "player.html");

const ALLOWED_VIDEOS = new Set([
  "elder_voice_ty",
  "entry_intro",
  "elder_strategy_m",
  "elder_strategy_f",
  "pravo"
]);

const PORT = Number(process.env.WEBAPP_PORT || 8789);
const HOST = "127.0.0.1";

function serveVideo(req, res, name) {
  const filePath = path.join(ORIG_MEDIA_DIR, name + ".mp4");
  if (!fs.existsSync(filePath)) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
    return;
  }

  const stat = fs.statSync(filePath);
  const fileSize = stat.size;
  const range = req.headers.range;
  const isHead = req.method === "HEAD";

  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
    if (!match) {
      res.writeHead(416, { "Content-Range": "bytes */" + fileSize });
      res.end();
      return;
    }
    let start = match[1] ? parseInt(match[1], 10) : 0;
    let end = match[2] ? parseInt(match[2], 10) : fileSize - 1;
    if (!match[1] && match[2]) {
      const suffix = parseInt(match[2], 10);
      start = Math.max(0, fileSize - suffix);
      end = fileSize - 1;
    }
    if (isNaN(start) || isNaN(end) || start > end || start >= fileSize) {
      res.writeHead(416, { "Content-Range": "bytes */" + fileSize });
      res.end();
      return;
    }
    end = Math.min(end, fileSize - 1);
    const chunkSize = end - start + 1;

    res.writeHead(206, {
      "Content-Range": "bytes " + start + "-" + end + "/" + fileSize,
      "Accept-Ranges": "bytes",
      "Content-Length": String(chunkSize),
      "Content-Type": "video/mp4",
      "Cache-Control": "public, max-age=3600"
    });
    if (isHead) {
      res.end();
      return;
    }
    fs.createReadStream(filePath, { start, end }).pipe(res);
    return;
  }

  res.writeHead(200, {
    "Accept-Ranges": "bytes",
    "Content-Length": String(fileSize),
    "Content-Type": "video/mp4",
    "Cache-Control": "public, max-age=3600"
  });
  if (isHead) {
    res.end();
    return;
  }
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer((req, res) => {
  const method = req.method || "GET";
  if (method !== "GET" && method !== "HEAD") {
    res.writeHead(405, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Method Not Allowed");
    return;
  }

  const parsed = new URL(req.url || "/", "http://" + HOST);
  const pathname = parsed.pathname;

  if (pathname === "/health") {
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    res.end(method === "HEAD" ? "" : JSON.stringify({ ok: true }));
    return;
  }

  if (pathname === "/" || pathname === "/player.html") {
    const html = fs.readFileSync(PLAYER_HTML_PATH);
    res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Length": String(html.length),
      "Cache-Control": "no-store"
    });
    res.end(method === "HEAD" ? "" : html);
    return;
  }

  const mediaMatch = /^\/media\/([a-z0-9_]+)\.mp4$/.exec(pathname);
  if (mediaMatch && ALLOWED_VIDEOS.has(mediaMatch[1])) {
    serveVideo(req, res, mediaMatch[1]);
    return;
  }

  res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
  res.end("Not found");
});

server.listen(PORT, HOST, () => {
  console.log("WebApp player server listening on http://" + HOST + ":" + PORT);
});
