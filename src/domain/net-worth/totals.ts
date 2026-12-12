// 010 · T003 · El patrimonio de un contexto, calculado al leer (ADR-023 §3; FR-070 a FR-073; Plan R6). Nada se guarda.
// - Activos: Σ fotos vigentes de cuentas y bienes ACTIVOS con alguna foto; `null` («ninguno») si no hay ninguna.
// - Deudas: Σ creditBalanceAt(hoy) de los créditos ACTIVOS (uno pagado o archivado se excluye por su estado, FR-030), con
//   el motor de la 009 sin recalcular la tabla, + Σ fotos vigentes de otras deudas activas; `null` («ninguna») sin
//   ninguna deuda vigente (FR-073).
// - Neto: activos − deudas, con `null` como 0 solo en la resta; `null` (estado vacío) si los dos son `null`.
// - «Tu parte de lo de Nosotros» (FR-072): elemento por elemento, con netWorthShares (sin tope) en los elementos y
//   creditShares de la 009 en los créditos. Este módulo nunca suma lo propio con «tu parte» (FR-053; P6).
// - Un dato desactualizado sigue sumando con su fecha; se cuentan (FR-042).
// - A una fecha (ADR-023 §8; F186-01): `today` es la fecha de cálculo. Solo cuentan las fotos con `asOfDate` <= esa fecha y
//   un crédito no se imputa antes de su punto de partida conocido (`terms.startDate`), sin tocar el motor de la 009. Para un
//   cálculo histórico, quien llama debe pasar el HISTORIAL de fotos (net_worth_item_detail), no solo lo que hoy da
//   net_worth_screen: con una sola foto posterior a la fecha, el elemento queda «sin saldo» a esa fecha.
import { creditBalanceAt, creditShares, type CreditEvent, type CreditTerms, type ShareMember } from "../credits";
import { netWorthShares } from "./shares";
import { currentSnapshot, type Snapshot } from "./snapshot";
import { daysSince, isSnapshotStale } from "./staleness";
import type { ItemClass, ItemType } from "./types";

export type NetWorthItemInput = Readonly<{
  id: string; itemClass: ItemClass; itemType: ItemType; status: "active" | "archived";
  snapshots: readonly Snapshot[];
  /** Solo en Nosotros: la participación (FR-051). */
  shares: readonly ShareMember[] | null;
}>;
export type NetWorthCreditInput = Readonly<{
  id: string; status: "active" | "paid" | "archived";
  terms: CreditTerms; events: readonly CreditEvent[];
  /** Solo en Nosotros: la responsabilidad acordada (009, FR-075). */
  shares: readonly ShareMember[] | null;
}>;
export type NetWorthInput = Readonly<{ items: readonly NetWorthItemInput[]; credits: readonly NetWorthCreditInput[]; today: string }>;

export type ItemLine = Readonly<{
  id: string; itemClass: ItemClass; itemType: ItemType; status: "active" | "archived";
  current: Snapshot | null;
  /** Pesos; `null` es «sin saldo» (no suma, no es $0). */
  value: bigint | null;
  stale: boolean; daysSince: number | null;
  /** Suma en los totales: activo y con foto. */
  counts: boolean;
}>;
export type CreditLine = Readonly<{
  id: string; status: "active" | "paid" | "archived"; balance: bigint; origin: "calculated" | "anchored"; counts: boolean;
}>;
export type NetWorthTotals = Readonly<{ assets: bigint | null; debts: bigint | null; net: bigint | null; staleCount: number }>;
export type NetWorthResult = NetWorthTotals & Readonly<{ items: readonly ItemLine[]; credits: readonly CreditLine[] }>;

export function itemLine(item: NetWorthItemInput, today: string): ItemLine {
  const current = currentSnapshot(item.snapshots.filter(s => s.asOfDate <= today));
  const counts = item.status === "active" && current !== null;
  return {
    id: item.id, itemClass: item.itemClass, itemType: item.itemType, status: item.status, current,
    value: current?.amount ?? null,
    stale: current !== null && item.status === "active" && isSnapshotStale(item.itemType, current.asOfDate, today),
    daysSince: current === null ? null : daysSince(current.asOfDate, today), counts,
  };
}

export function creditLine(credit: NetWorthCreditInput, today: string): CreditLine {
  const b = creditBalanceAt(credit.terms, credit.events, today);
  // Antes de su punto de partida, el crédito no existía todavía para este cálculo: no se imputa (F186-01).
  return { id: credit.id, status: credit.status, balance: b.balance, origin: b.origin, counts: credit.status === "active" && credit.terms.startDate <= today };
}

const add = (a: bigint | null, b: bigint) => (a ?? 0n) + b;
function netOf(assets: bigint | null, debts: bigint | null): bigint | null {
  return assets === null && debts === null ? null : (assets ?? 0n) - (debts ?? 0n);
}

export function netWorth(input: NetWorthInput): NetWorthResult {
  const items = input.items.map(i => itemLine(i, input.today));
  const credits = input.credits.map(c => creditLine(c, input.today));
  let assets: bigint | null = null, debts: bigint | null = null, staleCount = 0;
  for (const l of items) {
    if (!l.counts) continue;
    if (l.itemClass === "liability") debts = add(debts, l.value!);
    else assets = add(assets, l.value!);
    if (l.stale) staleCount++;
  }
  for (const c of credits) if (c.counts) debts = add(debts, c.balance);
  return { assets, debts, net: netOf(assets, debts), staleCount, items, credits };
}

/** La parte de `userId` en lo de Nosotros (FR-072). Solo cuentan los elementos y créditos que llegan con participación. */
export function personShare(input: NetWorthInput & Readonly<{ userId: string }>): NetWorthTotals {
  let assets: bigint | null = null, debts: bigint | null = null, staleCount = 0;
  const partOf = (parts: readonly { userId: string; amount: bigint }[]) => {
    const p = parts.find(x => x.userId === input.userId);
    if (p === undefined) throw new RangeError("invalidShares");
    return p.amount;
  };
  for (const item of input.items) {
    if (item.shares === null) continue;
    const l = itemLine(item, input.today);
    if (!l.counts) continue;
    const part = partOf(netWorthShares(l.value!, item.shares));
    if (l.itemClass === "liability") debts = add(debts, part);
    else assets = add(assets, part);
    if (l.stale) staleCount++;
  }
  for (const credit of input.credits) {
    if (credit.shares === null) continue;
    const c = creditLine(credit, input.today);
    if (!c.counts) continue;
    debts = add(debts, partOf(creditShares(c.balance, credit.shares)));
  }
  return { assets, debts, net: netOf(assets, debts), staleCount };
}

/** «Valor menos lo que se debe» de un bien vinculado (FR-033; C-7): estimado e informativo, NO cambia ninguna suma. */
export function assetEquity(asset: ItemLine, linkedCredits: readonly CreditLine[]): bigint | null {
  if (asset.itemClass !== "asset" || asset.value === null) return null;
  return asset.value - linkedCredits.filter(c => c.counts).reduce((s, c) => s + c.balance, 0n);
}
