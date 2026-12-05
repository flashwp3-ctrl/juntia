// 006 PR B · T061 — capa: componentes (Vitest + RTL). El campo «Plan» de Editar gasto (06·5f, 06·9b; FR-052; Q6): muestra
// el plan del gasto; elegir otro, o quitarlo, guarda en el acto con set_expense_outing (su propia escritura y su clave);
// un privado puede ir a un plan de la pareja (Q6); con el plan cerrado, el campo se bloquea y dice cómo seguir.
import { configure, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/lib/copy/es";
import type { PickerPlan } from "@/features/outings/model";
import type { ExpensePlanSource } from "@/features/outings/outing-picker";
import { AnnotateProvider } from "./annotate-provider";
import { TransactionActions } from "./transaction-actions";
import type { SavedTransaction } from "./types";

configure({ asyncUtilTimeout: 5000 });
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(), useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }), usePathname: () => "/actividad/x" }));

const expense: SavedTransaction = { id: "7d1b2a52-35e8-4c4c-9e43-9b7e0f1c2a10", type: "expense", categoryId: "market", transactionDate: "2026-12-06", description: "Desayuno en San Alberto", amountMinor: "6800000", version: 2 };
const plan = (over: Partial<PickerPlan> & { id: string; name: string }): PickerPlan => ({ scope: "couple", startsOn: null, endsOn: null, status: "active", createdAt: "2026-11-20T00:00:00Z", ...over });
const CARTAGENA = plan({ id: "c0000000-0000-4000-8000-000000000001", name: "Cartagena" });
const PUEBLO = plan({ id: "c0000000-0000-4000-8000-000000000003", name: "Ir al pueblo", scope: "me" });
const C2024 = plan({ id: "c0000000-0000-4000-8000-000000000004", name: "Cartagena 2024", status: "closed" });

function setup(current: PickerPlan | null, plans = [CARTAGENA, PUEBLO]) {
  const user = userEvent.setup();
  const source: ExpensePlanSource = {
    load: vi.fn(async () => ({ ok: true as const, current, plans })),
    set: vi.fn(async (input) => ({ status: "ok" as const, value: { transactionId: input.transactionId, outingId: input.outingId } })),
    check: vi.fn(async () => ({ state: "not_found" as const })),
  };
  render(<AnnotateProvider actions={{ create: vi.fn(), update: vi.fn(), voidTransaction: vi.fn() }} today="2026-12-07" expensePlan={source}>
    <TransactionActions transaction={expense} backHref="/actividad" />
  </AnnotateProvider>);
  return { user, source };
}
const openEdit = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(screen.getByRole("button", { name: copy.detail.edit }));
  return screen.findByRole("dialog", { name: copy.annotate.editTitle.expense });
};
afterEach(() => vi.clearAllMocks());

