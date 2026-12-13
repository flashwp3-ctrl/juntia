// 011 · T002 · Lo real de un mes al peso: F1, F1b, F1c, F2 y F5 (FR-010, FR-011, FR-016, FR-021 a FR-024, FR-032), los
// límites de mes en America/Bogota y el horizonte de 12 meses (C-7).
import {
  ANA, BETO, CF_TODAY, F1, F1B, F1C, F2, F4, F5, anaWorld, betoWorld, contribution, goal, mv, usWorld, usage, voidOf, withdrawal,
} from "../golden/cash-flow";
import { cashFlowMonth } from "./index";
import { addMonths, inHorizon, monthBounds, monthKind, realFlow } from "./month";
import type { FlowCreditEvent } from "./types";

describe("límites y horizonte", () => {
  it("los límites de un mes, también febrero bisiesto y diciembre", () => {
    expect(monthBounds("2026-12")).toEqual({ first: "2026-12-01", last: "2026-12-31" });
    expect(monthBounds("2028-02")).toEqual({ first: "2028-02-01", last: "2028-02-29" });
    expect(monthBounds("2027-02")).toEqual({ first: "2027-02-01", last: "2027-02-28" });
    expect(addMonths("2026-12", 1)).toBe("2027-01");
  });
  it("C-7 · el mes en curso + 12 se abre; el + 13, no; los pasados, sí", () => {
    expect(inHorizon(F4.lastOpenable, CF_TODAY)).toBe(true);
    expect(inHorizon(F4.firstClosed, CF_TODAY)).toBe(false);
    expect(inHorizon("2020-01", CF_TODAY)).toBe(true);
    expect(() => cashFlowMonth(anaWorld(F4.firstClosed))).toThrow("outOfHorizon");
    expect(monthKind("2026-11", CF_TODAY)).toBe("past");
    expect(monthKind("2026-12", CF_TODAY)).toBe("current");
    expect(monthKind("2027-01", CF_TODAY)).toBe("future");
  });
});

describe("F1 · Yo de Ana, diciembre: lo real", () => {
  const m = cashFlowMonth(anaWorld("2026-12"));
  it("entró $6.550.000 · salió $1.084.477 · diferencia de $5.465.523 a favor de lo que entró", () => {
    expect(m.real).toMatchObject({ income: F1.real.income, expenses: F1.real.expenses, noSharedIncome: false });
    expect(m.real!.difference).toEqual({ direction: "incomeOver", amount: F1.real.difference });
  });
  it("lo apartado para metas ($500.000) va en su fila, sin entrar ni salir (FR-016)", () => {
    expect(m.real!.contributions.total).toBe(F1.real.contributions);
    expect(m.real!.withdrawals.total).toBeNull();
  });
  it("la cuota 10 de S6 anotada a mano es real; los movimientos vinculados llevan su posición", () => {
    expect(m.real!.movements.find(x => x.id === "d-cuota10")?.amount).toBe(277_777n);
    expect(m.real!.movements.find(x => x.id === "d-gym")?.installment).toEqual({ position: 12, count: null });
  });
  it("sin abonos en F1: la fila de abonos dice «ninguno», no $0", () => {
    expect(m.real!.prepayments).toEqual({ total: null, items: [] });
  });
});

describe("F1b · un abono en Yo", () => {
  const ev: FlowCreditEvent = { id: "ev-f1b", kind: "prepayment", date: F1B.prepaymentDate, createdAt: "2026-12-15T10:00:00.000000Z", amount: F1B.prepayment, mode: "term", author: ANA };
  const m = cashFlowMonth(anaWorld("2026-12", { freeEvents: [ev] }));
  it("el abono va en su fila, con su autora; «salió» y la diferencia no cambian", () => {
    expect(m.real!.prepayments.total).toBe(F1B.prepayment);
    expect(m.real!.prepayments.items[0]).toMatchObject({ creditId: "cr-libre", author: ANA, date: F1B.prepaymentDate });
    expect(m.real!.expenses).toBe(F1.real.expenses);
    expect(m.real!.difference!.amount).toBe(F1.real.difference);
    expect(JSON.stringify(m, (_k, v) => (typeof v === "bigint" ? v.toString() : v))).not.toContain(F1B.forbiddenDifference.toString());
  });
});

