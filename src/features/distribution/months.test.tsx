// 008 PR B · T059 — capa: componentes (RTL). US6: los meses, los ajustes y el diálogo del mes en curso (08·6, 08·7; D-11, D-12;
// 34.14, 34.15, 34.23). Datos ficticios.
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import "./test-matchers";

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => "/plan/distribucion", useSearchParams: () => new URLSearchParams() }));
const actions = vi.hoisted(() => ({ saveDistributionAction: vi.fn(), checkDistributionWriteAction: vi.fn(), readDistributionAction: vi.fn(), readDistributionHistoryAction: vi.fn() }));
vi.mock("./actions", () => actions);

const { DistributionView } = await import("./distribution-view");
const { DistributionEditor } = await import("./distribution-editor");
const { data, meScreen } = await import("./test-fixtures");

const standing = (month: string) => ({ kind: "standing" as const, month, base: { state: "own" as const, amount_minor: "400000000", written_on: "2027-01-02" } });
const adjustment = (month: string) => ({ kind: "adjustment" as const, month, base: { state: "inherited" as const, amount_minor: "400000000", written_on: "2027-01-02" } });

describe("T059 · US6 · meses futuros", () => {
  beforeEach(() => { vi.clearAllMocks(); actions.saveDistributionAction.mockResolvedValue({ status: "ok", value: { version: 5 } }); });

  // «flechas de mes y la insignia de D-11 ("En curso · vigente", "Rige la vigente", "Ajuste de …", "Con base propia",
  // "Pasado · solo lectura")».
  it("cada tipo de mes tiene su insignia", () => {
    const cases: [Partial<ReturnType<typeof meScreen>>, string][] = [
      [{}, "En curso · vigente"],
      [{ month: "2027-02-01", rule: standing("2027-01-01") }, "Rige la vigente"],
      [{ month: "2027-03-01", rule: adjustment("2027-03-01") }, "Ajuste de marzo"],
      [{ month: "2026-12-01", rule: standing("2026-11-01") }, "Pasado · solo lectura"],
      [{ month: "2028-01-01", rule: standing("2027-01-01") }, "Último mes que se puede ajustar"],
    ];
    for (const [over, badge] of cases) {
      const { unmount } = render(<DistributionView data={data(meScreen(over))} />);
      expect(screen.getByText(badge)).toBeInTheDocument();
      unmount();
    }
  });
  it("un ajuste con base propia lo dice en su base", () => {
    render(<DistributionView data={data(meScreen({ month: "2027-06-01", rule: { kind: "adjustment", month: "2027-06-01", base: { state: "own", amount_minor: "600000000", written_on: "2027-01-14" } } }))} />);
    expect(within(screen.getByRole("region", { name: "Base de junio" })).getByText("Base propia")).toBeInTheDocument();
  });
  it("las flechas llevan el mes de destino en su nombre y miden 44 × 44", () => {
    render(<DistributionView data={data(meScreen())} />);
    const next = screen.getByRole("link", { name: "Mes siguiente: febrero de 2027" });
    expect(next).toHaveAttribute("href", "/plan/distribucion?mes=2027-02");
    expect(next.className).toMatch(/size-11/);
  });

  // «la flecha siguiente deshabilitada en el último mes del horizonte con su motivo (US6.5)».
  it("en el último mes del horizonte la flecha siguiente está desactivada con su motivo", () => {
    render(<DistributionView data={data(meScreen({ month: "2028-01-01", rule: standing("2027-01-01") }))} />);
    expect(screen.queryByRole("link", { name: /Mes siguiente/ })).toBeNull();
    const disabled = screen.getByRole("button", { name: /Mes siguiente/ });
    expect(disabled).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByText("No hay mes siguiente: enero de 2028 es el último que se puede planear.")).toBeInTheDocument();
    expect(screen.getByText("Puedes planear hasta enero de 2028. Más allá no se puede crear un ajuste.")).toBeInTheDocument();
  });

  // «mes futuro siempre como ajuste y mes en curso con el diálogo de D-12 ("Solo este mes" / "Desde este mes", con "… ya
  // tenía un ajuste: se reemplaza")».
  it("un mes futuro siempre se guarda como ajuste, sin diálogo", async () => {
    render(<DistributionEditor data={data(meScreen({ month: "2027-03-01", rule: standing("2027-01-01") }))} variant="page" />);
    expect(screen.getByText("Marzo es un mes futuro: esto se guardará como ajuste de marzo. La distribución vigente no cambia.")).toBeInTheDocument();
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Guardar ajuste de marzo" })); });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(actions.saveDistributionAction).toHaveBeenCalledWith(expect.objectContaining({ kind: "adjustment", month: "2027-03-01", expectedVersion: 4 }));
    expect(actions.saveDistributionAction.mock.calls[0][0].payload.base).toEqual({ mode: "inherit" });
  });
  it("el mes en curso pregunta «Solo este mes» o «Desde este mes»; Guardar espera la elección", async () => {
    render(<DistributionEditor data={data(meScreen())} variant="page" />);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Guardar distribución" })); });
    const dialog = screen.getByRole("dialog", { name: "¿Desde cuándo vale este cambio?" });
    expect(within(dialog).getByRole("button", { name: "Guardar" })).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(within(dialog).getByRole("radio", { name: "Solo este mes" }));
    await act(async () => { fireEvent.click(within(dialog).getByRole("button", { name: "Guardar" })); });
    expect(actions.saveDistributionAction).toHaveBeenCalledWith(expect.objectContaining({ kind: "adjustment", month: "2027-01-01" }));
  });
  it("«Desde este mes» guarda la vigente y avisa si el mes ya tenía un ajuste", async () => {
    render(<DistributionEditor data={data(meScreen({ rule: adjustment("2027-01-01") }))} variant="page" />);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Guardar distribución" })); });
    fireEvent.click(screen.getByRole("radio", { name: "Desde este mes" }));
    expect(screen.getByText("Enero ya tenía un ajuste: se reemplaza.")).toBeInTheDocument();
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Guardar" })); });
    expect(actions.saveDistributionAction).toHaveBeenCalledWith(expect.objectContaining({ kind: "standing", month: "2027-01-01" }));
  });

  // «"Quitar ajuste" en un mes futuro con ajuste (34.15)».
  it("«Quitar ajuste» en un mes futuro con ajuste, con confirmación", async () => {
    render(<DistributionView data={data(meScreen({ month: "2027-03-01", rule: adjustment("2027-03-01") }))} />);
    fireEvent.click(screen.getByRole("button", { name: "Quitar ajuste de marzo" }));
    const dialog = screen.getByRole("alertdialog", { name: "¿Quitar el ajuste de marzo?" });
    await act(async () => { fireEvent.click(within(dialog).getByRole("button", { name: "Quitar ajuste" })); });
    expect(actions.saveDistributionAction).toHaveBeenCalledWith(expect.objectContaining({ kind: "clear", month: "2027-03-01", payload: null, expectedVersion: 4 }));
  });
  it("un mes futuro sin ajuste ofrece crearlo y no quitarlo", () => {
    render(<DistributionView data={data(meScreen({ month: "2027-02-01", rule: standing("2027-01-01") }))} />);
    expect(screen.getByRole("link", { name: "Crear ajuste de febrero" })).toHaveAttribute("href", "/plan/distribucion/editar?contexto=me&mes=2027-02");
    expect(screen.queryByRole("button", { name: /Quitar ajuste/ })).toBeNull();
    expect(screen.getByText("Febrero usa la distribución vigente. Aquí solo ves lo asignado: todavía no hay ejecutado.")).toBeInTheDocument();
  });

  // «mes pasado de solo lectura».
  it("un mes pasado es de solo lectura", () => {
    render(<DistributionView data={data(meScreen({ month: "2026-12-01", rule: standing("2026-11-01") }))} />);
    expect(screen.getByText("Así quedó diciembre. Es solo lectura: un mes pasado no se edita.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Editar|Crear/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Editar|Quitar|Sigue igual/ })).toBeNull();
  });

  // «a 1440, la lista lateral de meses».
  it("la lista de meses del horizonte, con el mes actual marcado", () => {
    render(<DistributionView data={data(meScreen({ month: "2027-03-01", rule: adjustment("2027-03-01") }))} />);
    const list = screen.getByRole("navigation", { name: "Meses del horizonte" });
    const links = within(list).getAllByRole("link");
    expect(links).toHaveLength(13);
    expect(within(list).getByRole("link", { name: /Marzo 2027/ })).toHaveAttribute("aria-current", "page");
  });
});
