// 012 · T013 · Privacidad y no interferencia de Proyecciones por el recorrido real (V3, V5; SC-003, SC-004; E9; FR-080 a
// FR-083, FR-090): Nosotros idéntico byte a byte con y sin lo de Yo de cada uno (sus cuentas, recurrencias, metas,
// supuestos, marcas y escenarios); lo de Yo de una persona no aparece en ninguna lectura de la otra ni de una tercera; y
// declarar supuestos, marcar, guardar escenarios y leer Proyecciones no cambia NINGUNA cifra de Juntia. Cifras ficticias.
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { addMonths, monthBounds } from "../../src/domain/cash-flow";
import { todayInBogota } from "../../src/domain/transactions";
import { cashFlowOverview } from "../../src/lib/db/cash-flow";
import { createCredit, creditsScreen } from "../../src/lib/db/credits";
import { distributionScreen } from "../../src/lib/db/distribution";
import { createNetWorthItem, netWorthScreen } from "../../src/lib/db/net-worth";
import { declareBaseAssumptions, projectionOverview, saveScenario, setAssetPaymentMark } from "../../src/lib/db/projections";
import { P4_CREDIT } from "../fixtures/net-worth/cases";
import { expense, rpc, setupCoupleFixtures } from "./support/couple";
import { seedGoal } from "./support/planning";
import { PsqlClient } from "./support/psql-client";
import { figuresSnapshot } from "./support/sc001";

const CASE_TIMEOUT = 240_000;
// Dos parejas reservadas: la primera es Sara y Tomás; de la segunda solo se usa una persona, sin pareja (Caro).
const fixtures = setupCoupleFixtures(2);
const minor = (pesos: bigint) => pesos * 100n;
const json = (value: unknown) => JSON.stringify(value, (_k, v: unknown) => (typeof v === "bigint" ? `${v}n` : v));
const account = (c: SupabaseClient, context: "me" | "us", name: string, pesos: bigint) => createNetWorthItem(c, {
  idempotencyKey: randomUUID(), context, itemClass: "account", itemType: "savings", name, availability: "on_demand",
  firstSnapshot: { amountMinor: minor(pesos), asOfDate: todayInBogota() },
});
async function goal(c: SupabaseClient, context: "me" | "us", name: string) {
  return ((await rpc(c, "create_goal", { p_idempotency_key: randomUUID(), p_context: context, p_name: name, p_goal_type: "other",
    p_target_minor: minor(5_000_000n).toString(), p_target_month: null })) as { id: string }).id;
}
const lastDayIn = (months: number) => monthBounds(addMonths(todayInBogota().slice(0, 7), months)).last;
async function rawInputs(c: SupabaseClient, context: "me" | "us", scenarios: string[] | null = null) {
  const r = await c.rpc("projection_inputs", { p_context: context, p_horizon_months: 12, p_scenario_ids: scenarios });
  expect(r.error).toBeNull();
  return JSON.stringify(r.data);
}

