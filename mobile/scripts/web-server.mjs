import { createReadStream } from "node:fs"
import { stat } from "node:fs/promises"
import { createServer, request } from "node:http"
import { extname, join, normalize } from "node:path"
import { fileURLToPath } from "node:url"

const root = fileURLToPath(new URL("../dist-web/", import.meta.url))
const port = Number(process.env.PORT ?? 8090)
const api = { hostname: "127.0.0.1", port: 3100 }
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ttf": "font/ttf",
  ".mp3": "audio/mpeg",
  ".ico": "image/x-icon",
}

function proxy(req, res) {
  const upstream = request(
    {
      ...api,
      method: req.method,
      path: req.url,
      headers: { ...req.headers, host: "localhost:3100", origin: "http://localhost:3100" },
    },
    (reply) => {
      res.writeHead(reply.statusCode ?? 502, reply.headers)
      reply.pipe(res)
    },
  )
  upstream.on("error", () => {
    if (!res.headersSent) res.writeHead(502, { "Content-Type": "application/json" })
    res.end('{"error":"Start the test stack first."}')
  })
  res.on("close", () => upstream.destroy())
  req.pipe(upstream)
}

createServer(async (req, res) => {
  const { pathname } = new URL(req.url ?? "/", "http://localhost")
  if (pathname.startsWith("/api/")) return proxy(req, res)
  let file = join(root, normalize(decodeURIComponent(pathname)))
  const info = file.startsWith(root) ? await stat(file).catch(() => undefined) : undefined
  if (!info?.isFile()) file = join(root, "index.html")
  res.writeHead(200, {
    "Content-Type": types[extname(file)] ?? "application/octet-stream",
    "Cache-Control": "no-store",
  })
  createReadStream(file).pipe(res)
}).listen(port, "127.0.0.1", () => console.log("Sorami test app: http://localhost:" + port))
