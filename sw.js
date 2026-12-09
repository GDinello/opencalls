// Network-first: online the app always shows the latest version; offline it shows the last one saved.
const CACHE = "open-calls-v2";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith((async () => {
    try {
      const r = await fetch(e.request, { cache: "no-store" });
      if (r.ok) (await caches.open(CACHE)).put(e.request, r.clone());
      return r;
    } catch (err) {
      return (await caches.match(e.request, { ignoreSearch: true })) || Response.error();
    }
  })());
});
