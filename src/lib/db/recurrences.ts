// 007 · T035 · Adaptadores de Recurrentes (contracts/db-api.md; research R7, R8, R10). Escrituras por RPC con su clave de
// idempotencia; lecturas por las vistas `security_invoker` y las funciones de lectura, con la RLS de quien lee. Importes
// como texto en el transporte, validados por planningMoney; el dominio (src/domain/recurrences) los convierte.
// Toda operación sobre una instancia lleva su identidad completa (R7): regla, posición, fecha prevista y versión.
import type { SupabaseClient } from "@supabase/supabase-js";
import { DbError } from "./errors";
import { readRpcPages, type PageOptions } from "./paginate";
import { planningMoney, planningPages, planningWrite } from "./planning";
import { requireClaims } from "./session";
import { withRetry } from "./retry";

export type RecurrenceKind = "expense" | "income" | "goal_contribution";
export type RecurrenceContext = "me" | "us";
export type RecurrenceUnit = "day" | "week" | "semimonth" | "month" | "once";
export type RecurrenceState = "active" | "paused" | "ended_auto" | "ended_manual" | "archived";
export type OccurrenceState = "forecast" | "pending" | "confirmed" | "skipped" | "cancelled" | "consumed" | "outside";
/** La identidad que toda operación sobre una instancia vuelve a comprobar bajo el bloqueo (R7). */
export type OccurrenceIdentity = { ruleId: string; position: number; plannedDate: string; versionNo: number };
/** Una instancia de la lista de una vista previa (finalizar, eliminar con historia, cambiar frecuencia). */
export type ExpectedCancellation = { position: number; planned_date: string; version_no: number };

/**
 * F147-6 (revisión del PR #147): una lectura que da `null` sin error es una regla que no existe o que quien lee no ve (RLS; ADR-016
 * §11.4). `withRetry` toma ese `null` como un fallo y lo mapea a un error que no es `recurrenceNotFound`, así que el detalle de una
 * regla ajena o inexistente salía como «No pudimos cargar» en vez de «No encontramos». Aquí el `null` se vuelve
 * `recurrenceNotFound` antes de `withRetry`, que sigue reintentando solo los errores reintentables.
 */
export async function readOrNotFound<T>(request: () => PromiseLike<{ data: T | null; error: unknown }>): Promise<T> {
  const found = await withRetry<{ value: T }>(async () => {
    const { data, error } = await request();
    if (error) return { data: null, error };
    if (data === null) throw new DbError("recurrenceNotFound");
    return { data: { value: data }, error: null };
  });
  return found.value;
}

export type OccurrenceTransport = {
  rule_id: string; kind: RecurrenceKind; context: RecurrenceContext; position: number; planned_date: string; version_no: number;
  state: OccurrenceState; reopened: boolean; occurrence_id: string | null; occurrence_count: number | null; name: string;
  amount_kind: "fixed" | "range" | "unknown"; amount_minor: string | null; amount_min_minor: string | null; amount_max_minor: string | null;
  income_type: "usual" | "extraordinary" | null; certainty: "fixed" | "estimated" | "conditional" | null; category_id: string | null;
  goal_id: string | null; link_id: string | null; link_mode: string | null; linked_transaction_id: string | null; linked_goal_entry_id: string | null;
  effective_transaction_id: string | null; effective_goal_entry_id: string | null; effective_voided_at: string | null; unskipped_at: string | null;
  rule_created_at: string;
};
export type RuleOverviewTransport = {
  id: string; kind: RecurrenceKind; context: RecurrenceContext; goal_id: string | null; unit: RecurrenceUnit; interval: number; start_date: string;
  end_date: string | null; occurrence_count: number | null; lifecycle: "open" | "ended_manual" | "archived"; ended_on: string | null;
  archived_at: string | null; version: number; created_at: string; current_version_no: number; name: string; amount_kind: string;
  amount_minor: string | null; amount_min_minor: string | null; amount_max_minor: string | null; income_type: string | null; certainty: string | null;
  condition_text: string | null; category_id: string | null; payer_user_id: string | null; split_mode: string | null; split_percents: number[] | null;
  parts: Record<string, string> | null; responsible_user_id: string | null; funding_mode: string | null; ref_day: number | null; weekday: number | null;
  semimonth_days: number[] | null; once_date: string | null; state: RecurrenceState; next_date: string | null; next_position: number | null;
  last_fact_date: string | null;
};
export type RulePauseTransport = { reason: "manual" | "goal_inactive"; started_on: string; ended_on: string | null; derived: boolean };
export type RuleDetailTransport = {
  rule: RuleOverviewTransport; versions: (Record<string, unknown> & { version_no: number })[]; pauses: RulePauseTransport[];
  consumed: { position: number; planned_date: string }[];
};
export type LinkCandidateTransport = {
  transaction_id: string | null; goal_entry_id: string | null; movement_date: string; amount_minor: string; category_id: string | null;
  description: string | null; created_at: string; rule_id: string; position: number; planned_date: string; version_no: number;
};
export type EndPreviewTransport = { expected: ExpectedCancellation[] } & Record<string, unknown>;
export type MovementResult = { kind: "transaction"; transaction_id: string; version: number } | { kind: "goal_entry"; entry_id: string };
export type ConfirmResult = { rule_id: string; position: number; state: OccurrenceState; movement: MovementResult };

