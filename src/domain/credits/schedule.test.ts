// 009 · T002 · La tabla (ADR-022 §3 y §4; R1 a R4; V2; SC-001). Las cifras esperadas son las de contracts/casos-sinteticos.md,
// copiadas en src/domain/golden/credits.ts sin recalcularlas. Si una no coincide al peso, es el algoritmo (T004).
import {
  CASE_FIRST_DUE_DATE, CASE_PAY_DAY, CASE_RATE_EA_MILLIONTHS, CASE_START_DATE, FULL_TABLE,
  S1, S2, S3, S4, S5, S6, S7, S8, S9, WARNING, caseDayAfterDue, caseDueDate, type CaseRow,
} from "../golden/credits";
import {
  buildSchedule, creditViolations, deriveTermMonths, dueDate, installmentWarning, theoreticalInstallment,
  type CreditEvent, type CreditTerms, type InstallmentRow, type ScheduleResult,
} from "./schedule";
import { monthlyRateE18 } from "./rate";
import { simulateCredit } from "./simulate";

const TODAY = "2030-01-01"; // todas las fechas de los casos quedan en el pasado

const terms = (over: Partial<CreditTerms> = {}): CreditTerms => ({
  startKind: "disbursement", startDate: CASE_START_DATE, principal: S1.principal, rateEaMillionths: CASE_RATE_EA_MILLIONTHS,
  installment: S1.installment, termMonths: S1.termMonths, firstDueDate: CASE_FIRST_DUE_DATE, payDay: CASE_PAY_DAY, ...over,
});
let seq = 0;
const at = () => `2030-01-01T00:00:${String(seq++).padStart(2, "0")}Z`;
const prepayment = (date: string, amount: bigint, mode: "term" | "installment"): CreditEvent =>
  ({ id: `p${seq}`, createdAt: at(), kind: "prepayment", date, amount, mode });
const installmentEvent = (date: string, amount: bigint): CreditEvent => ({ id: `i${seq}`, createdAt: at(), kind: "installment", date, amount });
const insurance = (date: string, amount: bigint): CreditEvent => ({ id: `s${seq}`, createdAt: at(), kind: "insurance", date, amount });
const anchor = (date: string, amount: bigint, remainingMonths: number): CreditEvent =>
  ({ id: `a${seq}`, createdAt: at(), kind: "statement", date, amount, isAnchor: true, remainingMonths });

const installments = (r: ScheduleResult): InstallmentRow[] => r.rows.filter((x): x is InstallmentRow => x.kind === "installment");
const row = (r: ScheduleResult, n: number) => {
  const found = installments(r).find(x => x.n === n);
  if (!found) throw new Error(`sin cuota ${n}`);
  return found;
};
const sum = (r: ScheduleResult, key: "interest" | "principal" | "insurance") => installments(r).reduce((s, x) => s + x[key], 0n);
function expectRows(r: ScheduleResult, expected: readonly CaseRow[]) {
  for (const e of expected) {
    const got = row(r, e.n);
    expect({ n: got.n, interest: got.interest, principal: got.principal, payment: got.payment, balanceAfter: got.balanceAfter }).toEqual(e);
  }
}

describe("S1 · desembolso sin abonos", () => {
  const r = buildSchedule(terms(), []);
  it("reproduce la tabla esperada al peso", () => {
    expect(r.violations).toEqual([]);
    expectRows(r, S1.rows);
    expect(installments(r)).toHaveLength(S1.count);
    expect(sum(r, "interest")).toBe(S1.totalInterest);
    expect(sum(r, "principal")).toBe(S1.totalPrincipal);
  });
  it("la cuota del banco es la teórica redondeada al peso, y no avisa", () => {
    expect(theoreticalInstallment(S1.principal, S1.termMonths, monthlyRateE18(CASE_RATE_EA_MILLIONTHS))).toBe(S1.installment);
    expect(installmentWarning(r).warns).toBe(false);
  });
  it("cada fila lleva basis 'assumed_on_time' (F178-03)", () => {
    expect(installments(r).every(x => x.basis === "assumed_on_time")).toBe(true);
  });
});

