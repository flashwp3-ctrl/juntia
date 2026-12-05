// ADR-020: una sola fuente para la ventana de la caché de cliente del router. La lee `next.config.ts`
// (`experimental.staleTimes.dynamic`) y la usa el refresco al volver a la app, así que no pueden divergir.
// Sin imports: `next.config.ts` la carga antes de que exista el alias `@/`.

/** Segundos que una pantalla dinámica ya vista se reutiliza desde la caché de cliente (`staleTimes.dynamic`). */
export const ROUTER_CACHE_SECONDS = 30;
export const ROUTER_CACHE_MS = ROUTER_CACHE_SECONDS * 1000;

/**
 * Refresco al volver a la app (Q16; ADR-020, «Evolución», decisión de los fundadores del 5 de diciembre de 2026). Antes,
 * cada vuelta a `visible` llamaba a `router.refresh()`, que vacía **toda** la caché de cliente: una vuelta de 2 s borraba lo
 * ya visto. Ahora solo se refresca si el documento estuvo oculto la ventana de la caché o más; con menos, lo cacheado sigue
 * dentro de esa ventana y no se pierde frescura respecto de ADR-020.
 *
 * - `hide`: al pasar a `hidden` o en `pagehide`. Guarda la primera hora de esta ocultación.
 * - `visible`: sin ocultación previa (montaje inicial) no refresca; con ella, refresca si pasó la ventana.
 * - `pageshow` desde bfcache (`persisted`): la misma regla. Si esta vuelta no tiene una hora de ocultación fiable y no la
 *   decidió ya `visible`, refresca: es lo seguro.
 */
export type ReturnState = { hiddenAt: number | null; decided: boolean };
export type ReturnEvent = "hide" | "visible" | "pageshow-persisted";

export const initialReturnState: ReturnState = { hiddenAt: null, decided: false };

export function onReturnEvent(state: ReturnState, event: ReturnEvent, now: number): { state: ReturnState; refresh: boolean } {
  if (event === "hide") return { state: { hiddenAt: state.hiddenAt ?? now, decided: false }, refresh: false };
  if (state.hiddenAt !== null) return { state: { hiddenAt: null, decided: true }, refresh: now - state.hiddenAt >= ROUTER_CACHE_MS };
  if (event === "visible") return { state, refresh: false };
  return { state: { hiddenAt: null, decided: true }, refresh: !state.decided };
}
