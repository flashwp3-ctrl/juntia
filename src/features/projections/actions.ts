"use server";
// 012 PR B · T022, T023 y T033 (FR-012, FR-020, FR-060 a FR-069; ADR-025 §6). Las cuatro escrituras de Proyecciones por
// src/lib/db/projections.ts (PR A), con el cliente de la petición. La base es la autoridad: aquí solo se reconstruye la
// carga campo por campo, y los importes cruzan como texto en pesos enteros (bigint al escribir, nunca `number`). La clave
// de idempotencia nace una vez por intención en el cliente y se repite tal cual al reintentar, con la misma carga; la
// acción no la cambia ni la inventa. `ok` y `completed` son éxito; los dos refrescan (ADR-020).
import { revalidatePath } from "next/cache";
import { MAX_HORIZON_MONTHS } from "@/domain/projections";
import { MAX_ADJUSTMENTS } from "@/domain/projections/validation";
import { declareBaseAssumptions, deleteScenario, saveScenario, setAssetPaymentMark } from "@/lib/db/projections";
import { writeStatus } from "@/lib/db/write-status";
import { createClient } from "@/lib/supabase/server";
import { decodeAdjustment, kindAllowed, type EncodedAdjustment } from "./adjustment";
import { loadSnapshot } from "./load";
import { projectionOutcomeFromError, type ProjectionOutcome, type ProjectionSaved, type ProjectionStatusOutcome } from "./outcome";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PESOS = /^[0-9]{1,12}$/;
const DATE = /^[0-9]{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12][0-9]|3[01])$/;
const INVALID: ProjectionOutcome = { status: "rejected", error: "projectionInvalid" };

const obj = (v: unknown): Record<string, unknown> | null =>
  (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null);
const uuid = (v: unknown): v is string => typeof v === "string" && UUID.test(v);
const pesos = (v: unknown): string | null => (typeof v === "string" && PESOS.test(v) && BigInt(v) > 0n ? v : null);
const isVersion = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 2_147_483_647;
const horizon = (v: unknown): number | null =>
  (typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= MAX_HORIZON_MONTHS ? v : null);

type EncAmount = { kind: string; amount?: unknown; min?: unknown; max?: unknown };

/** Un importe de ajuste o de «otros gastos», ya validado como texto en pesos. */
function amountOf(raw: unknown): { kind: "none" } | { kind: "fixed"; amount: bigint } | { kind: "range"; min: bigint; max: bigint } | null {
  const a = obj(raw) as EncAmount | null;
  if (!a) return null;
  if (a.kind === "none") return { kind: "none" };
  if (a.kind === "fixed") {
    const amount = pesos(a.amount);
    return amount === null ? null : { kind: "fixed", amount: BigInt(amount) };
  }
  if (a.kind === "range") {
    const min = pesos(a.min), max = pesos(a.max);
    return min === null || max === null || BigInt(min) >= BigInt(max) ? null : { kind: "range", min: BigInt(min), max: BigInt(max) };
  }
  return null;
}

/** El ajuste que llega del cliente, reconstruido y comprobado antes de tocar la base. */
function adjustmentOf(raw: unknown, context: "me" | "us"): EncodedAdjustment | null {
  const v = obj(raw);
  if (!v || !uuid(v.id) || !Number.isInteger(v.position) || (v.position as number) < 0 || typeof v.startsOn !== "string" || !DATE.test(v.startsOn)) return null;
  if (typeof v.kind !== "string") return null;
  try {
    const decoded = decodeAdjustment(raw as EncodedAdjustment);
    if (decoded.startsOn !== v.startsOn || !kindAllowed(decoded.kind, context)) return null;
    return raw as EncodedAdjustment;
  } catch {
    return null;
  }
}

const refresh = () => revalidatePath("/plan", "layout");

async function run(write: () => Promise<ProjectionSaved>, revalidate = true): Promise<ProjectionOutcome> {
  try {
    const value = await write();
    if (revalidate) refresh();
    return { status: "ok", value };
  } catch (error) {
    return projectionOutcomeFromError(error);
  }
}

