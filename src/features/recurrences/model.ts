// 007 PR A2a · Modelo de la interfaz de Recurrentes: tipos de vista y conversión del transporte (src/lib/db/recurrences.ts)
// sin React, para que lo usen el servidor (load.ts), las Server Actions y los componentes. Ninguna regla de negocio nueva:
// los estados, las fechas y los recuentos vienen del servidor o del dominio (src/domain/recurrences).
import type { OccurrenceTransport, RecurrenceKind, RecurrenceState, RecurrenceUnit, RuleOverviewTransport } from "@/lib/db/recurrences";
import type { Calendar } from "@/domain/recurrences/calendar";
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
  /** 007 PR A2b: la versión fijada de la instancia (R7): toda escritura sobre ella la vuelve a comprobar bajo el bloqueo. */
  versionNo: number;
  /** Certeza de la versión en un ingreso (el toque único exige «fijo»; FR-012, ADR-017 §2); `null` fuera de ingresos. */
  certainty: "fixed" | "estimated" | "conditional" | null;
  /** N del compromiso; `null` sin N (FR-042: no se inventa). */
  total: number | null;
  amount: ForecastAmountValue;
  kind: RecurrenceKind;
  categoryId: string | null;
  /** M1 (07·6a): la clase de un ingreso, para «Ingreso habitual» bajo el nombre; `null` fuera de ingresos. Opcional en fixtures. */
  incomeType?: "usual" | "extraordinary" | null;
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
    name: extra.withName ? o.name : null, versionNo: o.version_no, certainty: o.certainty, total: o.occurrence_count, amount: amountOf(o), kind: o.kind, categoryId: o.category_id, incomeType: o.income_type,
    condition: o.certainty === "conditional" ? extra.condition : null, reopened: o.reopened, archived: extra.archived && o.state === "pending",
    activityHref: o.state === "confirmed" && o.effective_transaction_id ? `/actividad/${o.effective_transaction_id}` : null,
  };
}

/**
 * F161-1: el texto de la condición de cada versión que no es la vigente, por regla y número de versión. La vista general de las
 * reglas solo trae el de la vigente; el de una versión anterior sale del detalle autorizado (recurring_rule_detail). Lo usan el
 * calendario, «Por confirmar» y el detalle de una regla (T093, el PR de la solución).
 */
export type VersionConditions = ReadonlyMap<string, ReadonlyMap<number, string | null>>;

/** La condición de la versión EFECTIVA de la instancia, nunca la de la vigente si la instancia pertenece a otra. */
export function conditionOf(o: OccurrenceTransport, rule: RuleView | undefined, history: VersionConditions): string | null {
  if (o.certainty !== "conditional" || !rule) return null;
  if (rule.currentVersionNo === o.version_no) return rule.condition;
  return history.get(o.rule_id)?.get(o.version_no) ?? null;
}

/** Las reglas con alguna instancia condicional de otra versión: solo de esas se lee el detalle (una lectura por regla, no por instancia). */
export function rulesNeedingHistory(rows: readonly OccurrenceTransport[], rules: ReadonlyMap<string, RuleView>): string[] {
  const ids = new Set<string>();
  for (const o of rows) {
    const rule = rules.get(o.rule_id);
    if (o.certainty === "conditional" && rule && rule.currentVersionNo !== o.version_no) ids.add(o.rule_id);
  }
  return [...ids];
}

/** Del detalle de una regla, el texto de la condición de cada versión. */
export function versionConditionsOf(versions: readonly (Record<string, unknown> & { version_no: number })[]): Map<number, string | null> {
  return new Map(versions.map((v) => [v.version_no, typeof v.condition_text === "string" ? v.condition_text : null]));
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
  /** 007 PR B1: la versión vigente de la regla. «Por confirmar» solo arma la hoja de confirmar con los datos de la regla cuando la
   * instancia está fijada en esa versión; si no, lleva al detalle, que lee todas las versiones (FR-012a). */
  currentVersionNo?: number;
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
    currentVersionNo: r.current_version_no,
  };
}

/** Errores de Recurrentes que la interfaz sabe decir (copy.recurrences.errors); el resto, «algo salió mal». */
export const RECURRENCE_ERRORS = ["recurrenceNotFound", "occurrenceChanged", "recurrenceNotEditable", "recurrenceInvalid", "frequencyChangeEmpty",
  "goalNotOpen", "versionConflict", "occurrenceAlreadyResolved", "occurrenceNotEligible", "linkNotAllowed", "occurrenceChainTooLong", "skipNotReversible",
  "occurrenceDateInFuture", "confirmKeyCollision"] as const satisfies readonly WriteError[];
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

