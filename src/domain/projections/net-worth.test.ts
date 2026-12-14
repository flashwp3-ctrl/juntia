// 012 · T002 · Inmueble sobre planos y su entrega: E6, E6b y E6c al peso (FR-040, FR-041, FR-061, FR-080).
import { ADJ, ANA, BETO, E6, E6B, E6C, planosWorld, scenario } from "../golden/projections";
import { monthlyRateE18, theoreticalInstallment } from "../credits";
import { hypotheticalRun, installments } from "./debts";
import { compare, project } from "./index";
import { at, linesOf, plain } from "./testing";
import type { Adjustment, Line, MonthProjection } from "./types";

const us = (marked = true) => project(planosWorld({ marked }), { context: "us", horizonMonths: 8 });
const property = (m: MonthProjection) => m.assets.find(a => a.itemId === "i-planos")!.value;
const part = (l: Line, user: string) => {
  const a = l.parts!.find(p => p.userId === user)!.amount;
  return a.kind === "fixed" ? a.amount : null;
};

describe("E6 · la base de Nosotros", () => {
  const p = us();
  it("el valor proyectado sube con cada cuota sin resolver y el patrimonio, igual", () => {
    expect(p.months.map(m => m.month)).toEqual(E6.months);
    expect(p.months.map(property)).toEqual(E6.property);
    expect(p.months.map(m => m.netWorth!.low)).toEqual(E6.netWorth);
    expect(p.months.map(m => m.netWorth!.high)).toEqual(E6.netWorth);
    expect(at(p, "2026-12").otherAccounts).toBe(10_350_001n);
  });
  it("sin saldo proyectado; los compromisos del mes y la parte de cada uno", () => {
    expect(p.months.every(m => m.balance === null)).toBe(true);
    expect(p.startPoint).toBeNull();
    expect(p.months.map(m => m.commitments.fixed)).toEqual(E6.commitment);
    for (const l of at(p, "2027-01").lines) expect([part(l, ANA), part(l, BETO)]).toEqual([E6.partEach, E6.partEach]);
  });
  it("con 3 meses, las 3 cuotas que quedan de la constructora van resumidas, sin sumarse (FR-023)", () => {
    const short = project(planosWorld(), { context: "us", horizonMonths: 3 });
    expect(short.afterHorizon).toEqual([{ ref: "r-constructora", source: "recurrence", count: 3, amount: { fixed: 4_920_000n, range: null }, lastDate: "2027-06-05" }]);
    expect(p.afterHorizon).toEqual([]);
  });
  it("E6b · sin la marca, el bien no cambia y un aviso cuenta las cuotas", () => {
    const b = us(false);
    expect(b.months.every(m => property(m) === E6B.property && m.netWorth!.low === E6B.netWorth)).toBe(true);
    expect(b.alerts).toContainEqual({ code: "unmarked_installments", ruleId: "r-constructora", count: E6B.unmarked });
    expect(p.alerts.some(a => a.code === "unmarked_installments")).toBe(false);
  });
});

describe("E6 · «Entrega»", () => {
  const c = compare(planosWorld(), { context: "us", horizonMonths: 8, scenarios: [scenario("Entrega", 8, [ADJ.delivered, ADJ.mortgage], "us")] });
  const p = c.scenarios[0]!.projection;
  const d = E6.delivery;
  it("patrimonio de julio y agosto", () => {
    expect(at(p, "2027-07").netWorth!.low).toBe(d.july);
    expect(at(p, "2027-08").netWorth!.low).toBe(d.august);
    expect(c.scenarios[0]!.difference.netWorth).toEqual({ low: d.augustOverBase, high: d.augustOverBase });
  });
  it("la cuota teórica, la primera fila y la última cuota que absorbe el residuo", () => {
    expect(monthlyRateE18(120_000)).toBe(d.rateE18);
    expect(theoreticalInstallment(200_000_000n, 240, d.rateE18)).toBe(d.installment);
    expect(at(p, "2027-07").debtTotal).toBe(200_000_000n);
    expect(at(p, "2027-08").debtTotal).toBe(d.firstBalance);
    expect(200_000_000n - d.firstBalance).toBe(d.firstPrincipal);
    expect(d.installment - d.firstPrincipal).toBe(d.firstInterest);
    expect(p.credits.find(x => x.supposed)).toMatchObject({ estimatedInstallments: 240, estimatedEnd: "2047-07-15" });
    const run = hypotheticalRun(ADJ.mortgage as Extract<Adjustment, { kind: "credit_hypothetical" }>, "us");
    expect(installments(run).at(-1)).toMatchObject({ n: 240, payment: d.lastInstallment });
  });
  it("los compromisos de agosto: la cuota supuesta y la parte de cada uno", () => {
    const line = at(p, "2027-08").lines.find(l => l.source === "hypothetical_credit")!;
    expect(line.amount).toEqual({ kind: "fixed", amount: d.installment });
    expect([part(line, ANA), part(line, BETO)]).toEqual([d.partAna, d.partBeto]);
    expect(linesOf(p, l => l.source === "hypothetical_credit").map(l => l.date)).toEqual(["2027-08-15"]);
  });
  it("la base de Yo no cambia con un escenario de Nosotros (FR-083)", () => {
    const base = project(planosWorld(), { context: "me", horizonMonths: 8 });
    expect(plain(base)).not.toContain(ADJ.mortgage.id);
    expect(() => project(planosWorld(), { context: "me", horizonMonths: 8, scenario: scenario("e", 8, [ADJ.mortgage], "us") })).toThrow("scenarioContext");
  });
  it("E6c · con una valorización supuesta de 6 % E.A., desde el mes posterior al de la fecha", () => {
    const rated = project(planosWorld(), { context: "us", horizonMonths: 8, scenario: scenario("e", 8, [ADJ.deliveredRate, ADJ.mortgage], "us") });
    expect(monthlyRateE18(60_000)).toBe(E6C.rateE18);
    expect(property(at(rated, "2027-07"))).toBe(250_000_000n);
    expect(property(at(rated, "2027-08"))).toBe(E6C.augustValue);
    expect(E6C.augustValue - 250_000_000n).toBe(E6C.augustGain);
    expect(at(rated, "2027-08").netWorth!.low).toBe(E6C.augustNetWorth);
  });
});
