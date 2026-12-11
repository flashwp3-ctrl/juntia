// 008 · T024 · El oráculo de lo ejecutado (ADR-021 §4.2 y §4.3; FR-032a, FR-034–FR-036, FR-040–FR-049; R13, R20). En
// rojo hasta T025. Esperados a mano: DS-4 (hecho por hecho, por destino, Σ y las correcciones de FR-048), DS-5, DS-6,
// DS-7 y DS-10 (src/domain/golden/distribution.ts), y los casos sueltos de abajo. El oráculo no lee el reloj ni lo
// previsto: recibe los hechos del estado guardado, el contexto con su mes, las marcas y si hay «Lo de Nosotros».
import {
  applyChanges, buildFacts, COUPLE, DOMAIN_M0, DS10, DS4, DS5, DS6, DS7, minor, monthAt,
  type ClassifyInputs, type ContextKey, type Correction, type ExpectedRow, type FactChange, type ExpectedRows, type FixtureFact, type FixtureGoal, type FixtureRule,
} from "../golden/distribution";
import { classify, signTone, type ClassifyContext, type ExecutedRow, type ExecutionFact } from "./classify";

const ctx = (key: ContextKey, month: number): ClassifyContext =>
  key === "us" ? { scope: "us", groupId: COUPLE, month: monthAt(DOMAIN_M0, month) } : { scope: "me", userId: key, month: monthAt(DOMAIN_M0, month) };
const row = (r: ExpectedRow): ExecutedRow => ({
  shownAs: r.shownAs, goalId: r.goal ?? null, executedMinor: minor(r.pesos), paidWithGoalMinor: r.paidPesos === undefined ? null : minor(r.paidPesos),
});
const run = (facts: readonly ExecutionFact[], key: ContextKey, month: number, inputs: ClassifyInputs) => {
  const i = inputs[key] ?? { marks: [], hasShared: false };
  return classify(facts, ctx(key, month), i.marks, i.hasShared);
};
const sum = (rows: readonly ExecutedRow[]) => rows.reduce((s, r) => s + r.executedMinor, 0n);

function expectRows(facts: readonly ExecutionFact[], expected: Readonly<Record<number, ExpectedRows>>, inputs: (month: number) => ClassifyInputs) {
  for (const [m, byContext] of Object.entries(expected)) {
    for (const [key, rows] of Object.entries(byContext) as [ContextKey, readonly ExpectedRow[]][]) {
      expect({ month: Number(m), context: key, rows: run(facts, key, Number(m), inputs(Number(m))).rows })
        .toEqual({ month: Number(m), context: key, rows: rows.map(row) });
    }
  }
}
/** Correcciones acumulativas: cada una parte de la anterior y un contexto que no nombra conserva su esperado. */
function runCorrections(label: string, start: readonly FixtureFact[], startRows: Readonly<Record<number, ExpectedRows>>, corrections: readonly Correction[],
  goals: readonly FixtureGoal[], rules: readonly FixtureRule[], inputs: (month: number) => ClassifyInputs) {
  describe(label, () => {
    let facts = [...start];
    const current: Record<number, Record<string, readonly ExpectedRow[]>> = {};
    for (const [m, r] of Object.entries(startRows)) current[Number(m)] = { ...r };
    const steps = corrections.map((c) => {
      facts = applyChanges(facts, c.changes);
      for (const [m, r] of Object.entries(c.rows)) if (r) current[Number(m)] = { ...(current[Number(m)] ?? {}), ...r };
      return { c, facts: buildFacts(facts, goals, rules), expected: structuredClone(current) as Record<number, ExpectedRows> };
    });
    for (const s of steps) it(`${s.c.key} · ${s.c.description}`, () => expectRows(s.facts, s.expected, inputs));
  });
}

