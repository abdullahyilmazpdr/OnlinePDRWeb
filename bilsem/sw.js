/* ============================================================
   BİLSEM Zeka Akademisi — Offline-First PWA Service Worker
   ============================================================ */
const CACHE_NAME = 'bilsem-akademi-v9';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/style.css',
  './js/config.js',
  './js/legal.js',
  './js/storage.js',
  './js/cloud.js',
  './js/audio.js',
  './js/svg-lib.js',
  './js/generators/spatial.js',
  './js/generators/logic.js',
  './js/generators/visual.js',
  './js/generators/attention.js',
  './js/generators/advanced.js',
  './js/generators/meb-patterns.js',
  './js/generators/exam-upgrades.js',
  './js/engine.js',
  './js/app.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  if (
    req.url.includes('script.google.com') ||
    req.url.includes('googleusercontent.com') ||
    req.url.includes('googletagmanager.com') ||
    req.url.includes('google-analytics.com') ||
    req.url.includes('googlesyndication.com') ||
    req.url.includes('doubleclick.net') ||
    req.url.includes('cloudflareinsights.com')
  ) {
    return;
  }

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req).then((cached) => cached || caches.match('./index.html')))
  );
});
