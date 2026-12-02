/* Showroom scan: lets the app open when there is no connection.
   Upload this file to GitHub next to index.html. It keeps a copy of the page (and of the scanner's program files) in
   the browser. The page is always fetched fresh when there is a connection, so a new index.html arrives as before;
   the copy is only used when the network does not answer within a few seconds. It never touches the quotations:
   requests to the Google Sheet pass straight through. */
var CACHE = 'showroom-scan-v1';
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.add(new Request('./', { cache: 'reload' })); }).catch(function () { /* first visit offline: nothing to keep yet */ }));
  self.skipWaiting();
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) { return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
function fresh(request, wait) {
  return new Promise(function (resolve, reject) {
    var done = false, timer = setTimeout(function () { if (!done) { done = true; reject(new Error('slow')); } }, wait);
    fetch(request).then(function (r) { if (!done) { done = true; clearTimeout(timer); resolve(r); } }, function (e) { if (!done) { done = true; clearTimeout(timer); reject(e); } });
  });
}
self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;                                      /* saving and loading quotations: not ours */
  if (url.origin === self.location.origin && (req.mode === 'navigate' || url.pathname === new URL('./', self.location).pathname || /index\.html$/.test(url.pathname))) {
    /* the page itself: the network first, the kept copy when the network is down or too slow */
    e.respondWith(fresh(req, 5000).then(function (r) {
      if (r && r.ok) { var copy = r.clone(); caches.open(CACHE).then(function (c) { c.put('./', copy); }); }
      return r;
    }).catch(function () { return caches.open(CACHE).then(function (c) { return c.match('./'); }).then(function (r) { return r || Response.error(); }); }));
    return;
  }
  if (url.hostname === 'cdn.jsdelivr.net' || url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    /* program files and fonts with a fixed version: the kept copy first */
    e.respondWith(caches.open(CACHE).then(function (c) {
      return c.match(req).then(function (hit) {
        return hit || fetch(req).then(function (r) { if (r && (r.ok || r.type === 'opaque')) c.put(req, r.clone()); return r; });
      });
    }));
  }
});
