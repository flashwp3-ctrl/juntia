// ADR-020: una sola fuente para la ventana de la caché de cliente del router. La lee `next.config.ts`
// (`experimental.staleTimes.dynamic`) y la usa el refresco al volver a la app, así que no pueden divergir.
// Sin imports: `next.config.ts` la carga antes de que exista el alias `@/`.

/** Segundos que una pantalla dinámica ya vista se reutiliza desde la caché de cliente (`staleTimes.dynamic`). */
export const ROUTER_CACHE_SECONDS = 30;
export const ROUTER_CACHE_MS = ROUTER_CACHE_SECONDS * 1000;

/**
 * Margen para emparejar el `visibilitychange` y el `pageshow` de una misma restauración desde bfcache: el navegador los
 * dispara juntos, en cualquier orden. Fuera de este margen, un `pageshow` persistido sin ocultación registrada es otra vuelta.
 */
export const RETURN_PAIR_MS = 1000;

/**
 * Refresco al volver a la app (Q16; ADR-020, «Evolución», decisión de los fundadores del 5 de diciembre de 2026).
 * `router.refresh()` vacía **toda** la caché de cliente, así que no se llama en cada vuelta. Es una **heurística**, no una
 * medida de frescura: no hay una hora fiable de cuándo se obtuvieron los datos de la pantalla (una pantalla tomada de la
 * caché puede traer datos de hasta 30 s), y el refresco puede borrar entradas aún vigentes (prefetch, historial). Lo que
 * garantiza es solo esto: una vuelta corta justo después de navegar no refresca, y una pantalla vieja o una ausencia larga sí.
 *
 * Cada ocultación abre un **ciclo de vuelta**, y la primera vuelta que llega lo cierra con una sola decisión. Refresca si:
 * - la pantalla actual se mostró hace 30 s o más (la última navegación, el último cambio Yo/Nosotros o el último refresco), o
 * - la app estuvo oculta 30 s o más (aunque la pantalla haya cambiado durante la ocultación).
 *
 * Eventos:
 * - `shown`: la pantalla cambió (ruta, búsqueda o contexto) o se refrescó. Guarda la hora.
 * - `hide`: al pasar a `hidden` o en `pagehide`. Abre el ciclo (si ya está abierto, conserva la primera hora).
 * - `visible`: cierra el ciclo abierto con la regla. Sin ciclo abierto (montaje inicial, o la otra mitad de una restauración
 *   ya decidida) no hace nada.
 * - `pageshow-persisted` (bfcache): con ciclo abierto, la misma regla. Sin ciclo abierto, refresca salvo que esta misma
 *   restauración ya se haya decidido hace menos de `RETURN_PAIR_MS`: ante la duda, refresco conservador.
 */
export type ReturnState = { shownAt: number | null; hiddenAt: number | null; decidedAt: number | null };
export type ReturnEvent = "shown" | "hide" | "visible" | "pageshow-persisted";

export const initialReturnState: ReturnState = { shownAt: null, hiddenAt: null, decidedAt: null };

const old = (since: number | null, now: number) => since === null || now - since >= ROUTER_CACHE_MS;

export function onReturnEvent(state: ReturnState, event: ReturnEvent, now: number): { state: ReturnState; refresh: boolean } {
  if (event === "shown") return { state: { ...state, shownAt: now }, refresh: false };
  if (event === "hide") return { state: { ...state, hiddenAt: state.hiddenAt ?? now }, refresh: false };
  const decide = (refresh: boolean) => ({ state: { shownAt: refresh ? now : state.shownAt, hiddenAt: null, decidedAt: now }, refresh });
  if (state.hiddenAt !== null) return decide(old(state.shownAt, now) || old(state.hiddenAt, now));
  if (event === "visible") return { state, refresh: false };
  const samePair = state.decidedAt !== null && now - state.decidedAt < RETURN_PAIR_MS;
  return samePair ? { state, refresh: false } : decide(true);
}
