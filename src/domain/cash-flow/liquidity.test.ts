// 011 · T002 · «Dónde está el dinero» y metas vinculadas al peso: F6, F6b, F7 y F10 (saldos) (FR-040 a FR-053; C-8, C-9,
// C-13). Ningún campo resta de un grupo lo previsto ni lo apartado, ni suma los grupos.
import { ANA, BETO, CF_TODAY, F6, F6B, F7, anaAccounts, anaGoals, anaWorld, betoWorld, usAccounts, usGoals, usWorld } from "../golden/cash-flow";
import { cashFlow } from "./index";
import { CoherenceError } from "./coherence";
import { flowGoalBalance, liquidity } from "./liquidity";

const json = (x: unknown) => JSON.stringify(x, (_k, v) => (typeof v === "bigint" ? v.toString() : v));

describe("F6 · Dónde está el dinero de Ana", () => {
  const l = cashFlow(anaWorld("2026-12")).liquidity;
  it("cuatro grupos con su suma de saldos declarados, la fecha más antigua y el recuento de desactualizados", () => {
    expect(l.groups.map(g => ({ key: g.key, total: g.declaredTotal, oldest: g.oldestDate, stale: g.staleCount, withBalance: g.withBalanceCount })))
      .toEqual(F6.groups);
  });
  it("«Corriente», sin foto, aparece «sin saldo» en «A la vista» y no suma ni cuenta", () => {
    const corriente = l.groups[0]!.accounts.find(a => a.id === "a-corriente")!;
    expect(corriente).toMatchObject({ value: null, asOfDate: null, stale: false });
    expect(l.groups[0]!.accounts).toHaveLength(4);
  });
  it("la Billetera, a los 45 días, está desactualizada y SIGUE sumando (F10)", () => {
    expect(l.groups[0]!.accounts.find(a => a.id === "a-billetera")).toMatchObject({ value: 180_000n, stale: true });
  });
  it("el CDT lleva su vencimiento; ningún campo resta lo previsto ni suma los cuatro grupos", () => {
    expect(l.groups[1]!.accounts[0]!.maturityDate).toBe("2027-01-15");
    for (const n of F6.forbidden) expect(json(l)).not.toContain(n.toString());
  });
  it("una cuenta archivada no aparece; un 0 escrito suma $0", () => {
    const base = anaAccounts();
    const withZero = [...base, { ...base[0]!, id: "a-cero", snapshots: [{ ...base[0]!.snapshots[0]!, id: "s-cero", amount: 0n }] }];
    const archived = [...base, { ...base[0]!, id: "a-arch", status: "archived" as const }];
    expect(liquidity({ context: "me", viewer: ANA, today: CF_TODAY, accounts: withZero, goals: [], links: [] }).groups[0]!.declaredTotal).toBe(F6.groups[0]!.total);
    expect(liquidity({ context: "me", viewer: ANA, today: CF_TODAY, accounts: withZero, goals: [], links: [] }).groups[0]!.withBalanceCount).toBe(4);
    expect(liquidity({ context: "me", viewer: ANA, today: CF_TODAY, accounts: archived, goals: [], links: [] }).groups[0]!.accounts).toHaveLength(4);
  });
  it("sin cuentas: cuatro grupos vacíos, sin cifras", () => {
    const empty = liquidity({ context: "me", viewer: ANA, today: CF_TODAY, accounts: [], goals: [], links: [] });
    expect(empty.groups.every(g => g.declaredTotal === null && g.accounts.length === 0)).toBe(true);
  });
});

describe("F6b · Nosotros y «tu parte»", () => {
  it("Nosotros: a la vista $350.001; con vencimiento $10.000.000", () => {
    const g = cashFlow(usWorld("2026-12")).liquidity.groups;
    expect([g[0]!.declaredTotal, g[1]!.declaredTotal]).toEqual([F6B.us.on_demand, F6B.us.term]);
    expect(cashFlow(usWorld("2026-12")).liquidity.yourShare).toBeNull();
  });
  it("«tu parte»: Ana 175.001 (empate al peso, va a Ana) y 6.000.000; Beto 175.000 y 4.000.000; suman lo de Nosotros", () => {
    const ana = cashFlow(anaWorld("2026-12")).liquidity.yourShare!;
    const beto = cashFlow(betoWorld("2026-12")).liquidity.yourShare!;
    expect([ana[0]!.viewerPart, ana[1]!.viewerPart]).toEqual([F6B.ana.on_demand, F6B.ana.term]);
    expect([beto[0]!.viewerPart, beto[1]!.viewerPart]).toEqual([F6B.beto.on_demand, F6B.beto.term]);
    expect(ana[0]!.viewerPart! + beto[0]!.viewerPart!).toBe(F6B.us.on_demand);
    expect(ana[1]!.viewerPart! + beto[1]!.viewerPart!).toBe(F6B.us.term);
    expect([ana[2]!.viewerPart, ana[3]!.viewerPart]).toEqual([null, null]);
  });
  it("los grupos de Yo de Ana no cambian con «tu parte» (nunca se suman)", () => {
    expect(cashFlow(anaWorld("2026-12")).liquidity.groups[0]!.declaredTotal).toBe(F6.groups[0]!.total);
  });
});

