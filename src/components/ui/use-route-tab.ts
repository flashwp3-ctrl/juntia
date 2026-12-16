"use client";
// PR #207 (fundadores, 15 dic 2026, literal: «la animacion la veo en el yo y nosotros pero no la veo por ejemplo entre
// movimientos y planes revisa los otros»). Pestañas cuyo valor sale de la ruta: el clic mueve la perilla en el acto con un
// valor optimista mientras dura la navegación (useTransition: `pending` sigue en true hasta que la ruta nueva se pinta).
// Al terminar, manda el valor de la ruta: si la navegación falló, la perilla vuelve a él.
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

export function useRouteTab<T extends string>(routeValue: T, hrefOf: (value: T) => string) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [target, setTarget] = useState<T | null>(null);
  const value = pending && target !== null ? target : routeValue;
  const change = (next: T) => {
    if (next === value) return;
    setTarget(next);
    start(() => router.push(hrefOf(next)));
  };
  return [value, change] as const;
}
