// 009 · T012 · Créditos y deudas por el adaptador del servidor (src/lib/db/credits.ts) contra la base real (ADR-022 §3 a
// §5; FR-010, FR-025, FR-032, FR-034, FR-043). Crear desde el desembolso y desde un punto de partida; abonos «plazo» y
// «cuota», cambio de cuota y de seguros, ancla, anulación, edición con versión + 1 y estados; los rechazos por la tabla
// COMPLETA (abono con fecha pasada, anulación y edición que dejan un abono posterior por encima del saldo) y de FR-025; y
// la prueba negativa de llamada directa a la RPC con el cliente de una sesión real, sin la acción del servidor: la base
// rechaza sin escribir (F178-01). Cifras de los casos S1 a S8 (src/domain/golden/credits.ts). Todo ficticio.
import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { buildSchedule, creditBalanceAt } from "../../src/domain/credits";
import {
  archiveCredit, createCredit, creditDetail, creditEvents, creditTerms, creditsScreen, recordCreditEvent, updateCredit, voidCreditEvent,
  type CreditTermsInput,
} from "../../src/lib/db/credits";
import { caseDayAfterDue, FULL_TABLE, S1, S3, S5 } from "../fixtures/credits/cases";
import { setupCoupleFixtures } from "./support/couple";
import { runnerSql } from "./support/sql";

const CASE_TIMEOUT = 60_000;
const fixtures = setupCoupleFixtures();
const minor = (pesos: bigint) => pesos * 100n;
const s1 = (patch: Partial<CreditTermsInput> = {}): CreditTermsInput => ({
  name: "Hipoteca", startKind: "disbursement", startDate: "2010-01-10", principalMinor: minor(S1.principal), rateEaMillionths: 108_000,
  installmentMinor: minor(S1.installment), termMonths: S1.termMonths, firstDueDate: "2010-02-10", payDay: 10, ...patch,
});
/** Lo escrito de un crédito, leído por el runner: versión, eventos (con los anulados), auditoría y estado. */
const footprint = (id: string) => runnerSql(`select jsonb_build_object('version',c.version,'status',c.status,
  'events',(select count(*) from juntia_data.credit_events e where e.credit_id=c.id),
  'voided',(select count(*) from juntia_data.credit_events e where e.credit_id=c.id and e.voided_at is not null),
  'audit',(select count(*) from juntia_data.audit_events a where a.entity_id=c.id or a."after"->>'credit_id'=c.id::text))::text
  from juntia_data.credits c where c.id='${id}'`);

describe("009 · crear y leer", () => {
  it("desde el desembolso (S1) y desde un punto de partida (S5); la tasa mensual vuelve como bigint exacto", async () => {
    const { sara } = await fixtures.accounts();
    const a = await createCredit(sara.client, { idempotencyKey: randomUUID(), context: "me", ...s1() });
    expect(a).toMatchObject({ status: "ok", version: 1, creditStatus: "active" });
    const b = await createCredit(sara.client, {
      idempotencyKey: randomUUID(), context: "me", ...s1({ name: "Libre inversión", startKind: "anchor", principalMinor: minor(S5.balance),
        installmentMinor: minor(S5.installment), termMonths: S5.remaining }),
    });
    const detail = await creditDetail(sara.client, { creditId: a.creditId });
    expect(detail.credit.rateMonthlyE18).toBe(8_583_006_947_708_344n);
    expect(typeof detail.credit.rateMonthlyE18).toBe("bigint");
    expect(detail.credit.principalMinor).toBe(minor(S1.principal));
    const screen = await creditsScreen(sara.client, { context: "me" });
    expect(screen.credits.map((c) => c.id).sort()).toEqual([a.creditId, b.creditId].sort());
    const s5 = screen.credits.find((c) => c.id === b.creditId)!;
    expect(buildSchedule(creditTerms(s5), creditEvents(s5.events)).rows.filter((r) => r.kind === "installment")).toHaveLength(S5.remaining);
  }, CASE_TIMEOUT);

  // Revisión del PR #180: este rechazo lo detiene la acción antes de llamar (la tabla en TypeScript); el de la base, con
  // llamadas directas, está en «llamada directa a la RPC» (abajo) y en 18_credits.
  it("un rechazo de FR-025 al crear, detenido por la acción, sin escribir nada", async () => {
    const { sara } = await fixtures.accounts();
    await expect(createCredit(sara.client, { idempotencyKey: randomUUID(), context: "me", ...s1({ installmentMinor: minor(815_386n) }) }))
      .rejects.toMatchObject({ kind: "creditInstallmentBelowInterest" });
    await expect(createCredit(sara.client, { idempotencyKey: randomUUID(), context: "me", ...s1(), insuranceMinor: minor(S1.installment + 1n) }))
      .rejects.toMatchObject({ kind: "creditInsuranceExceedsInstallment" });
    expect(runnerSql(`select count(*) from juntia_data.credits where owner_user_id='${sara.id}'`)).toBe("0");
  }, CASE_TIMEOUT);
});