describe("S2 · abono por «plazo» tras la cuota 24", () => {
  for (const [label, date] of [["un día después", caseDayAfterDue(24)], ["el mismo día de la cuota 24 (R4)", caseDueDate(24)]] as const) {
    it(`reproduce S2 con el abono ${label}`, () => {
      const r = buildSchedule(terms(), [prepayment(date, S2.prepayment.amount, "term")]);
      expect(r.violations).toEqual([]);
      expectRows(r, S2.rows);
      expect(installments(r)).toHaveLength(S2.count);
      expect(r.rows.find(x => x.kind === "prepayment")?.balanceAfter).toBe(S2.balanceAfterPrepayment);
      expect(sum(r, "interest")).toBe(S2.totalInterest);
      expect(S1.totalInterest - sum(r, "interest")).toBe(S2.interestSavedVsS1);
      expect(sum(r, "principal")).toBe(S2.installmentsPrincipal);
      expect(sum(r, "principal") + S2.prepayment.amount).toBe(S1.principal);
    });
  }
});

describe("S3 · abono por «cuota» tras la cuota 24", () => {
  const r = buildSchedule(terms(), [prepayment(caseDayAfterDue(24), S3.prepayment.amount, "installment")]);
  it("recalcula la cuota sobre el saldo y las 156 cuotas restantes y reproduce S3", () => {
    expect(r.violations).toEqual([]);
    expect(theoreticalInstallment(S2.balanceAfterPrepayment, 156, monthlyRateE18(CASE_RATE_EA_MILLIONTHS))).toBe(S3.newInstallment);
    expectRows(r, S3.rows);
    expect(installments(r)).toHaveLength(S3.count);
    expect(sum(r, "interest")).toBe(S3.totalInterest);
    expect(S1.totalInterest - sum(r, "interest")).toBe(S3.interestSavedVsS1);
    expect(installmentWarning(r).warns).toBe(false);
  });
});

describe("S4 · seguros que cambian", () => {
  const base = () => terms({ installment: S4.installment });
  const changeDate = caseDayAfterDue(S4.changeFromInstallment - 1);
  it("S4a: con evento de cuota del banco, la tabla de capital e interés es idéntica a S1", () => {
    const r = buildSchedule(base(), [
      insurance(CASE_START_DATE, S4.insuranceInitial),
      insurance(changeDate, S4.insuranceNew), installmentEvent(changeDate, S4.a.bankInstallment),
    ]);
    const s1 = buildSchedule(terms(), []);
    expect(r.violations).toEqual([]);
    expect(installments(r).map(x => [x.n, x.interest, x.principal, x.payment, x.balanceAfter]))
      .toEqual(installments(s1).map(x => [x.n, x.interest, x.principal, x.payment, x.balanceAfter]));
    expect(sum(r, "insurance")).toBe(S4.a.totalInsurance);
    expect(row(r, 12).insurance).toBe(S4.insuranceInitial);
    expect(row(r, 13).insurance).toBe(S4.insuranceNew);
    expect(installmentWarning(r).warns).toBe(false);
  });
  it("S4b: sin evento de cuota, baja la parte de capital e interés, la última absorbe el residuo y avisa", () => {
    const r = buildSchedule(base(), [insurance(CASE_START_DATE, S4.insuranceInitial), insurance(changeDate, S4.insuranceNew)]);
    expect(r.violations).toEqual([]);
    expect(row(r, 13).payment).toBe(S4.b.installmentCi);
    expectRows(r, S4.b.rows);
    expect(installments(r)).toHaveLength(180);
    expect(sum(r, "interest")).toBe(S4.b.totalInterest);
    expect(sum(r, "principal")).toBe(S1.principal);
    expect(installmentWarning(r).warns).toBe(S4.b.warns);
  });
});

