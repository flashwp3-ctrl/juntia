"use server";
// 010 PR B · T020 a T028 (FR-010, FR-020, FR-021, FR-025, FR-031, FR-033, FR-036, FR-051, FR-083, FR-090; R3, R10). Las
// escrituras de Patrimonio por src/lib/db/net-worth.ts (PR A), con el cliente de la petición. La base es la autoridad: aquí
// solo se reconstruye la carga campo por campo y lo que no es parte del contrato no viaja. Los importes llegan como texto
// en pesos enteros (hasta 12 dígitos, R11) y salen en unidades menores (bigint), nunca como `number` (FR-071). La clave de
// idempotencia nace por intento en el cliente y se repite al reintentar. `ok` y `completed` son éxito; los dos refrescan.
import { revalidatePath } from "next/cache";
import { currentSnapshot, ITEM_TYPES, isTypeOfClass, type Availability, type ItemClass, type NetWorthWarning } from "@/domain/net-worth";
import {
  archiveNetWorthItem, createNetWorthItem, linkCreditToItem, netWorthDraftWarnings, netWorthItemDetail, recordNetWorthSnapshots, setNetWorthItemShares,
  toMinor, unlinkCreditFromItem, updateNetWorthItem, voidNetWorthSnapshot, type NetWorthFieldsInput, type SnapshotRowInput,
} from "@/lib/db/net-worth";
import { writeStatus } from "@/lib/db/write-status";
import { createClient } from "@/lib/supabase/server";
import { netWorthOutcomeFromError, type NetWorthOutcome, type NetWorthStaleConfirm, type NetWorthSaved, type NetWorthStatusOutcome } from "./outcome";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE = /^\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])$/;
const PESOS = /^[0-9]{1,12}$/;
const INVALID: NetWorthOutcome = { status: "rejected", error: "netWorthInvalid" };
const CLASSES: ReadonlySet<string> = new Set(Object.keys(ITEM_TYPES));
const AVAILABILITY: ReadonlySet<string> = new Set(["on_demand", "term", "restricted"]);

/** Las acciones de `idempotency_records` de cada escritura (las mismas que usa src/lib/db/net-worth.ts). */
export type NetWorthWriteAction =
  | "create_net_worth_item" | "update_net_worth_item" | "archive_net_worth_item" | "set_net_worth_item_shares"
  | "record_net_worth_snapshots" | "void_net_worth_snapshot" | "link_credit_to_item" | "unlink_credit_from_item";
const ACTIONS: ReadonlySet<string> = new Set([
  "create_net_worth_item", "update_net_worth_item", "archive_net_worth_item", "set_net_worth_item_shares",
  "record_net_worth_snapshots", "void_net_worth_snapshot", "link_credit_to_item", "unlink_credit_from_item",
]);

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj | null => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Obj) : null);
const isInt = (v: unknown, min: number, max: number): v is number => typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;
const minor = (v: unknown): bigint | null => (typeof v === "string" && PESOS.test(v) ? toMinor(BigInt(v)) : null);
const text = (v: unknown, max: number): string | null | undefined => (v === null ? null : typeof v === "string" && v.length <= max ? (v.trim() === "" ? null : v.trim()) : undefined);

/** Los campos editables de un elemento, como los manda el formulario (pesos en texto). */
export type FieldsPayload = {
  itemType: string; name: string; note: string | null; legalHolder: string | null; availability: Availability | null;
  maturityDate: string | null; finalPrice: string | null; acquisition: string | null;
};

function fields(v: Obj, itemClass: ItemClass): NetWorthFieldsInput | null {
  const { itemType, name, note, legalHolder, availability, maturityDate, finalPrice, acquisition } = v;
  if (typeof itemType !== "string" || !isTypeOfClass(itemClass, itemType)) return null;
  if (typeof name !== "string" || name.trim() === "" || name.length > 120) return null;
  const n = text(note, 600), h = text(legalHolder, 240);
  if (n === undefined || h === undefined) return null;
  if (availability !== null && (typeof availability !== "string" || !AVAILABILITY.has(availability))) return null;
  if (maturityDate !== null && (typeof maturityDate !== "string" || !DATE.test(maturityDate))) return null;
  const fp = finalPrice === null ? null : minor(finalPrice), ac = acquisition === null ? null : minor(acquisition);
  if ((finalPrice !== null && fp === null) || (acquisition !== null && ac === null)) return null;
  return {
    itemType, name: name.trim(), note: n, legalHolder: h, availability: availability as Availability | null,
    maturityDate: maturityDate as string | null, finalPriceMinor: fp, acquisitionMinor: ac,
  };
}

