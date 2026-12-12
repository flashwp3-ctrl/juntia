// 010 · T013 · El patrimonio no cambia ninguna cifra de Juntia ni revela lo privado (V3, V4; SC-002, SC-003; P7, P9; R10;
// FR-031, FR-036, FR-060 a FR-065, FR-080 a FR-083). Con la pareja de P5 (Sara hace de Ana, Tomás de Beto) y una tercera
// persona sola (Caro):
// 1. las lecturas de Nosotros, por cada persona, son idénticas byte a byte con y sin los elementos de Yo de P1 y P8;
// 2. lo de Yo de Sara no se ve: cero elementos, el detalle da el mismo error que lo inexistente y vincular un crédito
//    privado de Sara da el mismo error que un crédito inexistente, sin escribir ni auditar;
// 3. los avisos de Tomás (doble conteo y saldo con la constructora) no se alimentan de lo privado de Sara;
// 4. con y sin patrimonio, las cifras de SC-001 (Inicio, Actividad, Balance, presupuestos, Análisis, Metas y DEC-G04), la
//    distribución y los créditos dan EXACTAMENTE lo mismo, persona por persona.
// Todo ficticio.
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { todayInBogota } from "../../src/domain/transactions";
import { createCredit, creditsScreen, setCreditShares } from "../../src/lib/db/credits";
import { distributionScreen } from "../../src/lib/db/distribution";
import {
  createNetWorthItem, linkCreditToItem, netWorthDraftWarnings, netWorthItemDetail, netWorthOverview, netWorthScreen, netWorthWarningInputs,
  setNetWorthItemShares,
} from "../../src/lib/db/net-worth";
import { P1, P4, P4_CREDIT, P5, P7, P8, P8B } from "../fixtures/net-worth/cases";
import { expense, rpc, setupCoupleFixtures } from "./support/couple";
import { seedGoal } from "./support/planning";
import { PsqlClient } from "./support/psql-client";
import { figuresSnapshot } from "./support/sc001";
import { runnerSql } from "./support/sql";

const CASE_TIMEOUT = 150_000;
// Dos parejas reservadas: la primera es Sara y Tomás; de la segunda solo se usa una persona, sin pareja (Caro).
const fixtures = setupCoupleFixtures(2);
const minor = (pesos: bigint) => pesos * 100n;
const daysAgo = (days: number) => runnerSql(`select ((now() at time zone 'America/Bogota')::date-${days})::text`);
const json = (value: unknown) => JSON.stringify(value, (_k, v: unknown) => (typeof v === "bigint" ? `${v}n` : v));
const versionOf = (itemId: string) => Number(runnerSql(`select version from juntia_data.net_worth_items where id='${itemId}'`));
const auditOf = (ids: readonly string[]) => runnerSql(`select count(*) from juntia_data.audit_events where actor_user_id in(${ids.map((id) => `'${id}'`).join(",")})`);
const creditInput = (name: string) => ({
  name, startKind: P4_CREDIT.startKind, startDate: P4_CREDIT.startDate, principalMinor: minor(P4_CREDIT.principal),
  rateEaMillionths: P4_CREDIT.rateEaMillionths, installmentMinor: minor(P4_CREDIT.installment), termMonths: P4_CREDIT.termMonths,
  firstDueDate: P4_CREDIT.firstDueDate, payDay: P4_CREDIT.payDay,
});
async function item(c: SupabaseClient, context: "me" | "us", itemClass: "account" | "asset" | "liability", itemType: string, name: string, amount: bigint,
  extra: { finalPriceMinor?: bigint } = {}) {
  return createNetWorthItem(c, {
    idempotencyKey: randomUUID(), context, itemClass, itemType: itemType as never, name,
    availability: itemClass !== "account" ? null : itemType === "cdt" ? "term" : "on_demand",
    firstSnapshot: { amountMinor: minor(amount), asOfDate: daysAgo(3) }, ...extra,
  });
}
/** Las lecturas de Nosotros de una persona, crudas (la RPC) y por el adaptador (con los créditos). */
async function usReads(c: SupabaseClient) {
  const raw = await c.rpc("net_worth_screen", { p_context: "us" });
  expect(raw.error).toBeNull();
  return { raw: JSON.stringify(raw.data), overview: json(await netWorthOverview(c, { context: "us" })) };
}

