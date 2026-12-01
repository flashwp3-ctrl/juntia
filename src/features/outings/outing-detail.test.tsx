// 006 PR B · T055–T058 — capa: componentes (Vitest + RTL). El detalle de un plan (06·3, 06·3h): el número héroe nunca es
// «Total gastado», los privados propios van aparte y sin sumar, sin presupuesto no hay bloque ni $0, el excedido se dice con
// texto, «Quién pagó» no dice «debe» y la meta es su propia línea (completa o parcial), y un plan personal no tiene pagadores.
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { computePlanFigures, computePrivatePlanFigures } from "@/domain/outings/figures";
import { copy } from "@/lib/copy/es";
import type { DetailExpense, OutingDetailPage } from "./load";

const router = vi.hoisted(() => ({ refresh: vi.fn(), push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => "/actividad/planes/x" }));
vi.mock("@/features/account/account-context", () => ({ useAccount: () => ({ couple: "active" }) }));
vi.mock("./actions", () => ({ createOutingAction: vi.fn(), updateOutingAction: vi.fn(), outingWriteStatusAction: vi.fn(), closeOutingAction: vi.fn(),
  reopenOutingAction: vi.fn(), deleteOutingAction: vi.fn(), deletePreviewAction: vi.fn(), candidatesAction: vi.fn(), tagExpensesAction: vi.fn() }));
const { OutingDetail } = await import("./outing-detail");

const SARA = "11111111-1111-4111-8111-111111111111";
const TOMAS = "22222222-2222-4222-8222-222222222222";
const couple = [{ userId: SARA, name: "Sara", joinOrder: 1 as const, isMe: true }, { userId: TOMAS, name: "Tomás", joinOrder: 2 as const, isMe: false }];
const members = [{ userId: SARA, joinOrder: 1 }, { userId: TOMAS, joinOrder: 2 }];
const half = (amount: bigint) => [{ userId: SARA, amountMinor: amount / 2n }, { userId: TOMAS, amountMinor: amount / 2n }];
/** La fila del detalle con lo que necesitan las filas de Actividad (F130-7): un compartido lleva su SharedTransaction. */
const row = (over: Partial<DetailExpense> & { id: string; amountMinor: bigint }): DetailExpense => {
  const base = { date: "2026-12-08", categoryId: "restaurants", description: null, payerUserId: SARA as string | null, ownPrivate: false, goal: null, ...over };
  const amount = { amountMinor: base.amountMinor, currency: "COP" as const };
  const transaction = { id: base.id, type: "expense" as const, amount, categoryId: base.categoryId as "restaurants", transactionDate: base.date, description: base.description,
    status: "active" as const, version: 1, createdAt: "2026-12-08T00:00:00Z", updatedAt: "2026-12-08T00:00:00Z" };
  const sharedRow = base.payerUserId && !base.ownPrivate ? { id: base.id, transactionDate: base.date, createdAt: transaction.createdAt, updatedAt: transaction.updatedAt,
    categoryId: "restaurants" as const, description: base.description, amount, payerUserId: base.payerUserId, splitMode: "equal" as const, splitPercents: null, version: 1,
    createdBy: base.payerUserId, updatedBy: null, movedFromMe: false,
    allocations: [{ userId: SARA, amount: { amountMinor: base.amountMinor / 2n, currency: "COP" as const } }, { userId: TOMAS, amount: { amountMinor: base.amountMinor / 2n, currency: "COP" as const } }] } : null;
  return { shared: sharedRow as DetailExpense["shared"], transaction, ...base };
};

function shared(input: { budgetMinor: bigint | null; expenses: { payer: string; amount: bigint; goal?: bigint }[]; own?: bigint }): OutingDetailPage {
  const figures = computePlanFigures({
    budgetMinor: input.budgetMinor, members,
    expenses: input.expenses.map((e) => ({ amountMinor: e.amount, categoryId: "restaurants", payerUserId: e.payer, allocations: half(e.amount),
      goalUsage: e.goal ? [{ goalId: "g1", goalName: "Regalos", usedMinor: e.goal }] : [] })),
  });
  const rows = input.expenses.map((e, i) => row({ id: `e${i}`, amountMinor: e.amount, payerUserId: e.payer, description: `Gasto ${i}`,
    goal: e.goal ? { name: "Regalos", usedMinor: e.goal } : null }));
  return {
    outing: { id: "o1", scope: "couple", name: "Cartagena", startsOn: "2026-12-05", endsOn: "2026-12-09", budgetMinor: input.budgetMinor, outingType: "trip",
      status: "active", version: 1, totalMinor: figures.total, createdAt: "2026-11-20T00:00:00Z", updatedAt: "2026-11-20T00:00:00Z" },
    figures: { kind: "shared", ...figures },
    ownPrivate: input.own ? { amountMinor: input.own, count: 1 } : null,
    expenses: input.own ? [...rows, row({ id: "p1", amountMinor: input.own, ownPrivate: true, description: "Vestido de baño", payerUserId: null })] : rows,
    goalParts: { g1: input.expenses.length === 1 && input.expenses[0]!.goal && input.expenses[0]!.goal < input.expenses[0]!.amount ? input.expenses[0]!.amount : null },
    members,
  };
}