describe("F7 · metas y cuentas", () => {
  it("los saldos de las metas: Viaje $2.000.000 y Fondo de emergencia $2.600.000", () => {
    const [viaje, fondo] = anaGoals();
    expect([flowGoalBalance(viaje!), flowGoalBalance(fondo!)]).toEqual([F7.viaje, F7.fondo]);
  });
  it("F7a: Viaje → Ahorros: «apartado para metas» $2.000.000; ningún campo con $1.250.000 («libre»)", () => {
    const l = cashFlow(anaWorld("2026-12", { links: [{ goalId: "g-viaje", itemId: "a-ahorros", version: 1 }] })).liquidity;
    const ahorros = l.groups[0]!.accounts.find(a => a.id === "a-ahorros")!;
    expect(ahorros).toMatchObject({ value: F7.ahorros, earmarked: F7.a.earmarked, earmarkExceedsBalance: false, goalIds: ["g-viaje"] });
    expect(json(l)).not.toContain(F7.a.forbiddenFree.toString());
  });
  it("F7b: las dos metas → Ahorros: $4.600.000 y el aviso neutro; ningún «faltante»", () => {
    const l = cashFlow(anaWorld("2026-12", { links: [
      { goalId: "g-viaje", itemId: "a-ahorros", version: 1 }, { goalId: "g-fondo", itemId: "a-ahorros", version: 1 },
    ] })).liquidity;
    const ahorros = l.groups[0]!.accounts.find(a => a.id === "a-ahorros")!;
    expect(ahorros).toMatchObject({ earmarked: F7.b.earmarked, earmarkExceedsBalance: true });
    expect(json(l)).not.toContain("1350000");
  });
  it("desvincular deja la fila con la cuenta en nulo: no hay apartado", () => {
    const l = cashFlow(anaWorld("2026-12", { links: [{ goalId: "g-viaje", itemId: null, version: 2 }] })).liquidity;
    expect(l.groups[0]!.accounts.find(a => a.id === "a-ahorros")!.earmarked).toBeNull();
  });
  it("F7d: una meta compartida → «Efectivo de la casa»: Beto ve el mismo apartado", () => {
    const links = [{ goalId: "g-casa", itemId: "u-efectivo", version: 1 }];
    const a = cashFlow(usWorld("2026-12", ANA, { links })).liquidity.groups[0]!.accounts[0]!;
    const b = cashFlow(usWorld("2026-12", BETO, { links })).liquidity.groups[0]!.accounts[0]!;
    expect(a.earmarked).toBe(1_000_000n);
    expect(b).toEqual(a);
  });
  it("con y sin vínculos, los grupos (y la suma de los activos de Ana, $30.280.000) no cambian (FR-053)", () => {
    const sum = (l: ReturnType<typeof liquidity>) => l.groups.reduce((s, g) => s + (g.declaredTotal ?? 0n), 0n);
    const without = liquidity({ context: "me", viewer: ANA, today: CF_TODAY, accounts: anaAccounts(), goals: anaGoals(), links: [] });
    const withLinks = liquidity({ context: "me", viewer: ANA, today: CF_TODAY, accounts: anaAccounts(), goals: anaGoals(),
      links: [{ goalId: "g-viaje", itemId: "a-ahorros", version: 1 }, { goalId: "g-fondo", itemId: "a-ahorros", version: 1 }] });
    expect(sum(without)).toBe(F7.assets);
    expect(sum(withLinks)).toBe(F7.assets);
    expect(withLinks.groups.map(g => g.declaredTotal)).toEqual(without.groups.map(g => g.declaredTotal));
  });
  it("una cuenta de Nosotros en Yo no recibe metas privadas: el vínculo se cuenta solo si la meta es visible", () => {
    const l = liquidity({ context: "us", viewer: BETO, today: CF_TODAY, accounts: usAccounts(), goals: usGoals(), links: [{ goalId: "g-viaje", itemId: "u-efectivo", version: 1 }] });
    expect(l.groups[0]!.accounts[0]!.earmarked).toBeNull();
  });
});

// Pre-revisión del #191 · TS-B4 y TS-B1: una cuenta de Nosotros con saldo y sin participación, o una meta de emergencia con
// saldo negativo, no casan: CoherenceError, nunca un salto silencioso ni un RangeError.
describe("PR 191 · participación y saldo que no casan", () => {
  it("TS-B4: «tu parte» con una cuenta de Nosotros sin participación falla con CoherenceError", () => {
    const w = anaWorld("2026-12");
    expect(() => cashFlow({ ...w, accounts: w.accounts.map(a => (a.context === "us" ? { ...a, shares: null } : a)) })).toThrow(CoherenceError);
  });
  it("TS-B1: una meta de emergencia con saldo negativo falla con CoherenceError, no con el RangeError de coverageTenths", () => {
    const w = anaWorld("2026-12");
    const goals = w.goals.map(g => (g.goalType === "emergency" && g.context === "me"
      ? { ...g, entries: [...g.entries, { id: "neg", kind: "withdrawal" as const, memberUserId: ANA, amount: 10_000_000_000n, entryDate: "2026-12-01", voidsEntryId: null }] }
      : g));
    expect(goals.some(g => g.goalType === "emergency" && g.context === "me")).toBe(true);
    expect(() => cashFlow({ ...w, goals })).toThrow(CoherenceError);
  });
});
