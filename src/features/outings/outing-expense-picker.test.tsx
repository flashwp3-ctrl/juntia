// 006 PR B · T059 — capa: componentes (Vitest + RTL). «Añadir gastos» (06·4; FR-014; Q6): los de las fechas del plan
// primero, el buscador, el botón que cuenta en vivo, todo o nada con «Uno de los gastos cambió. Revisa la selección»
// (el gasto se marca y sale de la selección), y los privados propios aparte solo en Yo (en Nosotros no se piden).
import { configure, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/lib/copy/es";

configure({ asyncUtilTimeout: 5000 });
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }), usePathname: () => "/actividad/planes/x" }));
const actions = vi.hoisted(() => ({ candidatesAction: vi.fn(), tagExpensesAction: vi.fn(), outingWriteStatusAction: vi.fn(async () => ({ state: "not_found" })) }));
vi.mock("./actions", () => actions);
const { OutingExpensePicker } = await import("./outing-expense-picker");

const SARA = "11111111-1111-4111-8111-111111111111";
const TOMAS = "22222222-2222-4222-8222-222222222222";
const people = [{ userId: SARA, name: "Sara", order: 1 as const }, { userId: TOMAS, name: "Tomás", order: 2 as const }];
const PLAN = { id: "55555555-5555-4555-8555-555555555555", name: "Cartagena", scope: "couple" as const, startsOn: "2026-12-05", endsOn: "2026-12-09" };
const id = (n: number) => `e0000000-0000-4000-8000-00000000000${n}`;
const cand = (n: number, over: Partial<{ description: string; amount: string; in_dates: boolean; context: "me" | "us"; date: string; payer: string | null }> = {}) => ({
  id: id(n), transaction_date: over.date ?? "2026-12-07", category_id: "restaurants", description: over.description ?? `Gasto ${n}`, amount_minor: over.amount ?? "3000000",
  context: over.context ?? "us", payer_user_id: over.payer === undefined ? SARA : over.payer, in_dates: over.in_dates ?? true, created_at: "2026-12-07T00:00:00Z",
});
const rows = [
  cand(1, { description: "Propinas" }), cand(2, { description: "Taxi a Bocagrande", amount: "1800000", payer: TOMAS }),
  cand(3, { description: "Gasolina", amount: "12000000", in_dates: false, date: "2026-12-01" }),
  cand(4, { description: "Vestido de baño", context: "me", payer: null }),
];
const setup = (context: "me" | "us" = "me", list = rows) => {
  actions.candidatesAction.mockResolvedValue({ ok: true, rows: list });
  const onDone = vi.fn();
  render(<OutingExpensePicker plan={PLAN} context={context} people={people} partner="Tomás" onClose={vi.fn()} onDone={onDone} />);
  return { user: userEvent.setup(), onDone };
};
const button = () => screen.getByRole("button", { name: /^Añadir/ });
afterEach(() => vi.clearAllMocks());

describe("Añadir gastos (06·4)", { timeout: 15000 }, () => {
  it("primero «En las fechas del plan», después «Antes y después»; nada preseleccionado; el botón cuenta en vivo", async () => {
    const { user } = setup();
    await screen.findByText("Propinas");
    const headings = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(headings.slice(0, 2)).toEqual([copy.outings.add.inDates("5–9 dic"), copy.outings.add.outside]);
    expect(screen.getAllByRole("checkbox").every((c) => !(c as HTMLInputElement).checked)).toBe(true);
    expect(screen.getByRole("button", { name: copy.outings.actions.addExpenses })).toBeTruthy();
    expect(button().getAttribute("aria-disabled") === "true" || button().matches(":disabled")).toBe(true);
    await user.click(screen.getByRole("checkbox", { name: /Propinas/ }));
    await user.click(screen.getByRole("checkbox", { name: /Gasolina/ }));
    expect(screen.getByRole("button", { name: copy.outings.actions.addN(2) })).toBeTruthy();
  });

  it("el buscador filtra por nombre y por monto", async () => {
    const { user } = setup();
    await screen.findByText("Propinas");
    await user.type(screen.getByRole("searchbox", { name: copy.outings.add.search }), "taxi");
    expect(screen.queryByText("Propinas")).toBeNull();
    expect(screen.getByText("Taxi a Bocagrande")).toBeTruthy();
    await user.clear(screen.getByRole("searchbox"));
    await user.type(screen.getByRole("searchbox"), "120.000");
    expect(screen.getByText("Gasolina")).toBeTruthy();
    expect(screen.queryByText("Taxi a Bocagrande")).toBeNull();
  });

  it("en Yo, los privados propios van aparte con «Solo tú lo ves»", async () => {
    setup("me");
    await screen.findByText("Propinas");
    const own = screen.getByRole("heading", { name: copy.outings.add.ownPrivate }).closest("section")!;
    expect(within(own).getByText("Vestido de baño")).toBeTruthy();
    expect(within(own).getByText(copy.outings.add.ownPrivateHelp("Tomás"))).toBeTruthy();
    expect(screen.getByText(copy.outings.add.note.sharedInMe)).toBeTruthy();
  });

  it("en Nosotros, se pide sin privados y la nota es la del comp", async () => {
    setup("us", rows.filter((r) => r.context === "us"));
    await screen.findByText("Propinas");
    expect(actions.candidatesAction).toHaveBeenCalledWith({ outingId: PLAN.id, context: "us" });
    expect(screen.queryByRole("heading", { name: copy.outings.add.ownPrivate })).toBeNull();
    expect(screen.getByText(copy.outings.add.note.us)).toBeTruthy();
  });

  it("todo o nada: si uno cambió, no se guarda, se marca, sale de la selección y el reintento lleva clave nueva", async () => {
    const { user, onDone } = setup("us", rows.filter((r) => r.context === "us"));
    actions.tagExpensesAction
      .mockResolvedValueOnce({ status: "rejected", error: "outingSelectionChanged", detail: { transactionIds: [id(2)] } })
      .mockResolvedValue({ status: "ok", value: { outingId: PLAN.id, tagged: 1 } });
    await screen.findByText("Propinas");
    await user.click(screen.getByRole("checkbox", { name: /Propinas/ }));
    await user.click(screen.getByRole("checkbox", { name: /Taxi/ }));
    await user.click(button());
    expect(await screen.findByText(copy.outings.errors.outingSelectionChanged)).toBeTruthy();
    expect(screen.getByText(copy.outings.add.changed)).toBeTruthy();
    expect((screen.getByRole("checkbox", { name: /Taxi/ }) as HTMLInputElement).checked).toBe(false);
    expect(screen.getByRole("button", { name: copy.outings.actions.addN(1) })).toBeTruthy();
    expect(onDone).not.toHaveBeenCalled();
    await user.click(button());
    const [first, second] = actions.tagExpensesAction.mock.calls.map((c) => c[0]);
    expect(second.transactionIds).toEqual([id(1)]);
    expect(second.idempotencyKey).not.toBe(first.idempotencyKey);
    await vi.waitFor(() => expect(onDone).toHaveBeenCalledWith(1));
  });
});
