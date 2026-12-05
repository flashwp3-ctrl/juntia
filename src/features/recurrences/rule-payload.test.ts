// 007 PR A2a · T058 — capa: dominio (Vitest). Lo que llega del navegador no se cree: la Server Action reconstruye la versión
// con importes en unidades menores y calcula las partes de un gasto de la pareja con el orden de ingreso (shared-payload.ts).
// Datos ficticios de contracts/dataset.md (D-2, D-4, D-5).
import { describe, expect, it } from "vitest";
import { draftErrors, emptyDraft, payloadOf, type RuleDraft } from "./rule-input";
import { parseRulePayload } from "./rule-payload";

const KEY = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const SARA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const TOMAS = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const members = [{ userId: TOMAS, joinOrder: 2 }, { userId: SARA, joinOrder: 1 }];
const draft = (over: Partial<RuleDraft>): RuleDraft => ({ ...emptyDraft("2026-11-14", "me"), name: "Internet", amount: 95_000, day: 12, ...over });

describe("parseRulePayload", () => {
  it("gasto privado: importe en unidades menores y sin reparto", () => {
    const rule = parseRulePayload(payloadOf(draft({}), KEY), null)!;
    expect(rule).toMatchObject({ kind: "expense", context: "me", unit: "month", interval: 1, day: { ref_day: 12 }, goalId: null });
    expect(rule.version).toMatchObject({ name: "Internet", amount_kind: "fixed", amount_minor: "9500000", category_id: "services", payer_user_id: null, parts: null });
  });

  it("gasto de la pareja: las partes con el orden de ingreso, sobre el máximo del rango", () => {
    const rule = parseRulePayload(payloadOf(draft({ context: "us", payerId: SARA, responsibleId: TOMAS, splitMode: "percent", percentFirst: 60,
      amountMode: "range", min: 180_000, max: 240_000, name: "Mercado" }), KEY), members)!;
    expect(rule.version).toMatchObject({ split_mode: "percent", split_percents: [60, 40], payer_user_id: SARA, responsible_user_id: TOMAS,
      amount_min_minor: "18000000", amount_max_minor: "24000000", parts: { [SARA]: "14400000", [TOMAS]: "9600000" } });
  });

  // Hallado en T077 contra juntia-dev: `create_recurring_rule` lee `jsonb_array_elements_text(p_version->'split_percents')`,
  // que falla con un `null` de JSON (22023, «cannot extract elements from a scalar»). Sin porcentajes, la clave no viaja.
  it("gasto de la pareja a partes iguales: sin la clave split_percents", () => {
    const rule = parseRulePayload(payloadOf(draft({ context: "us", payerId: TOMAS, splitMode: "equal" }), KEY), members)!;
    expect(rule.version).toMatchObject({ split_mode: "equal", parts: { [SARA]: "4750000", [TOMAS]: "4750000" } });
    expect("split_percents" in rule.version).toBe(false);
    expect("split_percents" in parseRulePayload(payloadOf(draft({}), KEY), null)!.version).toBe(false);
  });

  it("rechaza lo que no puede pasar: ingreso en Nosotros, desconocido sin condición, reparto por importe con rango, fin y N juntos", () => {
    const income = payloadOf(draft({ kind: "income", certainty: "fixed" }), KEY);
    expect(parseRulePayload({ ...income, context: "us" }, members)).toBeNull();
    expect(parseRulePayload({ ...income, amount: { kind: "unknown" } }, null)).toBeNull();
    const range = payloadOf(draft({ context: "us", payerId: SARA, amountMode: "range", min: 1, max: 2 }), KEY);
    expect(parseRulePayload({ ...range, shared: { ...range.shared!, splitMode: "amount", partsPesos: { [SARA]: "1", [TOMAS]: "1" } } }, members)).toBeNull();
    expect(parseRulePayload({ ...payloadOf(draft({}), KEY), endDate: "2027-01-01", occurrenceCount: 3 }, null)).toBeNull();
    expect(parseRulePayload({ ...payloadOf(draft({}), KEY), amount: { kind: "fixed", pesos: 95000 } }, null)).toBeNull();
  });

  it("aporte: solo fijo, con su meta y su modo", () => {
    const goalId = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
    const rule = parseRulePayload(payloadOf(draft({ kind: "goal_contribution", goalId, amount: 300_000, fundingMode: "reserved" }), KEY), null)!;
    expect(rule).toMatchObject({ kind: "goal_contribution", goalId });
    expect(rule.version).toMatchObject({ amount_kind: "fixed", amount_minor: "30000000", funding_mode: "reserved", category_id: null });
  });
});

// Ronda 3 del PR #147 (F147-3): ADR-002 §3 admite porcentajes enteros de 0 a 100; Crear los acepta y la acción los reconstruye.
describe("Crear · porcentajes de 0 a 100 (ADR-002)", () => {
  it("0 y 100 son válidos en el formulario y en la acción; fuera de 0–100 no", () => {
    for (const percentFirst of [0, 100]) {
      const d = draft({ context: "us", payerId: SARA, splitMode: "percent", percentFirst });
      expect(draftErrors(d, members).percent, `${percentFirst} %`).toBeUndefined();
      const rule = parseRulePayload(payloadOf(d, KEY), members)!;
      expect(rule.version).toMatchObject({ split_mode: "percent", split_percents: [percentFirst, 100 - percentFirst],
        parts: { [SARA]: String(950 * percentFirst * 100), [TOMAS]: String(950 * (100 - percentFirst) * 100) } });
    }
    for (const percentFirst of [-1, 101]) {
      const d = draft({ context: "us", payerId: SARA, splitMode: "percent", percentFirst });
      expect(draftErrors(d, members).percent, `${percentFirst} %`).toBeDefined();
      expect(parseRulePayload(payloadOf(d, KEY), members), `${percentFirst} %`).toBeNull();
    }
  });
});
