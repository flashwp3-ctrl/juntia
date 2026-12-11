// 008 · T024 · Qué rige un mes y la base del mes (ADR-021 §3.2, §2.5, §3.6; FR-012, FR-050–FR-053, FR-052a; R20).
// En rojo hasta T025. Esperados escritos a mano: el ejemplo de ADR-021 §3.2 y los checkpoints de DS-1, DS-2, DS-3, DS-8 y
// DS-10 (src/domain/golden/distribution.ts). La resolución es una función pura de las revisiones: no recibe el día.
import { buildRevisions, dayAt, DOMAIN_DAY0, DOMAIN_M0, DS1, DS10, DS2, DS3, DS8, minor, monthAt, type Checkpoint, type FixtureWrite } from "../golden/distribution";
import { resolveBase, resolveMonth, standingAt, type Revision } from "./resolve";

const rev = (r: Partial<Revision> & Pick<Revision, "seq" | "kind" | "month">): Revision => ({
  id: `r${r.seq}-${r.part ?? 1}`, part: 1, baseMode: "none", baseMinor: null, baseWrittenOn: null, allocations: [], provisionGoalIds: [], sharedFigureMinor: null, ...r,
});

describe("ADR-021 §3.2 · el ejemplo ficticio de Ana (marzo a agosto de 2027)", () => {
  const revisions = [
    rev({ seq: 1, kind: "standing", month: "2027-03-01", baseMode: "own", baseMinor: minor(1_000_000n), baseWrittenOn: "2027-03-02" }),
    rev({ seq: 2, kind: "adjustment", month: "2027-07-01", baseMode: "own", baseMinor: minor(1_500_000n), baseWrittenOn: "2027-03-20" }),
    rev({ seq: 3, kind: "standing", month: "2027-05-01", baseMode: "own", baseMinor: minor(1_200_000n), baseWrittenOn: "2027-05-04" }),
  ];
  const at = (month: string) => {
    const effective = resolveMonth(revisions, month);
    return { seq: effective?.seq ?? null, base: effective ? resolveBase(effective, standingAt(revisions, month)) : null };
  };
  it.each([
    ["2027-03-01", 1, minor(1_000_000n), "2027-03-02"],
    ["2027-04-01", 1, minor(1_000_000n), "2027-03-02"],
    ["2027-05-01", 3, minor(1_200_000n), "2027-05-04"],
    ["2027-06-01", 3, minor(1_200_000n), "2027-05-04"],
    ["2027-07-01", 2, minor(1_500_000n), "2027-03-20"],
    ["2027-08-01", 3, minor(1_200_000n), "2027-05-04"],
    ["2028-02-01", 3, minor(1_200_000n), "2027-05-04"],
  ])("%s → seq %i, base propia %s del %s", (month, seq, amount, writtenOn) => {
    expect(at(month)).toEqual({ seq, base: { state: "own", amountMinor: amount, writtenOn } });
  });
  it("antes de la primera vigente no hay distribución (FR-003)", () => {
    expect(resolveMonth(revisions, "2027-02-01")).toBeNull();
    expect(resolveMonth([], "2027-03-01")).toBeNull();
  });
  it("si el ajuste de julio fuera inherit, julio tendría $1.200.000 con la fecha de mayo (FR-052a)", () => {
    const inherit = revisions.map((r) => (r.seq === 2 ? { ...r, baseMode: "inherit" as const, baseMinor: null, baseWrittenOn: null } : r));
    const effective = resolveMonth(inherit, "2027-07-01")!;
    expect(effective.seq).toBe(2);
    expect(resolveBase(effective, standingAt(inherit, "2027-07-01"))).toEqual({ state: "inherited", amountMinor: minor(1_200_000n), writtenOn: "2027-05-04" });
  });
  it("el último ajuste o retiro del mes decide: un ajuste_retirado posterior devuelve el mes a la vigente", () => {
    const cleared = [...revisions, rev({ seq: 4, kind: "adjustment_cleared", month: "2027-07-01" })];
    expect(resolveMonth(cleared, "2027-07-01")!.seq).toBe(3);
    const again = [...cleared, rev({ seq: 5, kind: "adjustment", month: "2027-07-01", baseMode: "inherit" })];
    expect(resolveMonth(again, "2027-07-01")!.seq).toBe(5);
  });
  it("dentro de una operación manda la mayor parte: la vigente (parte 2) reemplaza el ajuste retirado (parte 1)", () => {
    const two = [
      rev({ seq: 1, kind: "standing", month: "2027-01-01" }),
      rev({ seq: 2, kind: "adjustment", month: "2027-01-01" }),
      rev({ seq: 3, part: 1, kind: "adjustment_cleared", month: "2027-01-01" }),
      rev({ seq: 3, part: 2, kind: "standing", month: "2027-01-01" }),
    ];
    expect(resolveMonth(two, "2027-01-01")).toMatchObject({ seq: 3, part: 2, kind: "standing" });
  });
  it("no depende del orden en que lleguen las revisiones", () => {
    expect(resolveMonth([...revisions].reverse(), "2027-07-01")!.seq).toBe(2);
    expect(resolveMonth([...revisions].reverse(), "2027-06-01")!.seq).toBe(3);
  });
});

