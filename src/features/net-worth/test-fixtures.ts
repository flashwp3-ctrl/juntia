// 010 PR B: lecturas ficticias de `net_worth_screen` y `net_worth_item_detail` para las pruebas de componentes y para las
// capturas. Cifras inventadas, no datos reales. El resumen se arma como `netWorthOverview` (src/lib/db/net-worth.ts), con el
// dominio y sin base de datos.
import { netWorth, personShare } from "@/domain/net-worth";
import type { CreditListItem } from "@/lib/db/credits";
import { toDomainCredit, toDomainItem, type NetWorthItemDetail, type NetWorthListItem, type NetWorthOverview, type NetWorthSnapshotRecord } from "@/lib/db/net-worth";
import { listItem } from "@/features/credits/test-fixtures";
import type { Member } from "./model";

export const TODAY = "2026-12-20";
export const ME = "eeeeeeee-0000-4000-8000-000000000001";
export const PARTNER = "eeeeeeee-0000-4000-8000-000000000002";
export const members: Member[] = [
  { userId: ME, name: "Ana", isMe: true, joinOrder: 1 },
  { userId: PARTNER, name: "Beto", isMe: false, joinOrder: 2 },
];

let n = 0;
const uuid = (prefix: string) => `${prefix}-0000-4000-8000-${String(++n).padStart(12, "0")}`;

export function snap(amountPesos: bigint, asOfDate: string, over: Partial<NetWorthSnapshotRecord> = {}): NetWorthSnapshotRecord {
  return { id: uuid("aaaaaaaa"), asOfDate, amountMinor: amountPesos * 100n, author: "me", confirmsSnapshotId: null, createdAt: `${asOfDate}T15:00:00.000000Z`, voidedAt: null, ...over };
}

export function item(over: Partial<NetWorthListItem> & Pick<NetWorthListItem, "name" | "itemClass" | "itemType">): NetWorthListItem {
  return {
    id: uuid("bbbbbbbb"), context: "me", note: null, legalHolder: null, availability: null, maturityDate: null, finalPriceMinor: null,
    acquisitionMinor: null, status: "active", version: 1, createdAt: "2026-01-01T12:00:00Z", updatedAt: "2026-12-01T12:00:00Z",
    snapshots: [], shares: null, creditIds: [], ...over,
  };
}

/** Lo que devolvería `netWorthOverview`, calculado con el dominio igual que en el servidor. */
export function overview(o: { context?: "me" | "us"; items?: NetWorthListItem[]; credits?: CreditListItem[]; sharedItems?: NetWorthListItem[]; sharedCredits?: CreditListItem[] } = {}): NetWorthOverview {
  const context = o.context ?? "me";
  const items = o.items ?? [];
  const credits = o.credits ?? [];
  const own = netWorth({ items: items.map(toDomainItem), credits: credits.map(toDomainCredit), today: TODAY });
  const yourShare = context === "me" && (o.sharedItems?.length || o.sharedCredits?.length)
    ? personShare({ items: (o.sharedItems ?? []).map(toDomainItem), credits: (o.sharedCredits ?? []).map(toDomainCredit), today: TODAY, userId: "me" })
    : null;
  return {
    context, today: TODAY, items, credits,
    totals: { assets: own.assets, debts: own.debts, net: own.net, staleCount: own.staleCount },
    itemLines: own.items, creditLines: own.credits, yourShare,
  };
}

export function detailOf(x: NetWorthListItem, over: Partial<NetWorthItemDetail> = {}): NetWorthItemDetail {
  const { snapshots, shares, creditIds, ...rec } = x;
  return { today: TODAY, item: rec, snapshots, shares, creditIds, ...over };
}

/** Un crédito de la 009 con un saldo de capital conocido (ancla de extracto). */
export function credit(name: string, over: Partial<CreditListItem> = {}): CreditListItem {
  return listItem({ id: uuid("cccccccc"), name, ...over });
}

/** El escenario de los comps 10·1: cuentas al día y desactualizadas, una sin saldo, un bien con crédito y otra deuda. */
export function scenario() {
  const apto = credit("Crédito hipotecario");
  const savings = item({ name: "Cuenta de ahorros", itemClass: "account", itemType: "savings", availability: "on_demand", snapshots: [snap(8_420_000n, "2026-12-15")] });
  const cdt = item({ name: "CDT Banco", itemClass: "account", itemType: "cdt", availability: "term", maturityDate: "2027-06-30", snapshots: [snap(20_000_000n, "2026-08-01")] });
  const cash = item({ name: "Efectivo", itemClass: "account", itemType: "cash", availability: "on_demand" });
  const home = item({ name: "Apartamento", itemClass: "asset", itemType: "home", acquisitionMinor: 280_000_000n * 100n, snapshots: [snap(320_000_000n, "2026-10-01")], creditIds: [apto.id] });
  const card = item({ name: "Tarjeta", itemClass: "liability", itemType: "credit_card", snapshots: [snap(1_250_000n, "2026-12-10")] });
  return { apto, savings, cdt, cash, home, card, items: [savings, cdt, cash, home, card], credits: [apto] };
}
