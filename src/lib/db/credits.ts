// 009 · T011 · Adaptador de Créditos y deudas (ADR-022 §5 y §10; plan R5 y R6). Dos lecturas (`credits_screen`,
// `credit_detail`) y seis escrituras por sus envoltorios `public`. La base es la AUTORIDAD (F178-01): recalcula la tabla
// completa y rechaza sin escribir. Aquí el dominio valida antes SOLO para dar un buen mensaje, y nunca impide recuperar
// un resultado idempotente (F178-02): si la clave ya está completada, la acción no lee ni valida y deja que la RPC
// devuelva lo guardado (o JT008 si la carga es otra). Si la validación previa falla, vuelve a mirar la clave una vez
// (cierra la carrera con un envío duplicado que terminó entre medio) antes de dar el error.
// Transporte: importes en unidades menores como texto, y `rate_monthly_e18` también como texto (supera 2^53); aquí son
// `bigint`, nunca `number`. El dominio trabaja en pesos enteros: la frontera divide entre 100.
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  creditViolations, monthlyRateE18, SIMULATED_AT, type CreditEvent, type CreditTerms, type PrepaymentMode, type Violation,
} from "@/domain/credits";
import { todayInBogota } from "@/domain/transactions";
import { DbError, type DbErrorKind } from "./errors";
import { planningMoney } from "./planning";
import { withRetry } from "./retry";
import { requireClaims } from "./session";
import { writeStatus } from "./write-status";

export type CreditContext = "me" | "us";
export type CreditStatus = "active" | "paid" | "archived";
export type CreditEventKind = "prepayment" | "installment" | "insurance" | "statement";

/** Un crédito leído, con los importes en unidades menores. */
export type CreditRecord = Readonly<{
  id: string; context: CreditContext; name: string; legalHolder: string | null;
  startKind: "disbursement" | "anchor"; startDate: string; principalMinor: bigint; rateEaMillionths: number;
  /** La truncación exacta a 18 decimales, × 10^18 (ADR-022 §5). Nunca `number`. */
  rateMonthlyE18: bigint;
  installmentMinor: bigint;
  /** Seguros y cargos desde la cuota 1. */
  insuranceMinor: bigint;
  termMonths: number; firstDueDate: string; payDay: number; algorithmVersion: number;
  status: CreditStatus; recurringRuleId: string | null; version: number; createdAt: string; updatedAt: string;
}>;
export type CreditEventRecord = Readonly<{
  id: string; kind: CreditEventKind; effectiveDate: string; amountMinor: bigint; prepaymentMode: PrepaymentMode | null;
  isAnchor: boolean | null; remainingMonths: number | null; author: "me" | "partner"; createdAt: string; voidedAt: string | null;
}>;
export type CreditShareRecord = Readonly<{ person: "me" | "partner"; percent: number; joinOrder: number | null }>;
export type CreditListItem = CreditRecord & Readonly<{ events: readonly CreditEventRecord[]; shares: readonly CreditShareRecord[] | null }>;
export type CreditsScreen = Readonly<{
  context: CreditContext; today: string; credits: readonly CreditListItem[];
  /** Solo en `me`: los de Nosotros, aparte y rotulados; nunca sumados a los de Yo (ADR-022 §7). */
  sharedCredits: readonly CreditListItem[] | null;
}>;
export type CreditDetail = Readonly<{
  today: string; credit: CreditRecord;
  /** Con los anulados (historial). */
  events: readonly CreditEventRecord[]; shares: readonly CreditShareRecord[] | null;
  recurring: Readonly<{
    id: string; lifecycle: string; endDate: string | null; name: string | null; amountKind: string | null; amountMinor: bigint | null;
    paused: boolean; registered: readonly Readonly<{ position: number; plannedDate: string; transactionId: string; transactionDate: string; amountMinor: bigint }>[];
  }> | null;
}>;
/** `completed` es la respuesta idempotente: la pantalla la trata igual que `ok`. */
export type CreditWriteResult = Readonly<{
  status: "ok" | "completed"; creditId: string; version: number; creditStatus: CreditStatus; eventId?: string;
}>;

