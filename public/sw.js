const CACHE = "alkitab-melayu-shell-v20";
const SHELL = ["/", "/AMLog.png", "/site-ui.js", "/ruangan.js", "/ruangan.css", "/docx-fill.js", "/cross-cursor.png", "/manifest.webmanifest", "/icon-192.png", "/icon-512.png", "/icon-180.png", "/icon-maskable-512.png", "/chrome-logo.svg"];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith("alkitab-melayu-shell-") && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;
  const navigation = request.mode === "navigate";
  if (!navigation && !SHELL.includes(url.pathname)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const response = await fetch(request);
      if (response.ok) await cache.put(navigation ? "/" : request, response.clone());
      return response;
    } catch {
      return await cache.match(navigation ? "/" : request) || Response.error();
    }
  })());
});
