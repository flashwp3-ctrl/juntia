// 009 · T014 · Un crédito no es dinero de Juntia ni se filtra (V6; SC-003; ADR-022 §6 y §7; FR-070, FR-071). Con y sin
// créditos (de Yo y de Nosotros, con abonos, cambios de cuota y anclas), las cifras de SC-001 —Inicio, Actividad,
// Balance (`net_owed`), presupuestos, Análisis (`gasto_consumo`, `group_total`, `personal_consumption`,
// `total_destinado_neto`) y Metas— y la distribución de los dos contextos dan EXACTAMENTE lo mismo, persona por persona.
// Y lo privado del otro no se ve por el adaptador: la lista no lo nombra y el detalle da el mismo error que lo inexistente.
// Todo ficticio.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { todayInBogota } from "../../src/domain/transactions";
import { createCredit, creditDetail, creditsScreen, recordCreditEvent, type CreditTermsInput } from "../../src/lib/db/credits";
import { distributionScreen } from "../../src/lib/db/distribution";
import { caseDayAfterDue, S1 } from "../fixtures/credits/cases";
import { expense, rpc, setupCoupleFixtures } from "./support/couple";
import { PsqlClient } from "./support/psql-client";
import { figuresSnapshot } from "./support/sc001";

const CASE_TIMEOUT = 120_000;
const fixtures = setupCoupleFixtures();
const minor = (pesos: bigint) => pesos * 100n;
const S1_INPUT: CreditTermsInput = {
  name: "Hipoteca", startKind: "disbursement", startDate: "2010-01-10", principalMinor: minor(S1.principal), rateEaMillionths: 108_000,
  installmentMinor: minor(S1.installment), termMonths: S1.termMonths, firstDueDate: "2010-02-10", payDay: 10,
};

