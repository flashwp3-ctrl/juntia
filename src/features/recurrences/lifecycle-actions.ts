"use server";
// 007 PR A2c · T073 · Las escrituras del ciclo de vida (07·11) por src/lib/db/recurrences.ts, con el cliente de la petición y nunca
// con la clave secreta (contracts/db-api.md): pausar, reanudar, finalizar y eliminar, cada una con la versión de la regla que leyó
// la pantalla (`expected_version`) y, en finalizar y eliminar, la lista exacta de la vista previa (`expected_cancellations`, R7),
// que la base vuelve a calcular bajo el bloqueo y compara (occurrenceChanged). Reanudar un aporte va siempre, dentro de la base,
// por resume_goal_contribution: meta activa bajo su bloqueo (ADR-018 §3.1, §4; R20). Devuelven `ok`, `rejected` o `unknown`;
// con `ok`, y cuando «Comprobar estado» recupera `completed`, `revalidatePath("/", "layout")` (ADR-020).
import { revalidatePath } from "next/cache";
import { runWrite, type WriteOutcome, type WriteStatusOutcome } from "@/features/shared/write-result";
import { deleteRecurringRule, endRecurringRule, pauseRecurringRule, recurringEndPreview, resumeRecurringRule, type ExpectedCancellation } from "@/lib/db/recurrences";
import { writeStatus } from "@/lib/db/write-status";
import { createClient } from "@/lib/supabase/server";
import type { EndPreviewData } from "./lifecycle-model";
import { isKey } from "./rule-payload";

const INVALID = { status: "rejected", error: "invalid" } as const;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_VERSION = 2_147_483_647;
const record = (input: unknown) => (typeof input === "object" && input !== null && !Array.isArray(input) ? (input as Record<string, unknown>) : null);

type Versioned = { idempotencyKey: string; ruleId: string; expectedVersion: number };
function versioned(raw: Record<string, unknown> | null): Versioned | null {
  if (!raw || !isKey(raw.idempotencyKey) || !isKey(raw.ruleId) || typeof raw.expectedVersion !== "number" || !Number.isInteger(raw.expectedVersion)
    || raw.expectedVersion < 1 || raw.expectedVersion > MAX_VERSION) return null;
  return { idempotencyKey: raw.idempotencyKey, ruleId: raw.ruleId, expectedVersion: raw.expectedVersion };
}
/** La lista de vuelta, en su forma; el contenido lo compara la base con la que calcula bajo el bloqueo. */
function expectedOf(value: unknown): ExpectedCancellation[] | null {
  if (!Array.isArray(value)) return null;
  const out = value.map(record).filter((e): e is Record<string, unknown> => e !== null && Number.isInteger(e.position) && (e.position as number) >= 1
    && typeof e.planned_date === "string" && DATE.test(e.planned_date) && Number.isInteger(e.version_no) && (e.version_no as number) >= 1)
    .map((e) => ({ position: e.position as number, planned_date: e.planned_date as string, version_no: e.version_no as number }));
  return out.length === value.length ? out : null;
}

async function written<T>(write: () => Promise<T>): Promise<WriteOutcome<T>> {
  const outcome = await runWrite(write);
  if (outcome.status === "ok") revalidatePath("/", "layout");
  return outcome;
}

/** La vista previa de finalizar o eliminar (recurring_end_preview): si tiene historia y la lista exacta. Una lectura, sin efectos. */
export async function endPreviewAction(input: unknown): Promise<{ ok: true; value: EndPreviewData } | { ok: false }> {
  const raw = record(input);
  if (!raw || !isKey(raw.ruleId) || (raw.mode !== "end" && raw.mode !== "delete")) return { ok: false };
  try {
    const p = await recurringEndPreview(await createClient(), { ruleId: raw.ruleId, mode: raw.mode });
    const expected = expectedOf(p.expected);
    return expected ? { ok: true, value: { hasHistory: Boolean(p.has_history), expected } } : { ok: false };
  } catch {
    return { ok: false };
  }
}

export type LifecycleVersion = { version: number };
export async function pauseRecurrenceAction(input: unknown): Promise<WriteOutcome<LifecycleVersion>> {
  const v = versioned(record(input));
  if (!v) return INVALID;
  return written(async () => ({ version: Number((await pauseRecurringRule(await createClient(), v)).version) }));
}
export async function resumeRecurrenceAction(input: unknown): Promise<WriteOutcome<LifecycleVersion>> {
  const v = versioned(record(input));
  if (!v) return INVALID;
  return written(async () => ({ version: Number((await resumeRecurringRule(await createClient(), v)).version) }));
}

export type Ended = { cancelledCount: number };
export async function endRecurrenceAction(input: unknown): Promise<WriteOutcome<Ended>> {
  const raw = record(input);
  const v = versioned(raw);
  const expected = raw ? expectedOf(raw.expected) : null;
  if (!v || !expected) return INVALID;
  return written(async () => ({ cancelledCount: Number((await endRecurringRule(await createClient(), { ...v, expected })).cancelled_count ?? 0) }));
}

export type Deleted = { disposition: "deleted" | "archived" };
const deleted = (r: Record<string, unknown>): Deleted => ({ disposition: r.disposition === "archived" ? "archived" : "deleted" });
export async function deleteRecurrenceAction(input: unknown): Promise<WriteOutcome<Deleted>> {
  const raw = record(input);
  const v = versioned(raw);
  const expected = raw ? expectedOf(raw.expected) : null;
  if (!v || !expected) return INVALID;
  return written(async () => deleted(await deleteRecurringRule(await createClient(), { ...v, expected })));
}

const ACTIONS: ReadonlySet<string> = new Set(["pause_recurring_rule", "resume_recurring_rule", "end_recurring_rule", "delete_recurring_rule"]);
/** «Comprobar estado» (FR-093): lee `write_status`, que no reejecuta nada; si la escritura quedó hecha, invalida como un `ok`. */
export async function lifecycleWriteStatusAction<T>(input: unknown): Promise<WriteStatusOutcome<T>> {
  const value = record(input);
  if (!value || typeof value.action !== "string" || !ACTIONS.has(value.action) || !isKey(value.idempotencyKey)) return { state: "error" };
  try {
    const status = await writeStatus(await createClient(), value.action, value.idempotencyKey);
    if (status.state !== "completed") return { state: "not_found" };
    revalidatePath("/", "layout");
    const r = (record(status.result) ?? {}) as Record<string, unknown>;
    const v = value.action === "delete_recurring_rule" ? deleted(r)
      : value.action === "end_recurring_rule" ? { cancelledCount: Number(r.cancelled_count ?? 0) } : { version: Number(r.version) };
    return { state: "completed", value: v as T };
  } catch {
    return { state: "error" };
  }
}