describe("S5 · punto de partida", () => {
  const r = buildSchedule(terms({ startKind: "anchor", principal: S5.balance, termMonths: S5.remaining, installment: S5.installment }), []);
  it("reproduce la tabla desde el saldo de partida, sin inventar la historia", () => {
    expect(r.violations).toEqual([]);
    expectRows(r, S5.rows);
    expect(installments(r)).toHaveLength(S5.remaining);
    expect(sum(r, "interest")).toBe(S5.totalInterest);
    expect(sum(r, "principal")).toBe(S5.balance);
    expect(installmentWarning(r).warns).toBe(false);
  });
});

describe("S6 · tasa 0 (R2)", () => {
  const r = buildSchedule(terms({ rateEaMillionths: 0, principal: S6.principal, termMonths: S6.termMonths, installment: S6.installment }), []);
  it("la cuota es ⌊P / n⌋ y la última lleva el resto", () => {
    expect(theoreticalInstallment(S6.principal, S6.termMonths, 0n)).toBe(S6.installment);
    expect(r.violations).toEqual([]);
    expect(installments(r)).toHaveLength(S6.termMonths);
    expect(row(r, 1).payment).toBe(S6.installment);
    expect(row(r, 36).payment).toBe(S6.lastPayment);
    expect(sum(r, "interest")).toBe(S6.totalInterest);
    expect(sum(r, "principal")).toBe(S6.principal);
  });
});

describe("S7 · ancla a mitad de vida", () => {
  const r = buildSchedule(terms(), [anchor(caseDueDate(60), S7.anchorBalance, S7.anchorRemaining)]);
  it("reproduce la tabla, manda la cuota vigente y la última absorbe la diferencia", () => {
    expect(r.violations).toEqual([]);
    expectRows(r, S7.rows);
    expect(installments(r)).toHaveLength(180);
    const anchorRow = r.rows.find(x => x.kind === "anchor");
    expect(anchorRow).toMatchObject({ calculatedBefore: S7.calculatedBalanceAt60, amount: S7.anchorBalance, difference: S7.anchorDifference });
    const after = installments(r).filter(x => x.n > 60);
    expect(after.reduce((s, x) => s + x.principal, 0n)).toBe(S7.principalSinceAnchor);
  });
  it("la teórica del último tramo es $1.070.523 y aparece el aviso", () => {
    const w = installmentWarning(r);
    expect(w.theoretical).toBe(S7.theoreticalAfterAnchor);
    expect(w.warns).toBe(S7.warns);
  });
});

describe("S8 · abono mensual registrado", () => {
  const events: CreditEvent[] = [];
  for (let j = 0; j < S8.prepaymentCount; j++) events.push(prepayment(caseDueDate(24 + j), S8.monthly.amount, "term"));
  const r = buildSchedule(terms(), events);
  it("reproduce la tabla con 99 abonos de $300.000", () => {
    expect(r.violations).toEqual([]);
    expectRows(r, S8.rows);
    expect(installments(r)).toHaveLength(S8.count);
    expect(sum(r, "interest")).toBe(S8.totalInterest);
    expect(S1.totalInterest - sum(r, "interest")).toBe(S8.interestSavedVsS1);
    expect(sum(r, "principal") + S8.prepaymentTotal).toBe(S1.principal);
  });
});

describe("S9 · «cuota» después de «plazo», lo que fija el contrato (corrección de PR B)", () => {
  const r = buildSchedule(terms(), S9.prepayments.map(p => prepayment(caseDayAfterDue(p.afterInstallment), p.amount, p.mode)));
  it("recalcula sobre las 131 cuotas que le quedan a S2 (167 − 36), y la tabla sigue en 167", () => {
    expect(r.violations).toEqual([]);
    expect(r.tramo.months).toBe(S2.count - 36);
    expect(installments(r)).toHaveLength(S2.count);
    expect(sum(r, "interest")).toBeLessThan(S2.totalInterest);
  });
});

