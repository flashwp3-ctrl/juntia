// 012 · T002 · Créditos en la proyección: E5, E5b, E5c, E5d, E5e y E9b al peso (FR-030 a FR-032, FR-062, FR-066).
import { ADJ, E1, E5, E5B, E5C, E5D, E5E, E9B, anaWorld, betoWorld, scenario } from "../golden/projections";
import { monthlyRateE18 } from "../credits";
import { installments, realCreditRun } from "./debts";
import { compare, project } from "./index";
import { at, linesOf, pair } from "./testing";
import type { Adjustment, Line, Projection } from "./types";

const beto = (adjustments: Adjustment[], linked = false) =>
  compare(betoWorld({ linked }), { context: "me", horizonMonths: 60, scenarios: [scenario("s", 60, adjustments)] });
const credit = (p: Projection) => p.credits.find(c => c.creditId === "cr-beto")!;
const paid = (p: Projection) => linesOf(p, l => l.source === "credit_table" || (l.source === "recurrence" && l.ref === "r-cuota-beto"));
const low = (l: Line) => (l.amount.kind === "fixed" ? l.amount.amount : l.amount.min);

describe("E5 · abonar o invertir", () => {
  const pay = beto([ADJ.payTerm]);
  const invest = beto([ADJ.invest]);
  it("base: saldo, intereses y fecha del crédito a diciembre de 2031", () => {
    expect(pay.base.months.at(-1)!.month).toBe(E5.end);
    expect(at(pay.base, "2026-12").debtTotal).toBe(89_085_668n);
    expect(at(pay.base, E5.end).debtTotal).toBe(E5.base.loan);
    expect(credit(pay.base)).toMatchObject({ horizonInterest: E5.base.interest, estimatedInstallments: E5.base.lastN });
    expect(credit(pay.base).estimatedEnd!.slice(0, 7)).toBe(E5.base.endsOn);
  });
  it("«Abonar»: la tabla de S2", () => {
    const p = pay.scenarios[0]!.projection;
    expect(at(p, E5.end).debtTotal).toBe(E5.pay.loan);
    expect(credit(p)).toMatchObject({ horizonInterest: E5.pay.interest, estimatedInstallments: E5.pay.lastN });
    expect(credit(p).estimatedEnd!.slice(0, 7)).toBe(E5.pay.endsOn);
    expect(pay.scenarios[0]!.difference.netWorth).toEqual({ low: E5.pay.netWorthOver, high: E5.pay.netWorthOver });
    expect(pay.scenarios[0]!.difference.balance).toEqual({ low: E5.balanceOver, high: E5.balanceOver });
    expect(linesOf(p, l => l.source === "credit_table").every(l => low(l) === E5.installment)).toBe(true);
  });
  it("«Invertir»: el rendimiento truncado al peso, desde el mes siguiente a la fecha", () => {
    const p = invest.scenarios[0]!.projection;
    expect(monthlyRateE18(90_000)).toBe(E5.invest.rateE18);
    expect(at(p, "2026-12").investments).toBe(4_000_000n);
    expect(p.months.slice(1, 4).map(m => m.investments)).toEqual(E5.invest.first);
    expect(at(p, E5.end).investments).toBe(E5.invest.value);
    expect(at(p, E5.end).debtTotal).toBe(E5.base.loan);
    expect(invest.scenarios[0]!.difference.netWorth).toEqual({ low: E5.invest.netWorthOver, high: E5.invest.netWorthOver });
    expect(invest.scenarios[0]!.difference.balance).toEqual({ low: E5.balanceOver, high: E5.balanceOver });
  });
  it("los dos escenarios juntos dan la misma línea de saldo, en el orden pedido y como mucho dos", () => {
    const both = compare(betoWorld(), { context: "me", horizonMonths: 60, scenarios: [scenario("Abonar", 60, [ADJ.payTerm]), scenario("Invertir", 60, [ADJ.invest])] });
    expect(both.scenarios.map(s => s.name)).toEqual(["Abonar", "Invertir"]);
    expect(both.scenarios[0]!.projection.months.map(m => m.balance)).toEqual(both.scenarios[1]!.projection.months.map(m => m.balance));
    expect(() => compare(betoWorld(), { context: "me", horizonMonths: 60, scenarios: [1, 2, 3].map(i => scenario(`s${i}`, 60, [])) })).toThrow("tooManyScenarios");
  });
  it("E5b · sin tasa, la inversión conserva su valor", () => {
    const c = beto([ADJ.investNoRate]);
    expect(at(c.scenarios[0]!.projection, E5.end).investments).toBe(E5B.value);
    expect(c.scenarios[0]!.difference.netWorth).toEqual({ low: E5B.netWorthOver, high: E5B.netWorthOver });
  });
  it("la comparación usa el horizonte más corto", () => {
    const c = compare(betoWorld(), { context: "me", horizonMonths: 60, scenarios: [scenario("corto", 12, [])] });
    expect(c.horizonMonths).toBe(12);
    expect(c.base.months).toHaveLength(13);
  });
});

