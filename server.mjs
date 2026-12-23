// Serves ./public to this computer and your Wi-Fi. Supports byte ranges, which iPhones need for video.
import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { extname, join, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { networkInterfaces } from "node:os";

const root = fileURLToPath(new URL("./public", import.meta.url));
const port = Number(process.env.PORT) || 4173;
const types = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".png": "image/png", ".mp4": "video/mp4" };

createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
    const file = join(root, path === "/" ? "index.html" : path);
    if (!file.startsWith(root + sep)) throw new Error("outside root");
    const info = await stat(file);
    if (!info.isFile()) throw new Error("not a file");
    const headers = { "Content-Type": types[extname(file)] || "application/octet-stream", "Accept-Ranges": "bytes", "Cache-Control": "no-cache" };
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || "");
    let start = 0, end = info.size - 1, code = 200;
    if (m && (m[1] || m[2])) {
      start = m[1] ? Number(m[1]) : Math.max(0, info.size - Number(m[2]));
      if (m[1] && m[2]) end = Math.min(end, Number(m[2]));
      if (start > end) return res.writeHead(416, { "Content-Range": `bytes */${info.size}` }).end();
      code = 206;
      headers["Content-Range"] = `bytes ${start}-${end}/${info.size}`;
    }
    headers["Content-Length"] = Math.max(0, end - start + 1);
    res.writeHead(code, headers);
    if (req.method === "HEAD" || !info.size) return res.end();
    createReadStream(file, { start, end }).on("error", () => res.destroy()).pipe(res);
  } catch {
    res.writeHead(404).end("Not found");
  }
}).listen(port, () => {
  console.log(`On this computer: http://localhost:${port}`);
  for (const i of Object.values(networkInterfaces()).flat())
    if (i.family === "IPv4" && !i.internal) console.log(`On your phone:    http://${i.address}:${port}`);
});