const saved = (r: { itemId?: string | null; version?: number | null }): NetWorthSaved => ({ itemId: r.itemId ?? null, version: r.version ?? null });
const refresh = () => revalidatePath("/plan", "layout");

async function run(write: () => Promise<{ itemId?: string | null; version?: number | null }>): Promise<NetWorthOutcome> {
  try {
    const result = await write();
    refresh();
    return { status: "ok", value: saved(result) };
  } catch (error) {
    return netWorthOutcomeFromError(error);
  }
}

function keyed(input: unknown): { v: Obj; key: string } | null {
  const v = obj(input);
  if (!v || typeof v.idempotencyKey !== "string" || !UUID.test(v.idempotencyKey)) return null;
  return { v, key: v.idempotencyKey };
}
function versioned(v: Obj): { itemId: string; expectedVersion: number } | null {
  if (typeof v.itemId !== "string" || !UUID.test(v.itemId) || !isInt(v.expectedVersion, 1, 2_147_483_647)) return null;
  return { itemId: v.itemId, expectedVersion: v.expectedVersion };
}

/** Crear un elemento (FR-010), en el contexto que pintó la pantalla, con la primera foto opcional (importe y fecha juntos). */
export async function createNetWorthItemAction(input: unknown): Promise<NetWorthOutcome> {
  const k = keyed(input);
  if (!k || (k.v.context !== "me" && k.v.context !== "us") || typeof k.v.itemClass !== "string" || !CLASSES.has(k.v.itemClass)) return INVALID;
  const itemClass = k.v.itemClass as ItemClass, context = k.v.context;
  const f = obj(k.v.fields) ? fields(obj(k.v.fields)!, itemClass) : null;
  if (!f) return INVALID;
  let firstSnapshot: { amountMinor: bigint; asOfDate: string } | null = null;
  if (k.v.firstSnapshot !== null && k.v.firstSnapshot !== undefined) {
    const s = obj(k.v.firstSnapshot), amountMinor = s ? minor(s.amount) : null;
    if (!s || amountMinor === null || typeof s.asOfDate !== "string" || !DATE.test(s.asOfDate)) return INVALID;
    firstSnapshot = { amountMinor, asOfDate: s.asOfDate };
  }
  return run(async () => createNetWorthItem(await createClient(), { ...f, idempotencyKey: k.key, context, itemClass, firstSnapshot }));
}

/** Editar los campos (reemplazo completo), con la versión sobre la que se abrió el borrador (F181-01). */
export async function updateNetWorthItemAction(input: unknown): Promise<NetWorthOutcome> {
  const k = keyed(input);
  const ver = k ? versioned(k.v) : null;
  if (!k || !ver || typeof k.v.itemClass !== "string" || !CLASSES.has(k.v.itemClass)) return INVALID;
  const f = obj(k.v.fields) ? fields(obj(k.v.fields)!, k.v.itemClass as ItemClass) : null;
  if (!f) return INVALID;
  return run(async () => updateNetWorthItem(await createClient(), { ...f, ...ver, idempotencyKey: k.key }));
}

/** Archivar (FR-005): deja de sumar y conserva su historial y su vínculo con el crédito (M1). */
export async function archiveNetWorthItemAction(input: unknown): Promise<NetWorthOutcome> {
  const k = keyed(input);
  const ver = k ? versioned(k.v) : null;
  if (!k || !ver) return INVALID;
  return run(async () => archiveNetWorthItem(await createClient(), { ...ver, idempotencyKey: k.key }));
}

