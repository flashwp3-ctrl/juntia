// Verificación por agentes (15 dic 2026, M4): la causa de que la última cuota difiera. Solo describe; las cifras son del
// motor. Créditos ficticios.
import { lastInstallmentCause } from "./last-installment";
import { buildSchedule, installmentWarning, theoreticalInstallment, type CreditEvent, type CreditTerms, type InstallmentRow } from "./schedule";
import { monthlyRateE18 } from "./rate";

const RATE = 108_000; // 10,8 % E.A.
const i = monthlyRateE18(RATE);
const terms = (over: Partial<CreditTerms> = {}): CreditTerms => ({
  startKind: "disbursement", startDate: "2024-12-05", principal: 95_000_000n, rateEaMillionths: RATE,
  installment: theoreticalInstallment(95_000_000n, 180, i), termMonths: 180, firstDueDate: "2025-01-05", payDay: 5, insurance: 0n, ...over,
});
const prepayment = (date: string, amount: bigint, mode: "term" | "installment"): CreditEvent => ({ id: `p-${date}-${mode}`, createdAt: `${date}T15:00:00Z`, kind: "prepayment", date, amount, mode });
const lastTwo = (t: CreditTerms, events: CreditEvent[] = []) => {
  const rows = buildSchedule(t, events).rows.filter((r): r is InstallmentRow => r.kind === "installment");
  return { last: rows.at(-1)!, prev: rows.at(-2)! };
};

describe("lastInstallmentCause", () => {
  it("con la cuota teórica y sin abonos, la diferencia de la última es redondeo", () => {
    const { last, prev } = lastTwo(terms());
    expect(last.payment).not.toBe(prev.payment);
    expect(lastInstallmentCause(buildSchedule(terms(), []))).toBe("rounding");
  });

  it("tras un abono «plazo», la última es menor por el abono, no por el redondeo", () => {
    const events = [prepayment("2026-12-10", 4_000_000n, "term")];
    const { last, prev } = lastTwo(terms(), events);
    expect(prev.payment - last.payment).toBeGreaterThan(100_000n);
    expect(lastInstallmentCause(buildSchedule(terms(), events))).toBe("prepayment_term");
  });

  it("tras un abono «cuota», el tramo nuevo vuelve a ser teórico: redondeo", () => {
    const r = buildSchedule(terms(), [prepayment("2026-12-10", 4_000_000n, "installment")]);
    expect(["rounding", "same"]).toContain(lastInstallmentCause(r));
  });

  it("si el plazo salió de una cuota que no es la teórica, la última paga lo que queda, sin ser redondeo", () => {
    const t = terms({ installment: 1_500_000n, termMonths: 109 });
    const { last, prev } = lastTwo(t);
    expect(last.payment).not.toBe(prev.payment);
    expect(lastInstallmentCause(buildSchedule(t, []))).toBe("remaining_balance");
  });

  // F200-01 (GPT sobre 8f0970fd): que no haya aviso de C-5 no prueba el redondeo. Una cuota $100 menor que la teórica
  // queda dentro de la tolerancia del aviso, pero la última cuota carga 180 meses de esos $100 y su interés.
  it("F200-01 · sin aviso pero con una cuota que no es la teórica, la causa es neutral: paga lo que queda", () => {
    const t = terms({ installment: theoreticalInstallment(95_000_000n, 180, i) - 100n });
    const r = buildSchedule(t, []);
    expect(installmentWarning(r).warns).toBe(false);
    const { last, prev } = lastTwo(t);
    expect(last.payment - prev.payment).toBeGreaterThan(1_000n);
    expect(lastInstallmentCause(r)).toBe("remaining_balance");
  });

  it("con una sola cuota o la última igual a la anterior, no hay causa que decir", () => {
    expect(lastInstallmentCause(buildSchedule(terms({ termMonths: 1, installment: 96_000_000n }), []))).toBe("same");
  });
});
