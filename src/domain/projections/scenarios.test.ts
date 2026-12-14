// 012 · T002 · Escenarios: E1d, E1f, E2, E2b, E3, E4, E8, E10c y E10d al peso (FR-060 a FR-070; SC-001; V1).
import { ADJ, E1, E1D, E1F, E2, E2B, E3, E4, E8, anaWorld, scenario } from "../golden/projections";
import { compare, project } from "./index";
import { at, linesOf, pair } from "./testing";
import type { Adjustment } from "./types";

const run = (adjustments: Adjustment[], horizonMonths = 4, world = anaWorld()) =>
  project(world, { context: "me", horizonMonths, scenario: scenario("s", horizonMonths, adjustments) });
const april = (adjustments: Adjustment[]) => pair(at(run(adjustments), "2027-04").balance);

describe("E1d y E1f · cambiar un supuesto de la base y una recurrencia", () => {
  it("E1d · otros gastos $300.000 menos: la base no cambia", () => {
    expect(april([ADJ.lessOther])).toEqual(E1D.april);
    const diff = compare(anaWorld(), { context: "me", horizonMonths: 4, scenarios: [scenario("menos", 4, [ADJ.lessOther])] });
    expect(diff.scenarios[0]!.difference.balance).toEqual({ low: E1D.over, high: E1D.over });
    expect(pair(at(diff.base, "2027-04").balance)).toEqual(E1.balance[4]);
  });
  it("E1f · el supuesto más reciente rige desde su fecha", () => {
    expect(april([ADJ.lessOther, ADJ.lessOtherMarch])).toEqual(E1F.april);
  });
  it("E1f · cambiar el Gimnasio hasta febrero y quitarlo desde marzo", () => {
    expect(april([{ ...ADJ.gym200, endsOn: "2027-02-28" }, ADJ.gymRemoveMarch])).toEqual(E1F.gymApril);
  });
});

describe("E2 · «Viaje»", () => {
  const trip = scenario("Viaje", 4, [ADJ.trip]);
  it("febrero y abril, al peso", () => {
    const p = run([ADJ.trip]);
    expect(pair(at(p, "2027-02").balance)).toEqual(E2.february);
    expect(pair(at(p, "2027-04").balance)).toEqual(E2.april);
  });
  it("la comparación da la diferencia en los dos extremos, en el saldo y el patrimonio, sin veredicto", () => {
    const c = compare(anaWorld(), { context: "me", horizonMonths: 4, scenarios: [trip] });
    expect(c.scenarios[0]!.difference.balance).toEqual({ low: -E2.lower, high: -E2.lower });
    expect(c.scenarios[0]!.difference.netWorth).toEqual({ low: -E2.lower, high: -E2.lower });
    expect(Object.keys(c.scenarios[0]!).sort()).toEqual(["difference", "name", "projection", "scenarioId"]);
  });
  it("E2b · en 4 cuotas: abril y la cuota que queda después del horizonte", () => {
    const p = run([ADJ.tripInstallments]);
    expect(pair(at(p, "2027-04").balance)).toEqual(E2B.april);
    expect(p.afterHorizon).toEqual([{ ref: ADJ.tripInstallments.id, source: "adjustment", count: E2B.after, amount: { fixed: 1_700_000n, range: null }, lastDate: "2027-05-10" }]);
  });
});

describe("E3 · sin salario desde febrero", () => {
  const p = run([ADJ.noSalary]);
  it("neto y saldo de enero a abril, con el negativo a la vista", () => {
    expect(p.months.slice(1).map(m => pair(m.flow))).toEqual(E3.net);
    expect(p.months.slice(1).map(m => pair(m.balance))).toEqual(E3.balance);
  });
  it("el primer mes bajo $0, en cada extremo", () => {
    expect(p.alerts.filter(a => a.code === "balance_below_zero")).toEqual([
      { code: "balance_below_zero", edge: "low", month: E3.negativeMonth },
      { code: "balance_below_zero", edge: "high", month: E3.negativeMonth },
    ]);
  });
});

describe("E4 · segundo ingreso y bono incluido", () => {
  const p = run([ADJ.secondIncome, ADJ.bonus]);
  it("diciembre, marzo y abril", () => {
    expect(pair(at(p, "2026-12").balance)).toEqual(E4.december);
    expect(pair(at(p, "2027-03").balance)).toEqual(E4.march);
    expect(pair(at(p, "2027-04").balance)).toEqual(E4.april);
    expect(at(p, "2027-04").balance!.low - E1.balance[4]![0]).toBe(E4.over);
  });
  it("el bono deja de estar fuera de la base en este escenario", () => {
    expect(p.outsideBase.some(o => o.ruleId === "r-bono")).toBe(false);
  });
});

describe("incluir un ingreso desconocido (FR-061, ajuste 3)", () => {
  const world = anaWorld();
  const unknown = { ...world, occurrences: world.occurrences.map(o => (o.ruleId === "r-bono" ? { ...o, amount: { kind: "unknown" as const } } : o)) };
  it("sin un importe supuesto queda sin efecto y sigue fuera de la base", () => {
    const p = run([{ ...ADJ.bonus, amount: null }], 4, unknown);
    expect(p.adjustments).toEqual([{ id: ADJ.bonus.id, status: "no_effect" }]);
    expect(p.outsideBase.some(o => o.ruleId === "r-bono")).toBe(true);
  });
});

describe("E8 · un inmueble de inversión", () => {
  const p = run([ADJ.rentMarch, ADJ.rentMay, ADJ.administration]);
  it("marzo y abril (la vacancia), sin cifra de rentabilidad", () => {
    expect(pair(at(p, "2027-03").balance)).toEqual(E8.march);
    expect(pair(at(p, "2027-04").balance)).toEqual(E8.april);
    expect(at(p, "2027-03").balance!.low - E1.balance[3]![0]).toBe(E8.marchOver);
    expect(at(p, "2027-04").balance!.low - E1.balance[4]![0]).toBe(E8.aprilOver);
  });
});

describe("E10 · ajustes sin efecto y con fecha pasada", () => {
  it("E10c · la recurrencia terminó: el ajuste queda sin efecto y no se aplica a otra", () => {
    const world = anaWorld({ gymEnded: true });
    const p = run([ADJ.gym200], 4, world);
    expect(p.adjustments).toEqual([{ id: ADJ.gym200.id, status: "no_effect" }]);
    expect(p.months.map(m => pair(m.balance))).toEqual(project(world, { context: "me", horizonMonths: 4 }).months.map(m => pair(m.balance)));
  });
  it("E10d · abierto el 2027-03-01: el gasto único ya pasó y el ingreso mensual cuenta desde hoy", () => {
    const world = anaWorld({ today: "2027-03-01" });
    const income = { ...ADJ.secondIncome, startsOn: "2027-01-15" };
    const p = run([ADJ.trip, income], 4, world);
    expect(p.adjustments).toEqual([{ id: ADJ.trip.id, status: "expired" }, { id: income.id, status: "applied" }]);
    expect(linesOf(p, l => l.ref === income.id)[0]!.date).toBe("2027-03-15");
    expect(linesOf(p, l => l.ref === ADJ.trip.id)).toEqual([]);
  });
  it("un escenario sin ajustes es la base", () => {
    expect(run([]).months).toEqual(project(anaWorld(), { context: "me", horizonMonths: 4 }).months);
  });
});
