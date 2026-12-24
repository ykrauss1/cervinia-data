// The תרגומון's service worker: only what makes it installable as its own app.
// Everything goes to the network as usual; the page itself is kept for a cold start offline.
self.addEventListener('install', function (e) { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.indexOf('/targumon/') !== 0) return;
  e.respondWith(fetch(e.request).then(function (r) {
    var c = r.clone(); caches.open('targumon-1').then(function (k) { k.put(e.request, c); }); return r;
  }).catch(function () { return caches.match(e.request); }));
});