describe("009 · vínculo con una recurrencia (FR-052)", () => {
  it("eliminar la recurrencia vinculada deja el crédito sin vínculo, sin tocar su versión (on delete set null)", async () => {
    const { sara } = await fixtures.accounts();
    const start = runnerSql("select (current_date+20)::text");
    const created = await sara.client.rpc("create_recurring_rule", { p_idempotency_key: randomUUID(), p_kind: "expense", p_context: "me", p_goal_id: null,
      p_unit: "day", p_interval: 1, p_start_date: start, p_day: null, p_end_date: null, p_occurrence_count: null,
      p_version: { name: "Cuota de la hipoteca", amount_kind: "fixed", amount_minor: "103835800", category_id: "services" } });
    expect(created.error).toBeNull();
    const ruleId = (created.data as { rule_id: string }).rule_id;
    const { creditId } = await createCredit(sara.client, { idempotencyKey: randomUUID(), context: "me", ...s1({ recurringRuleId: ruleId }) });
    expect((await creditDetail(sara.client, { creditId })).credit.recurringRuleId).toBe(ruleId);
    // Sin historia (empieza en el futuro): la recurrencia se borra de verdad.
    const deleted = await sara.client.rpc("delete_recurring_rule", { p_idempotency_key: randomUUID(), p_rule_id: ruleId, p_expected_version: 1, p_expected_cancellations: [] });
    expect(deleted.error).toBeNull();
    expect(runnerSql(`select count(*) from juntia_data.recurring_rules where id='${ruleId}'`)).toBe("0");
    const detail = await creditDetail(sara.client, { creditId });
    expect(detail.credit).toMatchObject({ recurringRuleId: null, version: 1, status: "active" });
    expect(detail.recurring).toBeNull();
  }, CASE_TIMEOUT);

  it("C1: omitir el seguro y el vínculo en la RPC los conserva; el adaptador quita el vínculo con su señal", async () => {
    const { sara } = await fixtures.accounts();
    const start = runnerSql("select (current_date+20)::text");
    const created = await sara.client.rpc("create_recurring_rule", { p_idempotency_key: randomUUID(), p_kind: "expense", p_context: "me", p_goal_id: null,
      p_unit: "day", p_interval: 1, p_start_date: start, p_day: null, p_end_date: null, p_occurrence_count: null,
      p_version: { name: "Cuota del crédito", amount_kind: "fixed", amount_minor: "103835800", category_id: "services" } });
    expect(created.error).toBeNull();
    const ruleId = (created.data as { rule_id: string }).rule_id;
    const insuranceMinor = minor(85_000n), installmentMinor = minor(S1.installment + 85_000n);
    const { creditId } = await createCredit(sara.client, { idempotencyKey: randomUUID(), context: "me", ...s1({ recurringRuleId: ruleId, insuranceMinor, installmentMinor }) });
    // La RPC directa, sin los dos campos: antes guardaba 0 y quitaba el vínculo.
    const omitted = await sara.client.rpc("update_credit", { p_idempotency_key: randomUUID(), p_credit_id: creditId, p_expected_version: 1, p_name: "Hipoteca",
      p_legal_holder: null, p_start_kind: "disbursement", p_start_date: "2010-01-10", p_principal_minor: minor(S1.principal).toString(), p_rate_ea_millionths: 108000,
      p_rate_monthly_e18: "8583006947708344", p_installment_minor: installmentMinor.toString(), p_term_months: S1.termMonths, p_first_due_date: "2010-02-10", p_pay_day: 10 });
    expect(omitted.error).toBeNull();
    expect((await creditDetail(sara.client, { creditId })).credit).toMatchObject({ version: 2, insuranceMinor, recurringRuleId: ruleId });
    // El adaptador con el estado completo: vínculo nulo → p_clear_recurring_rule; el seguro viaja como valor.
    const unlinked = await updateCredit(sara.client, { idempotencyKey: randomUUID(), creditId, expectedVersion: 2, ...s1({ installmentMinor }), insuranceMinor, recurringRuleId: null });
    expect(unlinked.version).toBe(3);
    expect((await creditDetail(sara.client, { creditId })).credit).toMatchObject({ version: 3, insuranceMinor, recurringRuleId: null });
  }, CASE_TIMEOUT);
});

