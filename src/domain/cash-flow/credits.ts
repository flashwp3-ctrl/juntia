// 011 · T003 · Créditos en el flujo (FR-030 a FR-034; C-6; ADR-024 §4; Plan R5). Una sola fuente por cuota:
// - con recurrencia vinculada (009, FR-052), la cuota sale SOLO de sus instancias, como cualquier gasto previsto;
// - sin ella, de creditSchedule (009), con el importe del motor (`payment + insurance` de cada fila, sin sumar otro seguro),
//   si vence hoy o después, en SU PROPIA LÍNEA «según la tabla del crédito», fuera del total de Recurrentes (A1);
// - un crédito pagado o archivado no aporta cuotas de la tabla; si su recurrencia vinculada sigue activa, sus instancias
//   siguen, y en uno pagado, con el aviso `paidRule` (FR-034).
// Los abonos (eventos `prepayment` no anulados) son una fila propia, nunca gasto (FR-032). No recalcula ningún crédito.
import { creditSchedule, creditShares } from "../credits";
import { CoherenceError } from "./coherence";
import { monthBounds } from "./month";
import type { FlowContext, FlowCredit, FlowOccurrence, Month } from "./types";

export type TableInstallment = Readonly<{
  creditId: string; creditName: string; context: FlowContext; n: number; dueDate: string;
  /** `payment + insurance` de la fila de creditSchedule. */
  amount: bigint;
  /** Aviso neutro (F3b): hay una recurrencia de gasto activa NO vinculada con el mismo importe y el mismo día del mes. */
  possibleDoubleCount: boolean;
}>;
export type Prepayment = Readonly<{ eventId: string; creditId: string; creditName: string; date: string; amount: bigint; author: string }>;
export type PaidRuleWarning = Readonly<{ creditId: string; ruleId: string }>;

/** Los `rule_id` vinculados a algún crédito visible (de cualquier estado). */
export function linkedRuleIds(credits: readonly FlowCredit[]): ReadonlySet<string> {
  return new Set(credits.map(c => c.recurringRuleId).filter((id): id is string => id !== null));
}

const isActiveInstance = (o: FlowOccurrence) => o.state !== "outside" && o.state !== "cancelled" && o.state !== "consumed";

/**
 * FR-030 · posible doble registro: una ayuda, no una garantía; nunca descuenta nada. «Activa» se mira en el MES de la
 * cuota: una instancia de ese mes que no está fuera del calendario, cancelada ni consumida (una regla terminada o pausada
 * no tiene instancias activas en el mes, aunque las tenga confirmadas en meses anteriores).
 */
export function possibleDoubleCount(amount: bigint, dueDate: string, context: FlowContext, occurrences: readonly FlowOccurrence[], linked: ReadonlySet<string>): boolean {
  return occurrences.some(o => o.context === context && o.kind === "expense" && !linked.has(o.ruleId) && isActiveInstance(o)
    && o.plannedDate.slice(0, 7) === dueDate.slice(0, 7)
    && o.amount.kind === "fixed" && o.amount.amount === amount && o.plannedDate.slice(8, 10) === dueDate.slice(8, 10));
}

/** Cuotas de la tabla del mes, que vencen hoy o después (FR-031), de los créditos ACTIVOS del contexto sin recurrencia. */
export function tableInstallments(input: Readonly<{
  context: FlowContext; month: Month; today: string; credits: readonly FlowCredit[]; occurrences: readonly FlowOccurrence[];
}>): TableInstallment[] {
  const { first, last } = monthBounds(input.month);
  const from = input.today > first ? input.today : first;
  if (from > last) return [];
  const linked = linkedRuleIds(input.credits);
  const out: TableInstallment[] = [];
  for (const c of input.credits) {
    if (c.context !== input.context || c.status !== "active" || c.recurringRuleId !== null) continue;
    for (const row of creditSchedule(c.terms, c.events, from, last)) {
      const amount = row.payment + row.insurance;
      out.push({
        creditId: c.id, creditName: c.name, context: c.context, n: row.n, dueDate: row.dueDate, amount,
        possibleDoubleCount: possibleDoubleCount(amount, row.dueDate, input.context, input.occurrences, linked),
      });
    }
  }
  return out.sort((a, b) => (a.dueDate !== b.dueDate ? (a.dueDate < b.dueDate ? -1 : 1) : a.creditId < b.creditId ? -1 : a.creditId > b.creditId ? 1 : 0));
}

/** «Tu parte» de una cuota de la tabla de un crédito de Nosotros: creditShares con su responsabilidad (FR-072). */
export function installmentViewerPart(installment: TableInstallment, credit: FlowCredit, viewer: string): bigint {
  if (credit.shares === null) throw new CoherenceError(`creditShares ${credit.id}`);
  return creditShares(installment.amount, credit.shares).find(s => s.userId === viewer)?.amount ?? 0n;
}

/** Abonos no anulados con fecha en el mes, también de créditos pagados o archivados (FR-034). */
export function prepaymentsOf(input: Readonly<{ context: FlowContext; month: Month; credits: readonly FlowCredit[] }>): Prepayment[] {
  const { first, last } = monthBounds(input.month);
  const out: Prepayment[] = [];
  for (const c of input.credits) {
    if (c.context !== input.context) continue;
    for (const e of c.events) {
      if (e.kind !== "prepayment" || e.voided || e.date < first || e.date > last) continue;
      out.push({ eventId: e.id, creditId: c.id, creditName: c.name, date: e.date, amount: e.amount, author: e.author });
    }
  }
  return out.sort((a, b) => (a.date !== b.date ? (a.date < b.date ? -1 : 1) : a.eventId < b.eventId ? -1 : a.eventId > b.eventId ? 1 : 0));
}

/** FR-034 · un crédito pagado cuya recurrencia vinculada sigue con instancias sin resolver en el mes. */
export function paidRuleWarnings(input: Readonly<{ context: FlowContext; credits: readonly FlowCredit[]; occurrences: readonly FlowOccurrence[] }>): PaidRuleWarning[] {
  return input.credits
    .filter(c => c.context === input.context && c.status === "paid" && c.recurringRuleId !== null
      && input.occurrences.some(o => o.ruleId === c.recurringRuleId && (o.state === "forecast" || o.state === "pending")))
    .map(c => ({ creditId: c.id, ruleId: c.recurringRuleId! }));
}
