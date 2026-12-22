const build = __BUILD_ID__
const prefix = 'dharmayudha-'
const cacheName = prefix + build
const scope = self.registration.scope
const shell = __SHELL__.map(path => new URL(path, scope).href)
const lazy = __LAZY__.map(path => new URL(path, scope).href)
const cacheable = new Set([...shell, ...lazy])

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(shell)))
})

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(key => key.startsWith(prefix) && key !== cacheName).map(key => caches.delete(key))))
    .then(() => self.clients.claim()))
})

self.addEventListener('fetch', event => {
  const { request } = event
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return
  const navigation = request.mode === 'navigate'
  if (!navigation && request.headers.has('range')) return
  if (!navigation && !cacheable.has(request.url)) return
  event.respondWith((async () => {
    const cache = await caches.open(cacheName)
    if (navigation) {
      // Keep HTML and hashed JS from the same build until the new worker takes over.
      const route = new URL(request.url)
      route.search = ''
      route.hash = ''
      if (route.href === scope) route.pathname += 'index.html'
      return await cache.match(route.href) ?? fetch(request)
    }
    const cached = await cache.match(request)
    if (cached) return cached
    const response = await fetch(request)
    if (response.ok) await cache.put(request, response.clone())
    return response
  })())
})

let offlineDownload
self.addEventListener('message', event => {
  if (event.data?.type !== 'prepare-offline' || !event.ports[0]) return
  const progress = event.ports[0]
  offlineDownload ??= (async () => {
    const cache = await caches.open(cacheName)
    for (let index = 0; index < lazy.length; index += 6) {
      await Promise.all(lazy.slice(index, index + 6).map(async url => {
        if (!await cache.match(url)) await cache.add(url)
      }))
    }
  })().finally(() => { offlineDownload = undefined })
  event.waitUntil(offlineDownload.then(
    () => progress.postMessage({ ready: true }),
    () => progress.postMessage({ ready: false }),
  ))
})
