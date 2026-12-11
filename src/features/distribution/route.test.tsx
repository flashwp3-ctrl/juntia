// 008 PR B · T047 — capa: componentes (RTL). La ruta /plan/distribucion: el mes de `?mes=AAAA-MM`, el esqueleto, el error de
// carga y los meses fuera de lo que se puede crear. Datos ficticios.
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import "./test-matchers";

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => "/plan/distribucion", useSearchParams: () => new URLSearchParams() }));
vi.mock("./actions", () => ({ saveDistributionAction: vi.fn(), checkDistributionWriteAction: vi.fn(), readDistributionAction: vi.fn(), readDistributionHistoryAction: vi.fn() }));

const { monthFromParam } = await import("./model");
const { DistributionSkeleton, DistributionLoadError, BeyondHorizon } = await import("./distribution-states");
const { DistributionView } = await import("./distribution-view");
const { data, meEmpty, usScreen } = await import("./test-fixtures");

describe("T047 · la ruta de la distribución", () => {
  beforeEach(() => { router.refresh.mockClear(); });

  // «`?mes=AAAA-MM` (sin parámetro, el mes en curso)» (tasks T047; contracts/ui.md, «Ruta y navegación»).
  it("lee el mes de ?mes=AAAA-MM; cualquier otra cosa es el mes en curso", () => {
    expect(monthFromParam("2027-03")).toBe("2027-03-01");
    for (const bad of [null, undefined, "", "2027-3", "2027-13", "2027-03-01", "marzo"]) expect(monthFromParam(bad)).toBeNull();
  });

  // «el esqueleto que deja CLS = 0 en la carga» (T047): la misma geometría, sin cifras.
  it("el esqueleto se anuncia como carga y no pinta ninguna cifra", () => {
    const { container } = render(<DistributionSkeleton />);
    expect(screen.getByText("Cargando la distribución").closest("[aria-busy]")).toHaveAttribute("aria-busy", "true");
    expect(container.textContent).not.toMatch(/\$/);
  });

  // «el estado de error de carga sin ceros ni distribución vacía» (T047; contracts/ui.md, «Error de carga»).
  it("el error de carga lo dice con el mes y Reintentar, sin ceros ni la distribución vacía en su lugar", () => {
    const { container } = render(<DistributionLoadError month="2027-01-01" />);
    expect(screen.getByRole("heading", { name: "No pudimos cargar la distribución de enero" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(router.refresh).toHaveBeenCalledOnce();
    expect(container.textContent).not.toMatch(/\$|Sin distribución|Crear la distribución/);
  });

  // «un mes fuera del horizonte o anterior al primero muestra su estado sin crear nada» (T047; FR-005; US6.5).
  it("un mes más allá del horizonte muestra su estado y el camino al último mes, sin crear nada", () => {
    render(<BeyondHorizon lastMonth="2028-01-01" context="me" />);
    expect(screen.getByRole("heading", { name: "Ese mes está muy lejos" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ir a enero de 2028" })).toHaveAttribute("href", "/plan/distribucion?mes=2028-01");
    expect(screen.queryByText(/Crear/)).toBeNull();
  });
  it("un mes pasado sin distribución dice que no se puede crear, sin ofrecerlo", () => {
    const { container } = render(<DistributionView data={data(meEmpty({ month: "2026-11-01" }))} />);
    expect(screen.getByRole("heading", { name: "Noviembre no tiene distribución" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Crear/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Crear/ })).toBeNull();
    expect(container.textContent).not.toMatch(/\$/);
  });
  it("Nosotros pasado sin distribución tampoco ofrece crearla", () => {
    render(<DistributionView data={data(usScreen({ month: "2026-11-01", rule: null, version: null, allocations: [], destinations: [] }))} />);
    expect(screen.getByRole("heading", { name: "Noviembre no tiene distribución de Nosotros" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Crear/ })).toBeNull();
  });
});