// ---------------------------------------------------------------------------------------------------------------------
// Transporte.
// ---------------------------------------------------------------------------------------------------------------------
type Json = Record<string, unknown>;
const DIGITS = /^[0-9]{1,19}$/;
function big(value: unknown): bigint {
  if (typeof value !== "string" || !DIGITS.test(value)) throw new DbError("unexpected");
  return BigInt(value);
}
const bigOrNull = (value: unknown) => (value === null || value === undefined ? null : big(value));
const str = (value: unknown) => {
  if (typeof value !== "string") throw new DbError("unexpected");
  return value;
};
const strOrNull = (value: unknown) => (value === null || value === undefined ? null : str(value));
const int = (value: unknown) => {
  if (typeof value !== "number" || !Number.isInteger(value)) throw new DbError("unexpected");
  return value;
};

function parseCredit(raw: Json): CreditRecord {
  return {
    id: str(raw.id), context: raw.context === "us" ? "us" : "me", name: str(raw.name), legalHolder: strOrNull(raw.legal_holder),
    startKind: raw.start_kind === "anchor" ? "anchor" : "disbursement", startDate: str(raw.start_date),
    principalMinor: big(raw.principal_minor), rateEaMillionths: int(raw.rate_ea_millionths), rateMonthlyE18: big(raw.rate_monthly_e18),
    installmentMinor: big(raw.installment_minor), insuranceMinor: big(raw.insurance_minor), termMonths: int(raw.term_months), firstDueDate: str(raw.first_due_date),
    payDay: int(raw.pay_day), algorithmVersion: int(raw.algorithm_version), status: str(raw.status) as CreditStatus,
    recurringRuleId: strOrNull(raw.recurring_rule_id), version: int(raw.version), createdAt: str(raw.created_at), updatedAt: str(raw.updated_at),
  };
}
function parseEvent(raw: Json): CreditEventRecord {
  return {
    id: str(raw.id), kind: str(raw.kind) as CreditEventKind, effectiveDate: str(raw.effective_date), amountMinor: big(raw.amount_minor),
    prepaymentMode: strOrNull(raw.prepayment_mode) as PrepaymentMode | null, isAnchor: typeof raw.is_anchor === "boolean" ? raw.is_anchor : null,
    remainingMonths: raw.remaining_months === null || raw.remaining_months === undefined ? null : int(raw.remaining_months),
    author: raw.author === "me" ? "me" : "partner", createdAt: str(raw.created_at), voidedAt: strOrNull(raw.voided_at),
  };
}
function parseShares(raw: unknown): CreditShareRecord[] | null {
  if (raw === null || raw === undefined) return null;
  return (raw as Json[]).map((s) => ({
    person: s.person === "me" ? "me" : "partner", percent: int(s.percent), joinOrder: s.join_order === null ? null : int(s.join_order),
  }));
}
function parseItem(raw: Json): CreditListItem {
  return { ...parseCredit(raw), events: (raw.events as Json[]).map(parseEvent), shares: parseShares(raw.shares) };
}
function parseWrite(raw: Json, completed: boolean): CreditWriteResult {
  return {
    status: completed || raw.status === "completed" ? "completed" : "ok", creditId: str(raw.credit_id), version: int(raw.version),
    creditStatus: str(raw.credit_status) as CreditStatus, ...(typeof raw.event_id === "string" ? { eventId: raw.event_id } : {}),
  };
}

async function rpc(c: SupabaseClient, name: string, args: Record<string, unknown>): Promise<Json> {
  await requireClaims(c);
  return planningMoney(await withRetry<Json>(() => c.rpc(name, args)));
}

// ---------------------------------------------------------------------------------------------------------------------
// Frontera con el dominio (pesos enteros).
// ---------------------------------------------------------------------------------------------------------------------
const pesos = (minor: bigint) => minor / 100n;
export function creditTerms(credit: CreditRecord): CreditTerms {
  return {
    startKind: credit.startKind, startDate: credit.startDate, principal: pesos(credit.principalMinor), rateEaMillionths: credit.rateEaMillionths,
    installment: pesos(credit.installmentMinor), termMonths: credit.termMonths, firstDueDate: credit.firstDueDate, payDay: credit.payDay,
    insurance: pesos(credit.insuranceMinor),
  };
}
export function creditEvents(events: readonly CreditEventRecord[]): CreditEvent[] {
  return events.map((e): CreditEvent => {
    const base = { id: e.id, createdAt: e.createdAt, date: e.effectiveDate, voided: e.voidedAt !== null, amount: pesos(e.amountMinor) };
    if (e.kind === "prepayment") return { ...base, kind: "prepayment", mode: e.prepaymentMode ?? "term" };
    if (e.kind === "statement") return { ...base, kind: "statement", isAnchor: e.isAnchor === true, remainingMonths: e.remainingMonths ?? undefined };
    return { ...base, kind: e.kind };
  });
}

