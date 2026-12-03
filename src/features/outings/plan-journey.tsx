"use client";
// 006-T068 · D9 («Atrás instantáneo», fundadores, 2 dic 2026; spec «Session 2026-12-02»). Si se llegó al detalle desde la
// tarjeta de Inicio en esta visita, «Volver» es el atrás del historial (`router.back()`): Inicio vuelve al instante, con el
// mismo scroll y sin esqueleto, y sin una entrada nueva en el historial. Sin animación, como el atrás del navegador (D7):
// limitación aceptada. Sin ese origen (recarga del detalle, enlace directo), «Volver» es el enlace de respaldo
// (`planBackHref`: `?desde=inicio` validado → Inicio; si no, la lista). Mismo patrón que `rememberOrigin` de goal-journey: el
// origen vive en memoria del módulo (nunca en el almacenamiento del navegador, FR-094), sobrevive a la navegación dentro de
// la app y se pierde al recargar.
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ComponentProps, MouseEvent } from "react";

let origin: string | null = null;

/** Al tocar la tarjeta de Inicio: el plan que se abre desde allí. */
export function rememberPlanOrigin(planId: string) {
  origin = planId;
}

/** Al tocar «Volver»: si se llegó a este plan desde la tarjeta de Inicio, una sola vez. */
export function takePlanOrigin(planId: string) {
  const fromHome = origin === planId;
  if (fromHome) origin = null;
  return fromHome;
}

const plainClick = (event: MouseEvent) => event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

/** El enlace de la tarjeta de Inicio: recuerda el origen antes de navegar. */
export function HomePlanLink({ planId, onClick, ...props }: ComponentProps<typeof Link> & { planId: string }) {
  return <Link {...props} onClick={(event) => { if (plainClick(event)) rememberPlanOrigin(planId); onClick?.(event); }} />;
}

/** «Volver» del detalle: el atrás del historial si se llegó desde la tarjeta de Inicio; si no, su `href` de respaldo. */
export function PlanBackLink({ planId, ...props }: ComponentProps<typeof Link> & { planId: string }) {
  const router = useRouter();
  return (
    <Link {...props} onClick={(event) => {
      if (!plainClick(event) || !takePlanOrigin(planId)) return;
      event.preventDefault();
      router.back();
    }} />
  );
}
