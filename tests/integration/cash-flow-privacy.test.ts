// 011 · T013 · Flujo y liquidez no cambia ninguna cifra de Juntia ni revela lo privado (V3, V5; SC-002, SC-003; F9;
// FR-070 a FR-074, FR-085 a FR-089). Con una pareja (Sara y Tomás) y una tercera persona sola (Caro):
// 1. F9 · las lecturas de Nosotros (`cash_flow_month` cruda, de cada persona) son idénticas byte a byte antes y después
//    de los vínculos y las declaraciones de Yo de cada uno, también con lo descriptivo de F191-01 (el concepto y el
//    pagador del gasto compartido, el nombre y el estado de la meta de Nosotros y el autor de la declaración vigente de
//    Nosotros, que Sara lee como «me» y Tomás como «partner»);
// 2. lo de Yo de Sara (su vínculo, su declaración, la condición de su ingreso condicional) no aparece en ninguna lectura
//    de Tomás ni de Caro; Caro sin pareja recibe en `us` el mismo error que un contexto inexistente;
// 3. con y sin vínculos y declaraciones (de Yo y de Nosotros), y antes y después de leer Flujo, las cifras de SC-001
//    (gasto_consumo, group_total, personal_consumption, net_owed, total_destinado_neto, presupuestos y metas), la
//    distribución, las recurrencias, los créditos y el patrimonio dan EXACTAMENTE lo mismo, persona por persona.
// Todo ficticio.
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { todayInBogota } from "../../src/domain/transactions";
import { cashFlowOverview, declareEssentialExpense, linkGoalToAccount } from "../../src/lib/db/cash-flow";
import { createCredit, creditsScreen } from "../../src/lib/db/credits";
import { distributionScreen } from "../../src/lib/db/distribution";
import { createNetWorthItem, netWorthScreen } from "../../src/lib/db/net-worth";
import { P4_CREDIT } from "../fixtures/net-worth/cases";
import { expense, rpc, setupCoupleFixtures } from "./support/couple";
import { seedGoal } from "./support/planning";
import { PsqlClient } from "./support/psql-client";
import { figuresSnapshot } from "./support/sc001";

const CASE_TIMEOUT = 180_000;
// Dos parejas reservadas: la primera es Sara y Tomás; de la segunda solo se usa una persona, sin pareja (Caro).
const fixtures = setupCoupleFixtures(2);
const minor = (pesos: bigint) => pesos * 100n;
const json = (value: unknown) => JSON.stringify(value, (_k, v: unknown) => (typeof v === "bigint" ? `${v}n` : v));
async function account(c: SupabaseClient, context: "me" | "us", name: string, pesos: bigint, date: string) {
  return createNetWorthItem(c, { idempotencyKey: randomUUID(), context, itemClass: "account", itemType: "savings", name, availability: "on_demand",
    firstSnapshot: { amountMinor: minor(pesos), asOfDate: date } });
}
async function goal(c: SupabaseClient, context: "me" | "us", name: string) {
  return ((await rpc(c, "create_goal", { p_idempotency_key: randomUUID(), p_context: context, p_name: name, p_goal_type: "other",
    p_target_minor: minor(5_000_000n).toString(), p_target_month: null })) as { id: string }).id;
}
async function rawMonth(c: SupabaseClient, context: "me" | "us", month: string) {
  const r = await c.rpc("cash_flow_month", { p_context: context, p_month: month });
  expect(r.error).toBeNull();
  return JSON.stringify(r.data);
}

