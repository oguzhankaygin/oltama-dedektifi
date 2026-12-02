const PREFIX = 'oltama-dedektifi-';
const CACHE = PREFIX + 'v2';
const FILES = [
  './', './index.html', './style.css', './app.js', './sw.js', './.nojekyll',
  './lib/links.js', './lib/analyze.js', './lib/claude.js', './lib/exercises.js',
  './lib/json-response.js', './lib/senaryo.js',
  './manifest.webmanifest', './ikon.svg'
];
const PNGS = ['./ikon-192.png', './ikon-512.png'];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(FILES);
    await Promise.all(PNGS.map(path => cache.add(path).catch(() => {})));
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(PREFIX) && name !== CACHE)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const response = await fetch(request);
      if (response.ok) await cache.put(request, response.clone()).catch(() => {});
      return response;
    } catch {
      return await cache.match(request, { ignoreSearch: true }) ?? Response.error();
    }
  })());
});
