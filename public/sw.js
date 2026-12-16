const SHELL = "cp-shell-v2", API = "cp-api-v1";
self.addEventListener("install", (e) => { e.waitUntil(caches.open(SHELL).then((c) => c.addAll(["/", "/manifest.json", "/icon-192.png"])).then(() => self.skipWaiting())); });
// Removes the old shell cache (v1) so replaced icons are not served from it. The feed cache (API) is kept.
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== SHELL && k !== API).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const req = e.request; if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.startsWith("/api/corridors")) {            // network-first, fall back to last fetched feed
    e.respondWith(fetch(req).then((r) => { if (r.ok) { const c = r.clone(); caches.open(API).then((x) => x.put(req, c)); } return r; }).catch(() => caches.match(req)));
  } else if (req.mode === "navigate") {                       // app shell
    e.respondWith(fetch(req).catch(() => caches.match("/")));
  } else if (url.pathname.startsWith("/_next/static") || /\.(png|json|css|js)$/.test(url.pathname)) {   // static assets: cache-first
    e.respondWith(caches.match(req).then((h) => h || fetch(req).then((r) => { const c = r.clone(); caches.open(SHELL).then((x) => x.put(req, c)); return r; })));
  }
});
