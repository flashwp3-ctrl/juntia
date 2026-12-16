// «Movimientos · Planes» — capa: componentes. PR #207 (fundadores, 15 dic 2026): «la animacion la veo en el yo y nosotros pero
// no la veo por ejemplo entre movimientos y planes». El clic mueve la perilla en el acto (valor optimista mientras dura la
// navegación) en la misma instancia del control; cuando la navegación termina, manda la ruta.
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/lib/copy/es";
import { ActivitySegment } from "./activity-segment";

const nav = vi.hoisted(() => ({ push: vi.fn(), pathname: "/actividad", pending: true }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: nav.push }), usePathname: () => nav.pathname }));
// La navegación de Next deja `pending` en true hasta que la ruta nueva se pinta; aquí se fija a mano.
vi.mock("react", async (original) => {
  const actual = await original<typeof import("react")>();
  return { ...actual, useTransition: () => [nav.pending, (fn: () => void) => fn()] as const };
});

beforeEach(() => { nav.push.mockClear(); nav.pathname = "/actividad"; nav.pending = true; });
afterEach(() => vi.restoreAllMocks());

const tab = (name: string) => screen.getByRole("tab", { name });

describe("ActivitySegment", () => {
  it("al hacer clic en Planes la pestaña cambia en el acto, en la misma instancia, y navega a /actividad/planes", async () => {
    render(<ActivitySegment />);
    const rail = screen.getByRole("tablist");
    await userEvent.setup().click(tab(copy.outings.segment.outings));
    expect(tab(copy.outings.segment.outings).getAttribute("aria-selected")).toBe("true");
    expect(tab(copy.outings.segment.outings).querySelector("[data-segmented-knob]")).not.toBeNull();
    expect(screen.getByRole("tablist")).toBe(rail);
    expect(nav.push).toHaveBeenCalledWith("/actividad/planes");
  });

  it("si la navegación terminó sin cambiar la ruta (falló), vuelve al valor de la ruta", async () => {
    nav.pending = false;
    render(<ActivitySegment />);
    await userEvent.setup().click(tab(copy.outings.segment.outings));
    expect(tab(copy.outings.segment.movements).getAttribute("aria-selected")).toBe("true");
  });

  it("en /actividad/planes, Planes está elegida sin clic", () => {
    nav.pathname = "/actividad/planes";
    render(<ActivitySegment />);
    expect(tab(copy.outings.segment.outings).getAttribute("aria-selected")).toBe("true");
  });
});
