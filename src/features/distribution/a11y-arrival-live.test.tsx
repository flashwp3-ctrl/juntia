// Verificación por agentes, 15 dic 2026 — capa: componentes (RTL). El foco al llegar a la vista del mes tras guardar (también
// tras «Aplicar lo mío»), el anuncio con retardo de «Sin asignar» mientras se escribe (M8) y la lectura de «Pagado con meta»
// y del ejecutado negativo (M2). Datos ficticios (test-fixtures.ts).
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/lib/copy/es";
import "./test-matchers";

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => "/plan/distribucion", useSearchParams: () => new URLSearchParams() }));
const actions = vi.hoisted(() => ({ saveDistributionAction: vi.fn(), checkDistributionWriteAction: vi.fn(), readDistributionAction: vi.fn(), readDistributionHistoryAction: vi.fn() }));
vi.mock("./actions", () => actions);

const { DistributionView } = await import("./distribution-view");
const { DistributionEditor } = await import("./distribution-editor");
const { data, meEmpty, meScreen, usScreen } = await import("./test-fixtures");

const KEY = "juntia:focus-on-arrival";
const c = copy.distribution;
const amountIn = (group: string) => within(screen.getByRole("group", { name: group })).getAllByLabelText("Importe")[0] as HTMLInputElement;
const type = (input: HTMLElement, value: string) => fireEvent.change(input, { target: { value } });
const live = () => document.querySelector("[data-live-unassigned]")!;

beforeEach(() => { vi.clearAllMocks(); window.sessionStorage.clear(); });
afterEach(() => { cleanup(); vi.useRealTimers(); window.sessionStorage.clear(); });

describe("foco al llegar a la vista del mes", () => {
  it("con la marca de quien guardó, el mes recibe el foco y el aviso de lo guardado es su descripción", () => {
    window.sessionStorage.setItem(KEY, String(Date.now()));
    render(<DistributionView data={data(meScreen())} saved="created" />);
    const heading = screen.getByRole("heading", { name: "Enero 2027" });
    expect(heading).toHaveFocus();
    expect(document.getElementById(heading.getAttribute("aria-describedby")!)).toHaveTextContent(c.saved.created);
  });
  it("sin marca (entrada por URL o recarga), el foco no se mueve", () => {
    render(<DistributionView data={data(meScreen())} />);
    expect(document.activeElement).toBe(document.body);
  });
  it("también sin distribución: el mes recibe el foco con la marca", () => {
    window.sessionStorage.setItem(KEY, String(Date.now()));
    render(<DistributionView data={data(meEmpty())} />);
    expect(screen.getByRole("heading", { name: "Enero 2027" })).toHaveFocus();
  });

  it("«Guardar distribución» en la pantalla de edición deja la marca antes de navegar", async () => {
    actions.saveDistributionAction.mockResolvedValue({ status: "ok", value: { version: 1 } });
    render(<DistributionEditor data={data(meEmpty())} variant="page" />);
    type(amountIn("Día a día"), "1000000");
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Guardar distribución" })); });
    expect(router.push).toHaveBeenCalledWith("/plan/distribucion?mes=2027-01&listo=created");
    expect(window.sessionStorage.getItem(KEY)).not.toBeNull();
  });
  it("«Aplicar lo mío sobre la versión N» deja la marca al guardar y navegar", async () => {
    const fresh = usScreen({ version: 5 });
    actions.saveDistributionAction
      .mockResolvedValueOnce({ status: "rejected", error: "distributionVersionConflict", detail: { currentVersion: 5 } })
      .mockResolvedValueOnce({ status: "ok", value: { version: 6 } });
    actions.readDistributionAction.mockResolvedValue({ status: "ok", screen: fresh });
    actions.readDistributionHistoryAction.mockResolvedValue({ status: "ok", page: { entries: [], next_cursor: null, newest: null } });
    render(<DistributionEditor data={data(usScreen())} variant="page" />);
    type(amountIn("Compromisos recurrentes"), "1250000");
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Guardar distribución" })); });
    fireEvent.click(screen.getByRole("radio", { name: "Desde este mes" }));
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Guardar" })); });
    expect(window.sessionStorage.getItem(KEY)).toBeNull();
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Aplicar lo mío sobre la versión 5" })); });
    expect(router.push).toHaveBeenCalledTimes(1);
    expect(window.sessionStorage.getItem(KEY)).not.toBeNull();
  });
});

describe("«Sin asignar» para el lector mientras se escribe (M8)", () => {
  it("una región viva cortés, vacía al abrir, que dice solo la cifra nueva tras la última tecla", () => {
    vi.useFakeTimers();
    render(<DistributionEditor data={data(meScreen())} variant="page" />);
    expect(live()).toHaveAttribute("aria-live", "polite");
    expect(live().textContent).toBe("");
    type(amountIn("Día a día"), "1100000");
    act(() => { vi.advanceTimersByTime(500); });
    type(amountIn("Día a día"), "1100000");
    type(amountIn("Día a día"), "1120000");
    act(() => { vi.advanceTimersByTime(700); });
    expect(live().textContent).toBe("");
    act(() => { vi.advanceTimersByTime(200); });
    expect(live().textContent).toBe("Sin asignar: $30.000");
    type(amountIn("Día a día"), "1200000");
    act(() => { vi.advanceTimersByTime(800); });
    expect(live().textContent).toBe("Asignaste $50.000 más de lo que indicaste");
    type(amountIn("Día a día"), "1150000");
    act(() => { vi.advanceTimersByTime(800); });
    expect(live().textContent).toBe("Todo repartido");
  });
  it("en Nosotros dice «Sin asignar» con la cifra de los dos", () => {
    vi.useFakeTimers();
    render(<DistributionEditor data={data(usScreen())} variant="page" />);
    type(amountIn("Día a día"), "900000");
    act(() => { vi.advanceTimersByTime(800); });
    expect(live().textContent).toMatch(/^Sin asignar: \$/);
  });
});

describe("«Pagado con meta» y el ejecutado negativo (M2)", () => {
  it("la línea dice de dónde sale y que no se suma ni se compara con lo asignado, en Yo y en Nosotros", () => {
    render(<DistributionView data={data(meScreen())} />);
    expect(within(screen.getByRole("listitem", { name: "Día a día" })).getByText(c.destinations.paidWithGoalNote)).toBeInTheDocument();
    expect(c.destinations.paidWithGoalNote).toMatch(/no se suma ni se compara con lo asignado/);
    cleanup();
    const rows = usScreen().destinations.map((r) => (r.shown_as === "day_to_day" ? { ...r, paid_with_goal_minor: "30000000" } : r));
    render(<DistributionView data={data(usScreen({ destinations: rows }))} />);
    expect(within(screen.getByRole("listitem", { name: "Día a día" })).getByText(c.destinations.paidWithGoalNoteUs)).toBeInTheDocument();
  });
  it("«Cómo se lee esta vista» explica el ejecutado negativo y «Pagado con meta»", () => {
    render(<DistributionView data={data(meScreen())} />);
    const disclosure = screen.getByText(/Cómo se lee esta vista/).closest("details")!;
    expect(within(disclosure).getByText(/queda negativo/)).toBeInTheDocument();
    expect(within(disclosure).getByText(/^«Pagado con meta» dice cuánto/)).toBeInTheDocument();
    expect(disclosure).toHaveTextContent(`${c.notes.items.length} notas`);
  });
});
