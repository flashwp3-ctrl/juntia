// 008 · T024 · La cifra de lo común como la ve Nosotros y los tramos del historial común (ADR-021 §2.3; research R8;
// FR-021, FR-023; C-3). En rojo hasta T025. Los casos (a)–(h) de R8 son LA MISMA TABLA que
// supabase/tests/17d_distribution_history.test.sql (T010), con el mismo texto de entrada y el mismo esperado; los de
// DS-3, DS-6, DS-8 y DS-10 están escritos a mano en src/domain/golden/distribution.ts.
import {
  buildRevisions, COUPLE, DOMAIN_M0, DS10, DS3, DS6, DS8, minor, monthAt, writeDay, yearMonthAt, DOMAIN_DAY0, isWriteError,
  type BuiltRevision, type FixtureWrite, type PersonKey,
} from "../golden/distribution";
import { figureProjection, figureSegments, toCoupleRows, type CoupleFigureRow, type FigureRow } from "./figures";

/** Las filas de distribution_shared_figures de una persona: una por revisión de Yo, con la copia de kind, month, seq y part. */
const figureRows = (revisions: readonly BuiltRevision[]): FigureRow[] =>
  revisions.map((r) => ({ kind: r.kind, month: r.month, seq: r.seq, part: r.part, groupId: r.groupId, amountMinor: r.sharedFigureMinor }));

describe("figureProjection · la cifra que rige el mes para la pareja, o «no indicó» (nulo)", () => {
  const row = (r: Partial<FigureRow> & Pick<FigureRow, "seq" | "kind" | "month">): FigureRow => ({ part: 1, groupId: COUPLE, amountMinor: null, ...r });
  it("sin filas: no indicó", () => expect(figureProjection([], COUPLE, DOMAIN_M0)).toBeNull());
  it("una fila de otra pareja o sin pareja (group_id nulo) no entrega importe", () => {
    expect(figureProjection([row({ seq: 1, kind: "standing", month: DOMAIN_M0, groupId: "otra", amountMinor: minor(1n) })], COUPLE, DOMAIN_M0)).toBeNull();
    expect(figureProjection([row({ seq: 1, kind: "standing", month: DOMAIN_M0, groupId: null })], COUPLE, DOMAIN_M0)).toBeNull();
  });
  it("$0 declarado es $0, no «no indicó» (C-3)", () => {
    expect(figureProjection([row({ seq: 1, kind: "standing", month: DOMAIN_M0, amountMinor: 0n })], COUPLE, monthAt(DOMAIN_M0, 5))).toBe(0n);
  });
  it("un ajuste fija su cifra aunque la vigente cambie después", () => {
    const rows = [
      row({ seq: 1, kind: "standing", month: DOMAIN_M0, amountMinor: minor(300_000n) }),
      row({ seq: 2, kind: "adjustment", month: monthAt(DOMAIN_M0, 2), amountMinor: minor(300_000n) }),
      row({ seq: 3, kind: "standing", month: DOMAIN_M0, amountMinor: minor(400_000n) }),
    ];
    expect([0, 1, 2, 3].map((k) => figureProjection(rows, COUPLE, monthAt(DOMAIN_M0, k)))).toEqual([minor(400_000n), minor(400_000n), minor(300_000n), minor(400_000n)]);
  });

  describe("DS-8 · pareja formada a mitad: Bruno ve «no indicó» en M+3 y $500.000 en los demás meses", () => {
    const rows = figureRows(buildRevisions(DS8.writes, "ana", "me"));
    for (const f of DS8.figures) {
      it(`M+${f.month} → ${f.pesos ?? "no indicó"}`, () => expect(figureProjection(rows, COUPLE, monthAt(DOMAIN_M0, f.month))).toBe(f.pesos === null ? null : minor(f.pesos)));
    }
  });
  describe("DS-3 · por persona y mes", () => {
    for (const f of DS3.figures.byMonth) {
      for (const who of ["ana", "bruno"] as const) {
        const value: bigint | null = f[who];
        it(`${who} M+${f.month} → ${value ?? "no indicó"}`, () => {
          const rows = figureRows(buildRevisions(DS3.writes, who, "me", { until: DS3.figures.after }));
          expect(figureProjection(rows, COUPLE, monthAt(DOMAIN_M0, f.month))).toBe(value === null ? null : minor(value));
        });
      }
    }
    it("sin distribución de Nosotros, las dos cifras de M0 (34.21)", () => {
      const w = DS3.figuresWithoutUs;
      const at = (who: PersonKey) => figureProjection(figureRows(buildRevisions(DS3.writes, who, "me", { until: w.after })), COUPLE, monthAt(DOMAIN_M0, w.month));
      expect([at("ana"), at("bruno")]).toEqual([minor(w.ana), minor(w.bruno)]);
    });
  });
  it("DS-6 (c) · Ana con Yo sin «Lo de Nosotros» y Ana sin Yo se ven igual: «no indicó»", () => {
    const withYo = figureRows(buildRevisions(DS6.c.withYo, "ana", "me"));
    const withoutYo = figureRows(buildRevisions(DS6.c.withoutYo, "ana", "me"));
    for (const f of DS6.c.anaFigureForBruno) {
      const m = monthAt(DOMAIN_M0, f.month);
      expect(figureProjection(withYo, COUPLE, m)).toBe(f.pesos);
      expect(figureProjection(withoutYo, COUPLE, m)).toBe(f.pesos);
    }
  });
});

