// 011 · T002 · Créditos en el flujo: F3 y F3b (FR-030 a FR-034; C-6; V2). Una sola fuente por cuota, la cuota que vence
// hoy visible, las cuotas de la tabla en su línea con el aviso de posible doble registro y sin total combinado.
import { ANA, BETO, CF_TODAY, F3, F3B, F4, anaWorld, betoWorld, freeCredit, housingCredit, oc, usWorld } from "../golden/cash-flow";
import { cashFlowMonth } from "./index";
import { paidRuleWarnings, prepaymentsOf, tableInstallments } from "./credits";

describe("F3 · una sola fuente por cuota", () => {
  it("diciembre, vivienda: la instancia del 15 se confirmó (es real) y la cuota 24 de la tabla no aparece", () => {
    const f = cashFlowMonth(usWorld("2026-12")).forecast!;
    expect(f.tableInstallments.items).toEqual([]);
    expect(f.items.some(i => i.ruleId === "r-cuota-vivienda")).toBe(false);
  });
  it("enero, vivienda vinculada: la instancia del 2027-01-15 en el fijo de Recurrentes; la cuota 25 de la tabla no aparece", () => {
    const f = cashFlowMonth(usWorld("2027-01")).forecast!;
    expect(f.items.find(i => i.ruleId === "r-cuota-vivienda")?.amount).toEqual({ kind: "fixed", amount: F3.housingInstallment });
    expect(f.tableInstallments.items).toEqual([]);
  });
  it("enero, desvinculada y terminada: la cuota 25 de la tabla, una sola vez, fuera del fijo; «tu parte» 519.179 / 519.179", () => {
    const f = cashFlowMonth(usWorld("2027-01", ANA, { housingRule: "ended" })).forecast!;
    expect(f.tableInstallments.items.map(t => [t.creditId, t.n, t.dueDate, t.amount, t.possibleDoubleCount]))
      .toEqual([["cr-vivienda", 25, "2027-01-15", F3.housingInstallment, false]]);
    expect(f.expenses.fixed).toBe(F4.us.fixed - F3.housingInstallment);
    const ana = cashFlowMonth(anaWorld("2027-01", { housingRule: "ended" })).yourShare!.forecast!.tableInstallments;
    const beto = cashFlowMonth(betoWorld("2027-01", { housingRule: "ended" })).yourShare!.forecast!.tableInstallments;
    expect([ana, beto]).toEqual([F3.housingShare.ana, F3.housingShare.beto]);
    expect(ana! + beto!).toBe(F3.housingInstallment);
  });
  it("diciembre, libre inversión: nada (la cuota 10 venció el 10); si hoy fuera el 10, la cuota 10 en su línea", () => {
    expect(cashFlowMonth(anaWorld("2026-12")).forecast!.tableInstallments.items).toEqual([]);
    const today10 = cashFlowMonth(anaWorld("2026-12", { today: "2026-12-10" })).forecast!.tableInstallments;
    expect(today10.items.map(t => [t.n, t.amount])).toEqual([[10, F3.freeInstallment]]);
    const today11 = cashFlowMonth(anaWorld("2026-12", { today: "2026-12-11" })).forecast!.tableInstallments;
    expect(today11.items).toEqual([]);
  });
  it("enero, libre inversión: la cuota 11 de la tabla, $277.777, en su línea", () => {
    expect(cashFlowMonth(anaWorld("2027-01")).forecast!.tableInstallments.items.map(t => [t.n, t.amount])).toEqual([[11, F3.freeInstallment]]);
  });
  it("crédito pagado con la recurrencia vinculada activa: las instancias siguen, con el aviso paidRule; la tabla no aporta", () => {
    const f = cashFlowMonth(usWorld("2027-01", ANA, { housingStatus: "paid" })).forecast!;
    expect(f.items.some(i => i.ruleId === "r-cuota-vivienda")).toBe(true);
    expect(f.paidRule).toEqual([{ creditId: "cr-vivienda", ruleId: "r-cuota-vivienda" }]);
    expect(f.tableInstallments.items).toEqual([]);
    // Pagado o archivado y sin recurrencia: tampoco aporta cuotas de la tabla.
    for (const status of ["paid", "archived"] as const) {
      expect(cashFlowMonth(usWorld("2027-01", ANA, { housingStatus: status, housingRule: "ended" })).forecast!.tableInstallments.items).toEqual([]);
    }
  });
  it("los abonos de un crédito pagado o archivado siguen en lo real de su mes", () => {
    for (const status of ["active", "paid", "archived"] as const) {
      expect(prepaymentsOf({ context: "us", month: "2026-12", credits: [housingCredit({ status })] }).map(p => p.amount)).toEqual([4_000_000n]);
    }
  });
});

