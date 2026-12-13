// 011 · T002 · Propiedades del contrato (casos-sinteticos.md, «Propiedades»; ADR-024 «Evidencia»; V1, V2): separación,
// rangos extremo por extremo, una sola fuente por cuota, abonos fuera de «salió», fecha futura sin sumar, partes que
// suman, determinismo, sin flotantes, y que Nosotros no depende de lo privado de nadie (F9, en el dominio).
import { ANA, BETO, F1, F2, F3B, anaWorld, betoWorld, mv, oc, usWorld, ver } from "../golden/cash-flow";
import { cashFlow, cashFlowMonth, type CashFlowInput } from "./index";

const json = (x: unknown) => JSON.stringify(x, (_k, v) => (typeof v === "bigint" ? `${v}n` : v));
const MONEY_KEYS = /^(amount|total|fixed|min|max|income|expenses|value|earmarked|declaredTotal|viewerPart|emergencyBalance|tenths|tableInstallments|scheduledContributions|contributions)$/;

function walk(x: unknown, visit: (key: string, value: unknown) => void, key = "") {
  visit(key, x);
  if (Array.isArray(x)) x.forEach(v => walk(v, visit, key));
  else if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) walk(v, visit, k);
}
const shuffle = <T>(xs: readonly T[]) => [...xs].reverse();
function shuffled(input: CashFlowInput): CashFlowInput {
  return {
    ...input, movements: shuffle(input.movements), occurrences: shuffle(input.occurrences), versions: shuffle(input.versions),
    credits: shuffle(input.credits), goals: shuffle(input.goals).map(g => ({ ...g, entries: shuffle(g.entries) })), accounts: shuffle(input.accounts),
    links: shuffle(input.links), essential: shuffle(input.essential),
  };
}
const months = ["2026-11", "2026-12", "2027-01"];
const worlds = (): CashFlowInput[] => months.flatMap(m => [anaWorld(m), betoWorld(m), usWorld(m, ANA), usWorld(m, BETO), usWorld(m, ANA, { housingRule: "active" })]);