describe("009 · eventos, versión y estados", () => {
  it("abono «cuota» (S3), cambio de cuota y de seguros, ancla, anulación, edición y archivo, cada uno con versión + 1", async () => {
    const { sara } = await fixtures.accounts();
    const { creditId } = await createCredit(sara.client, { idempotencyKey: randomUUID(), context: "me", ...s1() });
    let version = 1;
    const record = async (event: Parameters<typeof recordCreditEvent>[1]["event"]) => {
      const r = await recordCreditEvent(sara.client, { idempotencyKey: randomUUID(), creditId, expectedVersion: version, event });
      expect(r.version).toBe(++version);
      return r;
    };
    await record({ kind: "prepayment", effectiveDate: caseDayAfterDue(24), amountMinor: minor(S3.prepayment.amount), mode: "installment" });
    let detail = await creditDetail(sara.client, { creditId });
    const s3 = buildSchedule(creditTerms(detail.credit), creditEvents(detail.events));
    expect(s3.finalInstallment).toBe(S3.newInstallment);
    await record({ kind: "insurance", effectiveDate: caseDayAfterDue(30), amountMinor: minor(20_000n) });
    await record({ kind: "installment", effectiveDate: caseDayAfterDue(30), amountMinor: minor(S3.newInstallment + 20_000n) });
    await record({ kind: "statement", effectiveDate: caseDayAfterDue(36), amountMinor: minor(80_000_000n), isAnchor: true, remainingMonths: 140 });
    detail = await creditDetail(sara.client, { creditId });
    const insurance = detail.events.find((e) => e.kind === "insurance")!;
    const voided = await voidCreditEvent(sara.client, { idempotencyKey: randomUUID(), creditId, expectedVersion: version, eventId: insurance.id });
    expect(voided.version).toBe(++version);
    const edited = await updateCredit(sara.client, { idempotencyKey: randomUUID(), creditId, expectedVersion: version, ...s1({ name: "Hipoteca de la casa" }), insuranceMinor: 0n, recurringRuleId: null });
    expect(edited.version).toBe(++version);
    const archived = await archiveCredit(sara.client, { idempotencyKey: randomUUID(), creditId, expectedVersion: version });
    expect(archived).toMatchObject({ version: ++version, creditStatus: "archived" });
    await expect(recordCreditEvent(sara.client, { idempotencyKey: randomUUID(), creditId, expectedVersion: version,
      event: { kind: "insurance", effectiveDate: "2010-01-10", amountMinor: 0n } })).rejects.toMatchObject({ kind: "creditArchived" });
    expect(JSON.parse(footprint(creditId))).toEqual({ version: 8, status: "archived", events: 4, voided: 1, audit: 8 });
  }, CASE_TIMEOUT);

  it("el abono por el saldo salda el crédito; anularlo lo devuelve a activo; una versión vieja da el conflicto con la actual", async () => {
    const { sara } = await fixtures.accounts();
    const { creditId } = await createCredit(sara.client, { idempotencyKey: randomUUID(), context: "me", ...s1() });
    const paid = await recordCreditEvent(sara.client, { idempotencyKey: randomUUID(), creditId, expectedVersion: 1,
      event: { kind: "prepayment", effectiveDate: caseDayAfterDue(FULL_TABLE.payoffAfterInstallment), amountMinor: minor(FULL_TABLE.payoffAmount), mode: "term" } });
    expect(paid).toMatchObject({ creditStatus: "paid", version: 2 });
    await expect(recordCreditEvent(sara.client, { idempotencyKey: randomUUID(), creditId, expectedVersion: 1,
      event: { kind: "insurance", effectiveDate: "2010-01-10", amountMinor: 0n } })).rejects.toMatchObject({ kind: "creditVersionConflict", detail: { currentVersion: 2 } });
    const back = await voidCreditEvent(sara.client, { idempotencyKey: randomUUID(), creditId, expectedVersion: 2, eventId: paid.eventId! });
    expect(back).toMatchObject({ creditStatus: "active", version: 3 });
  }, CASE_TIMEOUT);
});