/** La participación (FR-051): `{ [userId]: percent }`, enteros que suman 100. */
export async function setNetWorthSharesAction(input: unknown): Promise<NetWorthOutcome> {
  const k = keyed(input);
  const ver = k ? versioned(k.v) : null;
  const shares = k ? obj(k.v.shares) : null;
  if (!k || !ver || !shares) return INVALID;
  const entries = Object.entries(shares);
  if (entries.length < 1 || entries.length > 2 || !entries.every(([id, p]) => UUID.test(id) && isInt(p, 0, 100))) return INVALID;
  if (entries.reduce((s, [, p]) => s + (p as number), 0) !== 100) return { status: "rejected", error: "netWorthSharesInvalid" };
  const clean = Object.fromEntries(entries) as Record<string, number>;
  return run(async () => setNetWorthItemShares(await createClient(), { ...ver, idempotencyKey: k.key, shares: clean }));
}

/**
 * Una o varias fotos de una vez (FR-025; R3): la hoja de una foto manda una fila y «Revisar saldos», varias. Un «sin
 * cambio» lleva la foto vigente que la persona vio al abrir la hoja; si dejó de serlo, el lote entero se rechaza (JT808)
 * con los elementos afectados, y la hoja reenvía con una clave nueva.
 */
export async function recordNetWorthSnapshotsAction(input: unknown): Promise<NetWorthOutcome> {
  const k = keyed(input);
  const rows = k && Array.isArray(k.v.rows) ? k.v.rows : null;
  if (!k || !rows || rows.length < 1 || rows.length > 200) return INVALID;
  const clean: SnapshotRowInput[] = [];
  for (const raw of rows) {
    const r = obj(raw);
    if (!r || typeof r.itemId !== "string" || !UUID.test(r.itemId)) return INVALID;
    if (r.kind === "new") {
      const amountMinor = minor(r.amount);
      if (amountMinor === null || typeof r.asOfDate !== "string" || !DATE.test(r.asOfDate)) return INVALID;
      clean.push({ itemId: r.itemId, kind: "new", amountMinor, asOfDate: r.asOfDate });
    } else if (r.kind === "confirm") {
      if (typeof r.confirmsSnapshotId !== "string" || !UUID.test(r.confirmsSnapshotId)) return INVALID;
      clean.push({ itemId: r.itemId, kind: "confirm", confirmsSnapshotId: r.confirmsSnapshotId });
    } else return INVALID;
  }
  const out = await run(async () => {
    await recordNetWorthSnapshots(await createClient(), { idempotencyKey: k.key, rows: clean });
    return {};
  });
  if (out.status !== "rejected" || out.error !== "netWorthConfirmStale") return out;
  if (out.staleConfirms) return { ...out, staleConfirms: await withAuthors(out.staleConfirms) };
  // JT808 sin detalle (#187, no bloqueante de GPT): con la misma lectura de M3, se reconstruyen las filas cuya foto vigente
  // ya no es la confirmada. Si nada se puede leer, la hoja desmarca todos los «sin cambio» (M1).
  const derived = await staleFromConfirms(clean.filter((r): r is Extract<SnapshotRowInput, { kind: "confirm" }> => r.kind === "confirm"));
  return derived.length > 0 ? { ...out, staleConfirms: derived } : out;
}

async function staleFromConfirms(rows: readonly Extract<SnapshotRowInput, { kind: "confirm" }>[]): Promise<NetWorthStaleConfirm[]> {
  const client = await createClient();
  const found = await Promise.all(rows.map(async (r): Promise<NetWorthStaleConfirm | null> => {
    try {
      const detail = await netWorthItemDetail(client, { itemId: r.itemId });
      const now = currentSnapshot(detail.snapshots.map((x) => ({ id: x.id, asOfDate: x.asOfDate, createdAt: x.createdAt, amount: x.amountMinor, voided: x.voidedAt !== null })));
      if (now?.id === r.confirmsSnapshotId) return null;
      const row = now ? detail.snapshots.find((x) => x.id === now.id) ?? null : null;
      return {
        itemId: r.itemId, currentSnapshotId: row?.id ?? null, currentAmountMinor: row ? row.amountMinor.toString() : null,
        currentAsOfDate: row?.asOfDate ?? null, currentAuthor: row?.author ?? null,
      };
    } catch {
      return null;
    }
  }));
  return found.filter((x): x is NetWorthStaleConfirm => x !== null);
}

