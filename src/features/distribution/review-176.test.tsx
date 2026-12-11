// 008 PR B · pre-revisión del gestor del PR #176 — capa: componentes (RTL) y la carga del servidor con sus módulos simulados.
// Cada caso copia el hallazgo que cubre. Datos ficticios.
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import "./test-matchers";

vi.mock("server-only", () => ({}));
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => "/plan/distribucion", useSearchParams: () => new URLSearchParams() }));
const actions = vi.hoisted(() => ({ saveDistributionAction: vi.fn(), checkDistributionWriteAction: vi.fn(), readDistributionAction: vi.fn(), readDistributionHistoryAction: vi.fn() }));
vi.mock("./actions", () => actions);
const db = vi.hoisted(() => ({ distributionScreen: vi.fn(), listGoalsByScope: vi.fn(), loadCouple: vi.fn() }));
vi.mock("@/lib/db/distribution", () => ({ distributionScreen: db.distributionScreen }));
vi.mock("@/lib/db/goals", () => ({ listGoalsByScope: db.listGoalsByScope }));
vi.mock("@/features/couple/load", () => ({ loadCouple: db.loadCouple }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn(async () => ({})) }));

const { loadDistribution } = await import("./load");
const { DistributionView } = await import("./distribution-view");
const { DistributionEditor } = await import("./distribution-editor");
const { data, meScreen, usScreen } = await import("./test-fixtures");

const old = { state: "own" as const, amount_minor: "400000000", written_on: "2026-09-02" };
const staleScreen = (over = {}) => meScreen({ rule: { kind: "standing", month: "2026-09-01", base: old }, ...over });
const adjustment = { kind: "adjustment" as const, month: "2027-03-01", base: { state: "inherited" as const, amount_minor: "400000000", written_on: "2027-01-02" } };