// =====================================================================================================================
describe("DS-4 · M0, con «Lo de Nosotros» declarado por Ana y no por Bruno", () => {
  const facts = buildFacts(DS4.facts, DS4.goals, DS4.rules);
  const inputs = (m: number) => (m < 0 ? DS4.classifyInputsPast : DS4.classifyInputs);
  it("por destino y por meta, con «Pagado con meta», en los tres contextos", () => expectRows(facts, DS4.rows, inputs));
  it("Σ destinos = total_destinado_neto de cada contexto (Ana −80.000; Bruno 910.000; Nosotros 360.000), «Pagado con meta» fuera", () => {
    for (const key of ["ana", "bruno", "us"] as const) expect(sum(run(facts, key, 0, DS4.classifyInputs).rows)).toBe(minor(DS4.totals[0][key]));
  });
  describe("sin solapes (SC-002): cada hecho, un solo destino por contexto, como la tabla de dataset.md", () => {
    for (const [fact, byContext] of Object.entries(DS4.byFact)) {
      it(fact, () => {
        for (const key of ["ana", "bruno", "us"] as const) {
          const expected = (byContext as Partial<Record<ContextKey, ExpectedRow | null>>)[key];
          const detail = run(facts, key, 0, DS4.classifyInputs).detail.filter((d) => d.factId === fact);
          if (expected === null || expected === undefined) {
            expect({ key, detail }).toEqual({ key, detail: [] });
          } else {
            const r = row(expected);
            expect({ key, detail }).toEqual({ key, detail: [{ factId: fact, shownAs: r.shownAs, goalId: r.goalId, executedMinor: r.executedMinor, paidWithGoalMinor: r.paidWithGoalMinor }] });
          }
        }
      });
    }
  });
  it("las filas son la suma del detalle por hecho", () => {
    for (const key of ["ana", "bruno", "us"] as const) {
      const { rows, detail } = run(facts, key, 0, DS4.classifyInputs);
      expect(sum(rows)).toBe(detail.reduce((s, d) => s + d.executedMinor, 0n));
    }
  });
});
runCorrections("DS-4 · correcciones de FR-048 (acumulativas)", DS4.facts, DS4.rows, DS4.corrections, DS4.goals, DS4.rules,
  (m) => (m < 0 ? DS4.classifyInputsPast : DS4.classifyInputs));

// =====================================================================================================================
describe("DS-5 · fondos ajenos pendientes: no se descuentan; los propios aplicados, sí (precisión 5; FR-042)", () => {
  for (const v of DS5.variants) {
    it(v.key, () => expectRows(buildFacts([DS5.expense(v.brunoStatus, v.status)], DS5.goals, []), { 0: v.rows }, () => DS5.classifyInputs));
  }
});

// =====================================================================================================================
describe("DS-6 · lo que viene de una programación privada se clasifica igual que lo manual (FR-043, FR-043a)", () => {
  const inputs = (): ClassifyInputs => ({ ana: { marks: [], hasShared: false }, bruno: { marks: [], hasShared: false }, us: { marks: [], hasShared: false } });
  it("(a) gasto movido a Pareja = el mismo a mano", () => {
    expectRows(buildFacts([DS6.a.moved], [], DS6.rules), { 0: DS6.a.rows }, inputs);
    expectRows(buildFacts([DS6.a.manual], [], DS6.rules), { 0: DS6.a.rows }, inputs);
  });
  it("(b) aporte desde un aporte programado = el manual", () => {
    expectRows(buildFacts([DS6.b.scheduled], DS6.goals, []), { 0: DS6.b.rows }, inputs);
    expectRows(buildFacts([DS6.b.manual], DS6.goals, []), { 0: DS6.b.rows }, inputs);
  });
  it("T3, el privado restaurado al deshacer, va al día a día de Ana", () => expectRows(buildFacts([DS6.t3.fact], [], DS6.rules), { 0: DS6.t3.rows }, inputs));
});

// =====================================================================================================================
describe("DS-7 · provisión que perdió la fecha, y planes con y sin vínculo (FR-034)", () => {
  it("el aporte sigue en provisiones; el plan sin vínculo al día a día y con vínculo a compromisos", () =>
    expectRows(buildFacts(DS7.facts, DS7.goals, DS7.rules), { 0: DS7.rows }, () => DS7.classifyInputs));
});

// =====================================================================================================================
describe("DS-10 · ciclo mensual: hechos de M0, correcciones y M+1", () => {
  const inputs = () => DS10.classifyInputs;
  it("2. después de los hechos de M0 (Σ: Ana 1.120.000; Bruno 660.000; Nosotros 1.260.000)", () => {
    const facts = buildFacts(DS10.facts, DS10.goals, DS10.rules);
    expectRows(facts, DS10.rowsAfterFacts, inputs);
    expect((["ana", "bruno", "us"] as const).map((k) => sum(run(facts, k, 0, DS10.classifyInputs).rows))).toEqual([minor(1_120_000n), minor(660_000n), minor(1_260_000n)]);
  });
  runCorrections("3. y 4. correcciones de M0", DS10.facts, DS10.rowsAfterFacts, DS10.corrections, DS10.goals, DS10.rules, inputs);
  it("5. lo ejecutado de M+1, después de todas las correcciones", () => {
    const facts = buildFacts(applyChanges(DS10.facts, DS10.corrections.flatMap((c): readonly FactChange[] => c.changes)), DS10.goals, DS10.rules);
    expectRows(facts, DS10.rowsMonth1, inputs);
  });
});

