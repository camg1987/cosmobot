"use strict";
/* Service worker de CosmoBot: permite jugar sin conexión cuando el juego se sirve por http(s)
   (PWA / TWA de Android). En file:// o en un WebView con ficheros locales no se registra.

   Estrategia «stale-while-revalidate» para los ficheros del propio juego: responde al instante
   con la copia guardada y la actualiza en segundo plano. Al publicar una versión nueva, sube
   CACHE_VERSION para descartar la caché anterior. */

const CACHE_VERSION = "cosmobot-v5";
const PRECACHE = ["./", "./index.html", "./css/styles.css", "./manifest.json", "./icons/icon-192.png", "./icons/icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_VERSION).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.open(CACHE_VERSION).then((cache) =>
      cache.match(req).then((cached) => {
        const network = fetch(req)
          .then((res) => {
            if (res && res.ok) cache.put(req, res.clone());
            return res;
          })
          .catch(() => cached);
        return cached || network;
      })
    )
  );
});
