"use server";
// 007 · PR C · escrituras de los Atajos por src/lib/db/presets.ts, con el cliente de la petición y nunca con la clave
// secreta (ADR-019 §8). Cada una devuelve `ok`, `rejected` con su error de dominio o `unknown` (write-result.ts). Las dos
// altas llevan la clave de idempotencia que nace al abrir la hoja (P6); la edición y el borrado, la versión vista. El
// navegador manda solo lo que la persona decide, en pesos; aquí se pasa a unidades menores.
import { revalidatePath } from "next/cache";
import type { SplitMode } from "@/domain/allocations";
import type { CapturePreset, PresetScope } from "@/domain/presets";
import { CATEGORY_CATALOG, type CategoryId, type TransactionType } from "@/domain/transactions";
import { runWrite, type WriteOutcome } from "@/features/shared/write-result";
import { createPreset, createPresetFromTransaction, deletePreset, updatePreset, type PresetFields } from "@/lib/db/presets";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PESOS = /^[1-9][0-9]{0,8}$/;
const PARTS = /^[0-9]{1,9}$/;
const MODES: readonly SplitMode[] = ["equal", "percent", "amount"];
const INVALID = { status: "rejected", error: "invalid" } as const;
const record = (input: unknown) => (typeof input === "object" && input !== null && !Array.isArray(input) ? (input as Record<string, unknown>) : null);
const isUuid = (value: unknown): value is string => typeof value === "string" && UUID.test(value);
const isVersion = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value >= 1;
const isScope = (value: unknown): value is PresetScope => value === "me" || value === "couple";
const minor = (pesos: string) => (BigInt(pesos) * 100n).toString();

/** Nombre de 1 a 40, importe en pesos opcional y nota opcional de hasta 140 (validación previa; la definitiva es JT503). */
function parseCommon(raw: Record<string, unknown>) {
  const { name, amountPesos } = raw;
  if (typeof name !== "string" || name.trim() === "" || [...name.trim()].length > 40) return null;
  if (amountPesos !== null && (typeof amountPesos !== "string" || !PESOS.test(amountPesos))) return null;
  return { name: name.trim(), amountMinor: amountPesos === null ? null : minor(amountPesos) };
}

/**
 * El reparto de uno de la pareja: pagador, modo y, según el modo, los dos porcentajes o las partes en pesos. Con
 * `splitMode: null`, solo el pagador (I1; ADR-019 §5), sin porcentajes ni partes.
 */
function parseSplit(value: unknown): PresetFields["split"] | undefined {
  if (value === null) return null;
  const raw = record(value);
  if (!raw || !isUuid(raw.payerUserId)) return undefined;
  if (raw.splitMode === null) {
    const empty = (v: unknown) => v === null || v === undefined;
    return empty(raw.splitPercents) && empty(raw.partsPesos) ? { payerUserId: raw.payerUserId, splitMode: null, splitPercents: null, parts: null } : undefined;
  }
  if (!MODES.includes(raw.splitMode as SplitMode)) return undefined;
  const splitMode = raw.splitMode as SplitMode;
  const percents = raw.splitPercents;
  const parts = record(raw.partsPesos);
  if (splitMode === "percent" && !(Array.isArray(percents) && percents.length === 2 && percents.every((p) => Number.isInteger(p) && p >= 0 && p <= 100))) return undefined;
  if (splitMode === "amount" && !(parts && Object.keys(parts).length === 2 && Object.entries(parts).every(([id, p]) => UUID.test(id) && typeof p === "string" && PARTS.test(p)))) return undefined;
  return {
    payerUserId: raw.payerUserId, splitMode,
    splitPercents: splitMode === "percent" ? (percents as number[]) : null,
    parts: splitMode === "amount" ? Object.fromEntries(Object.entries(parts!).map(([id, p]) => [id, minor(p as string)])) : null,
  };
}

function parseFields(raw: Record<string, unknown>, kind: TransactionType): PresetFields | null {
  const common = parseCommon(raw);
  const { categoryId, note } = raw;
  if (!common || !CATEGORY_CATALOG.some((c) => c.id === categoryId && c.kind === kind)) return null;
  if (note !== null && (typeof note !== "string" || [...note.trim()].length > 140)) return null;
  const split = parseSplit(raw.split ?? null);
  if (split === undefined) return null;
  return { ...common, categoryId: categoryId as CategoryId, note: note === null || note.trim() === "" ? null : note.trim(), split };
}

async function written<T>(write: () => Promise<T>): Promise<WriteOutcome<T>> {
  const outcome = await runWrite(write);
  if (outcome.status === "ok") revalidatePath("/", "layout");
  return outcome;
}

/** 07·14c: alta a mano. El ingreso es solo privado, y uno privado no lleva reparto (§2). */
export async function createPresetAction(input: unknown): Promise<WriteOutcome<CapturePreset>> {
  const raw = record(input);
  if (!raw || !isUuid(raw.idempotencyKey) || !isScope(raw.scope) || (raw.kind !== "expense" && raw.kind !== "income")) return INVALID;
  const kind = raw.kind as TransactionType;
  const fields = parseFields(raw, kind);
  if (!fields || (raw.scope === "me" && fields.split !== null) || (raw.scope === "couple" && kind !== "expense")) return INVALID;
  const { idempotencyKey, scope } = raw as { idempotencyKey: string; scope: PresetScope };
  return written(async () => createPreset(await createClient(), { ...fields, idempotencyKey, scope, kind }));
}

/** 07·14d: alta desde un movimiento visible. El servidor copia la lista cerrada; aquí solo nombre, contexto e importe. */
export async function createPresetFromTransactionAction(input: unknown): Promise<WriteOutcome<CapturePreset>> {
  const raw = record(input);
  const common = raw ? parseCommon(raw) : null;
  if (!raw || !common || !isUuid(raw.idempotencyKey) || !isUuid(raw.transactionId) || !isScope(raw.scope)) return INVALID;
  const { idempotencyKey, transactionId, scope } = raw as { idempotencyKey: string; transactionId: string; scope: PresetScope };
  return written(async () => createPresetFromTransaction(await createClient(), { idempotencyKey, transactionId, scope, ...common }));
}

/** Editar con la versión vista. El contexto y el tipo no cambian (P6): el tipo solo decide qué categorías valen. */
export async function updatePresetAction(input: unknown): Promise<WriteOutcome<CapturePreset>> {
  const raw = record(input);
  if (!raw || !isUuid(raw.presetId) || !isVersion(raw.expectedVersion) || (raw.kind !== "expense" && raw.kind !== "income")) return INVALID;
  const fields = parseFields(raw, raw.kind as TransactionType);
  if (!fields) return INVALID;
  const { presetId, expectedVersion } = raw as { presetId: string; expectedVersion: number };
  return written(async () => updatePreset(await createClient(), { ...fields, presetId, expectedVersion }));
}

export async function deletePresetAction(input: unknown): Promise<WriteOutcome<{ deleted: string }>> {
  const raw = record(input);
  if (!raw || !isUuid(raw.presetId) || !isVersion(raw.expectedVersion)) return INVALID;
  const { presetId, expectedVersion } = raw as { presetId: string; expectedVersion: number };
  return written(async () => deletePreset(await createClient(), { presetId, expectedVersion }));
}
