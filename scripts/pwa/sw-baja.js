// ADR-026 §2.7: reemplazo de baja (kill switch) de public/sw.js. No se sirve: se copia ENCIMA de public/sw.js solo si los
// fundadores deciden retirar el service worker. Procedimiento completo en docs/TESTING.md, «PWA: baja y vuelta atrás».
// Sin manejador `fetch`: desde que se activa, ninguna navegación pasa por él. En `activate` borra SOLO las cachés del
// namespace propio (R1) y se da de baja a sí mismo. Borrar sw.js no basta: si responde 404, el navegador conserva el
// service worker instalado [V].
const PREFIX = "juntia-offline-";

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name.startsWith(PREFIX)).map((name) => caches.delete(name)));
    await self.registration.unregister();
  })());
});