// =====================================================================================================================
// Casos sueltos, escritos a mano sobre hechos en memoria.
// =====================================================================================================================
const expense = (f: Partial<Extract<ExecutionFact, { type: "expense" }>> & { id: string; amountMinor: bigint }): ExecutionFact => ({
  type: "expense", date: "2027-01-10", status: "active", ownerUserId: "ana", groupId: null, shares: [], usages: [], links: [], ...f,
});
const meJan: ClassifyContext = { scope: "me", userId: "ana", month: "2027-01-01" };
const usJan: ClassifyContext = { scope: "us", groupId: COUPLE, month: "2027-01-01" };
const one = (shownAs: ExecutedRow["shownAs"], amount: bigint, paid: bigint | null = null, goalId: string | null = null): ExecutedRow[] =>
  [{ shownAs, goalId, executedMinor: amount, paidWithGoalMinor: paid }];

describe("reglas de §4.2 y §4.3, caso por caso", () => {
  it("cuota de crédito con vínculo ordinario: entra completa en compromisos (28.10; FR-035)", () => {
    const f = expense({ id: "cuota", amountMinor: minor(850_000n), links: [{ ruleOwnerUserId: "ana", ruleGroupId: null, superseded: false }] });
    expect(classify([f], meJan, [], false).rows).toEqual(one("commitments", minor(850_000n)));
  });
  it("un vínculo reemplazado (superseded) no clasifica: día a día", () => {
    const f = expense({ id: "x", amountMinor: minor(100_000n), links: [{ ruleOwnerUserId: "ana", ruleGroupId: null, superseded: true }] });
    expect(classify([f], meJan, [], false).rows).toEqual(one("day_to_day", minor(100_000n)));
  });
  it("un vínculo a una regla de otro contexto no clasifica (§4.5): privado con regla compartida, compartido con regla privada", () => {
    const priv = expense({ id: "p", amountMinor: minor(100_000n), links: [{ ruleOwnerUserId: null, ruleGroupId: COUPLE, superseded: false }] });
    const privOther = expense({ id: "q", amountMinor: minor(70_000n), links: [{ ruleOwnerUserId: "bruno", ruleGroupId: null, superseded: false }] });
    const shared = expense({ id: "s", ownerUserId: null, groupId: COUPLE, amountMinor: minor(200_000n), shares: [{ userId: "ana", amountMinor: minor(100_000n) }, { userId: "bruno", amountMinor: minor(100_000n) }],
      links: [{ ruleOwnerUserId: "ana", ruleGroupId: null, superseded: false }] });
    expect(classify([priv, privOther, shared], meJan, [], false).rows).toEqual(one("day_to_day", minor(270_000n)));
    expect(classify([shared], usJan, [], false).rows).toEqual(one("day_to_day", minor(200_000n)));
  });
  it("con «Lo de Nosotros» (también declarado en $0), la parte compartida vinculada va ahí (FR-047)", () => {
    const shared = expense({ id: "s", ownerUserId: null, groupId: COUPLE, amountMinor: minor(200_000n), shares: [{ userId: "ana", amountMinor: minor(100_000n) }],
      links: [{ ruleOwnerUserId: null, ruleGroupId: COUPLE, superseded: false }] });
    expect(classify([shared], meJan, [], true).rows).toEqual(one("shared", minor(100_000n)));
    expect(classify([shared], meJan, [], false).rows).toEqual(one("commitments", minor(100_000n)));
  });
  it("aporte a una meta compartida: «Lo de Nosotros» con la cifra (sin meta), metas sin ella; nunca provisiones en Yo (FR-047a)", () => {
    const c: ExecutionFact = { type: "contribution", id: "c", date: "2027-01-03", goalId: "viaje", goalGroupId: COUPLE, memberUserId: "ana", amountMinor: minor(40_000n), voided: false };
    expect(classify([c], meJan, ["viaje"], true).rows).toEqual(one("shared", minor(40_000n)));
    expect(classify([c], meJan, ["viaje"], false).rows).toEqual(one("goals", minor(40_000n), null, "viaje"));
    expect(classify([c], usJan, ["viaje"], false).rows).toEqual(one("provisions", minor(40_000n), null, "viaje"));
    expect(classify([c], usJan, [], false).rows).toEqual(one("goals", minor(40_000n), null, "viaje"));
  });
  it("metas inactivas: lo ejecutado no depende del estado de la meta; la marca decide provisiones o metas", () => {
    const c: ExecutionFact = { type: "contribution", id: "c", date: "2027-01-03", goalId: "archivada", goalGroupId: null, memberUserId: "ana", amountMinor: minor(25_000n), voided: false };
    expect(classify([c], meJan, ["archivada"], false).rows).toEqual(one("provisions", minor(25_000n), null, "archivada"));
    expect(classify([c], meJan, [], false).rows).toEqual(one("goals", minor(25_000n), null, "archivada"));
  });
  it("neto negativo de metas: retiro mayor que aporte, en tono neutro (FR-041)", () => {
    const facts: ExecutionFact[] = [
      { type: "contribution", id: "c", date: "2027-01-03", goalId: "g", goalGroupId: null, memberUserId: "ana", amountMinor: minor(10_000n), voided: false },
      { type: "withdrawal", id: "w", date: "2027-01-04", goalId: "g", goalGroupId: null, memberUserId: "ana", amountMinor: minor(60_000n), voided: false },
    ];
    expect(classify(facts, meJan, [], false).rows).toEqual(one("goals", minor(-50_000n), null, "g"));
    expect(signTone(minor(-50_000n))).toBe("neutral");
  });
  it("ingresos y liquidaciones no se ejecutan; «Otro» nunca recibe nada (FR-036, FR-049)", () => {
    const facts: ExecutionFact[] = [
      { type: "income", id: "i", date: "2027-01-02", amountMinor: minor(2_000_000n) },
      { type: "settlement", id: "l", date: "2027-01-02", amountMinor: minor(100_000n) },
    ];
    expect(classify(facts, meJan, [], true)).toEqual({ rows: [], detail: [] });
    expect(classify(facts, usJan, [], false)).toEqual({ rows: [], detail: [] });
    const all = buildFacts(DS4.facts, DS4.goals, DS4.rules);
    for (const key of ["ana", "bruno", "us"] as const) expect(run(all, key, 0, DS4.classifyInputs).rows.some((r) => r.shownAs === "other")).toBe(false);
  });
  it("solo los hechos del mes: el anterior y el siguiente no cuentan", () => {
    const facts = [expense({ id: "dic", date: "2026-12-31", amountMinor: minor(1n) }), expense({ id: "ene", date: "2027-01-31", amountMinor: minor(2n) }),
      expense({ id: "feb", date: "2027-02-01", amountMinor: minor(4n) })];
    expect(classify(facts, meJan, [], false).rows).toEqual(one("day_to_day", minor(2n)));
  });
  it("un gasto anulado sale entero, con su uso; un aporte anulado sale (22.13)", () => {
    const voided = expense({ id: "v", status: "voided", amountMinor: minor(100_000n),
      usages: [{ goalId: "g", goalGroupId: null, memberUserId: "ana", amountMinor: minor(30_000n), status: "applied" }] });
    const c: ExecutionFact = { type: "contribution", id: "c", date: "2027-01-03", goalId: "g", goalGroupId: null, memberUserId: "ana", amountMinor: minor(10_000n), voided: true };
    expect(classify([voided, c], meJan, [], false)).toEqual({ rows: [], detail: [] });
  });
  it("nada del otro integrante ni de otra pareja en Yo; nada privado en Nosotros", () => {
    const brunoPriv = expense({ id: "b", ownerUserId: "bruno", amountMinor: minor(90_000n) });
    const otherCouple = expense({ id: "o", ownerUserId: null, groupId: "otra", amountMinor: minor(80_000n), shares: [{ userId: "bruno", amountMinor: minor(80_000n) }] });
    const anaPriv = expense({ id: "a", amountMinor: minor(50_000n) });
    expect(classify([brunoPriv, otherCouple], meJan, [], true)).toEqual({ rows: [], detail: [] });
    expect(classify([anaPriv, brunoPriv, otherCouple], usJan, [], false)).toEqual({ rows: [], detail: [] });
  });
  it("participación cero sin uso propio: el gasto no aparece en el Yo de quien no tiene parte", () => {
    const f = expense({ id: "z", ownerUserId: null, groupId: COUPLE, amountMinor: minor(400_000n), shares: [{ userId: "bruno", amountMinor: minor(400_000n) }] });
    expect(classify([f], meJan, [], true)).toEqual({ rows: [], detail: [] });
  });
  it("«Pagado con meta» es nulo donde ninguna meta pagó; en Nosotros, todo el uso de metas compartidas", () => {
    const f = expense({ id: "s", ownerUserId: null, groupId: COUPLE, amountMinor: minor(300_000n),
      shares: [{ userId: "ana", amountMinor: minor(150_000n) }, { userId: "bruno", amountMinor: minor(150_000n) }],
      usages: [
        { goalId: "viaje", goalGroupId: COUPLE, memberUserId: "bruno", amountMinor: minor(90_000n), status: "applied" },
        { goalId: "viaje", goalGroupId: COUPLE, memberUserId: "ana", amountMinor: minor(10_000n), status: "pending" },
      ] });
    expect(classify([f], meJan, [], false).rows).toEqual(one("day_to_day", minor(150_000n)));
    expect(classify([f], usJan, [], false).rows).toEqual(one("day_to_day", minor(210_000n), minor(90_000n)));
  });
});

describe("signTone · el signo se escribe, no se colorea como alarma", () => {
  it.each([[minor(-1n)], [0n], [minor(1n)]])("%s → neutral", (amount) => expect(signTone(amount)).toBe("neutral"));
});
