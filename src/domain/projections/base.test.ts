// 012 · T002 · La base: E1, E1b, E1c, E1e, E1g y E10a/E10b al peso (FR-010 a FR-051, FR-082; SC-001; V1).
import { E1, E1B, E1C, E1E, E1G, anaWorld } from "../golden/projections";
import { project } from "./index";
import { at, linesOf, pair, plain } from "./testing";

const me = (o: Parameters<typeof anaWorld>[0] = {}, horizonMonths = 4) => project(anaWorld(o), { context: "me", horizonMonths });

describe("E1 · la base de Ana en Yo, a 4 meses", () => {
  const p = me();
  it("punto de partida $5.830.000 de tres cuentas a la vista, fecha más antigua 2026-11-05 y 1 desactualizada", () => {
    expect(p.startPoint).toEqual({ amount: E1.startPoint, oldestDate: E1.oldest, staleCount: E1.stale, accountCount: E1.withBalance, groups: ["on_demand"] });
    expect(p.alerts).toContainEqual({ code: "stale_start_point", count: 1, of: 3 });
  });
  it("entra, sale y saldo de cada mes, extremo por extremo", () => {
    expect(p.months.map(m => m.month)).toEqual(E1.months);
    expect(p.months.map(m => pair(m.flow))).toEqual(E1.net);
    expect(p.months.map(m => pair(m.balance))).toEqual(E1.balance);
  });
  it("el desglose de diciembre y de enero, línea por línea", () => {
    const amounts = (month: string, source: string) => at(p, month).lines.filter(l => l.source === source).map(l => l.amount);
    const range = (min: bigint, max: bigint) => ({ kind: "range", min, max });
    const fixed = (amount: bigint) => ({ kind: "fixed", amount });
    // Administración $175.000 y Energía $70.000 a $95.001; desde enero, $1.894.179 fijos más la Energía.
    expect(amounts("2026-12", "partner_share")).toEqual([range(245_000n, 270_001n)]);
    expect(amounts("2027-01", "partner_share")).toEqual([range(1_964_179n, 1_989_180n)]);
    expect(amounts("2027-01", "credit_table")).toEqual([fixed(277_777n)]);
    expect(amounts("2027-01", "other_expenses")).toEqual([range(900_000n, 1_300_000n)]);
  });
  it("deuda S6, patrimonio y apartado de cada mes", () => {
    expect(p.months.map(m => m.debtTotal)).toEqual(E1.debt);
    expect(p.months.map(m => pair(m.netWorth))).toEqual(E1.netWorth);
    expect(p.months.map(m => m.earmarked)).toEqual(E1.earmarked);
    expect(at(p, "2027-04").otherAccounts).toBe(E1.otherAssets);
  });
  it("el bono condicional queda fuera de la base, sin sumarse", () => {
    expect(p.outsideBase).toContainEqual({ ruleId: "r-bono", date: "2026-12-30", reason: "conditional", amount: { kind: "fixed", amount: E1.outsideBase } });
    expect(linesOf(p, l => l.ref === "r-bono")).toEqual([]);
  });
  it("lo de diciembre ya confirmado no entra, y la cuota del 10 de diciembre tampoco (FR-014)", () => {
    const december = at(p, "2026-12").lines;
    expect(december.some(l => l.ref === "r-gym" || l.ref === "cr-libre")).toBe(false);
    expect(december.some(l => l.source === "other_expenses")).toBe(false);
  });
  it("«tu parte» del patrimonio y de las deudas de Nosotros va aparte; el peso impar, a Ana (FR-082)", () => {
    expect(at(p, "2027-01").yourShare!.accounts).toEqual({ on_demand: E1.share.onDemand, term: E1.share.term });
    expect(p.months.map(m => m.yourShare!.credits[0]!.balance)).toEqual(E1.share.loan);
    expect(p.months.map(m => m.yourShare!.credits[0]!.mine)).toEqual(E1.share.ana);
    expect(p.months.map(m => m.yourShare!.credits[0]!.balance - m.yourShare!.credits[0]!.mine)).toEqual(E1.share.beto);
  });
  it("ninguna cifra es un punto medio de la banda", () => {
    expect(plain(p)).not.toContain("17354673");
  });
});

