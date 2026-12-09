"use client";
// 006 · D4 (spec, «Session 2026-12-02»: «Hacerla ya aquí»): la continuidad `plan-photo-{id}` de la franja de tinte hasta el
// héroe del detalle (06·3), desde la tarjeta de Inicio y desde la de la lista (06·1). Mientras las portadas sigan aplazadas,
// la franja hace de foto. Es el mismo mecanismo que Metas (`goal-morph`): `<ViewTransition name share default="none">` de
// React 19.3, que el App Router anima en sus navegaciones sin configuración; volver anima el camino inverso. La curva es la
// del spring `card` (globals.css, `.plan-morph`); con movimiento reducido, un fundido de 120 ms. Sin la API del navegador,
// la navegación es normal, sin animación.
import { useLinkStatus } from "next/link";
import { useSyncExternalStore, ViewTransition, type ReactNode } from "react";
import { AppIcon } from "@/components/ui/app-icon";
import { copy } from "@/lib/copy/es";

/**
 * D6 ampliada («la app se queda en Inicio con la tarjeta presionada hasta que llega el detalle»): mientras el enlace espera
 * al servidor (`useLinkStatus`, sin espera fija), la tarjeta sigue presionada (el enlace lo lee con `:has`; solo sin movimiento
 * reducido, F137-2: con él quedan el indicador y el anuncio), la flecha pasa a
 * un indicador de carga (sin giro con movimiento reducido) y se anuncia «Abriendo {plan}…», como la meta de la pila. Un
 * segundo toque durante la espera no lanza otra navegación (el router no duplica la misma URL; lo vigila home-plan.a11y.ts).
 * Va dentro del `<Link>` de la tarjeta.
 */
export function PlanOpening({ name }: { name: string }) {
  const { pending } = useLinkStatus();
  if (!pending) return <AppIcon name="caret-right" size={16} className="shrink-0 text-ink-secondary" />;
  return (
    <span role="status" data-plan-opening="" className="inline-flex shrink-0 text-ink">
      <AppIcon name="circle-notch" weight="bold" size={16} className="motion-safe:animate-[button-spin_0.8s_linear_infinite]" />
      <span className="sr-only">{copy.outings.home.opening(name)}</span>
    </span>
  );
}

/** Envuelve lo que se transforma. Sin `name`, no participa (la otra copia de Inicio lleva el nombre). */
export function PlanMorph({ id, active = true, children }: { id: string; active?: boolean; children: ReactNode }) {
  return (
    <ViewTransition name={active ? `plan-photo-${id}` : undefined} share="plan-morph" default="none">
      {children}
    </ViewTransition>
  );
}

// Inicio pinta la tarjeta en hasta tres sitios y deja visible uno con CSS (outing-card.tsx de home). React no admite dos
// `<ViewTransition>` montados con el mismo nombre, así que solo lo lleva la copia visible, con las mismas condiciones que su
// CSS: lg (min-width: 64rem) y pantallas bajas (max-height: 783px; 739 px hasta el lote de UX de diciembre). En el servidor, ninguna (no hay navegación que animar).
export type HomeSlot = "before" | "after" | "lg" | "empty";
const QUERIES = ["(min-width: 64rem)", "(max-height: 783px)"] as const;
const media = () => typeof window.matchMedia === "function";
function subscribe(onChange: () => void) {
  if (!media()) return () => {};
  const lists = QUERIES.map((query) => window.matchMedia(query));
  lists.forEach((list) => list.addEventListener("change", onChange));
  return () => lists.forEach((list) => list.removeEventListener("change", onChange));
}
const snapshot = () => !media() ? null : QUERIES.map((query) => (window.matchMedia(query).matches ? "1" : "0")).join("");

export function activeHomeSlot(lg: boolean, short: boolean): Exclude<HomeSlot, "empty"> {
  return lg ? "lg" : short ? "after" : "before";
}

export function HomePlanMorph({ id, slot, children }: { id: string; slot: HomeSlot; children: ReactNode }) {
  const state = useSyncExternalStore(subscribe, snapshot, () => null);
  const active = slot === "empty" || (state !== null && activeHomeSlot(state[0] === "1", state[1] === "1") === slot);
  return <PlanMorph id={id} active={active}>{children}</PlanMorph>;
}
