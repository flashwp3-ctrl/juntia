"use server";
// 007 PR A2a · Escrituras de las reglas por src/lib/db/recurrences.ts, con el cliente de la petición y nunca con la clave secreta
// (contracts/db-api.md). Cada una devuelve `ok`, `rejected` con su error de dominio o `unknown` (write-result.ts); la clave de
// idempotencia nace al abrir la hoja. ADR-020 (PR #144): con `ok`, y cuando «Comprobar estado» recupera `completed`,
// `revalidatePath("/", "layout")`.
import { revalidatePath } from "next/cache";
import { activeCouple } from "@/features/couple/shared-load";
import { runWrite, type WriteOutcome, type WriteStatusOutcome } from "@/features/shared/write-result";
import { changeRecurringFrequency, createRecurringRule, updateRecurringRule } from "@/lib/db/recurrences";
import { writeStatus } from "@/lib/db/write-status";
import { createClient } from "@/lib/supabase/server";
import { isKey, parseRulePayload, withoutNullSplitPercents } from "./rule-payload";

const INVALID = { status: "rejected", error: "invalid" } as const;
const record = (input: unknown) => (typeof input === "object" && input !== null && !Array.isArray(input) ? (input as Record<string, unknown>) : null);

/** Lo que la hoja necesita después de crear: la regla y el recuento del servidor (T055: si difiere del aviso, manda este). */
export type CreatedRule = { ruleId: string; version: number; pastPendingCount: number };
const created = (r: Record<string, unknown>): CreatedRule => ({ ruleId: String(r.rule_id), version: Number(r.version), pastPendingCount: Number(r.past_pending_count ?? 0) });

async function written<T>(write: () => Promise<T>): Promise<WriteOutcome<T>> {
  const outcome = await runWrite(write);
  if (outcome.status === "ok") revalidatePath("/", "layout");
  return outcome;
}

export async function createRecurrenceAction(input: unknown): Promise<WriteOutcome<CreatedRule>> {
  const raw = record(input);
  if (!raw) return INVALID;
  // El reparto se calcula con el orden de ingreso a la pareja que lee el servidor, nunca con el que mande el navegador.
  const members = raw.context === "us" ? await activeCouple() : null;
  const rule = parseRulePayload(raw, members ? members.map(({ userId, joinOrder }) => ({ userId, joinOrder })) : null);
  if (!rule) return INVALID;
  return written(async () => created(await createRecurringRule(await createClient(), rule)));
}

export type UpdatedRule = { version: number };
export async function updateRecurrenceAction(input: unknown): Promise<WriteOutcome<UpdatedRule>> {
  const raw = record(input);
  if (!raw || !isKey(raw.idempotencyKey) || !isKey(raw.ruleId) || typeof raw.expectedVersion !== "number" || !Number.isInteger(raw.expectedVersion)
    || raw.expectedVersion < 1 || !record(raw.changes) || Object.keys(raw.changes as object).length === 0) return INVALID;
  const { idempotencyKey, ruleId, expectedVersion } = raw as { idempotencyKey: string; ruleId: string; expectedVersion: number };
  // La forma de cada cambio la comprueba la base (JT407): aquí solo las claves que admite `update_recurring_rule`.
  const changes = raw.changes as Record<string, unknown>;
  if (!Object.keys(changes).every((k) => EDITABLE.has(k))) return INVALID;
  return written(async () => {
    const r = await updateRecurringRule(await createClient(), { idempotencyKey, ruleId, expectedVersion, changes });
    return { version: Number(r.version) };
  });
}
const EDITABLE: ReadonlySet<string> = new Set(["name", "amount_kind", "amount_minor", "amount_min_minor", "amount_max_minor", "income_type", "certainty",
  "condition_text", "category_id", "payer_user_id", "split_mode", "split_percents", "parts", "responsible_user_id", "funding_mode", "day",
  "occurrence_count", "end_date", "once_date"]);

export type ChangedFrequency = { disposition: string; newRuleId: string | null; pastPendingCount: number };
export async function changeFrequencyAction(input: unknown): Promise<WriteOutcome<ChangedFrequency>> {
  const raw = record(input);
  if (!raw || !isKey(raw.idempotencyKey) || !isKey(raw.ruleId) || typeof raw.expectedVersion !== "number" || !Array.isArray(raw.expected)
    || !record(raw.newRule) || typeof raw.allowNoSuccessor !== "boolean") return INVALID;
  const expected = raw.expected.filter((e): e is { position: number; planned_date: string; version_no: number } => {
    const x = record(e);
    return !!x && Number.isInteger(x.position) && typeof x.planned_date === "string" && Number.isInteger(x.version_no);
  });
  if (expected.length !== raw.expected.length) return INVALID;
  const { idempotencyKey, ruleId, expectedVersion, allowNoSuccessor } = raw as { idempotencyKey: string; ruleId: string; expectedVersion: number;
    allowNoSuccessor: boolean };
  // La sucesora nace con create_recurring_rule: la versión que manda el navegador se normaliza aquí igual que al crear (F147-2).
  const given = raw.newRule as Record<string, unknown>;
  const version = record(given.version);
  const newRule = version ? { ...given, version: withoutNullSplitPercents(version) } : given;
  return written(async () => {
    const r = await changeRecurringFrequency(await createClient(), { idempotencyKey, ruleId, expectedVersion, expected, newRule, allowNoSuccessor });
    return { disposition: String(r.disposition), newRuleId: (r.new_rule_id as string | null) ?? null, pastPendingCount: Number(r.past_pending_count ?? 0) };
  });
}

const ACTIONS: ReadonlySet<string> = new Set(["create_recurring_rule", "update_recurring_rule", "change_recurring_frequency"]);
/** «Comprobar estado» (FR-093): si la escritura quedó hecha, invalida como un `ok` (ADR-020). */
export async function recurrenceWriteStatusAction<T>(input: unknown): Promise<WriteStatusOutcome<T>> {
  const value = record(input);
  if (!value || typeof value.action !== "string" || !ACTIONS.has(value.action) || !isKey(value.idempotencyKey)) return { state: "error" };
  try {
    const status = await writeStatus(await createClient(), value.action, value.idempotencyKey);
    if (status.state !== "completed") return { state: "not_found" };
    revalidatePath("/", "layout");
    const r = (record(status.result) ?? {}) as Record<string, unknown>;
    const v = value.action === "create_recurring_rule" ? created(r)
      : value.action === "update_recurring_rule" ? { version: Number(r.version) }
        : { disposition: String(r.disposition), newRuleId: (r.new_rule_id as string | null) ?? null, pastPendingCount: Number(r.past_pending_count ?? 0) };
    return { state: "completed", value: v as T };
  } catch {
    return { state: "error" };
  }
}
