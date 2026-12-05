// 006 PR B · T064 — capa: componentes (Vitest + RTL). Mover a Pareja con plan (Q23; D2; 06·9d): un plan personal cerrado
// bloquea antes de empezar, con «Entendido» y «Reabrir {plan}»; uno personal activo se pierde y se dice; uno de la pareja
// pasa al compartido. El Deshacer dice dónde quedó el gasto (contracts/ui.md, F125-18).
import { act, configure, fireEvent, render, screen, within } from "@testing-library/react";
import { WRITE_TIMEOUT_MS } from "@/features/shared/use-write";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { copy } from "@/lib/copy/es";
import type { PickerPlan } from "@/features/outings/model";
import type { ExpensePlanSource } from "@/features/outings/outing-picker";
import { AnnotateProvider } from "./annotate-provider";
import { MoveToCouple } from "./reclassify-move";
import type { SavedTransaction } from "./types";
import type { CoupleForSheet, MovePreviewBase, SavedShared, SharedActions } from "./shared-types";

configure({ asyncUtilTimeout: 5000 });
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(), useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }), usePathname: () => "/actividad/x" }));

const SARA = "11111111-1111-4111-8111-111111111111";
const TOMAS = "22222222-2222-4222-8222-222222222222";
const couple: CoupleForSheet = { members: [{ userId: SARA, name: "Sara", joinOrder: 1, isMe: true }, { userId: TOMAS, name: "Tomás", joinOrder: 2, isMe: false }], last: null };
const tx: SavedTransaction = { id: "5d1b2a52-35e8-4c4c-9e43-9b7e0f1c2a10", type: "expense", categoryId: "market", transactionDate: "2026-10-23", description: "Mercado para la finca", amountMinor: "12000000", version: 1 };
const base: MovePreviewBase = { month: "2026-10", privateMinor: "41290000", sharedPartMinor: "150000000", coupleTotalMinor: "284000000", balance: [{ userId: SARA, netMinor: "0" }, { userId: TOMAS, netMinor: "0" }] };
const moved: SavedShared = { id: "6d1b2a52-35e8-4c4c-9e43-9b7e0f1c2a10", categoryId: "market", transactionDate: "2026-10-23", description: "Mercado para la finca", amountMinor: "12000000",
  payerUserId: SARA, splitMode: "equal", splitPercents: null, parts: { [SARA]: "6000000", [TOMAS]: "6000000" }, version: 1, createdBy: SARA, updatedBy: null, updatedAt: "2026-11-05T15:00:00.000Z", movedFromMe: true };
const plan = (over: Partial<PickerPlan>): PickerPlan => ({ id: "c0000000-0000-4000-8000-000000000003", name: "Ir al pueblo", scope: "me", startsOn: null, endsOn: null, status: "active", createdAt: "", ...over });

function setup(current: PickerPlan | null, undoValue: object = { restoredPrivateId: "8d1b2a52-35e8-4c4c-9e43-9b7e0f1c2a10" }) {
  const user = userEvent.setup();
  const shared = {
    create: vi.fn(), update: vi.fn(), voidShared: vi.fn(), check: vi.fn(async () => ({ state: "not_found" as const })),
    reclassify: vi.fn(async () => ({ status: "ok" as const, value: { voidedPrivateId: tx.id, shared: moved } })),
    undoReclassify: vi.fn(async () => ({ status: "ok" as const, value: undoValue })),
    previewMove: vi.fn(async () => ({ ok: true as const, value: base })),
  } as unknown as SharedActions;
  const expensePlan: ExpensePlanSource = { load: vi.fn(async () => ({ ok: true as const, current, plans: [] })), set: vi.fn(), check: vi.fn() };
  const view = render(<AnnotateProvider actions={{ create: vi.fn(), update: vi.fn(), voidTransaction: vi.fn() }} sharedActions={shared} couple={couple} context="me" today="2026-11-05" expensePlan={expensePlan}>
    <MoveToCouple transaction={tx} />
  </AnnotateProvider>);
  return { user, shared, expensePlan, unmount: view.unmount };
}
const open = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(screen.getByRole("button", { name: copy.move.action }));
  return screen.findByRole("dialog", { name: copy.move.action });
};

