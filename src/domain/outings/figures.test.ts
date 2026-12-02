// 006 · T019 · Cifras del plan, dominio puro y en bigint (FR-030–FR-033, FR-080; Q24; research R4, R5; F125-8).
// Criterios literales: contracts/dataset.md D-1, sus variantes de presupuesto, D-2 y D-4, y los límites de research R4.
// En rojo hasta T032. Importes en unidades menores (pesos × 100), como el resto del dominio.
import { MAX_COP_PESOS } from "../money";
import { computePlanFigures, computePrivatePlanFigures, invariants, planFigures, privatePlanFigures, type PlanExpenseInput } from "./figures";
import { D1, D1_BUDGET_VARIANTS, D2, D4, PEOPLE } from "../golden/outings-2026";

const SARA = PEOPLE.sara.id, TOMAS = PEOPLE.tomas.id;
const MEMBERS = [{ userId: SARA, joinOrder: 1 }, { userId: TOMAS, joinOrder: 2 }];
const m = (pesos: bigint) => pesos * 100n;
const who = (key: "sara" | "tomas") => (key === "sara" ? SARA : TOMAS);
const SORT_ORDER: Record<string, number> = { market: 1, restaurants: 2, home: 3, transport: 4, health: 5, entertainment: 6, shopping: 7, services: 8, other: 13 };

type FixtureLike = { category: string; amount: bigint; payer: "sara" | "tomas" | "ana"; scope: string; allocation?: { sara: bigint; tomas: bigint };
  voided?: boolean; tagged?: boolean; goalUsage?: Readonly<Record<string, bigint>> };
/** Lo que entrega outing_detail: solo los compartidos activos del plan (el filtro es de la SQL, FR-021). */
const inputs = (rows: readonly FixtureLike[]): PlanExpenseInput[] => rows
  .filter((r) => r.scope === "shared" && r.tagged && !r.voided)
  .map((r) => ({
    amountMinor: m(r.amount), categoryId: r.category, payerUserId: who(r.payer as "sara" | "tomas"),
    allocations: [{ userId: SARA, amountMinor: m(r.allocation!.sara) }, { userId: TOMAS, amountMinor: m(r.allocation!.tomas) }],
    goalUsage: Object.entries(r.goalUsage ?? {}).map(([goalName, used]) => ({ goalId: `goal-${goalName}`, goalName, usedMinor: m(used) })),
  }));

describe("D-1 · Cartagena (US-2, escenarios 1–4)", () => {
  const f = computePlanFigures({ expenses: inputs(D1.expenses), budgetMinor: m(D1.budget), members: MEMBERS, categorySortOrder: SORT_ORDER });
  it("total 2.400.000: V1 anulado, P1 privado y N1 sin plan fuera", () => expect(f.total).toBe(m(D1.expected.total)));
  it("presupuesto: within, 80 % y «Quedan 600.000»", () => {
    expect(f.budget).toEqual({ state: "within", percent: 80, remainingMinor: m(600_000n), exceededMinor: null });
  });
  it("desglose 38/33/17/8/4 % con mayor residuo, de mayor a menor", () => {
    expect(f.categories).toEqual(D1.expected.categories.map((c) => ({ categoryId: c.category, amountMinor: m(c.amount), percent: c.percent })));
    expect(f.categories.reduce((s, c) => s + c.percent, 0)).toBe(100);
  });
  it("Quién pagó: pagó, le corresponde y diferencia", () => {
    expect(f.paid).toEqual({ [SARA]: m(D1.expected.paid.sara), [TOMAS]: m(D1.expected.paid.tomas) });
    expect(f.share).toEqual({ [SARA]: m(D1.expected.share.sara), [TOMAS]: m(D1.expected.share.tomas) });
    expect(f.difference).toEqual({ [SARA]: m(D1.expected.difference.sara), [TOMAS]: m(D1.expected.difference.tomas) });
    expect(f.goalLines).toEqual([]);
  });
  it("las tres igualdades", () => expect(invariants(f)).toEqual({ paidPlusGoalsEqualsTotal: true, shareEqualsPaid: true, differencesSumZero: true }));
});

