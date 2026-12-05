// ADR-020: una sola fuente para la ventana de la caché de cliente del router. La lee `next.config.ts`
// (`experimental.staleTimes.dynamic`) y la usa el refresco al volver a la app, así que no pueden divergir.
// Sin imports: `next.config.ts` la carga antes de que exista el alias `@/`.

/** Segundos que una pantalla dinámica ya vista se reutiliza desde la caché de cliente (`staleTimes.dynamic`). */
export const ROUTER_CACHE_SECONDS = 30;
export const ROUTER_CACHE_MS = ROUTER_CACHE_SECONDS * 1000;

/**
 * Refresco al volver a la app (Q16; ADR-020, «Evolución», decisión de los fundadores del 5 de diciembre de 2026).
 * `router.refresh()` vacía **toda** la caché de cliente, así que no se llama en cada vuelta: solo si la pantalla actual se
 * mostró hace la ventana de la caché o más (la última navegación, el último cambio Yo/Nosotros o el último refresco). La
 * ocultación siempre ocurre después, así que esta regla incluye «oculta 30 s o más». Y si la pantalla actual tiene 30 s o
 * más, las demás entradas de la caché se pidieron antes y ya vencieron: el refresco no borra nada vigente.
 *
 * - `shown`: la pantalla cambió (ruta, búsqueda o contexto) o se refrescó. Guarda la hora.
 * - `hide`: al pasar a `hidden` o en `pagehide`. Marca que hay una vuelta pendiente.
 * - `visible`: sin ocultación previa (montaje inicial) no refresca; con ella, refresca si la pantalla tiene la ventana o más.
 * - `pageshow` desde bfcache (`persisted`): la misma regla. Si esta vuelta no se registró como ocultación y no la decidió ya
 *   `visible`, refresca: es lo seguro.
 */
export type ReturnState = { shownAt: number | null; hiddenAt: number | null; decided: boolean };
export type ReturnEvent = "shown" | "hide" | "visible" | "pageshow-persisted";

export const initialReturnState: ReturnState = { shownAt: null, hiddenAt: null, decided: false };

const stale = (state: ReturnState, now: number) => state.shownAt === null || now - state.shownAt >= ROUTER_CACHE_MS;

export function onReturnEvent(state: ReturnState, event: ReturnEvent, now: number): { state: ReturnState; refresh: boolean } {
  if (event === "shown") return { state: { ...state, shownAt: now }, refresh: false };
  if (event === "hide") return { state: { ...state, hiddenAt: state.hiddenAt ?? now, decided: false }, refresh: false };
  const decide = (refresh: boolean) => ({ state: { shownAt: refresh ? now : state.shownAt, hiddenAt: null, decided: true }, refresh });
  if (state.hiddenAt !== null) return decide(stale(state, now));
  if (event === "visible") return { state, refresh: false };
  return state.decided ? { state, refresh: false } : decide(true);
}
