// 012 · T002 · Varias metas a la vez: E7, E7b y E7c (FR-050, FR-051).
import { ADJ, ANA, E1, E7, E7C, anaWorld, contribution, scenario } from "../golden/projections";
import { project } from "./index";
import { at, pair } from "./testing";
import type { Adjustment, Projection } from "./types";

const run = (adjustments: Adjustment[], horizonMonths: number) =>
  project(anaWorld(), { context: "me", horizonMonths, scenario: scenario("Tres metas", horizonMonths, adjustments) });
const goal = (p: Projection, name: string) => {
  const g = p.goals.find(x => x.name === name)!;
  return { ...g, at: (month: string | null) => (month === null ? null : g.balances[p.months.findIndex(m => m.month === month)]!) };
};

describe("E7 · tres metas", () => {
  const p = run([ADJ.toTrip, ADJ.wedding], 60);
  it("el mes en que cada una llegaría a su objetivo y su saldo ese mes", () => {
    for (const [name, expected] of [["Viaje", E7.viaje], ["Fondo de emergencia", E7.fondo], ["Boda", E7.boda]] as const) {
      const g = goal(p, name);
      expect([g.reachedMonth, g.at(g.reachedMonth)]).toEqual([expected.month, expected.balance]);
    }
    expect(goal(p, "Boda").supposed).toBe(true);
  });
  it("los aportes no bajan el saldo; lo apartado va en su línea, sin aviso en abril", () => {
    const base = project(anaWorld(), { context: "me", horizonMonths: 60 });
    expect(p.months.map(m => pair(m.balance))).toEqual(base.months.map(m => pair(m.balance)));
    expect(at(p, "2027-04").earmarked).toBe(E7.aprilEarmarked);
    expect(pair(at(p, "2027-04").balance)).toEqual(E1.balance[4]);
    expect(p.alerts.some(a => a.code === "earmarked_exceeds_balance")).toBe(false);
  });
  it("E7b · sin salario, lo apartado pasa del saldo bajo: aviso sin cifra", () => {
    const b = run([ADJ.toTrip, ADJ.wedding, ADJ.noSalary], 4);
    expect([at(b, "2027-04").earmarked, at(b, "2027-04").balance!.low]).toEqual([E7.aprilEarmarked, E7.aprilLowNoSalary]);
    // El aviso va en el primer mes en que ocurre, como el del saldo bajo $0: aquí empieza antes de abril.
    expect(b.alerts).toContainEqual({ code: "earmarked_exceeds_balance", month: "2027-02" });
  });
  it("E7c · a 12 meses, dos no llegarían dentro del horizonte", () => {
    const c = run([ADJ.toTrip, ADJ.wedding], 12);
    expect(goal(c, "Viaje").reachedMonth).toBe(E7.viaje.month);
    expect([goal(c, "Fondo de emergencia").reachedMonth, goal(c, "Fondo de emergencia").at("2027-12")]).toEqual([null, E7C.fondo]);
    expect([goal(c, "Boda").reachedMonth, goal(c, "Boda").at("2027-12")]).toEqual([null, E7C.boda]);
  });
  it("una meta que ya llegó no da fecha futura", () => {
    const world = anaWorld();
    const done = { ...world, goals: world.goals.map(g => (g.id === "g-viaje" ? { ...g, target: 1_000_000n } : g)) };
    expect(goal(project(done, { context: "me", horizonMonths: 4 }), "Viaje")).toMatchObject({ alreadyReached: true, reachedMonth: null });
  });
  it("en Nosotros solo cuentan los aportes de los ajustes; los programados de cada uno van en «tu parte»", () => {
    const world = anaWorld();
    const scheduled = world.occurrences.find(o => o.kind === "goal_contribution")!;
    const shared = {
      ...world,
      goals: [...world.goals, { id: "g-casa", context: "us" as const, name: "Casa", goalType: "home", status: "active" as const, target: 5_000_000n, entries: [contribution(ANA, 600_000n, "2026-07-01")] }],
      occurrences: [...world.occurrences, { ...scheduled, ruleId: "r-aporte-casa", goalId: "g-casa" }],
    };
    const us = project(shared, { context: "us", horizonMonths: 4 });
    expect(us.goals.map(g => [g.id, ...new Set(g.balances)])).toEqual([["g-casa", 600_000n]]);
    const mine = project(shared, { context: "me", horizonMonths: 4 });
    expect(mine.goals.some(g => g.id === "g-casa")).toBe(false);
    expect(at(mine, "2026-12").yourShare!.goalContributions).toBe(300_000n);
    expect(pair(at(mine, "2027-04").balance)).toEqual(E1.balance[4]);
  });
});
