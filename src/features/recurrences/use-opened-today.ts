"use client";
// 007 PR A2a · ADR-020 (openedToday) y F147-8 (revisión del PR #147): «hoy» de una hoja de Recurrentes se fija al abrirla, y
// la entrada directa a su URL no rompe la hidratación alrededor de medianoche. El servidor pinta con su fecha; al hidratar, el
// cliente usa esa misma fecha (getServerSnapshot) y, justo después, la de `openedToday`: la más reciente entre la del servidor
// y la del dispositivo (Bogotá). Una vez fijada, no cambia mientras la hoja siga abierta, y nunca retrocede respecto de una
// fecha más reciente que mande el servidor (router.refresh).
import { useRef, useSyncExternalStore } from "react";
import { openedToday } from "@/domain/transactions";

const subscribe = () => () => undefined;

export function useOpenedToday(rendered: string): string {
  const opened = useRef<string | null>(null);
  const client = useSyncExternalStore(subscribe, () => (opened.current ??= openedToday(rendered)), () => rendered);
  return client > rendered ? client : rendered;
}
