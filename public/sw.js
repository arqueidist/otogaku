const CACHE_VERSION = '__OTOGAKU_CACHE_VERSION__';
const CACHE_NAME = CACHE_VERSION.startsWith('__') ? 'otogaku-static-v7' : CACHE_VERSION;
const PRECACHE_URLS = ['./', './index.html', './manifest.webmanifest', './icons/icon.svg'];

async function loadPrecacheManifest() {
  const res = await fetch('./precache-manifest.json', { cache: 'no-cache' });
  if (!res.ok) throw new Error(`Precache manifest HTTP ${res.status}`);
  const list = await res.json();
  if (!Array.isArray(list) || !list.length) throw new Error('Precache manifest is empty');
  const valid = list.filter(
    (u) => typeof u === 'string' && u.startsWith('./') && !u.includes('://') && !u.startsWith('//')
  );
  if (!valid.length) throw new Error('Precache manifest has no valid local entries');
  return valid;
}

async function precacheShellAndAssets() {
  const manifestUrls = await loadPrecacheManifest();
  const cache = await caches.open(CACHE_NAME);
  // Atomically precache shell + every lazy chunk listed in precache-manifest.json.
  // Rejecting on failure leaves the previous Service Worker and complete cache intact.
  await cache.addAll([...new Set([...PRECACHE_URLS, ...manifestUrls])]);
}

self.addEventListener('install', (event) => {
  event.waitUntil(precacheShellAndAssets().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('otogaku-static-') && k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.location.origin)) return;

  // Network-First for HTML navigations so online refreshes always pick up new deployments immediately
  if (req.mode === 'navigate' || req.destination === 'document') {
    event.respondWith(
      fetch(req, { cache: 'no-cache' })
        .then((res) => {
          if (res && res.status === 200 && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy));
          }
          return res;
        })
        .catch(async () => {
          const cached = (await caches.match('./index.html')) || (await caches.match(req));
          return cached || new Response('Offline', { status: 503, statusText: 'Offline' });
        })
    );
    return;
  }

  // Stale-while-revalidate for static hashed assets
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
          return new Response('Offline', { status: 503, statusText: 'Offline' });
        });
      return cached || fetchPromise;
    })
  );
});
