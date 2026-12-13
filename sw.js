// ColonyAI offline support: the app itself is fetched fresh when online and served from the cache
// when offline; the AI library and fonts are cached on first use (the AI model files are cached by
// Transformers.js itself).
const SHELL = 'colonyai-shell-v1', EXT = 'colonyai-ext-v1';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png'];
const EXT_HOSTS = ['cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('colonyai-') && k !== SHELL && k !== EXT).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    // network first, so a new version shows at once; the cache when offline
    e.respondWith(fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(SHELL).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true })
      .then((r) => r || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error()))));
    return;
  }
  if (EXT_HOSTS.includes(url.hostname)) {
    // versioned library files and fonts: cache first; fetched with CORS so the cached copy is usable
    e.respondWith(caches.match(req.url).then((hit) => hit || fetch(req.url, { mode: 'cors', credentials: 'omit' }).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(EXT).then((c) => c.put(req.url, copy)); }
      return res;
    })));
  }
});