describe("§2.5 · base vacía, $0, propia y heredada son cuatro casos distintos (DEC-R01; precisión 3)", () => {
  it("none: sin base, nunca cero", () => {
    expect(resolveBase(rev({ seq: 1, kind: "standing", month: DOMAIN_M0 }), null)).toEqual({ state: "none", amountMinor: null, writtenOn: null });
  });
  it("own con $0: base declarada de $0", () => {
    const r = rev({ seq: 1, kind: "standing", month: DOMAIN_M0, baseMode: "own", baseMinor: 0n, baseWrittenOn: "2027-01-05" });
    expect(resolveBase(r, r)).toEqual({ state: "own", amountMinor: 0n, writtenOn: "2027-01-05" });
  });
  it("inherit sobre una vigente sin base: sin base", () => {
    const standing = rev({ seq: 1, kind: "standing", month: DOMAIN_M0 });
    expect(resolveBase(rev({ seq: 2, kind: "adjustment", month: monthAt(DOMAIN_M0, 2), baseMode: "inherit" }), standing))
      .toEqual({ state: "none", amountMinor: null, writtenOn: null });
  });
  it("own de un ajuste: su propia base y su fecha, no la de la vigente", () => {
    const standing = rev({ seq: 1, kind: "standing", month: DOMAIN_M0, baseMode: "own", baseMinor: minor(900_000n), baseWrittenOn: "2027-01-05" });
    const adj = rev({ seq: 2, kind: "adjustment", month: monthAt(DOMAIN_M0, 1), baseMode: "own", baseMinor: minor(900_000n), baseWrittenOn: "2027-01-20" });
    expect(resolveBase(adj, standing)).toEqual({ state: "own", amountMinor: minor(900_000n), writtenOn: "2027-01-20" });
  });
});

// Los checkpoints del dataset: lo que rige, la base y la cifra propia de lo común, escritos a mano.
function runCheckpoints(label: string, writes: readonly FixtureWrite[], checks: readonly Checkpoint[]) {
  const byId = new Map(writes.map((w) => [w.id, w]));
  const day = (id: string) => {
    const w = byId.get(id)!;
    return w.dayMonthStart !== undefined ? monthAt(DOMAIN_M0, w.dayMonthStart) : dayAt(DOMAIN_DAY0, w.dayOffset ?? 0);
  };
  describe(label, () => {
    for (const cp of checks) {
      for (const c of cp.months) {
        it(`después de ${cp.after} · ${c.who} ${c.context} M${c.month >= 0 ? "+" : ""}${c.month}`, () => {
          const revisions = buildRevisions(writes, c.who, c.context, { until: cp.after });
          const month = monthAt(DOMAIN_M0, c.month);
          const effective = resolveMonth(revisions, month);
          if (c.rules === null) {
            expect(effective).toBeNull();
            return;
          }
          expect(effective).not.toBeNull();
          expect({ write: effective!.writeId, part: effective!.part }).toEqual({ write: c.rules.write, part: c.rules.part ?? 1 });
          if (c.base) {
            const base = resolveBase(effective!, standingAt(revisions, month));
            expect(base).toEqual(c.base.state === "none" ? { state: "none", amountMinor: null, writtenOn: null }
              : { state: c.base.state, amountMinor: minor(c.base.pesos), writtenOn: day(c.base.writtenBy) });
          }
          if (c.sharedFigure !== undefined) expect(effective!.sharedFigureMinor).toBe(c.sharedFigure === null ? null : minor(c.sharedFigure));
        });
      }
    }
  });
}
runCheckpoints("DS-1 · base vacía, $0, propia, heredada y su revisión (34.22)", DS1.writes, DS1.checks);
runCheckpoints("DS-2 · vigencia, ajustes, «Solo este mes», «Desde este mes» y «Quitar ajuste»", DS2.writes, DS2.checks);
runCheckpoints("DS-3 · la cifra propia de lo común por mes", DS3.writes, DS3.checks);
runCheckpoints("DS-8 · ajuste sin pareja que sigue rigiendo", DS8.writes, DS8.checks);
runCheckpoints("DS-10 · ciclo: el ajuste de M+2 escrito en M+1 rige al llegar, y «Desde este mes» lo conserva", DS10.writes, DS10.checks);

describe("un ajuste que llega al mes en curso sigue rigiendo sin escribir nada (FR-052)", () => {
  it("el ajuste de M+2 de DS-2 rige M+2 igual antes y después de que M+2 sea el mes en curso: la resolución no recibe el día", () => {
    const revisions = buildRevisions(DS2.writes, "ana", "me", { until: "ds2-m12" });
    expect(resolveMonth(revisions, monthAt(DOMAIN_M0, 4))!.writeId).toBe("ds2-m4");
    expect(resolveMonth.length).toBe(2);
  });
});
