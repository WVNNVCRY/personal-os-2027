// Build-time placeholders are replaced by vite.config.js.
const PREFIX = __CACHE_PREFIX__;
const CACHE = PREFIX + __BUILD_VERSION__;
const PRECACHE = __PRECACHE__;
const scope = new URL('./', self.location.href);
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)));
  self.skipWaiting();
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(PREFIX) && key !== CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (
    event.request.method !== 'GET' ||
    url.origin !== scope.origin ||
    !url.pathname.startsWith(scope.pathname)
  )
    return;
  event.respondWith(
    fetch(event.request)
      .then(async (response) => {
        if (response.ok) {
          const cache = await caches.open(CACHE);
          await cache.put(event.request, response.clone());
        }
        return response;
      })
      .catch(async () => {
        const cache = await caches.open(CACHE);
        return (
          // The app shell is public and same-origin. Precache requests and
          // module requests can carry different Origin headers (Vary: Origin).
          (await cache.match(event.request, { ignoreVary: true })) ||
          (event.request.mode === 'navigate' &&
            (await cache.match(new URL('index.html', scope)))) ||
          Response.error()
        );
      }),
  );
});