describe("variantes de E1", () => {
  it("un importe desconocido no se suma y queda listado fuera de la base (FR-021)", () => {
    const world = anaWorld();
    const unknown = { ...world, occurrences: world.occurrences.map(o => (o.ruleId === "r-gym" ? { ...o, amount: { kind: "unknown" as const } } : o)) };
    const p = project(unknown, { context: "me", horizonMonths: 4 });
    expect(linesOf(p, l => l.ref === "r-gym")).toEqual([]);
    expect(p.outsideBase).toContainEqual({ ruleId: "r-gym", date: "2027-01-05", reason: "unknown", amount: null });
    // Sin los $150.000 de enero a abril, cada extremo de abril sube $600.000.
    expect(pair(at(p, "2027-04").balance)).toEqual(E1.balance[4]!.map(x => x + 600_000n));
  });
  it("E1b · sin «otros gastos»: el saldo de abril y su aviso", () => {
    const p = me({ otherExpenses: { kind: "none" } });
    expect(pair(at(p, "2027-04").balance)).toEqual(E1B.april);
    expect(p.alerts).toContainEqual({ code: "no_other_expenses" });
    expect(linesOf(p, l => l.source === "other_expenses")).toEqual([]);
  });
  it("E1c · sin «tu parte» en el saldo; el bloque aparte sigue", () => {
    const p = me({ includePartnerShare: false });
    expect(pair(at(p, "2027-04").balance)).toEqual(E1C.april);
    expect(p.assumptions.includePartnerShare).toBe(false);
    expect(linesOf(p, l => l.source === "partner_share")).toEqual([]);
    expect(at(p, "2027-04").yourShare!.credits[0]!.mine).toBe(E1.share.ana[4]);
  });
  it("E1e · una instancia vencida sin resolver del mes en curso cuenta", () => {
    const p = me({ gymDecember: "pending" });
    expect(pair(at(p, "2026-12").balance)).toEqual(E1E.december);
    expect(pair(at(p, "2027-04").balance)).toEqual(E1E.april);
    expect(at(p, "2026-12").lines).toContainEqual(expect.objectContaining({ ref: "r-gym", date: "2026-12-05" }));
    expect(at(p, "2026-12").lines.some(l => l.ref === "cr-libre")).toBe(false);
  });
  it("E1g · sin punto de partida no hay saldo ni total de patrimonio; cada componente en su línea", () => {
    const p = me({ noStart: true });
    expect(p.startPoint).toBeNull();
    expect(p.alerts).toContainEqual({ code: "no_start_point" });
    expect(p.months.every(m => m.balance === null && m.netWorth === null)).toBe(true);
    const april = at(p, "2027-04");
    expect([april.otherAccounts, april.debtTotal, april.earmarked]).toEqual([E1G.otherAccounts, E1G.debtApril, E1G.earmarkedApril]);
  });
  it("E10a · la cuenta desactualizada sigue sumando", () => {
    expect(me().startPoint).toMatchObject({ amount: E1.startPoint, staleCount: 1, oldestDate: E1.oldest });
  });
  it("E10b · otra foto vieja: 2 de 3 desactualizadas, y las cifras no cambian", () => {
    const world = anaWorld();
    const older = {
      ...world,
      items: world.items.map(i => (i.id === "a-ahorros" ? { ...i, snapshots: i.snapshots.map(s => ({ ...s, asOfDate: "2026-10-01" })) } : i)),
    };
    const p = project(older, { context: "me", horizonMonths: 4 });
    expect(p.startPoint).toMatchObject({ staleCount: 2, oldestDate: "2026-10-01", amount: E1.startPoint });
    expect(p.months.map(m => pair(m.balance))).toEqual(E1.balance);
  });
});

describe("horizonte y meses", () => {
  it("de 1 a 60 meses después del mes en curso", () => {
    expect(me({}, 1).months.map(m => m.month)).toEqual(["2026-12", "2027-01"]);
    const long = me({}, 60);
    expect(long.months).toHaveLength(61);
    expect(long.months.at(-1)!.month).toBe("2031-12");
    for (const horizonMonths of [0, 61, 1.5]) expect(() => me({}, horizonMonths)).toThrow("invalidHorizon");
  });
  it("sin horizonte pedido usa el de los supuestos (12 por defecto)", () => {
    expect(project(anaWorld(), { context: "me" }).horizonMonths).toBe(12);
  });
  it("el último día del mes todavía es el mes en curso; el día 1 ya es el siguiente", () => {
    expect(project(anaWorld({ today: "2026-12-31" }), { context: "me", horizonMonths: 1 }).months[0]!.month).toBe("2026-12");
    expect(project(anaWorld({ today: "2027-01-01" }), { context: "me", horizonMonths: 1 }).months[0]!.month).toBe("2027-01");
  });
  it("después del horizonte solo se resume lo que tiene fin (FR-023)", () => {
    expect(me().afterHorizon).toEqual([]);
  });
});