export type DeclareBasePayload = {
  idempotencyKey: string;
  context: "me" | "us";
  expectedCurrentId: string | null;
  otherExpenses: { kind: "none" } | { kind: "fixed"; amount: string } | { kind: "range"; min: string; max: string };
  startGroups: readonly string[] | null;
  includePartnerShare: boolean | null;
  defaultHorizonMonths: number;
};
const GROUPS = new Set(["on_demand", "term", "restricted"]);

/** Declarar los supuestos de la base de un contexto (FR-012, FR-020, FR-068, FR-082). */
export async function declareBaseAssumptionsAction(input: unknown): Promise<ProjectionOutcome> {
  const v = obj(input);
  if (!v || !uuid(v.idempotencyKey) || (v.context !== "me" && v.context !== "us")) return INVALID;
  if (v.expectedCurrentId !== null && !uuid(v.expectedCurrentId)) return INVALID;
  const context: "me" | "us" = v.context === "us" ? "us" : "me";
  const otherExpenses = amountOf(v.otherExpenses);
  if (otherExpenses === null) return INVALID;
  if (Array.isArray(v.startGroups) && !v.startGroups.every((g) => typeof g === "string" && GROUPS.has(g))) return INVALID;
  const startGroups = Array.isArray(v.startGroups) ? [...new Set(v.startGroups as string[])] : null;
  const includePartnerShare = typeof v.includePartnerShare === "boolean" ? v.includePartnerShare : null;
  const defaultHorizonMonths = horizon(v.defaultHorizonMonths);
  if (defaultHorizonMonths === null) return INVALID;
  const payload = {
    idempotencyKey: v.idempotencyKey, context, expectedCurrentId: v.expectedCurrentId as string | null,
    otherExpenses, startGroups, includePartnerShare, defaultHorizonMonths,
  };
  return run(async () => {
    const r = await declareBaseAssumptions(await createClient(), payload);
    return { kind: "assumptions", assumptionId: r.assumptionId, context: r.context, declaredOn: r.declaredOn };
  });
}

/** Marcar (o quitar, con `itemId` nulo) la recurrencia que paga un bien (C-10). */
export async function setAssetPaymentMarkAction(input: unknown): Promise<ProjectionOutcome> {
  const v = obj(input);
  if (!v || !uuid(v.idempotencyKey) || !uuid(v.ruleId)) return INVALID;
  if (v.itemId !== null && !uuid(v.itemId)) return INVALID;
  if (v.expectedVersion !== null && !isVersion(v.expectedVersion)) return INVALID;
  const payload = { idempotencyKey: v.idempotencyKey, ruleId: v.ruleId, itemId: v.itemId as string | null, expectedVersion: v.expectedVersion as number | null };
  return run(async () => {
    const r = await setAssetPaymentMark(await createClient(), payload);
    return { kind: "mark", ruleId: r.ruleId, itemId: r.itemId, version: r.version };
  });
}

export type SaveScenarioPayload = {
  idempotencyKey: string;
  context: "me" | "us";
  scenarioId: string | null;
  expectedVersion: number | null;
  name: string;
  horizonMonths: number;
  adjustments: readonly EncodedAdjustment[];
};

/** Crear o guardar un escenario con sus ajustes. Solo supuestos: ni una cifra calculada viaja ni se guarda. */
export async function saveScenarioAction(input: unknown): Promise<ProjectionOutcome> {
  const v = obj(input);
  if (!v || !uuid(v.idempotencyKey) || (v.context !== "me" && v.context !== "us")) return INVALID;
  const context: "me" | "us" = v.context === "us" ? "us" : "me";
  if (v.scenarioId !== null && !uuid(v.scenarioId)) return INVALID;
  if (v.expectedVersion !== null && !isVersion(v.expectedVersion)) return INVALID;
  const name = typeof v.name === "string" ? v.name.trim() : "";
  if (name.length < 1 || name.length > 60) return INVALID;
  const months = horizon(v.horizonMonths);
  if (months === null) return INVALID;
  if (!Array.isArray(v.adjustments) || v.adjustments.length > MAX_ADJUSTMENTS) return INVALID;
  const adjustments = v.adjustments.map((a) => adjustmentOf(a, context));
  if (adjustments.some((a) => a === null)) return INVALID;
  const payload = {
    idempotencyKey: v.idempotencyKey, context, scenarioId: v.scenarioId as string | null,
    expectedVersion: v.expectedVersion as number | null, name, horizonMonths: months,
    adjustments: adjustments as EncodedAdjustment[],
  };
  return run(async () => {
    const r = await saveScenario(await createClient(), { ...payload, adjustments: payload.adjustments.map(decodeAdjustment) });
    return { kind: "scenario", scenarioId: r.scenarioId, version: r.version };
  });
}