describe("Plan en Editar gasto (06·5f, 06·9b)", { timeout: 15000 }, () => {
  it("F130-9: mientras solo se guarda el plan (promesa sin resolver), × y Escape no cierran la hoja; al resolverse, el plan queda", async () => {
    const { user, source } = setup(CARTAGENA);
    let resolve!: (value: Awaited<ReturnType<ExpensePlanSource["set"]>>) => void;
    vi.mocked(source.set).mockImplementation(() => new Promise((done) => { resolve = done; }));
    const dialog = await openEdit(user);
    await user.click(await screen.findByRole("button", { name: copy.outings.picker.rowLabel("Cartagena") }));
    await user.click(within(screen.getByRole("group", { name: copy.outings.picker.listTitle })).getByRole("radio", { name: /Ir al pueblo/ }));
    await vi.waitFor(() => expect(source.set).toHaveBeenCalledTimes(1));
    await user.keyboard("{Escape}");
    await user.click(within(dialog).getByRole("button", { name: copy.annotate.close }));
    expect(screen.getByRole("dialog", { name: copy.annotate.editTitle.expense })).toBeTruthy();
    expect(screen.queryByRole("alertdialog")).toBeNull();
    resolve({ status: "ok", value: { transactionId: expense.id, outingId: PUEBLO.id } });
    expect(await screen.findByRole("button", { name: copy.outings.picker.rowLabel("Ir al pueblo") })).toBeTruthy();
    // Ya sin escritura en curso y sin cambios, cerrar cierra.
    await user.keyboard("{Escape}");
    await vi.waitFor(() => expect(screen.queryByRole("dialog", { name: copy.annotate.editTitle.expense })).toBeNull());
  });

  it("F130-2: con un resultado desconocido, la hoja se bloquea (sin otro plan, sin guardar, cerrar pregunta) y Reintentar lleva la misma clave", async () => {
    const { user, source } = setup(CARTAGENA);
    vi.mocked(source.set).mockResolvedValue({ status: "unknown" });
    const dialog = await openEdit(user);
    await user.click(await screen.findByRole("button", { name: copy.outings.picker.rowLabel("Cartagena") }));
    await user.click(within(screen.getByRole("group", { name: copy.outings.picker.listTitle })).getByRole("radio", { name: /Ir al pueblo/ }));
    const retry = await screen.findByRole("button", { name: copy.writes.retry });
    expect(retry.matches(":disabled")).toBe(false);
    expect(screen.getByRole("button", { name: copy.writes.check }).matches(":disabled")).toBe(false);
    expect(screen.getByRole("button", { name: /^Plan: / }).matches(":disabled")).toBe(true);
    const saveButton = within(dialog).getByRole("button", { name: copy.annotate.saveChanges });
    expect(saveButton.matches(":disabled") || saveButton.getAttribute("aria-disabled") === "true").toBe(true);
    await user.keyboard("{Escape}");
    expect(await screen.findByRole("alertdialog", { name: copy.annotate.uncertain.title })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: copy.annotate.uncertain.retry }));
    const calls = vi.mocked(source.set).mock.calls.map(([payload]) => payload);
    expect(calls).toHaveLength(2);
    expect(calls[1]!.idempotencyKey).toBe(calls[0]!.idempotencyKey);
    expect(calls[1]!.outingId).toBe(PUEBLO.id);
  });

  it("muestra el plan del gasto; un privado ve sus planes y los de la pareja (Q6); elegir guarda en el acto", async () => {
    const { user, source } = setup(CARTAGENA);
    await openEdit(user);
    await user.click(await screen.findByRole("button", { name: copy.outings.picker.rowLabel("Cartagena") }));
    const list = screen.getByRole("group", { name: copy.outings.picker.listTitle });
    expect(within(list).getByText("Ir al pueblo")).toBeTruthy();
    expect(screen.getByText(copy.outings.picker.editFooter.private)).toBeTruthy();
    await user.click(within(list).getByRole("radio", { name: /Ir al pueblo/ }));
    expect(source.set).toHaveBeenCalledWith(expect.objectContaining({ transactionId: expense.id, outingId: PUEBLO.id }));
    expect(await screen.findByRole("button", { name: copy.outings.picker.rowLabel("Ir al pueblo") })).toBeTruthy();
  });

  it("quitar el plan guarda outingId null, con una clave por intención", async () => {
    const { user, source } = setup(CARTAGENA);
    await openEdit(user);
    await screen.findByRole("button", { name: copy.outings.picker.rowLabel("Cartagena") });
    await user.click(screen.getByRole("button", { name: copy.outings.picker.clear }));
    expect(source.set).toHaveBeenCalledWith(expect.objectContaining({ outingId: null }));
    expect(vi.mocked(source.set).mock.calls[0]![0].idempotencyKey).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("06·9b: con el plan cerrado, el campo se bloquea y dice que hay que reabrirlo", async () => {
    const { user, source } = setup(C2024);
    await openEdit(user);
    const row = await screen.findByRole("button", { name: copy.outings.picker.rowLabel("Cartagena 2024") });
    expect(row.matches(":disabled")).toBe(true);
    expect(screen.getByText(copy.outings.errors.outingClosedRemove("Cartagena 2024"))).toBeTruthy();
    expect(screen.queryByRole("button", { name: copy.outings.picker.clear })).toBeNull();
    expect(source.set).not.toHaveBeenCalled();
  });

  it("un rechazo devuelve el plan anterior y lo dice", async () => {
    const { user, source } = setup(CARTAGENA);
    vi.mocked(source.set).mockResolvedValueOnce({ status: "rejected", error: "outingClosed" });
    await openEdit(user);
    await user.click(await screen.findByRole("button", { name: copy.outings.picker.rowLabel("Cartagena") }));
    await user.click(within(screen.getByRole("group", { name: copy.outings.picker.listTitle })).getByRole("radio", { name: /Ir al pueblo/ }));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByRole("button", { name: copy.outings.picker.rowLabel("Cartagena") })).toBeTruthy();
  });
});
