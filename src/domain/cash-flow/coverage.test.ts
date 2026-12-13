// 011 · T002 · Cobertura teórica (F8) y desactualización del gasto esencial (F10) (FR-060 a FR-064; C-10, C-13; Plan R7).
// Décimas truncadas, en enteros; sin cifra cuando no hay gasto esencial o no hay meta de emergencia activa.
import {
  ANA, CF_TODAY, ESSENTIAL, F10, F8, anaAccounts, anaGoals, anaWorld, contribution, declaration, goal, usWorld,
} from "../golden/cash-flow";
import { cashFlow } from "./index";
import { coverage, coverageTenths } from "./coverage";
import { compareDeclarations, currentDeclaration, isEssentialStale, ESSENTIAL_STALE_AFTER_DAYS } from "./staleness";

const base = { context: "me" as const, viewer: ANA, today: CF_TODAY, accounts: anaAccounts(), links: [] };

describe("F8 · cobertura teórica", () => {
  it("F8a: ⌊26.000.000 ÷ 1.950.000⌋ = 13 → 1,3 meses, con el gasto esencial y su fecha", () => {
    const c = cashFlow(anaWorld("2026-12")).coverage;
    expect(c).toMatchObject({ status: "theoretical", tenths: F8.a.tenths, emergencyBalance: F8.a.balance, essentialStale: false });
    expect(c.status === "theoretical" && c.essential).toMatchObject({ amount: F8.a.essential, declaredOn: "2026-12-01" });
  });
  it("F8b: con «Emergencias del carro» ($1.300.000) → 3.900.000 → 2,0 meses", () => {
    const goals = [...anaGoals(), goal("g-carro", "me", "emergency", [contribution(ANA, F8.b.extraGoal, "2026-08-01")])];
    expect(coverage({ ...base, goals, essential: ESSENTIAL })).toMatchObject({ tenths: F8.b.tenths, emergencyBalance: F8.b.balance });
  });
  it("F8c: sin gasto esencial declarado, sin cifra (invitación a declararlo)", () => {
    expect(coverage({ ...base, goals: anaGoals(), essential: [] })).toEqual({ status: "noDeclaration", emergencyBalance: F8.a.balance });
  });
  it("F8d: Nosotros: 1.000.000 ÷ 3.000.000 → 0,3 meses; solo metas y gasto de Nosotros", () => {
    expect(cashFlow(usWorld("2026-12")).coverage).toMatchObject({ status: "theoretical", tenths: F8.d.tenths, emergencyBalance: F8.d.balance });
  });
  it("F8e: una meta de emergencia activa con saldo $0 → 0,0; F8f: sin metas de emergencia activas → sin cifra, no 0,0", () => {
    expect(coverage({ ...base, goals: [goal("g-0", "me", "emergency", [])], essential: ESSENTIAL })).toMatchObject({ status: "theoretical", tenths: F8.e.tenths });
    expect(coverage({ ...base, goals: [goal("g-0", "me", "emergency", [], "archived")], essential: ESSENTIAL }).status).toBe("noEmergencyGoal");
    expect(coverage({ ...base, goals: [], essential: ESSENTIAL }).status).toBe("noEmergencyGoal");
  });
  it("trunca, no redondea: 2.999.999 ÷ 1.000.000 da 2,9", () => {
    expect(coverageTenths(2_999_999n, 1_000_000n)).toBe(29n);
    expect(() => coverageTenths(1n, 0n)).toThrow("invalidCoverage");
  });
  it("F8a con el vínculo de F7b: la cifra sigue en 1,3 y lleva las marcas de la cuenta (a la vista, al 18 de diciembre, apartado mayor)", () => {
    const links = [{ goalId: "g-viaje", itemId: "a-ahorros", version: 1 }, { goalId: "g-fondo", itemId: "a-ahorros", version: 1 }];
    const c = cashFlow(anaWorld("2026-12", { links })).coverage;
    expect(c).toMatchObject({ tenths: F8.a.tenths, marks: [{ goalId: "g-fondo", itemId: "a-ahorros", group: "on_demand", asOfDate: "2026-12-18", stale: false, earmarkExceedsBalance: true }] });
  });
});

describe("F10 · desactualización del gasto esencial", () => {
  it("90 días: no; 96 días: sí; desactualizado, la cobertura se calcula igual y se marca", () => {
    expect(ESSENTIAL_STALE_AFTER_DAYS).toBe(90);
    for (const r of F10.rows) {
      expect(isEssentialStale(r.declaredOn, CF_TODAY)).toBe(r.stale);
      const c = coverage({ ...base, goals: anaGoals(), essential: [declaration("x", "me", F8.a.essential, r.declaredOn)] });
      expect(c).toMatchObject({ status: "theoretical", tenths: F8.a.tenths, essentialStale: r.stale });
    }
  });
  it("vigente: el de `declared_on` mayor; con el mismo día, el de `created_at` mayor; si coincide, el de `id` mayor; sin depender del orden", () => {
    const a = declaration("a", "me", 1_000n, "2026-12-01", "2026-12-01T10:00:00.000001Z");
    const b = declaration("b", "me", 2_000n, "2026-12-01", "2026-12-01T10:00:00.000002Z");
    const c = declaration("c", "me", 3_000n, "2026-12-01", "2026-12-01T10:00:00.000002Z");
    const old = declaration("z", "me", 9_000n, "2026-11-30", "2026-12-02T10:00:00.000000Z");
    for (const order of [[a, b, c, old], [old, c, b, a], [b, old, a, c]]) expect(currentDeclaration(order, "me")!.id).toBe("c");
    expect(compareDeclarations(c, c)).toBe(0);
    expect(currentDeclaration([a, b], "us")).toBeNull();
  });
});
