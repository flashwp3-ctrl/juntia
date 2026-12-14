// 012 · Precisiones del checkpoint T004 (14 de diciembre de 2026): D1, la fuente de una cuota cambia por período mensual
// (FR-030; E5f a E5i y E9c); D2, el nuevo importe de un gasto compartido «por importes» (FR-061; E6d); y FR-012.
import { ADJ, ANA, BETO, E1, anaWorld, betoWorld, scenario } from "../golden/projections";
import { ver } from "../golden/cash-flow";
import { project } from "./index";
import { at, linesOf, pair } from "./testing";
import type { Adjustment, Amount, Line, Projection, ProjectionInput } from "./types";

/** Las instancias de una recurrencia, movidas a otro día del mes: la cuota del crédito sigue el día 15. */
const onDay = (input: ProjectionInput, ruleId: string, day: string): ProjectionInput => ({
  ...input, occurrences: input.occurrences.map(o => (o.ruleId === ruleId ? { ...o, plannedDate: `${o.plannedDate.slice(0, 8)}${day}` } : o)),
});
const pay = (base: Adjustment, over: object) => ({ ...base, ...over }) as Adjustment;
const run = (input: ProjectionInput, adjustments: Adjustment[], horizonMonths = 4) =>
  project(input, { context: "me", horizonMonths, scenario: scenario("s", horizonMonths, adjustments) });
/** Las líneas de la cuota del crédito de Beto de un mes: su fuente y su fecha. */
const cuota = (p: Projection, month: string) => at(p, month).lines
  .filter(l => l.source === "credit_table" || (l.source === "recurrence" && l.ref === "r-cuota-beto"))
  .map(l => [l.source, l.date]);

describe("D1 · el corte es por mes, desde la primera cuota programada después del abono", () => {
  const linked = betoWorld({ linked: true });

  it("E5f · recurrencia DESPUÉS de la cuota: el mes del abono conserva su instancia", () => {
    const p = run(onDay(linked, "r-cuota-beto", "25"), [pay(ADJ.payInstallment, { startsOn: "2027-01-20" })]);
    expect(cuota(p, "2027-01")).toEqual([["recurrence", "2027-01-25"]]);
    expect(cuota(p, "2027-02")).toEqual([["credit_table", "2027-02-15"]]);
  });
  it("E5g · recurrencia ANTES de la cuota: la instancia del mes se suprime y queda la de la tabla", () => {
    const p = run(onDay(linked, "r-cuota-beto", "05"), [pay(ADJ.payInstallment, { startsOn: "2027-01-10" })]);
    expect(cuota(p, "2027-01")).toEqual([["credit_table", "2027-01-15"]]);
    expect(cuota(p, "2027-02")).toEqual([["credit_table", "2027-02-15"]]);
  });
  it("E5g · si la del mes ya está resuelta, la tabla no la repite", () => {
    const moved = onDay({ ...linked, today: "2027-01-08" }, "r-cuota-beto", "05");
    const paid = { ...moved, occurrences: moved.occurrences.map(o => (o.plannedDate === "2027-01-05" ? { ...o, state: "confirmed" as const } : o)) };
    const p = run(paid, [pay(ADJ.payInstallment, { startsOn: "2027-01-10" })]);
    expect(cuota(p, "2027-01")).toEqual([]);
    expect(cuota(p, "2027-02")).toEqual([["credit_table", "2027-02-15"]]);
  });
  it("E5h · el abono salda el crédito antes de la cuota del mes: esa instancia también se suprime", () => {
    const p = run(onDay(linked, "r-cuota-beto", "25"), [pay(ADJ.payTerm, { startsOn: "2027-01-10", amount: 200_000_000n })]);
    expect(linesOf(p, l => l.source === "prepayment").map(l => l.amount)).toEqual([{ kind: "fixed", amount: 89_085_668n }]);
    for (const month of ["2027-01", "2027-02", "2027-03", "2027-04"]) expect(cuota(p, month)).toEqual([]);
  });
  it("E5i · cuota y abono el mismo día: la cuota va antes (ADR-022) y el corte empieza en la siguiente", () => {
    const p = run(linked, [pay(ADJ.payInstallment, { startsOn: "2027-01-15" })]);
    expect(cuota(p, "2027-01")).toEqual([["recurrence", "2027-01-15"]]);
    expect(cuota(p, "2027-02")).toEqual([["credit_table", "2027-02-15"]]);
  });
});

