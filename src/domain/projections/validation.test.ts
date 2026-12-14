// 012 · T002 · Las reglas de escritura que también valida el dominio: la matriz por tipo y por contexto, a qué puede
// apuntar un ajuste, dos ajustes sobre lo mismo (E1f), las fechas pasadas (E10d), el ajuste sin efecto (E10e) y E9.
import { ADJ, anaWorld, planosWorld, scenario, withoutPrivate } from "../golden/projections";
import { project } from "./index";
import { plain } from "./testing";
import { ADJUSTMENT_KINDS_BY_CONTEXT, validateScenario, type ReferenceCatalog } from "./validation";
import type { Adjustment, Scenario } from "./types";

const catalog: ReferenceCatalog = {
  rules: [{ id: "r-gym", context: "me" }, { id: "r-salario", context: "me" }, { id: "r-bono", context: "me" }, { id: "r-arriendo", context: "us" }],
  credits: [{ id: "cr-libre", context: "me" }, { id: "cr-vivienda", context: "us" }],
  goals: [{ id: "g-viaje", context: "me" }],
  items: [{ id: "i-planos", context: "us" }],
};
type Options = { previous?: Scenario; today?: string; catalog?: ReferenceCatalog };
const check = (next: Scenario, o: Options = {}) =>
  validateScenario({ context: next.context, today: o.today ?? "2026-12-20", catalog: o.catalog ?? catalog, previous: o.previous ?? null, next });
const codes = (next: Scenario, o: Options = {}) => check(next, o).map(v => v.code);
const mine = (...a: Adjustment[]) => scenario("s", 12, a);
const ours = (...a: Adjustment[]) => scenario("s", 12, a, "us");

describe("matriz por contexto (FR-061)", () => {
  it("once tipos en Yo y seis en Nosotros", () => {
    expect(ADJUSTMENT_KINDS_BY_CONTEXT.me).toHaveLength(11);
    expect([...ADJUSTMENT_KINDS_BY_CONTEXT.us].sort()).toEqual(["asset_value", "credit_extra_payment", "credit_hypothetical", "expense_monthly", "expense_once", "goal_contribution"]);
  });
  it("en Nosotros no hay ingresos, invertir ni cambio de supuestos", () => {
    for (const a of [ADJ.noSalary, ADJ.secondIncome, ADJ.bonus, ADJ.invest, ADJ.lessOther]) {
      expect(codes(ours({ ...a, startsOn: "2027-01-01" }))).toContain("kind_not_allowed");
    }
  });
});

describe("a qué puede apuntar (FR-066; E9)", () => {
  it("desde Yo, sobre lo de Nosotros, solo un abono a un crédito y un aporte a una meta", () => {
    expect(codes(mine(ADJ.payHousing))).toEqual([]);
    expect(codes(mine({ ...ADJ.gym200, ruleId: "r-arriendo" }))).toEqual(["not_found"]);
    expect(codes(mine(ADJ.delivered))).toEqual(["not_found"]);
  });
  it("desde Nosotros, nunca a algo de Yo: el mismo error que un id inexistente", () => {
    const private_ = check(ours(ADJ.payTooMuch));
    expect(private_).toEqual(check(ours({ ...ADJ.payTooMuch, creditId: "cr-no-existe" })));
    expect(private_.map(v => v.code)).toEqual(["not_found"]);
  });
});

describe("dos ajustes sobre lo mismo (E1f)", () => {
  it("periodos cruzados sobre una recurrencia: rechazados; escalonados: aceptados", () => {
    expect(codes(mine(ADJ.gym200, ADJ.gymRemoveMarch))).toEqual(["overlap"]);
    expect(codes(mine({ ...ADJ.gym200, endsOn: "2027-02-28" }, ADJ.gymRemoveMarch))).toEqual([]);
  });
  it("un supuesto de la base o un bien con la misma fecha: rechazado", () => {
    expect(codes(mine(ADJ.lessOther, { ...ADJ.lessOtherMarch, startsOn: "2027-01-01" }))).toEqual(["duplicate_date"]);
    expect(codes(mine(ADJ.lessOther, ADJ.lessOtherMarch))).toEqual([]);
    expect(codes(ours(ADJ.delivered, { ...ADJ.delivered, id: "x-otro" }))).toEqual(["duplicate_date"]);
  });
  it("como mucho un abono mensual por crédito y escenario", () => {
    const monthly = { ...ADJ.payMonthly, creditId: "cr-libre" };
    expect(codes(mine(monthly, { ...monthly, id: "x-2" }))).toEqual(["monthly_prepayment_duplicate"]);
    expect(codes(mine(monthly, ADJ.payTooMuch))).toEqual([]);
  });
});