describe("S9 · cifras del contrato (corrección de PR B)", () => {
  // Con la fecha de la cuota 24 y de la 36: cada abono, después de su cuota (R4).
  const r = buildSchedule(terms(), S9.prepayments.map(p => prepayment(caseDueDate(p.afterInstallment), p.amount, p.mode)));
  it("recalcula la cuota sobre las 131 cuotas que le quedan a la tabla vigente y reproduce S9", () => {
    const e = S9.expected;
    expect(r.rows.filter(x => x.kind === "prepayment").map(x => x.balanceAfter)).toEqual([S2.balanceAfterPrepayment, e.balanceAfterSecondPrepayment]);
    expect(S1.totalInterest - sum(r, "interest")).toBe(e.interestSavedVsS1);
    expect(sum(r, "principal")).toBe(e.principalAmortized);
    expect(e.interestSavedVsS2).toBeGreaterThan(0n);
    expect(r.violations).toEqual([]);
    expect(r.tramo.months).toBe(e.remainingAtPrepayment);
    expect(r.finalInstallment).toBe(e.newInstallment);
    expectRows(r, e.rows);
    expect(installments(r)).toHaveLength(e.count);
    expect(sum(r, "interest")).toBe(e.totalInterest);
    expect(S2.totalInterest - sum(r, "interest")).toBe(e.interestSavedVsS2);
  });
});

describe("propiedades", () => {
  const scenarios: Array<[string, CreditTerms, CreditEvent[]]> = [
    ["S1", terms(), []],
    ["S2", terms(), [prepayment(caseDayAfterDue(24), 4_000_000n, "term")]],
    ["S3", terms(), [prepayment(caseDayAfterDue(24), 4_000_000n, "installment")]],
    ["S6", terms({ rateEaMillionths: 0, principal: S6.principal, termMonths: 36, installment: S6.installment }), []],
    ["S7", terms(), [anchor(caseDueDate(60), S7.anchorBalance, S7.anchorRemaining)]],
  ];
  it.each(scenarios)("%s: por tramo, el capital más los abonos suma el saldo con que empieza el tramo", (_l, t, ev) => {
    const r = buildSchedule(t, ev);
    let start = t.principal, acc = 0n;
    for (const x of r.rows) {
      if (x.kind === "anchor") { expect(acc).toBe(start - x.calculatedBefore); start = x.amount; acc = 0n; }
      else if (x.kind === "installment") acc += x.principal;
      else if (x.kind === "prepayment") acc += x.amount;
    }
    expect(acc).toBe(start);
  });
  it.each(scenarios)("%s: ningún saldo es negativo y el final es cero", (_l, t, ev) => {
    const r = buildSchedule(t, ev);
    expect(r.rows.every(x => !("balanceAfter" in x) || x.balanceAfter >= 0n)).toBe(true);
    expect(r.finalBalance).toBe(0n);
  });
  it("sin eventos, la cuota es fija salvo la última", () => {
    const r = buildSchedule(terms(), []);
    const all = installments(r);
    expect(new Set(all.slice(0, -1).map(x => x.payment)).size).toBe(1);
  });
  it("determinismo: las mismas entradas dan la misma tabla, con o sin reordenar eventos del mismo día (R4)", () => {
    const d = caseDueDate(30);
    const a = anchor(d, 85_000_000n, 150), i = installmentEvent(d, 1_050_000n), p = prepayment(d, 1_000_000n, "term");
    const r1 = buildSchedule(terms(), [a, i, p]);
    const r2 = buildSchedule(terms(), [p, i, a]);
    expect(r2).toEqual(r1);
    // R4: el ancla va antes que la cuota del banco, y el abono al final; todos después de la cuota 30.
    expect(r1.rows.filter(x => x.kind !== "installment").map(x => x.kind)).toEqual(["anchor", "installment_change", "prepayment"]);
    expect(row(r1, 30).payment).toBe(S1.installment);
    expect(row(r1, 31).payment + row(r1, 31).insurance).toBe(1_050_000n);
  });
});

