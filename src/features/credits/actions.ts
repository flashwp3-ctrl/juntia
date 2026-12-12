"use server";
// 009 PR B · T022, T024, T025, T028 a T030 (FR-010, FR-030 a FR-034, FR-040, FR-043, FR-052, FR-075, FR-090). Las
// escrituras de Créditos por src/lib/db/credits.ts (PR A), con el cliente de la petición. La base es la autoridad (ADR-022
// §5): aquí solo se reconstruye la carga campo por campo; lo que no es parte del contrato no viaja. Los importes llegan
// como texto en pesos enteros y salen en unidades menores (bigint), nunca como `number` (ADR-022 §3). La clave de
// idempotencia nace por intento en el cliente y se repite al reintentar. `ok` y `completed` son éxito; los dos refrescan.
import { revalidatePath } from "next/cache";
import {
  archiveCredit, createCredit, recordCreditEvent, setCreditShares, updateCredit, voidCreditEvent,
  type CreditEventInput, type CreditUpdateInput, type CreditWriteResult,
} from "@/lib/db/credits";
import { writeStatus } from "@/lib/db/write-status";
import { createClient } from "@/lib/supabase/server";
import { creditOutcomeFromError, type CreditOutcome, type CreditSaved, type CreditStatusOutcome } from "./outcome";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE = /^\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])$/;
const PESOS = /^[0-9]{1,13}$/;
const INVALID: CreditOutcome = { status: "rejected", error: "creditInvalid" };

/** Las acciones de `idempotency_records` de cada escritura (las mismas que usa src/lib/db/credits.ts). */
export type CreditWriteAction = "create_credit" | "update_credit" | "archive_credit" | "record_credit_event" | "void_credit_event" | "set_credit_shares";
const ACTIONS: ReadonlySet<string> = new Set(["create_credit", "update_credit", "archive_credit", "record_credit_event", "void_credit_event", "set_credit_shares"]);

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj | null => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Obj) : null);
const isInt = (v: unknown, min: number, max: number): v is number => typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;
const minor = (v: unknown): bigint | null => (typeof v === "string" && PESOS.test(v) ? BigInt(v) * 100n : null);

export type TermsPayload = {
  name: string; legalHolder: string | null; startKind: "disbursement" | "anchor"; startDate: string; principal: string;
  rateEaMillionths: number; installment: string; termMonths: number; firstDueDate: string; payDay: number; recurringRuleId: string | null;
  /** Seguros y cargos desde la cuota 1, en pesos; «0» sin seguros. Viaja siempre: la base guarda 0 si llega nulo. */
  insurance: string;
};

function terms(v: Obj): CreditUpdateInput | null {
  const { name, legalHolder, startKind, startDate, principal, rateEaMillionths, installment, termMonths, firstDueDate, payDay, recurringRuleId, insurance } = v;
  if (typeof name !== "string" || name.trim() === "" || name.length > 80) return null;
  if (legalHolder !== null && (typeof legalHolder !== "string" || legalHolder.length > 120)) return null;
  if (startKind !== "disbursement" && startKind !== "anchor") return null;
  if (typeof startDate !== "string" || !DATE.test(startDate) || typeof firstDueDate !== "string" || !DATE.test(firstDueDate)) return null;
  const principalMinor = minor(principal), installmentMinor = minor(installment), insuranceMinor = minor(insurance);
  if (principalMinor === null || installmentMinor === null || insuranceMinor === null) return null;
  if (!isInt(rateEaMillionths, 0, 1_000_000) || !isInt(termMonths, 1, 480) || !isInt(payDay, 1, 31)) return null;
  if (recurringRuleId !== null && (typeof recurringRuleId !== "string" || !UUID.test(recurringRuleId))) return null;
  return {
    name: name.trim(), legalHolder: typeof legalHolder === "string" && legalHolder.trim() !== "" ? legalHolder.trim() : null, startKind, startDate,
    principalMinor, rateEaMillionths, installmentMinor, termMonths, firstDueDate, payDay, recurringRuleId: recurringRuleId as string | null, insuranceMinor,
  };
}

const saved = (r: CreditWriteResult): CreditSaved => ({ creditId: r.creditId, version: r.version, creditStatus: r.creditStatus });
const refresh = () => revalidatePath("/plan", "layout");

async function run(write: () => Promise<CreditWriteResult>): Promise<CreditOutcome> {
  try {
    const result = await write();
    refresh();
    return { status: "ok", value: saved(result) };
  } catch (error) {
    return creditOutcomeFromError(error);
  }
}

function keyed(input: unknown): { v: Obj; key: string } | null {
  const v = obj(input);
  if (!v || typeof v.idempotencyKey !== "string" || !UUID.test(v.idempotencyKey)) return null;
  return { v, key: v.idempotencyKey };
}
function versioned(v: Obj): { creditId: string; expectedVersion: number } | null {
  if (typeof v.creditId !== "string" || !UUID.test(v.creditId) || !isInt(v.expectedVersion, 1, 2_147_483_647)) return null;
  return { creditId: v.creditId, expectedVersion: v.expectedVersion };
}