describe("Mover a Pareja con plan (06·9d; Q23)", { timeout: 15000 }, () => {
  it("F130-16: si la relectura al confirmar se cuelga, a los 15 s pasa al error recuperable y no envía nada", async () => {
    const { user, shared, expensePlan } = setup(null);
    const dialog = await open(user);
    await user.click(within(dialog).getByRole("button", { name: copy.move.review }));
    const confirm = await within(dialog).findByRole("button", { name: copy.move.confirm });
    vi.mocked(expensePlan.load).mockImplementation(() => new Promise(() => {}));
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      fireEvent.click(confirm);
      await act(async () => { await vi.advanceTimersByTimeAsync(WRITE_TIMEOUT_MS + 100); });
    } finally {
      vi.useRealTimers();
    }
    expect(await within(dialog).findByText(copy.outings.move.readFailed)).toBeTruthy();
    expect(within(dialog).getByRole("button", { name: copy.outings.move.retry })).toBeTruthy();
    expect(shared.reclassify).not.toHaveBeenCalled();
  });

  it.each([
    ["antes había un plan personal", plan({})],
    ["antes no había plan", null],
  ])("F130-14: con outing_dropped, el aviso final es genérico y cierto, sin nombrar un plan · %s", async (_name, before) => {
    const { user, shared } = setup(before);
    vi.mocked(shared.reclassify!).mockResolvedValue({ status: "ok", value: { voidedPrivateId: tx.id, shared: moved, outing: null, outingDropped: true } });
    const dialog = await open(user);
    await user.click(within(dialog).getByRole("button", { name: copy.move.review }));
    await user.click(await within(dialog).findByRole("button", { name: copy.move.confirm }));
    const notice = await screen.findByText(new RegExp(copy.outings.move.droppedDone.replace(".", "\.")));
    expect(notice.textContent).not.toContain("Ir al pueblo");
  });

  it("F130-10: una confirmación abandonada (el diálogo se desmonta durante la relectura) no envía nada al terminar", async () => {
    const { user, shared, expensePlan, unmount } = setup(null);
    const dialog = await open(user);
    await user.click(within(dialog).getByRole("button", { name: copy.move.review }));
    const confirm = await within(dialog).findByRole("button", { name: copy.move.confirm });
    let release!: () => void;
    vi.mocked(expensePlan.load).mockImplementation(() => new Promise((done) => { release = () => done({ ok: true, current: null, plans: [] }); }));
    await user.click(confirm);
    unmount();
    release();
    await new Promise((done) => setTimeout(done, 50));
    expect(shared.reclassify).not.toHaveBeenCalled();
  });

  it("F130-10: mientras se vuelve a leer al confirmar, no hay otra confirmación, ni volver, ni cerrar; luego se envía una sola vez", async () => {
    const { user, shared, expensePlan } = setup(null);
    const dialog = await open(user);
    await user.click(within(dialog).getByRole("button", { name: copy.move.review }));
    const confirm = await within(dialog).findByRole("button", { name: copy.move.confirm });
    let release!: () => void;
    vi.mocked(expensePlan.load).mockImplementation(() => new Promise((done) => { release = () => done({ ok: true, current: null, plans: [] }); }));
    await user.click(confirm);
    await user.click(confirm);
    const back = within(dialog).getByRole("button", { name: copy.move.back });
    expect(back.matches(":disabled") || back.getAttribute("aria-disabled") === "true").toBe(true);
    await user.keyboard("{Escape}");
    // Escape no vuelve atrás ni cierra: el diálogo sigue en la vista previa, con la confirmación en curso.
    expect(confirm.isConnected).toBe(true);
    expect(screen.getByRole("dialog", { name: copy.move.action }).contains(confirm)).toBe(true);
    expect(within(dialog).queryByRole("button", { name: copy.move.review })).toBeNull();
    expect(expensePlan.load).toHaveBeenCalledTimes(2); // la inicial y una sola relectura
    expect(shared.reclassify).not.toHaveBeenCalled();
    release();
    await vi.waitFor(() => expect(shared.reclassify).toHaveBeenCalledTimes(1));
  });

  it("F130-3: si la lectura del plan falla, no se puede confirmar; «Reintentar» la repite", async () => {
    const { user, shared, expensePlan } = setup(plan({}));
    vi.mocked(expensePlan.load).mockResolvedValueOnce({ ok: false });
    const dialog = await open(user);
    await user.click(within(dialog).getByRole("button", { name: copy.move.review }));
    expect(await within(dialog).findByText(copy.outings.move.readFailed)).toBeTruthy();
    const confirm = await within(dialog).findByRole("button", { name: copy.move.confirm });
    expect(confirm.matches(":disabled") || confirm.getAttribute("aria-disabled") === "true").toBe(true);
    await user.click(within(dialog).getByRole("button", { name: copy.outings.move.retry }));
    expect(await within(dialog).findByText(copy.outings.move.dropped("Ir al pueblo"))).toBeTruthy();
    expect(shared.reclassify).not.toHaveBeenCalled();
  });

  it("F130-3: si la asociación cambió al confirmar, se dice y no se envía; la segunda confirmación sí", async () => {
    const { user, shared, expensePlan } = setup(null);
    const dialog = await open(user);
    await user.click(within(dialog).getByRole("button", { name: copy.move.review }));
    vi.mocked(expensePlan.load).mockResolvedValue({ ok: true, current: plan({}), plans: [] });
    await user.click(await within(dialog).findByRole("button", { name: copy.move.confirm }));
    expect(await within(dialog).findByText(copy.outings.move.changed)).toBeTruthy();
    expect(within(dialog).getByText(copy.outings.move.dropped("Ir al pueblo"))).toBeTruthy();
    expect(shared.reclassify).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole("button", { name: copy.move.confirm }));
    await vi.waitFor(() => expect(shared.reclassify).toHaveBeenCalledTimes(1));
  });

  it("F130-3: el aviso final dice lo que hizo el servidor con el plan", async () => {
    const { user, shared } = setup(plan({ name: "Cartagena", scope: "couple" }));
    vi.mocked(shared.reclassify!).mockResolvedValue({ status: "ok", value: { voidedPrivateId: tx.id, shared: moved, outing: { id: "c0000000-0000-4000-8000-000000000003", name: "Cartagena" }, outingDropped: false } });
    const dialog = await open(user);
    await user.click(within(dialog).getByRole("button", { name: copy.move.review }));
    await user.click(await within(dialog).findByRole("button", { name: copy.move.confirm }));
    expect(await screen.findByText(new RegExp(copy.outings.move.carried("Cartagena").replace(".", "\.")))).toBeTruthy();
  });

  it("plan personal cerrado: bloquea antes de empezar, con «Entendido» y «Reabrir {plan}»", async () => {
    const { user, shared } = setup(plan({ status: "closed" }));
    const dialog = await open(user);
    expect(await within(dialog).findByText(copy.outings.errors.outingClosedMove("Ir al pueblo"))).toBeTruthy();
    expect(within(dialog).getByRole("button", { name: copy.outings.move.understood })).toBeTruthy();
    expect(within(dialog).getByRole("link", { name: copy.outings.move.reopen("Ir al pueblo") }).getAttribute("href")).toBe("/actividad/planes/c0000000-0000-4000-8000-000000000003");
    expect(within(dialog).queryByRole("button", { name: copy.move.review })).toBeNull();
    expect(shared.reclassify).not.toHaveBeenCalled();
  });

  it("plan personal activo: la vista previa dice que el compartido no lleva plan", async () => {
    const { user } = setup(plan({}));
    const dialog = await open(user);
    await user.click(within(dialog).getByRole("button", { name: copy.move.review }));
    expect(await within(dialog).findByText(copy.outings.move.dropped("Ir al pueblo"))).toBeTruthy();
  });

  it("plan de la pareja: la vista previa dice que sigue en el plan", async () => {
    const { user } = setup(plan({ name: "Cartagena", scope: "couple" }));
    const dialog = await open(user);
    await user.click(within(dialog).getByRole("button", { name: copy.move.review }));
    expect(await within(dialog).findByText(copy.outings.move.carried("Cartagena"))).toBeTruthy();
  });

  it("el Deshacer dice dónde quedó el gasto (D2)", async () => {
    const { user } = setup(plan({}), { restoredPrivateId: "8d1b2a52-35e8-4c4c-9e43-9b7e0f1c2a10", outing: { id: "c0000000-0000-4000-8000-000000000003", name: "Ir al pueblo" }, outingSkipped: null });
    const dialog = await open(user);
    await user.click(within(dialog).getByRole("button", { name: copy.move.review }));
    await user.click(await within(dialog).findByRole("button", { name: copy.move.confirm }));
    await user.click(await screen.findByRole("button", { name: copy.annotate.undo }));
    expect(await screen.findByText(copy.outings.undo.inPlan("Ir al pueblo"))).toBeTruthy();
  });

  it.each([
    ["en el plan", { outing: { id: "c0000000-0000-4000-8000-000000000003", name: "Ir al pueblo" }, outingSkipped: null }, copy.outings.undo.inPlan("Ir al pueblo")],
    ["plan cerrado", { outing: null, outingSkipped: { id: "c0000000-0000-4000-8000-000000000003", name: "Ir al pueblo" } }, copy.outings.undo.skipped("Ir al pueblo")],
    ["sin plan", { outing: null, outingSkipped: null }, copy.outings.undo.noPlan],
  ])("F130-4: Deshacer con la respuesta perdida, recuperado por «Comprobar estado» · %s", async (_name, fields, notice) => {
    const { user, shared } = setup(plan({}));
    vi.mocked(shared.undoReclassify!).mockResolvedValue({ status: "unknown" });
    vi.mocked(shared.check).mockResolvedValue({ state: "completed", value: { restoredPrivateId: "8d1b2a52-35e8-4c4c-9e43-9b7e0f1c2a10", ...fields } });
    const dialog = await open(user);
    await user.click(within(dialog).getByRole("button", { name: copy.move.review }));
    await user.click(await within(dialog).findByRole("button", { name: copy.move.confirm }));
    await user.click(await screen.findByRole("button", { name: copy.annotate.undo }));
    await user.click(await screen.findByRole("button", { name: copy.writes.check }));
    expect(await screen.findByText(notice)).toBeTruthy();
    expect(shared.check).toHaveBeenCalledWith(expect.objectContaining({ action: "undo_reclassify_to_shared" }));
  });

  it("sin el plan en la respuesta, el Deshacer no inventa dónde quedó", async () => {
    const { user } = setup(null);
    const dialog = await open(user);
    await user.click(within(dialog).getByRole("button", { name: copy.move.review }));
    await user.click(await within(dialog).findByRole("button", { name: copy.move.confirm }));
    await user.click(await screen.findByRole("button", { name: copy.annotate.undo }));
    expect(await screen.findByText(copy.move.undone)).toBeTruthy();
  });
});