describe("propiedad: un abono nunca alarga el crédito ni da interés ahorrado negativo (corrección de PR B)", () => {
  // Sobre tablas que ya cambiaron (un abono «plazo», un ancla, una cuota del banco o unos seguros nuevos), un abono más,
  // en «plazo» o en «cuota», no deja más cuotas ni más interés. «Cuota» reparte el saldo en las cuotas que le quedan a la
  // tabla VIGENTE, no en las del plazo original.
  const bases: Array<[string, CreditTerms, CreditEvent[]]> = [
    ["S1", terms(), []],
    ["S2 (plazo tras la 24)", terms(), [prepayment(caseDayAfterDue(24), 4_000_000n, "term")]],
    ["dos abonos «plazo»", terms(), [prepayment(caseDayAfterDue(12), 6_000_000n, "term"), prepayment(caseDayAfterDue(30), 9_000_000n, "term")]],
    ["S3 (cuota tras la 24)", terms(), [prepayment(caseDayAfterDue(24), 4_000_000n, "installment")]],
    ["S7 (ancla en la 60)", terms(), [anchor(caseDueDate(60), S7.anchorBalance, S7.anchorRemaining)]],
    ["plazo y después cuota del banco mayor", terms(), [prepayment(caseDayAfterDue(24), 4_000_000n, "term"), installmentEvent(caseDayAfterDue(30), 1_100_000n)]],
    ["plazo y después seguros", terms({ insurance: 50_000n, installment: S1.installment + 50_000n }),
      [prepayment(caseDayAfterDue(24), 4_000_000n, "term"), insurance(caseDayAfterDue(30), 80_000n)]],
  ];
  // Solo abonos después del último ancla: el ancla fija el saldo del extracto y lo anterior no la mueve.
  const lastAnchor = (ev: readonly CreditEvent[]) => ev.reduce((d, e) => (e.kind === "statement" && e.isAnchor && e.date > d ? e.date : d), "");
  const cases = bases.flatMap(([label, t, ev]) => [36, 48, 90].filter(after => caseDayAfterDue(after) > lastAnchor(ev)).flatMap(after => [1_000_000n, 3_000_000n, 10_000_000n].flatMap(amount =>
    (["term", "installment"] as const).map(mode => [`${label} + ${amount} «${mode}» tras la ${after}`, t, ev, after, amount, mode] as const))));
  it.each(cases)("%s", (_l, t, ev, after, amount, mode) => {
    const base = buildSchedule(t, ev);
    const more = buildSchedule(t, [...ev, prepayment(caseDayAfterDue(after), amount, mode)]);
    expect(more.violations).toEqual([]);
    expect(installments(more).length).toBeLessThanOrEqual(installments(base).length);
    expect(sum(more, "interest")).toBeLessThanOrEqual(sum(base, "interest"));
  });
  it("el caso de PR B: $150.000.000, «plazo» de $8.000.000 y luego «cuota» de $10.000.000 simulada", () => {
    const t: CreditTerms = { startKind: "disbursement", startDate: "2025-01-05", principal: 150_000_000n, rateEaMillionths: 108_000,
      installment: theoreticalInstallment(150_000_000n, 180, monthlyRateE18(108_000)), termMonths: 180, firstDueDate: "2025-02-05", payDay: 5 };
    const ev = [prepayment("2026-06-10", 8_000_000n, "term")];
    expect(installments(buildSchedule(t, ev))).toHaveLength(162);
    const sim = simulateCredit(t, ev, { kind: "single", date: "2026-07-10", amount: 10_000_000n }, "2026-07-10");
    expect(sim.installment.summary.installmentCount).toBe(162);
    expect(sim.installment.summary.interestSaved).toBeGreaterThan(0n);
    expect(sim.term.summary.interestSaved).toBeGreaterThan(sim.installment.summary.interestSaved);
  });
});