const violationKinds: Record<Violation["code"], DbErrorKind> = {
  prepayment_exceeds_balance: "creditPrepaymentExceedsBalance", installment_below_interest: "creditInstallmentBelowInterest",
  insurance_exceeds_installment: "creditInsuranceExceedsInstallment", future_event: "creditEventInFuture",
  before_anchor: "creditEventBeforeAnchor", first_due_mismatch: "creditInvalid", invalid_terms: "creditInvalid",
};

/**
 * El recorrido de una escritura (R5; F178-02): 1. la clave, sin validar; 2. si no está, `prepare` lee y valida con el
 * dominio; ante un rechazo, la clave otra vez; 3. la RPC, que es la autoridad.
 */
async function guardedWrite(c: SupabaseClient, action: string, idempotencyKey: string, prepare: () => Promise<Violation | null>,
  send: () => Promise<Json>): Promise<CreditWriteResult> {
  if ((await writeStatus(c, action, idempotencyKey)).state === "completed") return parseWrite(await send(), true);
  let violation: Violation | null;
  try {
    violation = await prepare();
  } catch (error) {
    // Revisión del PR #180: un conflicto de versión o un archivado leídos por la acción pueden ser el propio envío
    // duplicado que terminó entre medio (el abono que salda, reintentado en paralelo). La clave, otra vez, antes de dar
    // el error: si quedó completada, el resultado guardado.
    if (error instanceof DbError && (error.kind === "creditVersionConflict" || error.kind === "creditArchived")
      && (await writeStatus(c, action, idempotencyKey)).state === "completed") return parseWrite(await send(), true);
    throw error;
  }
  if (violation !== null) {
    if ((await writeStatus(c, action, idempotencyKey)).state === "completed") return parseWrite(await send(), true);
    throw new DbError(violationKinds[violation.code]);
  }
  return parseWrite(await send(), false);
}

/** La versión que vio quien escribe, frente a la leída: si cambió, el conflicto con la actual, sin llamar a la RPC. */
function checkVersion(detail: CreditDetail, expectedVersion: number) {
  if (detail.credit.version !== expectedVersion) throw new DbError("creditVersionConflict", { currentVersion: detail.credit.version });
  if (detail.credit.status === "archived") throw new DbError("creditArchived");
}