describe("D1 · E9c · la misma regla en «tu parte» de Yo", () => {
  const share = (p: Projection, month: string) => at(p, month).lines.filter(l => l.source === "partner_share").map(l => l.amount);
  it.each([["25", "2027-01-20"], ["05", "2027-01-10"], ["15", "2027-01-15"]])("recurrencia el día %s y abono «reducir plazo» el %s: cada mes resta una sola cuota", (day, startsOn) => {
    const world = onDay(anaWorld(), "r-cuota-vivienda", day);
    const p = run(world, [pay(ADJ.payHousing, { startsOn })]);
    const base = run(world, []);
    for (const month of ["2026-12", "2027-01", "2027-02", "2027-03", "2027-04"]) expect(share(p, month)).toEqual(share(base, month));
  });
  it("con el crédito saldado antes de la cuota de enero, «tu parte» deja de incluirla", () => {
    const world = onDay(anaWorld(), "r-cuota-vivienda", "25");
    const p = run(world, [pay(ADJ.payHousing, { startsOn: "2027-01-10", amount: 200_000_000n })]);
    // $1.964.179 a $1.989.180 menos los $519.179 de su parte de la cuota.
    expect(share(p, "2027-01")).toEqual([{ kind: "range", min: 1_445_000n, max: 1_470_001n }]);
  });
});

describe("D2 · E6d · cambiar un gasto compartido repartido «por importes»", () => {
  const world = anaWorld();
  const template = world.occurrences.find(o => o.ruleId === "r-arriendo" && o.state === "forecast")!;
  const input: ProjectionInput = {
    ...world,
    occurrences: [...world.occurrences, { ...template, ruleId: "r-poliza-casa", name: "Seguro de la casa", amount: { kind: "fixed", amount: 1_000_000n }, plannedDate: "2027-01-03", versionNo: 1 }],
    versions: [...world.versions, ver("r-poliza-casa", 1, { payer: ANA, splitMode: "amount", parts: { [ANA]: 600_000n, [BETO]: 400_000n } })],
  };
  const change = (amount: Amount) => {
    const adjustment = pay(ADJ.lessOtherMarch, {
      id: "x-poliza", kind: "expense_monthly", ruleId: "r-poliza-casa", label: null, amount, startsOn: "2027-01-01", endsOn: null, installments: null, shareFirstMemberBp: null,
    });
    const p = project(input, { context: "us", horizonMonths: 1, scenario: scenario("s", 1, [adjustment], "us") });
    return at(p, "2027-01").lines.find((l: Line) => l.ref === "r-poliza-casa")!;
  };
  const fixed = (amount: bigint) => ({ kind: "fixed", amount });

  it("fijo: proporción exacta de la versión, el peso que sobra por mayor residuo", () => {
    expect(change({ kind: "fixed", amount: 1_000_001n }).parts).toEqual([{ userId: ANA, amount: fixed(600_001n) }, { userId: BETO, amount: fixed(400_000n) }]);
  });
  it("rango: cada extremo por separado, y las partes suman el total", () => {
    expect(change({ kind: "range", min: 900_000n, max: 1_100_001n }).parts).toEqual([
      { userId: ANA, amount: { kind: "range", min: 540_000n, max: 660_001n } },
      { userId: BETO, amount: { kind: "range", min: 360_000n, max: 440_000n } },
    ]);
  });
});

describe("FR-012 · «otros gastos» rige desde el mes siguiente al de hoy", () => {
  it("un cambio con fecha dentro del mes en curso no resta nada ese mes", () => {
    const p = run(anaWorld(), [pay(ADJ.lessOther, { startsOn: "2026-12-25" })]);
    expect(linesOf(p, l => l.source === "other_expenses").map(l => l.date ?? l.ref)).toEqual(Array(4).fill(ADJ.lessOther.id));
    expect(at(p, "2026-12").lines.some(l => l.source === "other_expenses")).toBe(false);
    expect(pair(at(p, "2026-12").balance)).toEqual(E1.balance[0]);
  });
});
