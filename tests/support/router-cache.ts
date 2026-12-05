// ADR-020 (caché de cliente del router, `experimental.staleTimes.dynamic: 30`). Utilidades de las pruebas que fijan lo que
// gana y sus garantías, repartidas en las specs 1–3 (revisión del PR #144, F144-1): annotate (vuelta sin servidor y escritura
// propia), access-account (sesión, cuenta y pareja) y couple-settle (Yo → Nosotros y lo que anota la pareja).
import type { BrowserContext, Page } from "@playwright/test";

/** Lo que vive la caché de una pantalla dinámica ya vista: la misma constante que lee next.config.ts. */
export { ROUTER_CACHE_MS } from "../../src/lib/router-cache";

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
 * Desde antes de cualquier clic, en cada cambio del DOM (`MutationObserver`; no es un registro por cuadro pintado): cuántas
 * veces `<main>` tenía un contenedor con `aria-busy` (Skeleton) y qué marcadores privados aparecieron en `<main>`, **con el
 * contexto que la interfaz decía en ese cambio**
 * (`<html data-context>`, que el selector escribe al elegir) o, si la prueba marcó una fase (`markPhase`), con esa fase. Un
 * registro `me:…` es legítimo; uno `us:…` o de una fase posterior es una fuga. Un marcador presente en el DOM pero **no
 * visible** (CSS lo oculta: `html[data-context="us"] [data-context-view="me"] { display: none }`, globals.css) se registra
 * aparte, como `contexto:oculto:marcador`, para informarlo sin confundirlo con lo que se ve. Nada se borra: se lee todo al
 * final. Una carga completa empieza un documento nuevo, con el registro vacío y sin fase: sirve dentro de un documento; para
 * seguir varios (cerrar sesión, «Atrás»), `recordMain`.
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

/** Un marcador visto en `<main>`, según `recordMain`. */
export type MainEntry = {
  /** Fase que el proceso de Playwright tenía marcada al recibirlo (`record.mark`). */
  phase: string;
  /** Documento que lo enseñó: cambia con cada carga completa o restauración desde el historial. */
  doc: string;
  /** `location.pathname` del documento en ese cambio del DOM. */
  path: string;
  marker: string;
  visible: boolean;
};

/**
 * Como `watchMain`, pero el registro vive en el proceso de Playwright (`exposeBinding`), no en `window`: sobrevive a las
 * cargas completas, a «Atrás» y a las restauraciones desde el historial (`pageshow`), y la fase la marca la prueba aquí, sin
 * depender del documento. Cada documento lleva un identificador propio, así que se sabe si un marcador lo enseñó el documento
 * de antes de cerrar sesión o uno posterior. Revisión del PR #144, F144-5.
 *
 * Solo se omite lo que ya estaba en la observación anterior (ronda 4): si un marcador desaparece y vuelve, en el mismo
 * documento y la misma ruta, se registra otra vez. Al marcar una fase, cada página vuelve a informar lo que tiene en
 * `<main>` en ese momento, así que lo que sigue a la vista después del cambio queda con la fase nueva.
 */
export async function recordMain(context: BrowserContext, markers: readonly string[]) {
  const entries: MainEntry[] = [];
  let phase = "inicio";
  await context.exposeBinding("__juntiaMainReport", (_source, entry: Omit<MainEntry, "phase">) => { entries.push({ ...entry, phase }); });
  await context.addInitScript((list: string[]) => {
    const w = window as unknown as { __juntiaDoc: string; __juntiaMainReport: (entry: unknown) => Promise<void>; __juntiaMainResync: () => void };
    w.__juntiaDoc = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    // Claves de la observación anterior; no un historial.
    let previous = new Set<string>();
    const visible = (element: Element | null) => !!element && (typeof element.checkVisibility === "function"
      ? element.checkVisibility({ visibilityProperty: true, opacityProperty: false })
      : (element as HTMLElement).getClientRects().length > 0);
    const check = () => {
      const current = new Set<string>();
      const main = document.querySelector("main");
      if (main && list.some((marker) => main.textContent?.includes(marker))) {
        const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          for (const marker of list) {
            if (!node.textContent?.includes(marker)) continue;
            const entry = { doc: w.__juntiaDoc, path: location.pathname, marker, visible: visible(node.parentElement) };
            const key = JSON.stringify(entry);
            if (!previous.has(key) && !current.has(key)) void w.__juntiaMainReport(entry);
            current.add(key);
          }
        }
      }
      previous = current;
    };
    w.__juntiaMainResync = () => { previous = new Set(); check(); };
    new MutationObserver(check).observe(document, { subtree: true, childList: true, characterData: true, attributes: true });
    // Una restauración desde el historial no cambia el DOM: se revisa igual, y se cuenta como documento enseñado otra vez.
    window.addEventListener("pageshow", (event) => { if (event.persisted) w.__juntiaMainResync(); });
  }, [...markers]);
  return {
    entries,
    /** Desde ahora, lo que llegue se registra con esta fase; lo que ya está en `<main>` se informa otra vez con ella. */
    mark: async (value: string) => {
      phase = value;
      for (const page of context.pages()) {
        await page.evaluate(() => (window as unknown as { __juntiaMainResync?: () => void }).__juntiaMainResync?.()).catch(() => undefined);
      }
    },
    /** Identificador del documento que la página tiene ahora. */
    doc: (page: Page) => page.evaluate(() => (window as unknown as { __juntiaDoc: string }).__juntiaDoc),
  };
}

export const busyCount =(page: Page) => page.evaluate(() => (window as unknown as { __busy: number }).__busy);
export const resetBusy = (page: Page) => page.evaluate(() => { (window as unknown as { __busy: number }).__busy = 0; });
/** Los marcadores vistos, como `contexto:marcador`, desde que cargó el documento. */
export const seenMarkers = (page: Page) => page.evaluate(() => (window as unknown as { __seen: string[] }).__seen);

/** Desde ahora, lo que aparezca en `<main>` se registra como `fase:marcador`. */
export const markPhase = (page: Page, phase: string) => page.evaluate((value) => { (window as unknown as { __phase?: string }).__phase = value; }, phase);
/** La fase marcada en este documento; `undefined` tras una carga completa. */
export const currentPhase = (page: Page) => page.evaluate(() => (window as unknown as { __phase?: string }).__phase);

/** Pestaña de la barra lateral de escritorio; espera la URL y que `<main>` no tenga ningún contenedor en carga. */
export async function goTab(page: Page, name: string, path: string) {
  await page.locator("aside").getByRole("link", { name, exact: true }).click();
  await page.waitForURL((url) => url.pathname === path);
  await page.waitForFunction(() => !document.querySelector("main [aria-busy=true]"));
}
