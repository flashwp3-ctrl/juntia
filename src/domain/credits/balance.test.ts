// 009 · T002 · Contrato de salida (ADR-022 §10): saldo a una fecha, cuotas de un rango, lo pagado según la tabla,
// desactualización (FR-044) y parte acordada (FR-075).
import { CASE_FIRST_DUE_DATE, CASE_PAY_DAY, CASE_RATE_EA_MILLIONTHS, CASE_START_DATE, S1, S7, caseDueDate } from "../golden/credits";
import { creditBalanceAt, creditSchedule, paidToDate } from "./balance";
import { CREDIT_ALGORITHM_VERSION, type CreditEvent, type CreditTerms } from "./schedule";
import { creditShares } from "./shares";
import { STATEMENT_STALE_AFTER_DAYS, isStatementStale } from "./staleness";

const s1: CreditTerms = {
  startKind: "disbursement", startDate: CASE_START_DATE, principal: S1.principal, rateEaMillionths: CASE_RATE_EA_MILLIONTHS,
  installment: S1.installment, termMonths: S1.termMonths, firstDueDate: CASE_FIRST_DUE_DATE, payDay: CASE_PAY_DAY,
};
const anchorS7: CreditEvent = { id: "a", createdAt: "x", kind: "statement", date: caseDueDate(60), amount: S7.anchorBalance, isAnchor: true, remainingMonths: 120 };
const plain: CreditEvent = { id: "b", createdAt: "x", kind: "statement", date: caseDueDate(2), amount: 94_000_000n, isAnchor: false };

describe("creditBalanceAt", () => {
  it("antes de la primera cuota es el capital; tras la cuota 24, el saldo de S1; calculado, con la versión", () => {
    expect(creditBalanceAt(s1, [], "2010-01-31")).toMatchObject({ balance: S1.principal, origin: "calculated", algorithmVersion: CREDIT_ALGORITHM_VERSION });
    expect(creditBalanceAt(s1, [], caseDueDate(24)).balance).toBe(89_085_668n);
  });
  it("con un ancla, el saldo sale anclado y lleva la fecha del último extracto", () => {
    const b = creditBalanceAt(s1, [anchorS7], caseDueDate(60));
    expect(b).toMatchObject({ balance: S7.anchorBalance, origin: "anchored", lastStatementDate: caseDueDate(60) });
    expect(creditBalanceAt(s1, [anchorS7], caseDueDate(61)).balance).toBe(79_648_283n);
  });
  it("un extracto sin partida solo muestra la diferencia y no cambia el saldo", () => {
    const b = creditBalanceAt(s1, [plain], caseDueDate(3));
    expect(b.balance).toBe(creditBalanceAt(s1, [], caseDueDate(3)).balance);
    expect(b.origin).toBe("calculated");
    expect(b.lastStatement).toEqual({ date: caseDueDate(2), amount: 94_000_000n, difference: 94_000_000n - 94_552_142n });
  });
});

describe("creditSchedule", () => {
  it("devuelve las cuotas del rango, cada una con basis 'assumed_on_time'", () => {
    const rows = creditSchedule(s1, [], caseDueDate(24), caseDueDate(25));
    expect(rows.map(r => r.n)).toEqual([24, 25]);
    expect(rows.every(r => r.basis === "assumed_on_time")).toBe(true);
  });
});

describe("paidToDate", () => {
  it("suma capital, interés y seguros desde el último punto de partida; lo anterior es «sin desglosar»", () => {
    const p = paidToDate(s1, [anchorS7], caseDueDate(62));
    expect(p).toEqual({ since: caseDueDate(60), principal: 351_717n + 354_736n, interest: 686_641n + 683_622n, insurance: 0n, basis: "assumed_on_time" });
    expect(paidToDate(s1, [], caseDueDate(2))).toMatchObject({ since: CASE_START_DATE, principal: 222_972n + 224_886n, interest: 815_386n + 813_472n });
  });
});

describe("isStatementStale (FR-044)", () => {
  it("se desactualiza pasados 90 días", () => {
    expect(STATEMENT_STALE_AFTER_DAYS).toBe(90);
    expect(isStatementStale("2026-01-01", "2026-04-01")).toBe(false); // 90 días
    expect(isStatementStale("2026-01-01", "2026-04-02")).toBe(true);
  });
});

describe("creditShares (FR-075; ADR-002)", () => {
  const members = [{ userId: "u1", joinOrder: 1, percent: 50 }, { userId: "u2", joinOrder: 2, percent: 50 }];
  it("mayor residuo en pesos y desempate por orden de ingreso", () => {
    expect(creditShares(1_038_359n, members)).toEqual([{ userId: "u1", amount: 519_180n }, { userId: "u2", amount: 519_179n }]);
    expect(creditShares(100n, [{ userId: "u1", joinOrder: 1, percent: 33 }, { userId: "u2", joinOrder: 2, percent: 67 }]))
      .toEqual([{ userId: "u1", amount: 33n }, { userId: "u2", amount: 67n }]);
  });
  it("un saldo cero da partes cero, y los porcentajes deben sumar 100", () => {
    expect(creditShares(0n, members)).toEqual([{ userId: "u1", amount: 0n }, { userId: "u2", amount: 0n }]);
    expect(() => creditShares(10n, [{ userId: "u1", joinOrder: 1, percent: 60 }, { userId: "u2", joinOrder: 2, percent: 50 }])).toThrow(RangeError);
  });
});
