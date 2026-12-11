// 008 PR B · T050 — capa: componentes (RTL) y unidad. La entrada desde Plan (D-2, variante (a): una frase, sin cifra) y su
// lectura (US1.4). Datos ficticios.
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import "./test-matchers";

vi.mock("server-only", () => ({}));
const db = vi.hoisted(() => ({ distributionScreen: vi.fn() }));
vi.mock("@/lib/db/distribution", () => ({ distributionScreen: db.distributionScreen }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn(async () => ({})) }));

const { DistributionEntry } = await import("./distribution-entry");
const { loadDistributionEntry } = await import("./load");
const { meEmpty, meScreen, usScreen } = await import("./test-fixtures");

describe("T050 · la entrada desde Plan", () => {
  beforeEach(() => { db.distributionScreen.mockReset(); });

  // «tarjeta propia (…), una frase de estado sin cifra, sin "$0" sin distribución, sin badge en Plan» (T050; D-2).
  it("sin distribución: «Sin crear» y la invitación, sin cifra ni $0", () => {
    const { container } = render(<DistributionEntry screen={meEmpty()} />);
    const link = screen.getByRole("link", { name: /Distribución mensual/ });
    expect(link).toHaveAttribute("href", "/plan/distribucion");
    expect(link).toHaveTextContent("Sin crear");
    expect(link).toHaveTextContent("Reparte tu mes entre lo que te importa. Es opcional.");
    expect(container.textContent).not.toMatch(/\$/);
  });
  it("con distribución: «Enero repartido», sin cifra", () => {
    const { container } = render(<DistributionEntry screen={meScreen()} />);
    expect(screen.getByRole("link", { name: /Distribución mensual/ })).toHaveTextContent("Enero repartido");
    expect(container.textContent).not.toMatch(/\$/);
  });
  it("con la base desactualizada en Yo: «Base por revisar»", () => {
    render(<DistributionEntry screen={meScreen({ rule: { kind: "standing", month: "2026-09-01", base: { state: "own", amount_minor: "400000000", written_on: "2026-09-02" } } })} />);
    expect(screen.getByRole("link", { name: /Distribución mensual/ })).toHaveTextContent("Base por revisar");
  });
  // «en Nosotros nunca sale "Base por revisar" (R18)».
  it("en Nosotros nunca sale «Base por revisar»", () => {
    const stale = { kind: "standing" as const, month: "2026-09-01", base: { state: "own" as const, amount_minor: "400000000", written_on: "2026-09-02" } };
    render(<DistributionEntry screen={usScreen({ rule: stale })} />);
    expect(screen.getByRole("link", { name: /Distribución mensual/ })).toHaveTextContent("Enero repartido entre los dos");
    expect(screen.queryByText("Base por revisar")).toBeNull();
  });
  it("si la lectura falló, la tarjeta lleva solo su nombre, sin inventar un estado", () => {
    render(<DistributionEntry screen={null} />);
    expect(screen.getByRole("link", { name: "Distribución mensual" })).toBeInTheDocument();
  });

  // «US1.4: con Ana con una distribución, la entrada de Plan de Bruno, en Yo y en Nosotros, sale solo de su propia lectura
  // (distribution_screen como Bruno): ni la base de Ana, ni sus destinos, ni su «Sin asignar», ni una frase de estado que
  // cambie porque Ana tenga o no distribución.» «Bruno con y sin distribución de Ana da el mismo render, comparado entero».
  it("US1.4: la entrada de Bruno sale solo de su propia lectura y no cambia con la distribución de Ana", async () => {
    // Bruno en Yo: su lectura es la misma tenga o no Ana distribución (RLS); la entrada no lee nada más.
    db.distributionScreen.mockResolvedValue(meEmpty());
    const sinAna = await loadDistributionEntry("me");
    const conAna = await loadDistributionEntry("me");
    expect(db.distributionScreen).toHaveBeenCalledTimes(2);
    for (const [, args] of db.distributionScreen.mock.calls) expect(args).toEqual({ context: "me", month: expect.stringMatching(/^[0-9]{4}-[0-9]{2}-01$/) });
    const a = render(<DistributionEntry screen={sinAna} />).container.innerHTML;
    const b = render(<DistributionEntry screen={conAna} />).container.innerHTML;
    expect(a).toBe(b);
    // Bruno en Nosotros: la cifra de lo común de Ana viene en `figures`, pero la frase depende solo de si Nosotros tiene distribución.
    const empty = { rule: null, version: null, allocations: [], destinations: [] };
    const withoutAna = render(<DistributionEntry screen={usScreen({ ...empty, figures: [{ person: "me", rank: 2, name: "Bruno", amount_minor: null }, { person: "partner", rank: 1, name: "Ana", amount_minor: null }] })} />).container.innerHTML;
    const withAna = render(<DistributionEntry screen={usScreen({ ...empty, figures: [{ person: "me", rank: 2, name: "Bruno", amount_minor: null }, { person: "partner", rank: 1, name: "Ana", amount_minor: "150000000" }] })} />).container.innerHTML;
    expect(withAna).toBe(withoutAna);
    expect(withAna).not.toMatch(/Ana|\$/);
  });
});
