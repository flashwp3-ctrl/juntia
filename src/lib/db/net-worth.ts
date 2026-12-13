// 010 · T011 · Adaptador de Patrimonio (ADR-023 §3, §4 y §6; Plan R2 a R4, R6 y R10). Dos lecturas (`net_worth_screen`,
// `net_worth_item_detail`) y ocho escrituras por sus envoltorios `public`. La base es la AUTORIDAD (FR-090): valida y
// rechaza sin escribir. Aquí se valida antes SOLO para dar un buen mensaje, y nunca se impide recuperar un resultado
// idempotente (F178-02): si la clave ya está completada, la acción no lee ni valida y deja que la RPC devuelva lo guardado
// (o JT008 si la carga es otra); si la validación previa falla, vuelve a mirar la clave una vez antes de dar el error.
// El patrimonio se calcula en el dominio (R6) con los elementos de `net_worth_screen` y los créditos de `credits_screen`
// (R4): ningún saldo de crédito se recalcula ni se copia aquí. Ninguna respuesta lleva la suma de lo propio con «tu parte
// de lo de Nosotros» (FR-053; P6).
// Transporte: importes en unidades menores como texto; aquí son `bigint`, nunca `number`. El dominio trabaja en pesos
// enteros: la conversión (÷ 100 al leer, × 100 al escribir) vive SOLO en este archivo (FR-071).
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ShareMember } from "@/domain/credits";
import {
  currentSnapshot, isTypeOfClass, netWorth, netWorthWarnings, personShare,
  type Availability, type CreditLine, type ItemClass, type ItemLine, type ItemType, type NetWorthCreditInput,
  type NetWorthItemInput, type NetWorthTotals, type NetWorthWarning, type Snapshot, type WarningsInput,
} from "@/domain/net-worth";
import { todayInBogota } from "@/domain/transactions";
import { creditEvents, creditsScreen, creditTerms, type CreditListItem, type CreditShareRecord } from "./credits";
import { DbError, type DbErrorKind } from "./errors";
import { planningMoney } from "./planning";
import { withRetry } from "./retry";
import { requireClaims } from "./session";
import { writeStatus } from "./write-status";

export type NetWorthContext = "me" | "us";
export type NetWorthItemStatus = "active" | "archived";

/** Un elemento leído, con los importes en unidades menores. */
export type NetWorthItemRecord = Readonly<{
  id: string; context: NetWorthContext; itemClass: ItemClass; itemType: ItemType; name: string; note: string | null;
  legalHolder: string | null; availability: Availability | null; maturityDate: string | null;
  /** Informativos: nunca suman (C-8). */
  finalPriceMinor: bigint | null; acquisitionMinor: bigint | null;
  status: NetWorthItemStatus; version: number; createdAt: string; updatedAt: string;
}>;
export type NetWorthSnapshotRecord = Readonly<{
  id: string; asOfDate: string; amountMinor: bigint; author: "me" | "partner"; confirmsSnapshotId: string | null;
  /** UTC, ancho fijo: se compara como texto (FR-021). */
  createdAt: string; voidedAt: string | null;
}>;
export type NetWorthShareRecord = CreditShareRecord;
export type NetWorthListItem = NetWorthItemRecord & Readonly<{
  /** En la lista, solo las no anuladas. */
  snapshots: readonly NetWorthSnapshotRecord[]; shares: readonly NetWorthShareRecord[] | null; creditIds: readonly string[];
}>;
export type NetWorthScreen = Readonly<{
  context: NetWorthContext; today: string; items: readonly NetWorthListItem[];
  /** Solo en `me`: los de Nosotros, para «tu parte»; nunca sumados a los de Yo (FR-053). */
  sharedItems: readonly NetWorthListItem[] | null;
}>;
export type NetWorthItemDetail = Readonly<{
  today: string; item: NetWorthItemRecord;
  /** Con las anuladas (historial, FR-055). */
  snapshots: readonly NetWorthSnapshotRecord[]; shares: readonly NetWorthShareRecord[] | null; creditIds: readonly string[];
}>;
/** El patrimonio de un contexto, en PESOS (unidad del dominio). En `me`, lo propio y, aparte, «tu parte». */
export type NetWorthOverview = Readonly<{
  context: NetWorthContext; today: string;
  items: readonly NetWorthListItem[];
  /** Los créditos del contexto (en `me`, solo los propios), leídos de credits_screen. */
  credits: readonly CreditListItem[];
  totals: NetWorthTotals; itemLines: readonly ItemLine[]; creditLines: readonly CreditLine[];
  /** Solo en `me`. Nunca hay un campo con la suma de `totals` y `yourShare` (P6). */
  yourShare: NetWorthTotals | null;
}>;
/** `completed` es la respuesta idempotente: la pantalla la trata igual que `ok`. */
export type NetWorthWriteResult = Readonly<{ status: "ok" | "completed"; itemId: string; version: number; itemStatus: NetWorthItemStatus; snapshotId: string | null }>;
export type NetWorthSnapshotsResult = Readonly<{ status: "ok" | "completed"; snapshots: readonly Readonly<{ itemId: string; snapshotId: string }>[] }>;
export type NetWorthVoidResult = Readonly<{ status: "ok" | "completed"; itemId: string; snapshotId: string }>;

