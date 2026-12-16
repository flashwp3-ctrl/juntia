// Áreas seguras con viewportFit "cover" (enmienda de ADR-026; hallazgo de V3 en iPhone 17 Pro Max, 15 dic 2026): sin
// cover, iOS instalado deja env(safe-area-inset-*) en 0 y la barra inferior quedaba sobre el indicador de inicio. Capa más
// baja que puede detectar que se pierda: la configuración del viewport y las reglas que descuentan cada borde. Que se vea
// bien solo lo confirma el iPhone.
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/font/google", () => {
  const font = () => ({ variable: "font", className: "font", style: {} });
  return { Brygada_1918: font, Onest: font, Spline_Sans_Mono: font };
});

const read = (path: string) => readFileSync(path, "utf8");

describe("áreas seguras (enmienda de ADR-026)", () => {
  it("el viewport declara viewportFit cover y conserva el theme-color por esquema", async () => {
    const { viewport } = await import("../src/app/layout");
    expect(viewport).toMatchObject({ viewportFit: "cover" });
    expect(Array.isArray(viewport.themeColor) && viewport.themeColor.length).toBe(2);
  });

  it("el body descuenta las áreas seguras superior y laterales, no la inferior", () => {
    const body = /\nbody \{([^}]*)\}/.exec(read("src/app/globals.css"))?.[1] ?? "";
    expect(body).toMatch(/padding: env\(safe-area-inset-top\) env\(safe-area-inset-right\) 0 env\(safe-area-inset-left\);/);
  });

  it("la barra inferior, el relleno del shell y el rail descuentan el área segura inferior", () => {
    const shell = read("src/components/shell/app-shell.tsx");
    expect(shell).toContain("pb-[calc(8px+env(safe-area-inset-bottom))]");
    expect(shell).toContain("pb-[calc(112px+env(safe-area-inset-bottom))]");
    expect(shell).toContain("pt-[calc(24px+env(safe-area-inset-top))]");
  });

  it("las pantallas inmersivas no vuelven a sumar el área segura superior (ya la descuenta el body)", () => {
    for (const path of ["src/features/goals/goal-immersive.tsx", "src/features/outings/outing-detail.tsx", "src/features/goals/goal-card.tsx"]) {
      expect(read(path)).not.toContain("safe-area-inset-top");
    }
  });

  it("la página «Sin conexión» es autónoma y no cambia: sin cover, centrada y con relleno propio", () => {
    expect(read("public/offline.html")).toContain('<meta name="viewport" content="width=device-width, initial-scale=1">');
  });
});
