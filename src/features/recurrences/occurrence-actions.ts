"use server";
// 007 PR A2b · Escrituras y lecturas de una instancia (07·8–07·10) por src/lib/db/recurrences.ts, con el cliente de la petición
// y nunca con la clave secreta (contracts/db-api.md). Toda escritura lleva la identidad completa de la instancia (research R7):
// regla, posición, fecha prevista y versión. Cada una devuelve `ok`, `rejected` con su error de dominio o `unknown`
// (write-result.ts); la clave de idempotencia nace al abrir la hoja. ADR-020: con `ok`, y cuando «Comprobar estado» recupera
// `completed`, `revalidatePath("/", "layout")`. El Deshacer de 6 s no vive aquí: usa la anulación de MVP-1 (research R9).
import { revalidatePath } from "next/cache";
import { runWrite, type WriteOutcome, type WriteStatusOutcome } from "@/features/shared/write-result";
import {
  confirmContributionOccurrence, confirmExpenseOccurrence, confirmIncomeOccurrence, linkOccurrence, recurringLinkSearchPage, recurringLinkSuggestions,
  skipOccurrence, unskipOccurrence, type ConfirmResult, type LinkCandidateTransport, type OccurrenceIdentity,
} from "@/lib/db/recurrences";
import { writeStatus } from "@/lib/db/write-status";
import { createClient } from "@/lib/supabase/server";
import { isKey } from "./rule-payload";

const INVALID = { status: "rejected", error: "invalid" } as const;
const record = (input: unknown) => (typeof input === "object" && input !== null && !Array.isArray(input) ? (input as Record<string, unknown>) : null);
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MINOR = /^[1-9]\d{0,14}$/;
/** Una parte de los fondos de una meta: puede ser 0 (todo propio o todo pedido), nunca negativa ni con decimales. */
const PART = /^(0|[1-9]\d{0,14})$/;
/** Una parte del reparto en unidades menores: entera y no negativa; una de las dos puede ser 0 (p. ej. 0/100). */
const SHARE = /^(0|[1-9]\d{0,14})$/;

/** La identidad de la instancia (R7) tal como la manda el navegador, comprobada en su forma; el servidor la compara bajo el bloqueo. */
function identityOf(raw: Record<string, unknown>): (OccurrenceIdentity & { idempotencyKey: string }) | null {
  if (!isKey(raw.idempotencyKey) || !isKey(raw.ruleId) || !Number.isInteger(raw.position) || (raw.position as number) < 1
    || typeof raw.plannedDate !== "string" || !DATE.test(raw.plannedDate) || !Number.isInteger(raw.versionNo) || (raw.versionNo as number) < 1) return null;
  return { idempotencyKey: raw.idempotencyKey, ruleId: raw.ruleId, position: raw.position as number, plannedDate: raw.plannedDate, versionNo: raw.versionNo as number };
}

async function written<T>(write: () => Promise<T>): Promise<WriteOutcome<T>> {
  const outcome = await runWrite(write);
  if (outcome.status === "ok") revalidatePath("/", "layout");
  return outcome;
}

/** Lo que la hoja necesita después de confirmar: el movimiento creado, para el Deshacer de 6 s (research R9). */
export type ConfirmedOccurrence = { kind: "transaction"; id: string; version: number } | { kind: "goal_entry"; id: string };
function confirmed(r: ConfirmResult | Record<string, unknown>): ConfirmedOccurrence {
  const m = (record((r as Record<string, unknown>).movement) ?? {}) as Record<string, unknown>;
  return m.kind === "goal_entry" ? { kind: "goal_entry", id: String(m.entry_id) } : { kind: "transaction", id: String(m.transaction_id), version: Number(m.version) };
}

/**
 * Los borradores, con la lista blanca de cada función (contracts/db-api.md): el gasto, importe, pagador y reparto (estos tres
 * solo en Nosotros) y, con meta (07·8e, A2c), `goal_id`, `own_minor` y `requested_minor`; el ingreso, importe; el aporte,
 * `funding_mode`. Una clave de más no viaja: la base la rechazaría con JT407.
 * El reparto incluye `parts`: con otro importe u otro modo, las de la versión no suman y la base respondía JT110 (corrida T079
 * de A2c). Aquí solo se comprueba su forma; que sumen el importe con el redondeo de ADR-002 lo valida la base.
 */