// ---------------------------------------------------------------------------------------------------------------------
// Transporte.
// ---------------------------------------------------------------------------------------------------------------------
type Json = Record<string, unknown>;
const DIGITS = /^[0-9]{1,19}$/;
function big(value: unknown): bigint {
  if (typeof value !== "string" || !DIGITS.test(value)) throw new DbError("unexpected");
  return BigInt(value);
}
const bigOrNull = (value: unknown) => (value === null || value === undefined ? null : big(value));
const str = (value: unknown) => {
  if (typeof value !== "string") throw new DbError("unexpected");
  return value;
};
const strOrNull = (value: unknown) => (value === null || value === undefined ? null : str(value));
const int = (value: unknown) => {
  if (typeof value !== "number" || !Number.isInteger(value)) throw new DbError("unexpected");
  return value;
};

function parseItem(raw: Json): NetWorthItemRecord {
  const itemClass = str(raw.item_class) as ItemClass, itemType = str(raw.item_type);
  if (!["account", "asset", "liability"].includes(itemClass) || !isTypeOfClass(itemClass, itemType)) throw new DbError("unexpected");
  return {
    id: str(raw.id), context: raw.context === "us" ? "us" : "me", itemClass, itemType, name: str(raw.name), note: strOrNull(raw.note),
    legalHolder: strOrNull(raw.legal_holder), availability: strOrNull(raw.availability) as Availability | null, maturityDate: strOrNull(raw.maturity_date),
    finalPriceMinor: bigOrNull(raw.final_price_minor), acquisitionMinor: bigOrNull(raw.acquisition_minor),
    status: raw.status === "archived" ? "archived" : "active", version: int(raw.version), createdAt: str(raw.created_at), updatedAt: str(raw.updated_at),
  };
}
function parseSnapshot(raw: Json): NetWorthSnapshotRecord {
  return {
    id: str(raw.id), asOfDate: str(raw.as_of_date), amountMinor: big(raw.amount_minor), author: raw.author === "me" ? "me" : "partner",
    confirmsSnapshotId: strOrNull(raw.confirms_snapshot_id), createdAt: str(raw.created_at), voidedAt: strOrNull(raw.voided_at),
  };
}
function parseShares(raw: unknown): NetWorthShareRecord[] | null {
  if (raw === null || raw === undefined) return null;
  return (raw as Json[]).map((s) => ({
    person: s.person === "me" ? "me" : "partner", percent: int(s.percent), joinOrder: s.join_order === null ? null : int(s.join_order),
  }));
}
function parseListItem(raw: Json): NetWorthListItem {
  return {
    ...parseItem(raw), snapshots: (raw.snapshots as Json[]).map(parseSnapshot), shares: parseShares(raw.shares),
    creditIds: (raw.credit_ids as unknown[]).map(str),
  };
}
function parseWrite(raw: Json, completed: boolean): NetWorthWriteResult {
  return {
    status: completed || raw.status === "completed" ? "completed" : "ok", itemId: str(raw.item_id), version: int(raw.version),
    itemStatus: raw.item_status === "archived" ? "archived" : "active", snapshotId: strOrNull(raw.snapshot_id),
  };
}
function parseSnapshots(raw: Json, completed: boolean): NetWorthSnapshotsResult {
  return {
    status: completed || raw.status === "completed" ? "completed" : "ok",
    snapshots: (raw.snapshots as Json[]).map((s) => ({ itemId: str(s.item_id), snapshotId: str(s.snapshot_id) })),
  };
}
function parseVoid(raw: Json, completed: boolean): NetWorthVoidResult {
  return { status: completed || raw.status === "completed" ? "completed" : "ok", itemId: str(raw.item_id), snapshotId: str(raw.snapshot_id) };
}