describe("tasa 0 y fin de la tabla (R2, R3)", () => {
  it("con «reducir plazo», la tabla termina en la primera cuota cuyo saldo más interés no pasa de la parte de capital e interés", () => {
    const r = buildSchedule(terms(), [prepayment(caseDayAfterDue(24), 4_000_000n, "term")]);
    const last = installments(r).at(-1)!;
    expect(last.n).toBe(167);
    expect(last.payment).toBe(last.interest + last.principal);
    expect(last.payment).toBeLessThanOrEqual(S1.installment);
  });
});

describe("validación sobre la tabla completa (FR-031, FR-034)", () => {
  const payoff = prepayment(caseDayAfterDue(FULL_TABLE.payoffAfterInstallment), FULL_TABLE.payoffAmount, "term");
  it("el abono por el saldo exacto salda el crédito", () => {
    const r = buildSchedule(terms(), [payoff]);
    expect(r.violations).toEqual([]);
    expect(r.finalBalance).toBe(0n);
    expect(r.paidByEvent).toBe(true);
    expect(installments(r)).toHaveLength(30);
  });
  it("uno mayor que el saldo se rechaza", () => {
    const r = buildSchedule(terms(), [prepayment(caseDayAfterDue(30), FULL_TABLE.payoffAmount + 1n, "term")]);
    expect(r.violations).toContainEqual(expect.objectContaining({ code: "prepayment_exceeds_balance" }));
  });
  it("un abono con fecha pasada que deja el posterior por encima del saldo se rechaza", () => {
    const backdated = prepayment(caseDayAfterDue(FULL_TABLE.backdated.afterInstallment), FULL_TABLE.backdated.amount, "term");
    const v = creditViolations(terms(), [payoff, backdated], { today: TODAY, newEventDate: backdated.date });
    expect(v).toContainEqual(expect.objectContaining({ code: "prepayment_exceeds_balance", eventId: payoff.id }));
  });
  it("una revisión que baja el capital también se rechaza", () => {
    const v = creditViolations(terms({ principal: S1.principal - 1_000_000n }), [payoff], { today: TODAY });
    expect(v).toContainEqual(expect.objectContaining({ code: "prepayment_exceeds_balance" }));
  });
  it("anular el abono que salda devuelve el crédito a activo", () => {
    const r = buildSchedule(terms(), [{ ...payoff, voided: true }]);
    expect(r.violations).toEqual([]);
    expect(r.paidByEvent).toBe(false);
    expect(installments(r)).toHaveLength(180);
  });
  it("rechaza un abono o un saldo del extracto con fecha futura y un evento anterior al último punto de partida", () => {
    const future = prepayment("2030-01-02", 1_000_000n, "term");
    expect(creditViolations(terms(), [future], { today: TODAY, newEventDate: future.date }))
      .toContainEqual(expect.objectContaining({ code: "future_event" }));
    const a = anchor(caseDueDate(60), S7.anchorBalance, S7.anchorRemaining);
    const before = prepayment(caseDueDate(59), 1_000_000n, "term");
    expect(creditViolations(terms(), [a, before], { today: TODAY, newEventDate: before.date }))
      .toContainEqual(expect.objectContaining({ code: "before_anchor" }));
    expect(creditViolations(terms(), [prepayment("2010-01-09", 1_000_000n, "term")], { today: TODAY }))
      .toContainEqual(expect.objectContaining({ code: "before_anchor" }));
  });
});

