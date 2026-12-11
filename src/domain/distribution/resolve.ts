// 008 · T025 · Qué rige un mes y la base del mes (ADR-021 §3.2, §2.5, §3.6; FR-012, FR-051–FR-053, FR-052a; data-model
// §9). Función pura de las revisiones: no recibe el día. Gemela de juntia_private.distribution_effective (la regla y la
// base) y de distribution_revision_at; T030 las compara. Ninguna fabrica ceros (DEC-R01).
import type { Month } from "./horizon";

export type RevisionKind = "standing" | "adjustment" | "adjustment_cleared";
export type Op = "create" | "from_this_month" | "only_this_month" | "future_adjustment" | "clear_adjustment" | "review_base";
export type BaseMode = "none" | "own" | "inherit";
export type Destination = "day_to_day" | "commitments" | "goal" | "other";
/** Una asignación guardada. Sin fila = «sin asignación»; con 0 = «$0 asignado» (C-3). Importes en unidades menores. */
export type Allocation = Readonly<{ destination: Destination; goalId: string | null; label: string | null; amountMinor: bigint }>;
/** Lo que la regla de §3.2 necesita de una revisión (o de una fila de la cifra de lo común, que copia estos campos). */
export type RevisionKey = Readonly<{ seq: number; part: number; kind: RevisionKind; month: Month }>;
export type Revision = RevisionKey & Readonly<{
  id: string;
  op?: Op;
  baseMode: BaseMode;
  baseMinor: bigint | null;
  baseWrittenOn: string | null;
  allocations: readonly Allocation[];
  provisionGoalIds: readonly string[];
  /** Solo Yo: la cifra de lo común declarada; nulo = no declarada. */
  sharedFigureMinor: bigint | null;
}>;
export type ResolvedBase =
  | Readonly<{ state: "none"; amountMinor: null; writtenOn: null }>
  | Readonly<{ state: "own" | "inherited"; amountMinor: bigint; writtenOn: string }>;

/** (seq, part) mayor primero. */
const later = (a: RevisionKey, b: RevisionKey) => a.seq > b.seq || (a.seq === b.seq && a.part > b.part);
function latest<R extends RevisionKey>(rows: readonly R[], keep: (r: R) => boolean): R | null {
  let best: R | null = null;
  for (const r of rows) if (keep(r) && (best === null || later(r, best))) best = r;
  return best;
}

/** La vigente que rige `month`: la `standing` de mayor (seq, part) con mes ≤ `month`, o nula. */
export function standingAt<R extends RevisionKey>(revisions: readonly R[], month: Month): R | null {
  return latest(revisions, (r) => r.kind === "standing" && r.month <= month);
}

/**
 * La revisión que rige `month` (ADR-021 §3.2): si la última (seq, part) del mes entre ajustes y ajustes retirados es un
 * ajuste, ese ajuste; si no, la última vigente con mes ≤ `month`; si no hay ninguna, nula («sin distribución»).
 */
export function resolveMonth<R extends RevisionKey>(revisions: readonly R[], month: Month): R | null {
  const adjustment = latest(revisions, (r) => r.month === month && (r.kind === "adjustment" || r.kind === "adjustment_cleared"));
  if (adjustment !== null && adjustment.kind === "adjustment") return adjustment;
  return standingAt(revisions, month);
}

type BaseFields = Readonly<{ baseMode: BaseMode; baseMinor: bigint | null; baseWrittenOn: string | null }>;
const NONE: ResolvedBase = { state: "none", amountMinor: null, writtenOn: null };
/**
 * La base del mes: la propia de la revisión que rige si es `own`; la de la vigente que rige el mes, con su fecha, si la
 * revisión es un ajuste `inherit`; si no, «sin base». Vacía, $0, propia y heredada son casos distintos (§2.5).
 */
export function resolveBase(effective: BaseFields | null, standingForMonth: BaseFields | null): ResolvedBase {
  if (effective === null) return NONE;
  if (effective.baseMode === "own" && effective.baseMinor !== null && effective.baseWrittenOn !== null) {
    return { state: "own", amountMinor: effective.baseMinor, writtenOn: effective.baseWrittenOn };
  }
  if (effective.baseMode === "inherit" && standingForMonth?.baseMode === "own" && standingForMonth.baseMinor !== null && standingForMonth.baseWrittenOn !== null) {
    return { state: "inherited", amountMinor: standingForMonth.baseMinor, writtenOn: standingForMonth.baseWrittenOn };
  }
  return NONE;
}