/** M3 (#187): el autor real de la foto vigente nueva de cada fila de JT808. Si la lectura falla, sin autor (no se inventa). */
async function withAuthors(stale: readonly NetWorthStaleConfirm[]): Promise<NetWorthStaleConfirm[]> {
  const client = await createClient();
  return Promise.all(stale.map(async (s) => {
    if (!s.currentSnapshotId) return { ...s, currentAuthor: null };
    try {
      const detail = await netWorthItemDetail(client, { itemId: s.itemId });
      return { ...s, currentAuthor: detail.snapshots.find((x) => x.id === s.currentSnapshotId)?.author ?? null };
    } catch {
      return { ...s, currentAuthor: null };
    }
  }));
}

/** Anular una foto (FR-021): se conserva tachada y deja de regir. Las confirmaciones «sin cambio» que la tenían siguen. */
export async function voidNetWorthSnapshotAction(input: unknown): Promise<NetWorthOutcome> {
  const k = keyed(input);
  if (!k || typeof k.v.snapshotId !== "string" || !UUID.test(k.v.snapshotId)) return INVALID;
  const snapshotId = k.v.snapshotId;
  return run(async () => {
    const r = await voidNetWorthSnapshot(await createClient(), { idempotencyKey: k.key, snapshotId });
    return { itemId: r.itemId };
  });
}

/** Vincular un bien con un crédito del mismo contexto (FR-033, FR-081), con la versión del bien al abrir la hoja. */
export async function linkCreditAction(input: unknown): Promise<NetWorthOutcome> {
  const k = keyed(input);
  const ver = k ? versioned(k.v) : null;
  if (!k || !ver || typeof k.v.creditId !== "string" || !UUID.test(k.v.creditId)) return INVALID;
  const creditId = k.v.creditId;
  return run(async () => linkCreditToItem(await createClient(), { ...ver, idempotencyKey: k.key, creditId }));
}

/** Desvincular (M1 del #186): también desde un bien archivado, para que el crédito pueda ir a otro bien. */
export async function unlinkCreditAction(input: unknown): Promise<NetWorthOutcome> {
  const k = keyed(input);
  const ver = k ? versioned(k.v) : null;
  if (!k || !ver || typeof k.v.creditId !== "string" || !UUID.test(k.v.creditId)) return INVALID;
  const creditId = k.v.creditId;
  return run(async () => unlinkCreditFromItem(await createClient(), { ...ver, idempotencyKey: k.key, creditId }));
}

/**
 * Los avisos al crear una otra deuda (FR-031, FR-036; R10): la función pura del dominio, alimentada en el servidor SOLO con
 * lo del mismo contexto que quien escribe ya lee. No bloquea; un fallo de la lectura no da avisos (es una ayuda).
 */
export async function netWorthWarningsAction(input: unknown): Promise<NetWorthWarning[]> {
  const v = obj(input);
  if (!v || (v.context !== "me" && v.context !== "us") || typeof v.name !== "string" || v.name.length > 120) return [];
  const context = v.context, name = v.name;
  try {
    return await netWorthDraftWarnings(await createClient(), { context, name, itemClass: "liability" });
  } catch {
    return [];
  }
}

/** «Comprobar estado»: el resultado guardado de la propia intención (`write_status`), sin repetir nada. */
export async function checkNetWorthWriteAction(input: unknown): Promise<NetWorthStatusOutcome> {
  const v = obj(input);
  if (!v || typeof v.action !== "string" || !ACTIONS.has(v.action) || typeof v.idempotencyKey !== "string" || !UUID.test(v.idempotencyKey)) return { state: "error" };
  try {
    const status = await writeStatus(await createClient(), v.action, v.idempotencyKey);
    if (status.state !== "completed") return { state: "not_found" };
    const r = obj(status.result);
    if (!r) return { state: "error" };
    refresh();
    return { state: "completed", value: { itemId: typeof r.item_id === "string" ? r.item_id : null, version: typeof r.version === "number" ? r.version : null } };
  } catch {
    return { state: "error" };
  }
}