const identity = (i: OccurrenceIdentity) => ({ p_rule_id: i.ruleId, p_position: i.position, p_planned_date: i.plannedDate, p_version_no: i.versionNo });
type Keyed = { idempotencyKey: string };
type VersionedRule = Keyed & { ruleId: string; expectedVersion: number };
const versioned = (i: VersionedRule) => ({ p_idempotency_key: i.idempotencyKey, p_rule_id: i.ruleId, p_expected_version: i.expectedVersion });

// Escrituras de la regla.
export type NewRule = {
  kind: RecurrenceKind; context: RecurrenceContext; goalId: string | null; unit: RecurrenceUnit; interval: number; startDate: string;
  day: Record<string, unknown> | null; endDate: string | null; occurrenceCount: number | null; version: Record<string, unknown>;
};
export function createRecurringRule(c: SupabaseClient, i: Keyed & NewRule) {
  return planningWrite<{ rule_id: string; version: number } & Record<string, unknown>>(c, "create_recurring_rule", {
    p_idempotency_key: i.idempotencyKey, p_kind: i.kind, p_context: i.context, p_goal_id: i.goalId, p_unit: i.unit, p_interval: i.interval,
    p_start_date: i.startDate, p_day: i.day, p_end_date: i.endDate, p_occurrence_count: i.occurrenceCount, p_version: i.version,
  });
}
export const updateRecurringRule = (c: SupabaseClient, i: VersionedRule & { changes: Record<string, unknown> }) =>
  planningWrite<Record<string, unknown>>(c, "update_recurring_rule", { ...versioned(i), p_changes: i.changes });
export const pauseRecurringRule = (c: SupabaseClient, i: VersionedRule) => planningWrite<Record<string, unknown>>(c, "pause_recurring_rule", versioned(i));
export const resumeRecurringRule = (c: SupabaseClient, i: VersionedRule) => planningWrite<Record<string, unknown>>(c, "resume_recurring_rule", versioned(i));
/** Finalizar y eliminar reciben la lista exacta de la vista previa (R7): si cambió un solo elemento, `occurrenceChanged`. */
export const endRecurringRule = (c: SupabaseClient, i: VersionedRule & { expected: readonly ExpectedCancellation[] }) =>
  planningWrite<Record<string, unknown>>(c, "end_recurring_rule", { ...versioned(i), p_expected_cancellations: [...i.expected] });
export const deleteRecurringRule = (c: SupabaseClient, i: VersionedRule & { expected: readonly ExpectedCancellation[] }) =>
  planningWrite<Record<string, unknown>>(c, "delete_recurring_rule", { ...versioned(i), p_expected_cancellations: [...i.expected] });
/** «Cambiar frecuencia» (R19): termina o elimina la regla y crea su sucesora en una sola transacción. */
export const changeRecurringFrequency = (c: SupabaseClient, i: VersionedRule & { expected: readonly ExpectedCancellation[]; newRule: Record<string, unknown>; allowNoSuccessor?: boolean }) =>
  planningWrite<{ disposition: "ended" | "deleted"; new_rule_id: string | null } & Record<string, unknown>>(c, "change_recurring_frequency", {
    ...versioned(i), p_expected_cancellations: [...i.expected], p_new_rule: i.newRule, p_allow_no_successor: i.allowNoSuccessor ?? false,
  });

