// 008 PR B · T061 — capa: componentes (RTL). US7: editar Nosotros a la vez y el historial (08·9, 08·10; D-16, D-17; 34.20).
// Datos ficticios: Tomás edita la versión 4 y Sara guardó la 5.
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import "./test-matchers";

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => "/plan/distribucion", useSearchParams: () => new URLSearchParams() }));
const actions = vi.hoisted(() => ({ saveDistributionAction: vi.fn(), checkDistributionWriteAction: vi.fn(), readDistributionAction: vi.fn(), readDistributionHistoryAction: vi.fn() }));
vi.mock("./actions", () => actions);

const { DistributionView } = await import("./distribution-view");
const { DistributionEditor } = await import("./distribution-editor");
const { FUND, data, meScreen, usScreen } = await import("./test-fixtures");

const amountIn = (group: string) => within(screen.getByRole("group", { name: group })).getAllByLabelText("Importe")[0] as HTMLInputElement;
const type = (input: HTMLElement, value: string) => fireEvent.change(input, { target: { value } });
// La versión 5 de Sara: día a día de $800.000 a $900.000.
const fresh = usScreen({ version: 5, allocations: usScreen().allocations.map((a) => (a.destination === "day_to_day" ? { ...a, amount_minor: "90000000" } : a)) });
const history = (entries: object[], newest: string | null = "n1") => ({ status: "ok", page: { entries, next_cursor: null, newest } });
const op = (author: "me" | "partner", version: number, choice = "from_now_on", recorded = "2027-01-14T14:12:00Z") => ({
  source: "us", recorded_at: recorded, author, kind: "operation", operation: { choice, month: "2027-01-01", version_before: version - 1, version_after: version, revisions: [] }, segments: null,
});

async function saveCurrent() {
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Guardar distribución" })); });
  fireEvent.click(screen.getByRole("radio", { name: "Desde este mes" }));
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Guardar" })); });
}

