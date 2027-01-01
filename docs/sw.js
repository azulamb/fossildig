// Increment this version whenever the offline game files change.
const CACHE_PREFIX = 'fossildig:' + self.registration.scope + ':';
const CACHE_NAME = CACHE_PREFIX + 'v28';
const ROOT = self.registration.scope;
const INDEX = new URL('index.html', ROOT).href;
const PRECACHE_URLS = [
  './',
  'index.html',
  'game.js',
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
    await self.skipWaiting();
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

async function networkFirst(request, cacheKey) {
  try {
    const response = await fetch(request);
    if (response.status < 500) {
      return response;
    }
    const cache = await caches.open(CACHE_NAME);
    return (await cache.match(cacheKey)) || response;
  } catch (error) {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(cacheKey);
    if (cached) {
      return cached;
    }
    throw error;
  }
}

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
      event.respondWith(networkFirst(request, ROOT));
    }
    return;
  }
  event.respondWith(networkFirst(request, key));
});