describe("E5c · recurrencia vinculada y «reducir cuota»", () => {
  const c = beto([ADJ.payInstallment], true);
  const p = c.scenarios[0]!.projection;
  it("desde el ajuste la cuota sale de la tabla simulada (S3) y la recurrencia se suprime", () => {
    const lines = paid(p);
    expect(lines.every(l => l.source === "credit_table")).toBe(true);
    expect(lines[0]).toMatchObject({ date: "2027-01-15", amount: { kind: "fixed", amount: E5C.installment } });
    expect(at(c.base, "2027-01").lines.filter(l => l.direction === "out").map(l => l.source)).toEqual(["recurrence"]);
    expect(E5.installment - E5C.installment).toBe(E5C.saving);
  });
  it("saldo del crédito, intereses, saldo de las cuentas, patrimonio y terminación", () => {
    expect(at(p, E5.end).debtTotal).toBe(E5C.loan);
    expect(credit(p)).toMatchObject({ balanceAtEnd: E5C.loan, horizonInterest: E5C.interest, estimatedInstallments: E5C.lastN, simulatedFrom: "2026-12-21" });
    expect(credit(p).estimatedEnd!.slice(0, 7)).toBe(E5C.endsOn);
    expect(c.scenarios[0]!.difference.balance).toEqual({ low: E5C.balanceOver, high: E5C.balanceOver });
    expect(c.scenarios[0]!.difference.netWorth).toEqual({ low: E5C.netWorthOver, high: E5C.netWorthOver });
  });
  it("la cuota 180, que absorbe el residuo (S3)", () => {
    const world = betoWorld({ linked: true });
    const run = realCreditRun(world.credits.find(x => x.id === "cr-beto")!, [ADJ.payInstallment as Extract<Adjustment, { kind: "credit_extra_payment" }>], world.today);
    expect(installments(run).at(-1)).toMatchObject({ n: E5C.lastN, payment: E5C.lastPayment });
  });
});

describe("E5d · abono mensual que salda el crédito", () => {
  const c = beto([ADJ.payMonthly], true);
  const p = c.scenarios[0]!.projection;
  it("cuota, abono y saldo de las filas del caso", () => {
    for (const row of E5D.rows) {
      const m = at(p, row.date.slice(0, 7));
      // Enero sale de la recurrencia: el primer abono es el mismo día de la cuota y va después de ella (E5i).
      expect(m.lines.filter(l => l.source === "credit_table" || l.ref === "r-cuota-beto").map(l => [l.date, l.amount])).toEqual([[row.date, { kind: "fixed", amount: row.payment }]]);
      expect(m.lines.filter(l => l.source === "prepayment").map(l => l.amount)).toEqual([{ kind: "fixed", amount: row.extra }]);
      expect(m.debtTotal).toBe(row.balanceAfter);
    }
  });
  it("saldado en octubre de 2029: las cuotas vinculadas posteriores no se proyectan", () => {
    expect(credit(p).estimatedEnd!.slice(0, 7)).toBe(E5D.paidOff);
    expect(paid(p).at(-1)!.date!.slice(0, 7)).toBe(E5D.paidOff);
    const after = betoWorld({ linked: true }).occurrences.filter(o => o.plannedDate.slice(0, 7) > E5D.paidOff && o.plannedDate.slice(0, 7) <= E5.end);
    expect(after).toHaveLength(E5D.suppressedAfterPayoff);
  });
  it("intereses, saldo de las cuentas, deuda y patrimonio a diciembre de 2031", () => {
    expect(credit(p).horizonInterest).toBe(E5D.interest);
    expect(at(p, E5.end).debtTotal).toBe(0n);
    expect(c.scenarios[0]!.difference.balance).toEqual({ low: E5D.balanceOver, high: E5D.balanceOver });
    expect(c.scenarios[0]!.difference.netWorth).toEqual({ low: E5D.netWorthOver, high: E5D.netWorthOver });
  });
});

