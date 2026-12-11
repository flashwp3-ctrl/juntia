// 008 · T024 · «Sin asignar» de Yo y de Nosotros (FR-012, FR-016, FR-025; DEC-R01; C-3; R20, precisión 4). En rojo hasta
// T025. Esperados a mano: los checkpoints de DS-1, DS-2, DS-3, DS-8 y DS-10, y DS-3 para Nosotros.
import { buildRevisions, DOMAIN_M0, DS1, DS10, DS2, DS3, DS8, minor, monthAt, type Checkpoint, type FixtureWrite, type PersonKey } from "../golden/distribution";
import { resolveBase, resolveMonth, standingAt } from "./resolve";
import { unassignedMe, unassignedUs } from "./unassigned";

const alloc = (pesos: bigint, destination: "day_to_day" | "commitments" | "goal" | "other" = "day_to_day") =>
  ({ destination, goalId: destination === "goal" ? "meta" : null, label: destination === "other" ? "Abono tarjeta" : null, amountMinor: minor(pesos) });
const own = (pesos: bigint) => ({ state: "own" as const, amountMinor: minor(pesos), writtenOn: "2027-01-05" });

describe("Yo · base − Σ asignaciones − cifra de lo común declarada", () => {
  it("sin base no hay «Sin asignar»: nulo, nunca cero", () => {
    expect(unassignedMe({ state: "none", amountMinor: null, writtenOn: null }, [alloc(200_000n)], null)).toBeNull();
    expect(unassignedMe({ state: "none", amountMinor: null, writtenOn: null }, [], minor(100_000n))).toBeNull();
  });
  it("con base y sin asignaciones ni cifra: la base entera", () => {
    expect(unassignedMe(own(1_000_000n), [], null)).toBe(minor(1_000_000n));
  });
  it("las asignaciones de todos los destinos, «Otro» incluido, y la cifra declarada restan", () => {
    expect(unassignedMe(own(1_000_000n), [alloc(300_000n), alloc(100_000n, "commitments"), alloc(50_000n, "goal"), alloc(20_000n, "other")], minor(200_000n)))
      .toBe(minor(330_000n));
  });
  it("una asignación de $0 y una cifra de $0 declaradas no cambian nada", () => {
    expect(unassignedMe(own(500_000n), [alloc(0n)], 0n)).toBe(minor(500_000n));
  });
  it("asignado de más: negativo", () => {
    expect(unassignedMe(own(400_000n), [alloc(300_000n)], minor(200_000n))).toBe(minor(-100_000n));
  });
  it("base de $0: «Sin asignar» = 0 − lo asignado (DS-1, Carla)", () => {
    expect(unassignedMe(own(0n), [alloc(50_000n)], null)).toBe(minor(-50_000n));
  });
  it("base heredada: cuenta igual que la propia", () => {
    expect(unassignedMe({ state: "inherited", amountMinor: minor(2_000_000n), writtenOn: "2027-01-05" }, [alloc(700_000n)], null)).toBe(minor(1_300_000n));
  });
});

function runYo(label: string, writes: readonly FixtureWrite[], checks: readonly Checkpoint[]) {
  describe(label, () => {
    for (const cp of checks) {
      for (const c of cp.months) {
        const unassigned = c.unassigned;
        if (unassigned === undefined) continue;
        it(`después de ${cp.after} · ${c.who} M+${c.month} → ${unassigned === null ? "sin «Sin asignar»" : unassigned}`, () => {
          const revisions = buildRevisions(writes, c.who, c.context, { until: cp.after });
          const month = monthAt(DOMAIN_M0, c.month);
          const effective = resolveMonth(revisions, month)!;
          const base = resolveBase(effective, standingAt(revisions, month));
          expect(unassignedMe(base, effective.allocations, effective.sharedFigureMinor)).toBe(unassigned === null ? null : minor(unassigned));
        });
      }
    }
  });
}
runYo("DS-1 · Yo", DS1.writes, DS1.checks);
runYo("DS-2 · Yo", DS2.writes, DS2.checks);
runYo("DS-3 · Yo", DS3.writes, DS3.checks);
runYo("DS-8 · Yo", DS8.writes, DS8.checks);
runYo("DS-10 · Yo", DS10.writes, DS10.checks);

describe("Nosotros · Σ declaradas − Σ asignaciones, con parcial y quién no declaró (FR-025)", () => {
  const figures = (ana: bigint | null, bruno: bigint | null) => [
    { personId: "ana", amountMinor: ana === null ? null : minor(ana) },
    { personId: "bruno", amountMinor: bruno === null ? null : minor(bruno) },
  ];
  it("nadie declaró: estado propio, sin parcial y sin fabricar $0 (precisión 4)", () => {
    expect(unassignedUs(figures(null, null), [alloc(500_000n)])).toEqual({ state: "no_figures" });
    expect(unassignedUs(figures(null, null), [])).toEqual({ state: "no_figures" });
  });
  it("los dos declararon", () => {
    expect(unassignedUs(figures(300_000n, 400_000n), [alloc(500_000n)])).toEqual({ state: "computed", amountMinor: minor(200_000n), partial: false, missing: [] });
  });
  it("uno no declaró: parcial, solo con lo declarado, nombrando a quien falta", () => {
    expect(unassignedUs(figures(300_000n, null), [alloc(100_000n)])).toEqual({ state: "computed", amountMinor: minor(200_000n), partial: true, missing: ["bruno"] });
  });
  it("$0 declarado cuenta como $0, no como «no indicó» (C-3)", () => {
    expect(unassignedUs(figures(0n, 0n), [])).toEqual({ state: "computed", amountMinor: 0n, partial: false, missing: [] });
  });
  it("sin asignaciones: lo declarado entero; asignado de más: negativo", () => {
    expect(unassignedUs(figures(300_000n, 400_000n), [])).toEqual({ state: "computed", amountMinor: minor(700_000n), partial: false, missing: [] });
    expect(unassignedUs(figures(100_000n, 100_000n), [alloc(250_000n), alloc(10_000n, "other")]))
      .toEqual({ state: "computed", amountMinor: minor(-60_000n), partial: false, missing: [] });
  });

  describe("DS-3 · con la distribución de Nosotros ($500.000 asignados) y las cifras por mes", () => {
    const us = buildRevisions(DS3.writes, "ana", "us", { until: DS3.figures.after });
    for (const row of DS3.usUnassigned) {
      it(`M+${row.month}`, () => {
        const f = DS3.figures.byMonth.find((x) => x.month === row.month)!;
        const effective = resolveMonth(us, monthAt(DOMAIN_M0, row.month))!;
        const expected = row.result.state === "no_figures" ? { state: "no_figures" }
          : { state: "computed", amountMinor: minor(row.result.pesos), partial: row.result.partial, missing: [...row.result.missing] as PersonKey[] };
        expect(unassignedUs(figures(f.ana, f.bruno), effective.allocations)).toEqual(expected);
      });
    }
  });
});