describe("pre-revisión del PR 176", () => {
  beforeEach(() => { vi.clearAllMocks(); });

  // Hallazgo 1 (alto, exactitud financiera): «Si la lectura de la pareja falla por red o timeout al abrir la edición con
  // pareja activa y cifra declarada, el campo "Lo de Nosotros" se oculta y se manda shared_figure_minor: null, así que la
  // cifra se borra en silencio. Distingue "la lectura falló" de "no hay pareja": si falla, { status: "error" }».
  it("1 · si la lectura de la pareja falla, la carga es un error, nunca «sin pareja»", async () => {
    db.loadCouple.mockRejectedValue(new Error("timeout"));
    db.distributionScreen.mockResolvedValue(meScreen());
    db.listGoalsByScope.mockResolvedValue([]);
    expect(await loadDistribution("me", "2027-01-01")).toEqual({ status: "error" });
    expect(await loadDistribution("us", "2027-01-01")).toEqual({ status: "error" });
  });
  it("1 · sin pareja de verdad, Yo carga sin «Lo de Nosotros» y Nosotros responde «sin pareja»", async () => {
    db.loadCouple.mockResolvedValue({ status: "none" });
    db.distributionScreen.mockResolvedValue(meScreen());
    db.listGoalsByScope.mockResolvedValue([]);
    const me = await loadDistribution("me", "2027-01-01");
    expect(me.status === "ok" && me.data.coupleActive).toBe(false);
    expect(await loadDistribution("us", "2027-01-01")).toEqual({ status: "noCouple" });
  });

  // Hallazgo 2: «JT602 en el editor no vuelve a leer: cada "Guardar" repite JT602. Ante JT602, haz readDistributionAction y
  // actualiza la pantalla» (contracts/ui.md, Estados: «Mes cambiado (JT602): vuelve a leer y lo dice»).
  it("2 · ante JT602 el editor vuelve a leer, lo dice y el siguiente guardado usa el mes nuevo", async () => {
    const fresh = meScreen({ current_month: "2027-02-01", month: "2027-02-01", version: 4 });
    actions.saveDistributionAction
      .mockResolvedValueOnce({ status: "rejected", error: "distributionMonthChanged" })
      .mockResolvedValueOnce({ status: "ok", value: { version: 5 } });
    actions.readDistributionAction.mockResolvedValue({ status: "ok", screen: fresh });
    render(<DistributionEditor data={data(meScreen({ month: "2027-02-01" }))} variant="page" />);
    // Febrero es futuro: su ajuste se guarda directo; el servidor responde que el mes cambió.
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Guardar ajuste de febrero" })); });
    expect(actions.readDistributionAction).toHaveBeenCalledWith({ context: "me", month: "2027-02-01" });
    expect(screen.getByRole("alert")).toHaveTextContent("Empezó un mes nuevo. Volvimos a leer la distribución de este mes.");
    // Febrero era futuro y ahora es el mes en curso: el diálogo pregunta desde cuándo.
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Guardar distribución" })); });
    fireEvent.click(screen.getByRole("radio", { name: "Desde este mes" }));
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Guardar" })); });
    expect(actions.saveDistributionAction.mock.calls[1][0]).toEqual(expect.objectContaining({ seenMonth: "2027-02-01", month: "2027-02-01", expectedVersion: 4 }));
  });

  // Hallazgo 3: «"Sigue igual" y "Quitar ajuste" en la vista no tienen onRejected: ante JT601 o JT602 se quedan en bucle
  // con la versión vieja. Refresca ante distributionVersionConflict y distributionMonthChanged, y muestra el aviso».
  it("3 · «Sigue igual» ante JT601 vuelve a leer y lo dice", async () => {
    actions.saveDistributionAction.mockResolvedValue({ status: "rejected", error: "distributionVersionConflict", detail: { currentVersion: 5 } });
    render(<DistributionView data={data(staleScreen())} />);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Sigue igual" })); });
    expect(router.refresh).toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("La distribución cambió en otro lugar. Ya ves lo último; vuelve a intentarlo.");
  });
  it("3 · «Sigue igual» ante JT602 vuelve a leer y dice que empezó un mes nuevo", async () => {
    actions.saveDistributionAction.mockResolvedValue({ status: "rejected", error: "distributionMonthChanged" });
    render(<DistributionView data={data(staleScreen())} />);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Sigue igual" })); });
    expect(router.refresh).toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("Empezó un mes nuevo. Volvimos a leer la distribución de este mes.");
  });

  // Hallazgo 4: «Con "Quitar ajuste", el error y WriteUnknown se pintan fuera del modal (inerte, aria-hidden), y el modal
  // sigue abierto sin mensaje. Muestra el rechazo y WriteUnknown dentro del modal».
  it("4 · «Quitar ajuste» rechazado: el mensaje está dentro del diálogo", async () => {
    actions.saveDistributionAction.mockResolvedValue({ status: "rejected", error: "distributionNoAdjustmentToClear" });
    render(<DistributionView data={data(meScreen({ month: "2027-03-01", rule: adjustment }))} />);
    fireEvent.click(screen.getByRole("button", { name: "Quitar ajuste de marzo" }));
    const dialog = screen.getByRole("alertdialog", { name: "¿Quitar el ajuste de marzo?" });
    await act(async () => { fireEvent.click(within(dialog).getByRole("button", { name: "Quitar ajuste" })); });
    expect(within(dialog).getByRole("alert")).toHaveTextContent("Este mes ya no tiene un ajuste para quitar.");
  });
  it("4 · «Quitar ajuste» con resultado desconocido: «Comprobar estado» está dentro del diálogo", async () => {
    actions.saveDistributionAction.mockResolvedValue({ status: "unknown" });
    render(<DistributionView data={data(meScreen({ month: "2027-03-01", rule: adjustment }))} />);
    fireEvent.click(screen.getByRole("button", { name: "Quitar ajuste de marzo" }));
    const dialog = screen.getByRole("alertdialog", { name: "¿Quitar el ajuste de marzo?" });
    await act(async () => { fireEvent.click(within(dialog).getByRole("button", { name: "Quitar ajuste" })); });
    expect(within(dialog).getByRole("button", { name: "Comprobar estado" })).toBeInTheDocument();
  });

  // Gestor, tras quitar `version` de la clave de la vista: «tras un cambio de versión por props, la siguiente escritura usa
  // la versión nueva» (el refresco ya no vuelve a montar la vista ni el editor en línea).
  it("5 · tras un JT601 y el refresco con la versión 5, «Sigue igual» sale con la versión 5", async () => {
    actions.saveDistributionAction
      .mockResolvedValueOnce({ status: "rejected", error: "distributionVersionConflict", detail: { currentVersion: 5 } })
      .mockResolvedValueOnce({ status: "ok", value: { version: 6 } });
    const { rerender } = render(<DistributionView data={data(staleScreen())} />);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Sigue igual" })); });
    rerender(<DistributionView data={data(staleScreen({ version: 5 }))} />);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Sigue igual" })); });
    expect(actions.saveDistributionAction.mock.calls.map(([input]) => input.expectedVersion)).toEqual([4, 5]);
    expect(actions.saveDistributionAction.mock.calls[1][0].idempotencyKey).not.toBe(actions.saveDistributionAction.mock.calls[0][0].idempotencyKey);
  });
  it("5 · tras un rechazo y el refresco con la versión 5, «Quitar ajuste» sale con la versión 5", async () => {
    actions.saveDistributionAction
      .mockResolvedValueOnce({ status: "rejected", error: "distributionVersionConflict", detail: { currentVersion: 5 } })
      .mockResolvedValueOnce({ status: "ok", value: { version: 6 } });
    const { rerender } = render(<DistributionView data={data(meScreen({ month: "2027-03-01", rule: adjustment }))} />);
    fireEvent.click(screen.getByRole("button", { name: "Quitar ajuste de marzo" }));
    const confirm = () => within(screen.getByRole("alertdialog", { name: "¿Quitar el ajuste de marzo?" })).getByRole("button", { name: "Quitar ajuste" });
    await act(async () => { fireEvent.click(confirm()); });
    rerender(<DistributionView data={data(meScreen({ month: "2027-03-01", rule: adjustment, version: 5 }))} />);
    await act(async () => { fireEvent.click(confirm()); });
    expect(actions.saveDistributionAction.mock.calls.map(([input]) => input.expectedVersion)).toEqual([4, 5]);
  });
  it("5 · el editor en línea abierto sin cambios toma la versión 5 que llega por props", async () => {
    actions.saveDistributionAction.mockResolvedValue({ status: "ok", value: { version: 6 } });
    const { rerender } = render(<DistributionView data={data(meScreen())} />);
    fireEvent.click(screen.getByRole("button", { name: "Editar enero" }));
    rerender(<DistributionView data={data(meScreen({ version: 5 }))} />);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Guardar distribución" })); });
    fireEvent.click(screen.getByRole("radio", { name: "Desde este mes" }));
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Guardar" })); });
    expect(actions.saveDistributionAction.mock.calls[0][0].expectedVersion).toBe(5);
    // El aviso de éxito sigue en la vista (punto 5).
    expect(screen.getByText("Los meses sin ajuste ya la usan; los que tienen ajuste conservan el suyo.")).toBeInTheDocument();
  });
  it("5 · el editor en línea con cambios conserva lo escrito: el guardado va por el conflicto de D-16, nunca lo pisa", async () => {
    actions.saveDistributionAction.mockResolvedValueOnce({ status: "rejected", error: "distributionVersionConflict", detail: { currentVersion: 5 } });
    actions.readDistributionAction.mockResolvedValue({ status: "ok", screen: meScreen({ version: 5 }) });
    actions.readDistributionHistoryAction.mockResolvedValue({ status: "ok", page: { entries: [], next_cursor: null, newest: null } });
    const { rerender } = render(<DistributionView data={data(meScreen())} />);
    fireEvent.click(screen.getByRole("button", { name: "Editar enero" }));
    const day = () => within(screen.getByRole("group", { name: "Día a día" })).getAllByLabelText("Importe")[0] as HTMLInputElement;
    fireEvent.change(day(), { target: { value: "1234000" } });
    rerender(<DistributionView data={data(meScreen({ version: 5 }))} />);
    expect(day().value).toContain("1.234.000");
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Guardar distribución" })); });
    fireEvent.click(screen.getByRole("radio", { name: "Desde este mes" }));
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Guardar" })); });
    expect(screen.getByRole("button", { name: "Aplicar lo mío sobre la versión 5" })).toBeInTheDocument();
  });

  // F176-01 (GPT, integridad financiera): «JT602 seguido de una relectura con otra versión, en la que la pareja cambió
  // campos, no debe pisarlos en silencio, sino llegar al conflicto» (D-16, con el borrador y su referencia original).
  it("F176-01 · JT602 y una relectura con otra versión de la pareja: llega al conflicto, no pisa sus cambios", async () => {
    // Sara guardó la versión 5 (día a día de $800.000 a $900.000) entre el rechazo y la relectura.
    const fresh = usScreen({ current_month: "2027-02-01", month: "2027-02-01", version: 5,
      allocations: usScreen().allocations.map((a) => (a.destination === "day_to_day" ? { ...a, amount_minor: "90000000" } : a)) });
    actions.saveDistributionAction
      .mockResolvedValueOnce({ status: "rejected", error: "distributionMonthChanged" })
      .mockResolvedValueOnce({ status: "ok", value: { version: 6 } });
    actions.readDistributionAction.mockResolvedValue({ status: "ok", screen: fresh });
    actions.readDistributionHistoryAction.mockResolvedValue({ status: "ok", page: { entries: [{
      source: "us", recorded_at: "2027-02-01T14:12:00Z", author: "partner", kind: "operation",
      operation: { choice: "from_now_on", month: "2027-02-01", version_before: 4, version_after: 5, revisions: [] }, segments: null,
    }], next_cursor: null, newest: "n1" } });
    render(<DistributionEditor data={data(usScreen({ month: "2027-02-01" }))} variant="page" />);
    const commitments = within(screen.getByRole("group", { name: "Compromisos recurrentes" })).getAllByLabelText("Importe")[0] as HTMLInputElement;
    fireEvent.change(commitments, { target: { value: "1250000" } });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Guardar ajuste de febrero" })); });
    // El aviso de conflicto, con lo que cambió Sara y lo escrito conservado; no el «mes nuevo» con el borrador viejo.
    expect(screen.getByRole("alert")).toHaveTextContent("Sara cambió esta distribución mientras la editabas. Revisa sus cambios.");
    expect(screen.getByRole("region", { name: "Lo que cambió Sara · versión 5" })).toHaveTextContent("$900.000");
    expect(screen.getByRole("region", { name: "Lo que escribiste (se conserva)" })).toHaveTextContent("$1.250.000");
    // «Aplicar lo mío» lleva sus $900.000 y mis $1.250.000 sobre la versión 5.
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Aplicar lo mío sobre la versión 5" })); });
    const sent = actions.saveDistributionAction.mock.calls[1][0];
    expect(sent.expectedVersion).toBe(5);
    expect(sent.payload.allocations).toEqual(expect.arrayContaining([
      { destination: "day_to_day", amount_minor: "90000000" },
      { destination: "commitments", amount_minor: "125000000" },
    ]));
  });
});