describe("toCoupleRows · group_id = la pareja activa al comparar", () => {
  it("marca in_couple solo en las filas de esa pareja", () => {
    const rows: FigureRow[] = [
      { kind: "standing", month: DOMAIN_M0, seq: 1, part: 1, groupId: null, amountMinor: null },
      { kind: "standing", month: DOMAIN_M0, seq: 2, part: 1, groupId: COUPLE, amountMinor: minor(1n) },
      { kind: "adjustment", month: DOMAIN_M0, seq: 3, part: 1, groupId: "otra", amountMinor: minor(2n) },
    ];
    expect(toCoupleRows(rows, COUPLE).map((r) => r.inCouple)).toEqual([false, true, false]);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// R8 (a)–(h): la misma tabla que 17d (T010). Mes en curso W = 2027-01; julio = W+6. Cada fila «antes» es kind:mes:importe
// (importe vacío = nulo; un cuarto campo «f» = fila sin la pareja), con seq 1..n y part 1; las de la operación llevan
// seq n+1 y part 1, 2… en orden.
// ---------------------------------------------------------------------------------------------------------------------
const W = "2027-01-01";
function load(before: string, op: string): { before: CoupleFigureRow[]; after: CoupleFigureRow[] } {
  const parse = (tok: string, seq: number, part: number): CoupleFigureRow => {
    const [kind, month, amount, couple] = tok.split(":") as [CoupleFigureRow["kind"], string, string | undefined, string | undefined];
    return { kind, month: monthAt(W, Number(month)), seq, part, inCouple: (couple ?? "t") === "t", amountMinor: amount ? BigInt(amount) : null };
  };
  const b = before.split(" ").map((t, i) => parse(t, i + 1, 1));
  const ops = op.split(" ").map((t, i) => parse(t, b.length + 1, i + 1));
  return { before: b, after: [...b, ...ops] };
}
const R8_CASES: readonly [string, string, string, unknown][] = [
  ["a · vigente de $300.000 a $400.000 con un ajuste de julio a $300.000", "standing:0:300000 adjustment:6:300000", "standing:0:400000",
    [{ from: "2027-01", to: "2027-06", before_minor: "300000", after_minor: "400000" }, { from: "2027-08", to: null, before_minor: "300000", after_minor: "400000" }]],
  ["b · dos ajustes contiguos con la misma cifra nueva: un tramo", "standing:0:300000", "adjustment:6:400000 adjustment:7:400000",
    [{ from: "2027-07", to: "2027-08", before_minor: "300000", after_minor: "400000" }]],
  ["c · el mismo cambio en otra operación: el mismo par", "standing:0:300000 adjustment:6:400000", "adjustment:7:400000",
    [{ from: "2027-08", to: "2027-08", before_minor: "300000", after_minor: "400000" }]],
  ["d · una vigente que solo cambia más allá del horizonte",
    "standing:0:300000 adjustment:0:500000 adjustment:1:500000 adjustment:2:500000 adjustment:3:500000 adjustment:4:500000 adjustment:5:500000 adjustment:6:500000 adjustment:7:500000 adjustment:8:500000 adjustment:9:500000 adjustment:10:500000 adjustment:11:500000 adjustment:12:500000",
    "standing:0:400000", [{ from: "2028-02", to: null, before_minor: "300000", after_minor: "400000" }]],
  ["e · solo la base o un destino privado: lista vacía", "standing:0:300000", "standing:0:300000", []],
  ["f · $0 frente a «no indicó»: cambio", "standing:0:0", "standing:0:", [{ from: "2027-01", to: null, before_minor: "0", after_minor: null }]],
  ["g · una fila sin pareja rige su mes y no entrega importe", "standing:0:300000", "adjustment:2::f",
    [{ from: "2027-03", to: "2027-03", before_minor: "300000", after_minor: null }]],
  ["h · quitar un ajuste vuelve a la vigente", "standing:0:300000 adjustment:4:100000", "adjustment_cleared:4:",
    [{ from: "2027-05", to: "2027-05", before_minor: "100000", after_minor: "300000" }]],
];
describe("figureSegments · R8 (a)–(h), la misma tabla que 17d", () => {
  for (const [id, before, op, expected] of R8_CASES) {
    it(id, () => {
      const rows = load(before, op);
      expect(figureSegments(rows.before, rows.after, W)).toEqual(expected);
    });
  }
  it("dos rachas con el mismo par separadas por un mes sin cambio son dos tramos", () => {
    const rows = load("standing:0:300000 adjustment:3:400000", "standing:0:400000");
    expect(figureSegments(rows.before, rows.after, W)).toEqual([
      { from: "2027-01", to: "2027-03", before_minor: "300000", after_minor: "400000" },
      { from: "2027-05", to: null, before_minor: "300000", after_minor: "400000" },
    ]);
  });
  it("un ajuste enmascara el cambio de la vigente en su mes", () => {
    const rows = load("standing:0:300000 adjustment:2:100000", "standing:0:200000");
    expect(figureSegments(rows.before, rows.after, W)).toEqual([
      { from: "2027-01", to: "2027-02", before_minor: "300000", after_minor: "200000" },
      { from: "2027-04", to: null, before_minor: "300000", after_minor: "200000" },
    ]);
  });
  it("una racha de meses con cambio se corta donde cambia el par", () => {
    const rows = load("standing:0:300000 adjustment:2:100000", "standing:0:200000 adjustment:2:200000");
    expect(figureSegments(rows.before, rows.after, W)).toEqual([
      { from: "2027-01", to: "2027-02", before_minor: "300000", after_minor: "200000" },
      { from: "2027-03", to: "2027-03", before_minor: "100000", after_minor: "200000" },
      { from: "2027-04", to: null, before_minor: "300000", after_minor: "200000" },
    ]);
  });
  it("el dominio empieza en el mes de referencia: un cambio anterior no aparece", () => {
    const rows = load("standing:0:300000", "standing:0:400000");
    expect(figureSegments(rows.before, rows.after, monthAt(W, 2))).toEqual([{ from: "2027-03", to: null, before_minor: "300000", after_minor: "400000" }]);
  });
});

// Los tramos esperados de las escrituras de Yo del dataset (DS-3, DS-6 (c), DS-8 y DS-10), escritos a mano.
function runSegments(label: string, writes: readonly FixtureWrite[]) {
  describe(label, () => {
    for (const w of writes) {
      if (isWriteError(w.expect) || w.expect.segments === undefined || w.context !== "me") continue;
      const expected = w.expect.segments.map((s) => ({
        from: yearMonthAt(DOMAIN_M0, s.from), to: s.to === null ? null : yearMonthAt(DOMAIN_M0, s.to),
        before_minor: s.before === null ? null : String(minor(s.before)), after_minor: s.after === null ? null : String(minor(s.after)),
      }));
      it(`${w.id} → ${expected.length} tramo(s)`, () => {
        const after = buildRevisions(writes, w.who, "me", { until: w.id });
        const before = after.filter((r) => r.writeId !== w.id);
        const wm = `${writeDay(w, DOMAIN_DAY0, DOMAIN_M0).slice(0, 8)}01`;
        expect(figureSegments(toCoupleRows(figureRows(before), COUPLE), toCoupleRows(figureRows(after), COUPLE), wm)).toEqual(expected);
      });
    }
  });
}
runSegments("DS-3 · cada cambio de cifra, y el cambio solo de base sin tramos", DS3.writes);
runSegments("DS-6 (c) · Yo sin cifra: sin tramos", DS6.c.withYo);
runSegments("DS-8 · la vigente con pareja después del ajuste sin pareja", DS8.writes);
runSegments("DS-10 · solo el alta cambia la cifra", DS10.writes);
