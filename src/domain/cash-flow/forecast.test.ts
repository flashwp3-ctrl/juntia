// 011 · T002 · Lo previsto al peso: F1, F2, F2b, F4 y F11 (FR-013 a FR-018, FR-072, FR-073; C-3, C-15), con el reparto de
// la versión EXACTA de cada instancia y lo que falta de un compromiso con fin, sin total entre compromisos.
import {
  ANA, BETO, BONUS_CONDITION, F1, F11, F2, F2B, F4, anaWorld, betoWorld, f11World, f2bWorld, oc, usWorld, ver,
} from "../golden/cash-flow";
import { cashFlow, cashFlowMonth } from "./index";
import { CoherenceError, b2, commitments, forecast, isCommitmentRule } from "./forecast";

describe("F1 · Yo de Ana, diciembre: por confirmar", () => {
  const f = cashFlowMonth(anaWorld("2026-12")).forecast!;
  it("entra: fijo $3.100.000, estimado de $800.000 a $1.200.000 y 1 condicional sin sumar, con su condición", () => {
    expect(f.income).toMatchObject({ fixed: F1.forecast.incomeFixed, range: F1.forecast.incomeRange });
    expect(f.income!.conditional.map(c => [c.amount, c.conditionText])).toEqual([[{ kind: "fixed", amount: F1.forecast.conditional[0]!.amount }, BONUS_CONDITION]]);
  });
  it("sale: fijo $1.570.000 y estimado de $180.000 a $240.000; la clase de inglés omitida no cuenta", () => {
    expect(f.expenses).toMatchObject({ fixed: F1.forecast.expensesFixed, range: F1.forecast.expensesRange, unknown: [] });
    expect(f.items.some(i => i.ruleId === "r-ingles")).toBe(false);
  });
  it("aportes programados: $300.000, aparte de las salidas; sin cuotas de la tabla (la 10 de S6 venció el 10)", () => {
    expect(f.scheduledContributions!.total).toBe(F1.forecast.scheduledContributions);
    expect(f.tableInstallments).toEqual({ total: null, items: [] });
  });
  it("la condición de una instancia que no es condicional no se expone", () => {
    expect(f.items.filter(i => i.conditionText !== null).map(i => i.ruleId)).toEqual(["r-bono"]);
  });
});

describe("F2 · Nosotros, diciembre: por confirmar y «tu parte»", () => {
  it("sale: fijo $350.000; estimado de $140.000 a $190.001; sin entradas ni aportes programados", () => {
    const f = cashFlowMonth(usWorld("2026-12")).forecast!;
    expect(f.expenses).toMatchObject({ fixed: F2.forecast.fixed, range: F2.forecast.range });
    expect(f.income).toBeNull();
    expect(f.scheduledContributions).toBeNull();
  });
  it("«tu parte»: Ana 175.000 y de 70.000 a 95.001 (el empate al peso va a Ana); Beto 175.000 y de 70.000 a 95.000", () => {
    const ana = cashFlowMonth(anaWorld("2026-12")).yourShare!.forecast!;
    const beto = cashFlowMonth(betoWorld("2026-12")).yourShare!.forecast!;
    expect(ana.expenses).toEqual({ fixed: F2.share.ana.fixed, range: F2.share.ana.range });
    expect(beto.expenses).toEqual({ fixed: F2.share.beto.fixed, range: F2.share.beto.range });
  });
});

