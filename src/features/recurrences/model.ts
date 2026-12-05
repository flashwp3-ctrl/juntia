// 007 PR A2a · Modelo de la interfaz de Recurrentes: tipos de vista y conversión del transporte (src/lib/db/recurrences.ts)
// sin React, para que lo usen el servidor (load.ts), las Server Actions y los componentes. Ninguna regla de negocio nueva:
// los estados, las fechas y los recuentos vienen del servidor o del dominio (src/domain/recurrences).
import type { OccurrenceTransport, RecurrenceKind, RecurrenceState, RecurrenceUnit, RuleOverviewTransport } from "@/lib/db/recurrences";
import type { WriteError } from "@/features/shared/write-result";
import { copy } from "@/lib/copy/es";
import { shortDate } from "@/lib/format";

/** ADR-017 §1: las tres formas; nunca un cero (P-5). Importes en unidades menores, como texto. */
export type ForecastAmountValue = { kind: "fixed"; minor: string } | { kind: "range"; min: string; max: string } | { kind: "unknown" };
/** Estados con rótulo (GLOSSARY): `consumed` y `outside` no se pintan como filas. */
export type VisibleOccurrenceState = "forecast" | "pending" | "confirmed" | "skipped" | "cancelled";

export type OccurrenceView = {
  ruleId: string;
  position: number;
  plannedDate: string;
  state: VisibleOccurrenceState;
  /** Nombre de la versión de la instancia; el detalle lo omite (la regla ya lo dice) y titula con la posición o la fecha. */
  name: string | null;
  /** N del compromiso; `null` sin N (FR-042: no se inventa). */
  total: number | null;
  amount: ForecastAmountValue;
  kind: RecurrenceKind;
  categoryId: string | null;
  condition: string | null;
  /** Reabierta por D1: vuelve a «Por confirmar» porque se anuló el movimiento que la confirmaba. */
  reopened: boolean;
  /** Pendiente de una regla archivada (P5). */
  archived: boolean;
  /** «Ver en Actividad» solo cuando la instancia tiene un movimiento efectivo que quien lee puede abrir. */
  activityHref: string | null;
};

export function amountOf(row: { amount_kind: string; amount_minor: string | null; amount_min_minor: string | null; amount_max_minor: string | null }): ForecastAmountValue {
  if (row.amount_kind === "fixed" && row.amount_minor) return { kind: "fixed", minor: row.amount_minor };
  if (row.amount_kind === "range" && row.amount_min_minor && row.amount_max_minor) return { kind: "range", min: row.amount_min_minor, max: row.amount_max_minor };
  return { kind: "unknown" };
}

const VISIBLE: ReadonlySet<string> = new Set(["forecast", "pending", "confirmed", "skipped", "cancelled"]);
export const isVisibleState = (state: string): state is VisibleOccurrenceState => VISIBLE.has(state);

/** Una fila del transporte como fila de la interfaz. `condition` sale de la versión (el transporte de instancias no la trae). */
export function occurrenceView(o: OccurrenceTransport, extra: { condition: string | null; archived: boolean; withName: boolean }): OccurrenceView | null {
  if (!isVisibleState(o.state)) return null;
  return {
    ruleId: o.rule_id, position: o.position, plannedDate: o.planned_date, state: o.state,
    name: extra.withName ? o.name : null, total: o.occurrence_count, amount: amountOf(o), kind: o.kind, categoryId: o.category_id,
    condition: o.certainty === "conditional" ? extra.condition : null, reopened: o.reopened, archived: extra.archived && o.state === "pending",
    activityHref: o.state === "confirmed" && o.effective_transaction_id ? `/actividad/${o.effective_transaction_id}` : null,
  };
}

