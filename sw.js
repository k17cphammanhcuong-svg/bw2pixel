/* Đảo Thần Thoại (bw2pixel) — PWA Service Worker */
const CACHE_NAME = "bw2pixel-cache-v37";
const CORE_SHELL = ["./index.html", "./style.css", "./manifest.json"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_SHELL).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.map((key) => {
            if (key !== CACHE_NAME) return caches.delete(key);
            return Promise.resolve();
          })
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (!req || req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const pathname = url.pathname || "";

  // 1. Cache-first cho thư mục assets/ (sprite sheet PNG nặng, âm thanh, ảnh) để mở lại tức thì
  if (pathname.includes("/assets/")) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req)
          .then((networkRes) => {
            if (networkRes && networkRes.ok) {
              const copy = networkRes.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
            }
            return networkRes;
          })
          .catch(() =>
            caches
              .match(req, { ignoreSearch: true })
              .then((fallback) => fallback || new Response("", { status: 503, statusText: "Offline" }))
          );
      })
    );
    return;
  }

  // 2. Network-first (fallback cache khi mất mạng) cho index.html, style.css và js/
  const isCodeOrShell =
    req.mode === "navigate" ||
    pathname === "/" ||
    pathname.endsWith("/index.html") ||
    pathname.endsWith(".html") ||
    pathname.endsWith(".css") ||
    pathname.includes("/js/") ||
    pathname.endsWith(".js");

  if (isCodeOrShell) {
    event.respondWith(
      fetch(req)
        .then((networkRes) => {
          if (networkRes && networkRes.ok) {
            const copy = networkRes.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return networkRes;
        })
        .catch(() =>
          caches.match(req).then((cached) => {
            if (cached) return cached;
            return caches.match(req, { ignoreSearch: true }).then((looseCached) => {
              if (looseCached) return looseCached;
              if (req.mode === "navigate") {
                return caches
                  .match("./index.html")
                  .then((fallback) => fallback || caches.match("/"))
                  .then((doc) => doc || new Response("Offline", { status: 503, statusText: "Offline" }));
              }
              return new Response("", { status: 503, statusText: "Offline" });
            });
          })
        )
    );
  }
});