describe("F2b · la instancia conserva su versión fijada (F188-03)", () => {
  it("diciembre: versión 1, $350.000 y 175.000 / 175.000; enero: versión 2, $400.000 y 240.000 / 160.000", () => {
    const dec = cashFlowMonth(f2bWorld("2026-12", ANA)).forecast!.items.find(i => i.ruleId === "r-admin")!;
    expect([dec.versionNo, dec.amount]).toEqual([F2B.december.versionNo, { kind: "fixed", amount: F2B.december.amount }]);
    const jan = cashFlowMonth(f2bWorld("2027-01", ANA)).forecast!.items.find(i => i.ruleId === "r-admin")!;
    expect([jan.versionNo, jan.amount]).toEqual([F2B.january.versionNo, { kind: "fixed", amount: F2B.january.amount }]);
    for (const [viewer, decPart, janPart] of [[ANA, F2B.december.ana, F2B.january.ana], [BETO, F2B.december.beto, F2B.january.beto]] as const) {
      const d = cashFlowMonth(f2bWorld("2026-12", viewer, "me")).yourShare!.forecast!.expenses;
      const j = cashFlowMonth(f2bWorld("2027-01", viewer, "me")).yourShare!.forecast!.expenses;
      // Diciembre: solo Administración (v1) es fija. Enero: Arriendo (1.200.000 cada uno) + Administración (v2) + cuota
      // de la vivienda (519.179 cada uno), todas a partes iguales salvo Administración.
      expect(d.fixed).toBe(decPart);
      expect(j.fixed! - (1_200_000n + 519_179n)).toBe(janPart);
    }
  });
  it("sin la versión exacta de una instancia, el cálculo falla: nunca toma otra versión", () => {
    const w = f2bWorld("2026-12", ANA, "me");
    const broken = { ...w, versions: w.versions.filter(v => !(v.ruleId === "r-admin" && v.versionNo === 1)) };
    expect(() => cashFlowMonth(broken)).toThrow(CoherenceError);
    expect(() => cashFlow(broken)).toThrow(/version r-admin#1/);
  });
});

describe("F4 · enero de 2027, solo lo previsto", () => {
  const me = cashFlowMonth(anaWorld("2027-01"));
  it("Yo de Ana: entra fijo $6.200.000; sale fijo $270.000 y de $180.000 a $240.000; aportes $300.000 aparte", () => {
    expect(me.kind).toBe("future");
    expect(me.real).toBeNull();
    expect(me.forecast!.income).toMatchObject({ fixed: F4.me.incomeFixed, range: null, conditional: [] });
    expect(me.forecast!.expenses).toMatchObject({ fixed: F4.me.expensesFixed, range: F4.me.expensesRange });
    expect(me.forecast!.scheduledContributions!.total).toBe(F4.me.scheduledContributions);
  });
  it("la cuota 11 de S6, $277.777, en su línea, sin sumarse al fijo", () => {
    expect(me.forecast!.tableInstallments.total).toBe(F4.me.table);
    expect(me.forecast!.tableInstallments.items.map(t => [t.creditId, t.n])).toEqual([["cr-libre", 11]]);
    expect(me.forecast!.expenses.fixed).toBe(F4.me.expensesFixed);
  });
  it("aviso sin importe: vence el CDT a 180 días el 15 de enero", () => {
    expect(me.maturities).toEqual([{ itemId: "a-cdt", name: "CDT a 180 días", date: F4.me.maturity }]);
  });
  it("Nosotros: fijo $3.788.358 y de $140.000 a $190.001; «tu parte» de cada uno suma lo de Nosotros", () => {
    const us = cashFlowMonth(usWorld("2027-01")).forecast!;
    expect(us.expenses).toMatchObject({ fixed: F4.us.fixed, range: F4.us.range });
    const ana = cashFlowMonth(anaWorld("2027-01")).yourShare!.forecast!.expenses;
    const beto = cashFlowMonth(betoWorld("2027-01")).yourShare!.forecast!.expenses;
    expect(ana).toEqual({ fixed: F4.share.ana.fixed, range: F4.share.ana.range });
    expect(beto).toEqual({ fixed: F4.share.beto.fixed, range: F4.share.beto.range });
    expect(ana.fixed! + beto.fixed!).toBe(F4.us.fixed);
    expect([ana.range!.min + beto.range!.min, ana.range!.max + beto.range!.max]).toEqual([F4.us.range.min, F4.us.range.max]);
  });
});

describe("b2 · los rangos se suman extremo por extremo, nunca por su punto medio", () => {
  it("fijos aparte, rangos aparte; vacío es «ninguno»", () => {
    expect(b2([{ kind: "range", min: 1n, max: 3n }, { kind: "range", min: 10n, max: 30n }, { kind: "fixed", amount: 5n }]))
      .toEqual({ fixed: 5n, range: { min: 11n, max: 33n } });
    expect(b2([])).toEqual({ fixed: null, range: null });
  });
});

describe("F11 · compromisos con fin (C-15)", () => {
  const usLine = (v: Parameters<typeof f11World>[3]) => cashFlow(f11World("2026-12", ANA, "us", v)).commitments;
  it("F11a: diciembre real $1.500.000, «cuota 12 de 24»; nada por confirmar; faltan 12 cuotas, $18.000.000, la última el 2027-12-10", () => {
    const r = cashFlow(f11World("2026-12", ANA, "us", "a"));
    expect(r.month.real!.expenses).toBe(F11.a.decemberReal);
    expect(r.month.real!.movements[0]!.installment).toEqual({ position: 12, count: 24 });
    expect(r.month.forecast!.expenses.fixed).toBeNull();
    expect(r.commitments).toEqual([{
      ruleId: "r-cuota-inicial", name: "Cuota inicial · Apartamento", context: "us", remainingCount: F11.a.remainingCount,
      remaining: { fixed: F11.a.total, range: null }, last: { position: F11.a.lastPosition, plannedDate: F11.a.last }, occurrenceCount: F11.a.count, pastUnresolved: [],
    }]);
  });
  it("F11a, enero: fijo $1.500.000 («cuota 13 de 24») y «tu parte» de $750.000 para cada uno", () => {
    const jan = cashFlowMonth(f11World("2027-01", ANA, "us", "a")).forecast!;
    expect(jan.expenses.fixed).toBe(F11.a.januaryFixed);
    expect(jan.items[0]).toMatchObject({ position: 13, occurrenceCount: 24 });
    expect(cashFlowMonth(f11World("2027-01", ANA, "me", "a")).yourShare!.forecast!.expenses.fixed).toBe(F11.a.januaryShare);
    expect(cashFlowMonth(f11World("2027-01", BETO, "me", "a")).yourShare!.forecast!.expenses.fixed).toBe(F11.a.januaryShare);
  });
  it("F11b: versión nueva desde la 13: faltan $19.200.000; enero $1.600.000 con 960.000 / 640.000; diciembre real sigue en 750.000", () => {
    expect(usLine("b")[0]!.remaining).toEqual({ fixed: F11.b.total, range: null });
    expect(cashFlowMonth(f11World("2027-01", ANA, "us", "b")).forecast!.expenses.fixed).toBe(F11.b.januaryFixed);
    expect(cashFlowMonth(f11World("2027-01", ANA, "me", "b")).yourShare!.forecast!.expenses.fixed).toBe(F11.b.januaryAna);
    expect(cashFlowMonth(f11World("2027-01", BETO, "me", "b")).yourShare!.forecast!.expenses.fixed).toBe(F11.b.januaryBeto);
    expect(cashFlowMonth(f11World("2026-12", ANA, "me", "b")).yourShare!.real!.expenses).toBe(F11.b.decemberRealShare);
  });
  it("F11c: la cuota 12 sin confirmar: por confirmar $1.500.000 («cuota 12 de 24»); faltan 13 cuotas, $19.500.000", () => {
    const r = cashFlow(f11World("2026-12", ANA, "us", "c"));
    expect(r.month.real!.expenses).toBeNull();
    expect(r.month.forecast!.expenses.fixed).toBe(F11.c.decemberFixed);
    expect(r.month.forecast!.items[0]).toMatchObject({ position: 12, occurrenceCount: 24 });
    expect(r.commitments[0]).toMatchObject({ remainingCount: F11.c.remainingCount, remaining: { fixed: F11.c.total, range: null } });
  });
  it("F11d: sin la recurrencia, ninguna línea; F11f: terminada a mano, ninguna línea ni cuota prevista", () => {
    expect(usLine("d")).toEqual([]);
    expect(usLine("f")).toEqual([]);
    expect(cashFlowMonth(f11World("2027-01", ANA, "us", "f")).forecast!.expenses.fixed).toBeNull();
  });
  it("F11g: la cuota 11 de noviembre sin resolver va aparte, sin sumarse a la línea", () => {
    expect(usLine("g")[0]).toMatchObject({ remainingCount: F11.g.remainingCount, remaining: { fixed: F11.g.total, range: null }, pastUnresolved: F11.g.past });
  });
  it("F11e: en el Yo de Ana, «Matrícula»: faltan 2, entre $1.800.000 y $2.200.000, la última el 2027-02-05; nada en el Yo de Beto", () => {
    const ana = cashFlow(f11World("2026-12", ANA, "me", "a")).commitments;
    expect(ana).toEqual([expect.objectContaining({ ruleId: "r-matricula", remainingCount: F11.e.remainingCount, remaining: { fixed: null, range: F11.e.range }, last: { position: 4, plannedDate: F11.e.last } })]);
    expect(cashFlow(f11World("2026-12", BETO, "me", "a")).commitments).toEqual([]);
  });
  it("sin total: dos compromisos dan dos líneas y ningún campo suma entre ellos; en Yo no hay «tu parte de lo que falta»", () => {
    const both = commitments({ context: "us", today: "2026-12-20", credits: [], sources: [
      f11World("2026-12", ANA, "us", "a").commitments[0]!,
      { ...f11World("2026-12", ANA, "us", "a").commitments[0]!, rule: { ...f11World("2026-12", ANA, "us", "a").commitments[0]!.rule, ruleId: "r-otro" },
        occurrences: f11World("2026-12", ANA, "us", "a").commitments[0]!.occurrences.map(o => ({ ...o, ruleId: "r-otro" })) },
    ] });
    expect(both).toHaveLength(2);
    expect(Object.keys(cashFlow(f11World("2026-12", ANA, "us", "a"))).sort()).toEqual(["algorithmVersion", "commitments", "coverage", "liquidity", "month"]);
    expect(cashFlow(f11World("2026-12", ANA, "me", "a")).commitments.every(c => c.context === "me")).toBe(true);
  });
  it("no generan línea: una regla vinculada a un crédito (aunque tenga número de cuotas), una `once` o una sin fin", () => {
    const rule = { ruleId: "r", name: "r", kind: "expense" as const, context: "us" as const, unit: "month" as const, endDate: null, occurrenceCount: 24 };
    expect(isCommitmentRule(rule, new Set())).toBe(true);
    expect(isCommitmentRule(rule, new Set(["r"]))).toBe(false);
    expect(isCommitmentRule({ ...rule, unit: "once" }, new Set())).toBe(false);
    expect(isCommitmentRule({ ...rule, occurrenceCount: null }, new Set())).toBe(false);
    expect(isCommitmentRule({ ...rule, occurrenceCount: null, endDate: "2027-12-31" }, new Set())).toBe(true);
    expect(isCommitmentRule({ ...rule, kind: "income" }, new Set())).toBe(false);
  });
});

describe("una instancia confirmada, omitida, cancelada, consumida o fuera del calendario no cuenta como prevista", () => {
  it("solo `forecast` y `pending`", () => {
    const states = ["forecast", "pending", "confirmed", "skipped", "cancelled", "consumed", "outside"] as const;
    const occurrences = states.map((s, i) => oc(`r${i}`, "expense", "me", 1, "2027-01-10", s, { kind: "fixed", amount: 1_000n * BigInt(i + 1) }));
    const f = forecast({ context: "me", month: "2027-01", today: "2026-12-20", occurrences, versions: occurrences.map(o => ver(o.ruleId)), credits: [], goals: [] });
    expect(f.expenses.fixed).toBe(3_000n);
  });
});

// Pre-revisión del #191: TS-B3 (la última es la de la proyección, aunque esté resuelta) y TS-B1 (nada sale como RangeError).
describe("PR 191 · la última de la proyección y la coherencia", () => {
  const rule = { ruleId: "r-curso", name: "Curso", kind: "expense" as const, context: "me" as const, unit: "month" as const, endDate: null, occurrenceCount: 3 };
  it("TS-B3: si la última instancia ya se confirmó (pago adelantado), `last` sigue siendo ella, no la última sin resolver", () => {
    const occurrences = [
      oc("r-curso", "expense", "me", 2, "2027-01-10", "forecast", { kind: "fixed", amount: 500_000n }, { count: 3 }),
      oc("r-curso", "expense", "me", 3, "2027-02-10", "confirmed", { kind: "fixed", amount: 500_000n }, { count: 3 }),
    ];
    const [line] = commitments({ context: "me", today: "2026-12-20", credits: [], sources: [{ rule, occurrences }] });
    expect(line).toMatchObject({ remainingCount: 1, remaining: { fixed: 500_000n, range: null }, last: { position: 3, plannedDate: "2027-02-10" } });
  });
  it("TS-B1: un reparto por porcentajes sin porcentajes es incoherencia, no un RangeError", () => {
    // En Yo, «tu parte» de lo compartido usa el reparto de cada versión.
    const w = anaWorld("2026-12");
    expect(w.versions.length).toBeGreaterThan(0);
    const broken = { ...w, versions: w.versions.map(v => ({ ...v, splitMode: "percent" as const, splitPercents: null })) };
    expect(() => cashFlow(broken)).toThrow(CoherenceError);
  });
});