describe("012 · E9 y SC-003: Proyecciones no se filtra ni cambia ninguna cifra", () => {
  let a: PsqlClient, b: PsqlClient;
  beforeAll(async () => { a = await new PsqlClient("A").open(); b = await new PsqlClient("B").open(); });
  afterAll(async () => { await Promise.all([a, b].filter(Boolean).map((c) => c.close())); });

  it("Nosotros idéntico byte a byte con y sin lo de Yo; lo privado no se ve; las cifras de Juntia no cambian", async () => {
    const p = await fixtures.couple();
    const caro = (await fixtures.accounts()).sara;
    const today = todayInBogota();
    const month = `${today.slice(0, 7)}-01`;
    await rpc(p.sara.client, "create_shared_expense", expense(p, { p_amount_minor: "1000000", p_transaction_date: today, p_description: "Cena de los dos",
      p_parts: { [p.sara.id]: "500000", [p.tomas.id]: "500000" } }));
    await rpc(p.sara.client, "create_budget", { p_idempotency_key: randomUUID(), p_context: "me", p_category_id: "market", p_limit_minor: "50000000" });
    seedGoal(p, false, "2000000", "3000000");
    await rpc(p.sara.client, "create_recurring_rule", { p_idempotency_key: randomUUID(), p_kind: "expense", p_context: "us", p_goal_id: null, p_unit: "day",
      p_interval: 1, p_start_date: today, p_day: null, p_end_date: null, p_occurrence_count: 3,
      p_version: { name: "Internet", amount_kind: "fixed", amount_minor: "8000000", category_id: "services", payer_user_id: p.sara.id, split_mode: "equal",
        parts: { [p.sara.id]: "4000000", [p.tomas.id]: "4000000" } } });
    await createCredit(p.sara.client, { idempotencyKey: randomUUID(), context: "us", name: "Hipoteca", startKind: P4_CREDIT.startKind, startDate: P4_CREDIT.startDate,
      principalMinor: minor(P4_CREDIT.principal), rateEaMillionths: P4_CREDIT.rateEaMillionths, installmentMinor: minor(P4_CREDIT.installment),
      termMonths: P4_CREDIT.termMonths, firstDueDate: P4_CREDIT.firstDueDate, payDay: P4_CREDIT.payDay });
    await account(p.tomas.client, "us", "Ahorros de los dos", 6_000_000n);
    const usScenario = await saveScenario(p.tomas.client, { idempotencyKey: randomUUID(), context: "us", name: "Nevera", horizonMonths: 12,
      adjustments: [{ id: randomUUID(), position: 1, kind: "expense_once", startsOn: lastDayIn(1), label: "Nevera de los dos", amount: 3_000_000n,
        installments: null, shareFirstMemberBp: null }] });

    const usBefore = { sara: await rawInputs(p.sara.client, "us", [usScenario.scenarioId]), tomas: await rawInputs(p.tomas.client, "us", [usScenario.scenarioId]) };

    // 1. Lo de Yo de Sara: cuenta, recurrencia, meta, crédito, supuestos, marca y escenario.
    await account(p.sara.client, "me", "Cuenta de Sara", 2_000_000n);
    const saraGoal = await goal(p.sara.client, "me", "Fondo de Sara");
    const saraRule = (await rpc(p.sara.client, "create_recurring_rule", { p_idempotency_key: randomUUID(), p_kind: "expense", p_context: "me", p_goal_id: null,
      p_unit: "day", p_interval: 1, p_start_date: today, p_day: null, p_end_date: null, p_occurrence_count: 2,
      p_version: { name: "Cuota secreta de Sara", amount_kind: "fixed", amount_minor: "7777700", category_id: "services" } })) as { rule_id: string };
    const saraHome = await createNetWorthItem(p.sara.client, { idempotencyKey: randomUUID(), context: "me", itemClass: "asset", itemType: "home",
      name: "Apartamento de Sara", availability: null, maturityDate: null, firstSnapshot: { amountMinor: minor(30_000_000n), asOfDate: today } });
    const saraScenario = await saveScenario(p.sara.client, { idempotencyKey: randomUUID(), context: "me", name: "Plan secreto de Sara", horizonMonths: 12,
      adjustments: [{ id: randomUUID(), position: 1, kind: "invest", startsOn: lastDayIn(1), amount: 1_234_500n, rateEaMillionths: null }] });
    const figures = async () => ({
      figures: await figuresSnapshot([[p.sara.id, a], [p.tomas.id, b]]),
      reads: await (async () => {
        const out: unknown[] = [];
        // Una lectura a la vez: en juntia-dev (Nano) varias pantallas en paralelo superan el statement_timeout.
        for (const c of [p.sara.client, p.tomas.client]) {
          for (const context of ["me", "us"] as const) {
            out.push(await distributionScreen(c, { context, month }), await creditsScreen(c, { context }), await netWorthScreen(c, { context }),
              (await cashFlowOverview(c, { context, month: today.slice(0, 7) })).flow);
          }
          out.push((await c.rpc("recurring_occurrences_between", { p_from: month, p_to: today, p_context: "any" })).data);
        }
        return json(out);
      })(),
    });
    const before = await figures();
    await declareBaseAssumptions(p.sara.client, { idempotencyKey: randomUUID(), context: "me", expectedCurrentId: null,
      otherExpenses: { kind: "fixed", amount: 9_876_500n }, defaultHorizonMonths: 24, startGroups: ["on_demand"], includePartnerShare: true });
    await setAssetPaymentMark(p.sara.client, { idempotencyKey: randomUUID(), ruleId: saraRule.rule_id, itemId: saraHome.itemId, expectedVersion: null });
    for (const c of [p.sara.client, p.tomas.client]) {
      await projectionOverview(c, { context: "me" });
      await projectionOverview(c, { context: "us", scenarioIds: [usScenario.scenarioId] });
    }
    await projectionOverview(p.sara.client, { context: "me", scenarioIds: [saraScenario.scenarioId] });

    // 2. E9: Nosotros no cambia ni un byte para ninguno de los dos.
    expect(await rawInputs(p.sara.client, "us", [usScenario.scenarioId]), "Sara").toBe(usBefore.sara);
    expect(await rawInputs(p.tomas.client, "us", [usScenario.scenarioId]), "Tomás").toBe(usBefore.tomas);
    // 3. Ninguna cifra de Juntia cambió.
    expect(await figures()).toEqual(before);

    // 4. Lo de Yo de Sara no aparece en ninguna lectura de Tomás ni de Caro; sus escenarios, como inexistentes.
    const saraMe = await rawInputs(p.sara.client, "me", [saraScenario.scenarioId]);
    const SECRETS = [saraGoal, saraRule.rule_id, saraHome.itemId, saraScenario.scenarioId, "Cuota secreta de Sara", "Plan secreto de Sara", "987650000"];
    for (const secret of SECRETS) expect(saraMe).toContain(secret);
    for (const [who, c, contexts] of [["Tomás", p.tomas.client, ["me", "us"]], ["Caro", caro.client, ["me"]]] as const) {
      for (const context of contexts) {
        const read = await rawInputs(c, context);
        for (const secret of SECRETS) expect(read, `${who} ${context}`).not.toContain(secret);
      }
      const exported = JSON.stringify((await c.rpc("projection_export", {})).data);
      for (const secret of SECRETS) expect(exported, `${who} exportación`).not.toContain(secret);
      for (const id of [saraScenario.scenarioId, randomUUID()]) {
        const error = (await c.rpc("projection_inputs", { p_context: "me", p_horizon_months: 12, p_scenario_ids: [id] })).error;
        expect(error, who).toMatchObject({ code: "JT921" });
      }
    }
    //    Caro sin pareja en `us`: el mismo error que un contexto inexistente.
    const caroUs = await caro.client.rpc("projection_inputs", { p_context: "us", p_horizon_months: 12 });
    const bogus = await caro.client.rpc("projection_inputs", { p_context: "los dos", p_horizon_months: 12 });
    expect(caroUs.error).toMatchObject({ code: "JT923" });
    expect({ ...caroUs.error }).toEqual({ ...bogus.error });
  }, CASE_TIMEOUT);
});
