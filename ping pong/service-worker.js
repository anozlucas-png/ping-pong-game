const CACHE_NAME = 'pingpong-cache-v1';
const ASSETS = [
  './',
  './pinpong.html',
  './manifest.json',
  './icons/icon-192.svg',
  './icons/icon-512.svg'
];

self.addEventListener('install', event => {
	event.waitUntil(
		caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting())
	);
});

self.addEventListener('activate', event => {
	event.waitUntil(
		caches.keys().then(keys => Promise.all(
			keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))
		)).then(() => self.clients.claim())
	);
});

self.addEventListener('fetch', event => {
	const req = event.request;
	if (req.method !== 'GET') return;

	// Treat navigations (page loads) with network-first strategy
	if (req.mode === 'navigate' || (req.headers && req.headers.get('accept') && req.headers.get('accept').includes('text/html'))) {
		event.respondWith(
			fetch(req).then(resp => {
				// Put successful responses in cache for offline fallback
				if (resp && resp.status === 200 && req.url.startsWith(self.location.origin)) {
					const copy = resp.clone();
					caches.open(CACHE_NAME).then(cache => cache.put(req, copy));
				}
				return resp;
			}).catch(() => {
				return caches.match('./pinpong.html');
			})
		);
		return;
	}

	// For other resources, use cache-first then network
	event.respondWith(
		caches.match(req).then(cached => cached || fetch(req).then(resp => {
			if (resp && resp.status === 200 && req.url.startsWith(self.location.origin)) {
				const copy = resp.clone();
				caches.open(CACHE_NAME).then(cache => cache.put(req, copy));
			}
			return resp;
		}).catch(() => {
			// If resource not cached and network failed, attempt to serve app shell
			if (req.mode === 'navigate') return caches.match('./pinpong.html');
		}))
	);
});
