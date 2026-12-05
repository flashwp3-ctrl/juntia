// 006 PR B · T050 — capa: componentes (Vitest + RTL). La fila «Plan» de Anotar (06·5; FR-050, FR-051; Q18): sin planes
// compatibles no aparece; la sugerencia no viene seleccionada y guardar sin tocarla no lleva plan; un toque la asigna; en
// Yo solo hay planes personales y en Nosotros solo los de la pareja; cambiar de contexto quita el plan que ya no vale y
// lo dice con «Deshacer»; un plan cerrado mientras se anotaba se rechaza con su texto.
import { configure, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/lib/copy/es";
import type { PickerPlan } from "@/features/outings/model";
import { AnnotateProvider, useAnnotate } from "./annotate-provider";
import type { ExpenseActions, SavedTransaction } from "./types";
import type { CoupleForSheet, SavedShared, SharedActions } from "./shared-types";

configure({ asyncUtilTimeout: 5000 });
const outingActions = vi.hoisted(() => ({ createOutingAction: vi.fn(), updateOutingAction: vi.fn(), outingWriteStatusAction: vi.fn() }));
vi.mock("@/features/outings/actions", () => outingActions);
vi.mock("@/features/account/account-context", () => ({ useAccount: () => ({ couple: "active" }) }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(), useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }), usePathname: () => "/" }));

const SARA = "11111111-1111-4111-8111-111111111111";
const TOMAS = "22222222-2222-4222-8222-222222222222";
const couple: CoupleForSheet = { members: [{ userId: SARA, name: "Sara", joinOrder: 1, isMe: true }, { userId: TOMAS, name: "Tomás", joinOrder: 2, isMe: false }], last: null };
const plan = (over: Partial<PickerPlan> & { id: string; name: string }): PickerPlan =>
  ({ scope: "couple", startsOn: null, endsOn: null, status: "active", createdAt: "2026-11-20T00:00:00Z", ...over });
// Fechas amplias: «hoy» (todayInBogota) cae dentro sin fijar el reloj.
const CARTAGENA = plan({ id: "c0000000-0000-4000-8000-000000000001", name: "Cartagena", startsOn: "2026-01-01", endsOn: "2099-12-31" });
const BODA = plan({ id: "c0000000-0000-4000-8000-000000000002", name: "Boda de Ana" });
const PUEBLO = plan({ id: "c0000000-0000-4000-8000-000000000003", name: "Ir al pueblo", scope: "me" });

const savedPrivate = (): SavedTransaction => ({ id: "7d1b2a52-35e8-4c4c-9e43-9b7e0f1c2a10", type: "expense", categoryId: "market", transactionDate: "2026-12-01", description: null, amountMinor: "6800000", version: 1 });
const savedShared = (): SavedShared => ({
  id: "9d1b2a52-35e8-4c4c-9e43-9b7e0f1c2a10", categoryId: "market", transactionDate: "2026-12-01", description: null, amountMinor: "6800000", payerUserId: SARA,
  splitMode: "equal", splitPercents: null, parts: { [SARA]: "3400000", [TOMAS]: "3400000" }, version: 1, createdBy: SARA, updatedBy: null, updatedAt: "2026-12-01T15:00:00.000Z", movedFromMe: false,
});

function Trigger() {
  const { openFrom } = useAnnotate();
  return <button type="button" onClick={(event) => openFrom(event.currentTarget)}>{copy.nav.annotate}</button>;
}

function setup({ plans = [CARTAGENA, BODA, PUEBLO], context = "us" as "me" | "us", shared }: { plans?: PickerPlan[]; context?: "me" | "us"; shared?: Partial<SharedActions> } = {}) {
  const user = userEvent.setup();
  const priv: ExpenseActions = {
    create: vi.fn<ExpenseActions["create"]>(async () => ({ ok: true, value: savedPrivate() })),
    update: vi.fn(), voidTransaction: vi.fn(),
  } as unknown as ExpenseActions;
  const sharedActions: SharedActions = {
    create: vi.fn<SharedActions["create"]>(async () => ({ status: "ok", value: savedShared() })),
    update: vi.fn(), voidShared: vi.fn(), check: vi.fn(async () => ({ state: "not_found" as const })), ...shared,
  } as unknown as SharedActions;
  const load = vi.fn(async () => ({ ok: true as const, plans }));
  render(
    <AnnotateProvider actions={priv} sharedActions={sharedActions} couple={couple} context={context} today="2026-12-01" outingPicker={{ load }}>
      <Trigger />
    </AnnotateProvider>,
  );
  return { user, priv, sharedActions, load };
}
const open = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(screen.getByRole("button", { name: copy.nav.annotate }));
  return screen.findByRole("dialog", { name: copy.annotate.title.expense });
};
const fill = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.type(screen.getByRole("textbox", { name: copy.annotate.amount }), "68000");
  await user.click(screen.getByRole("radio", { name: copy.categories.market }));
};
const save = (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByRole("button", { name: /^Guardar/ }));
const row = () => screen.queryByRole("button", { name: /^Plan: / });

