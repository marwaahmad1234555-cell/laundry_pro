const CACHE_NAME = "white-laundry-customer-v1";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./customer.html",
  "./manifest-customer.json",
  "./logo"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.allSettled(
          CORE_ASSETS.map((asset) => cache.add(asset).catch(() => null))
        )
      )
      .then(() => self.skipWaiting())
      .catch(() => {})
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key).catch(() => false))
        )
      )
      .then(() => self.clients.claim())
      .catch(() => {})
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;

  if (request.method !== "GET") {
    return;
  }

  const url = new URL(request.url);

  // عدم تخزين طلبات Firebase أو نقاط النهاية الخارجية الديناميكية في الكاش
  if (url.hostname.includes("firebaseio.com") || url.hostname.includes("firebasedatabase.app")) {
    return;
  }

  // للطلبات من نفس الأصل (Same-Origin): استراتيجية Network First مع Fallback إلى الكاش
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.ok) {
            const copy = networkResponse.clone();
            caches
              .open(CACHE_NAME)
              .then((cache) => cache.put(request, copy).catch(() => {}))
              .catch(() => {});
          }
          return networkResponse;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) return cached;
          if (request.mode === "navigate") {
            return (await caches.match("./index.html")) || (await caches.match("./customer.html"));
          }
          return new Response("", { status: 503, statusText: "Service Unavailable" });
        })
    );
  }
});