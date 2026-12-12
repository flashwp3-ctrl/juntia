// 009 · T002 · Simulador (ADR-022 §9; FR-080, FR-081). Equivalencia con registrar los mismos abonos: simulateCredit(S1,
// abono de $4.000.000 tras la cuota 24) da S2 en «plazo» y S3 en «cuota», y el abono mensual da S8.
import {
  CASE_FIRST_DUE_DATE, CASE_PAY_DAY, CASE_RATE_EA_MILLIONTHS, CASE_START_DATE, S1, S2, S3, S8, caseDayAfterDue, caseDueDate,
} from "../golden/credits";
import { buildSchedule, type CreditEvent, type CreditTerms, type InstallmentRow, type ScheduleResult } from "./schedule";
import { simulateCredit } from "./simulate";

const s1: CreditTerms = {
  startKind: "disbursement", startDate: CASE_START_DATE, principal: S1.principal, rateEaMillionths: CASE_RATE_EA_MILLIONTHS,
  installment: S1.installment, termMonths: S1.termMonths, firstDueDate: CASE_FIRST_DUE_DATE, payDay: CASE_PAY_DAY,
};
const TODAY = "2011-12-20";
const strip = (r: ScheduleResult) => r.rows.filter((x): x is InstallmentRow => x.kind === "installment")
  .map(x => [x.n, x.dueDate, x.interest, x.principal, x.payment, x.balanceAfter]);
const registered = (r: ScheduleResult): CreditEvent[] => r.rows.flatMap((x, j) => x.kind === "prepayment"
  ? [{ id: `r${j}`, createdAt: "2030-01-01T00:00:00Z", kind: "prepayment" as const, date: x.date, amount: x.amount, mode: x.mode }] : []);

describe("simulateCredit", () => {
  it("abono único tras la cuota 24: «plazo» es S2 y «cuota» es S3, fila por fila", () => {
    const sim = simulateCredit(s1, [], { kind: "single", date: caseDayAfterDue(24), amount: 4_000_000n }, TODAY);
    const s2 = buildSchedule(s1, [{ id: "x", createdAt: "x", kind: "prepayment", date: caseDayAfterDue(24), amount: 4_000_000n, mode: "term" }]);
    const s3 = buildSchedule(s1, [{ id: "x", createdAt: "x", kind: "prepayment", date: caseDayAfterDue(24), amount: 4_000_000n, mode: "installment" }]);
    expect(strip(sim.term.schedule)).toEqual(strip(s2));
    expect(strip(sim.installment.schedule)).toEqual(strip(s3));
    expect(sim.term.summary.installmentCount).toBe(S2.count);
    expect(sim.term.summary.interestSaved).toBe(S2.interestSavedVsS1);
    expect(sim.installment.summary.interestSaved).toBe(S3.interestSavedVsS1);
    expect(sim.installment.summary.installmentCi).toBe(S3.newInstallment);
    expect(sim.term.summary.estimatedEndDate).toBe(caseDueDate(S2.count));
    expect(sim.baseline.installmentCount).toBe(S1.count);
  });
  it("abono mensual de $300.000 desde la cuota 24 da S8, y es igual a registrar la misma serie", () => {
    const sim = simulateCredit(s1, [], { kind: "monthly", from: caseDueDate(24), amount: 300_000n }, TODAY);
    const rows = sim.term.schedule.rows;
    expect(rows.filter(x => x.kind === "prepayment")).toHaveLength(S8.prepaymentCount);
    expect(sim.term.summary.installmentCount).toBe(S8.count);
    expect(sim.term.summary.interestSaved).toBe(S8.interestSavedVsS1);
    expect(strip(buildSchedule(s1, registered(sim.term.schedule)))).toEqual(strip(sim.term.schedule));
    expect(strip(buildSchedule(s1, registered(sim.installment.schedule)))).toEqual(strip(sim.installment.schedule));
  });
  it("propiedad del abono mensual: igual a registrar la serie; cuotas e intereses no crecen al subir a; con a = 0, S1", () => {
    let prevCount = Infinity, prevInterest: bigint | null = null;
    for (const a of [0n, 50_000n, 300_000n, 1_000_000n, 5_000_000n, 200_000_000n]) {
      const sim = simulateCredit(s1, [], { kind: "monthly", from: caseDueDate(24), amount: a }, TODAY);
      for (const mode of ["term", "installment"] as const) {
        expect(strip(buildSchedule(s1, registered(sim[mode].schedule)))).toEqual(strip(sim[mode].schedule));
        expect(sim[mode].schedule.violations).toEqual([]);
      }
      if (a === 0n) expect(strip(sim.term.schedule)).toEqual(strip(buildSchedule(s1, [])));
      expect(sim.term.summary.installmentCount).toBeLessThanOrEqual(prevCount);
      if (prevInterest !== null) expect(sim.term.summary.totalInterest <= prevInterest).toBe(true);
      prevCount = sim.term.summary.installmentCount; prevInterest = sim.term.summary.totalInterest;
    }
  });
  it("no toca el crédito: las entradas no cambian", () => {
    const events: CreditEvent[] = [];
    const before = JSON.stringify(s1, (_k, v) => typeof v === "bigint" ? `${v}` : v);
    simulateCredit(s1, events, { kind: "single", date: caseDayAfterDue(24), amount: 4_000_000n }, TODAY);
    expect(JSON.stringify(s1, (_k, v) => typeof v === "bigint" ? `${v}` : v)).toBe(before);
    expect(events).toEqual([]);
  });
});