afterEach(() => vi.clearAllMocks());

describe("La fila «Plan» en Anotar (06·5)", { timeout: 15000 }, () => {
  it("06·5a: sin planes compatibles con el contexto, no hay fila", async () => {
    const { user, load } = setup({ plans: [PUEBLO] });
    await open(user);
    await vi.waitFor(() => expect(load).toHaveBeenCalled());
    expect(row()).toBeNull();
  });

  it("06·5b: la sugerencia no viene seleccionada; guardar sin tocarla no lleva plan", async () => {
    const { user, sharedActions } = setup();
    await open(user);
    expect((await screen.findByRole("button", { name: copy.outings.picker.rowLabel(null) }))).toBeTruthy();
    expect(screen.getByRole("button", { name: copy.outings.picker.suggestion("Cartagena") })).toBeTruthy();
    await fill(user);
    await save(user);
    const payload = vi.mocked(sharedActions.create).mock.calls[0]![0];
    expect(payload).not.toHaveProperty("outingId");
  });

  it("un toque en la sugerencia asigna el plan y viaja con el gasto (06·5d)", async () => {
    const { user, sharedActions } = setup();
    await open(user);
    await user.click(await screen.findByRole("button", { name: copy.outings.picker.suggestion("Cartagena") }));
    expect(screen.getByRole("button", { name: copy.outings.picker.rowLabel("Cartagena") })).toBeTruthy();
    expect(screen.queryByRole("button", { name: copy.outings.picker.suggestion("Cartagena") })).toBeNull();
    await fill(user);
    await save(user);
    expect(vi.mocked(sharedActions.create).mock.calls[0]![0]).toMatchObject({ outingId: CARTAGENA.id });
  });

  it("elegir el plan después de llenar el gasto también lo lleva (la hoja no guarda con un plan viejo)", async () => {
    const { user, sharedActions } = setup();
    await open(user);
    await fill(user);
    await user.click(await screen.findByRole("button", { name: copy.outings.picker.suggestion("Cartagena") }));
    await save(user);
    expect(vi.mocked(sharedActions.create).mock.calls[0]![0]).toMatchObject({ outingId: CARTAGENA.id });
  });

  it("06·5c: en Nosotros la lista solo tiene los de la pareja, con «Crear plan» y la nota", async () => {
    const { user } = setup();
    await open(user);
    await user.click(await screen.findByRole("button", { name: copy.outings.picker.rowLabel(null) }));
    const list = screen.getByRole("group", { name: copy.outings.picker.listTitle });
    expect(within(list).getAllByRole("radio").map((r) => r.closest("label")!.textContent)).toEqual([
      copy.outings.picker.none, expect.stringContaining("Cartagena"), expect.stringContaining("Boda de Ana"),
    ]);
    expect(within(list).getByText(new RegExp(copy.outings.picker.inDates))).toBeTruthy();
    expect(screen.queryByText("Ir al pueblo")).toBeNull();
    expect(screen.getByRole("button", { name: copy.outings.picker.create })).toBeTruthy();
    expect(screen.getByText(copy.outings.picker.footer.us)).toBeTruthy();
    await user.click(within(list).getByRole("radio", { name: /Boda de Ana/ }));
    expect(screen.getByRole("button", { name: copy.outings.picker.rowLabel("Boda de Ana") })).toBeTruthy();
  });

  it("en Yo solo hay planes personales y el gasto privado lleva el elegido", async () => {
    const { user, priv } = setup({ context: "me" });
    await open(user);
    await user.click(await screen.findByRole("button", { name: copy.outings.picker.rowLabel(null) }));
    const list = screen.getByRole("group", { name: copy.outings.picker.listTitle });
    expect(within(list).queryByText("Cartagena")).toBeNull();
    await user.click(within(list).getByRole("radio", { name: /Ir al pueblo/ }));
    await fill(user);
    await save(user);
    await vi.waitFor(() => expect(priv.create).toHaveBeenCalled());
    expect(vi.mocked(priv.create).mock.calls[0]![0]).toMatchObject({ outingId: PUEBLO.id, type: "expense" });
  });

  it("06·5e: pasar a «Solo tú» quita el plan de la pareja y lo dice; «Deshacer» lo devuelve", async () => {
    const { user } = setup();
    await open(user);
    await user.click(await screen.findByRole("button", { name: copy.outings.picker.suggestion("Cartagena") }));
    await user.click(screen.getByRole("radio", { name: copy.annotate.onlyYou }));
    expect(screen.getByRole("status").textContent).toContain(copy.outings.picker.contextChanged("Cartagena"));
    expect(row()?.getAttribute("aria-label")).toBe(copy.outings.picker.rowLabel(null));
    await user.click(screen.getByRole("button", { name: copy.outings.picker.undo }));
    expect(screen.getByRole("radio", { name: copy.context.us }).getAttribute("aria-checked")).toBe("true");
    expect(screen.getByRole("button", { name: copy.outings.picker.rowLabel("Cartagena") })).toBeTruthy();
  });

  it("un plan cerrado mientras se anotaba: el rechazo dice cuál y por qué", async () => {
    const { user } = setup({ shared: { create: vi.fn(async () => ({ status: "rejected" as const, error: "outingClosed" as const })) } });
    await open(user);
    await user.click(await screen.findByRole("button", { name: copy.outings.picker.suggestion("Cartagena") }));
    await fill(user);
    await save(user);
    expect(await screen.findByText(copy.outings.errors.outingClosed("Cartagena"))).toBeTruthy();
  });

  it("F130-1: con un resultado desconocido, «Comprobar estado» pregunta por el alta con plan; sin plan, por la de siempre", async () => {
    const unknown = vi.fn(async () => ({ status: "unknown" as const }));
    const { user, sharedActions } = setup({ shared: { create: unknown } });
    await open(user);
    await user.click(await screen.findByRole("button", { name: copy.outings.picker.suggestion("Cartagena") }));
    await fill(user);
    await save(user);
    await user.click(await screen.findByRole("button", { name: copy.writes.check }));
    expect(sharedActions.check).toHaveBeenCalledWith(expect.objectContaining({ action: "create_shared_expense_in_outing" }));
  });

  it("F130-1: sin plan, «Comprobar estado» sigue preguntando por create_shared_expense", async () => {
    const unknown = vi.fn(async () => ({ status: "unknown" as const }));
    const { user, sharedActions } = setup({ shared: { create: unknown } });
    await open(user);
    await fill(user);
    await save(user);
    await user.click(await screen.findByRole("button", { name: copy.writes.check }));
    expect(sharedActions.check).toHaveBeenCalledWith(expect.objectContaining({ action: "create_shared_expense" }));
  });

  it("F130-6: «Crear plan» desde Anotar no deja elegir el alcance; el plan nuevo queda puesto y el importe intacto", async () => {
    outingActions.createOutingAction.mockResolvedValue({ status: "ok", value: { id: "c0000000-0000-4000-8000-000000000009", scope: "couple", name: "Finca", status: "active", version: 1 } });
    const { user, sharedActions } = setup();
    await open(user);
    await fill(user);
    await user.click(await screen.findByRole("button", { name: copy.outings.picker.rowLabel(null) }));
    await user.click(screen.getByRole("button", { name: copy.outings.picker.create }));
    const form = await screen.findByRole("dialog", { name: copy.outings.form.createTitle });
    expect(within(form).queryByRole("radio", { name: copy.outings.form.scopeMe })).toBeNull();
    await user.type(within(form).getByLabelText(copy.outings.form.name), "Finca");
    await user.click(within(form).getByRole("button", { name: copy.outings.form.submitCreate }));
    await vi.waitFor(() => expect(outingActions.createOutingAction).toHaveBeenCalled());
    expect(outingActions.createOutingAction.mock.calls[0]![0]).toMatchObject({ scope: "couple" });

    expect(await screen.findByRole("button", { name: copy.outings.picker.rowLabel("Finca") })).toBeTruthy();
    expect((screen.getByRole("textbox", { name: copy.annotate.amount }) as HTMLInputElement).value).toBe("68.000");
    await save(user);
    expect(vi.mocked(sharedActions.create).mock.calls[0]![0]).toMatchObject({ outingId: "c0000000-0000-4000-8000-000000000009" });
  });

  it("un ingreso no tiene fila de plan", async () => {
    const { user } = setup();
    await open(user);
    await screen.findByRole("button", { name: copy.outings.picker.rowLabel(null) });
    await user.click(screen.getByRole("radio", { name: copy.annotate.income }));
    expect(row()).toBeNull();
  });
});
