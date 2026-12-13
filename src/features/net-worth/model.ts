// 010 PR B · T021 a T029 (FR-024, FR-030, FR-033, FR-034, FR-040 a FR-042, FR-051, FR-053, FR-055, FR-070 a FR-073; R6).
// Lo que la interfaz dice del patrimonio, derivado del contrato de salida del dominio (src/domain/net-worth, del PR A) sin
// recalcular nada por su cuenta: los totales, la foto vigente, la desactualización, las partes y la diferencia estimada
// salen del dominio. Aquí solo se ordena, se agrupa por clase y se ponen los nombres. Puro y sin React: lo usan el servidor,
// los componentes y las pruebas. Todo en pesos enteros (bigint).
//
// Reglas que este módulo fija para la pantalla:
// - «Sin saldo» (sin foto vigente) no suma y no es $0; las sumas por clase son `null` sin nada que sume (FR-073).
// - Lo propio y «tu parte de lo de Nosotros» nunca se suman: el modelo no tiene un campo con esa suma (FR-053; P6).
// - Los archivados no suman y se listan aparte, para poder abrirlos (historial y vínculo, M1).
import {
  assetEquity, creditLine, currentSnapshot, itemLine, netWorthShares, STALE_AFTER_DAYS,
  type Availability, type CreditLine, type ItemClass, type ItemType, type NetWorthCreditInput, type NetWorthTotals,
} from "@/domain/net-worth";
import { creditBalanceAt, isStatementStale } from "@/domain/credits";
import { creditEvents, creditTerms, type CreditListItem } from "@/lib/db/credits";
import type { NetWorthItemDetail, NetWorthListItem, NetWorthOverview, NetWorthSnapshotRecord } from "@/lib/db/net-worth";

export type Member = Readonly<{ userId: string; name: string; isMe: boolean; joinOrder: number }>;
export type Context = "me" | "us";
export type Author = "me" | "partner";

/** Una fila de cuenta, bien u otra deuda. */
export type ItemRow = Readonly<{
  id: string; name: string; itemClass: ItemClass; itemType: ItemType; archived: boolean;
  /** Pesos; `null` es «sin saldo». */
  value: bigint | null; asOfDate: string | null; author: Author | null;
  /** La foto vigente que ve la persona (la que confirma «sin cambio»). */
  snapshotId: string | null;
  stale: boolean; daysSince: number | null;
  availability: Availability | null; maturityDate: string | null;
  /** Con un crédito vinculado. */
  linked: boolean;
}>;
/** Un crédito de la 009 en Deudas: su saldo de capital de hoy y su origen, tal como los da la 009 (FR-030, FR-043). */
export type CreditRow = Readonly<{
  id: string; name: string; balance: bigint; origin: CreditLine["origin"]; statementStale: boolean;
  /** El bien al que está vinculado, si es del mismo contexto y se ve aquí. */
  linkedAssetName: string | null;
}>;
export type PersonShare = Readonly<{ userId: string; name: string; initial: string; isMe: boolean; net: bigint | null }>;

export type SummaryModel = Readonly<{
  context: Context; today: string;
  /** Ningún elemento ni crédito activo: el estado vacío sin cifras (FR-001, FR-082). */
  empty: boolean;
  totals: NetWorthTotals;
  /** Elementos activos sin foto vigente: no suman (FR-073). */
  noBalanceCount: number;
  accounts: readonly ItemRow[]; assets: readonly ItemRow[]; liabilities: readonly ItemRow[]; credits: readonly CreditRow[];
  archived: readonly ItemRow[];
  sums: Readonly<{ accounts: bigint | null; assets: bigint | null }>;
  debtsKind: "credits" | "declared" | "mixed" | null;
  /** Solo en Yo (FR-053). */
  yourShare: NetWorthTotals | null;
  /** Solo en Nosotros con pareja (decisión 39.5): el neto de la parte de cada uno. */
  eachShare: readonly PersonShare[] | null;
  /** Filas de «Revisar saldos» (FR-025): los elementos activos del contexto. */
  review: readonly ReviewRow[];
}>;

export type ReviewRow = Readonly<{
  id: string; name: string; itemClass: ItemClass; itemType: ItemType;
  /** `author` es `null` cuando no se sabe (un JT808 cuyo elemento no se pudo leer). */
  current: Readonly<{ snapshotId: string; amount: bigint; asOfDate: string; author: Author | null }> | null;
  stale: boolean; daysSince: number | null;
}>;

const initialOf = (name: string) => (name.trim().charAt(0) || "·").toUpperCase();
const pesos = (minor: bigint) => minor / 100n;

function snapshotRecord(item: NetWorthListItem, id: string | undefined): NetWorthSnapshotRecord | undefined {
  return id === undefined ? undefined : item.snapshots.find((s) => s.id === id);
}

