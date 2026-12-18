const CACHE_NAME = 'otogaku-static-v2';
const PRECACHE_URLS = ['./', './index.html', './manifest.webmanifest', './icons/icon.svg'];

async function precacheShellAndAssets() {
  const cache = await caches.open(CACHE_NAME);
  await cache.addAll(PRECACHE_URLS);
  try {
    const res = await fetch('./index.html');
    if (res.ok) {
      const html = await res.text();
      const matches = Array.from(html.matchAll(/(?:src|href)="(\.\/assets\/[^"]+)"/g)).map(
        (m) => m[1]
      );
      if (matches.length > 0) {
        await cache.addAll(Array.from(new Set(matches)));
      }
    }
  } catch {
    // Offline during install; core shell is already cached
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(precacheShellAndAssets().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.location.origin)) return;

  event.respondWith(
    caches.match(req).then((cached) => {
      const fetchPromise = fetch(req)
        .then((res) => {
          if (res && res.status === 200 && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(async () => {
          if (cached) return cached;
          if (req.mode === 'navigate') {
            const fallback = await caches.match('./index.html');
            if (fallback) return fallback;
          }
          return new Response('Offline', { status: 503, statusText: 'Offline' });
        });
      return cached || fetchPromise;
    })
  );
});