/** Lo que el detalle (07·3), editar (07·4) y «Cambiar frecuencia» (07·5) leen de una regla. Lo arma load.ts con el servidor. */
export type DetailData = {
  rule: RuleView;
  /** «Hoy» del servidor al leer: el corte c y las filas se calcularon con él. */
  today: string;
  /** El corte (ADR-016 §3.4): la última posición con fecha <= hoy. */
  c: number;
  /** La fecha de la posición N; `null` sin N. */
  lastDate: string | null;
  /** Las filas del detalle: todas las por confirmar, la siguiente prevista y hasta 12 resueltas, de la más nueva a la más vieja. */
  rows: OccurrenceView[];
  /** Las posiciones con hechos (fila en recurring_occurrences): no se quitan ni cambian (P7). */
  facts: { position: number; plannedDate: string; state: VisibleOccurrenceState }[];
  /** Ocurrencias no generadas por cada pausa (§6.3). 007 PR A2c: con su motivo; `goal_inactive` es la derivada de la meta (ADR-018 §3). */
  pauses: { k: number; from: string; to: string | null; reason?: "manual" | "goal_inactive" }[];
  goalName: string | null;
  /** 007 PR A2c (07·12, pausa): el estado de la meta de un aporte programado; `null` fuera de aportes o si no se ve. */
  goalStatus?: "active" | "completed" | "archived" | null;
  /** La pareja activa (nombres para el detalle compartido y el formulario), o `null`. */
  members: { userId: string; name: string; isMe: boolean; joinOrder: number }[] | null;
  createdBy: string | null;
  editedBy: { name: string; date: string } | null;
  /** La versión vigente con sus claves de `p_version`, para «Cambiar frecuencia» (la sucesora nace con los mismos datos). */
  version: Record<string, unknown>;
  calendar: Calendar;
  /** El mínimo del número de ocurrencias al editar (§6.1), con su motivo; `null` sin N. */
  minCount: { min: number; reason: "skipped" | "arrived" | "fact" } | null;
  /** Importe y certeza de cada versión, de las que el detalle ya lee (F147-9: lo que se cancela se muestra con su versión). */
  versions: { versionNo: number; amount: ForecastAmountValue; conditional: boolean; data?: VersionData }[];
};

/**
 * 007 PR A2b (FR-012a): los datos de una versión que confirmar usa como punto de partida: los de la versión de la instancia, no
 * los de la regla actual. Pagador, reparto y meta solo existen donde aplican.
 */
export type VersionData = {
  name: string; categoryId: string | null; payerId: string | null; splitMode: string | null; splitPercents: number[] | null;
  parts: Record<string, string> | null; fundingMode: "reserved" | "transferred_declared" | null;
};

/** La vista previa de «Cambiar frecuencia» del servidor (recurring_end_preview, modo `change`). */
export type ChangePreview = {
  hasHistory: boolean;
  c: number;
  nPrime: number | null;
  expected: { position: number; planned_date: string; version_no: number }[];
};

/** «10 abr 2028»: la fecha con su año, para la última de un compromiso (07·3). */
export const dateWithYear = (date: string) => `${shortDate(date)} ${date.slice(0, 4)}`;

/**
 * F147-8 (comparación con 07·1c): la regla del panel derecho a 1440 en la lista es la primera que se ve, en el orden de la lista:
 * en Yo, gastos, ingresos y aportes; en Nosotros, la lista compartida. Si no hay abiertas, la primera terminada o archivada.
 */
export function firstShownId(rules: RuleView[], context: "me" | "us"): string | undefined {
  const own = rules.filter((r) => r.context === context);
  const open = own.filter((r) => !isClosedRule(r));
  const order = context === "us" ? open : (["expense", "income", "goal_contribution"] as const).flatMap((k) => open.filter((r) => r.kind === k));
  return (order[0] ?? own[0])?.id;
}

/**
 * 007 PR A2b · La instancia sobre la que actúan confirmar, vincular y omitir (07·8–07·10): su identidad completa (R7) y los datos
 * de SU versión (FR-012a), no los de la regla actual. Lo arma `targetOf` con lo que el detalle ya leyó.
 */
export type OccurrenceTarget = {
  ruleId: string; position: number; plannedDate: string; versionNo: number; kind: RecurrenceKind; context: "me" | "us";
  name: string; amount: ForecastAmountValue; certainty: OccurrenceView["certainty"]; version: VersionData; ruleState: RecurrenceState;
  total: number | null; goalId: string | null;
};

export function targetOf(o: OccurrenceView, data: Pick<DetailData, "rule" | "versions">): OccurrenceTarget {
  const { rule } = data;
  const fixed = data.versions.find((v) => v.versionNo === o.versionNo)?.data;
  const version: VersionData = fixed ?? { name: rule.name, categoryId: rule.categoryId, payerId: rule.payerId, splitMode: rule.splitMode,
    splitPercents: rule.splitPercents, parts: rule.parts, fundingMode: rule.fundingMode };
  return {
    ruleId: o.ruleId, position: o.position, plannedDate: o.plannedDate, versionNo: o.versionNo, kind: rule.kind, context: rule.context,
    name: version.name || rule.name, amount: o.amount, certainty: o.certainty, version, ruleState: rule.state, total: o.total, goalId: rule.goalId,
  };
}

/**
 * El toque único (FR-012, FR-021; ADR-016 §7.2): solo con importe fijo y, en ingresos, con certeza fija. Lo demás va por borrador.
 * El servidor lo vuelve a comprobar (y además exige que no haya sugerencias compatibles).
 */
export const oneTapAllowed = (t: Pick<OccurrenceTarget, "kind" | "amount" | "certainty">) =>
  t.amount.kind === "fixed" && (t.kind !== "income" || t.certainty === "fixed");

/**
 * Por qué no se puede deshacer una omisión (FR-017; ADR-016 §6.4), en el orden de la precedencia: la regla finalizada a mano o
 * archivada; la fecha fijada dentro de cualquier pausa (inicio < d y, si terminó, d < reanudación). `null`: se puede intentar, y el
 * servidor decide (skipNotReversible). 07·10c [P]: el motivo se muestra en lugar del botón.
 */
export type UnskipBlock = { kind: "archived" | "ended_manual" } | { kind: "paused"; from: string; to: string | null };
export function unskipBlock(o: Pick<OccurrenceView, "plannedDate">, data: Pick<DetailData, "rule" | "pauses">): UnskipBlock | null {
  if (data.rule.state === "archived" || data.rule.state === "ended_manual") return { kind: data.rule.state };
  const d = o.plannedDate;
  const pause = data.pauses.find((p) => p.from < d && (p.to === null || d < p.to));
  return pause ? { kind: "paused", from: pause.from, to: pause.to } : null;
}