/** Registrar un crédito (FR-010, FR-043), en el contexto que pintó la pantalla; los seguros van en las condiciones. */
export async function createCreditAction(input: unknown): Promise<CreditOutcome> {
  const k = keyed(input);
  const t = k && obj(k.v.terms) ? terms(obj(k.v.terms)!) : null;
  if (!k || !t || (k.v.context !== "me" && k.v.context !== "us")) return INVALID;
  const context = k.v.context;
  return run(async () => createCredit(await createClient(), { ...t, idempotencyKey: k.key, context }));
}

/** Editar las condiciones o el vínculo con la recurrencia (§4; FR-052): la base recalcula la tabla completa. */
export async function updateCreditAction(input: unknown): Promise<CreditOutcome> {
  const k = keyed(input);
  const ver = k ? versioned(k.v) : null;
  const t = k && obj(k.v.terms) ? terms(obj(k.v.terms)!) : null;
  if (!k || !ver || !t) return INVALID;
  return run(async () => updateCredit(await createClient(), { ...t, ...ver, idempotencyKey: k.key }));
}

/** Un abono, un cambio de cuota o de seguros, o el saldo del extracto (R5: una sola función para los cuatro). */
export async function recordCreditEventAction(input: unknown): Promise<CreditOutcome> {
  const k = keyed(input);
  const ver = k ? versioned(k.v) : null;
  const e = k ? obj(k.v.event) : null;
  if (!k || !ver || !e || typeof e.effectiveDate !== "string" || !DATE.test(e.effectiveDate)) return INVALID;
  const amountMinor = minor(e.amount);
  if (amountMinor === null) return INVALID;
  let event: CreditEventInput;
  if (e.kind === "prepayment") {
    if (e.mode !== "term" && e.mode !== "installment") return INVALID;
    event = { kind: "prepayment", effectiveDate: e.effectiveDate, amountMinor, mode: e.mode };
  } else if (e.kind === "statement") {
    if (typeof e.isAnchor !== "boolean") return INVALID;
    if (e.isAnchor && !isInt(e.remainingMonths, 1, 480)) return INVALID;
    event = { kind: "statement", effectiveDate: e.effectiveDate, amountMinor, isAnchor: e.isAnchor, ...(e.isAnchor ? { remainingMonths: e.remainingMonths as number } : {}) };
  } else if (e.kind === "installment" || e.kind === "insurance") {
    event = { kind: e.kind, effectiveDate: e.effectiveDate, amountMinor };
  } else return INVALID;
  return run(async () => recordCreditEvent(await createClient(), { ...ver, idempotencyKey: k.key, event }));
}

/** Anular un evento (FR-032): no se edita ni se borra; la base recalcula y audita. */
export async function voidCreditEventAction(input: unknown): Promise<CreditOutcome> {
  const k = keyed(input);
  const ver = k ? versioned(k.v) : null;
  if (!k || !ver || typeof k.v.eventId !== "string" || !UUID.test(k.v.eventId)) return INVALID;
  const eventId = k.v.eventId;
  return run(async () => voidCreditEvent(await createClient(), { ...ver, idempotencyKey: k.key, eventId }));
}

/** Archivar (FR-004): un crédito con eventos no se borra, se archiva. */
export async function archiveCreditAction(input: unknown): Promise<CreditOutcome> {
  const k = keyed(input);
  const ver = k ? versioned(k.v) : null;
  if (!k || !ver) return INVALID;
  return run(async () => archiveCredit(await createClient(), { ...ver, idempotencyKey: k.key }));
}

/** La responsabilidad acordada (FR-075, FR-076): `{ [userId]: percent }`, enteros que suman 100. */
export async function setCreditSharesAction(input: unknown): Promise<CreditOutcome> {
  const k = keyed(input);
  const ver = k ? versioned(k.v) : null;
  const shares = k ? obj(k.v.shares) : null;
  if (!k || !ver || !shares) return INVALID;
  const entries = Object.entries(shares);
  if (entries.length < 1 || entries.length > 2 || !entries.every(([id, p]) => UUID.test(id) && isInt(p, 0, 100))) return INVALID;
  if (entries.reduce((s, [, p]) => s + (p as number), 0) !== 100) return { status: "rejected", error: "creditSharesInvalid" };
  const clean = Object.fromEntries(entries) as Record<string, number>;
  return run(async () => setCreditShares(await createClient(), { ...ver, idempotencyKey: k.key, shares: clean }));
}

/** «Comprobar estado»: el resultado guardado de la propia intención (`write_status`), sin repetir nada. */
export async function checkCreditWriteAction(input: unknown): Promise<CreditStatusOutcome> {
  const v = obj(input);
  if (!v || typeof v.action !== "string" || !ACTIONS.has(v.action) || typeof v.idempotencyKey !== "string" || !UUID.test(v.idempotencyKey)) return { state: "error" };
  try {
    const status = await writeStatus(await createClient(), v.action, v.idempotencyKey);
    if (status.state !== "completed") return { state: "not_found" };
    const r = obj(status.result);
    if (!r || typeof r.credit_id !== "string" || typeof r.version !== "number") return { state: "error" };
    refresh();
    const creditStatus = r.credit_status === "paid" || r.credit_status === "archived" ? r.credit_status : "active";
    return { state: "completed", value: { creditId: r.credit_id, version: r.version, creditStatus } };
  } catch {
    return { state: "error" };
  }
}
