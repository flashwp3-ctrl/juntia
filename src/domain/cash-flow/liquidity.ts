// 011 · T003 · «Dónde está el dinero» (FR-040 a FR-045, FR-050 a FR-053; C-8, C-9, C-13; ADR-024 §3, §4 y §8).
// Describe, no infiere: cada grupo suma los saldos DECLARADOS de sus cuentas activas con foto, con la fecha más antigua y el
// recuento de desactualizadas (isSnapshotStale de la 010, sin cambiarlo). No hay total de los grupos, ni «disponible», ni
// un grupo menos lo previsto o lo apartado (FR-042): este módulo no tiene esos campos. Lo apartado para metas de una
// cuenta es la suma de sus metas vinculadas y nunca se resta (FR-052).
import { goalBalance, type LedgerEntry } from "../goals";
import { itemLine, netWorthShares, type Availability, type ItemType } from "../net-worth";
import { CoherenceError } from "./coherence";
import type { FlowAccount, FlowContext, FlowGoal, GoalLink } from "./types";

export type GroupKey = Availability | "unspecified";
export const GROUP_ORDER: readonly GroupKey[] = ["on_demand", "term", "restricted", "unspecified"];

export type LiquidityAccount = Readonly<{
  id: string; name: string; itemType: ItemType; availability: Availability | null; maturityDate: string | null;
  /** Saldo declarado vigente; `null` es «sin saldo» (no suma, no es $0; FR-041). */
  value: bigint | null; asOfDate: string | null; stale: boolean;
  /** Σ goal_balance de sus metas vinculadas; `null` si no tiene ninguna. */
  earmarked: bigint | null;
  /** Aviso neutro: lo apartado pasa del saldo declarado. Sin cifra de «faltante» (FR-052). */
  earmarkExceedsBalance: boolean;
  goalIds: readonly string[];
}>;
export type LiquidityGroup = Readonly<{
  key: GroupKey;
  /** «Saldos declarados»: Σ de las cuentas con foto; `null` si ninguna tiene foto. */
  declaredTotal: bigint | null;
  oldestDate: string | null;
  staleCount: number;
  withBalanceCount: number;
  accounts: readonly LiquidityAccount[];
}>;
export type ShareGroup = Readonly<{ key: GroupKey; viewerPart: bigint | null }>;
export type Liquidity = Readonly<{
  context: FlowContext;
  groups: readonly LiquidityGroup[];
  /** Solo en Yo: «tu parte» de cada grupo de Nosotros, aparte y nunca sumada a lo propio (FR-072). */
  yourShare: readonly ShareGroup[] | null;
}>;

/** goal_balance con el ledger de la meta (src/domain/goals), sin anulados; usos y retiros restan. */
export function flowGoalBalance(goal: FlowGoal): bigint {
  const entries = goal.entries.map((e): LedgerEntry => {
    if (e.kind === "void") return { id: e.id, kind: "void", voidsEntryId: e.voidsEntryId! };
    if (e.kind === "usage") return { id: e.id, kind: "usage", amountMinor: e.amount! * 100n, allocations: [] };
    return { id: e.id, kind: e.kind, memberUserId: e.memberUserId!, amountMinor: e.amount! * 100n };
  });
  return goalBalance(entries) / 100n;
}

export const groupOf = (a: Readonly<{ availability: Availability | null }>): GroupKey => a.availability ?? "unspecified";

function accountLine(a: FlowAccount, goals: readonly FlowGoal[], links: readonly GoalLink[], today: string): LiquidityAccount {
  const line = itemLine({ id: a.id, itemClass: "account", itemType: a.itemType, status: a.status, snapshots: a.snapshots, shares: a.shares }, today);
  const goalIds = links.filter(l => l.itemId === a.id).map(l => l.goalId).filter(id => goals.some(g => g.id === id)).sort();
  const earmarked = goalIds.length === 0 ? null : goalIds.reduce((s, id) => s + flowGoalBalance(goals.find(g => g.id === id)!), 0n);
  return {
    id: a.id, name: a.name, itemType: a.itemType, availability: a.availability, maturityDate: a.maturityDate,
    value: line.value, asOfDate: line.current?.asOfDate ?? null, stale: line.stale,
    earmarked, earmarkExceedsBalance: earmarked !== null && line.value !== null && earmarked > line.value, goalIds,
  };
}

function groupsOf(accounts: readonly FlowAccount[], goals: readonly FlowGoal[], links: readonly GoalLink[], today: string): LiquidityGroup[] {
  const active = accounts.filter(a => a.status === "active");
  return GROUP_ORDER.map((key): LiquidityGroup => {
    // Orden estable, que no depende del orden de lectura: por nombre y, si coincide, por id.
    const lines = active.filter(a => groupOf(a) === key).map(a => accountLine(a, goals, links, today))
      .sort((x, y) => (x.name !== y.name ? (x.name < y.name ? -1 : 1) : x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
    const withBalance = lines.filter(l => l.value !== null);
    return {
      key,
      declaredTotal: withBalance.length === 0 ? null : withBalance.reduce((s, l) => s + l.value!, 0n),
      oldestDate: withBalance.length === 0 ? null : withBalance.map(l => l.asOfDate!).sort()[0]!,
      staleCount: withBalance.filter(l => l.stale).length,
      withBalanceCount: withBalance.length,
      accounts: lines,
    };
  });
}

/** «Tu parte» de un grupo: Σ netWorthShares(saldo, participación) de quien lee en las cuentas de Nosotros con foto. */
export function shareOfGroups(accounts: readonly FlowAccount[], viewer: string, today: string): ShareGroup[] {
  const active = accounts.filter(a => a.status === "active" && a.context === "us");
  return GROUP_ORDER.map((key): ShareGroup => {
    let part: bigint | null = null;
    for (const a of active.filter(x => groupOf(x) === key)) {
      const value = itemLine({ id: a.id, itemClass: "account", itemType: a.itemType, status: a.status, snapshots: a.snapshots, shares: a.shares }, today).value;
      if (value === null) continue;
      // Una cuenta de Nosotros con saldo siempre tiene participación (010): si falta, no casa (TS-B4), no se salta.
      if (a.shares === null) throw new CoherenceError(`accountShares ${a.id}`);
      part = (part ?? 0n) + (netWorthShares(value, a.shares).find(s => s.userId === viewer)?.amount ?? 0n);
    }
    return { key, viewerPart: part };
  });
}

export function liquidity(input: Readonly<{
  context: FlowContext; viewer: string; today: string; accounts: readonly FlowAccount[]; goals: readonly FlowGoal[]; links: readonly GoalLink[];
}>): Liquidity {
  const own = input.accounts.filter(a => a.context === input.context);
  return {
    context: input.context,
    groups: groupsOf(own, input.goals, input.links, input.today),
    yourShare: input.context === "me" && input.accounts.some(a => a.context === "us")
      ? shareOfGroups(input.accounts, input.viewer, input.today) : null,
  };
}