/** Una regla tal como la pintan la lista y el detalle. */
export type RuleView = {
  id: string;
  kind: RecurrenceKind;
  context: "me" | "us";
  name: string;
  state: RecurrenceState;
  unit: RecurrenceUnit;
  interval: number;
  amount: ForecastAmountValue;
  conditional: boolean;
  condition: string | null;
  categoryId: string | null;
  goalId: string | null;
  startDate: string;
  endDate: string | null;
  total: number | null;
  nextDate: string | null;
  nextPosition: number | null;
  version: number;
  day: { ref_day: number | null; weekday: number | null; semimonth_days: number[] | null; once_date: string | null };
  incomeType: "usual" | "extraordinary" | null;
  certainty: "fixed" | "estimated" | "conditional" | null;
  payerId: string | null;
  responsibleId: string | null;
  splitMode: string | null;
  splitPercents: number[] | null;
  parts: Record<string, string> | null;
  fundingMode: "reserved" | "transferred_declared" | null;
  endedOn: string | null;
  archivedAt: string | null;
  createdAt: string;
};

export function ruleView(r: RuleOverviewTransport): RuleView {
  return {
    id: r.id, kind: r.kind, context: r.context, name: r.name, state: r.state, unit: r.unit, interval: r.interval, amount: amountOf(r),
    conditional: r.certainty === "conditional", condition: r.condition_text, categoryId: r.category_id, goalId: r.goal_id,
    startDate: r.start_date, endDate: r.end_date, total: r.occurrence_count, nextDate: r.next_date, nextPosition: r.next_position,
    version: r.version, day: { ref_day: r.ref_day, weekday: r.weekday, semimonth_days: r.semimonth_days, once_date: r.once_date },
    incomeType: r.income_type as RuleView["incomeType"], certainty: r.certainty as RuleView["certainty"], payerId: r.payer_user_id,
    responsibleId: r.responsible_user_id, splitMode: r.split_mode, splitPercents: r.split_percents, parts: r.parts,
    fundingMode: r.funding_mode as RuleView["fundingMode"], endedOn: r.ended_on, archivedAt: r.archived_at, createdAt: r.created_at,
  };
}

/** Errores de Recurrentes que la interfaz sabe decir (copy.recurrences.errors); el resto, «algo salió mal». */
export const RECURRENCE_ERRORS = ["recurrenceNotFound", "occurrenceChanged", "recurrenceNotEditable", "recurrenceInvalid", "frequencyChangeEmpty",
  "goalNotOpen", "versionConflict"] as const satisfies readonly WriteError[];
export function rejectionText(error: WriteError): string {
  if (error === "goalNotOpen") return copy.recurrences.form.errors.goalNotOpen;
  if (error === "versionConflict") return copy.recurrences.edit.conflictSelf;
  if (error === "sessionExpired") return copy.errors.sessionExpired;
  const known = copy.recurrences.errors as Record<string, string>;
  return known[error] ?? copy.errors.unexpected;
}

/** La frecuencia como la dice 07·1: «Cada mes, el 5», «El 15 y el último día», «Cada año, el 3 de marzo». */
export function frequencyText(rule: Pick<RuleView, "unit" | "interval" | "startDate" | "day">): string {
  const f = copy.recurrences.frequency;
  const { ref_day, weekday, semimonth_days, once_date } = rule.day;
  switch (rule.unit) {
    case "day": return f.day(rule.interval);
    case "week": return f.week(rule.interval, f.weekdays[((weekday ?? 1) - 1) % 7]);
    case "semimonth": {
      const [a, b] = semimonth_days ?? [1, 16];
      return f.semimonth(String(a), b >= 31 ? f.lastDay : String(b));
    }
    case "once": return f.once(shortDate(once_date ?? rule.startDate));
    case "month": {
      const day = String(ref_day ?? Number(rule.startDate.slice(8, 10)));
      // Anual: el día con su mes, el del inicio (el origen de la regla).
      return f.month(rule.interval, rule.interval === 12 ? `${day} de ${copy.dates.months[Number(rule.startDate.slice(5, 7)) - 1]}` : day);
    }
  }
}

/** Terminadas y archivadas: van aparte en la lista (07·1, «Terminadas y archivadas · n»). */
export const isClosedRule = (rule: Pick<RuleView, "state">) => rule.state === "ended_auto" || rule.state === "ended_manual" || rule.state === "archived";
