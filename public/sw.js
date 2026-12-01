/* The worker scope is / locally and /<repo>/ on GitHub Pages. */
const CACHE = 'stylometry-shell-v2'
const root = new URL('./', self.location.href)

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE)
    const shell = await fetch(root, { cache: 'reload' })
    if (!shell.ok) throw new Error('Application shell unavailable')
    const html = await shell.clone().text()
    await cache.put(root, shell)
    const assets = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)]
      .map((match) => new URL(match[1], root))
      .filter((url) => url.origin === root.origin)
    await cache.addAll([...assets, new URL('manifest.webmanifest', root), new URL('icons/icon-192.png', root), new URL('icons/icon-512.png', root)])
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    await Promise.all((await caches.keys()).filter((key) => key.startsWith('stylometry-shell-') && key !== CACHE).map((key) => caches.delete(key)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== root.origin || !url.pathname.startsWith(root.pathname) || url.pathname.startsWith(`${root.pathname}api/`) || url.pathname.startsWith(`${root.pathname}s3/`)) return
  if (request.headers.has('range')) return

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).then(async (response) => {
      if (response.ok) await (await caches.open(CACHE)).put(root, response.clone())
      return response
    }).catch(async () => (await caches.match(root)) || Response.error()))
    return
  }

  event.respondWith(caches.match(request).then((cached) => cached || fetch(request).then((response) => {
    if (response.status === 200 && response.type === 'basic') {
      const copy = response.clone()
      event.waitUntil(caches.open(CACHE).then((cache) => cache.put(request, copy)))
    }
    return response
  })))
})
