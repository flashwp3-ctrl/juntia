// 007 · PR C · T108 · Adaptadores de los Atajos de captura (ADR-019 §8; contracts/db-api.md). Escrituras por RPC: las
// dos altas con clave de idempotencia (P6), la edición y el borrado con la versión vista. La lectura va por la vista
// `capture_presets_list`, con la RLS de quien lee (§3). Importes como texto en el transporte y validados por
// planningMoney; el dominio los convierte.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { SplitMode } from "@/domain/allocations";
import type { CapturePreset, PresetScope } from "@/domain/presets";
import type { CategoryId, TransactionType } from "@/domain/transactions";
import { DbError } from "./errors";
import { planningRows, planningWrite } from "./planning";

/** Una fila de `capture_presets_list`, o lo que devuelve una escritura (la misma forma). */
export type PresetTransport = {
  id: string; scope: PresetScope; kind: TransactionType; name: string; category_id: string; amount_minor: string | null;
  payer_user_id: string | null; split_mode: SplitMode | null; split_percents: number[] | null; parts: Record<string, string> | null;
  note: string | null; version: number; created_at: string; updated_at: string;
};

const MINOR = /^[0-9]+$/;
/** El transporte al dominio. Una parte que no es un entero en texto es una respuesta inesperada, como en planningMoney. */
export function toPreset(row: PresetTransport): CapturePreset {
  const parts = row.parts === null ? null : Object.fromEntries(Object.entries(row.parts).map(([userId, value]) => {
    if (typeof value !== "string" || !MINOR.test(value)) throw new DbError("unexpected");
    return [userId, value];
  }));
  return {
    id: row.id, scope: row.scope, kind: row.kind, name: row.name, categoryId: row.category_id as CategoryId, amountMinor: row.amount_minor,
    // Un atajo de la pareja puede tener el pagador sin reparto (I1): split con `splitMode: null`.
    split: row.payer_user_id !== null
      ? { payerUserId: row.payer_user_id, splitMode: row.split_mode, splitPercents: row.split_percents, parts }
      : null,
    note: row.note, version: row.version,
  };
}

/** Las filas visibles para quien lee, en el orden en que se crearon. El tope (P1) deja como mucho 20: una sola lectura. */
export async function listPresetRows(c: SupabaseClient): Promise<PresetTransport[]> {
  const rows = await planningRows<PresetTransport>(c, "capture_presets_list");
  return rows.sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
}
/** Los atajos visibles para quien lee. La regla por contexto (P4) es presetsFor. */
export const listPresets = async (c: SupabaseClient): Promise<CapturePreset[]> => (await listPresetRows(c)).map(toPreset);

/** Los campos editables: los mismos en el alta a mano y en la edición. Sin contexto ni tipo en la edición (P6). */
export type PresetFields = {
  name: string; categoryId: CategoryId; amountMinor: string | null; note: string | null;
  split: { payerUserId: string; splitMode: SplitMode | null; splitPercents: readonly number[] | null; parts: Readonly<Record<string, string>> | null } | null;
};
const fields = (i: PresetFields) => ({
  p_name: i.name, p_category_id: i.categoryId, p_amount_minor: i.amountMinor, p_note: i.note,
  p_payer_user_id: i.split?.payerUserId ?? null, p_split_mode: i.split?.splitMode ?? null,
  p_split_percents: i.split?.splitMode === "percent" ? [...(i.split.splitPercents ?? [])] : null,
  p_parts: i.split?.splitMode === "amount" ? { ...(i.split.parts ?? {}) } : null,
});

export async function createPreset(c: SupabaseClient, i: PresetFields & { idempotencyKey: string; scope: PresetScope; kind: TransactionType }) {
  return toPreset(await planningWrite<PresetTransport>(c, "create_capture_preset", {
    p_idempotency_key: i.idempotencyKey, p_context: i.scope, p_kind: i.kind, ...fields(i),
  }));
}
/** 07·14d: el servidor copia del movimiento la lista cerrada de §5; el importe empieza vacío (P2) y lo da quien guarda. */
export async function createPresetFromTransaction(c: SupabaseClient, i: { idempotencyKey: string; transactionId: string; scope: PresetScope; name: string; amountMinor: string | null }) {
  return toPreset(await planningWrite<PresetTransport>(c, "create_capture_preset_from_transaction", {
    p_idempotency_key: i.idempotencyKey, p_transaction_id: i.transactionId, p_context: i.scope, p_name: i.name, p_amount_minor: i.amountMinor,
  }));
}
export async function updatePreset(c: SupabaseClient, i: PresetFields & { presetId: string; expectedVersion: number }) {
  return toPreset(await planningWrite<PresetTransport>(c, "update_capture_preset", {
    p_preset_id: i.presetId, p_expected_version: i.expectedVersion, ...fields(i),
  }));
}
export const deletePreset = (c: SupabaseClient, i: { presetId: string; expectedVersion: number }) =>
  planningWrite<{ deleted: string }>(c, "delete_capture_preset", { p_preset_id: i.presetId, p_expected_version: i.expectedVersion });
