/* Service worker: fresh build from the network whenever it's online, cached copy only as a fallback. */
const CACHE = 'daftar-v4';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon-180.png',
  './icons/favicon-32.png'
];

// Anything that carries the app's code or layout goes to the network first.
function isNetworkFirst(req, url) {
  if (req.mode === 'navigate') return true;
  const p = url.pathname;
  return p.endsWith('/') || p.endsWith('/index.html') ||
         p.endsWith('/app.js') || p.endsWith('/styles.css');
}

function cachePut(req, res) {
  if (!res || !res.ok || res.type === 'opaque') return;
  const copy = res.clone();
  caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
}

// Offline navigation: the app lives at the scope root, so a deep link goes back there
// and its relative ./app.js and ./styles.css still resolve.
function offlinePage(url) {
  const scope = new URL(self.registration.scope);
  const atRoot = url.pathname === scope.pathname || url.pathname === scope.pathname + 'index.html';
  if (!atRoot) return Promise.resolve(Response.redirect(scope.href, 302));
  return caches.match('./index.html', { ignoreSearch: true })
    .then(hit => hit || caches.match('./', { ignoreSearch: true }));
}

function networkFirst(req, url) {
  return fetch(req).then(res => {
    cachePut(req, res);
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true }).then(hit => {
    if (hit) return hit;
    if (req.mode === 'navigate') return offlinePage(url);
    return new Response('', { status: 504, statusText: 'offline' });
  }));
}

function cacheFirst(req) {
  return caches.match(req, { ignoreSearch: true }).then(hit => {
    if (hit) return hit;
    return fetch(req).then(res => {
      cachePut(req, res);
      return res;
    });
  });
}

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  event.respondWith(isNetworkFirst(req, url) ? networkFirst(req, url) : cacheFirst(req));
});