describe("Detalle de un plan de la pareja (06·3)", () => {
  it("héroe «Gastaron en…»; el privado propio va aparte, con «Solo tú lo ves», y no se suma", () => {
    render(<OutingDetail context="me" couple={couple} data={shared({ budgetMinor: 300000000n, expenses: [{ payer: SARA, amount: 150000000n }, { payer: TOMAS, amount: 90000000n }], own: 15000000n })} />);
    expect(screen.getByText(copy.outings.hero.shared("Cartagena"))).toBeTruthy();
    expect(within(screen.getByRole("region", { name: copy.outings.hero.shared("Cartagena") })).getByText("$2.400.000")).toBeTruthy();
    expect(screen.queryByText(/Total gastado/i)).toBeNull();
    const own = document.querySelector<HTMLElement>("[data-own-private]")!;
    expect(within(own).getByText(copy.outings.detail.privateOnlyYou)).toBeTruthy();
    expect(within(own).getByText(copy.outings.detail.privateNote("Tomás"))).toBeTruthy();
    expect(within(own).getByText("Vestido de baño")).toBeTruthy();
    // La lista de gastos es la de los compartidos: el privado no se cuenta ni se repite.
    expect(screen.getByText(copy.outings.detail.expenses(2))).toBeTruthy();
    expect(screen.getAllByText("Vestido de baño")).toHaveLength(1);
    // Presupuesto con texto, nunca «te alcanza».
    expect(screen.getByText(copy.outings.budget.remaining("$600.000"))).toBeTruthy();
    expect(screen.queryByText(/alcanza/i)).toBeNull();
  });

  it("«Quién pagó»: Pagó, Le corresponde y la diferencia en frase, sin «debe»", () => {
    render(<OutingDetail context="us" couple={couple} data={shared({ budgetMinor: null, expenses: [{ payer: SARA, amount: 150000000n }, { payer: TOMAS, amount: 90000000n }] })} />);
    expect(screen.getByText(copy.outings.detail.differenceText("Sara", "$300.000", "Tomás"))).toBeTruthy();
    expect(screen.getByText(copy.outings.detail.shareNote.equal)).toBeTruthy();
    expect(screen.queryByText(/debe/i)).toBeNull();
    expect(screen.getByRole("link", { name: new RegExp(copy.outings.payers.balance) }).getAttribute("href")).toBe("/balance");
    // Sin presupuesto: ni bloque, ni $0, ni restante (DEC-R01).
    expect(screen.queryByText(copy.outings.detail.budget)).toBeNull();
    expect(document.querySelector("[data-own-private]")).toBeNull();
  });

  it("excedido: «Se pasaron por» con texto, no solo color", () => {
    render(<OutingDetail context="us" couple={couple} data={shared({ budgetMinor: 80000000n, expenses: [{ payer: SARA, amount: 86000000n }] })} />);
    expect(screen.getByText(copy.outings.budget.exceeded("$60.000"))).toBeTruthy();
    expect(document.querySelector('[data-budget-state="over"]')).toBeTruthy();
  });
});

