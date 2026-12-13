"use server";
// 011 PR B · T024 y T026 (FR-050 a FR-052, FR-060 a FR-064, FR-074; R7; F178-02, F181-01). Las tres escrituras de Flujo
// por src/lib/db/cash-flow.ts (PR A), con el cliente de la petición. La base es la autoridad: aquí solo se reconstruye la
// carga campo por campo. El importe llega como texto en pesos enteros y sale en unidades menores (bigint), nunca como
// `number`. La clave de idempotencia nace una vez por intención en el cliente y se repite tal cual al reintentar, con la
// misma carga; la acción no la cambia ni la inventa. `ok` y `completed` son éxito; los dos refrescan (ADR-020).
import { revalidatePath } from "next/cache";
import { declareEssentialExpense, linkGoalToAccount, toMinor, unlinkGoalFromAccount } from "@/lib/db/cash-flow";
import { writeStatus } from "@/lib/db/write-status";
import { createClient } from "@/lib/supabase/server";
import { cashFlowOutcomeFromError, type CashFlowOutcome, type CashFlowSaved, type CashFlowStatusOutcome } from "./outcome";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PESOS = /^[0-9]{1,12}$/;
const INVALID: CashFlowOutcome = { status: "rejected", error: "cashFlowInvalid" };

/** Las acciones de `idempotency_records` de cada escritura (las mismas que usa src/lib/db/cash-flow.ts). */
export type CashFlowWriteAction = "link_goal_to_account" | "unlink_goal_from_account" | "declare_essential_expense";
const ACTIONS: ReadonlySet<string> = new Set(["link_goal_to_account", "unlink_goal_from_account", "declare_essential_expense"]);

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj | null => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Obj) : null);
const isVersion = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 2_147_483_647;
const uuid = (v: unknown): v is string => typeof v === "string" && UUID.test(v);
const refresh = () => revalidatePath("/plan", "layout");

async function run(write: () => Promise<CashFlowSaved>): Promise<CashFlowOutcome> {
  try {
    const value = await write();
    refresh();
    return { status: "ok", value };
  } catch (error) {
    return cashFlowOutcomeFromError(error);
  }
}

export type LinkGoalPayload = { idempotencyKey: string; goalId: string; itemId: string; expectedVersion: number | null };
/** Vincular una meta con una cuenta, o cambiarla de cuenta. `expectedVersion` es la del vínculo al abrir la hoja. */
export async function linkGoalAction(input: unknown): Promise<CashFlowOutcome> {
  const v = obj(input);
  if (!v || !uuid(v.idempotencyKey) || !uuid(v.goalId) || !uuid(v.itemId)) return INVALID;
  if (v.expectedVersion !== null && !isVersion(v.expectedVersion)) return INVALID;
  const payload = { idempotencyKey: v.idempotencyKey, goalId: v.goalId, itemId: v.itemId, expectedVersion: v.expectedVersion as number | null };
  return run(async () => {
    const r = await linkGoalToAccount(await createClient(), payload);
    return { kind: "link", goalId: r.goalId, itemId: r.itemId, version: r.version };
  });
}

export type UnlinkGoalPayload = { idempotencyKey: string; goalId: string; expectedVersion: number };
/** Quitar el vínculo de una meta con la versión que se vio al abrir. */
export async function unlinkGoalAction(input: unknown): Promise<CashFlowOutcome> {
  const v = obj(input);
  if (!v || !uuid(v.idempotencyKey) || !uuid(v.goalId) || !isVersion(v.expectedVersion)) return INVALID;
  const payload = { idempotencyKey: v.idempotencyKey, goalId: v.goalId, expectedVersion: v.expectedVersion };
  return run(async () => {
    const r = await unlinkGoalFromAccount(await createClient(), payload);
    return { kind: "link", goalId: r.goalId, itemId: r.itemId, version: r.version };
  });
}

export type DeclareEssentialPayload = { idempotencyKey: string; context: "me" | "us"; amount: string; expectedCurrentId: string | null };
/** Declarar el gasto esencial de un contexto, o confirmarlo sin cambio. `expectedCurrentId` es la vigente al abrir. */
export async function declareEssentialAction(input: unknown): Promise<CashFlowOutcome> {
  const v = obj(input);
  if (!v || !uuid(v.idempotencyKey) || (v.context !== "me" && v.context !== "us")) return INVALID;
  if (typeof v.amount !== "string" || !PESOS.test(v.amount) || BigInt(v.amount) < 1n) return INVALID;
  if (v.expectedCurrentId !== null && !uuid(v.expectedCurrentId)) return INVALID;
  const context: "me" | "us" = v.context === "us" ? "us" : "me";
  const payload = { idempotencyKey: v.idempotencyKey, context, amountMinor: toMinor(BigInt(v.amount)), expectedCurrentId: v.expectedCurrentId as string | null };
  return run(async () => {
    const r = await declareEssentialExpense(await createClient(), payload);
    return { kind: "essential", declarationId: r.declarationId };
  });
}

/** Tras un resultado desconocido: ¿terminó la escritura con esta clave? Solo lee; no reenvía nada. */
export async function checkCashFlowWriteAction(input: unknown): Promise<CashFlowStatusOutcome> {
  const v = obj(input);
  if (!v || typeof v.action !== "string" || !ACTIONS.has(v.action) || !uuid(v.idempotencyKey)) return { state: "error" };
  try {
    const status = await writeStatus(await createClient(), v.action, v.idempotencyKey);
    if (status.state !== "completed") return { state: "not_found" };
    const r = obj(status.result);
    if (!r) return { state: "error" };
    refresh();
    if (v.action === "declare_essential_expense") {
      return typeof r.declaration_id === "string" ? { state: "completed", value: { kind: "essential", declarationId: r.declaration_id } } : { state: "error" };
    }
    if (typeof r.goal_id !== "string" || typeof r.version !== "number") return { state: "error" };
    return { state: "completed", value: { kind: "link", goalId: r.goal_id, itemId: typeof r.item_id === "string" ? r.item_id : null, version: r.version } };
  } catch {
    return { state: "error" };
  }
}