describe("011 · F9 y SC-003: Flujo no se filtra ni cambia ninguna cifra", () => {
  let a: PsqlClient, b: PsqlClient;
  beforeAll(async () => { a = await new PsqlClient("A").open(); b = await new PsqlClient("B").open(); });
  afterAll(async () => { await Promise.all([a, b].filter(Boolean).map((c) => c.close())); });

  it("Nosotros idéntico byte a byte con y sin lo de Yo; lo privado no se ve; las cifras de Juntia no cambian", async () => {
    const p = await fixtures.couple();
    const caro = (await fixtures.accounts()).sara;
    const today = todayInBogota();
    const month = `${today.slice(0, 7)}-01`;
    // El dataset de Juntia: movimientos privados y de la pareja, un ingreso, un presupuesto, una meta de Nosotros, una
    // recurrencia compartida, el ingreso condicional privado de Sara, un crédito de Nosotros y cuentas de los dos contextos.
    await rpc(p.sara.client, "create_transaction", { p_idempotency_key: randomUUID(), p_type: "expense", p_amount_minor: "4500000", p_category_id: "market",
      p_transaction_date: today, p_description: "Mercado secreto de Sara" });
    await rpc(p.sara.client, "create_shared_expense", expense(p, { p_amount_minor: "1000000", p_transaction_date: today, p_description: "Cena de los dos",
      p_parts: { [p.sara.id]: "500000", [p.tomas.id]: "500000" } }));
    await rpc(p.tomas.client, "create_transaction", { p_idempotency_key: randomUUID(), p_type: "income", p_amount_minor: "90000000", p_category_id: "income",
      p_transaction_date: today, p_description: null });
    await rpc(p.sara.client, "create_budget", { p_idempotency_key: randomUUID(), p_context: "me", p_category_id: "market", p_limit_minor: "50000000" });
    const usGoal = seedGoal(p, false, "2000000", "3000000").id;
    await rpc(p.sara.client, "create_recurring_rule", { p_idempotency_key: randomUUID(), p_kind: "expense", p_context: "us", p_goal_id: null, p_unit: "day",
      p_interval: 1, p_start_date: today, p_day: null, p_end_date: null, p_occurrence_count: 3,
      p_version: { name: "Internet", amount_kind: "fixed", amount_minor: "8000000", category_id: "services", payer_user_id: p.sara.id, split_mode: "equal",
        parts: { [p.sara.id]: "4000000", [p.tomas.id]: "4000000" } } });
    await rpc(p.sara.client, "create_recurring_rule", { p_idempotency_key: randomUUID(), p_kind: "income", p_context: "me", p_goal_id: null, p_unit: "day",
      p_interval: 1, p_start_date: today, p_day: null, p_end_date: null, p_occurrence_count: 1,
      p_version: { name: "Bono", amount_kind: "unknown", income_type: "extraordinary", certainty: "conditional", condition_text: "Si firman la renovación" } });
    await createCredit(p.sara.client, { idempotencyKey: randomUUID(), context: "us", name: "Hipoteca", startKind: P4_CREDIT.startKind, startDate: P4_CREDIT.startDate,
      principalMinor: minor(P4_CREDIT.principal), rateEaMillionths: P4_CREDIT.rateEaMillionths, installmentMinor: minor(P4_CREDIT.installment),
      termMonths: P4_CREDIT.termMonths, firstDueDate: P4_CREDIT.firstDueDate, payDay: P4_CREDIT.payDay });
    const usAccount = await account(p.tomas.client, "us", "Ahorros de los dos", 6_000_000n, today);
    const saraAccount = await account(p.sara.client, "me", "Cuenta de Sara", 2_000_000n, today);
    const tomasAccount = await account(p.tomas.client, "me", "Cuenta de Tomás", 1_500_000n, today);
    const saraGoal = await goal(p.sara.client, "me", "Fondo de Sara");
    const tomasGoal = await goal(p.tomas.client, "me", "Fondo de Tomás");

    const people = [p.sara.client, p.tomas.client];
    // Una lectura a la vez: ocho distribution_screen en paralelo superan el statement_timeout de authenticated en juntia-dev
    // (Nano), y lo que se compara es el resultado, no la concurrencia.
    const each = async <T>(make: (c: SupabaseClient, context: "me" | "us") => Promise<T>) => {
      const out: T[] = [];
      for (const c of people) for (const context of ["me", "us"] as const) out.push(await make(c, context));
      return json(out);
    };
    const juntia = async () => ({
      figures: await figuresSnapshot([[p.sara.id, a], [p.tomas.id, b]]),
      distribution: await each((c, context) => distributionScreen(c, { context, month })),
      credits: await each((c, context) => creditsScreen(c, { context })),
      netWorth: await each((c, context) => netWorthScreen(c, { context })),
      recurrences: await each(async (c, context) => context === "me" ? (await c.rpc("recurring_occurrences_between", { p_from: month, p_to: today, p_context: "any" })).data : null),
    });
    const before = await juntia();
    // La declaración vigente de Nosotros la hace Sara (F191-01): su autor viaja como me/partner, desde quien lee.
    const usEssential = await declareEssentialExpense(p.sara.client, { idempotencyKey: randomUUID(), context: "us", amountMinor: minor(3_500_000n), expectedCurrentId: null });
    const usWithout = { sara: await rawMonth(p.sara.client, "us", month), tomas: await rawMonth(p.tomas.client, "us", month) };
    // Lo descriptivo de Nosotros está en lo que se compara byte a byte.
    const usOf = (raw: string) => JSON.parse(raw) as {
      movements: { description: string | null; category_id: string; payer: string | null; split_mode: string | null }[];
      goals: { id: string; name: string; status: string }[]; essential: { id: string; author: string }[];
    };
    for (const [raw, payer, author] of [[usWithout.sara, "me", "me"], [usWithout.tomas, "partner", "partner"]] as const) {
      const us = usOf(raw);
      expect(us.movements.map((m) => [m.description, m.category_id, m.payer, m.split_mode])).toEqual([["Cena de los dos", "transport", payer, "equal"]]);
      expect(us.goals.map((g) => [g.id, g.name, g.status])).toEqual([[usGoal, "Meta sintética", "active"]]);
      expect(us.essential.map((d) => [d.id, d.author])).toEqual([[usEssential.declarationId, author]]);
    }

    // 1. F9 · lo de Yo de cada uno: un vínculo y una declaración. Nosotros no cambia ni un byte para ninguno de los dos.
    await linkGoalToAccount(p.sara.client, { idempotencyKey: randomUUID(), goalId: saraGoal, itemId: saraAccount.itemId, expectedVersion: null });
    await linkGoalToAccount(p.tomas.client, { idempotencyKey: randomUUID(), goalId: tomasGoal, itemId: tomasAccount.itemId, expectedVersion: null });
    const saraEssential = await declareEssentialExpense(p.sara.client, { idempotencyKey: randomUUID(), context: "me", amountMinor: minor(1_900_000n), expectedCurrentId: null });
    await declareEssentialExpense(p.tomas.client, { idempotencyKey: randomUUID(), context: "me", amountMinor: minor(1_400_000n), expectedCurrentId: null });
    expect(await rawMonth(p.sara.client, "us", month), "Sara").toBe(usWithout.sara);
    expect(await rawMonth(p.tomas.client, "us", month), "Tomás").toBe(usWithout.tomas);

    // 2. Lo de Yo de Sara no aparece en ninguna lectura de Tomás ni de Caro.
    const saraMe = await rawMonth(p.sara.client, "me", month);
    const SARA_SECRETS = [saraGoal, saraAccount.itemId, saraEssential.declarationId, "Si firman la renovación", "Mercado secreto de Sara", "Fondo de Sara"];
    for (const secret of SARA_SECRETS) expect(saraMe).toContain(secret);
    for (const [who, c, contexts] of [["Tomás", p.tomas.client, ["me", "us"]], ["Caro", caro.client, ["me"]]] as const) {
      for (const context of contexts) {
        const read = await rawMonth(c, context, month);
        for (const secret of [...SARA_SECRETS, "190000000"]) {
          expect(read, `${who} ${context}`).not.toContain(secret);
        }
      }
    }
    //    Caro sin pareja en `us`: el mismo error que un contexto inexistente (FR-070).
    const caroUs = await caro.client.rpc("cash_flow_month", { p_context: "us", p_month: month });
    const bogus = await caro.client.rpc("cash_flow_month", { p_context: "los dos", p_month: month });
    expect(caroUs.error?.code).toBe("JT904");
    expect([caroUs.error?.code, caroUs.error?.message, caroUs.error?.details]).toEqual([bogus.error?.code, bogus.error?.message, bogus.error?.details]);

    // 3. Lo de Nosotros (el vínculo de la meta compartida y la declaración de la pareja) y la lectura de Flujo en los dos
    //    contextos: las cifras de Juntia no cambian.
    await linkGoalToAccount(p.sara.client, { idempotencyKey: randomUUID(), goalId: usGoal, itemId: usAccount.itemId, expectedVersion: null });
    await declareEssentialExpense(p.tomas.client, { idempotencyKey: randomUUID(), context: "us", amountMinor: minor(4_000_000n), expectedCurrentId: usEssential.declarationId });
    expect(await juntia(), "con vínculos y declaraciones").toEqual(before);
    for (const c of people) for (const context of ["me", "us"] as const) await cashFlowOverview(c, { context, month: today.slice(0, 7) });
    expect(await juntia(), "después de leer Flujo").toEqual(before);
  }, CASE_TIMEOUT);
});
