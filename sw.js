const revision = 'c48X+UQiZC07Y7kj2YqjFlLJ0TbPCM87DWqjWgXqnss='
const assets = {
  "./": "sha256-VxSv/Qz969m58FsbyezZiCs7y1/ZLvYJT4gH41bGjbg=",
  "./manifest.webmanifest": "sha256-ecvnxR6L6+1cmppJ92BBYpZSmFO4VgL//qxJMCDky+g=",
  "./icon.svg": "sha256-avARapyLkVxoyZ5zSWmFVg5jm9aN4Htl9IfUSEoYGt0=",
  "./icon-167.png": "sha256-XIH8MeEmI7Q0lkXKxzXSFa5Wu7TuLCKTKuRC3FkLq9g=",
  "./icon-180.png": "sha256-XzFXlDSYxOjSTJOuV+8tuyIpN8tOsPOVTTsU9CLSaN8=",
  "./icon-192.png": "sha256-Nu34+f6mcG4lOVwIlTZdLsUdrDqMfayxucYetzUmLYI=",
  "./icon-512.png": "sha256-Txnwj3HZz2d6OaUgDh/0HyyGkl/CyVxoBLjuXUS9XKY=",
  "./icon-maskable.png": "sha256-S4e+V37n3klTTfKF7wDa1utZkvIH4bjJljj/+rP6Ucs="
}
// build.mjs prepends revision and assets. Cache Storage is shared by every
// app on the origin, including other copies of Gobble under different paths.
const root = self.registration.scope
const prefix = 'gobble:' + root + ':'
const cacheName = prefix + revision
const index = new URL('index.html', root).href
const urls = new Set(
  Object.keys(assets).map((path) => new URL(path, root).href),
)

async function precache() {
  const cache = await caches.open(cacheName)
  // addAll commits atomically. A stale CDN response or a partial upload
  // fails integrity checking and leaves the previous worker in charge.
  await cache.addAll(
    Object.entries(assets).map(
      ([path, integrity]) =>
        new Request(new URL(path, root), { cache: 'reload', integrity }),
    ),
  )
}

self.addEventListener('install', (event) => {
  // The game is one self-contained HTML file. Activate only after every
  // asset verifies, so the next launch gets the update even with a suspended
  // window. Existing games continue running their original code in memory.
  event.waitUntil(precache().then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith(prefix) && name !== cacheName)
          await caches.delete(name)
      }
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return
  const url = new URL(event.request.url)
  url.search = ''
  url.hash = ''
  const key = url.href === index ? root : url.href
  if (!urls.has(key)) return

  const hit = caches.match(key, { cacheName, ignoreVary: true })
  event.respondWith(hit.then((response) => response || fetch(event.request)))
  // Restore offline play after storage eviction without delaying the game.
  if (key === root) {
    event.waitUntil(hit.then((response) => response || precache()))
  }
})
