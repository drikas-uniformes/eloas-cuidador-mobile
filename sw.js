const CACHE_NAME = 'eloas-care-mobile-v2';
const ASSETS = ['./', './index.html', './css/app.css', './js/app.js', './manifest.json'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE_NAME).then(c => c.addAll(ASSETS))));
self.addEventListener('fetch', e => e.respondWith(caches.match(e.request).then(r => r || fetch(e.request))));
