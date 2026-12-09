"use client";
// 004 PR C (T049) / FR-076; MOTION_SYSTEM §4, «Teclado»: Enter abre, Escape cierra, el foco va al título y al cerrar vuelve a
// la tarjeta de origen. La tarjeta de origen se recuerda en memoria del módulo (nunca en el almacenamiento del navegador,
// FR-094): sobrevive a la navegación dentro de la app y se pierde al recargar, como debe.
// Las View Transitions con App Router (§15.6.2 punto 1, [V] T052): React 19.3 anima los `<ViewTransition name>` en las
// navegaciones del router. Sin la API (`document.startViewTransition`), el respaldo es el `layoutId` de Motion.
// Lote de UX de diciembre (misma causa raíz que F137-8 en Planes): el origen que dejaba una tarjeta de Inicio sobrevivía al
// atrás del navegador, y lo consumía la siguiente visita a Metas, viniera de donde viniera: el foco saltaba a esa meta. Ahora
// el origen de una tarjeta vale solo para la visita que abrió. Queda pendiente hasta que la meta inmersiva de esa meta lo
// adopta (`useGoalOriginLifetime`), que lo sostiene mientras está montada. Si se desmonta sin pasar por × o Escape y no se
// vuelve a Metas (atrás hacia Inicio, otro destino), se descarta. Un origen que ninguna meta adoptó no vale para Metas.
// F165-1 (revisión de GPT del #165): el origen de cierre (× o Escape) también es de su visita. La meta montada sostiene una
// visita y el origen de cierre queda atado a ella: si la navegación a Metas se interrumpe y termina en otra ruta, se descarta.
// Como Next confirma `/metas` con su esqueleto antes de que llegue la página, el esqueleto también lo sostiene
// (`GoalReturnWait`): si se va a otra ruta antes de que Metas lo consuma, tampoco sobrevive.
import { useEffect, useSyncExternalStore } from "react";

// F80-1 (revisión de ChatGPT del PR #80): el destino de vuelta no es solo la tarjeta de la pila. Toda entrada a una meta en
// Metas (tarjeta o fila de «Archivadas») lleva `data-goal-return` con su id. Si la meta cerrada no está en la pantalla (otro
// contexto, o ya no se lista), el foco va al título de la página, nunca a BODY. Sin teclado, sin anillo (como F04).
type Visit = { goalId: string; holders: number };
type Origin = { goalId: string; keyboard: boolean; pending: boolean; visit: Visit | null };
let origin: Origin | null = null;
/** La meta inmersiva montada ahora (una sola: el montaje doble de React en desarrollo reutiliza la misma visita). */
let visit: Visit | null = null;
const discardOutsideMetas = (from: Visit | null) => {
  if (origin && origin.visit === from && !origin.pending && window.location.pathname !== "/metas") origin = null;
};

/** Al cerrar la meta con × o Escape. `keyboard`: se cerró con el teclado (Escape, o Enter sobre la ×); entonces el destino sí pinta el anillo. */
export function rememberOrigin(goalId: string, keyboard = false) {
  origin = { goalId, keyboard, pending: false, visit: visit?.goalId === goalId ? visit : null };
}

/** Un clic normal (botón principal, sin modificadores): con Ctrl o Cmd el enlace se abre en otra pestaña y aquí no hay visita. */
export const plainClick = (event: { button: number; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean }) =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

/** Al tocar una tarjeta (en Metas o en Inicio): queda pendiente hasta que la meta inmersiva de esa meta lo adopta. */
export function rememberCardOrigin(goalId: string) {
  origin = { goalId, keyboard: false, pending: true, visit: null };
}

/** Al volver a Metas: la meta de la que se vuelve, una sola vez. Un origen que ninguna meta adoptó se descarta sin usarse. */
export function takeReturnFocus(): { goalId: string; keyboard: boolean } | null {
  const taken = origin;
  origin = null;
  return taken && !taken.pending ? { goalId: taken.goalId, keyboard: taken.keyboard } : null;
}