describe("T061 · US7 · conflicto e historial", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    actions.saveDistributionAction.mockResolvedValueOnce({ status: "rejected", error: "distributionVersionConflict", detail: { currentVersion: 5 } });
    actions.readDistributionAction.mockResolvedValue({ status: "ok", screen: fresh });
    actions.readDistributionHistoryAction.mockResolvedValue(history([op("partner", 5)]));
  });

  // «conflicto JT601 con lo cambiado y las tres acciones de D-16».
  it("JT601: dice quién cambió, qué cambió, lo que escribiste, y lleva el foco al mensaje", async () => {
    render(<DistributionEditor data={data(usScreen())} variant="page" />);
    type(amountIn("Compromisos recurrentes"), "1250000");
    await saveCurrent();
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Sara cambió esta distribución mientras la editabas. Revisa sus cambios.");
    expect(alert).toHaveFocus();
    const theirs = screen.getByRole("region", { name: "Lo que cambió Sara · versión 5" });
    expect(theirs).toHaveTextContent("Día a día");
    expect(theirs).toHaveTextContent("$800.000");
    expect(theirs).toHaveTextContent("$900.000");
    const mine = screen.getByRole("region", { name: "Lo que escribiste (se conserva)" });
    expect(mine).toHaveTextContent("Compromisos recurrentes");
    expect(mine).toHaveTextContent("$1.250.000");
    for (const name of ["Aplicar lo mío sobre la versión 5", "Revisar los cambios de Sara", "Descartar lo mío"]) expect(screen.getByRole("button", { name })).toBeInTheDocument();
  });

  // «"Aplicar lo mío sobre la versión N" en el cliente: toma la versión nueva, aplica solo los campos cambiados respecto de
  // la vista, envía la carga completa con la versión nueva y una clave nueva».
  it("«Aplicar lo mío» envía la versión nueva con solo mis cambios aplicados y una clave nueva", async () => {
    actions.saveDistributionAction.mockResolvedValueOnce({ status: "ok", value: { version: 6 } });
    render(<DistributionEditor data={data(usScreen())} variant="page" />);
    type(amountIn("Compromisos recurrentes"), "1250000");
    await saveCurrent();
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Aplicar lo mío sobre la versión 5" })); });
    const [first, second] = actions.saveDistributionAction.mock.calls.map(([input]) => input);
    expect(second.expectedVersion).toBe(5);
    expect(second.idempotencyKey).not.toBe(first.idempotencyKey);
    expect(second.kind).toBe(first.kind);
    expect(second.payload.allocations).toEqual([
      { destination: "day_to_day", amount_minor: "90000000" },
      { destination: "commitments", amount_minor: "125000000" },
      { destination: "goal", goal_id: FUND, amount_minor: "20000000" },
    ]);
  });
  it("si vuelve a haber conflicto, vuelve a avisar", async () => {
    actions.saveDistributionAction.mockResolvedValueOnce({ status: "rejected", error: "distributionVersionConflict", detail: { currentVersion: 6 } });
    actions.readDistributionAction.mockResolvedValueOnce({ status: "ok", screen: fresh }).mockResolvedValueOnce({ status: "ok", screen: { ...fresh, version: 6 } });
    actions.readDistributionHistoryAction.mockResolvedValueOnce(history([op("partner", 5)])).mockResolvedValueOnce(history([op("partner", 6)]));
    render(<DistributionEditor data={data(usScreen())} variant="page" />);
    type(amountIn("Compromisos recurrentes"), "1250000");
    await saveCurrent();
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Aplicar lo mío sobre la versión 5" })); });
    expect(screen.getByRole("button", { name: "Aplicar lo mío sobre la versión 6" })).toBeInTheDocument();
  });
  it("«Revisar los cambios de …» muestra la versión nueva sin escribir", async () => {
    render(<DistributionEditor data={data(usScreen())} variant="page" />);
    type(amountIn("Compromisos recurrentes"), "1250000");
    await saveCurrent();
    fireEvent.click(screen.getByRole("button", { name: "Revisar los cambios de Sara" }));
    expect(screen.getByRole("dialog", { name: "La versión 5" })).toHaveTextContent("$900.000");
    expect(actions.saveDistributionAction).toHaveBeenCalledTimes(1);
  });
  it("«Descartar lo mío» vuelve a leer sin escribir", async () => {
    render(<DistributionEditor data={data(usScreen())} variant="page" />);
    type(amountIn("Compromisos recurrentes"), "1250000");
    await saveCurrent();
    fireEvent.click(screen.getByRole("button", { name: "Descartar lo mío" }));
    expect(actions.saveDistributionAction).toHaveBeenCalledTimes(1);
    expect(router.refresh).toHaveBeenCalled();
    expect(amountIn("Día a día").value).toBe("900.000");
  });
  it("en Yo, el cambio de otro dispositivo no nombra a nadie", async () => {
    actions.readDistributionAction.mockResolvedValue({ status: "ok", screen: meScreen({ version: 5 }) });
    actions.readDistributionHistoryAction.mockResolvedValue(history([op("me", 5)]));
    render(<DistributionEditor data={data(meScreen())} variant="page" />);
    await saveCurrent();
    expect(screen.getByRole("alert")).toHaveTextContent("Esta distribución cambió desde otro dispositivo mientras la editabas.");
    expect(screen.getByRole("button", { name: "Revisar los cambios del otro dispositivo" })).toBeInTheDocument();
  });

  // «JT602 vuelve a leer y lo dice».
  it("JT602: vuelve a leer y lo dice", async () => {
    actions.saveDistributionAction.mockReset().mockResolvedValue({ status: "rejected", error: "distributionMonthChanged" });
    // Sin escrituras ajenas: la relectura trae la misma versión (con otra versión es conflicto, F176-01 en review-176).
    actions.readDistributionAction.mockResolvedValue({ status: "ok", screen: usScreen({ current_month: "2027-02-01" }) });
    render(<DistributionEditor data={data(usScreen())} variant="page" />);
    await saveCurrent();
    expect(screen.getByRole("alert")).toHaveTextContent("Empezó un mes nuevo. Volvimos a leer la distribución de este mes.");
    expect(router.refresh).toHaveBeenCalled();
  });

  // «historial detrás de "Ver historial" (hoja a 390, panel a 1440 que no tapa los destinos; D-17) con autor, fecha y
  // versión, una entrada por operación, los cambios de cifra por tramos sin versión en Nosotros (34.20), y "hay algo nuevo"
  // con newest; el foco vuelve al disparador al cerrar».
  it("el historial: autor, fecha y versión; la cifra de lo común por tramos y sin versión; el foco vuelve al cerrar", async () => {
    actions.readDistributionHistoryAction.mockReset().mockResolvedValue(history([
      op("partner", 5, "from_now_on", "2027-01-14T14:12:00Z"),
      { source: "partner", recorded_at: "2027-01-02T13:05:00Z", author: "partner", kind: "figure_change", operation: null, segments: [{ from: "2027-01-01", to: null, before_minor: "120000000", after_minor: "150000000" }] },
      op("me", 4, "first_distribution", "2027-01-02T13:00:00Z"),
    ]));
    render(<DistributionView data={data(usScreen())} />);
    const trigger = screen.getByRole("button", { name: "Ver historial" });
    trigger.focus(); // como un clic o Enter de verdad, que dejan el foco en el disparador
    await act(async () => { fireEvent.click(trigger); });
    const panel = screen.getByRole("dialog", { name: "Historial de Nosotros" });
    const items = within(panel).getAllByRole("listitem");
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent("14 ene, 9:12");
    expect(items[0]).toHaveTextContent("Sara");
    expect(items[0]).toHaveTextContent("versión 5");
    expect(items[0]).toHaveTextContent("Cambió la distribución vigente desde enero.");
    expect(items[1]).toHaveTextContent("Cifra de lo común · no cambia la versión");
    expect(items[1]).toHaveTextContent("Cambió lo que planea destinar a lo común, de $1.200.000 a $1.500.000.");
    expect(items[1]).not.toHaveTextContent(/versión [0-9]/);
    expect(items[2]).toHaveTextContent("Tú");
    expect(items[2]).toHaveTextContent("Creaste la distribución de enero.");
    await act(async () => { fireEvent.click(within(panel).getByRole("button", { name: "Cerrar" })); });
    // El foco vuelve cuando la hoja termina de salir (su animación de cierre).
    await waitFor(() => expect(trigger).toHaveFocus());
  });
  it("«hay algo nuevo» cuando la primera página trae otro `newest`", async () => {
    actions.readDistributionHistoryAction.mockReset()
      .mockResolvedValueOnce(history([op("partner", 5)], "n1"))
      .mockResolvedValueOnce(history([op("partner", 6), op("partner", 5)], "n2"));
    const { rerender } = render(<DistributionView data={data(usScreen())} />);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Ver historial" })); });
    await act(async () => { rerender(<DistributionView data={data(usScreen({ version: 6 }))} />); });
    expect(screen.getByText("Hay algo nuevo en el historial.")).toBeInTheDocument();
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Ver lo nuevo" })); });
    expect(within(screen.getByRole("dialog", { name: "Historial de Nosotros" })).getAllByRole("listitem")).toHaveLength(2);
  });
});
