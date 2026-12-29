/**
 * Królestwo Leny v8.00 — Service Worker PWA/TWA (Offline 3D + 33 Gry)
 * Krok 10 | Cache-First dla lokalnego Three.js + Network-First dla całej aplikacji
 */

const CACHE_NAME = 'krolestwo-leny-v800';
const PRECACHE_URLS = [
  './',
  './index.html',
  './styles.css',
  './brawl_ui.css',
  './app.js',
  './manifest.json',
  './lib/three.module.min.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.allSettled(PRECACHE_URLS.map((u) => cache.add(u))))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // Lokalny silnik 3D (stała wersja r169): Cache-First -> błyskawiczny start 100% offline!
  if (url.pathname.endsWith('/lib/three.module.min.js')) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => {});
          }
          return res;
        });
      })
    );
    return;
  }

  // Cała aplikacja (HTML/CSS/ES Modules): Network-First z bezpiecznym fallbackiem offline
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});