describe("topes e importes", () => {
  it("30 ajustes, 60 meses, nombre de 1 a 60, importes, tasas y cuotas en su rango", () => {
    const many = [...Array(31)].map((_, i) => ({ ...ADJ.trip, id: `t${i}` }));
    expect(codes(mine(...many))).toContain("too_many_adjustments");
    expect(codes({ ...mine(), horizonMonths: 61 })).toEqual(["invalid_horizon"]);
    expect(codes({ ...mine(), name: "  " })).toEqual(["invalid_name"]);
    expect(codes(mine({ ...ADJ.trip, amount: 0n }))).toEqual(["invalid_amount"]);
    expect(codes(mine({ ...ADJ.trip, installments: 1 }))).toEqual(["invalid_installments"]);
    expect(codes(mine({ ...ADJ.invest, rateEaMillionths: 1_000_001 }))).toEqual(["invalid_rate"]);
    expect(codes(ours({ ...ADJ.mortgage, installments: 481 }))).toEqual(["invalid_installments"]);
    expect(codes(mine({ ...ADJ.lessOther, otherExpenses: { kind: "range", min: 2n, max: 2n } }))).toEqual(["invalid_amount"]);
    expect(codes(mine({ ...ADJ.lessOther, otherExpenses: null }))).toEqual(["invalid_override"]);
    expect(codes(mine({ ...ADJ.administration, label: null }))).toEqual(["invalid_label"]);
    expect(codes(mine({ ...ADJ.wedding, goalTarget: null }))).toEqual(["invalid_amount"]);
    expect(codes(mine({ ...ADJ.gym200, endsOn: "2026-12-31" }))).toEqual(["invalid_date"]);
  });
});

describe("cuotas al cambiar un gasto registrado (FR-061)", () => {
  it("cambiar o quitar uno registrado no admite número de cuotas", () => {
    expect(codes(mine({ ...ADJ.gym200, installments: 3 }))).toEqual(["invalid_installments"]);
  });
});

describe("fechas pasadas y ajustes que no cambian (E10d, E10e)", () => {
  const saved = mine(ADJ.trip, { ...ADJ.secondIncome, startsOn: "2027-01-15" });
  it("renombrar con ajustes viejos se acepta; uno nuevo con fecha pasada, no", () => {
    expect(codes({ ...saved, name: "otro" }, { previous: saved, today: "2027-03-01" })).toEqual([]);
    const added = mine(...saved.adjustments, { ...ADJ.trip, id: "nuevo", startsOn: "2027-02-20" });
    expect(check(added, { previous: saved, today: "2027-03-01" })).toEqual([{ code: "date_past", adjustmentId: "nuevo" }]);
  });
  const gym = mine(ADJ.gym200);
  const gone: ReferenceCatalog = { ...catalog, rules: catalog.rules.filter(r => r.id !== "r-gym") };
  it("un ajuste sin cambios se conserva aunque su elemento haya desaparecido, también si solo cambia de posición", () => {
    expect(codes(mine({ ...ADJ.trip, id: "nuevo" }, ADJ.gym200), { previous: gym, catalog: gone })).toEqual([]);
  });
  it("si cambia su importe, se rechaza como un id inexistente", () => {
    const next = mine({ ...ADJ.gym200, amount: { kind: "fixed", amount: 210_000n } });
    expect(codes(next, { previous: gym, catalog: gone })).toEqual(["not_found"]);
  });
  it("un abono a un crédito archivado o sin acceso: se conserva y la lectura no dice por qué", () => {
    const pay = mine(ADJ.payHousing);
    expect(codes({ ...pay, name: "x" }, { previous: pay, catalog: { ...catalog, credits: [] } })).toEqual([]);
    const world = anaWorld();
    const archived = { ...world, credits: world.credits.map(c => (c.id === "cr-vivienda" ? { ...c, status: "archived" as const } : c)) };
    const lost = { ...world, credits: world.credits.filter(c => c.id !== "cr-vivienda") };
    for (const input of [archived, lost]) {
      expect(project(input, { context: "me", horizonMonths: 4, scenario: pay }).adjustments).toEqual([{ id: ADJ.payHousing.id, status: "no_effect" }]);
    }
  });
});

describe("E9 · Nosotros es igual con y sin lo privado", () => {
  it("base y escenario de Nosotros, byte a byte", () => {
    const world = anaWorld();
    const full = { ...world, items: [...world.items, ...planosWorld().items.filter(i => i.itemClass === "asset")] };
    const bare = withoutPrivate(full);
    const options = { context: "us" as const, horizonMonths: 12, scenario: scenario("Entrega", 12, [ADJ.delivered, ADJ.mortgage], "us") };
    expect(plain(project(full, options))).toBe(plain(project(bare, options)));
    expect(plain(project(full, { context: "us", horizonMonths: 12 }))).toBe(plain(project(bare, { context: "us", horizonMonths: 12 })));
  });
});
