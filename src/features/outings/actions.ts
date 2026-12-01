"use server";
// 006 PR B · escrituras de Planes por src/lib/db/outings.ts, con el cliente de la petición y nunca con la clave secreta
// (FR-003; contracts/db-api.md). Cada una devuelve `ok`, `rejected` con su error de dominio o `unknown` (write-result.ts);
// la clave de idempotencia la trae el navegador (nace al abrir la hoja). El navegador manda solo lo que la persona decide:
// nombre, fechas, presupuesto en pesos, tipo, plan, gastos. Tras escribir, `revalidatePath` del layout.
import { revalidatePath } from "next/cache";
import { moneyFromPesos } from "@/domain/money";
import { runWrite, type WriteOutcome } from "@/features/shared/write-result";
import type { PickerPlan } from "./model";
import { closeOuting, createOuting, expenseOutings, listOutings, outingCandidates, outingDeletePreview, type OutingCandidateTransport, deleteOuting, reopenOuting, setExpenseOuting, tagExpenses, updateOuting, type OutingResult,
  type OutingScope, type OutingType } from "@/lib/db/outings";
import { createClient } from "@/lib/supabase/server";
import { writeStatus } from "@/lib/db/write-status";
import type { WriteStatusOutcome } from "@/features/shared/write-result";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE = /^[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/;
const PESOS = /^[1-9][0-9]{0,8}$/;
const TYPES: readonly OutingType[] = ["trip", "outing", "event", "other"];
const INVALID = { status: "rejected", error: "invalid" } as const;
const record = (input: unknown) => (typeof input === "object" && input !== null ? (input as Record<string, unknown>) : null);
const isKey = (value: unknown): value is string => typeof value === "string" && UUID.test(value);
const isVersion = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value >= 1;
const isDate = (value: unknown): value is string | null => value === null || (typeof value === "string" && DATE.test(value));

export type SavedOuting = { id: string; scope: OutingScope; name: string; status: "active" | "closed"; version: number };
const toSaved = (row: OutingResult): SavedOuting => ({ id: row.id, scope: row.scope, name: row.name, status: row.status, version: row.version });

type Fields = { idempotencyKey: string; name: string; startsOn: string | null; endsOn: string | null; budgetPesos: string | null; outingType: OutingType | null };
/** Validación previa: la definitiva es la de la base (JT303, JT304, JT002). */
function parseFields(raw: Record<string, unknown>): Fields | null {
  const { idempotencyKey, name, startsOn, endsOn, budgetPesos, outingType } = raw;
  if (!isKey(idempotencyKey) || typeof name !== "string" || name.trim() === "" || [...name.trim()].length > 60) return null;
  if (!isDate(startsOn) || !isDate(endsOn)) return null;
  if (budgetPesos !== null && (typeof budgetPesos !== "string" || !PESOS.test(budgetPesos))) return null;
  if (outingType !== null && !TYPES.includes(outingType as OutingType)) return null;
  return { idempotencyKey, name: name.trim(), startsOn, endsOn, budgetPesos: budgetPesos as string | null, outingType: outingType as OutingType | null };
}
const fields = (f: Fields) => ({ name: f.name, startsOn: f.startsOn, endsOn: f.endsOn, outingType: f.outingType,
  budget: f.budgetPesos === null ? null : moneyFromPesos(BigInt(f.budgetPesos)) });

async function written<T>(write: () => Promise<T>): Promise<WriteOutcome<T>> {
  const outcome = await runWrite(write);
  if (outcome.status === "ok") revalidatePath("/", "layout");
  return outcome;
}

export async function createOutingAction(input: unknown): Promise<WriteOutcome<SavedOuting>> {
  const raw = record(input);
  const f = raw ? parseFields(raw) : null;
  if (!raw || !f || (raw.scope !== "me" && raw.scope !== "couple")) return INVALID;
  const scope = raw.scope as OutingScope;
  return written(async () => toSaved(await createOuting(await createClient(), { ...fields(f), idempotencyKey: f.idempotencyKey, scope })));
}

export async function updateOutingAction(input: unknown): Promise<WriteOutcome<SavedOuting>> {
  const raw = record(input);
  const f = raw ? parseFields(raw) : null;
  if (!raw || !f || !isKey(raw.outingId) || !isVersion(raw.expectedVersion)) return INVALID;
  const { outingId, expectedVersion } = raw as { outingId: string; expectedVersion: number };
  return written(async () => toSaved(await updateOuting(await createClient(), { ...fields(f), idempotencyKey: f.idempotencyKey, outingId, expectedVersion })));
}

function versioned(raw: Record<string, unknown> | null) {
  return raw && isKey(raw.idempotencyKey) && isKey(raw.outingId) && isVersion(raw.expectedVersion)
    ? { idempotencyKey: raw.idempotencyKey, outingId: raw.outingId, expectedVersion: raw.expectedVersion } : null;
}
export async function closeOutingAction(input: unknown): Promise<WriteOutcome<SavedOuting>> {
  const v = versioned(record(input));
  return v ? written(async () => toSaved(await closeOuting(await createClient(), v))) : INVALID;
}
export async function reopenOutingAction(input: unknown): Promise<WriteOutcome<SavedOuting>> {
  const v = versioned(record(input));
  return v ? written(async () => toSaved(await reopenOuting(await createClient(), v))) : INVALID;
}
export async function deleteOutingAction(input: unknown): Promise<WriteOutcome<{ deleted: string }>> {
  const v = versioned(record(input));
  return v ? written(async () => deleteOuting(await createClient(), v)) : INVALID;
}

/** «Añadir gastos» (FR-014): de 1 a 200 gastos distintos, todo o nada. */
export async function tagExpensesAction(input: unknown): Promise<WriteOutcome<{ outingId: string; tagged: number }>> {
  const raw = record(input);
  const ids = raw?.transactionIds;
  if (!raw || !isKey(raw.idempotencyKey) || !isKey(raw.outingId) || !Array.isArray(ids) || ids.length < 1 || ids.length > 200
    || !ids.every(isKey) || new Set(ids).size !== ids.length) return INVALID;
  const { idempotencyKey, outingId } = raw as { idempotencyKey: string; outingId: string };
  return written(async () => {
    const result = await tagExpenses(await createClient(), { idempotencyKey, outingId, transactionIds: ids as string[] });
    return { outingId: result.outing_id, tagged: result.tagged };
  });
}

/** Campo «Plan» de Editar gasto (FR-052): poner, cambiar o quitar (`outingId: null`). */
export async function setExpenseOutingAction(input: unknown): Promise<WriteOutcome<{ transactionId: string; outingId: string | null }>> {
  const raw = record(input);
  if (!raw || !isKey(raw.idempotencyKey) || !isKey(raw.transactionId) || (raw.outingId !== null && !isKey(raw.outingId))) return INVALID;
  const { idempotencyKey, transactionId, outingId } = raw as { idempotencyKey: string; transactionId: string; outingId: string | null };
  return written(async () => {
    const result = await setExpenseOuting(await createClient(), { idempotencyKey, transactionId, outingId });
    return { transactionId: result.transaction_id, outingId: result.outing_id };
  });
}

/** 06·8: el número de la confirmación de eliminar (los gastos activos que quien elimina ve; FR-044, Q14). */
export async function deletePreviewAction(input: unknown): Promise<{ ok: true; count: number } | { ok: false }> {
  const raw = record(input);
  if (!raw || !isKey(raw.outingId)) return { ok: false };
  try {
    return { ok: true, count: (await outingDeletePreview(await createClient(), raw.outingId)).visible_count };
  } catch {
    return { ok: false };
  }
}

/** 06·4: los gastos que se pueden añadir. F44-1: en Nosotros no viajan los privados propios (decisión del 1 dic 2026). */
export async function candidatesAction(input: unknown): Promise<{ ok: true; rows: OutingCandidateTransport[] } | { ok: false }> {
  const raw = record(input);
  if (!raw || !isKey(raw.outingId) || (raw.context !== "me" && raw.context !== "us")) return { ok: false };
  try {
    const rows = await outingCandidates(await createClient(), raw.outingId);
    return { ok: true, rows: raw.context === "us" ? rows.filter((row) => row.context === "us") : rows };
  } catch {
    return { ok: false };
  }
}

/** Campo «Plan» de Editar gasto (06·5f; FR-052): el plan actual del gasto y los activos que quien edita ve. */
export async function expensePlanAction(input: unknown): Promise<{ ok: true; current: PickerPlan | null; plans: PickerPlan[] } | { ok: false }> {
  const raw = record(input);
  if (!raw || !isKey(raw.transactionId)) return { ok: false };
  try {
    const client = await createClient();
    const [links, rows] = await Promise.all([expenseOutings(client, [raw.transactionId]), listOutings(client)]);
    const link = links[0];
    const plans = rows.map((r): PickerPlan => ({ id: r.id, scope: r.scope, name: r.name, startsOn: r.starts_on, endsOn: r.ends_on, status: r.status, createdAt: r.created_at }));
    const current = link ? plans.find((p) => p.id === link.outing_id) ?? { id: link.outing_id, scope: link.outing_scope, name: link.outing_name, startsOn: null, endsOn: null, status: link.outing_status, createdAt: "" } : null;
    return { ok: true, current, plans: plans.filter((p) => p.status === "active") };
  } catch {
    return { ok: false };
  }
}

/** Selector de Anotar (FR-050): los planes activos que quien anota ve, sin cifras; la hoja filtra por su contexto. */
export async function pickerOutingsAction(): Promise<{ ok: true; plans: PickerPlan[] } | { ok: false }> {
  try {
    const rows = await listOutings(await createClient());
    return { ok: true, plans: rows.filter((r) => r.status === "active").map((r) => ({ id: r.id, scope: r.scope, name: r.name, startsOn: r.starts_on,
      endsOn: r.ends_on, status: r.status, createdAt: r.created_at })) };
  } catch {
    return { ok: false };
  }
}

const STATUS_ACTIONS = ["create_outing", "update_outing", "close_outing", "reopen_outing", "delete_outing", "tag_expenses", "set_expense_outing"] as const;
/** «Comprobar estado» (FR-093): lee write_status de la propia intención; nunca la repite. */
export async function outingWriteStatusAction<T = unknown>(input: unknown): Promise<WriteStatusOutcome<T>> {
  const raw = record(input);
  if (!raw || typeof raw.action !== "string" || !(STATUS_ACTIONS as readonly string[]).includes(raw.action) || !isKey(raw.idempotencyKey)) return { state: "error" };
  return (await readStatus(raw.action, raw.idempotencyKey)) as WriteStatusOutcome<T>;
}
async function readStatus(action: string, idempotencyKey: string): Promise<WriteStatusOutcome<unknown>> {
  const raw = { action };
  try {
    const status = await writeStatus(await createClient(), action, idempotencyKey);
    if (status.state === "not_found") return { state: "not_found" };
    const result = status.result as Record<string, unknown>;
    switch (raw.action as (typeof STATUS_ACTIONS)[number]) {
      case "create_outing": case "update_outing": case "close_outing": case "reopen_outing": return { state: "completed", value: toSaved(result as unknown as OutingResult) };
      case "delete_outing": return { state: "completed", value: { deleted: String(result.deleted) } };
      case "tag_expenses": return { state: "completed", value: { outingId: String(result.outing_id), tagged: Number(result.tagged) } };
      case "set_expense_outing": return { state: "completed", value: { transactionId: String(result.transaction_id), outingId: (result.outing_id as string | null) ?? null } };
    }
  } catch {
    return { state: "error" };
  }
}
