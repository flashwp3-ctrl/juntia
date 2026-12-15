"use client";
// ADR-026 §2.4 y §2.6: registra /sw.js solo en el build de producción (en desarrollo no, para no mezclarse con la recarga en
// caliente), con alcance / y `updateViaCache: "none"`, y sincroniza `theme-color` con el tema elegido. Sin interfaz.
// Baja (§2.7): con el reemplazo de scripts/pwa/sw-baja.js desplegado, SW_REGISTER pasa a false (docs/TESTING.md, «PWA»).
import { useEffect } from "react";
import { watchThemeColor } from "./theme-color";

export const SW_REGISTER = true;

export function PwaClient() {
  useEffect(() => watchThemeColor(), []);
  useEffect(() => {
    if (!SW_REGISTER || process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    // Un fallo de registro (navegador sin soporte, Playwright con serviceWorkers: "block") deja la app como sin PWA.
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
  }, []);
  return null;
}