describe("Quién pagó con una meta (06·3h)", () => {
  it("completo: la meta es su propia línea y no se asigna a nadie", () => {
    render(<OutingDetail context="us" couple={couple} data={shared({ budgetMinor: null, expenses: [
      { payer: SARA, amount: 15000000n }, { payer: TOMAS, amount: 29000000n }, { payer: SARA, amount: 42000000n, goal: 42000000n }] })} />);
    const line = document.querySelector<HTMLElement>("[data-goal-line]")!;
    expect(within(line).getByText(copy.outings.payers.goalLine("Regalos"))).toBeTruthy();
    expect(within(line).getByText(copy.outings.detail.goalUnassigned)).toBeTruthy();
    expect(within(line).getByText("$420.000")).toBeTruthy();
    expect(screen.getByText(copy.outings.detail.differenceText("Tomás", "$70.000", "Sara"))).toBeTruthy();
    // F130-7: la fila es la de Actividad, con la marca «Pagado con una meta».
    expect(document.querySelectorAll("[data-goal-badge]").length).toBe(1);
    expect(screen.getAllByText(copy.outings.payers.goalRow).length).toBeGreaterThan(0);
  });

  it("parcial: «Parte del gasto de $400.000», el resto se reparte y la fila dice quién y la meta", () => {
    render(<OutingDetail context="us" couple={couple} data={shared({ budgetMinor: null, expenses: [{ payer: SARA, amount: 40000000n, goal: 15000000n }] })} />);
    expect(screen.getByText(copy.outings.detail.goalPartOf("$400.000"))).toBeTruthy();
    expect(screen.getAllByText("$125.000")).toHaveLength(2);
    expect(screen.getByText(copy.outings.detail.differenceText("Sara", "$125.000", "Tomás"))).toBeTruthy();
    expect(document.querySelectorAll("[data-goal-badge]").length).toBe(1);
  });
});

describe("F130-7 · las filas del plan son las de Actividad (FR-034)", () => {
  it("F130-12: desde Yo, un compartido se abre en Nosotros (cookie de contexto y luego la ruta); un privado, tal cual", async () => {
    const { default: userEvent } = await import("@testing-library/user-event");
    const user = userEvent.setup();
    document.cookie = "juntia_context=me; path=/";
    render(<OutingDetail context="me" couple={couple} data={shared({ budgetMinor: null, expenses: [{ payer: TOMAS, amount: 14000000n }], own: 15000000n })} />);
    await user.click(screen.getByRole("link", { name: /Gasto 0/ }));
    expect(document.cookie).toContain("juntia_context=us");
    expect(router.push).toHaveBeenCalledWith("/actividad/e0?mes=2026-12");
  });

  it("un compartido sale con SharedRow (quién pagó y el reparto) y un privado con ExpenseRow («Solo tú»), con enlace al movimiento", () => {
    render(<OutingDetail context="me" couple={couple} data={shared({ budgetMinor: null, expenses: [{ payer: TOMAS, amount: 14000000n }], own: 15000000n })} />);
    const sharedLink = screen.getByRole("link", { name: /Gasto 0/ });
    expect(sharedLink.getAttribute("href")).toBe("/actividad/e0?mes=2026-12");
    expect(sharedLink.textContent).toContain(copy.shared.row.meta("Tomás", copy.shared.mode.equal));
    const own = document.querySelector<HTMLElement>("[data-own-private]")!;
    const privateLink = within(own).getByRole("link");
    expect(privateLink.getAttribute("href")).toBe("/actividad/p1?mes=2026-12");
    expect(privateLink.textContent).toContain(copy.row.onlyYou);
  });
});

describe("Plan personal (06·3d)", () => {
  it("«Gastaste en…», sin «Quién pagó» y sin bloque de presupuesto si no lo tiene", () => {
    const figures = computePrivatePlanFigures({ budgetMinor: null, categories: [{ categoryId: "market", amountMinor: 12000000n }, { categoryId: "shopping", amountMinor: 8000000n }] });
    render(<OutingDetail context="me" couple={null} data={{
      outing: { id: "o2", scope: "me", name: "Ir al pueblo", startsOn: null, endsOn: null, budgetMinor: null, outingType: "outing", status: "active", version: 1,
        totalMinor: figures.total, createdAt: "2026-11-01T00:00:00Z", updatedAt: "2026-11-01T00:00:00Z" },
      figures: { kind: "private", ...figures }, ownPrivate: null, goalParts: {}, members: [],
      expenses: [row({ id: "a", amountMinor: 12000000n, categoryId: "market", payerUserId: null, description: "Mercado para la finca" })],
    }} />);
    expect(screen.getByText(copy.outings.hero.private("Ir al pueblo"))).toBeTruthy();
    expect(screen.getByText(copy.outings.dates.none)).toBeTruthy();
    expect(screen.queryByText(copy.outings.detail.payers)).toBeNull();
    expect(screen.queryByText(copy.outings.detail.budget)).toBeNull();
    expect(screen.getByText(copy.outings.detail.categories)).toBeTruthy();
    expect(screen.queryByText(/Pagó/)).toBeNull();
  });
});