/** La fila de un elemento, con la foto vigente que da el dominio (FR-021) y su marca de desactualizado (FR-040). */
export function itemRow(item: NetWorthListItem, today: string): ItemRow {
  const line = itemLine(toLineInput(item), today);
  const rec = snapshotRecord(item, line.current?.id);
  return {
    id: item.id, name: item.name, itemClass: item.itemClass, itemType: item.itemType, archived: item.status === "archived",
    value: line.value, asOfDate: line.current?.asOfDate ?? null, author: rec?.author ?? null, snapshotId: line.current?.id ?? null,
    stale: line.stale, daysSince: line.daysSince, availability: item.availability, maturityDate: item.maturityDate,
    linked: item.creditIds.length > 0,
  };
}

/** La forma de entrada del dominio, sin participación (la fila no la necesita). */
function toLineInput(item: NetWorthListItem) {
  return {
    id: item.id, itemClass: item.itemClass, itemType: item.itemType, status: item.status, shares: null,
    snapshots: item.snapshots.map((s) => ({ id: s.id, asOfDate: s.asOfDate, createdAt: s.createdAt, amount: pesos(s.amountMinor), voided: s.voidedAt !== null })),
  } as const;
}

export function toCreditInput(credit: CreditListItem): NetWorthCreditInput {
  return { id: credit.id, status: credit.status, terms: creditTerms(credit), events: creditEvents(credit.events), shares: null };
}

/** El crédito como lo ve Deudas: saldo de capital de hoy con su origen y la marca del extracto de la 009 (FR-043). */
export function creditRow(credit: CreditListItem, today: string, items: readonly NetWorthListItem[]): CreditRow {
  const line = creditLine(toCreditInput(credit), today);
  const b = creditBalanceAt(creditTerms(credit), creditEvents(credit.events), today);
  const asset = items.find((x) => x.creditIds.includes(credit.id));
  return {
    id: credit.id, name: credit.name, balance: line.balance, origin: line.origin,
    statementStale: b.lastStatementDate !== null && isStatementStale(b.lastStatementDate, today),
    linkedAssetName: asset?.name ?? null,
  };
}

const sum = (rows: readonly ItemRow[]): bigint | null => rows.reduce<bigint | null>((s, r) => (r.value === null ? s : (s ?? 0n) + r.value), null);
const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, "es");

/** El resumen de 10·1, con los totales del dominio tal como llegan del servidor (R6). */
export function buildSummary(overview: NetWorthOverview, eachShare: readonly PersonShare[] | null): SummaryModel {
  const { context, today } = overview;
  const rows = overview.items.map((x) => itemRow(x, today));
  const active = rows.filter((r) => !r.archived);
  const accounts = active.filter((r) => r.itemClass === "account").sort(byName);
  const assets = active.filter((r) => r.itemClass === "asset").sort(byName);
  const liabilities = active.filter((r) => r.itemClass === "liability").sort(byName);
  const credits = overview.credits.filter((c) => c.status === "active").map((c) => creditRow(c, today, overview.items)).sort(byName);
  const declaredDebts = liabilities.some((r) => r.value !== null);
  const debtsKind = credits.length > 0 && declaredDebts ? "mixed" : credits.length > 0 ? "credits" : declaredDebts ? "declared" : null;
  return {
    context, today, empty: active.length === 0 && credits.length === 0,
    totals: overview.totals,
    noBalanceCount: active.filter((r) => r.value === null).length,
    accounts, assets, liabilities, credits,
    archived: rows.filter((r) => r.archived).sort(byName),
    sums: { accounts: sum(accounts), assets: sum(assets) },
    debtsKind,
    yourShare: context === "me" ? overview.yourShare : null,
    eachShare,
    review: overview.items.filter((x) => x.status === "active").map((x) => reviewRow(x, today)).sort((a, b) => classOrder(a.itemClass) - classOrder(b.itemClass) || byName(a, b)),
  };
}

const classOrder = (c: ItemClass) => (c === "account" ? 0 : c === "asset" ? 1 : 2);

export function reviewRow(item: NetWorthListItem, today: string): ReviewRow {
  const row = itemRow(item, today);
  return {
    id: row.id, name: row.name, itemClass: row.itemClass, itemType: row.itemType, stale: row.stale, daysSince: row.daysSince,
    current: row.snapshotId === null || row.value === null || row.asOfDate === null ? null
      : { snapshotId: row.snapshotId, amount: row.value, asOfDate: row.asOfDate, author: row.author },
  };
}

/** La parte de cada uno, en el orden de ingreso (decisión 39.5). `personShare` es del dominio; aquí solo los nombres. */
export function eachShareOf(members: readonly Member[] | null, net: (person: Author) => bigint | null): PersonShare[] | null {
  if (!members || members.length !== 2) return null;
  return [...members].sort((a, b) => a.joinOrder - b.joinOrder).map((m) => ({
    userId: m.userId, name: m.name, initial: initialOf(m.name), isMe: m.isMe, net: net(m.isMe ? "me" : "partner"),
  }));
}