describe("010 · P9 y SC-003: el patrimonio no se filtra ni cambia ninguna cifra", () => {
  let a: PsqlClient, b: PsqlClient;
  beforeAll(async () => { a = await new PsqlClient("A").open(); b = await new PsqlClient("B").open(); });
  afterAll(async () => { await Promise.all([a, b].filter(Boolean).map((c) => c.close())); });

  it("Nosotros idéntico byte a byte con y sin Yo; lo privado no se ve ni se vincula; cifras de SC-001 iguales (P7)", async () => {
    const p = await fixtures.couple();
    const caro = (await fixtures.accounts()).sara;
    const today = todayInBogota();
    const month = `${today.slice(0, 7)}-01`;
    // El dataset de Juntia: un gasto privado, uno de la pareja, un ingreso, un presupuesto y una meta de Nosotros (P7).
    await rpc(p.sara.client, "create_transaction", { p_idempotency_key: randomUUID(), p_type: "expense", p_amount_minor: "4500000", p_category_id: "market",
      p_transaction_date: today, p_description: "Mercado" });
    await rpc(p.sara.client, "create_shared_expense", expense(p, { p_amount_minor: "1000000", p_transaction_date: today,
      p_parts: { [p.sara.id]: "500000", [p.tomas.id]: "500000" } }));
    await rpc(p.tomas.client, "create_transaction", { p_idempotency_key: randomUUID(), p_type: "income", p_amount_minor: "90000000", p_category_id: "income",
      p_transaction_date: today, p_description: null });
    await rpc(p.sara.client, "create_budget", { p_idempotency_key: randomUUID(), p_context: "me", p_category_id: "market", p_limit_minor: "50000000" });
    seedGoal(p, false, minor(P7.goalBalance / 2n).toString(), minor(P7.goalBalance / 2n).toString());
    // Los créditos de la 009: el de Nosotros de P5 y el privado de Sara, «Crédito carro».
    const usCredit = await createCredit(p.sara.client, { idempotencyKey: randomUUID(), context: "us", ...creditInput("Hipoteca del apartamento") });
    await setCreditShares(p.sara.client, { idempotencyKey: randomUUID(), creditId: usCredit.creditId, expectedVersion: 1,
      shares: { [p.sara.id]: P5.credit.ana, [p.tomas.id]: P5.credit.beto } });
    const saraCar = await createCredit(p.sara.client, { idempotencyKey: randomUUID(), context: "me", ...creditInput("Crédito carro") });
    const juntia = async () => ({
      figures: await figuresSnapshot([[p.sara.id, a], [p.tomas.id, b]]),
      distribution: await Promise.all([p.sara.client, p.tomas.client].flatMap((c) =>
        (["me", "us"] as const).map((context) => distributionScreen(c, { context, month })))),
      credits: json(await Promise.all([p.sara.client, p.tomas.client].flatMap((c) => (["me", "us"] as const).map((context) => creditsScreen(c, { context }))))),
    });
    const withoutNetWorth = await juntia();

    // P5 en Nosotros, con el crédito vinculado al apartamento.
    const apartment = await item(p.sara.client, "us", "asset", "home", P4.items[0].name, P4.items[0].amount);
    const cdt = await item(p.tomas.client, "us", "account", "cdt", P4.items[1].name, P4.items[1].amount);
    const cash = await item(p.sara.client, "us", "account", "cash", P5.cash.name, P5.cash.amount);
    await linkCreditToItem(p.sara.client, { idempotencyKey: randomUUID(), itemId: apartment.itemId, expectedVersion: 1, creditId: usCredit.creditId });
    for (const [created, row] of [[apartment, P5.rows[0]], [cdt, P5.rows[1]], [cash, P5.rows[2]]] as const) {
      await setNetWorthItemShares(p.tomas.client, { idempotencyKey: randomUUID(), itemId: created.itemId, expectedVersion: versionOf(created.itemId),
        shares: { [p.sara.id]: row.ana, [p.tomas.id]: row.beto } });
    }
    // P7: la meta de Nosotros no suma.
    expect((await netWorthOverview(p.sara.client, { context: "us" })).totals.assets).toBe(P5.us.assets);
    const usWithout = { sara: await usReads(p.sara.client), tomas: await usReads(p.tomas.client) };

    // 1. Los elementos de Yo de P1 (Sara) y P8/P8b (Tomás): Nosotros no cambia ni un byte para ninguno de los dos.
    for (const x of P1.items) if (x.amount !== null) await item(p.sara.client, "me", "account", x.itemType, x.name, x.amount);
    const offPlan = await item(p.sara.client, "me", "asset", "off_plan", P8.item.name, P8.item.amount, { finalPriceMinor: minor(P8.item.finalPrice) });
    await item(p.tomas.client, "me", "asset", "off_plan", P8.item.name, P8.item.amount, { finalPriceMinor: minor(P8.item.finalPrice) });
    await item(p.tomas.client, "me", "liability", P8B.liability.itemType, P8B.liability.name, P8B.liability.amount);
    expect(await usReads(p.sara.client), "Sara").toEqual(usWithout.sara);
    expect(await usReads(p.tomas.client), "Tomás").toEqual(usWithout.tomas);

    // 2. Tomás y Caro no leen nada de Yo de Sara; el detalle da el mismo error que lo inexistente.
    const saraMe = await netWorthScreen(p.sara.client, { context: "me" });
    expect(saraMe.items).toHaveLength(P1.items.length);
    for (const reader of [p.tomas.client, caro.client]) {
      const me = await netWorthScreen(reader, { context: "me" });
      const visible = [...me.items, ...(me.sharedItems ?? [])].map((x) => x.id);
      for (const own of saraMe.items) expect(visible).not.toContain(own.id);
      expect(json(me)).not.toContain(offPlan.itemId);
      await expect(netWorthItemDetail(reader, { itemId: offPlan.itemId })).rejects.toMatchObject({ kind: "netWorthItemNotFound" });
      await expect(netWorthItemDetail(reader, { itemId: randomUUID() })).rejects.toMatchObject({ kind: "netWorthItemNotFound" });
      const raw = await reader.rpc("net_worth_item_detail", { p_item_id: offPlan.itemId });
      const missing = await reader.rpc("net_worth_item_detail", { p_item_id: randomUUID() });
      expect([raw.error?.code, raw.error?.message]).toEqual([missing.error?.code, missing.error?.message]);
    }
    expect((await netWorthScreen(caro.client, { context: "us" })).items).toEqual([]);
    //    Vincular el crédito privado de Sara a un bien propio de Caro: el mismo error que un crédito inexistente, sin escribir.
    const caroHome = await item(caro.client, "me", "asset", "home", "Casa", 100_000_000n);
    const before = [auditOf([caro.id, p.sara.id]), versionOf(caroHome.itemId)];
    const linkPrivate = await caro.client.rpc("link_credit_to_item", { p_idempotency_key: randomUUID(), p_item_id: caroHome.itemId, p_expected_version: 1, p_credit_id: saraCar.creditId });
    const linkMissing = await caro.client.rpc("link_credit_to_item", { p_idempotency_key: randomUUID(), p_item_id: caroHome.itemId, p_expected_version: 1, p_credit_id: randomUUID() });
    expect(linkPrivate.error?.code).toBe("JT811");
    expect([linkPrivate.error?.code, linkPrivate.error?.message, linkPrivate.error?.details])
      .toEqual([linkMissing.error?.code, linkMissing.error?.message, linkMissing.error?.details]);
    await expect(linkCreditToItem(caro.client, { idempotencyKey: randomUUID(), itemId: caroHome.itemId, expectedVersion: 1, creditId: saraCar.creditId }))
      .rejects.toMatchObject({ kind: "netWorthCreditNotFound" });
    expect([auditOf([caro.id, p.sara.id]), versionOf(caroHome.itemId)]).toEqual(before);
    expect(runnerSql(`select count(*) from juntia_data.net_worth_credit_links where credit_id='${saraCar.creditId}'`)).toBe("0");

    // 3. Los avisos (R10): para Sara, su propio «Crédito carro» sí da el aviso de doble conteo (control); para Tomás, ni en
    //    Yo ni en Nosotros, y sus entradas no contienen el crédito ni el inmueble sobre planos de Sara.
    expect(await netWorthDraftWarnings(p.sara.client, { context: "me", name: "crédito  CARRO", itemClass: "liability" })).toContain("possibleDoubleCount");
    for (const context of ["me", "us"] as const) {
      const inputs = await netWorthWarningInputs(p.tomas.client, { context, name: "Crédito carro", itemClass: "liability" });
      expect(inputs.credits.map((x) => x.name)).not.toContain("Crédito carro");
      expect(json(inputs)).not.toContain(saraCar.creditId);
      const warnings = await netWorthDraftWarnings(p.tomas.client, { context, name: "Crédito carro", itemClass: "liability" });
      expect(warnings).not.toContain("possibleDoubleCount");
      if (context === "us") expect(warnings).not.toContain("offPlanBuilderBalance");
      await item(p.tomas.client, context, "liability", "other_liability", "Crédito carro", 1_000_000n);
    }
    // El inmueble sobre planos de Sara (Yo) no alimenta el aviso de FR-036 de Tomás en Nosotros; el de Tomás, en su Yo, sí.
    expect((await netWorthWarningInputs(p.tomas.client, { context: "us", name: "Saldo", itemClass: "liability" })).items.map((x) => x.itemType)).not.toContain("off_plan");
    expect(await netWorthDraftWarnings(p.tomas.client, { context: "me", name: "Saldo", itemClass: "liability" })).toContain("offPlanBuilderBalance");

    // 4. Con todo el patrimonio escrito, las cifras de Juntia no cambian.
    expect(await juntia(), "con patrimonio").toEqual(withoutNetWorth);
  }, CASE_TIMEOUT);
});
