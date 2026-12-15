"use client";
// Foco al llegar a otra pantalla después de guardar (patrón de la meta inmersiva, `goal-immersive.tsx`: «al llegar, el foco
// va al título»). Verificación por agentes, 15 dic 2026: tras «Guardar distribución», «Registrar el crédito» o «Aplicar lo mío»
// la navegación dejaba el foco en <body> y quien usa teclado o lector empezaba desde arriba.
//
// Quien guarda llama `markFocusOnArrival()` justo antes de `router.push`/`replace`; la pantalla de destino pasa la referencia de
// su encabezado (con `tabIndex={-1}`) a `useFocusOnArrival`. La marca vive en sessionStorage y caduca a los 10 s, así que una
// recarga o una entrada por URL no mueven el foco.
import { useEffect, type RefObject } from "react";

const KEY = "juntia:focus-on-arrival";
const TTL_MS = 10_000;

export function markFocusOnArrival() {
  try { window.sessionStorage.setItem(KEY, String(Date.now())); } catch { /* sin almacenamiento: no se mueve el foco */ }
}

function takeMark(): boolean {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    if (raw === null) return false;
    window.sessionStorage.removeItem(KEY);
    return Date.now() - Number(raw) < TTL_MS;
  } catch { return false; }
}

export function useFocusOnArrival(heading: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!heading.current || !takeMark()) return;
    heading.current.focus({ preventScroll: false });
  }, [heading]);
}