describe("Variantes de presupuesto sobre D-1", () => {
  for (const v of D1_BUDGET_VARIANTS) {
    it(v.name, () => {
      const extra = v.c7 === null ? [] : [{ category: "transport", amount: v.c7, payer: "sara" as const, scope: "shared", tagged: true,
        allocation: { sara: v.c7 / 2n, tomas: v.c7 / 2n } }];
      const f = computePlanFigures({ expenses: inputs([...D1.expenses, ...extra]), budgetMinor: v.name === "none" ? null : m(D1.budget), members: MEMBERS, categorySortOrder: SORT_ORDER });
      expect(f.total).toBe(m(v.total));
      if (v.name === "none") expect(f.budget).toBeNull(); // sin barra, ni restante, ni exceso, ni «$0» (DEC-R01)
      if (v.name === "near") expect(f.budget).toMatchObject({ state: "near", remainingMinor: m(v.remaining!) });
      if (v.name === "over") expect(f.budget).toMatchObject({ state: "over", exceededMinor: m(v.exceeded!), remainingMinor: null });
    });
  }
});

describe("D-2 · Boda de Ana (US-2, escenario 6; Q24)", () => {
  const f = computePlanFigures({ expenses: inputs(D2.expenses), budgetMinor: null, members: MEMBERS, categorySortOrder: SORT_ORDER });
  it("total 860.000 y el regalo completo en su categoría", () => {
    expect(f.total).toBe(m(D2.expected.total));
    expect(f.categories.find((c) => c.categoryId === "shopping")?.amountMinor).toBe(m(D2.expected.shopping));
  });
  it("línea «Pagado con la meta Regalos · 400.000», sin asignar a nadie", () => {
    expect(f.goalLines).toEqual([{ goalId: "goal-Regalos", goalName: "Regalos", amountMinor: m(400_000n) }]);
  });
  it("+70.000 y −70.000", () => {
    expect(f.paid).toEqual({ [SARA]: m(D2.expected.paid.sara), [TOMAS]: m(D2.expected.paid.tomas) });
    expect(f.share).toEqual({ [SARA]: m(D2.expected.share.sara), [TOMAS]: m(D2.expected.share.tomas) });
    expect(f.difference).toEqual({ [SARA]: m(70_000n), [TOMAS]: m(-70_000n) });
    expect(invariants(f)).toEqual({ paidPlusGoalsEqualsTotal: true, shareEqualsPaid: true, differencesSumZero: true });
  });
});

describe("D-4 · plan_share con uso de meta, en los tres modos (F95-2)", () => {
  for (const c of D4) {
    it(c.name, () => {
      const f = computePlanFigures({ budgetMinor: null, members: MEMBERS, categorySortOrder: SORT_ORDER, expenses: [{
        amountMinor: m(c.a), categoryId: "shopping", payerUserId: SARA,
        allocations: [{ userId: SARA, amountMinor: m(c.allocation.sara) }, { userId: TOMAS, amountMinor: m(c.allocation.tomas) }],
        goalUsage: [{ goalId: "g", goalName: "Regalos", usedMinor: m(c.u) }] }] });
      expect(f.share).toEqual({ [SARA]: m(c.share.sara), [TOMAS]: m(c.share.tomas) });
      expect(f.paid[SARA]).toBe(m(c.a - c.u));
      expect(invariants(f)).toEqual({ paidPlusGoalsEqualsTotal: true, shareEqualsPaid: true, differencesSumZero: true });
    });
  }
});