describe("seguro inicial en las condiciones (revisión del PR 180)", () => {
  it("rige desde la cuota 1 y sigue a las fechas: adelantar el inicio no deja la cuota 1 sin seguro", () => {
    const withEvent = buildSchedule(terms(), [insurance(CASE_START_DATE, 85_000n)]);
    const withTerm = buildSchedule(terms({ insurance: 85_000n }), []);
    expect(installments(withTerm)).toEqual(installments(withEvent));
    const earlier = buildSchedule(terms({ insurance: 85_000n, startDate: "2009-12-10", firstDueDate: "2010-01-10" }), []);
    expect(installments(earlier)[0]).toMatchObject({ n: 1, insurance: 85_000n });
  });
});

describe("F180-01 · FR-025 también en la última cuota", () => {
  it("$95.000.000 con 1 cuota restante y una cuota de $100.000 (interés de $815.386) se rechaza", () => {
    const t = terms({ startKind: "anchor", termMonths: 1, installment: 100_000n });
    expect(buildSchedule(t, []).violations).toEqual([{ code: "installment_below_interest", n: 1 }]);
    expect(creditViolations(t, [], { today: TODAY })).toContainEqual({ code: "installment_below_interest", n: 1 });
  });
  it("lo mismo tras un ancla con 1 cuota restante y una cuota del banco menor que el interés", () => {
    const r = buildSchedule(terms(), [anchor(caseDueDate(60), S7.anchorBalance, 1), installmentEvent(caseDueDate(60), 600_000n)]);
    expect(r.violations).toEqual([{ code: "installment_below_interest", n: 61 }]);
  });
  it("la última cuota sigue absorbiendo el residuo si la cuota cubre el interés", () => {
    const r = buildSchedule(terms({ startKind: "anchor", termMonths: 1 }), []);
    expect(r.violations).toEqual([]);
    expect(installments(r)).toEqual([expect.objectContaining({ n: 1, principal: S1.principal, payment: S1.principal + 815_386n, balanceAfter: 0n })]);
  });
});

describe("F180-02 · el tramo de un ancla empieza en el primer vencimiento posterior", () => {
  it("tabla saldada tras la cuota 30 y un ancla en la 60 con $80.000.000 y 120 cuotas: sigue como S7, sin cuotas antes del extracto", () => {
    const payoff = prepayment(caseDayAfterDue(FULL_TABLE.payoffAfterInstallment), FULL_TABLE.payoffAmount, "term");
    const r = buildSchedule(terms(), [payoff, anchor(caseDueDate(S7.anchorAfterInstallment), S7.anchorBalance, S7.anchorRemaining)]);
    expect(r.violations).toEqual([]);
    expect(r.rows.find(x => x.kind === "anchor")).toMatchObject({ calculatedBefore: 0n, balanceAfter: S7.anchorBalance });
    const after = installments(r).filter(x => x.n > FULL_TABLE.payoffAfterInstallment);
    expect(after[0]).toMatchObject({ n: 61, dueDate: caseDueDate(61) });
    expect(after.every(x => x.dueDate > caseDueDate(S7.anchorAfterInstallment))).toBe(true);
    expect(installments(r)).toHaveLength(FULL_TABLE.payoffAfterInstallment + S7.anchorRemaining);
    expectRows(r, S7.rows.filter(x => x.n > 60));
    const dates = installments(r).map(x => x.dueDate);
    expect(dates).toEqual([...dates].sort());
    expect(r.finalBalance).toBe(0n);
  });
});

