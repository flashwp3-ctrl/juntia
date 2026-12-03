// 006-T068 · F137-7 (revisión del #137) — capa: estructura de rutas (Vitest, sin DOM). D6 movió Inicio a `(app)/(inicio)/` y
// la lista de Actividad a `actividad/(movimientos)/`. Un error de render del servidor en cualquier ruta de `(app)` tiene que
// seguir cayendo en `(app)/error.tsx` (el estado de error diseñado, dentro del shell; error.test.tsx): Next monta el
// `error.tsx` más cercano subiendo por los segmentos, así que ningún grupo nuevo puede traer uno propio que lo tape sin que
// esta prueba lo vea. Lo que ve el navegador cuando falla una carga RSC lo cubre home-plan.a11y.ts.
import { existsSync, readdirSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";

const APP = join(process.cwd(), "src", "app", "(app)");
const pages = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
  entry.isDirectory() ? pages(join(dir, entry.name)) : entry.name === "page.tsx" ? [join(dir, entry.name)] : []);
const nearestError = (page: string) => {
  for (let dir = dirname(page); dir.startsWith(APP); dir = dirname(dir)) if (existsSync(join(dir, "error.tsx"))) return relative(APP, join(dir, "error.tsx")).split(sep).join("/");
  return null;
};

describe("Límite de error de las rutas de (app) tras D6 (F137-7)", () => {
  it("Inicio y la lista de Actividad, en sus grupos, caen en (app)/error.tsx", () => {
    expect(nearestError(join(APP, "(inicio)", "page.tsx"))).toBe("error.tsx");
    expect(nearestError(join(APP, "actividad", "(movimientos)", "page.tsx"))).toBe("error.tsx");
  });
  it("todas las rutas de (app) comparten ese mismo límite", () => {
    const all = pages(APP);
    expect(all.length).toBeGreaterThan(10);
    for (const page of all) expect(nearestError(page), relative(APP, page)).toBe("error.tsx");
  });
});
