// «Movimientos · Planes» — capa: componentes. PR #207 (fundadores, 15 dic 2026): «la animacion la veo en el yo y nosotros pero
// no la veo por ejemplo entre movimientos y planes». El clic mueve la perilla en el acto (valor optimista mientras dura la
// navegación) en la misma instancia del control; cuando la navegación termina, manda la ruta.
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/lib/copy/es";
import { ActivitySegment } from "./activity-segment";

const nav = vi.hoisted(() => ({ push: vi.fn(), pathname: "/actividad", search: "", pending: true }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: nav.push }), usePathname: () => nav.pathname, useSearchParams: () => new URLSearchParams(nav.search) }));
// La navegación de Next deja `pending` en true hasta que la ruta nueva se pinta; aquí se fija a mano.
vi.mock("react", async (original) => {
  const actual = await original<typeof import("react")>();
  return { ...actual, useTransition: () => [nav.pending, (fn: () => void) => fn()] as const };
});

beforeEach(() => { nav.push.mockClear(); nav.pathname = "/actividad"; nav.search = ""; nav.pending = true; });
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

  // Revisión de GPT del PR #207: la perilla nunca contradice a la ruta, tampoco a mitad de una navegación.
  const selected = () => screen.getAllByRole("tab").find((node) => node.getAttribute("aria-selected") === "true")?.textContent;

  it("Atrás a mitad de la navegación: la ruta cambia y manda en el acto, aunque la transición siga pendiente", async () => {
    nav.pathname = "/actividad/planes";
    const { rerender } = render(<ActivitySegment />);
    await userEvent.setup().click(tab(copy.outings.segment.movements));
    expect(selected()).toBe(copy.outings.segment.movements);
    // Atrás vuelve a la entrada anterior del historial, que también es de Planes (el detalle de un plan) mientras la
    // transición del push sigue pendiente: manda la ruta.
    nav.pathname = "/actividad/planes/abc";
    rerender(<ActivitySegment />);
    expect(selected()).toBe(copy.outings.segment.outings);
  });

  it("navegación cancelada por otra (cambia la URL, no la pestaña): manda la ruta, no el valor optimista", async () => {
    const { rerender } = render(<ActivitySegment />);
    await userEvent.setup().click(tab(copy.outings.segment.outings));
    expect(selected()).toBe(copy.outings.segment.outings);
    // Otra navegación gana y deja Movimientos en otro mes: la URL ya no es la del clic.
    nav.search = "mes=2026-11";
    rerender(<ActivitySegment />);
    expect(selected()).toBe(copy.outings.segment.movements);
  });

  it("clics rápidos: Planes y de vuelta Movimientos antes de que termine; manda el último, que es el último push", async () => {
    render(<ActivitySegment />);
    const user = userEvent.setup();
    await user.click(tab(copy.outings.segment.outings));
    await user.click(tab(copy.outings.segment.movements));
    expect(selected()).toBe(copy.outings.segment.movements);
    expect(nav.push.mock.calls.map((call) => call[0])).toEqual(["/actividad/planes", "/actividad"]);
  });

  it("cuando la navegación termina en la ruta pedida, la pestaña sigue en ella (sin vuelta atrás al terminar)", async () => {
    const { rerender } = render(<ActivitySegment />);
    await userEvent.setup().click(tab(copy.outings.segment.outings));
    nav.pathname = "/actividad/planes";
    nav.pending = false;
    rerender(<ActivitySegment />);
    expect(selected()).toBe(copy.outings.segment.outings);
  });

  it("navegación fallida después de un clic: al terminar sin cambiar la ruta, vuelve a la de la ruta", async () => {
    const { rerender } = render(<ActivitySegment />);
    await userEvent.setup().click(tab(copy.outings.segment.outings));
    expect(selected()).toBe(copy.outings.segment.outings);
    nav.pending = false;
    rerender(<ActivitySegment />);
    expect(selected()).toBe(copy.outings.segment.movements);
  });

  it("en /actividad/planes, Planes está elegida sin clic", () => {
    nav.pathname = "/actividad/planes";
    render(<ActivitySegment />);
    expect(tab(copy.outings.segment.outings).getAttribute("aria-selected")).toBe("true");
  });
});
