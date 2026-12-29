/**
 * Królestwo Leny v11.00 — Service Worker PWA/TWA (Supercell 2.5D + 3D + 33 Gry Offline)
 * Cache-First dla Three.js i assets/img/* + Network-First dla kodu aplikacji
 */

const CACHE_NAME = 'krolestwo-leny-v1100';
const PRECACHE_URLS = [
  './',
  './index.html',
  './styles.css',
  './brawl_ui.css',
  './brawl_theme.css',
  './app.js',
  './manifest.json',
  './lib/three.module.min.js',
  './assets/img/stage_portal.png',
  './assets/img/lena_idle.png',
  './assets/img/lena_happy.png',
  './assets/img/lena_victory.png',
  './assets/img/mruczek_idle.png'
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

  if (url.pathname.endsWith('/lib/three.module.min.js') || url.pathname.includes('/assets/img/')) {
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
