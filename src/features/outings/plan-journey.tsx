"use client";
// 006-T068 · D9 («Atrás instantáneo», fundadores, 2 dic 2026; spec «Session 2026-12-02»). Si se llegó al detalle desde la
// tarjeta de Inicio en esta visita, «Volver» es el atrás del historial (`router.back()`): Inicio vuelve al instante, con el
// mismo scroll y sin esqueleto, y sin una entrada nueva en el historial. Sin animación, como el atrás del navegador (D7):
// limitación aceptada. Sin ese origen (recarga del detalle, enlace directo), «Volver» es el enlace de respaldo
// (`planBackHref`: `?desde=inicio` validado → Inicio; si no, la lista). Mismo patrón que `rememberOrigin` de goal-journey: el
// origen vive en memoria del módulo (nunca en el almacenamiento del navegador, FR-094), sobrevive a la navegación dentro de
// la app y se pierde al recargar.
// F137-8 (revisión del #137): el origen vale solo para la visita que abrió la tarjeta. Lo sostiene el detalle de ese plan
// mientras está montado y con la URL de la tarjeta (`?desde=inicio`, que ya validó `planBackHref`: su respaldo es «/»). Si el
// detalle se monta sin esa URL (desde la lista u otra ruta) o se desmonta sin pasar por «Volver» (atrás del navegador, otro
// enlace), el origen se descarta: un toque viejo nunca convierte un «Volver» posterior en un atrás del historial.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, type ComponentProps, type MouseEvent } from "react";

type Origin = { planId: string; holders: number };
let origin: Origin | null = null;

/** Al tocar la tarjeta de Inicio: el plan que se abre desde allí. */
export function rememberPlanOrigin(planId: string) {
  origin = { planId, holders: 0 };
}

/** Al tocar «Volver»: si se llegó a este plan desde la tarjeta de Inicio, una sola vez. */
export function takePlanOrigin(planId: string) {
  const fromHome = origin?.planId === planId;
  if (fromHome) origin = null;
  return fromHome;
}

/**
 * El detalle sostiene el origen mientras está montado. Con dos «Volver» (móvil y escritorio) cuenta los dos; el descarte al
 * desmontar espera una tarea, así que el montaje doble de React en desarrollo no lo pierde.
 */
function useOriginLifetime(planId: string, fromHomeUrl: boolean) {
  useEffect(() => {
    const held = origin;
    if (!held || held.planId !== planId || !fromHomeUrl) {
      origin = null;
      return;
    }
    held.holders += 1;
    return () => {
      held.holders -= 1;
      window.setTimeout(() => { if (origin === held && held.holders === 0) origin = null; }, 0);
    };
  }, [planId, fromHomeUrl]);
}

const plainClick = (event: MouseEvent) => event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

/** El enlace de la tarjeta de Inicio: recuerda el origen antes de navegar. */
export function HomePlanLink({ planId, onClick, ...props }: ComponentProps<typeof Link> & { planId: string }) {
  return <Link {...props} onClick={(event) => { if (plainClick(event)) rememberPlanOrigin(planId); onClick?.(event); }} />;
}

/** «Volver» del detalle: el atrás del historial si se llegó desde la tarjeta de Inicio; si no, su `href` de respaldo. */
export function PlanBackLink({ planId, ...props }: ComponentProps<typeof Link> & { planId: string }) {
  const router = useRouter();
  // El respaldo «/» solo sale de `?desde=inicio` (planBackHref): es la URL de la tarjeta.
  useOriginLifetime(planId, props.href === "/");
  return (
    <Link {...props} onClick={(event) => {
      if (!plainClick(event) || !takePlanOrigin(planId)) return;
      event.preventDefault();
      router.back();
    }} />
  );
}
