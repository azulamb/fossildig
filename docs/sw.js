// Increment this version whenever the offline game files change.
const CACHE_PREFIX = 'fossildig:' + self.registration.scope + ':';
const VERSION = 29;
const CACHE_NAME = CACHE_PREFIX + 'v' + VERSION;
const ROOT = self.registration.scope;
const INDEX = new URL('index.html', ROOT).href;
const PRECACHE_URLS = [
  './',
  'index.html',
  'game.js',
  'pwa.js',
  'manifest.webmanifest',
  'assets/icon-32.png',
  'assets/icon-180.png',
  'assets/icon-192.png',
  'assets/icon-512.png',
  'assets/ogp.png'
].map(path => new URL(path, ROOT).href);
const ASSETS = new Set(PRECACHE_URLS);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(PRECACHE_URLS.map(url => new Request(url, {cache: 'reload'})));
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

// Keep the installed game shell consistent until an update is accepted.
async function cachedFirst(request, cacheKey) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(cacheKey);
  return cached || fetch(request);
}

self.addEventListener('message', event => {
  if (event.data?.type === 'GET_VERSION') {
    event.ports[0]?.postMessage({version: VERSION});
  } else if (event.data?.type === 'APPLY_UPDATE') {
    event.waitUntil(self.skipWaiting());
  }
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') {
    return;
  }
  const url = new URL(request.url);
  url.search = '';
  url.hash = '';
  const key = url.href;
  if (!ASSETS.has(key)) {
    return;
  }
  if (request.mode === 'navigate') {
    if (key === ROOT || key === INDEX) {
      event.respondWith(cachedFirst(request, ROOT));
    }
    return;
  }
  event.respondWith(cachedFirst(request, key));
});