describe("Límites de research R4: aritmética entera exacta", () => {
  const one = (a: bigint, sara: bigint, u: bigint) => computePlanFigures({ budgetMinor: null, members: MEMBERS, categorySortOrder: SORT_ORDER, expenses: [{
    amountMinor: m(a), categoryId: "other", payerUserId: SARA,
    allocations: [{ userId: SARA, amountMinor: m(sara) }, { userId: TOMAS, amountMinor: m(a - sara) }],
    goalUsage: u === 0n ? [] : [{ goalId: "g", goalName: "Meta", usedMinor: m(u) }] }] });
  const max = MAX_COP_PESOS;
  it.each([[0n], [max - 1n], [max]])("A = MAX_COP_PESOS con U = %s", (u) => {
    const f = one(max, max / 2n, u);
    expect(f.paid[SARA]).toBe(m(max - u));
    expect(invariants(f).shareEqualsPaid).toBe(true);
  });
  it("asignaciones de 1 peso y A − 1 peso", () => {
    const f = one(max, 1n, 0n);
    expect(f.share).toEqual({ [SARA]: m(1n), [TOMAS]: m(max - 1n) });
  });
  it("una asignación de 0 da 0", () => expect(one(400_000n, 400_000n, 100_000n).share[TOMAS]).toBe(0n));
  it("200 gastos de A máximo: la suma cabe y conserva las igualdades", () => {
    const expenses = 200;
    const f = computePlanFigures({ budgetMinor: null, members: MEMBERS, categorySortOrder: SORT_ORDER, expenses: [...Array(expenses).keys()].map(() => ({
      amountMinor: m(max), categoryId: "other", payerUserId: SARA,
      allocations: [{ userId: SARA, amountMinor: m(max / 2n + 1n) }, { userId: TOMAS, amountMinor: m(max / 2n) }],
      goalUsage: [{ goalId: "g", goalName: "Meta", usedMinor: m(1n) }] })) });
    expect(f.total).toBe(m(max) * 200n);
    expect(invariants(f)).toEqual({ paidPlusGoalsEqualsTotal: true, shareEqualsPaid: true, differencesSumZero: true });
  });
});

// F128-6 (revisión del PR #128; FR-030–FR-032, FR-033; data-model §7): un plan privado tiene total, desglose y presupuesto,
// sin «Quién pagó». Cifras hipotéticas: «Ir al pueblo» con mercado 85.000 y transporte 60.000.
describe("Plan privado · total, desglose y presupuesto, sin Quién pagó", () => {
  const categories = [{ categoryId: "transport", amountMinor: m(60_000n) }, { categoryId: "market", amountMinor: m(85_000n) }];
  it("total 145.000, desglose 59/41 de mayor a menor, dentro del presupuesto de 200.000", () => {
    const f = computePrivatePlanFigures({ categories, budgetMinor: m(200_000n), categorySortOrder: SORT_ORDER });
    expect(f.total).toBe(m(145_000n));
    expect(f.categories).toEqual([{ categoryId: "market", amountMinor: m(85_000n), percent: 59 }, { categoryId: "transport", amountMinor: m(60_000n), percent: 41 }]);
    expect(f.budget).toEqual({ state: "within", percent: 72, remainingMinor: m(55_000n), exceededMinor: null });
    expect(Object.keys(f)).toEqual(["total", "budget", "categories"]);
  });
  it("con presupuesto de 100.000: se pasaron por 45.000; sin presupuesto: null", () => {
    expect(computePrivatePlanFigures({ categories, budgetMinor: m(100_000n) }).budget).toMatchObject({ state: "over", exceededMinor: m(45_000n), remainingMinor: null });
    expect(computePrivatePlanFigures({ categories, budgetMinor: null }).budget).toBeNull();
  });
  it("desde outing_detail: usa los agregados de la SQL y rechaza una lectura incoherente o de otro alcance", () => {
    const detail = { outing: { budget_minor: "20000000", scope: "me" as const }, total_minor: "14500000", payer_inputs: [], members: [],
      categories: [{ category_id: "market", amount_minor: "8500000" }, { category_id: "transport", amount_minor: "6000000" }] };
    expect(privatePlanFigures(detail).total).toBe(m(145_000n));
    expect(() => privatePlanFigures({ ...detail, total_minor: "1" })).toThrow("inconsistentPlanTotal");
    expect(() => privatePlanFigures({ ...detail, outing: { ...detail.outing, scope: "couple" } })).toThrow("sharedPlan");
    expect(() => planFigures(detail)).toThrow("privatePlan");
  });
});
