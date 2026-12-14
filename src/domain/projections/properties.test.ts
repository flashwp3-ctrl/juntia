// 012 · T002 · Propiedades de todos los casos (contracts/casos-sinteticos.md, «Propiedades»): banda ordenada, una sola
// fuente por cuota, aportes fuera del saldo, partes que suman, determinismo, sin flotantes e insensible al orden.
import { ADJ, anaWorld, betoWorld, planosWorld, scenario } from "../golden/projections";
import { project } from "./index";
import { plain } from "./testing";
import type { Adjustment, Amount, Projection, ProjectionInput, Scenario } from "./types";

const mine = (...a: Adjustment[]) => scenario("s", 60, a);
const cases: [string, ProjectionInput, "me" | "us", Scenario | undefined][] = [
  ["base de Ana", anaWorld(), "me", undefined],
  ["Ana con todo", anaWorld(), "me", mine(ADJ.lessOther, ADJ.gym200, ADJ.tripInstallments, ADJ.noSalary, ADJ.secondIncome, ADJ.bonus, ADJ.payTooMuch, ADJ.payHousing, ADJ.toTrip, ADJ.wedding, ADJ.rentMay, ADJ.invest)],
  ["Nosotros de Ana", anaWorld(), "us", undefined],
  ["Beto con vínculo", betoWorld({ linked: true }), "me", mine(ADJ.payMonthly)],
  ["Entrega", planosWorld(), "us", scenario("e", 60, [ADJ.deliveredRate, ADJ.mortgage], "us")],
];
const lo = (a: Amount) => (a.kind === "fixed" ? a.amount : a.min);
const hi = (a: Amount) => (a.kind === "fixed" ? a.amount : a.max);
/** Los únicos `number` permitidos son recuentos y versiones: ningún importe ni tasa. */
const COUNTS = ["algorithmVersion", "horizonMonths", "count", "of", "accountCount", "staleCount", "estimatedInstallments"];
const floats = (p: Projection) => {
  const found: unknown[] = [];
  JSON.stringify(p, (key, v) => {
    if (typeof v === "number" && !COUNTS.includes(key)) found.push([key, v]);
    return typeof v === "bigint" ? "" : v;
  });
  return found;
};

describe.each(cases)("%s", (_name, input, context, sc) => {
  const run = (i: ProjectionInput = input) => project(i, { context, horizonMonths: 60, scenario: sc });
  const p = run();
  it("la banda está ordenada y el saldo es el anterior más el flujo, extremo por extremo", () => {
    let previous = p.startPoint === null ? null : { low: p.startPoint.amount, high: p.startPoint.amount };
    for (const m of p.months) {
      expect(m.flow.low <= m.flow.high).toBe(true);
      expect(m.flow).toEqual({
        low: m.lines.reduce((s, l) => s + (l.direction === "in" ? lo(l.amount) : -hi(l.amount)), 0n),
        high: m.lines.reduce((s, l) => s + (l.direction === "in" ? hi(l.amount) : -lo(l.amount)), 0n),
      });
      if (m.balance !== null) {
        expect(m.balance).toEqual({ low: previous!.low + m.flow.low, high: previous!.high + m.flow.high });
        previous = m.balance;
      }
      if (m.netWorth !== null) expect(m.netWorth.low <= m.netWorth.high).toBe(true);
    }
  });
  it("una cuota tiene una sola fuente en cada mes", () => {
    for (const m of p.months) {
      for (const c of input.credits) {
        const fromRule = c.recurringRuleId !== null && m.lines.some(l => (l.source === "recurrence" || l.source === "partner_share") && l.ref === c.recurringRuleId);
        const fromTable = m.lines.some(l => (l.source === "credit_table" || l.source === "partner_share") && l.ref === c.id);
        expect(fromRule && fromTable).toBe(false);
      }
    }
  });
  it("ningún aporte a una meta baja el saldo", () => {
    const goalRules = new Set(input.occurrences.filter(o => o.kind === "goal_contribution").map(o => o.ruleId));
    const goalAdjustments = new Set((sc?.adjustments ?? []).filter(a => a.kind === "goal_contribution").map(a => a.id));
    expect(p.months.flatMap(m => m.lines).some(l => goalRules.has(l.ref) || goalAdjustments.has(l.ref))).toBe(false);
  });
  it("en Nosotros, las partes de cada línea suman la línea", () => {
    for (const l of p.months.flatMap(m => m.lines)) {
      if (context === "me") { expect(l.parts).toBeNull(); continue; }
      expect([l.parts!.reduce((s, x) => s + lo(x.amount), 0n), l.parts!.reduce((s, x) => s + hi(x.amount), 0n)]).toEqual([lo(l.amount), hi(l.amount)]);
    }
  });
  it("determinista, sin flotantes e insensible al orden de lectura", () => {
    expect(plain(run())).toBe(plain(p));
    expect(floats(p)).toEqual([]);
    const shuffled: ProjectionInput = {
      ...input, occurrences: [...input.occurrences].reverse(), versions: [...input.versions].reverse(),
      credits: [...input.credits].reverse(), items: [...input.items].reverse(), goals: [...input.goals].reverse(),
    };
    expect(plain(run(shuffled))).toBe(plain(p));
  });
});

describe("la base no depende de los escenarios", () => {
  it("calcular un escenario no cambia las entradas ni la base", () => {
    const input = anaWorld();
    const before = plain(input);
    const base = plain(project(input, { context: "me", horizonMonths: 12 }));
    project(input, { context: "me", horizonMonths: 12, scenario: mine(ADJ.gym200, ADJ.payHousing, ADJ.noSalary) });
    expect(plain(input)).toBe(before);
    expect(plain(project(input, { context: "me", horizonMonths: 12 }))).toBe(base);
  });
});