describe("E5e · abono mayor que el saldo", () => {
  const c = compare(anaWorld(), { context: "me", horizonMonths: 4, scenarios: [scenario("s", 4, [ADJ.payTooMuch])] });
  const p = c.scenarios[0]!.projection;
  it("se recorta al saldo de esa fecha y se dice", () => {
    expect(p.alerts).toContainEqual({ code: "prepayment_clipped", adjustmentId: ADJ.payTooMuch.id, creditId: "cr-libre", requested: E5E.requested, applied: E5E.applied, paysOff: true });
    expect(linesOf(p, l => l.source === "prepayment").map(l => l.amount)).toEqual([{ kind: "fixed", amount: E5E.applied }]);
    expect(linesOf(p, l => l.ref === "cr-libre" && l.source === "credit_table").map(l => l.date)).toEqual(["2027-01-10"]);
  });
  it("saldo, deuda y patrimonio de abril frente a la base", () => {
    expect(c.scenarios[0]!.difference.balance).toEqual({ low: E5E.balanceOver, high: E5E.balanceOver });
    expect(at(p, "2027-04").debtTotal).toBe(0n);
    expect(at(c.base, "2027-04").debtTotal).toBe(E1.debt[4]);
    expect(pair(at(p, "2027-04").netWorth)).toEqual(E1.netWorth[4]);
  });
});

describe("E9b · un abono de Yo a un crédito de Nosotros", () => {
  const c = compare(anaWorld(), { context: "me", horizonMonths: 4, scenarios: [scenario("Abono a la vivienda", 4, [ADJ.payHousing])] });
  const p = c.scenarios[0]!.projection;
  const share = (x: Projection, month: string) => at(x, month).yourShare!.credits[0]!;
  it("la deuda y «tu parte» de la deuda, según creditShares", () => {
    E9B.months.forEach((month, i) => {
      expect([share(p, month).balance, share(p, month).mine]).toEqual([E9B.loan[i], E9B.mine[i]]);
      expect([share(c.base, month).balance, share(c.base, month).mine]).toEqual([E9B.baseLoan[i], E9B.baseMine[i]]);
    });
    expect(share(c.base, "2027-01").mine - share(p, "2027-01").mine).toBe(E9B.shareDropJanuary);
  });
  it("el saldo de Ana baja el importe completo, en la línea «aportado a lo de Nosotros»", () => {
    expect(c.scenarios[0]!.difference.balance).toEqual({ low: -E9B.contributed, high: -E9B.contributed });
    expect(p.months.map(m => m.contributedToUs)).toEqual([null, E9B.contributed, null, null, null]);
  });
  it("«tu parte» de la cuota no cambia y el crédito terminaría en la cuota 160", () => {
    const total = (x: Projection, month: string) => at(x, month).lines.filter(l => l.source === "partner_share").reduce((s, l) => s + low(l), 0n);
    for (const month of ["2027-01", "2027-02", "2027-03", "2027-04"]) expect(total(p, month)).toBe(total(c.base, month));
    // $1.894.179 fijos (con los $519.179 de la cuota de la vivienda) y la Energía desde $70.000.
    expect(total(p, "2027-02")).toBe(1_894_179n + 70_000n);
    expect(E9B.sharedInstallment * 2n).toBe(E5.installment);
    expect(p.credits.find(x => x.creditId === "cr-vivienda")!.estimatedInstallments).toBe(E9B.lastN);
  });
  it("la base de Nosotros no cambia por un escenario de Yo (FR-083)", () => {
    const us = project(anaWorld(), { context: "us", horizonMonths: 4 });
    expect(at(us, "2027-04").debtTotal).toBe(E9B.baseLoan[2]);
  });
});