function draftOf(kind: string, context: unknown, raw: unknown): Record<string, unknown> | null | undefined {
  if (raw === null) return null;
  const d = record(raw);
  if (!d) return undefined;
  const goalKeys = ["goal_id", "own_minor", "requested_minor"];
  const allowed = kind === "expense" ? (context === "us" ? ["amount_minor", "payer_user_id", "split_mode", "split_percents", "parts", ...goalKeys] : ["amount_minor", ...goalKeys])
    : kind === "income" ? ["amount_minor"] : ["funding_mode"];
  if (!Object.keys(d).every((k) => allowed.includes(k))) return undefined;
  // 07·8e (A2c): con meta, las tres claves juntas y el importe; el uso total (propio + pedido) > 0; en Yo nada pedido al otro.
  // La base recalcula y valida saldos, disponibles y el tope del gasto (create_expense_with_goal, FR-090).
  if (goalKeys.some((k) => k in d)) {
    if (!goalKeys.every((k) => k in d) || !("amount_minor" in d) || !isKey(d.goal_id)) return undefined;
    if (typeof d.own_minor !== "string" || !PART.test(d.own_minor) || typeof d.requested_minor !== "string" || !PART.test(d.requested_minor)) return undefined;
    if (d.own_minor === "0" && d.requested_minor === "0") return undefined;
    if (context !== "us" && d.requested_minor !== "0") return undefined;
  }
  if ("amount_minor" in d && (typeof d.amount_minor !== "string" || !MINOR.test(d.amount_minor))) return undefined;
  if (kind === "income" && !("amount_minor" in d)) return undefined;
  if ("payer_user_id" in d && !isKey(d.payer_user_id)) return undefined;
  if ("split_mode" in d && d.split_mode !== "equal" && d.split_mode !== "percent") return undefined;
  if ("split_percents" in d) {
    const p = d.split_percents;
    // F157-1: null quita los porcentajes de la versión, y solo tiene sentido al pasar a 50/50.
    if (p === null) { if (d.split_mode !== "equal") return undefined; }
    else if (!Array.isArray(p) || p.length !== 2 || !p.every((x) => Number.isInteger(x) && x >= 0 && x <= 100) || p[0] + p[1] !== 100 || d.split_mode !== "percent") return undefined;
  } else if (d.split_mode === "percent") return undefined;
  if ("parts" in d) {
    const parts = record(d.parts);
    const entries = parts ? Object.entries(parts) : [];
    if (entries.length !== 2 || !entries.every(([user, value]) => isKey(user) && typeof value === "string" && SHARE.test(value))) return undefined;
  }
  if ("funding_mode" in d && d.funding_mode !== "reserved" && d.funding_mode !== "transferred_declared") return undefined;
  return d;
}

/** T063, T069, T071: confirmar un gasto, un ingreso o un aporte. `draft` nulo es el toque único (SC-004). */
export async function confirmOccurrenceAction(input: unknown): Promise<WriteOutcome<ConfirmedOccurrence>> {
  const raw = record(input);
  const id = raw ? identityOf(raw) : null;
  if (!raw || !id || typeof raw.effectiveDate !== "string" || !DATE.test(raw.effectiveDate)) return INVALID;
  const kind = raw.kind;
  if (kind !== "expense" && kind !== "income" && kind !== "goal_contribution") return INVALID;
  const draft = draftOf(kind, raw.context, raw.draft ?? null);
  if (draft === undefined) return INVALID;
  const effectiveDate = raw.effectiveDate;
  if (kind === "income") {
    // ADR-016 §7.2: el toque único lleva el importe que la pantalla mostró; si la versión cambió, el servidor da occurrenceChanged.
    const shown = raw.shownAmountMinor ?? null;
    if (shown !== null && (typeof shown !== "string" || !MINOR.test(shown))) return INVALID;
    if (draft === null && shown === null) return INVALID;
    return written(async () => confirmed(await confirmIncomeOccurrence(await createClient(), { ...id, effectiveDate, draft, shownAmountMinor: shown as string | null })));
  }
  if (kind === "goal_contribution") {
    return written(async () => confirmed(await confirmContributionOccurrence(await createClient(), { ...id, effectiveDate,
      draft: draft as { funding_mode: "reserved" | "transferred_declared" } | null })));
  }
  return written(async () => confirmed(await confirmExpenseOccurrence(await createClient(), { ...id, effectiveDate, draft })));
}

/** T064: vincular un movimiento que ya existe (sin crear otro, sin Deshacer: research R9). */
export async function linkOccurrenceAction(input: unknown): Promise<WriteOutcome<{ linked: true }>> {
  const raw = record(input);
  const id = raw ? identityOf(raw) : null;
  if (!raw || !id) return INVALID;
  const transactionId = raw.transactionId ?? null;
  const goalEntryId = raw.goalEntryId ?? null;
  if ((transactionId === null) === (goalEntryId === null) || (transactionId !== null && !isKey(transactionId)) || (goalEntryId !== null && !isKey(goalEntryId))) return INVALID;
  return written(async () => {
    await linkOccurrence(await createClient(), { ...id, transactionId: transactionId as string | null, goalEntryId: goalEntryId as string | null });
    return { linked: true as const };
  });
}

