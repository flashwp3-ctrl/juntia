// Decisión 50.6 (ADR-026 §2.6): `theme-color` sigue al tema ELEGIDO en Mi cuenta, no solo al del sistema. El servidor emite
// las dos etiquetas de viewport.themeColor (una por prefers-color-scheme), correctas antes de hidratar; después, el tema
// real es el `data-theme` de <html>, que ponen el script bloqueante (cookie `juntia_theme`) y el controlador de tema.
// Esto solo LEE `data-theme`: themeScript no cambia (check:theme-script).
import colors from "@/lib/brand/pwa-colors.json";

const SELECTOR = 'meta[name="theme-color"]';

/** El color de la barra para el tema que pinta la página ahora. */
export function themeColorFor(theme: string | null) {
  return theme === "dark" ? colors.canvasDark : colors.canvasLight;
}

/** Pone en cada <meta name="theme-color"> el color del tema actual. Solo escribe si cambia (sin bucles del observador). */
export function syncThemeColor(doc: Document = document) {
  const color = themeColorFor(doc.documentElement.getAttribute("data-theme"));
  doc.querySelectorAll<HTMLMetaElement>(SELECTOR).forEach((meta) => {
    if (meta.getAttribute("content") !== color) meta.setAttribute("content", color);
  });
}

/** Sincroniza ahora y cada vez que cambian `data-theme` o las etiquetas del <head>. Devuelve la limpieza. */
export function watchThemeColor(doc: Document = document) {
  syncThemeColor(doc);
  const observer = new MutationObserver(() => syncThemeColor(doc));
  observer.observe(doc.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  observer.observe(doc.head, { childList: true, subtree: true, attributes: true, attributeFilter: ["content"] });
  return () => observer.disconnect();
}
