// 006 · T034 · Adaptadores de Planes (contracts/db-api.md; research R3, R8, R18; F127-4). Escrituras por RPC con su
// clave de idempotencia; lecturas por las vistas `security_invoker` y las funciones de lectura, con la RLS de quien lee.
// Importes como texto en el transporte y validados por planningMoney; el dominio los convierte a bigint.
import type { SupabaseClient } from "@supabase/supabase-js";
import { serializeAmountMinor, type Money } from "@/domain/money";
import type { OutingDetailTransport } from "@/domain/outings/figures";
import { DbError } from "./errors";
import { planningMoney, planningPages, planningRows, planningWrite } from "./planning";
import type { PageOptions } from "./paginate";
import { requireClaims } from "./session";
import { withRetry } from "./retry";

export type OutingScope = "me" | "couple";
export type OutingType = "trip" | "outing" | "event" | "other";
export type OutingStatus = "active" | "closed";
export type OutingTransport = {
  id: string; scope: OutingScope; name: string; starts_on: string | null; ends_on: string | null; budget_minor: string | null;
  outing_type: OutingType | null; status: OutingStatus; version: number; total_minor: string; created_at: string;
};
export type OutingResult = {
  id: string; scope: OutingScope; owner_user_id: string | null; group_id: string | null; name: string; starts_on: string | null;
  ends_on: string | null; budget_minor: string | null; outing_type: OutingType | null; status: OutingStatus; version: number;
  created_at: string; updated_at: string;
};
export type OutingExpenseTransport = {
  outing_id: string; id: string; type: "expense"; transaction_date: string; category_id: string; description: string | null; amount_minor: string;
  currency: "COP"; context: "me" | "us"; payer_user_id: string | null; is_own_private: boolean; version: number; created_at: string; updated_at: string;
};
export type ExpenseOutingTransport = { transaction_id: string; outing_id: string; outing_name: string; outing_status: OutingStatus; outing_scope: OutingScope };
export type OutingCandidateTransport = {
  id: string; transaction_date: string; category_id: string; description: string | null; amount_minor: string; context: "me" | "us";
  payer_user_id: string | null; in_dates: boolean; created_at: string;
};

type OutingFields = { name: string; startsOn: string | null; endsOn: string | null; budget: Money | null; outingType: OutingType | null };
const fields = (i: OutingFields) => ({
  p_name: i.name, p_starts_on: i.startsOn, p_ends_on: i.endsOn, p_budget: i.budget === null ? null : serializeAmountMinor(i.budget), p_outing_type: i.outingType,
});

// Escrituras del plan.
export function createOuting(c: SupabaseClient, i: OutingFields & { idempotencyKey: string; scope: OutingScope }) {
  return planningWrite<OutingResult>(c, "create_outing", { p_idempotency_key: i.idempotencyKey, p_scope: i.scope, ...fields(i) });
}
export function updateOuting(c: SupabaseClient, i: OutingFields & { idempotencyKey: string; outingId: string; expectedVersion: number }) {
  return planningWrite<OutingResult>(c, "update_outing", { p_idempotency_key: i.idempotencyKey, p_outing_id: i.outingId, p_expected_version: i.expectedVersion, ...fields(i) });
}
type VersionedOuting = { idempotencyKey: string; outingId: string; expectedVersion: number };
const versioned = (i: VersionedOuting) => ({ p_idempotency_key: i.idempotencyKey, p_outing_id: i.outingId, p_expected_version: i.expectedVersion });
export const closeOuting = (c: SupabaseClient, i: VersionedOuting) => planningWrite<OutingResult>(c, "close_outing", versioned(i));
export const reopenOuting = (c: SupabaseClient, i: VersionedOuting) => planningWrite<OutingResult>(c, "reopen_outing", versioned(i));
export const deleteOuting = (c: SupabaseClient, i: VersionedOuting) => planningWrite<{ deleted: string }>(c, "delete_outing", versioned(i));

// Escrituras de etiqueta (FR-012–FR-014). `tag_expenses` es todo o nada.
export function tagExpenses(c: SupabaseClient, i: { idempotencyKey: string; outingId: string; transactionIds: readonly string[] }) {
  return planningWrite<{ outing_id: string; tagged: number }>(c, "tag_expenses", { p_idempotency_key: i.idempotencyKey, p_outing_id: i.outingId, p_transaction_ids: [...i.transactionIds] });
}
export function setExpenseOuting(c: SupabaseClient, i: { idempotencyKey: string; transactionId: string; outingId: string | null }) {
  return planningWrite<{ transaction_id: string; outing_id: string | null }>(c, "set_expense_outing", { p_idempotency_key: i.idempotencyKey, p_transaction_id: i.transactionId, p_outing_id: i.outingId });
}

// Alta con plan (research R8): los mismos argumentos de la función de P0 más p_outing_id; el resultado es el de P0 más `outing`.
export type InOutingResult<T> = T & { outing: { id: string; name: string } };
export function createInOuting<T>(c: SupabaseClient, name: "create_transaction_in_outing" | "create_shared_expense_in_outing" | "create_expense_with_goal_in_outing",
  args: Record<string, unknown> & { p_idempotency_key: string }, outingId: string) {
  return planningWrite<InOutingResult<T>>(c, name, { ...args, p_outing_id: outingId });
}

// Lecturas.
export const listOutings = (c: SupabaseClient, options: PageOptions = {}) => planningPages<OutingTransport>(c, "outings_list", {}, ["created_at"], options);
export const getOuting = (c: SupabaseClient, outingId: string) => planningRows<OutingTransport>(c, "outings_list", { id: outingId }).then((rows) => rows[0] ?? null);
/** Una sola instantánea (R3): total, desglose, insumos de Quién pagó, privados propios y miembros. */
export async function outingDetail(c: SupabaseClient, outingId: string): Promise<OutingDetailTransport & { own_private_minor: string | null; own_private_count: number | null }> {
  await requireClaims(c);
  const detail = await withRetry<(OutingDetailTransport & { own_private_minor: string | null; own_private_count: number | null }) | null>(() => c.rpc("outing_detail", { p_outing_id: outingId }));
  // Un plan que quien lee no ve llega como null, igual que uno inexistente (contracts/db-api.md, regla 4).
  if (detail === null) throw new DbError("outingNotFound");
  return planningMoney(detail);
}
/** Gastos del plan, paginados por cursor como Actividad (paginate.ts). */
export const outingExpenses = (c: SupabaseClient, outingId: string, options: PageOptions = {}) =>
  planningPages<OutingExpenseTransport>(c, "outing_expenses", { outing_id: outingId }, ["transaction_date", "created_at"], options);
export async function expenseOutings(c: SupabaseClient, transactionIds: readonly string[]): Promise<ExpenseOutingTransport[]> {
  if (transactionIds.length === 0) return [];
  await requireClaims(c);
  return withRetry<ExpenseOutingTransport[]>(() => c.from("expense_outings").select("*").in("transaction_id", [...transactionIds]));
}
export async function outingCandidates(c: SupabaseClient, outingId: string): Promise<OutingCandidateTransport[]> {
  await requireClaims(c);
  return planningMoney(await withRetry<OutingCandidateTransport[]>(() => c.rpc("outing_candidates", { p_outing_id: outingId })));
}
export async function outingDeletePreview(c: SupabaseClient, outingId: string): Promise<{ visible_count: number }> {
  await requireClaims(c);
  const preview = await withRetry<{ visible_count: number } | null>(() => c.rpc("outing_delete_preview", { p_outing_id: outingId }));
  if (preview === null) throw new DbError("outingNotFound");
  return preview;
}