describe("009 · SC-003: un crédito no cambia ninguna cifra de Juntia", () => {
  let a: PsqlClient, b: PsqlClient;
  beforeAll(async () => { a = await new PsqlClient("A").open(); b = await new PsqlClient("B").open(); });
  afterAll(async () => { await Promise.all([a, b].filter(Boolean).map((c) => c.close())); });

  it("las cifras de SC-001 y la distribución, con y sin créditos, son idénticas; lo privado del otro no se ve", async () => {
    const p = await fixtures.couple();
    const today = todayInBogota();
    const month = `${today.slice(0, 7)}-01`;
    // El mismo dataset en las dos fotos: un gasto privado, uno de la pareja, un ingreso y un presupuesto.
    await rpc(p.sara.client, "create_transaction", { p_idempotency_key: randomUUID(), p_type: "expense", p_amount_minor: "4500000", p_category_id: "market",
      p_transaction_date: today, p_description: "Mercado" });
    await rpc(p.sara.client, "create_shared_expense", expense(p, { p_amount_minor: "1000000", p_transaction_date: today,
      p_parts: { [p.sara.id]: "500000", [p.tomas.id]: "500000" } }));
    await rpc(p.tomas.client, "create_transaction", { p_idempotency_key: randomUUID(), p_type: "income", p_amount_minor: "90000000", p_category_id: "income",
      p_transaction_date: today, p_description: null });
    await rpc(p.sara.client, "create_budget", { p_idempotency_key: randomUUID(), p_context: "me", p_category_id: "market", p_limit_minor: "50000000" });
    const snapshot = async () => ({
      figures: await figuresSnapshot([[p.sara.id, a], [p.tomas.id, b]]),
      distribution: await Promise.all([p.sara.client, p.tomas.client].flatMap((c) =>
        (["me", "us"] as const).map((context) => distributionScreen(c, { context, month })))),
    });
    const without = await snapshot();

    // Créditos de Yo de cada persona y uno de Nosotros, con eventos de las cuatro clases.
    const saraMe = await createCredit(p.sara.client, { idempotencyKey: randomUUID(), context: "me", ...S1_INPUT, name: "Hipoteca privada" });
    const tomasMe = await createCredit(p.tomas.client, { idempotencyKey: randomUUID(), context: "me", ...S1_INPUT, name: "Carro de Tomás" });
    const us = await createCredit(p.sara.client, { idempotencyKey: randomUUID(), context: "us", ...S1_INPUT, name: "Crédito de los dos",
      insuranceMinor: minor(85_000n), installmentMinor: minor(S1.installment + 85_000n) });
    await recordCreditEvent(p.sara.client, { idempotencyKey: randomUUID(), creditId: saraMe.creditId, expectedVersion: 1,
      event: { kind: "prepayment", effectiveDate: caseDayAfterDue(24), amountMinor: minor(4_000_000n), mode: "installment" } });
    await recordCreditEvent(p.tomas.client, { idempotencyKey: randomUUID(), creditId: us.creditId, expectedVersion: 1,
      event: { kind: "statement", effectiveDate: caseDayAfterDue(60), amountMinor: minor(80_000_000n), isAnchor: true, remainingMonths: 120 } });
    await recordCreditEvent(p.sara.client, { idempotencyKey: randomUUID(), creditId: us.creditId, expectedVersion: 2,
      event: { kind: "installment", effectiveDate: caseDayAfterDue(61), amountMinor: minor(1_200_000n) } });
    expect(await snapshot(), "con créditos").toEqual(without);

    // Lo privado del otro: ni en la lista ni en el detalle.
    const tomasScreen = await creditsScreen(p.tomas.client, { context: "me" });
    expect(tomasScreen.credits.map((c) => c.name)).toEqual(["Carro de Tomás"]);
    expect(tomasScreen.sharedCredits?.map((c) => c.name)).toEqual(["Crédito de los dos"]);
    expect(JSON.stringify(tomasScreen, (_k, v: unknown) => (typeof v === "bigint" ? v.toString() : v))).not.toContain("Hipoteca privada");
    await expect(creditDetail(p.tomas.client, { creditId: saraMe.creditId })).rejects.toMatchObject({ kind: "creditNotFound" });
    await expect(creditDetail(p.tomas.client, { creditId: randomUUID() })).rejects.toMatchObject({ kind: "creditNotFound" });
    await expect(recordCreditEvent(p.tomas.client, { idempotencyKey: randomUUID(), creditId: saraMe.creditId, expectedVersion: 2,
      event: { kind: "insurance", effectiveDate: "2010-01-10", amountMinor: 0n } })).rejects.toMatchObject({ kind: "creditNotFound" });
    // Revisión del PR #180: el rechazo de arriba lo da credit_detail dentro de la acción. Aquí, la RPC misma, llamada
    // directamente con la sesión de Tomás: las cinco escrituras sobre el Yo de Sara (la edición, también con las señales de quitar de C1) dan JT701 y no escriben.
    const key = { p_idempotency_key: randomUUID(), p_credit_id: saraMe.creditId, p_expected_version: 2 };
    const direct = await Promise.all([
      p.tomas.client.rpc("credit_record_event", { ...key, p_kind: "insurance", p_effective_date: "2010-01-10", p_amount_minor: "0",
        p_prepayment_mode: null, p_is_anchor: null, p_remaining_months: null }),
      p.tomas.client.rpc("update_credit", { ...key, p_idempotency_key: randomUUID(), p_name: "Intruso", p_legal_holder: null, p_start_kind: "disbursement",
        p_start_date: "2010-01-10", p_principal_minor: "9500000000", p_rate_ea_millionths: 108000, p_rate_monthly_e18: "8583006947708344",
        p_installment_minor: "103835800", p_term_months: 180, p_first_due_date: "2010-02-10", p_pay_day: 10 }),
      // C1: las señales de quitar el seguro y el vínculo tampoco alcanzan lo ajeno.
      p.tomas.client.rpc("update_credit", { ...key, p_idempotency_key: randomUUID(), p_name: "Hipoteca privada", p_legal_holder: null, p_start_kind: "disbursement",
        p_start_date: "2010-01-10", p_principal_minor: "9500000000", p_rate_ea_millionths: 108000, p_rate_monthly_e18: "8583006947708344",
        p_installment_minor: "103835800", p_term_months: 180, p_first_due_date: "2010-02-10", p_pay_day: 10, p_clear_insurance: true, p_clear_recurring_rule: true }),
      p.tomas.client.rpc("archive_credit", { ...key, p_idempotency_key: randomUUID() }),
      p.tomas.client.rpc("void_credit_event", { ...key, p_idempotency_key: randomUUID(), p_event_id: randomUUID() }),
      p.tomas.client.rpc("set_credit_shares", { ...key, p_idempotency_key: randomUUID(), p_shares: {} }),
    ]);
    expect(direct.map((r) => r.error?.code)).toEqual(["JT701", "JT701", "JT701", "JT701", "JT701", "JT701"]);
    expect((await creditDetail(p.sara.client, { creditId: saraMe.creditId })).credit).toMatchObject({ version: 2, name: "Hipoteca privada", status: "active" });
    const usScreen = await creditsScreen(p.sara.client, { context: "us" });
    expect(usScreen.credits.map((c) => c.id)).toEqual([us.creditId]);
    expect(usScreen.sharedCredits).toBeNull();
    expect(tomasMe.creditId).not.toBe(saraMe.creditId);
  }, CASE_TIMEOUT);
});
