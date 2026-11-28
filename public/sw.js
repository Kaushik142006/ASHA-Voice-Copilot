/* Only the ASHA shell and static assets are cached. Never cache clinical API responses. */
const CACHE = "asha-field-shell-v3";
const ASHA = "/asha";
const allowed = (url) =>
  url.origin === self.location.origin &&
  (url.pathname.startsWith("/_next/static/") ||
    ["/asha", "/manifest.json", "/icon.svg"].includes(url.pathname));
async function cacheShell() {
  const cache = await caches.open(CACHE);
  const response = await fetch(ASHA, { cache: "reload" });
  if (!response.ok) throw new Error("ASHA shell unavailable");
  await cache.put(ASHA, response.clone());
  const html = await response.text();
  const assets = [...html.matchAll(/(?:src|href)="([^" ]+)"/g)]
    .map((m) => new URL(m[1], self.location.origin))
    .filter((url) => allowed(url) && url.pathname.startsWith("/_next/static/"));
  await Promise.allSettled(assets.map((url) => cache.add(url.href)));
}
self.addEventListener("install", (event) => {
  event.waitUntil(cacheShell().then(() => self.skipWaiting()));
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("asha-") && k !== CACHE)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});
self.addEventListener("message", (event) => {
  if (event.data?.type !== "CACHE_ASSETS" || !Array.isArray(event.data.urls))
    return;
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      Promise.allSettled(
        event.data.urls
          .slice(0, 100)
          .map((value) => new URL(value, self.location.origin))
          .filter(allowed)
          .map((url) => cache.add(url.href)),
      ),
    ),
  );
});
self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (
    request.method !== "GET" ||
    url.origin !== self.location.origin ||
    url.pathname.startsWith("/api/")
  )
    return;
  if (request.mode === "navigate" && ["/", "/asha"].includes(url.pathname)) {
    event.respondWith(
      fetch(request)
        .then(async (response) => {
          if (response.ok) {
            const cache = await caches.open(CACHE);
            await cache.put(ASHA, response.clone());
          }
          return response;
        })
        .catch(async () => (await caches.match(ASHA)) || Response.error()),
    );
    return;
  }
  if (
    url.pathname.startsWith("/_next/static/") ||
    ["/manifest.json", "/icon.svg"].includes(url.pathname)
  )
    event.respondWith(
      caches.match(request).then(
        (hit) =>
          hit ||
          fetch(request).then(async (response) => {
            if (response.ok) {
              const cache = await caches.open(CACHE);
              await cache.put(request, response.clone());
            }
            return response;
          }),
      ),
    );
});
