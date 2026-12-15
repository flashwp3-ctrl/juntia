// ADR-026 (decisión 50): ayudas de Playwright para la PWA. Los proyectos bloquean el service worker (playwright.config.ts);
// los casos de la PWA lo permiten en su propio contexto. Ninguna espera fija: se espera a que el service worker controle la
// página (ADR-011 §6, regla 4).
import { readFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";

export const OFFLINE_HTML = readFileSync("public/offline.html", "utf8");
export const SW_CACHE = `juntia-offline-${readFileSync("public/sw.js", "utf8").match(/const VERSION = "([0-9a-f]+)";/)![1]}`;

/** Espera a que /sw.js esté activo y controle la página (después de `clients.claim()`). */
export async function waitForServiceWorker(page: Page) {
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller?.scriptURL ?? null), { message: "el service worker controla la página" })
    .toMatch(/\/sw\.js$/);
}

/** Todo Cache Storage del origen: cada caché con las rutas que guarda. Solo abre las cachés que ya existen. */
export function cacheStorage(page: Page) {
  return page.evaluate(async () => {
    const result: Record<string, string[]> = {};
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      result[name] = (await cache.keys()).map((request) => new URL(request.url).pathname + new URL(request.url).search);
    }
    return result;
  });
}

/** El cuerpo de la página offline guardada. */
export function cachedOfflineBody(page: Page) {
  return page.evaluate(async (name) => {
    const response = await caches.match("/offline.html", { cacheName: name });
    return response ? response.text() : null;
  }, SW_CACHE);
}