describe("propiedades", () => {
  it("sin flotantes: todo importe es bigint (o null), nunca number", () => {
    for (const w of worlds()) {
      walk(cashFlow(w), (k, v) => {
        if (MONEY_KEYS.test(k) && v !== null && typeof v !== "object") expect(typeof v, `${k}`).toBe("bigint");
      });
    }
  });
  it("determinismo: las mismas entradas, en otro orden, dan exactamente lo mismo", () => {
    for (const w of worlds()) expect(json(cashFlow(shuffled(w)))).toBe(json(cashFlow(w)));
  });
  it("separación: la respuesta no tiene campos que combinen lo previsto con lo real ni de «disponible», margen o saldo", () => {
    const forbidden = /available|disponible|free|libre|margin|margen|net|cierre|closing|projected|deficit|remainingBalance|combined|grandTotal|surplus/i;
    for (const w of worlds()) walk(cashFlow(w), (k) => { if (k) expect(k).not.toMatch(forbidden); });
    const f1 = json(cashFlowMonth(anaWorld("2026-12")));
    for (const n of F1.forbidden) expect(f1).not.toContain(`"${n}n"`);
    expect(json(cashFlowMonth(anaWorld("2026-12")))).not.toContain(`"${F2.forbiddenCombined}n"`);
    expect(json(cashFlowMonth(usWorld("2027-01", ANA, { housingRule: "active" })))).not.toContain(`"${F3B.forbiddenCombined}n"`);
  });
  it("rangos: el estimado suma mínimo con mínimo y máximo con máximo; nunca aparece un punto medio", () => {
    const f = cashFlowMonth(anaWorld("2026-12")).forecast!;
    expect(f.expenses.range).toEqual({ min: 180_000n, max: 240_000n });
    expect(json(f)).not.toContain('"210000n"');
  });
  it("una sola fuente por cuota: para cada crédito y mes, de la recurrencia vinculada o de la tabla, nunca de las dos", () => {
    for (const housingRule of ["linked", "ended", "active"] as const) {
      const f = cashFlowMonth(usWorld("2027-01", ANA, { housingRule })).forecast!;
      const fromRule = f.items.some(i => i.ruleId === "r-cuota-vivienda");
      const fromTable = f.tableInstallments.items.some(t => t.creditId === "cr-vivienda");
      // Vinculada: solo la recurrencia. Desvinculada: la tabla (y, si sigue activa, la recurrencia en OTRA línea, con aviso).
      if (housingRule === "linked") expect([fromRule, fromTable]).toEqual([true, false]);
      if (housingRule === "ended") expect([fromRule, fromTable]).toEqual([false, true]);
      if (housingRule === "active") expect(f.tableInstallments.items[0]!.possibleDoubleCount).toBe(true);
      expect(f.expenses.fixed).toBe(f.items.filter(i => i.kind === "expense" && i.amount.kind === "fixed")
        .reduce((s, i) => s + (i.amount.kind === "fixed" ? i.amount.amount : 0n), 0n));
    }
  });
  it("abonos fuera de «salió» y fecha futura sin sumar: «salió» es la suma de los gastos con fecha hasta hoy", () => {
    const w = anaWorld("2026-12", { extraMovements: [mv("x", "expense", "me", "2026-12-31", 77_000n)] });
    const r = cashFlowMonth(w).real!;
    expect(r.expenses).toBe(F1.real.expenses);
    expect(r.prepayments.total).toBeNull();
  });
  it("partes: en cada línea de lo previsto de Nosotros, las partes de los dos suman exactamente lo de Nosotros", () => {
    for (const m of ["2026-12", "2027-01"]) {
      for (const housingRule of ["linked", "ended"] as const) {
        const us = cashFlowMonth(usWorld(m, ANA, { housingRule })).forecast!;
        const a = cashFlowMonth(anaWorld(m, { housingRule })).yourShare!.forecast!;
        const b = cashFlowMonth(betoWorld(m, { housingRule })).yourShare!.forecast!;
        expect((a.expenses.fixed ?? 0n) + (b.expenses.fixed ?? 0n)).toBe(us.expenses.fixed ?? 0n);
        expect((a.expenses.range?.min ?? 0n) + (b.expenses.range?.min ?? 0n)).toBe(us.expenses.range?.min ?? 0n);
        expect((a.expenses.range?.max ?? 0n) + (b.expenses.range?.max ?? 0n)).toBe(us.expenses.range?.max ?? 0n);
        expect((a.tableInstallments ?? 0n) + (b.tableInstallments ?? 0n)).toBe(us.tableInstallments.total ?? 0n);
      }
    }
  });
  it("F9 en el dominio: Nosotros es idéntico, leído por Ana o por Beto, con y sin lo privado de cada uno", () => {
    for (const m of ["2026-12", "2027-01"]) {
      const clean = usWorld(m, ANA);
      const withPrivate: CashFlowInput = {
        ...clean,
        movements: [...clean.movements, mv("p1", "income", "me", `${m}-02`, 9_000_000n), mv("p2", "expense", "me", `${m}-03`, 12_300n)],
        occurrences: [...clean.occurrences, oc("r-priv", "income", "me", 1, `${m}-05`, "forecast", { kind: "fixed", amount: 1_000_000n })],
        versions: [...clean.versions, ver("r-priv")],
        accounts: [...clean.accounts, ...anaWorld(m).accounts.filter(a => a.context === "me")],
        goals: [...clean.goals, ...anaWorld(m).goals.filter(g => g.context === "me")],
        essential: [...anaWorld(m).essential],
      };
      expect(json(cashFlow(withPrivate))).toBe(json(cashFlow(clean)));
      // Leído por Beto: solo cambian las asignaciones guardadas de quien lee, que Nosotros no muestra.
      expect(json(cashFlow({ ...usWorld(m, BETO), viewer: ANA }).month.forecast)).toBe(json(cashFlow(clean).month.forecast));
    }
  });
  it("sin pareja, Yo no tiene «tu parte»; con todo en Yo, Nosotros no tiene cifras (estado vacío)", () => {
    const solo = { ...anaWorld("2026-12"), members: [{ userId: ANA, joinOrder: 1 }] };
    expect(cashFlowMonth(solo).yourShare).toBeNull();
    const empty: CashFlowInput = { ...usWorld("2026-12"), movements: [], occurrences: [], versions: [], credits: [], goals: [], accounts: [], essential: [] };
    const r = cashFlow(empty);
    expect(r.month.real).toMatchObject({ income: null, expenses: null, difference: null, contributions: { total: null }, prepayments: { total: null } });
    expect(r.month.forecast).toMatchObject({ expenses: { fixed: null, range: null }, tableInstallments: { total: null } });
    expect(r.liquidity.groups.every(g => g.declaredTotal === null)).toBe(true);
    expect(r.coverage.status).toBe("noDeclaration");
  });
});
