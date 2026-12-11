// 008 · T025 · El oráculo de lo ejecutado (ADR-021 §4.1–§4.6; R13; FR-032a, FR-034–FR-036, FR-040–FR-049). Aplica las
// tablas de §4.2 (Yo) y §4.3 (Nosotros) sobre hechos en memoria del estado guardado; juntia_private.distribution_executed
// hace lo mismo en SQL y T031 exige igualdad por destino, por meta y en «Pagado con meta». Se usa en pruebas, no en la
// interfaz (contracts/db-api.md, F173-6). No lee lo previsto, las instancias por confirmar ni los vínculos de los aportes.
import type { Month } from "./horizon";

export type ShownAs = "day_to_day" | "commitments" | "provisions" | "goals" | "shared" | "other";
/** Uso de fondos de una meta en un gasto. Solo cuenta el aplicado (propio) o el aprobado (ajeno); lo pendiente no es uso. */
export type GoalUsage = Readonly<{
  goalId: string;
  /** Pareja de una meta compartida; nulo en una privada. */
  goalGroupId: string | null;
  /** De quién son los fondos usados. */
  memberUserId: string;
  amountMinor: bigint;
  status: "applied" | "approved" | "pending" | "rejected" | "cancelled" | "removed";
}>;
/** Vínculo de un gasto a una instancia; ordinario y vigente si no está reemplazado (ADR-016 §7.5). */
export type OrdinaryLink = Readonly<{ ruleOwnerUserId: string | null; ruleGroupId: string | null; superseded: boolean }>;
export type ExecutionFact =
  | Readonly<{
      type: "expense"; id: string; date: string; status: "active" | "voided";
      /** Dueña de un gasto privado; nulo en uno compartido. */
      ownerUserId: string | null;
      /** Pareja de un gasto compartido; nulo en uno privado. */
      groupId: string | null;
      amountMinor: bigint;
      /** Partes de un gasto compartido (transaction_allocations). */
      shares: readonly Readonly<{ userId: string; amountMinor: bigint }>[];
      usages: readonly GoalUsage[];
      links: readonly OrdinaryLink[];
    }>
  | Readonly<{ type: "contribution" | "withdrawal"; id: string; date: string; goalId: string; goalGroupId: string | null; memberUserId: string; amountMinor: bigint; voided: boolean }>
  | Readonly<{ type: "income" | "settlement"; id: string; date: string; amountMinor: bigint }>;
export type ClassifyContext =
  | Readonly<{ scope: "me"; userId: string; month: Month }>
  | Readonly<{ scope: "us"; groupId: string; month: Month }>;
export type ExecutedRow = Readonly<{ shownAs: ShownAs; goalId: string | null; executedMinor: bigint; paidWithGoalMinor: bigint | null }>;
/** El destino de un hecho en el contexto (SC-002: uno solo), con su importe neto y lo que pagaron las metas. */
export type FactDetail = Readonly<{ factId: string; shownAs: ShownAs; goalId: string | null; executedMinor: bigint; paidWithGoalMinor: bigint | null }>;
export type Classified = Readonly<{ rows: readonly ExecutedRow[]; detail: readonly FactDetail[] }>;

const ORDER: readonly ShownAs[] = ["day_to_day", "commitments", "provisions", "goals", "shared", "other"];
const counts = (u: GoalUsage) => u.status === "applied" || u.status === "approved";
const inMonth = (date: string, month: Month) => date.slice(0, 7) === month.slice(0, 7);

/**
 * Lo ejecutado de un contexto y un mes, por destino y meta, con «Pagado con meta» por destino (nulo si ninguna meta
 * pagó), y el detalle por hecho. `marks`: las metas marcadas como provisión en la revisión que rige el mes en ese
 * contexto; `hasShared`: solo Yo, la revisión que rige tiene la cifra de lo común declarada (también $0).
 */
export function classify(facts: readonly ExecutionFact[], context: ClassifyContext, marks: readonly string[], hasShared: boolean): Classified {
  const shared = context.scope === "me" && hasShared;
  const detail: FactDetail[] = [];
  for (const f of facts) {
    if (!inMonth(f.date, context.month)) continue;
    if (f.type === "expense") {
      if (f.status !== "active") continue;
      let amount = 0n, paid = 0n, present = false;
      if (context.scope === "me") {
        if (f.groupId === null && f.ownerUserId === context.userId) { amount += f.amountMinor; present = true; }
        if (f.groupId !== null) for (const s of f.shares) if (s.userId === context.userId) { amount += s.amountMinor; present = true; }
        for (const u of f.usages) if (counts(u) && u.memberUserId === context.userId) { amount -= u.amountMinor; paid += u.amountMinor; present = true; }
      } else {
        if (f.groupId === context.groupId) { amount += f.amountMinor; present = true; }
        for (const u of f.usages) if (counts(u) && u.goalGroupId === context.groupId) { amount -= u.amountMinor; paid += u.amountMinor; present = true; }
      }
      if (!present) continue;
      const linked = f.links.some((l) => !l.superseded && (f.groupId === null
        ? l.ruleGroupId === null && l.ruleOwnerUserId === f.ownerUserId
        : l.ruleGroupId === f.groupId));
      const shownAs: ShownAs = f.groupId !== null && shared ? "shared" : linked ? "commitments" : "day_to_day";
      detail.push({ factId: f.id, shownAs, goalId: null, executedMinor: amount, paidWithGoalMinor: paid === 0n ? null : paid });
    } else if (f.type === "contribution" || f.type === "withdrawal") {
      if (f.voided) continue;
      if (context.scope === "me" ? f.memberUserId !== context.userId : f.goalGroupId !== context.groupId) continue;
      const amount = f.type === "contribution" ? f.amountMinor : -f.amountMinor;
      let shownAs: ShownAs, goalId: string | null = f.goalId;
      if (context.scope === "me" && f.goalGroupId !== null) {
        shownAs = shared ? "shared" : "goals";
        if (shared) goalId = null;
      } else {
        shownAs = marks.includes(f.goalId) ? "provisions" : "goals";
      }
      detail.push({ factId: f.id, shownAs, goalId, executedMinor: amount, paidWithGoalMinor: null });
    }
    // Ingresos y liquidaciones: ningún destino (FR-049).
  }
  const byKey = new Map<string, { shownAs: ShownAs; goalId: string | null; executed: bigint; paid: bigint }>();
  for (const d of detail) {
    const key = `${d.shownAs}|${d.goalId ?? ""}`;
    const acc = byKey.get(key) ?? { shownAs: d.shownAs, goalId: d.goalId, executed: 0n, paid: 0n };
    acc.executed += d.executedMinor;
    acc.paid += d.paidWithGoalMinor ?? 0n;
    byKey.set(key, acc);
  }
  const rows = [...byKey.values()]
    .sort((a, b) => ORDER.indexOf(a.shownAs) - ORDER.indexOf(b.shownAs) || ((a.goalId ?? "") < (b.goalId ?? "") ? -1 : (a.goalId ?? "") > (b.goalId ?? "") ? 1 : 0))
    .map((a): ExecutedRow => ({ shownAs: a.shownAs, goalId: a.goalId, executedMinor: a.executed, paidWithGoalMinor: a.paid === 0n ? null : a.paid }));
  return { rows, detail };
}

/** El signo se escribe, no se colorea como alarma (FR-041; 34.13): siempre neutro. */
export function signTone(amountMinor: bigint): "neutral" {
  void amountMinor;
  return "neutral";
}