/** T065: omitir (también por adelantado, D3) y deshacer la omisión con la precedencia de ADR-016 §6.4. */
export async function skipOccurrenceAction(input: unknown): Promise<WriteOutcome<{ skipped: true }>> {
  const raw = record(input);
  const id = raw ? identityOf(raw) : null;
  if (!id) return INVALID;
  return written(async () => { await skipOccurrence(await createClient(), id); return { skipped: true as const }; });
}
export async function unskipOccurrenceAction(input: unknown): Promise<WriteOutcome<{ unskipped: true }>> {
  const raw = record(input);
  const id = raw ? identityOf(raw) : null;
  if (!id) return INVALID;
  return written(async () => { await unskipOccurrence(await createClient(), id); return { unskipped: true as const }; });
}

const ACTIONS: ReadonlySet<string> = new Set(["confirm_expense_occurrence", "confirm_income_occurrence", "confirm_contribution_occurrence", "link_occurrence",
  "skip_occurrence", "unskip_occurrence"]);
/** «Comprobar estado» (FR-093): lee `write_status`, que no reejecuta nada; si la escritura quedó hecha, invalida como un `ok`. */
export async function occurrenceWriteStatusAction<T>(input: unknown): Promise<WriteStatusOutcome<T>> {
  const value = record(input);
  if (!value || typeof value.action !== "string" || !ACTIONS.has(value.action) || !isKey(value.idempotencyKey)) return { state: "error" };
  try {
    const status = await writeStatus(await createClient(), value.action, value.idempotencyKey);
    if (status.state !== "completed") return { state: "not_found" };
    revalidatePath("/", "layout");
    const r = (record(status.result) ?? {}) as Record<string, unknown>;
    const v = value.action.startsWith("confirm_") ? confirmed(r) : value.action === "link_occurrence" ? { linked: true }
      : value.action === "skip_occurrence" ? { skipped: true } : { unskipped: true };
    return { state: "completed", value: v as T };
  } catch {
    return { state: "error" };
  }
}

/** Un candidato de 07·9 tal como lo pinta la hoja: el movimiento, su fecha y su importe. Nunca uno privado de la otra persona (R8). */
export type LinkCandidate = { transactionId: string | null; goalEntryId: string | null; date: string; amountMinor: string; categoryId: string | null; description: string | null };
const candidate = (c: LinkCandidateTransport): LinkCandidate => ({
  transactionId: c.transaction_id, goalEntryId: c.goal_entry_id, date: c.movement_date, amountMinor: c.amount_minor, categoryId: c.category_id, description: c.description,
});
export type Read<T> = { ok: true; value: T } | { ok: false };

/** T061: hasta tres sugerencias, en el orden de ADR-016 §7.6. Una lectura que falla no es «sin sugerencias»: es un error. */
export async function linkSuggestionsAction(input: unknown): Promise<Read<LinkCandidate[]>> {
  const raw = record(input);
  if (!raw || !isKey(raw.ruleId) || !Number.isInteger(raw.position)) return { ok: false };
  try {
    return { ok: true, value: (await recurringLinkSuggestions(await createClient(), { ruleId: raw.ruleId, position: raw.position as number })).slice(0, 3).map(candidate) };
  } catch {
    return { ok: false };
  }
}

const SEARCH_PAGE = 20;
/** T061: la búsqueda manual, de 20 en 20 con el cursor del último resultado; sin ventana de fechas (R8). */
export async function linkSearchAction(input: unknown): Promise<Read<{ rows: LinkCandidate[]; more: boolean }>> {
  const raw = record(input);
  if (!raw || !isKey(raw.ruleId) || !Number.isInteger(raw.position)) return { ok: false };
  const query = typeof raw.query === "string" && raw.query.trim() !== "" ? raw.query.trim().slice(0, 80) : null;
  const after = record(raw.after);
  const cursor = after && typeof after.date === "string" && DATE.test(after.date) && isKey(after.id) ? { movementDate: after.date, id: after.id } : null;
  try {
    const rows = await recurringLinkSearchPage(await createClient(), { ruleId: raw.ruleId, position: raw.position as number, query, after: cursor, limit: SEARCH_PAGE + 1 });
    return { ok: true, value: { rows: rows.slice(0, SEARCH_PAGE).map(candidate), more: rows.length > SEARCH_PAGE } };
  } catch {
    return { ok: false };
  }
}