describe("F1c · registrado con fecha futura", () => {
  const extra = F1C.rows.map(r => mv(r.id, "expense", "me", r.date, r.amount));
  it("diciembre: hoy cuenta; el 24 se lista aparte, sin sumar", () => {
    const m = cashFlowMonth(anaWorld("2026-12", { extraMovements: extra }));
    expect(m.real!.expenses).toBe(F1C.expenses);
    expect(m.real!.contributions.total).toBe(F1C.contributions);
    expect(m.real!.difference!.amount).toBe(F1C.difference);
    expect(m.futureDated.map(x => x.id)).toEqual(["f1c-regalo"]);
  });
  it("el 24 de diciembre, cuando ya es «hoy», el regalo pasa a «salió»", () => {
    const m = cashFlowMonth(anaWorld("2026-12", { extraMovements: extra, today: "2026-12-24" }));
    expect(m.real!.expenses).toBe(F1C.expenses + 95_000n);
    expect(m.futureDated).toEqual([]);
  });
  it("enero: la matrícula se lista aparte de lo previsto y no suma; no hay «lo real» en un mes futuro", () => {
    const m = cashFlowMonth(anaWorld("2027-01", { extraMovements: extra }));
    expect(m.real).toBeNull();
    expect(m.futureDated.map(x => [x.id, x.amount])).toEqual([["f1c-matricula", 60_000n]]);
  });
});

describe("F2 · Nosotros en diciembre: lo real", () => {
  it("salió $3.968.359 en gastos compartidos; los abonos ($4.000.000), aparte; sin ingresos compartidos, nunca $0", () => {
    for (const viewer of [ANA, BETO]) {
      const m = cashFlowMonth(usWorld("2026-12", viewer));
      expect(m.real).toMatchObject({ income: null, noSharedIncome: true, expenses: F2.real.expenses, difference: null });
      expect(m.real!.prepayments.total).toBe(F2.real.prepayments);
      expect(m.real!.prepayments.items[0]!.author).toBe(ANA);
      expect(m.yourShare).toBeNull();
    }
  });
  it("«tu parte» real en el Yo de cada uno: Ana $1.999.180 y Beto $1.969.179; suman lo de Nosotros", () => {
    const ana = cashFlowMonth(anaWorld("2026-12")).yourShare!.real!.expenses!;
    const beto = cashFlowMonth(betoWorld("2026-12")).yourShare!.real!.expenses!;
    expect(ana).toBe(F2.share.ana.real);
    expect(beto).toBe(F2.share.beto.real);
    expect(ana + beto).toBe(F2.real.expenses);
  });
  it("los abonos de Nosotros no entran en «tu parte» (FR-072)", () => {
    const share = cashFlowMonth(anaWorld("2026-12")).yourShare!;
    expect(Object.keys(share.real!)).toEqual(["expenses", "contributions"]);
  });
});

describe("F5 · un mes pasado: noviembre", () => {
  const m = cashFlowMonth(anaWorld("2026-11"));
  it("solo lo real: entró $6.200.000, salió $2.421.677, diferencia $3.778.323; apartado $500.000", () => {
    expect(m.kind).toBe("past");
    expect(m.real).toMatchObject({ income: F5.income, expenses: F5.expenses });
    expect(m.real!.difference).toEqual({ direction: "incomeOver", amount: F5.difference });
    expect(m.real!.contributions.total).toBe(F5.contributions);
  });
  it("sin lo previsto; una nota de «1 por confirmar», sin importe", () => {
    expect(m.forecast).toBeNull();
    expect(m.pastUnresolvedCount).toBe(F5.unresolved);
  });
});

describe("apartado y retirado de metas: sin anulados ni usos (FR-016)", () => {
  it("un aporte anulado y un uso no cuentan; un retiro va en su fila", () => {
    const anulado = contribution(ANA, 200_000n, "2026-12-05");
    const g = goal("g-x", "me", "travel", [contribution(ANA, 100_000n, "2026-12-03"), anulado, voidOf(anulado), usage(50_000n), withdrawal(ANA, 30_000n, "2026-12-04")]);
    const r = realFlow({ context: "me", month: "2026-12", today: CF_TODAY, movements: [], goals: [g] });
    expect(r.contributions.total).toBe(100_000n);
    expect(r.withdrawals.total).toBe(30_000n);
    expect(r.income).toBeNull();
    expect(r.expenses).toBeNull();
    expect(r.difference).toBeNull();
  });
  it("la diferencia solo existe si los dos lados tienen algo; «salió más» se describe con su dirección", () => {
    const r = realFlow({ context: "me", month: "2026-12", today: CF_TODAY, goals: [], movements: [
      mv("a", "income", "me", "2026-12-02", 100_000n), mv("b", "expense", "me", "2026-12-03", 150_000n),
    ] });
    expect(r.difference).toEqual({ direction: "expensesOver", amount: 50_000n });
    expect(realFlow({ context: "me", month: "2026-12", today: CF_TODAY, goals: [], movements: [mv("a", "income", "me", "2026-12-02", 100_000n)] }).difference).toBeNull();
  });
  it("los límites del mes son por la fecha civil: el 30 de noviembre no es de diciembre y el 31 de diciembre sí", () => {
    const r = realFlow({ context: "me", month: "2026-12", today: "2026-12-31", goals: [], movements: [
      mv("a", "expense", "me", "2026-11-30", 1_000n), mv("b", "expense", "me", "2026-12-31", 2_000n), mv("c", "expense", "me", "2027-01-01", 4_000n),
    ] });
    expect(r.expenses).toBe(2_000n);
  });
});