async function rpc(c: SupabaseClient, name: string, args: Record<string, unknown>): Promise<Json> {
  await requireClaims(c);
  return planningMoney(await withRetry<Json>(() => c.rpc(name, args)));
}

// ---------------------------------------------------------------------------------------------------------------------
// Frontera con el dominio (pesos enteros). La única conversión de unidades del patrimonio.
// ---------------------------------------------------------------------------------------------------------------------
/** ÷ 100, exacto: la base solo guarda múltiplos de 100. */
function pesos(minor: bigint): bigint {
  if (minor % 100n !== 0n) throw new DbError("unexpected");
  return minor / 100n;
}
/** Pesos × 100, para escribir. */
export const toMinor = (pesosValue: bigint) => pesosValue * 100n;

function shareMembers(shares: readonly NetWorthShareRecord[]): ShareMember[] {
  // La persona («me» o «partner») es el identificador del reparto; el orden de ingreso, el desempate (ADR-002).
  return shares.map((s, i) => ({ userId: s.person, joinOrder: s.joinOrder ?? 1000 + i, percent: s.percent }));
}
export function toDomainItem(item: NetWorthListItem): NetWorthItemInput {
  return {
    id: item.id, itemClass: item.itemClass, itemType: item.itemType, status: item.status,
    snapshots: item.snapshots.map((s): Snapshot => ({ id: s.id, asOfDate: s.asOfDate, createdAt: s.createdAt, amount: pesos(s.amountMinor), voided: s.voidedAt !== null })),
    shares: item.shares === null ? null : shareMembers(item.shares),
  };
}
export function toDomainCredit(credit: CreditListItem): NetWorthCreditInput {
  return {
    id: credit.id, status: credit.status, terms: creditTerms(credit), events: creditEvents(credit.events),
    shares: credit.shares === null ? null : shareMembers(credit.shares),
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// Lecturas.
// ---------------------------------------------------------------------------------------------------------------------
export async function netWorthScreen(c: SupabaseClient, i: { context: NetWorthContext }): Promise<NetWorthScreen> {
  return parseNetWorthScreen(await rpc(c, "net_worth_screen", { p_context: i.context }));
}
/** 011 · El objeto de `net_worth_screen`, también cuando llega dentro de `cash_flow_month` (la misma forma). */
export function parseNetWorthScreen(raw: Record<string, unknown>): NetWorthScreen {
  return {
    context: raw.context === "us" ? "us" : "me", today: str(raw.today), items: (raw.items as Json[]).map(parseListItem),
    sharedItems: raw.shared_items === null || raw.shared_items === undefined ? null : (raw.shared_items as Json[]).map(parseListItem),
  };
}
export async function netWorthItemDetail(c: SupabaseClient, i: { itemId: string }): Promise<NetWorthItemDetail> {
  const raw = await rpc(c, "net_worth_item_detail", { p_item_id: i.itemId });
  return {
    today: str(raw.today), item: parseItem(raw.item as Json), snapshots: (raw.snapshots as Json[]).map(parseSnapshot),
    shares: parseShares(raw.shares), creditIds: (raw.credit_ids as unknown[]).map(str),
  };
}

/**
 * El patrimonio de un contexto (R4, R6): los elementos de `net_worth_screen` y los créditos de `credits_screen`, al día de
 * hoy de la lectura, con el dominio. En `me`, lo propio (elementos y créditos propios) y, aparte, «tu parte» con los de
 * Nosotros; en `us`, solo lo de Nosotros. Sin campo combinado.
 */
export async function netWorthOverview(c: SupabaseClient, i: { context: NetWorthContext }): Promise<NetWorthOverview> {
  const [screen, credits] = await Promise.all([netWorthScreen(c, i), creditsScreen(c, i)]);
  const today = screen.today;
  const own = netWorth({ items: screen.items.map(toDomainItem), credits: credits.credits.map(toDomainCredit), today });
  const yourShare = i.context === "me"
    ? personShare({ items: (screen.sharedItems ?? []).map(toDomainItem), credits: (credits.sharedCredits ?? []).map(toDomainCredit), today, userId: "me" })
    : null;
  return {
    context: screen.context, today, items: screen.items, credits: credits.credits,
    totals: { assets: own.assets, debts: own.debts, net: own.net, staleCount: own.staleCount },
    itemLines: own.items, creditLines: own.credits, yourShare,
  };
}

/**
 * Las entradas de los avisos al crear una otra deuda (R10): SOLO lo del mismo contexto que quien escribe ya lee. En `me`,
 * sus créditos PROPIOS (no los de Nosotros que credits_screen también devuelve) y sus elementos de Yo; en `us`, solo lo
 * de Nosotros. Lo privado del otro nunca entra, porque ninguna de estas lecturas lo devuelve.
 */
export async function netWorthWarningInputs(c: SupabaseClient, draft: { context: NetWorthContext; name: string; itemClass: ItemClass }): Promise<WarningsInput> {
  const [screen, credits] = await Promise.all([netWorthScreen(c, { context: draft.context }), creditsScreen(c, { context: draft.context })]);
  return {
    draft: { name: draft.name, itemClass: draft.itemClass },
    credits: credits.credits.map((x) => ({ name: x.name, status: x.status })),
    items: screen.items.map((x) => ({ itemType: x.itemType, status: x.status })),
  };
}
export async function netWorthDraftWarnings(c: SupabaseClient, draft: { context: NetWorthContext; name: string; itemClass: ItemClass }): Promise<NetWorthWarning[]> {
  return netWorthWarnings(await netWorthWarningInputs(c, draft));
}

// ---------------------------------------------------------------------------------------------------------------------
// Escrituras.
// ---------------------------------------------------------------------------------------------------------------------
/** El tope de una foto y de los valores informativos (FR-012), en minor. */
export const NET_WORTH_MAX_MINOR = 99_999_999_999_900n;
const amountOk = (minor: bigint, allowZero: boolean) => minor >= (allowZero ? 0n : 1n) && minor % 100n === 0n && minor <= NET_WORTH_MAX_MINOR;

/**
 * El recorrido de una escritura (F178-02; como guardedWrite de credits.ts): 1. la clave, sin validar; 2. si no está,
 * `prepare` lee y valida; ante un rechazo, la clave otra vez; 3. la RPC, que es la autoridad.
 */
async function guardedWrite<T>(c: SupabaseClient, action: string, idempotencyKey: string, prepare: () => Promise<DbErrorKind | null>,
  send: () => Promise<Json>, parse: (raw: Json, completed: boolean) => T): Promise<T> {
  if ((await writeStatus(c, action, idempotencyKey)).state === "completed") return parse(await send(), true);
  let rejection: DbErrorKind | null;
  try {
    rejection = await prepare();
  } catch (error) {
    // Lo que la acción leyó (versión nueva, archivado, una foto confirmada que cambió) puede ser el propio envío
    // duplicado que terminó entre medio. La clave, otra vez, antes de dar el error.
    if (error instanceof DbError && (await writeStatus(c, action, idempotencyKey)).state === "completed") return parse(await send(), true);
    throw error;
  }
  if (rejection !== null) {
    if ((await writeStatus(c, action, idempotencyKey)).state === "completed") return parse(await send(), true);
    throw new DbError(rejection);
  }
  return parse(await send(), false);
}

/** La versión que vio quien escribe, frente a la leída: si cambió, el conflicto con la actual, sin llamar a la RPC. */
function checkVersion(detail: NetWorthItemDetail, expectedVersion: number, allowArchived = false) {
  if (detail.item.version !== expectedVersion) throw new DbError("netWorthVersionConflict", { currentVersion: detail.item.version });
  if (!allowArchived && detail.item.status === "archived") throw new DbError("netWorthItemArchived");
}

export type NetWorthFieldsInput = {
  itemType: ItemType; name: string; note?: string | null; legalHolder?: string | null;
  /** La de la decisión 37.12 la pone quien llama (defaultAvailability); `null` es «sin indicar». Se compara con `!= null`:
   *  un `undefined` que llegue de un formulario cuenta como «sin indicar», no como un valor. */
  availability: Availability | null; maturityDate?: string | null;
  finalPriceMinor?: bigint | null; acquisitionMinor?: bigint | null;
};
/** Como la base: `btrim` (solo espacios) y `char_length` (puntos de código, no unidades UTF-16). */
const dbLength = (value: string | null | undefined) => [...(value ?? "").replace(/^ +| +$/g, "")].length;
function fieldsRejection(itemClass: ItemClass, f: NetWorthFieldsInput): DbErrorKind | null {
  const name = dbLength(f.name), note = dbLength(f.note), holder = dbLength(f.legalHolder);
  if (!isTypeOfClass(itemClass, f.itemType) || name < 1 || name > 60 || note > 280 || holder > 120) return "netWorthInvalid";
  if (f.availability != null && itemClass !== "account") return "netWorthInvalid";
  if ((f.maturityDate ?? null) !== null && f.availability !== "term") return "netWorthInvalid";
  if (f.finalPriceMinor != null && (f.itemType !== "off_plan" || !amountOk(f.finalPriceMinor, false))) return "netWorthInvalid";
  if (f.acquisitionMinor != null && (itemClass !== "asset" || !amountOk(f.acquisitionMinor, false))) return "netWorthInvalid";
  return null;
}
const fieldsArgs = (f: NetWorthFieldsInput) => ({
  p_item_type: f.itemType, p_name: f.name, p_note: f.note ?? null, p_legal_holder: f.legalHolder ?? null, p_availability: f.availability ?? null,
  p_maturity_date: f.maturityDate ?? null, p_final_price_minor: f.finalPriceMinor?.toString() ?? null, p_acquisition_minor: f.acquisitionMinor?.toString() ?? null,
});

/** Crear (FR-010): con la primera foto opcional (importe en minor y fecha, juntos). */
export async function createNetWorthItem(c: SupabaseClient, i: NetWorthFieldsInput & {
  idempotencyKey: string; context: NetWorthContext; itemClass: ItemClass; firstSnapshot?: { amountMinor: bigint; asOfDate: string } | null;
}) {
  const args = {
    p_idempotency_key: i.idempotencyKey, p_context: i.context, p_item_class: i.itemClass, ...fieldsArgs(i),
    p_first_amount_minor: i.firstSnapshot?.amountMinor.toString() ?? null, p_first_as_of_date: i.firstSnapshot?.asOfDate ?? null,
  };
  return guardedWrite(c, "create_net_worth_item", i.idempotencyKey, async () => {
    const r = fieldsRejection(i.itemClass, i);
    if (r !== null) return r;
    if (i.firstSnapshot) {
      if (!amountOk(i.firstSnapshot.amountMinor, true)) return "netWorthInvalid";
      if (i.firstSnapshot.asOfDate > todayInBogota()) return "netWorthSnapshotInFuture";
    }
    return null;
  }, () => rpc(c, "create_net_worth_item", args), parseWrite);
}

/** Editar (data-model): reemplazo completo de los campos editables, con la versión de apertura (F181-01). */
export async function updateNetWorthItem(c: SupabaseClient, i: NetWorthFieldsInput & { idempotencyKey: string; itemId: string; expectedVersion: number }) {
  const args = { p_idempotency_key: i.idempotencyKey, p_item_id: i.itemId, p_expected_version: i.expectedVersion, ...fieldsArgs(i) };
  return guardedWrite(c, "update_net_worth_item", i.idempotencyKey, async () => {
    const detail = await netWorthItemDetail(c, { itemId: i.itemId });
    checkVersion(detail, i.expectedVersion);
    return fieldsRejection(detail.item.itemClass, i);
  }, () => rpc(c, "update_net_worth_item", args), parseWrite);
}

/** Archivar (FR-005). */
export async function archiveNetWorthItem(c: SupabaseClient, i: { idempotencyKey: string; itemId: string; expectedVersion: number }) {
  const args = { p_idempotency_key: i.idempotencyKey, p_item_id: i.itemId, p_expected_version: i.expectedVersion };
  return guardedWrite(c, "archive_net_worth_item", i.idempotencyKey, async () => null, () => rpc(c, "archive_net_worth_item", args), parseWrite);
}

/** La participación (FR-051): `{ [userId]: percent }`, enteros que suman 100. */
export async function setNetWorthItemShares(c: SupabaseClient, i: { idempotencyKey: string; itemId: string; expectedVersion: number; shares: Record<string, number> }) {
  const args = { p_idempotency_key: i.idempotencyKey, p_item_id: i.itemId, p_expected_version: i.expectedVersion, p_shares: i.shares };
  return guardedWrite(c, "set_net_worth_item_shares", i.idempotencyKey, async () => {
    const values = Object.values(i.shares);
    return values.length === 0 || values.some((v) => !Number.isInteger(v) || v < 0 || v > 100) || values.reduce((s, v) => s + v, 0) !== 100
      ? "netWorthSharesInvalid" : null;
  }, () => rpc(c, "set_net_worth_item_shares", args), parseWrite);
}

export type SnapshotRowInput =
  | { itemId: string; kind: "new"; amountMinor: bigint; asOfDate: string }
  /** «Sin cambio»: la foto vigente que la persona vio al abrir la hoja (R3). */
  | { itemId: string; kind: "confirm"; confirmsSnapshotId: string };

/**
 * Una o varias fotos de una vez (FR-025; R3): todas o ninguna. La hoja de una foto manda una fila; «Revisar saldos»,
 * varias. Un «sin cambio» cuya foto confirmada ya no es la vigente rechaza el lote entero (netWorthConfirmStale, con los
 * elementos afectados en `detail.staleConfirms`); la pantalla marca esas filas y reenvía con una clave NUEVA.
 */
export async function recordNetWorthSnapshots(c: SupabaseClient, i: { idempotencyKey: string; rows: readonly SnapshotRowInput[] }) {
  const payload = i.rows.map((r) => r.kind === "new"
    ? { item_id: r.itemId, kind: "new", amount_minor: r.amountMinor.toString(), as_of_date: r.asOfDate }
    : { item_id: r.itemId, kind: "confirm", confirms_snapshot_id: r.confirmsSnapshotId });
  const args = { p_idempotency_key: i.idempotencyKey, p_snapshots: payload };
  return guardedWrite(c, "record_net_worth_snapshots", i.idempotencyKey, async () => {
    if (i.rows.length < 1 || i.rows.length > 200 || new Set(i.rows.map((r) => r.itemId)).size !== i.rows.length) return "netWorthInvalid";
    const today = todayInBogota();
    for (const r of i.rows) {
      if (r.kind === "new" && !amountOk(r.amountMinor, true)) return "netWorthInvalid";
      if (r.kind === "new" && r.asOfDate > today) return "netWorthSnapshotInFuture";
    }
    // Una sola lectura cubre todo lo visible: en `me`, lo propio y lo de Nosotros.
    const screen = await netWorthScreen(c, { context: "me" });
    const visible = new Map([...screen.items, ...(screen.sharedItems ?? [])].map((x) => [x.id, x]));
    const stale = [];
    for (const r of i.rows) {
      const item = visible.get(r.itemId);
      if (item === undefined) return "netWorthItemNotFound";
      if (item.status === "archived") throw new DbError("netWorthItemArchived");
      if (r.kind === "confirm") {
        const current = currentSnapshot(toDomainItem(item).snapshots);
        if (current?.id !== r.confirmsSnapshotId) {
          const rec = current === null ? null : item.snapshots.find((s) => s.id === current.id)!;
          stale.push({ itemId: item.id, currentSnapshotId: rec?.id ?? null, currentAmountMinor: rec?.amountMinor.toString() ?? null, currentAsOfDate: rec?.asOfDate ?? null });
        }
      }
    }
    if (stale.length > 0) throw new DbError("netWorthConfirmStale", { staleConfirms: stale });
    return null;
  }, () => rpc(c, "record_net_worth_snapshots", args), parseSnapshots);
}

/** Anular una foto (FR-021): se conserva y deja de regir. */
export async function voidNetWorthSnapshot(c: SupabaseClient, i: { idempotencyKey: string; snapshotId: string }) {
  const args = { p_idempotency_key: i.idempotencyKey, p_snapshot_id: i.snapshotId };
  return guardedWrite(c, "void_net_worth_snapshot", i.idempotencyKey, async () => null, () => rpc(c, "void_net_worth_snapshot", args), parseVoid);
}

/** Vincular un bien con un crédito (FR-033, FR-081): mismo contexto, con la versión del bien. */
export async function linkCreditToItem(c: SupabaseClient, i: { idempotencyKey: string; itemId: string; expectedVersion: number; creditId: string }) {
  const args = { p_idempotency_key: i.idempotencyKey, p_item_id: i.itemId, p_expected_version: i.expectedVersion, p_credit_id: i.creditId };
  return guardedWrite(c, "link_credit_to_item", i.idempotencyKey, async () => {
    const detail = await netWorthItemDetail(c, { itemId: i.itemId });
    checkVersion(detail, i.expectedVersion);
    return detail.item.itemClass === "asset" ? null : "netWorthLinkNotAllowed";
  }, () => rpc(c, "link_credit_to_item", args), parseWrite);
}

export async function unlinkCreditFromItem(c: SupabaseClient, i: { idempotencyKey: string; itemId: string; expectedVersion: number; creditId: string }) {
  const args = { p_idempotency_key: i.idempotencyKey, p_item_id: i.itemId, p_expected_version: i.expectedVersion, p_credit_id: i.creditId };
  return guardedWrite(c, "unlink_credit_from_item", i.idempotencyKey, async () => {
    const detail = await netWorthItemDetail(c, { itemId: i.itemId });
    // Revisión del PR #186 (M1): también sobre un bien archivado, para que el crédito pueda ir a otro bien.
    checkVersion(detail, i.expectedVersion, true);
    return null;
  }, () => rpc(c, "unlink_credit_from_item", args), parseWrite);
}
