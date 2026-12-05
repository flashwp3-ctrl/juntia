// ADR-020 (caché de cliente del router, `experimental.staleTimes.dynamic: 30`). Utilidades de las pruebas que fijan lo que
// gana y sus garantías, repartidas en las specs 1–3 (revisión del PR #144, F144-1): annotate (vuelta sin servidor y escritura
// propia), access-account (sesión, cuenta y pareja) y couple-settle (Yo → Nosotros y lo que anota la pareja).
import type { BrowserContext, Page } from "@playwright/test";

/** Lo que vive la caché de una pantalla dinámica ya vista (next.config.ts). */
export const ROUTER_CACHE_MS = 30_000;

/**
 * Peticiones RSC de **navegación** (no las de prefetch), desde ahora: si una vuelta pasó por el servidor. Devuelve la lista
 * viva; `since()` da una marca para contar solo las de después.
 */
export function navigationRequests(page: Page) {
  const seen: string[] = [];
  page.on("request", (request) => {
    const headers = request.headers();
    if (headers["rsc"] === "1" && !headers["next-router-prefetch"] && !headers["next-router-segment-prefetch"]) seen.push(new URL(request.url()).pathname);
  });
  return { all: seen, since: () => { const from = seen.length; return () => seen.slice(from); } };
}

/**
 * Desde antes de cualquier clic, en cada cambio del DOM: cuántas veces algún cuadro de `<main>` tuvo `aria-busy` (Skeleton) y
 * qué marcadores privados aparecieron en `<main>`, **con el contexto que la interfaz decía en ese cuadro**
 * (`<html data-context>`, que el selector escribe al elegir) o, si la prueba marcó una fase (`markPhase`), con esa fase. Un
 * registro `me:…` es legítimo; uno `us:…` o de una fase posterior es una fuga. Un marcador presente en el DOM pero **no
 * visible** (CSS lo oculta: `html[data-context="us"] [data-context-view="me"] { display: none }`, globals.css) se registra
 * aparte, como `contexto:oculto:marcador`, para informarlo sin confundirlo con lo que se ve. Nada se borra: se lee todo al
 * final. Una carga completa empieza un documento nuevo, con el registro vacío y sin fase.
 */
export async function watchMain(context: BrowserContext, markers: readonly string[]) {
  await context.addInitScript((list: string[]) => {
    const w = window as unknown as { __busy: number; __seen: string[]; __phase?: string };
    w.__busy = 0;
    w.__seen = [];
    const visible = (element: Element | null) => !!element && (typeof element.checkVisibility === "function"
      ? element.checkVisibility({ visibilityProperty: true, opacityProperty: false })
      : (element as HTMLElement).getClientRects().length > 0);
    const record = (entry: string) => { if (!w.__seen.includes(entry)) w.__seen.push(entry); };
    const check = () => {
      const main = document.querySelector("main");
      if (!main) return;
      if (main.querySelector("[aria-busy=true]")) w.__busy++;
      const where = w.__phase ?? document.documentElement.getAttribute("data-context") ?? "none";
      if (!list.some((marker) => main.textContent?.includes(marker))) return;
      const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        for (const marker of list) {
          if (!node.textContent?.includes(marker)) continue;
          record(visible(node.parentElement) ? `${where}:${marker}` : `${where}:oculto:${marker}`);
        }
      }
    };
    new MutationObserver(check).observe(document, { subtree: true, childList: true, characterData: true, attributes: true });
  }, [...markers]);
}

export const busyCount = (page: Page) => page.evaluate(() => (window as unknown as { __busy: number }).__busy);
export const resetBusy = (page: Page) => page.evaluate(() => { (window as unknown as { __busy: number }).__busy = 0; });
/** Los marcadores vistos, como `contexto:marcador`, desde que cargó el documento. */
export const seenMarkers = (page: Page) => page.evaluate(() => (window as unknown as { __seen: string[] }).__seen);

/** Desde ahora, lo que aparezca en `<main>` se registra como `fase:marcador`. */
export const markPhase = (page: Page, phase: string) => page.evaluate((value) => { (window as unknown as { __phase?: string }).__phase = value; }, phase);
/** La fase marcada en este documento; `undefined` tras una carga completa. */
export const currentPhase = (page: Page) => page.evaluate(() => (window as unknown as { __phase?: string }).__phase);

/** Pestaña de la barra lateral de escritorio; espera la URL y que `<main>` no tenga ningún cuadro en carga. */
export async function goTab(page: Page, name: string, path: string) {
  await page.locator("aside").getByRole("link", { name, exact: true }).click();
  await page.waitForURL((url) => url.pathname === path);
  await page.waitForFunction(() => !document.querySelector("main [aria-busy=true]"));
}
