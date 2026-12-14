// 012 · F197 · Cuatro comportamientos que no tenían prueba dirigida: varios gastos únicos, una marca que dejó de ser fija,
// «tu parte» cambiada por un escenario (FR-061) y un aporte de Yo a una meta de Nosotros (FR-066, FR-082).
import { ADJ, ANA, anaWorld, contribution, planosWorld, scenario } from "../golden/projections";
import { project } from "./index";
import { at, linesOf, pair } from "./testing";
import type { Adjustment } from "./types";

const run = (adjustments: Adjustment[], world = anaWorld()) =>
  project(world, { context: "me", horizonMonths: 4, scenario: scenario("s", 4, adjustments) });

describe("avisos sin prueba dirigida", () => {
  it("dos gastos únicos en el mismo mes avisan; uno solo, no", () => {
    const second: Adjustment = { ...ADJ.trip, id: "x-otro", position: 2 } as Adjustment;
    expect(run([ADJ.trip, second]).alerts).toContainEqual({ code: "several_one_off_expenses", month: "2027-02" });
    expect(run([ADJ.trip]).alerts.some((a) => a.code === "several_one_off_expenses")).toBe(false);
  });
  it("una marca cuya recurrencia ya no es de importe fijo no suma al bien y lo dice", () => {
    const world = planosWorld();
    const ranged = { ...world, occurrences: world.occurrences.map((o) =>
      (o.ruleId === "r-constructora" ? { ...o, amount: { kind: "range" as const, min: 1_000_000n, max: 2_000_000n } } : o)) };
    const p = project(ranged, { context: "us", horizonMonths: 8 });
    expect(p.alerts).toContainEqual({ code: "mark_not_fixed", ruleId: "r-constructora" });
    const values = p.months.map((m) => m.assets.find((a) => a.itemId === "i-planos")!.value);
    expect(new Set(values).size).toBe(1);
  });
});

describe("escenario de Yo y lo de Nosotros", () => {
  it("quitar «tu parte» desde enero deja diciembre como estaba y sube el saldo en lo que se deja de restar", () => {
    const off: Adjustment = { id: "x-sin-parte", position: 1, kind: "base_override", otherExpenses: null, includePartnerShare: false, startsOn: "2027-01-01" };
    const base = project(anaWorld(), { context: "me", horizonMonths: 4 });
    const p = run([off]);
    expect(linesOf(base, (l) => l.source === "partner_share")).toHaveLength(5);
    expect(linesOf(p, (l) => l.source === "partner_share").map((l) => l.amount)).toEqual(at(base, "2026-12").lines.filter((l) => l.source === "partner_share").map((l) => l.amount));
    expect(pair(at(p, "2026-12").balance)).toEqual(pair(at(base, "2026-12").balance));
    expect(at(p, "2027-04").balance!.low).toBeGreaterThan(at(base, "2027-04").balance!.low);
    expect(at(p, "2027-04").yourShare).toEqual(at(base, "2027-04").yourShare);
  });
  it("un aporte a una meta de Nosotros va en «tu parte», no baja el saldo y no cambia la base de Nosotros", () => {
    const world = anaWorld();
    const shared = { ...world, goals: [...world.goals, { id: "g-casa", context: "us" as const, name: "Casa", goalType: "home", status: "active" as const,
      target: 5_000_000n, entries: [contribution(ANA, 600_000n, "2026-07-01")] }] };
    const give: Adjustment = { id: "x-aporte-casa", position: 1, kind: "goal_contribution", goalId: "g-casa", label: null, goalTarget: null, amount: 200_000n,
      frequency: "once", startsOn: "2027-01-02", endsOn: null, installments: null };
    const base = project(shared, { context: "me", horizonMonths: 4 });
    const p = run([give], shared);
    expect(p.adjustments).toEqual([{ id: "x-aporte-casa", status: "applied" }]);
    expect(at(p, "2027-01").yourShare!.goalContributions).toBe(200_000n);
    expect(p.months.map((m) => pair(m.balance))).toEqual(base.months.map((m) => pair(m.balance)));
    expect(project(shared, { context: "us", horizonMonths: 4 }).goals.map((g) => [g.id, ...new Set(g.balances)])).toEqual([["g-casa", 600_000n]]);
  });
});
