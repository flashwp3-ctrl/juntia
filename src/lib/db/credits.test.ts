// @vitest-environment node
// 009 · C1 (plan de uso real; docs/BACKLOG_MVP2.md): `update_credit` conserva lo guardado cuando el seguro o el vínculo
// llegan nulos y solo los quita con su señal (migración 20261215120000_update_credit_clear_signals). El adaptador manda
// el estado completo: el seguro siempre como valor y el vínculo nulo como `p_clear_recurring_rule`. Las pruebas contra la
// base son las pgTAP de 18c_update_credit_clear.test.sql.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { updateCreditArgs, type CreditUpdateInput } from "./credits";

const RULE = "6f0c2a52-0b1f-4c5e-9d1a-3e5b7a9c1d2f";
const base = (over: Partial<CreditUpdateInput> = {}) => ({
  idempotencyKey: "k", creditId: "c", expectedVersion: 3,
  name: "Hipoteca", startKind: "disbursement" as const, startDate: "2010-01-10", principalMinor: 9_500_000_000n, rateEaMillionths: 108_000,
  installmentMinor: 103_835_800n, termMonths: 180, firstDueDate: "2010-02-10", payDay: 10, insuranceMinor: 0n, recurringRuleId: null, ...over,
});

/** Los parámetros del envoltorio public de la migración nueva, en orden. */
function migrationParams(): string[] {
  const sql = readFileSync("supabase/migrations/20261215120000_update_credit_clear_signals.sql", "utf8");
  const match = /create function public\.update_credit\(([^)]*)\)/.exec(sql);
  expect(match).not.toBeNull();
  return match![1]!.split(",").map((p) => p.trim().split(/\s+/)[0]!);
}

describe("updateCreditArgs", () => {
  it("usa solo parámetros que existen en la migración", () => {
    const params = migrationParams();
    expect(params).toContain("p_clear_insurance");
    expect(params).toContain("p_clear_recurring_rule");
    for (const key of Object.keys(updateCreditArgs(base()))) expect(params, key).toContain(key);
  });

  it("quitar el vínculo manda la señal, no un nulo que la base conservaría", () => {
    const args = updateCreditArgs(base({ recurringRuleId: null }));
    expect(args).toMatchObject({ p_recurring_rule_id: null, p_clear_recurring_rule: true });
  });

  it("un vínculo nuevo o conservado viaja como valor, sin señal", () => {
    const args = updateCreditArgs(base({ recurringRuleId: RULE }));
    expect(args).toMatchObject({ p_recurring_rule_id: RULE, p_clear_recurring_rule: false });
  });

  it("el seguro viaja siempre como valor, también el 0, y nunca pide quitarlo", () => {
    expect(updateCreditArgs(base({ insuranceMinor: 0n }))).toMatchObject({ p_insurance_minor: "0" });
    expect(updateCreditArgs(base({ insuranceMinor: 11_840_000n }))).toMatchObject({ p_insurance_minor: "11840000" });
    expect(updateCreditArgs(base())).not.toHaveProperty("p_clear_insurance");
  });
});
