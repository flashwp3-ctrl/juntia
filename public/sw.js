// ADR-026 (decisión 50): service worker mínimo, escrito a mano. NO es un modo offline: las navegaciones van siempre a la
// red y, solo si la red falla, se muestra la página estática «Sin conexión». Nada de la app se sirve desde caché.
// Requisitos (ADR-026 §4) y sus pruebas en tests/sw.test.ts:
// R1  solo el namespace propio: la caché es `juntia-offline-<VERSION>` y `activate` borra solo las `juntia-offline-*` viejas.
// R2  solo navegaciones GET del mismo origen: lo demás (RSC, acciones, fetch, /_next/, imágenes, manifest) no se toca.
// R3  rutas sensibles excluidas por segmento, en su forma exacta y con subrutas (EXCLUDED).
// R4  la única escritura en Cache Storage es /offline.html: pública, sin credenciales, sin caché HTTP, sin seguir
//     redirecciones y validada antes de guardarla. Las respuestas de la red se devuelven sin copiarlas.
// R5  sin precarga de navegación.
// VERSION la escribe scripts/brand/generate-assets.mjs con el hash de offline.html: cambiar la página cambia la caché.
// Baja: scripts/pwa/sw-baja.js y el procedimiento de docs/adr/ADR-026-pwa-instalable-minima.md §2.7 (docs/TESTING.md, «PWA»).
const VERSION = "3804c845a017";
const PREFIX = "juntia-offline-";
const CACHE = PREFIX + VERSION;
const OFFLINE_URL = "/offline.html";
// Inventario de src/app (R3): Auth (/auth/confirm canjea el código PKCE), la API (exportación y Planes), la superficie interna,
// la invitación (lleva el token en la URL) y la contraseña nueva (sesión de recuperación). Primer segmento de la ruta.
const EXCLUDED = ["auth", "api", "interno", "invitacion", "nueva-contrasena"];

// El primer segmento NO VACÍO (`//auth/confirm` es `auth`), decodificado y cortado en su primera `/` (`/auth%2Fconfirm` es
// `auth`), en minúsculas: ante la duda, se excluye más, nunca menos.
function firstSegment(pathname) {
  const raw = pathname.split("/").find((part) => part !== "") || "";
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    decoded = raw;
  }
  return decoded.split("/")[0].toLowerCase();
}

function isExcluded(pathname) {
  return EXCLUDED.includes(firstSegment(pathname));
}

// La página offline esperada: del mismo origen, 200, sin redirección (una redirigida llega opaca con `manual`) y HTML.
function isExpectedOffline(response) {
  if (!response || response.type !== "basic" || response.status !== 200 || response.redirected) return false;
  const url = new URL(response.url);
  const type = response.headers.get("content-type") || "";
  return url.origin === self.location.origin && url.pathname === OFFLINE_URL && type.toLowerCase().startsWith("text/html");
}

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const request = new Request(OFFLINE_URL, { cache: "no-store", credentials: "omit", mode: "same-origin", redirect: "manual" });
    const response = await fetch(request);
    if (!isExpectedOffline(response)) throw new Error("La página offline no es la esperada: la instalación se cancela.");
    const cache = await caches.open(CACHE);
    await cache.put(OFFLINE_URL, response);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name.startsWith(PREFIX) && name !== CACHE).map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

async function offlinePage() {
  return (await caches.match(OFFLINE_URL, { cacheName: CACHE })) || Response.error();
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || request.mode !== "navigate") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || isExcluded(url.pathname)) return;
  event.respondWith(fetch(request).catch(() => offlinePage()));
});