/** La instantánea de un horizonte mayor para el editor (P-5a). No revalida ni escribe. */
export async function projectionSnapshotAction(input: unknown) {
  const failed = { status: "error" as const };
  const v = obj(input);
  if (!v || (v.context !== "me" && v.context !== "us")) return failed;
  const months = horizon(v.horizonMonths);
  if (months === null) return failed;
  try {
    return { status: "ok" as const, snapshot: await loadSnapshot(v.context, months) };
  } catch {
    return failed;
  }
}

/**
 * Borrar un escenario con la versión que se vio al abrirlo. No revalida: la página abierta es la del escenario que ya no
 * existe, y volver a pintarla la cambiaría por «no encontrado». Quien llama va a la lista y la refresca.
 */
export async function deleteScenarioAction(input: unknown): Promise<ProjectionOutcome> {
  const v = obj(input);
  if (!v || !uuid(v.idempotencyKey) || !uuid(v.scenarioId) || !isVersion(v.expectedVersion)) return INVALID;
  const payload = { idempotencyKey: v.idempotencyKey, scenarioId: v.scenarioId, expectedVersion: v.expectedVersion };
  return run(async () => {
    const r = await deleteScenario(await createClient(), payload);
    return { kind: "scenarioDeleted", scenarioId: r.scenarioId };
  }, false);
}

/** Las acciones de `idempotency_records` de cada escritura. */
export type ProjectionWriteAction =
  | "projection_declare_base_assumptions" | "projection_set_asset_mark" | "projection_save_scenario" | "projection_delete_scenario";
const ACTIONS: ReadonlySet<string> = new Set([
  "projection_declare_base_assumptions", "projection_set_asset_mark", "projection_save_scenario", "projection_delete_scenario",
]);

/** Tras un resultado desconocido: ¿terminó la escritura con esta clave? Solo lee; no reenvía nada. */
export async function checkProjectionWriteAction(input: unknown): Promise<ProjectionStatusOutcome> {
  const v = obj(input);
  if (!v || typeof v.action !== "string" || !ACTIONS.has(v.action) || !uuid(v.idempotencyKey)) return { state: "error" };
  try {
    const status = await writeStatus(await createClient(), v.action, v.idempotencyKey);
    if (status.state !== "completed") return { state: "not_found" };
    const r = obj(status.result);
    if (!r) return { state: "error" };
    // Igual que al borrar: la página del escenario borrado no se vuelve a pintar.
    if (v.action !== "projection_delete_scenario") refresh();
    if (v.action === "projection_declare_base_assumptions") {
      if (typeof r.assumption_id !== "string" || (r.context !== "me" && r.context !== "us") || typeof r.declared_on !== "string") return { state: "error" };
      return { state: "completed", value: { kind: "assumptions", assumptionId: r.assumption_id, context: r.context, declaredOn: r.declared_on } };
    }
    if (v.action === "projection_set_asset_mark") {
      if (typeof r.rule_id !== "string" || typeof r.version !== "number" || (r.item_id !== null && typeof r.item_id !== "string")) return { state: "error" };
      return { state: "completed", value: { kind: "mark", ruleId: r.rule_id, itemId: r.item_id, version: r.version } };
    }
    if (typeof r.scenario_id !== "string") return { state: "error" };
    if (v.action === "projection_delete_scenario") return { state: "completed", value: { kind: "scenarioDeleted", scenarioId: r.scenario_id } };
    if (typeof r.version !== "number") return { state: "error" };
    return { state: "completed", value: { kind: "scenario", scenarioId: r.scenario_id, version: r.version } };
  } catch {
    return { state: "error" };
  }
}