describe("FR-025 · cuota que no amortiza", () => {
  it("seguros mayores que la cuota", () => {
    const r = buildSchedule(terms(), [insurance(CASE_START_DATE, S1.installment + 100n)]);
    expect(r.violations).toContainEqual(expect.objectContaining({ code: "insurance_exceeds_installment" }));
  });
  it("cuota_ci por debajo del interés del periodo en que empieza a regir (al crear y en un evento de cuota o de seguros)", () => {
    expect(buildSchedule(terms({ installment: 815_386n }), []).violations)
      .toContainEqual(expect.objectContaining({ code: "installment_below_interest", n: 1 }));
    expect(buildSchedule(terms(), [installmentEvent(caseDayAfterDue(10), 700_000n)]).violations)
      .toContainEqual(expect.objectContaining({ code: "installment_below_interest", n: 11 }));
    expect(buildSchedule(terms(), [insurance(caseDayAfterDue(10), 300_000n)]).violations)
      .toContainEqual(expect.objectContaining({ code: "installment_below_interest", n: 11 }));
  });
  it("el plazo derivado de la cuota sale de iterar la tabla, con tope de 480", () => {
    const i = monthlyRateE18(CASE_RATE_EA_MILLIONTHS);
    expect(deriveTermMonths(S1.principal, i, S1.installment, 0n)).toEqual({ ok: true, termMonths: 180 });
    expect(deriveTermMonths(S1.principal, i, 820_000n, 0n)).toEqual({ ok: false, code: "term_exceeds_max" });
    expect(deriveTermMonths(S1.principal, i, 815_386n, 0n)).toEqual({ ok: false, code: "installment_below_interest" });
    expect(deriveTermMonths(S1.principal, i, 1_000n, 2_000n)).toEqual({ ok: false, code: "insurance_exceeds_installment" });
  });
});

describe("fechas de cuota con pay_day 30 y 31 (ADR-022 §2)", () => {
  it("un 30 cae el 28 de febrero y vuelve al 30 en marzo", () => {
    expect(dueDate("2027-01-30", 30, 1)).toBe("2027-01-30");
    expect(dueDate("2027-01-30", 30, 2)).toBe("2027-02-28");
    expect(dueDate("2027-01-30", 30, 3)).toBe("2027-03-30");
  });
  it("un 31 cae el 29 de febrero en año bisiesto, el 31 de marzo y el 30 de abril", () => {
    expect(dueDate("2028-01-31", 31, 2)).toBe("2028-02-29");
    expect(dueDate("2028-01-31", 31, 3)).toBe("2028-03-31");
    expect(dueDate("2028-01-31", 31, 4)).toBe("2028-04-30");
    expect(dueDate("2028-01-31", 31, 13)).toBe("2029-01-31");
  });
  it("la primera cuota debe caer en el día de pago así calculado y después del inicio", () => {
    expect(creditViolations(terms({ firstDueDate: "2010-02-11" }), [], { today: TODAY }))
      .toContainEqual(expect.objectContaining({ code: "first_due_mismatch" }));
    expect(creditViolations(terms({ firstDueDate: "2027-02-28", payDay: 30, startDate: "2027-01-15" }), [], { today: TODAY })
      .filter(v => v.code === "first_due_mismatch")).toEqual([]);
    expect(creditViolations(terms({ startDate: "2010-02-10" }), [], { today: TODAY }))
      .toContainEqual(expect.objectContaining({ code: "first_due_mismatch" }));
  });
});

describe("aviso de cuota (C-5; ADR-022 §3.7)", () => {
  it("tolerancia de S1: $519; $1.038.800 no avisa y $1.039.000 sí", () => {
    const quiet = installmentWarning(buildSchedule(terms({ installment: WARNING.noWarnBankInstallment }), []));
    const loud = installmentWarning(buildSchedule(terms({ installment: WARNING.warnBankInstallment }), []));
    expect(installmentWarning(buildSchedule(terms(), [])).tolerance).toBe(WARNING.s1Tolerance);
    expect(quiet.warns).toBe(false);
    expect(loud.warns).toBe(true);
  });
  it("el mínimo es $100", () => {
    const w = installmentWarning(buildSchedule(terms({ rateEaMillionths: 0, principal: 1_000_000n, termMonths: 10, installment: 100_150n }), []));
    expect(w.tolerance).toBe(100n);
    expect(w.warns).toBe(true);
  });
});
