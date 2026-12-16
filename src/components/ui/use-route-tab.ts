"use client";
// PR #207 (fundadores, 15 dic 2026, literal: «la animacion la veo en el yo y nosotros pero no la veo por ejemplo entre
// movimientos y planes revisa los otros»). Pestañas cuyo valor sale de la ruta: el clic mueve la perilla en el acto con un
// valor optimista mientras dura la navegación (useTransition: `pending` sigue en true hasta que la ruta nueva se pinta).
// Revisión de GPT del PR #207: el valor optimista solo vale mientras la URL (ruta y consulta) sea la del momento del clic,
// no solo el mismo valor de pestaña: Atrás puede llevar a otra URL con el mismo valor (el detalle de un plan). Así la perilla
// nunca contradice a la ruta:
// - si la navegación falla, `pending` termina sin cambiar la ruta y manda la ruta;
// - si se cancela con Atrás, con otra navegación o con otro clic, la ruta cambia y manda en el acto, aunque la transición
//   siga pendiente;
// - con clics rápidos, manda el último, que es también el último `router.push`.
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";

export function useRouteTab<T extends string>(routeValue: T, hrefOf: (value: T) => string) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const url = `${usePathname()}?${useSearchParams()?.toString() ?? ""}`;
  const [target, setTarget] = useState<{ value: T; from: string } | null>(null);
  const value = pending && target !== null && target.from === url ? target.value : routeValue;
  const change = (next: T) => {
    if (next === value) return;
    setTarget({ value: next, from: url });
    start(() => router.push(hrefOf(next)));
  };
  return [value, change] as const;
}