/**
 * La meta inmersiva sostiene su visita mientras está montada (el patrón de `useOriginLifetime` en plan-journey): el origen de
 * la tarjeta que la abrió y el de cierre (× o Escape) quedan atados a ella. Si se monta otra meta, el origen se descarta. Al
 * desmontarse, el descarte espera una tarea (así el montaje doble de React en desarrollo no lo pierde) y solo perdona la
 * llegada a Metas, que lo consume: el atrás, la × y Escape que sí terminan en Metas siguen devolviendo el foco a su tarjeta.
 */
export function useGoalOriginLifetime(goalId: string) {
  useEffect(() => {
    if (origin && origin.goalId !== goalId) origin = null;
    const mine = visit?.goalId === goalId ? visit : { goalId, holders: 0 };
    mine.holders += 1;
    visit = mine;
    if (origin) {
      origin.pending = false;
      origin.visit = mine;
    }
    return () => {
      mine.holders -= 1;
      window.setTimeout(() => {
        if (mine.holders > 0) return;
        if (visit === mine) visit = null;
        discardOutsideMetas(mine);
      }, 0);
    };
  }, [goalId]);
}

/**
 * F165-1: el esqueleto de Metas (`metas/(lista)/loading.tsx`) sostiene el origen mientras espera la página. Si la página llega,
 * Metas lo consume antes (su efecto corre en el mismo commit); si la navegación sigue hacia otra ruta, se descarta.
 * F165-1a: la página de Metas también lo pinta, fuera de `ContextView`, para toda la visita: si no se monta `GoalsScreen`
 * (`LoadError`, `UsUnavailable` o el esqueleto del contexto), nadie consume el origen y, al salir de /metas, se descarta.
 */
export function GoalReturnWait() {
  useEffect(() => {
    const waiting = origin;
    return () => {
      window.setTimeout(() => { if (origin === waiting && waiting) discardOutsideMetas(waiting.visit); }, 0);
    };
  }, []);
  return null;
}

// F80-2 (revisión de ChatGPT del PR #80): GoalStack deja montadas, dentro de `li.sr-only`, las metas a partir de la cuarta. Una
// entrada así (o dentro de `[hidden]` o `aria-hidden`, o que el navegador no pinta) nunca es destino: se vuelve a «Ver todas» de
// su pila y, si no hay, al título.
const HIDDEN = '.sr-only, [hidden], [aria-hidden="true"]';
const shown = (node: HTMLElement) => !node.closest(HIDDEN) && (typeof node.checkVisibility !== "function" || node.checkVisibility());

/** Enfoca el destino de vuelta: la entrada visible de esa meta, «Ver todas» de su pila o, si no, el título de la página. */
export function restoreReturnFocus(): HTMLElement | null {
  const taken = takeReturnFocus();
  if (!taken) return null;
  const options = taken.keyboard ? {} : { focusVisible: false };
  const entries = [...document.querySelectorAll<HTMLElement>(`[data-goal-return="${taken.goalId}"]`)];
  const seeAll = entries.map((node) => node.closest("[data-goal-stack]")?.querySelector<HTMLElement>("[data-goal-see-all]") ?? null).find((node) => node !== null && shown(node));
  const entry = entries.find(shown) ?? seeAll;
  if (entry) {
    entry.focus({ preventScroll: false, ...options });
    return entry;
  }
  const title = document.querySelector<HTMLElement>("main h1") ?? document.querySelector<HTMLElement>("h1");
  if (!title) return null;
  if (!title.hasAttribute("tabindex")) title.tabIndex = -1;
  title.focus({ preventScroll: false, ...options });
  return title;
}

const noop = () => () => {};
/** `true` cuando el navegador tiene View Transitions; en el servidor, `true` (no hay respaldo que preparar). */
export function useViewTransitionsSupported() {
  return useSyncExternalStore(noop, () => typeof document !== "undefined" && "startViewTransition" in document, () => true);
}
