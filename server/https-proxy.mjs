import { createServer } from 'node:https'
import { request as httpRequest } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { createReadStream } from 'node:fs'
import { resolve, extname, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = fileURLToPath(new URL('.', import.meta.url))
const dist = resolve(here, '../dist')
const certDir = resolve(here, '../certs')
const port = Number(process.env.HTTPS_PORT || 3443)
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.mp4': 'video/mp4', '.ico': 'image/x-icon' }

async function serve(req, res, pathname) {
  let target = resolve(dist, `.${pathname}`)
  if (target !== dist && !target.startsWith(dist + sep)) { res.writeHead(403).end(); return }
  try {
    if (!(await stat(target)).isFile()) target = resolve(dist, 'index.html')
  } catch {
    if (extname(target)) { res.writeHead(404).end(); return }
    target = resolve(dist, 'index.html')
  }
  const size = (await stat(target)).size
  const headers = { 'Content-Type': types[extname(target)] || 'application/octet-stream', 'Cache-Control': target.endsWith('index.html') || target.endsWith('sw.js') ? 'no-cache' : 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff', 'Accept-Ranges': 'bytes' }
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '')
  if (range) {
    const suffix = !range[1] && range[2] ? Number(range[2]) : null
    const start = suffix !== null ? Math.max(0, size - suffix) : Number(range[1])
    const end = suffix !== null ? size - 1 : range[2] ? Math.min(Number(range[2]), size - 1) : size - 1
    if (start >= size || start > end || !Number.isSafeInteger(start) || !Number.isSafeInteger(end)) { res.writeHead(416, { 'Content-Range': `bytes */${size}` }).end(); return }
    res.writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': end - start + 1 })
    if (req.method === 'HEAD') { res.end(); return }
    createReadStream(target, { start, end }).pipe(res)
    return
  }
  res.writeHead(200, { ...headers, 'Content-Length': size })
  if (req.method === 'HEAD') { res.end(); return }
  createReadStream(target).pipe(res)
}

function proxy(req, res, port, pathname) {
  const upstream = httpRequest({ hostname: '127.0.0.1', port, path: pathname, method: req.method, headers: { ...req.headers, host: `127.0.0.1:${port}` }, timeout: 30000 }, (response) => {
    res.writeHead(response.statusCode || 502, response.headers)
    response.pipe(res)
  })
  upstream.on('timeout', () => upstream.destroy(new Error('Upstream timeout')))
  upstream.on('error', () => { if (!res.headersSent) res.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Сервис недоступен') })
  req.pipe(upstream)
}

const server = createServer({ key: await readFile(resolve(certDir, 'server.key')), cert: await readFile(resolve(certDir, 'server.crt')) }, (req, res) => {
  let pathname
  try { pathname = decodeURIComponent(new URL(req.url || '/', 'https://localhost').pathname) } catch { res.writeHead(400).end(); return }
  if (pathname.startsWith('/api/')) return proxy(req, res, 8080, req.url)
  if (pathname.startsWith('/s3/')) return proxy(req, res, 9000, req.url.replace(/^\/s3/, ''))
  if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405).end(); return }
  void serve(req, res, pathname).catch(() => { if (!res.headersSent) res.writeHead(500); res.end() })
})

server.listen(port, '0.0.0.0', () => console.log(`HTTPS proxy: https://localhost:${port} (local network: https://<laptop-ip>:${port})`))
