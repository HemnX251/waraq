// Network first, cache as fallback: the app shell and imported books keep working offline.
const CACHE = 'waraq-v3';
const SHELL = ['/', '/styles.css', '/icon.svg', '/manifest.webmanifest',
  ...['app', 'reader', 'store', 'time', 'tracker', 'zip', 'dom', 'opds', 'catalogs'].map((n) => `/js/${n}.js`),
  ...['index', 'http', 'mangadex', 'gutenberg', 'local', 'text'].map((n) => `/js/sources/${n}.js`)];

self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL))));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname === '/proxy') return;
  e.respondWith(fetch(e.request).then((res) => {
    if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy))); }
    return res;
  }).catch(async () => (await caches.match(e.request)) || Response.error()));
});
