// 008 PR B · T055 — capa: componentes (RTL). US4: el mes siguiente y la base desactualizada (08·8; 34.22; R12). Datos ficticios.
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "./test-matchers";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }), usePathname: () => "/plan/distribucion", useSearchParams: () => new URLSearchParams() }));
const actions = vi.hoisted(() => ({ saveDistributionAction: vi.fn(), checkDistributionWriteAction: vi.fn(), readDistributionAction: vi.fn(), readDistributionHistoryAction: vi.fn() }));
vi.mock("./actions", () => actions);

const { DistributionView } = await import("./distribution-view");
const { data, meScreen } = await import("./test-fixtures");

const old = { state: "own" as const, amount_minor: "400000000", written_on: "2026-09-02" };

describe("T055 · US4 · base desactualizada", () => {
  beforeEach(() => { vi.clearAllMocks(); actions.saveDistributionAction.mockResolvedValue({ status: "ok", value: { version: 5 } }); });
  afterEach(() => { vi.useRealTimers(); });

  // «la marca de desactualizada con today de la pantalla (nunca el reloj del navegador)».
  it("la marca sale con el `today` de la pantalla, nunca con el reloj del navegador", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2030-01-01T12:00:00Z"));
    const { unmount } = render(<DistributionView data={data(meScreen({ today: "2026-11-15", rule: { kind: "standing", month: "2026-09-01", base: old } }))} />);
    expect(screen.queryByText(/¿Sigue igual\?/)).toBeNull();
    unmount();
    vi.setSystemTime(new Date("2026-09-03T12:00:00Z"));
    render(<DistributionView data={data(meScreen({ today: "2027-01-14", rule: { kind: "standing", month: "2026-09-01", base: old } }))} />);
    expect(screen.getByText("Escribiste esta base el 2 sep. ¿Sigue igual?")).toBeInTheDocument();
    expect(screen.getByText("Pasaron más de 90 días.")).toBeInTheDocument();
  });

  // «la tarjeta de D-18 con "Sigue igual" (la revisión de R12, que envía el mes de la pantalla como p_review_month)».
  it("«Sigue igual» revisa la base de la vigente con el mes de la pantalla", async () => {
    render(<DistributionView data={data(meScreen({ month: "2027-02-01", rule: { kind: "standing", month: "2026-09-01", base: { ...old, state: "inherited" } } }))} />);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Sigue igual" })); });
    expect(actions.saveDistributionAction).toHaveBeenCalledWith(expect.objectContaining({ kind: "standing", reviewBase: true, payload: null, month: "2027-02-01", expectedVersion: 4, seenMonth: "2027-01-01" }));
    expect(JSON.stringify(actions.saveDistributionAction.mock.calls[0][0])).not.toContain("effective_revision_id");
  });
  it("«Sigue igual» sobre la base propia de un ajuste la revisa en ese ajuste", async () => {
    render(<DistributionView data={data(meScreen({ month: "2027-03-01", rule: { kind: "adjustment", month: "2027-03-01", base: old } }))} />);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Sigue igual" })); });
    expect(actions.saveDistributionAction).toHaveBeenCalledWith(expect.objectContaining({ kind: "adjustment", reviewBase: true, payload: null, month: "2027-03-01" }));
  });
  it("«Cambiar base» abre la edición del mes", () => {
    render(<DistributionView data={data(meScreen({ rule: { kind: "standing", month: "2026-09-01", base: old } }))} />);
    expect(screen.getByRole("link", { name: "Cambiar base" })).toHaveAttribute("href", "/plan/distribucion/editar?contexto=me&mes=2027-01");
  });
  it("si la revisión no se guarda, la base sigue marcada y se puede reintentar", async () => {
    actions.saveDistributionAction.mockResolvedValue({ status: "rejected", error: "distributionClockBehind" });
    render(<DistributionView data={data(meScreen({ rule: { kind: "standing", month: "2026-09-01", base: old } }))} />);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Sigue igual" })); });
    expect(screen.getByRole("alert")).toHaveTextContent("No se guardó. La base no cambió y sigue marcada.");
    expect(screen.getByRole("button", { name: "Sigue igual" })).toBeEnabled();
  });

  // «ajuste que hereda la base y su fecha (FR-052a)».
  it("un ajuste que hereda la base la muestra con su fecha de la vigente", () => {
    render(<DistributionView data={data(meScreen({ month: "2027-03-01", rule: { kind: "adjustment", month: "2027-03-01", base: { state: "inherited", amount_minor: "400000000", written_on: "2027-01-02" } } }))} />);
    const base = screen.getByRole("region", { name: "Base del mes · heredada" });
    expect(within(base).getByText("$4.000.000")).toBeInTheDocument();
    expect(within(base).getByText("Escrita el 2 ene · la de la distribución vigente")).toBeInTheDocument();
  });

  // «ninguna comparación con ingresos (FR-015)».
  it("ninguna comparación con ingresos", () => {
    const { container } = render(<DistributionView data={data(meScreen({ rule: { kind: "standing", month: "2026-09-01", base: old } }))} />);
    expect(container.textContent).not.toMatch(/ingreso previsto|ingreso real|previsto vs\. real|te faltó|te sobró/i);
  });
});
