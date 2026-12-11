// Local preview server for the production build.
// Serves ./build with the same redirects, rewrites and headers as vercel.json,
// plus gzip for text responses, so local checks behave like the deployed site.
//
//   npm run build && npm run preview          -> http://localhost:4173/
//   node scripts/serve.mjs --port 5000 --dir build
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : fallback;
};
const port = Number(arg("port", process.env.PORT || 4173));
const dir = path.resolve(root, arg("dir", "build"));
const config = JSON.parse(fs.readFileSync(path.resolve(root, arg("config", "vercel.json")), "utf8"));

const types = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif",
  ".mp4": "video/mp4", ".mp3": "audio/mpeg", ".woff2": "font/woff2", ".pdf": "application/pdf",
  ".glb": "model/gltf-binary", ".txt": "text/plain; charset=utf-8",
};
const compressible = /^(text\/|application\/json|image\/svg|model\/gltf-binary)/;

// Minimal path-to-regexp, enough for the patterns vercel.json uses here.
function compile(source) {
  const names = [];
  let re = "";
  for (let i = 0; i < source.length; ) {
    const ch = source[i];
    if (ch === ":") {
      const m = /^:([A-Za-z_]\w*)([*+?])?/.exec(source.slice(i));
      names.push(m[1]);
      const mod = m[2];
      if (mod === "*") re = re.replace(/\/$/, "") + "(?:/(.*))?";
      else if (mod === "+") re += "(.+)";
      else if (mod === "?") re += "([^/]*)?";
      else re += "([^/]+)";
      i += m[0].length;
    } else if (ch === "(") {
      let depth = 0, j = i;
      for (; j < source.length; j++) {
        if (source[j] === "(") depth++;
        else if (source[j] === ")" && --depth === 0) break;
      }
      names.push(String(names.length));
      re += source.slice(i, j + 1);
      i = j + 1;
      if (i < source.length && "?*+".includes(source[i])) re += source[i++];
    } else {
      re += /[.+?^${}|[\]\\]/.test(ch) ? "\\" + ch : ch;
      i++;
    }
  }
  return { regex: new RegExp(`^${re}/?$`), names };
}
const rules = (list = []) => list.map((r) => ({ ...r, ...compile(r.source) }));
const redirects = rules(config.redirects);
const rewrites = rules(config.rewrites);
const headers = rules(config.headers);

function match(rule, pathname) {
  const m = rule.regex.exec(pathname);
  if (!m) return null;
  const params = {};
  rule.names.forEach((n, i) => (params[n] = m[i + 1] ?? ""));
  return params;
}
const fill = (dest, params) =>
  dest.replace(/:([A-Za-z_]\w*)\*?/g, (_, n) => params[n] ?? "").replace(/\$(\d+)/g, (_, n) => params[String(Number(n) - 1)] ?? "");

function staticFile(pathname) {
  let file = path.join(dir, decodeURIComponent(pathname));
  if (!file.startsWith(dir)) return null;
  try {
    if (fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
    return fs.statSync(file).isFile() ? file : null;
  } catch {
    return null;
  }
}

const etags = new Map();
function etagFor(file, stat) {
  const key = `${file}:${stat.mtimeMs}:${stat.size}`;
  if (!etags.has(key)) etags.set(key, `"${crypto.createHash("sha1").update(key).digest("base64url").slice(0, 20)}"`);
  return etags.get(key);
}

http
  .createServer((req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    let pathname = url.pathname;

    for (const rule of redirects) {
      const params = match(rule, pathname);
      if (!params) continue;
      const dest = new URL(fill(rule.destination, params), url);
      for (const [k, v] of url.searchParams) if (!dest.searchParams.has(k)) dest.searchParams.append(k, v);
      res.writeHead(rule.permanent === false ? 307 : 308, { Location: dest.pathname + dest.search });
      return res.end();
    }

    let file = staticFile(pathname);
    if (!file) {
      for (const rule of rewrites) {
        const params = match(rule, pathname);
        if (!params) continue;
        file = staticFile(fill(rule.destination, params));
        if (file) break;
      }
    }
    if (!file) {
      res.writeHead(404, { "Content-Type": "text/plain" });
      return res.end("Not found");
    }

    const stat = fs.statSync(file);
    const type = types[path.extname(file).toLowerCase()] || "application/octet-stream";
    const out = { "Content-Type": type, "Cache-Control": "public, max-age=0, must-revalidate", ETag: etagFor(file, stat) };
    for (const rule of headers) if (match(rule, pathname)) for (const h of rule.headers) out[h.key] = h.value;

    if (req.headers["if-none-match"] === out.ETag) {
      res.writeHead(304, out);
      return res.end();
    }

    const range = req.headers.range && /^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
    if (range) {
      const start = range[1] ? Number(range[1]) : stat.size - Number(range[2]);
      const end = range[1] && range[2] ? Math.min(Number(range[2]), stat.size - 1) : stat.size - 1;
      res.writeHead(206, { ...out, "Accept-Ranges": "bytes", "Content-Range": `bytes ${start}-${end}/${stat.size}`, "Content-Length": end - start + 1 });
      return fs.createReadStream(file, { start, end }).pipe(res);
    }

    out["Accept-Ranges"] = "bytes";
    if (compressible.test(type) && /\bgzip\b/.test(req.headers["accept-encoding"] || "")) {
      out["Content-Encoding"] = "gzip";
      out.Vary = "Accept-Encoding";
      res.writeHead(200, out);
      if (req.method === "HEAD") return res.end();
      return fs.createReadStream(file).pipe(zlib.createGzip({ level: 6 })).pipe(res);
    }
    res.writeHead(200, { ...out, "Content-Length": stat.size });
    if (req.method === "HEAD") return res.end();
    fs.createReadStream(file).pipe(res);
  })
  .listen(port, () => console.log(`Serving ${path.relative(root, dir) || "."} at http://localhost:${port}/`));