// Escrituras de la instancia. Un borrador nulo es el toque único (solo con importe fijo y sin sugerencias compatibles).
type OccurrenceWrite = Keyed & OccurrenceIdentity;
export const confirmExpenseOccurrence = (c: SupabaseClient, i: OccurrenceWrite & { effectiveDate: string; draft: Record<string, unknown> | null }) =>
  planningWrite<ConfirmResult>(c, "confirm_expense_occurrence", { p_idempotency_key: i.idempotencyKey, ...identity(i), p_effective_date: i.effectiveDate, p_draft: i.draft });
/** El ingreso lleva el importe que la pantalla mostró, para que un cambio de versión no confirme otra cifra (ADR-017). */
export const confirmIncomeOccurrence = (c: SupabaseClient, i: OccurrenceWrite & { effectiveDate: string; draft: Record<string, unknown> | null; shownAmountMinor: string | null }) =>
  planningWrite<ConfirmResult>(c, "confirm_income_occurrence", {
    p_idempotency_key: i.idempotencyKey, ...identity(i), p_effective_date: i.effectiveDate, p_draft: i.draft, p_shown_amount_minor: i.shownAmountMinor,
  });
/** El borrador del aporte solo admite `funding_mode` (contracts/db-api.md). */
export const confirmContributionOccurrence = (c: SupabaseClient, i: OccurrenceWrite & { effectiveDate: string; draft: { funding_mode: "reserved" | "transferred_declared" } | null }) =>
  planningWrite<ConfirmResult>(c, "confirm_contribution_occurrence", { p_idempotency_key: i.idempotencyKey, ...identity(i), p_effective_date: i.effectiveDate, p_draft: i.draft });
export const linkOccurrence = (c: SupabaseClient, i: OccurrenceWrite & { transactionId: string | null; goalEntryId: string | null }) =>
  planningWrite<Record<string, unknown>>(c, "link_occurrence", { p_idempotency_key: i.idempotencyKey, ...identity(i), p_transaction_id: i.transactionId, p_goal_entry_id: i.goalEntryId });
export const skipOccurrence = (c: SupabaseClient, i: OccurrenceWrite) => planningWrite<Record<string, unknown>>(c, "skip_occurrence", { p_idempotency_key: i.idempotencyKey, ...identity(i) });
export const unskipOccurrence = (c: SupabaseClient, i: OccurrenceWrite) => planningWrite<Record<string, unknown>>(c, "unskip_occurrence", { p_idempotency_key: i.idempotencyKey, ...identity(i) });

// Lecturas.
export const listRecurringRules = (c: SupabaseClient, options: PageOptions = {}) =>
  planningPages<RuleOverviewTransport>(c, "recurring_rules_overview", {}, ["created_at"], options);