describe("F3b · recurrencia desvinculada y activa: posible doble registro", () => {
  const f = cashFlowMonth(usWorld("2027-01", ANA, { housingRule: "active" })).forecast!;
  it("dos líneas: el fijo de Recurrentes $3.788.358 y la tabla $1.038.358 con el aviso; ninguna cifra las suma", () => {
    expect(f.expenses.fixed).toBe(F3B.recurrentFixed);
    expect(f.tableInstallments.total).toBe(F3B.table);
    expect(f.tableInstallments.items[0]!.possibleDoubleCount).toBe(true);
    const json = JSON.stringify(f, (_k, v) => (typeof v === "bigint" ? v.toString() : v));
    expect(json).not.toContain(F3B.forbiddenCombined.toString());
  });
  it("con otro importe u otro día, no hay aviso; las dos líneas siguen sin sumarse", () => {
    const credits = [housingCredit({ ruleId: null })];
    const other = (amount: bigint, date: string) => tableInstallments({ context: "us", month: "2027-01", today: CF_TODAY, credits,
      occurrences: [oc("r-carro", "expense", "us", 1, date, "forecast", { kind: "fixed", amount })] })[0]!.possibleDoubleCount;
    expect(other(F3B.table, "2027-01-15")).toBe(true);
    expect(other(F3B.table + 1n, "2027-01-15")).toBe(false);
    expect(other(F3B.table, "2027-01-16")).toBe(false);
  });
  it("una recurrencia VINCULADA a otro crédito con la misma cuota no dispara el aviso", () => {
    const credits = [housingCredit({ ruleId: null }), { ...freeCredit(), id: "cr-otro", recurringRuleId: "r-carro" }];
    const t = tableInstallments({ context: "us", month: "2027-01", today: CF_TODAY, credits,
      occurrences: [oc("r-carro", "expense", "us", 1, "2027-01-15", "forecast", { kind: "fixed", amount: F3B.table })] });
    expect(t[0]!.possibleDoubleCount).toBe(false);
  });
});

describe("paidRuleWarnings", () => {
  it("solo con instancias sin resolver de la regla en el mes", () => {
    const credits = [housingCredit({ status: "paid" })];
    expect(paidRuleWarnings({ context: "us", credits, occurrences: [oc("r-cuota-vivienda", "expense", "us", 25, "2027-01-15", "confirmed", { kind: "fixed", amount: 1n })] })).toEqual([]);
    expect(paidRuleWarnings({ context: "me", credits, occurrences: [oc("r-cuota-vivienda", "expense", "us", 25, "2027-01-15", "forecast", { kind: "fixed", amount: 1n })] })).toEqual([]);
  });
  it("Beto ve las mismas cuotas de la tabla de Nosotros que Ana", () => {
    const a = cashFlowMonth(usWorld("2027-01", ANA, { housingRule: "ended" })).forecast!.tableInstallments;
    const b = cashFlowMonth(usWorld("2027-01", BETO, { housingRule: "ended" })).forecast!.tableInstallments;
    expect(a).toEqual(b);
  });
});