// ---------------------------------------------------------------------------------------------------------------------
// Lecturas.
// ---------------------------------------------------------------------------------------------------------------------
export async function creditsScreen(c: SupabaseClient, i: { context: CreditContext }): Promise<CreditsScreen> {
  return parseCreditsScreen(await rpc(c, "credits_screen", { p_context: i.context }));
}
/** 011 · El objeto de `credits_screen`, también cuando llega dentro de `cash_flow_month` (la misma forma). */
export function parseCreditsScreen(raw: Record<string, unknown>): CreditsScreen {
  return {
    context: raw.context === "us" ? "us" : "me", today: str(raw.today), credits: (raw.credits as Json[]).map(parseItem),
    sharedCredits: raw.shared_credits === null || raw.shared_credits === undefined ? null : (raw.shared_credits as Json[]).map(parseItem),
  };
}
export async function creditDetail(c: SupabaseClient, i: { creditId: string }): Promise<CreditDetail> {
  const raw = await rpc(c, "credit_detail", { p_credit_id: i.creditId });
  const r = raw.recurring as Json | null;
  return {
    today: str(raw.today), credit: parseCredit(raw.credit as Json), events: (raw.events as Json[]).map(parseEvent), shares: parseShares(raw.shares),
    recurring: r === null || r === undefined ? null : {
      id: str(r.id), lifecycle: str(r.lifecycle), endDate: strOrNull(r.end_date), name: strOrNull(r.name), amountKind: strOrNull(r.amount_kind),
      amountMinor: bigOrNull(r.amount_minor), paused: r.paused === true,
      registered: (r.registered as Json[]).map((x) => ({
        position: int(x.position), plannedDate: str(x.planned_date), transactionId: str(x.transaction_id), transactionDate: str(x.transaction_date),
        amountMinor: big(x.amount_minor),
      })),
    },
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// Escrituras. Importes en unidades menores (bigint); la tasa mensual la calcula este módulo y viaja como texto.
// ---------------------------------------------------------------------------------------------------------------------
export type CreditTermsInput = {
  name: string; legalHolder?: string | null; startKind: "disbursement" | "anchor"; startDate: string; principalMinor: bigint;
  rateEaMillionths: number; installmentMinor: bigint; termMonths: number; firstDueDate: string; payDay: number; recurringRuleId?: string | null;
  /** Seguros y cargos desde la cuota 1 (FR-051); sin ellos, 0. */
  insuranceMinor?: bigint | null;
};
const termsArgs = (t: CreditTermsInput) => ({
  p_name: t.name, p_legal_holder: t.legalHolder ?? null, p_start_kind: t.startKind, p_start_date: t.startDate,
  p_principal_minor: t.principalMinor.toString(), p_rate_ea_millionths: t.rateEaMillionths,
  p_rate_monthly_e18: monthlyRateE18(t.rateEaMillionths).toString(), p_installment_minor: t.installmentMinor.toString(),
  p_term_months: t.termMonths, p_first_due_date: t.firstDueDate, p_pay_day: t.payDay, p_insurance_minor: t.insuranceMinor?.toString() ?? null,
  p_recurring_rule_id: t.recurringRuleId ?? null,
});
const inputTerms = (t: CreditTermsInput): CreditTerms => ({
  startKind: t.startKind, startDate: t.startDate, principal: pesos(t.principalMinor), rateEaMillionths: t.rateEaMillionths,
  installment: pesos(t.installmentMinor), termMonths: t.termMonths, firstDueDate: t.firstDueDate, payDay: t.payDay,
  insurance: t.insuranceMinor == null ? 0n : pesos(t.insuranceMinor),
});
const first = (violations: readonly Violation[]) => violations[0] ?? null;

/** Crear (FR-010, FR-043). Seguros opcionales desde el inicio. */
export async function createCredit(c: SupabaseClient, i: CreditTermsInput & { idempotencyKey: string; context: CreditContext }) {
  const args = { p_idempotency_key: i.idempotencyKey, p_context: i.context, ...termsArgs(i) };
  return guardedWrite(c, "create_credit", i.idempotencyKey,
    async () => first(creditViolations(inputTerms(i), [], { today: todayInBogota() })), () => rpc(c, "create_credit", args));
}

/** Editar las condiciones (§4): la tabla completa se recalcula con los eventos existentes (FR-034). */
/** Una edición manda el estado completo del seguro y del vínculo (revisión del PR #181). Desde la migración
 * 20261215120000_update_credit_clear_signals, `update_credit` conserva lo guardado si un campo llega nulo y solo lo quita
 * con su señal: aquí el seguro viaja siempre como valor ("0" guarda 0) y el vínculo nulo viaja como
 * `p_clear_recurring_rule`. El tipo sigue obligando a mandar los dos, para que la interfaz nunca dependa de lo guardado. */
export type CreditUpdateInput = CreditTermsInput & { insuranceMinor: bigint; recurringRuleId: string | null };
export const updateCreditArgs = (i: CreditUpdateInput & { idempotencyKey: string; creditId: string; expectedVersion: number }) => ({
  p_idempotency_key: i.idempotencyKey, p_credit_id: i.creditId, p_expected_version: i.expectedVersion, ...termsArgs(i),
  p_insurance_minor: i.insuranceMinor.toString(), p_recurring_rule_id: i.recurringRuleId, p_clear_recurring_rule: i.recurringRuleId === null,
});
export async function updateCredit(c: SupabaseClient, i: CreditUpdateInput & { idempotencyKey: string; creditId: string; expectedVersion: number }) {
  const args = updateCreditArgs(i);
  return guardedWrite(c, "update_credit", i.idempotencyKey, async () => {
    const detail = await creditDetail(c, { creditId: i.creditId });
    checkVersion(detail, i.expectedVersion);
    return first(creditViolations(inputTerms(i), creditEvents(detail.events), { today: detail.today }));
  }, () => rpc(c, "update_credit", args));
}

export async function archiveCredit(c: SupabaseClient, i: { idempotencyKey: string; creditId: string; expectedVersion: number }) {
  const args = { p_idempotency_key: i.idempotencyKey, p_credit_id: i.creditId, p_expected_version: i.expectedVersion };
  return guardedWrite(c, "archive_credit", i.idempotencyKey, async () => null, () => rpc(c, "archive_credit", args));
}

export type CreditEventInput =
  | { kind: "prepayment"; effectiveDate: string; amountMinor: bigint; mode: PrepaymentMode }
  | { kind: "installment" | "insurance"; effectiveDate: string; amountMinor: bigint }
  | { kind: "statement"; effectiveDate: string; amountMinor: bigint; isAnchor: boolean; remainingMonths?: number };

/** Registrar un abono, un cambio de cuota o de seguros, o el saldo de un extracto (R5: una función para las cuatro). */
export async function recordCreditEvent(c: SupabaseClient, i: { idempotencyKey: string; creditId: string; expectedVersion: number; event: CreditEventInput }) {
  const e = i.event;
  const args = {
    p_idempotency_key: i.idempotencyKey, p_credit_id: i.creditId, p_expected_version: i.expectedVersion, p_kind: e.kind,
    p_effective_date: e.effectiveDate, p_amount_minor: e.amountMinor.toString(), p_prepayment_mode: e.kind === "prepayment" ? e.mode : null,
    p_is_anchor: e.kind === "statement" ? e.isAnchor : null,
    p_remaining_months: e.kind === "statement" && e.isAnchor ? (e.remainingMonths ?? null) : null,
  };
  return guardedWrite(c, "record_credit_event", i.idempotencyKey, async () => {
    const detail = await creditDetail(c, { creditId: i.creditId });
    checkVersion(detail, i.expectedVersion);
    const [candidate] = creditEvents([{
      id: "new", kind: e.kind, effectiveDate: e.effectiveDate, amountMinor: e.amountMinor, prepaymentMode: e.kind === "prepayment" ? e.mode : null,
      isAnchor: e.kind === "statement" ? e.isAnchor : null, remainingMonths: args.p_remaining_months, author: "me",
      createdAt: SIMULATED_AT, voidedAt: null,
    }]);
    return first(creditViolations(creditTerms(detail.credit), [...creditEvents(detail.events), candidate!],
      { today: detail.today, newEventDate: e.effectiveDate }));
  }, () => rpc(c, "credit_record_event", args));
}

/** Anular un evento (FR-032): la tabla completa se recalcula sin él. */
export async function voidCreditEvent(c: SupabaseClient, i: { idempotencyKey: string; creditId: string; expectedVersion: number; eventId: string }) {
  const args = { p_idempotency_key: i.idempotencyKey, p_credit_id: i.creditId, p_expected_version: i.expectedVersion, p_event_id: i.eventId };
  return guardedWrite(c, "void_credit_event", i.idempotencyKey, async () => {
    const detail = await creditDetail(c, { creditId: i.creditId });
    checkVersion(detail, i.expectedVersion);
    const events = creditEvents(detail.events).map((e) => (e.id === i.eventId ? { ...e, voided: true } : e));
    return first(creditViolations(creditTerms(detail.credit), events, { today: detail.today }));
  }, () => rpc(c, "void_credit_event", args));
}

/** La responsabilidad acordada (FR-075, FR-076): `{ [userId]: percent }`, enteros que suman 100. */
export async function setCreditShares(c: SupabaseClient, i: { idempotencyKey: string; creditId: string; expectedVersion: number; shares: Record<string, number> }) {
  const args = { p_idempotency_key: i.idempotencyKey, p_credit_id: i.creditId, p_expected_version: i.expectedVersion, p_shares: i.shares };
  return guardedWrite(c, "set_credit_shares", i.idempotencyKey, async () => null, () => rpc(c, "set_credit_shares", args));
}