/** Una regla que quien lee no ve llega como null, igual que una inexistente (ADR-016 §11.4). */
export async function recurringRuleDetail(c: SupabaseClient, ruleId: string): Promise<RuleDetailTransport> {
  await requireClaims(c);
  const detail = await readOrNotFound<RuleDetailTransport>(() => c.rpc("recurring_rule_detail", { p_rule_id: ruleId }));
  return planningMoney(detail);
}
/** El calendario: las instancias de [from, to] del contexto, o de una regla con `any`. */
export async function occurrencesBetween(c: SupabaseClient, i: { from: string | null; to: string; context: RecurrenceContext | "any"; ruleId?: string }) {
  await requireClaims(c);
  return planningMoney(await readRpcPages<OccurrenceTransport>((after, limit) => {
    let q = c.rpc("recurring_occurrences_between", { p_from: i.from, p_to: i.to, p_context: i.context, p_rule_id: i.ruleId ?? null }).select("*");
    if (after) q = q.or(`planned_date.gt.${after.planned_date},and(planned_date.eq.${after.planned_date},rule_id.gt.${after.rule_id}),and(planned_date.eq.${after.planned_date},rule_id.eq.${after.rule_id},position.gt.${after.position})`);
    return q.order("planned_date").order("rule_id").order("position").limit(limit);
  }));
}
/** «Por confirmar» (R10): una página por cursor (planned_date, rule_id, position). */
export async function recurringPendingPage(c: SupabaseClient, context: RecurrenceContext, after: Pick<OccurrenceTransport, "planned_date" | "rule_id" | "position"> | null, limit = 30) {
  await requireClaims(c);
  return planningMoney(await withRetry<OccurrenceTransport[]>(() => c.rpc("recurring_pending", {
    p_context: context, p_after_date: after?.planned_date ?? null, p_after_rule: after?.rule_id ?? null, p_after_position: after?.position ?? null, p_limit: limit,
  })));
}
/** «Por confirmar» completo, página a página (paginate.ts). */
export async function recurringPending(c: SupabaseClient, context: RecurrenceContext, options: Pick<PageOptions, "pageSize" | "onPage"> = {}) {
  await requireClaims(c);
  return planningMoney(await readRpcPages<OccurrenceTransport>((after, limit) => c.rpc("recurring_pending", {
    p_context: context, p_after_date: after?.planned_date ?? null, p_after_rule: after?.rule_id ?? null, p_after_position: after?.position ?? null, p_limit: limit,
  }), options));
}
export async function recurringPendingCounts(c: SupabaseClient, context: RecurrenceContext): Promise<Record<string, number>> {
  await requireClaims(c);
  return withRetry<Record<string, number>>(() => c.rpc("recurring_pending_counts", { p_context: context }));
}
/**
 * 007 PR B1 · El módulo de Inicio (contracts/db-api.md, «B y C»; research R11): recuentos de un contexto y la lista opaca de
 * entradas `{rule_id, position, entered_at}` que la interfaz devuelve tal cual al descartar. Sin importes (P3 (a)).
 */
export type HomePendingTransport = { own?: number; couple: number; entries: unknown[]; show: boolean };
export async function homePendingModule(c: SupabaseClient, context: RecurrenceContext): Promise<HomePendingTransport> {
  await requireClaims(c);
  return withRetry<HomePendingTransport>(() => c.rpc("home_pending_module", { p_context: context }));
}
/**
 * Descartar el módulo (C-4): el servidor guarda la intersección de lo que la persona vio con lo que ve ahora. Repetir da el mismo
 * resultado (upsert), así que el reintento de withRetry es seguro. Devuelve el módulo ya actualizado.
 */
export async function dismissHomePending(c: SupabaseClient, context: RecurrenceContext, entries: readonly unknown[]): Promise<HomePendingTransport> {
  await requireClaims(c);
  return withRetry<HomePendingTransport>(() => c.rpc("dismiss_home_pending", { p_context: context, p_entries: [...entries] }));
}
/** Como mucho tres sugerencias, en el orden determinista de ADR-016 §7.6. */
export async function recurringLinkSuggestions(c: SupabaseClient, i: { ruleId: string; position: number }) {
  await requireClaims(c);
  return planningMoney(await withRetry<LinkCandidateTransport[]>(() => c.rpc("recurring_link_suggestions", { p_rule_id: i.ruleId, p_position: i.position })));
}
/** La búsqueda manual (R8): el mismo filtro duro, sin ventana, con cursor (movement_date, id). */
export async function recurringLinkSearch(c: SupabaseClient, i: { ruleId: string; position: number; query: string | null }, options: Pick<PageOptions, "pageSize" | "onPage"> = {}) {
  await requireClaims(c);
  return planningMoney(await readRpcPages<LinkCandidateTransport>((after, limit) => c.rpc("recurring_link_search", {
    p_rule_id: i.ruleId, p_position: i.position, p_query: i.query, p_after_date: after?.movement_date ?? null,
    p_after_id: after ? after.transaction_id ?? after.goal_entry_id : null, p_limit: limit,
  }), options));
}
/**
 * 007 PR A2b · T064: una página de la búsqueda manual de 07·9 («Cargar más»), con el cursor (movement_date, id) del último
 * resultado. El filtro duro es el de recurring_link_search; aquí solo se pide una página.
 */