describe("009 · la tabla completa (FR-034) y FR-025", () => {
  it("abono con fecha pasada, anulación y edición que dejan un abono posterior por encima del saldo: rechazados sin escribir", async () => {
    const { sara } = await fixtures.accounts();
    const { creditId } = await createCredit(sara.client, { idempotencyKey: randomUUID(), context: "me", ...s1() });
    // Un extracto ancla tras la cuota 20, $2.000.000 por encima de lo calculado, y tras la 30 el abono que salda.
    const terms = creditTerms((await creditDetail(sara.client, { creditId })).credit);
    const calculated = creditBalanceAt(terms, [], caseDayAfterDue(20)).balance;
    await recordCreditEvent(sara.client, { idempotencyKey: randomUUID(), creditId, expectedVersion: 1,
      event: { kind: "statement", effectiveDate: caseDayAfterDue(20), amountMinor: minor(calculated + 2_000_000n), isAnchor: true, remainingMonths: 160 } });
    let detail = await creditDetail(sara.client, { creditId });
    const due = creditBalanceAt(terms, creditEvents(detail.events), caseDayAfterDue(30)).balance;
    await recordCreditEvent(sara.client, { idempotencyKey: randomUUID(), creditId, expectedVersion: 2,
      event: { kind: "prepayment", effectiveDate: caseDayAfterDue(30), amountMinor: minor(due), mode: "term" } });
    detail = await creditDetail(sara.client, { creditId });
    expect(detail.credit.status).toBe("paid");
    const before = footprint(creditId);
    // Abono con fecha pasada (entre el ancla y el pago), anulación del ancla y una cuota mayor: cada uno baja el saldo de
    // la cuota 30 por debajo del abono que saldó.
    await expect(recordCreditEvent(sara.client, { idempotencyKey: randomUUID(), creditId, expectedVersion: 3,
      event: { kind: "prepayment", effectiveDate: caseDayAfterDue(24), amountMinor: minor(1_000_000n), mode: "term" } }))
      .rejects.toMatchObject({ kind: "creditPrepaymentExceedsBalance" });
    const anchor = detail.events.find((e) => e.kind === "statement")!;
    await expect(voidCreditEvent(sara.client, { idempotencyKey: randomUUID(), creditId, expectedVersion: 3, eventId: anchor.id }))
      .rejects.toMatchObject({ kind: "creditPrepaymentExceedsBalance" });
    await expect(updateCredit(sara.client, { idempotencyKey: randomUUID(), creditId, expectedVersion: 3, ...s1({ installmentMinor: minor(1_100_000n) }), insuranceMinor: 0n, recurringRuleId: null }))
      .rejects.toMatchObject({ kind: "creditPrepaymentExceedsBalance" });
    // FR-025 en los eventos de cuota y de seguros.
    await expect(recordCreditEvent(sara.client, { idempotencyKey: randomUUID(), creditId, expectedVersion: 3,
      event: { kind: "installment", effectiveDate: caseDayAfterDue(25), amountMinor: minor(500_000n) } })).rejects.toMatchObject({ kind: "creditInstallmentBelowInterest" });
    await expect(recordCreditEvent(sara.client, { idempotencyKey: randomUUID(), creditId, expectedVersion: 3,
      event: { kind: "insurance", effectiveDate: caseDayAfterDue(25), amountMinor: minor(S1.installment + 1n) } })).rejects.toMatchObject({ kind: "creditInsuranceExceedsInstallment" });
    // Un evento nuevo antes del último ancla.
    await expect(recordCreditEvent(sara.client, { idempotencyKey: randomUUID(), creditId, expectedVersion: 3,
      event: { kind: "insurance", effectiveDate: caseDayAfterDue(12), amountMinor: 0n } })).rejects.toMatchObject({ kind: "creditEventBeforeAnchor" });
    expect(footprint(creditId)).toBe(before);
  }, CASE_TIMEOUT);

  it("llamada directa a la RPC con la sesión real, sin la acción: la base recalcula la tabla y rechaza sin escribir (F178-01)", async () => {
    const { sara } = await fixtures.accounts();
    const { creditId } = await createCredit(sara.client, { idempotencyKey: randomUUID(), context: "me", ...s1() });
    await recordCreditEvent(sara.client, { idempotencyKey: randomUUID(), creditId, expectedVersion: 1,
      event: { kind: "prepayment", effectiveDate: caseDayAfterDue(FULL_TABLE.payoffAfterInstallment), amountMinor: minor(FULL_TABLE.payoffAmount), mode: "term" } });
    const before = footprint(creditId);
    const direct = (args: Record<string, unknown>) => sara.client.rpc("credit_record_event", {
      p_idempotency_key: randomUUID(), p_credit_id: creditId, p_expected_version: 2, p_prepayment_mode: null, p_is_anchor: null, p_remaining_months: null, ...args,
    });
    const backdated = await direct({ p_kind: "prepayment", p_effective_date: caseDayAfterDue(FULL_TABLE.backdated.afterInstallment),
      p_amount_minor: minor(FULL_TABLE.backdated.amount).toString(), p_prepayment_mode: "term" });
    expect(backdated.error?.code).toBe("JT705");
    const insurance = await direct({ p_kind: "insurance", p_effective_date: "2010-01-10", p_amount_minor: minor(S1.installment + 1n).toString() });
    expect(insurance.error?.code).toBe("JT707");
    const created = await sara.client.rpc("create_credit", {
      p_idempotency_key: randomUUID(), p_context: "me", p_name: "Directo", p_legal_holder: null, p_start_kind: "disbursement", p_start_date: "2010-01-10",
      p_principal_minor: "9500000000", p_rate_ea_millionths: 108000, p_rate_monthly_e18: "8583006947708345", p_installment_minor: "103835800",
      p_term_months: 180, p_first_due_date: "2010-02-10", p_pay_day: 10,
    });
    expect(created.error).toMatchObject({ code: "JT704", details: "rate_not_exact" });
    expect(footprint(creditId)).toBe(before);
    expect(runnerSql(`select count(*) from juntia_data.credits where name='Directo'`)).toBe("0");
  }, CASE_TIMEOUT);
});
