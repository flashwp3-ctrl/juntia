// Decisión 50.6 (ADR-026 §5.1, criterio 7): theme-color sigue al tema elegido (data-theme de <html>, que pone el script
// bloqueante desde la cookie o el controlador de Mi cuenta), no solo al del sistema. themeScript no cambia.
import { afterEach, describe, expect, it } from "vitest";
import colors from "@/lib/brand/pwa-colors.json";
import { syncThemeColor, themeColorFor, watchThemeColor } from "./theme-color";

const metas = () => [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')].map((meta) => meta.getAttribute("content"));
function serverHead() {
  document.head.innerHTML = `<meta name="theme-color" media="(prefers-color-scheme: light)" content="${colors.canvasLight}"><meta name="theme-color" media="(prefers-color-scheme: dark)" content="${colors.canvasDark}">`;
}
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("theme-color (decisión 50.6)", () => {
  afterEach(() => {
    document.head.innerHTML = "";
    document.documentElement.removeAttribute("data-theme");
  });

  it("el color de cada tema es su canvas", () => {
    expect(themeColorFor("light")).toBe(colors.canvasLight);
    expect(themeColorFor("dark")).toBe(colors.canvasDark);
    expect(themeColorFor(null)).toBe(colors.canvasLight);
  });

  it("con el tema oscuro elegido, las dos etiquetas pasan al canvas oscuro aunque el sistema sea claro", () => {
    serverHead();
    document.documentElement.setAttribute("data-theme", "dark");
    syncThemeColor();
    expect(metas()).toEqual([colors.canvasDark, colors.canvasDark]);
  });

  it("al cambiar el tema en Mi cuenta (data-theme), la barra cambia; y vuelve al claro", async () => {
    serverHead();
    document.documentElement.setAttribute("data-theme", "light");
    const stop = watchThemeColor();
    expect(metas()).toEqual([colors.canvasLight, colors.canvasLight]);
    document.documentElement.setAttribute("data-theme", "dark");
    await flush();
    expect(metas()).toEqual([colors.canvasDark, colors.canvasDark]);
    document.documentElement.setAttribute("data-theme", "light");
    await flush();
    expect(metas()).toEqual([colors.canvasLight, colors.canvasLight]);
    stop();
  });

  it("si el <head> vuelve a pintar las etiquetas del servidor, se corrigen otra vez", async () => {
    document.documentElement.setAttribute("data-theme", "dark");
    const stop = watchThemeColor();
    serverHead();
    await flush();
    expect(metas()).toEqual([colors.canvasDark, colors.canvasDark]);
    stop();
  });
});