// ---------------------------------------------------------------------------------------------------------------------
// El detalle de un elemento (10·3).
// ---------------------------------------------------------------------------------------------------------------------
export type HistoryEntry = Readonly<{
  id: string; amount: bigint; asOfDate: string; author: Author; voided: boolean; current: boolean;
  /** Una confirmación «sin cambio» (FR-025). */
  confirms: boolean;
}>;
export type ShareEntry = Readonly<{ userId: string; name: string; initial: string; isMe: boolean; percent: number; part: bigint | null }>;
export type LinkedCredit = Readonly<{ id: string; name: string; status: CreditListItem["status"]; balance: bigint; origin: CreditLine["origin"]; counts: boolean }>;
export type LinkOption = Readonly<{ id: string; name: string; balance: bigint }>;

export type DetailModel = Readonly<{
  today: string; item: NetWorthItemDetail["item"];
  row: ItemRow;
  threshold: number;
  history: readonly HistoryEntry[];
  linked: readonly LinkedCredit[];
  /** «Valor menos lo que se debe» (FR-033): estimado e informativo; `null` sin valor o sin crédito vigente vinculado. */
  equity: bigint | null;
  shares: readonly ShareEntry[] | null;
  /** Créditos del mismo contexto que se pueden vincular: activos y sin otro bien (a lo sumo un bien por crédito). */
  linkOptions: readonly LinkOption[];
}>;

export function buildDetail(detail: NetWorthItemDetail, credits: readonly CreditListItem[], others: readonly NetWorthListItem[], members: readonly Member[] | null): DetailModel {
  const { item, today } = detail;
  const asList: NetWorthListItem = { ...item, snapshots: detail.snapshots, shares: detail.shares, creditIds: detail.creditIds };
  const row = itemRow(asList, today);
  const domainSnapshots = detail.snapshots.map((s) => ({ id: s.id, asOfDate: s.asOfDate, createdAt: s.createdAt, amount: pesos(s.amountMinor), voided: s.voidedAt !== null }));
  const current = currentSnapshot(domainSnapshots);
  const history = [...detail.snapshots]
    .sort((a, b) => (a.asOfDate !== b.asOfDate ? (a.asOfDate > b.asOfDate ? -1 : 1) : a.createdAt !== b.createdAt ? (a.createdAt > b.createdAt ? -1 : 1) : a.id > b.id ? -1 : 1))
    .map((s) => ({ id: s.id, amount: pesos(s.amountMinor), asOfDate: s.asOfDate, author: s.author, voided: s.voidedAt !== null, current: s.id === current?.id, confirms: s.confirmsSnapshotId !== null }));

  const linked = credits.filter((c) => detail.creditIds.includes(c.id)).map((c) => {
    const line = creditLine(toCreditInput(c), today);
    return { id: c.id, name: c.name, status: c.status, balance: line.balance, origin: line.origin, counts: line.counts };
  });
  const lines = linked.map((l) => ({ id: l.id, status: l.status, balance: l.balance, origin: l.origin, counts: l.counts }));
  const equity = item.itemClass === "asset" && lines.some((l) => l.counts)
    ? assetEquity(itemLine(toLineInput(asList), today), lines) : null;

  let shares: ShareEntry[] | null = null;
  if (detail.shares && detail.shares.length > 0 && members) {
    const people = detail.shares.map((s, i) => ({ userId: s.person, joinOrder: s.joinOrder ?? i + 1, percent: s.percent }));
    let parts: Map<string, bigint> | null = null;
    try {
      parts = row.value === null ? null : new Map(netWorthShares(row.value, people).map((p) => [p.userId, p.amount]));
    } catch {
      parts = null;
    }
    shares = detail.shares.map((s, i) => {
      const m = members.find((x) => (s.person === "me" ? x.isMe : !x.isMe));
      const name = m?.name ?? "";
      return { userId: m?.userId ?? s.person, name, initial: initialOf(name), isMe: s.person === "me", percent: s.percent, part: parts?.get(s.person) ?? null, order: s.joinOrder ?? i + 1 };
    }).sort((a, b) => a.order - b.order).map((x) => ({ userId: x.userId, name: x.name, initial: x.initial, isMe: x.isMe, percent: x.percent, part: x.part }));
  }

  const taken = new Set(others.filter((x) => x.id !== item.id).flatMap((x) => x.creditIds));
  const linkOptions = item.itemClass !== "asset" ? [] : credits
    .filter((c) => c.status === "active" && !taken.has(c.id) && !detail.creditIds.includes(c.id))
    .map((c) => ({ id: c.id, name: c.name, balance: creditLine(toCreditInput(c), today).balance }))
    .sort(byName);

  return { today, item, row, threshold: STALE_AFTER_DAYS[item.itemType], history, linked, equity, shares, linkOptions };
}
