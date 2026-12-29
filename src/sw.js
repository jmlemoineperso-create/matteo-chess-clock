/* Service worker : toute l'application est mise en cache à l'installation. */
const CACHE = 'matteo-clock-__VERSION__'
const FILES = __FILES__

self.addEventListener('install', (event) => {
  // Pas de skipWaiting : une mise à jour ne doit jamais interrompre une partie.
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k.startsWith('matteo-clock-') && k !== CACHE).map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('message', (event) => {
  if (event.data === 'activate') self.skipWaiting()
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE)
      const key = request.mode === 'navigate' ? './' : request
      // ignoreVary : certains serveurs ajoutent « Vary: Origin », qui empêcherait de retrouver les fichiers.
      const hit = await cache.match(key, { ignoreSearch: true, ignoreVary: true })
      return hit ?? fetch(request)
    })(),
  )
})