export async function recurringLinkSearchPage(c: SupabaseClient, i: { ruleId: string; position: number; query: string | null;
  after: { movementDate: string; id: string } | null; limit: number }) {
  await requireClaims(c);
  return planningMoney(await withRetry<LinkCandidateTransport[]>(() => c.rpc("recurring_link_search", {
    p_rule_id: i.ruleId, p_position: i.position, p_query: i.query, p_after_date: i.after?.movementDate ?? null, p_after_id: i.after?.id ?? null, p_limit: i.limit,
  })));
}
/** 007 PR A2b · T075: el vínculo vigente de un movimiento que quien lee puede ver (occurrence_links, FR-019; RLS de la vista). */
export type OccurrenceLinkTransport = { transaction_id: string | null; goal_entry_id: string | null; rule_id: string; position: number; planned_date: string;
  version_no: number; mode: string; created_at: string; rule_name: string | null; context: RecurrenceContext };
export async function occurrenceLinksOf(c: SupabaseClient, transactionId: string) {
  await requireClaims(c);
  return withRetry<OccurrenceLinkTransport[]>(() => c.from("occurrence_links").select("*").eq("transaction_id", transactionId).limit(4));
}
/**
 * 007 PR A2b · T075 (P6, 07·13d): los vínculos privados propios cuyo movimiento ya no está activo (anulado por Mover a Pareja,
 * por su Deshacer o económicamente). Son los únicos que hoy pueden cumplirse con otro movimiento de la cadena; la lectura de
 * instancias dice cuál es su movimiento efectivo. Solo `me` y solo gastos (la cadena de ADR-016 §8 es de gastos privados): nada
 * de la otra persona (F101-2). F155-2: se leen todos, página a página por el cursor (created_at, link_id); antes un `limit(20)`
 * antes de comprobar el movimiento efectivo hacía desaparecer el enlace correcto en cuanto había más de 20 anulaciones.
 */
export type InactivePrivateLink = { link_id: string; created_at: string; rule_id: string; position: number; planned_date: string };
export async function inactivePrivateLinks(c: SupabaseClient, options: Pick<PageOptions, "pageSize" | "onPage"> = {}) {
  await requireClaims(c);
  return readRpcPages<InactivePrivateLink>((after, limit) => {
    let q = c.from("recurring_link_history").select("link_id,created_at,rule_id,position,planned_date").eq("context", "me")
      .eq("movement_type", "expense").eq("movement_active", false).is("superseded_at", null).not("transaction_id", "is", null);
    if (after) q = q.or(`created_at.gt."${after.created_at}",and(created_at.eq."${after.created_at}",link_id.gt.${after.link_id})`);
    return q.order("created_at").order("link_id").limit(limit);
  }, options);
}
/** Una sola instancia de una regla visible: la lectura que usan las escrituras, con su precedencia de estados (R5). */
export async function occurrenceAt(c: SupabaseClient, i: { ruleId: string; position: number; plannedDate: string; context: RecurrenceContext | "any" }) {
  await requireClaims(c);
  const rows = planningMoney(await withRetry<OccurrenceTransport[]>(() => c.rpc("recurring_occurrences_between", {
    p_from: i.plannedDate, p_to: i.plannedDate, p_context: i.context, p_rule_id: i.ruleId, p_position: i.position,
  })));
  return rows.find((o) => o.position === i.position) ?? null;
}
/** La vista previa de finalizar, eliminar o cambiar la frecuencia: la lista exacta que la escritura recibirá después. */
export async function recurringEndPreview(c: SupabaseClient, i: { ruleId: string; mode: "end" | "delete" | "change"; newRule?: Record<string, unknown> }) {
  await requireClaims(c);
  const preview = await readOrNotFound<EndPreviewTransport>(() => c.rpc("recurring_end_preview", { p_rule_id: i.ruleId, p_mode: i.mode, p_new_rule: i.newRule ?? null }));
  return planningMoney(preview);
}
/** El total de gastos programados de un mes (ADR-017 §4): fijo, rango y lo que no tiene importe, nunca mezclado con lo real. */
export async function recurringExpenseTotal(c: SupabaseClient, i: { month: string; context: RecurrenceContext }) {
  await requireClaims(c);
  return planningMoney(await withRetry<Record<string, unknown>>(() => c.rpc("recurring_expense_total", { p_month: i.month, p_context: i.context })));
}
