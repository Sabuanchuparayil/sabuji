/* PWA: cache only static assets; all app routes use network. */
const CACHE = "sabuji-pwa-v1";
const PRECACHE = ["/manifest.json", "/sabuji-icon.png", "/sabuji-icon-192.png", "/sabuji-icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
  const path = new URL(request.url).pathname;
  if (path === "/manifest.json" || path.endsWith("sabuji-icon.png") || path.endsWith("/favicon.ico")) {
    event.respondWith(
      caches.match(request).then(
        (hit) => hit || fetch(request).then((res) => {
          const copy = res.clone();
          if (res.ok) {
            void caches.open(CACHE).then((c) => c.put(request, copy));
          }
          return res;
        })
      )
    );
  }
});
