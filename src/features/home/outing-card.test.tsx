// 006 · T068 · Tarjeta del plan en curso en Inicio (FR-040a; comp 12, aprobado el 2 dic 2026; D3). Criterios: sin plan
// elegible, nada (nunca un hueco); en Yo, un plan de la pareja muestra solo su total compartido, el que trae el servidor;
// un solo enlace al detalle cuyo nombre accesible es su texto visible; el ícono de contexto solo en Yo.
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { OutingSummary } from "@/features/outings/model";
import { copy } from "@/lib/copy/es";
import { HomePlanCard, HomePlanSlot } from "./outing-card";

const plan = (over: Partial<OutingSummary>): OutingSummary => ({ id: "ctg", scope: "couple", name: "Cartagena", startsOn: "2026-12-05", endsOn: "2026-12-09",
  budgetMinor: 300_000_000n, outingType: "trip", status: "active", version: 1, totalMinor: 240_000_000n, createdAt: "2026-11-01T12:00:00-05:00", ...over });
const finca = plan({ id: "finca", scope: "me", name: "Ir a la finca", outingType: "outing", startsOn: "2026-11-28", endsOn: "2026-12-03",
  budgetMinor: 50_000_000n, totalMinor: 31_000_000n });

describe("12·1–12·3 · la tarjeta", () => {
  it("12·2 · Nosotros: «Gastaron» con el total y el presupuesto; un solo enlace al detalle, sin ícono de contexto", () => {
    render(<HomePlanCard plan={plan({})} context="us" size="m" />);
    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(1);
    expect(links[0]!.getAttribute("href")).toBe("/actividad/planes/ctg?desde=inicio");
    expect(screen.getByRole("link", { name: "Cartagena En curso · 5–9 dic 2026 Gastaron $2.400.000 Quedan $600.000 de $3.000.000" })).toBeTruthy();
    expect(screen.queryByRole("img")).toBeNull();
  });
  it("12·1 · Yo, plan personal: «Gastaste» y el ícono de una persona con «Plan personal»", () => {
    render(<HomePlanCard plan={finca} context="me" size="m" />);
    expect(screen.getByRole("link", { name: "Ir a la finca Plan personal En curso · 28 nov–3 dic 2026 Gastaste $310.000 Quedan $190.000 de $500.000" })).toBeTruthy();
    expect(screen.getByRole("img", { name: "Plan personal" }).getAttribute("data-icon")).toBe("user");
  });
  it("12·3 · Yo, plan de la pareja: solo el total compartido que trae el servidor, con «Gastaron» y «Plan de la pareja»", () => {
    render(<HomePlanCard plan={plan({})} context="me" size="m" />);
    const link = screen.getByRole("link");
    expect(link.textContent).toContain("Gastaron $2.400.000");
    expect(screen.getByRole("img", { name: "Plan de la pareja" }).getAttribute("data-icon")).toBe("users");
    expect(link.textContent).not.toMatch(/Solo tú lo ves|privad/i);
  });
  it("sin presupuesto: sin barra, sin «Quedan» y sin $0 (DEC-R01); la tarjeta es la baja", () => {
    render(<HomePlanCard plan={plan({ budgetMinor: null })} context="us" size="m" />);
    const link = screen.getByRole("link", { name: "Cartagena En curso · 5–9 dic 2026 Gastaron $2.400.000" });
    expect(link.querySelector("[data-budget-state]")).toBeNull();
    expect(link.getAttribute("data-budget")).toBe("none");
  });
  it("12·5 · excedido: «Se pasaron por» con texto y forma, nunca solo color", () => {
    render(<HomePlanCard plan={plan({ totalMinor: 306_000_000n })} context="us" size="m" />);
    expect(screen.getByRole("link").querySelector("[data-budget-state=over]")).toBeTruthy();
    expect(screen.getByRole("link").textContent).toContain("Se pasaron por $60.000");
  });
  it("12·5 · fechas abiertas: «Desde…» o «Hasta…»", () => {
    render(<HomePlanCard plan={plan({ endsOn: null, startsOn: "2026-11-28" })} context="us" size="m" />);
    expect(screen.getByRole("link").textContent).toContain("En curso · Desde 28 nov 2026");
  });
  it("nunca «Total gastado» ni «te alcanza»", () => {
    render(<HomePlanCard plan={plan({})} context="me" size="l" />);
    expect(screen.getByRole("link").textContent).not.toMatch(/Total gastado|te alcanza/i);
  });
});

describe("12·4 · sin plan elegible", () => {
  it("no pinta nada: ni la tarjeta ni un contenedor vacío", () => {
    const { container } = render(<HomePlanSlot plan={null} context="me" position="before" />);
    expect(container.innerHTML).toBe("");
  });
  it("con plan, cada sitio lleva su marca para la colocación (antes de Anotar, después en pantallas bajas, escritorio)", () => {
    const { container } = render(<><HomePlanSlot plan={finca} context="me" position="before" /><HomePlanSlot plan={finca} context="me" position="after" /><HomePlanSlot plan={finca} context="me" position="lg" /></>);
    expect([...container.querySelectorAll("[data-home-plan]")].map((n) => n.getAttribute("data-home-plan"))).toEqual(["before", "after", "lg"]);
  });
});

// Lote de UX de diciembre: la lista de Planes «se siente escondida» (fundadores). Debajo de la tarjeta, un enlace a la lista
// que ya existe (Actividad › Planes, D6), fuera de la tarjeta, que sigue siendo un solo enlace. Sin plan, tampoco hay enlace.
describe("«Ver todos los planes» desde Inicio", () => {
  it("en cada sitio, debajo de la tarjeta y fuera de ella, enlaza a Actividad › Planes", () => {
    for (const position of ["before", "after", "lg", "empty"] as const) {
      const { container, unmount } = render(<HomePlanSlot plan={plan({})} context="us" position={position} />);
      const all = screen.getByRole("link", { name: copy.outings.home.seeAll });
      expect(all.getAttribute("href")).toBe("/actividad/planes");
      const card = screen.getByRole("link", { name: /^Cartagena/ });
      expect(card.contains(all)).toBe(false);
      expect(card.compareDocumentPosition(all) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(container.querySelectorAll("a")).toHaveLength(2);
      unmount();
    }
  });
  it("sin plan en curso no hay tarjeta ni enlace", () => {
    render(<HomePlanSlot plan={null} context="us" position="before" />);
    expect(screen.queryByRole("link", { name: copy.outings.home.seeAll })).toBeNull();
  });
});
