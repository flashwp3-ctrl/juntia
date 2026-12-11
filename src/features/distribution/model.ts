// 008 PR B (T046–T062; contracts/ui.md; comps 08·1–08·12). Lo que la pantalla de la Distribución mensual decide sin React:
// el mes de la ruta, la insignia de cada mes (D-11), el borrador de la edición y su carga (ADR-021 §6.1: la distribución
// completa del alcance), la diferencia campo por campo para el conflicto (D-16) y las frases del historial y de la entrada
// de Plan (D-2). Sin cálculos financieros (F173-6): lo ejecutado y «Pagado con meta» llegan de `destinations` y aquí solo
// se pasan de unidades menores a pesos para los campos. «Sin asignar» y la desactualización son del dominio (ADR-021 §4.7).
import { addMonths, isBaseStale, monthIndex, unassignedMe, unassignedUs, type UsUnassigned } from "@/domain/distribution";
import { formatMoney } from "@/domain/money";
import { copy } from "@/lib/copy/es";
import { monthName, shortDate } from "@/lib/format";
import type { DistributionAllocation, DistributionChoice, DistributionHistoryEntry, DistributionPayload, DistributionScreen } from "@/lib/db/distribution";

export type DistributionContext = "me" | "us";
export type GoalStatus = "active" | "completed" | "archived";
/** Una meta del contexto para la edición (D-8, D-20): las inactivas se ven, pero no se ofrecen para asignaciones nuevas. */
export type GoalOption = { id: string; name: string; status: GoalStatus; targetMonth: string | null };
/** Lo que el servidor arma para la pantalla: la lectura única, las metas del contexto y si hay pareja activa (34.19). */
export type DistributionData = { screen: DistributionScreen; goals: GoalOption[]; coupleActive: boolean };

const c = copy.distribution;
const MONTH_PARAM = /^([0-9]{4})-(0[1-9]|1[0-2])$/;

/** `?mes=AAAA-MM` → 'AAAA-MM-01'; cualquier otra cosa, null (el mes en curso, que decide el servidor). */
export function monthFromParam(raw: string | null | undefined): string | null {
  const match = typeof raw === "string" ? MONTH_PARAM.exec(raw) : null;
  return match ? `${match[1]}-${match[2]}-01` : null;
}
export const monthParam = (month: string) => month.slice(0, 7);
export const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
/** «enero». */
export const lowerMonth = (month: string) => monthName(month);
/** «Enero». */
export const upperMonth = (month: string) => capitalize(monthName(month));
/** «Enero 2027». */
export const monthYear = (month: string) => `${upperMonth(month)} ${month.slice(0, 4)}`;

export type MonthKind = "past" | "current" | "future";
export function monthKind(screen: Pick<DistributionScreen, "month" | "current_month">): MonthKind {
  return screen.month < screen.current_month ? "past" : screen.month === screen.current_month ? "current" : "future";
}

// --- Insignia del mes (D-11) ---------------------------------------------------------------------------------------------
export type MonthBadge = { kind: "current" | "standing" | "adjustment" | "past" | "none" | "last"; text: string };
export function monthBadge(screen: DistributionScreen): MonthBadge {
  const kind = monthKind(screen);
  if (!screen.rule) return { kind: "none", text: c.badge.none };
  if (kind === "past") return { kind: "past", text: c.badge.past };
  if (screen.rule.kind === "adjustment") return { kind: "adjustment", text: c.badge.adjustment(lowerMonth(screen.month)) };
  if (kind === "current") return { kind: "current", text: c.badge.current };
  if (screen.month === screen.horizon_last_month) return { kind: "last", text: c.badge.last };
  return { kind: "standing", text: c.badge.standing };
}

/** Flechas (US6.5): no hay anterior antes del mes en curso si ese mes no tiene distribución; no hay siguiente tras el horizonte. */
export function monthNavigation(screen: DistributionScreen) {
  const previous = addMonths(screen.month, -1);
  const next = addMonths(screen.month, 1);
  return {
    previous: !screen.rule && screen.month <= screen.current_month ? null : previous,
    next: screen.month >= screen.horizon_last_month ? null : next,
  };
}
/** A 1440: los meses del horizonte para la lista lateral (D-11), del mes en curso al último. */
export function horizonMonths(screen: DistributionScreen): string[] {
  const count = monthIndex(screen.horizon_last_month) - monthIndex(screen.current_month) + 1;
  const months: string[] = [];
  for (let i = 0; i < count; i++) months.push(addMonths(screen.current_month, i));
  return months;
}

// --- Base, «Sin asignar» y desactualización -------------------------------------------------------------------------------
export const toBig = (minor: string | null) => (minor === null ? null : BigInt(minor));
export const money = (minor: bigint | string) => formatMoney({ amountMinor: typeof minor === "string" ? BigInt(minor) : minor, currency: "COP" });
/** Pesos enteros del campo (AmountInput) ↔ unidades menores del transporte. Los importes son múltiplos de 100 (N-4). */
export const pesosFromMinor = (minor: string | null) => (minor === null ? null : Number(BigInt(minor) / 100n));
export const minorFromPesos = (pesos: number) => (BigInt(pesos) * 100n).toString();

/** La base desactualizada (FR-013; 34.22): solo en Yo, con `today` de la pantalla, nunca el reloj del navegador; no en un mes pasado. */
export function isStale(screen: DistributionScreen): boolean {
  if (screen.context !== "me" || !screen.rule || monthKind(screen) === "past") return false;
  const { state, written_on } = screen.rule.base;
  return state !== "none" && written_on !== null && isBaseStale(written_on, screen.today);
}

const allocationsOf = (allocations: readonly DistributionAllocation[]) => allocations.map((a) => ({ amountMinor: BigInt(a.amount_minor) }));

/** Yo: nulo sin base (FR-012); si no, base − asignaciones − la cifra de lo común (negativo = asignado de más, D-10). */
export function unassignedOfScreen(screen: DistributionScreen): bigint | null {
  const base = screen.rule?.base;
  if (!base || base.state === "none" || base.amount_minor === null) return null;
  return unassignedMe({ state: base.state, amountMinor: BigInt(base.amount_minor), writtenOn: base.written_on ?? "" }, allocationsOf(screen.allocations), toBig(screen.shared_figure_minor));
}
/** Nosotros (FR-025; C-3): con las cifras declaradas por persona; nadie declaró → sin «Sin asignar». */
export function unassignedUsOfScreen(screen: DistributionScreen, allocations: readonly DistributionAllocation[] = screen.allocations): UsUnassigned {
  const figures = (screen.figures ?? []).map((f) => ({ personId: f.person, amountMinor: toBig(f.amount_minor) }));
  return unassignedUs(figures, allocationsOf(allocations));
}

// --- Entrada de Plan (D-2, variante a: una frase, sin cifra) ---------------------------------------------------------------
export type EntryPhrase = { title: string; detail: string | null };
export function entryPhrase(screen: DistributionScreen): EntryPhrase {
  if (!screen.rule) return { title: c.entry.none, detail: screen.context === "me" ? c.entry.noneMe : c.entry.noneUs };
  if (screen.context === "me" && isStale(screen)) return { title: c.entry.review, detail: null };
  return { title: screen.context === "me" ? c.entry.done(upperMonth(screen.month)) : c.entry.doneUs(upperMonth(screen.month)), detail: null };
}

// --- Borrador de la edición ------------------------------------------------------------------------------------------------
export type GoalLine = { goalId: string; amount: number | null; provision: boolean; /** La marca venía guardada (D-A). */ savedProvision: boolean };
export type OtherLine = { label: string; amount: number | null };
export type Draft = {
  /** Pesos; null = sin base. */
  base: number | null;
  /** La persona tocó la base (en un ajuste, sin tocarla se hereda; 34.16). */
  baseTouched: boolean;
  dayToDay: number | null;
  commitments: number | null;
  goals: GoalLine[];
  /** Solo Yo con pareja activa (34.19). */
  shared: number | null;
  others: OtherLine[];
};

export function draftFromScreen(screen: DistributionScreen): Draft {
  const byDestination = (destination: DistributionAllocation["destination"]) => screen.allocations.find((a) => a.destination === destination);
  const goalIds = [...new Set([...screen.allocations.filter((a) => a.destination === "goal").map((a) => a.goal_id!), ...screen.provision_goal_ids])];
  const base = screen.context === "me" && screen.rule && screen.rule.base.state !== "none" ? pesosFromMinor(screen.rule.base.amount_minor) : null;
  return {
    base,
    baseTouched: false,
    dayToDay: pesosFromMinor(byDestination("day_to_day")?.amount_minor ?? null),
    commitments: pesosFromMinor(byDestination("commitments")?.amount_minor ?? null),
    goals: goalIds.map((goalId) => {
      const allocation = screen.allocations.find((a) => a.destination === "goal" && a.goal_id === goalId);
      const marked = screen.provision_goal_ids.includes(goalId);
      return { goalId, amount: pesosFromMinor(allocation?.amount_minor ?? null), provision: marked, savedProvision: marked };
    }),
    shared: screen.context === "me" ? pesosFromMinor(screen.shared_figure_minor) : null,
    others: screen.allocations.filter((a) => a.destination === "other").map((a) => ({ label: a.label ?? "", amount: pesosFromMinor(a.amount_minor) })),
  };
}

export type SaveScope = "standing" | "adjustment";

/** El nombre de «Otro», de 1 a 40 caracteres (R4); vacío solo si tampoco hay importe (la línea no se guarda). */
export function otherErrors(draft: Draft): (string | null)[] {
  return draft.others.map((line) => {
    const label = line.label.trim();
    if (label === "" && line.amount === null) return null;
    return label.length < 1 || [...label].length > 40 ? c.editor.otherNameError : null;
  });
}
export const isDraftValid = (draft: Draft) => otherErrors(draft).every((error) => error === null);

/**
 * La carga completa del alcance (contracts/db-api.md, «La carga»). En Nosotros, sin base. En Yo, la vigente lleva `none` u
 * `own`; un ajuste, `own` o `inherit`, nunca `none` (34.16): sin tocar la base, si la que regía era la de la vigente, hereda.
 * Las marcas van aparte de las asignaciones (F173-6): una provisión sin importe sigue marcada.
 */
export function payloadFromDraft(draft: Draft, screen: DistributionScreen, scope: SaveScope, coupleActive: boolean): DistributionPayload {
  const allocations: DistributionAllocation[] = [];
  if (draft.dayToDay !== null) allocations.push({ destination: "day_to_day", amount_minor: minorFromPesos(draft.dayToDay) });
  if (draft.commitments !== null) allocations.push({ destination: "commitments", amount_minor: minorFromPesos(draft.commitments) });
  for (const line of draft.goals) if (line.amount !== null) allocations.push({ destination: "goal", goal_id: line.goalId, amount_minor: minorFromPesos(line.amount) });
  for (const line of draft.others) {
    if (line.amount !== null && line.label.trim() !== "") allocations.push({ destination: "other", label: line.label.trim(), amount_minor: minorFromPesos(line.amount) });
  }
  const provision_goal_ids = draft.goals.filter((line) => line.provision).map((line) => line.goalId);
  if (screen.context === "us") return { base: { mode: "none" }, allocations, provision_goal_ids };
  const shared_figure_minor = coupleActive && draft.shared !== null ? minorFromPesos(draft.shared) : null;
  let base: DistributionPayload["base"];
  if (scope === "standing") base = draft.base === null ? { mode: "none" } : { mode: "own", amount_minor: minorFromPesos(draft.base) };
  else {
    const rule = screen.rule;
    const inheritedUntouched = !draft.baseTouched && (!rule || rule.kind === "standing" || rule.base.state === "inherited");
    base = draft.base === null || inheritedUntouched ? { mode: "inherit" } : { mode: "own", amount_minor: minorFromPesos(draft.base) };
  }
  return { base, allocations, provision_goal_ids, shared_figure_minor };
}

/** «Sin asignar» mientras se escribe (D-9): con la base del borrador; en Nosotros, con las cifras de la pantalla. */
export function liveUnassigned(draft: Draft, screen: DistributionScreen, coupleActive: boolean): { me: bigint | null } | { us: UsUnassigned } {
  const payload = payloadFromDraft(draft, screen, "standing", coupleActive);
  if (screen.context === "us") return { us: unassignedUsOfScreen(screen, payload.allocations) };
  if (draft.base === null) return { me: null };
  return { me: unassignedMe({ state: "own", amountMinor: BigInt(minorFromPesos(draft.base)), writtenOn: "" }, allocationsOf(payload.allocations), coupleActive ? toBig(payload.shared_figure_minor ?? null) : null) };
}

// --- Conflicto (D-16): campos, diferencia y «Aplicar lo mío» -----------------------------------------------------------
type FieldValue = string;
/** El borrador como campos independientes, para comparar sin fusionar en el servidor (ADR-021 §6.1). */
export function draftFields(draft: Draft, context: DistributionContext): Map<string, FieldValue> {
  const fields = new Map<string, FieldValue>();
  const put = (key: string, value: number | null) => { if (value !== null) fields.set(key, String(value)); };
  if (context === "me") put("base", draft.base);
  put("day_to_day", draft.dayToDay);
  put("commitments", draft.commitments);
  if (context === "me") put("shared", draft.shared);
  for (const line of draft.goals) fields.set(`goal:${line.goalId}`, JSON.stringify({ amount: line.amount, provision: line.provision }));
  draft.others.forEach((line, i) => { if (line.label.trim() !== "" || line.amount !== null) fields.set(`other:${i}`, JSON.stringify({ label: line.label.trim(), amount: line.amount })); });
  return fields;
}

function draftFromFields(fields: Map<string, FieldValue>, fresh: Draft, context: DistributionContext, baseTouched: boolean): Draft {
  const num = (key: string) => (fields.has(key) ? Number(fields.get(key)) : null);
  const goalKeys = [...fields.keys()].filter((key) => key.startsWith("goal:"));
  const order = [...fresh.goals.map((g) => `goal:${g.goalId}`).filter((k) => fields.has(k)), ...goalKeys.filter((k) => !fresh.goals.some((g) => `goal:${g.goalId}` === k))];
  const otherKeys = [...fields.keys()].filter((key) => key.startsWith("other:")).sort();
  return {
    base: context === "me" ? num("base") : null,
    baseTouched,
    dayToDay: num("day_to_day"),
    commitments: num("commitments"),
    shared: context === "me" ? num("shared") : null,
    goals: order.map((key) => {
      const value = JSON.parse(fields.get(key)!) as { amount: number | null; provision: boolean };
      const goalId = key.slice(5);
      const saved = fresh.goals.find((g) => g.goalId === goalId)?.savedProvision ?? false;
      return { goalId, amount: value.amount, provision: value.provision, savedProvision: saved };
    }),
    others: otherKeys.map((key) => JSON.parse(fields.get(key)!) as OtherLine),
  };
}

/**
 * «Aplicar lo mío sobre la versión N» (D-16; contracts/ui.md, «Edición»): toma la versión nueva y le aplica solo los campos
 * que la persona cambió respecto de la versión que vio. La carga se envía completa, con la versión nueva y una clave nueva.
 */
export function applyMine(seen: Draft, mine: Draft, fresh: Draft, context: DistributionContext): Draft {
  const before = draftFields(seen, context);
  const after = draftFields(mine, context);
  const result = draftFields(fresh, context);
  for (const key of new Set([...before.keys(), ...after.keys()])) {
    if (before.get(key) === after.get(key)) continue;
    if (after.has(key)) result.set(key, after.get(key)!);
    else result.delete(key);
  }
  const baseChanged = before.get("base") !== after.get("base");
  return draftFromFields(result, fresh, context, baseChanged || fresh.baseTouched);
}

export type FieldChange = { key: string; label: string; before: string | null; after: string | null };
/** Qué cambió entre dos borradores, con nombre legible (D-16: «Lo que cambió …» y «Lo que escribiste»). */
export function diffDrafts(a: Draft, b: Draft, context: DistributionContext, goalName: (id: string) => string): FieldChange[] {
  const before = draftFields(a, context);
  const after = draftFields(b, context);
  const changes: FieldChange[] = [];
  const amount = (value: number | null) => (value === null ? c.destinations.noAllocation : money(minorFromPesos(value)));
  const names: Record<string, string> = { base: c.base.current, day_to_day: c.destinations.names.day_to_day, commitments: c.destinations.names.commitments, shared: c.destinations.names.shared };
  for (const key of new Set([...before.keys(), ...after.keys()])) {
    const x = before.get(key);
    const y = after.get(key);
    if (x === y) continue;
    if (key.startsWith("goal:")) {
      const gx = x ? (JSON.parse(x) as { amount: number | null; provision: boolean }) : null;
      const gy = y ? (JSON.parse(y) as { amount: number | null; provision: boolean }) : null;
      const kind = (g: { provision: boolean }) => (g.provision ? c.conflict.asProvision : c.conflict.asGoal);
      changes.push({ key, label: goalName(key.slice(5)), before: gx ? `${amount(gx.amount)} · ${kind(gx)}` : null, after: gy ? `${amount(gy.amount)} · ${kind(gy)}` : null });
    } else if (key.startsWith("other:")) {
      const ox = x ? (JSON.parse(x) as OtherLine) : null;
      const oy = y ? (JSON.parse(y) as OtherLine) : null;
      changes.push({ key, label: oy?.label || ox?.label || c.destinations.names.other, before: ox ? amount(ox.amount) : null, after: oy ? amount(oy.amount) : null });
    } else {
      changes.push({ key, label: names[key], before: x === undefined ? null : amount(Number(x)), after: y === undefined ? null : amount(Number(y)) });
    }
  }
  return changes;
}

// --- Historial (D-17; 34.20) -----------------------------------------------------------------------------------------------
const BOGOTA_OFFSET_MS = 5 * 60 * 60 * 1000;
/** «14 ene, 9:12» en la hora de Bogotá (sin horario de verano), sin depender de la zona del dispositivo. */
export function historyStamp(recordedAt: string): string {
  const local = new Date(new Date(recordedAt).getTime() - BOGOTA_OFFSET_MS);
  const iso = local.toISOString();
  const time = `${local.getUTCHours()}:${String(local.getUTCMinutes()).padStart(2, "0")}`;
  return c.history.at(shortDate(iso.slice(0, 10)), time);
}

export type HistoryLine = { key: string; stamp: string; author: string; version: number | null; text: string; figure: boolean };
/** Una línea por operación y una por tramo de cambio de cifra (sin versión, 34.20). */
export function historyLines(entries: readonly DistributionHistoryEntry[], partnerName: string | null): HistoryLine[] {
  return entries.flatMap<HistoryLine>((entry, index) => {
    const mine = entry.author === "me";
    const phrases = mine ? c.history.me : c.history.partner;
    const author = mine ? c.history.you : (partnerName ?? "");
    const stamp = historyStamp(entry.recorded_at);
    if (entry.kind === "operation" && entry.operation) {
      const choice: DistributionChoice = entry.operation.choice;
      return [{ key: `${entry.recorded_at}-${index}`, stamp, author, version: entry.operation.version_after, text: phrases[choice](lowerMonth(entry.operation.month)), figure: false }];
    }
    const figure = (minor: string | null) => (minor === null ? c.history.noFigure : money(minor));
    return (entry.segments ?? []).map((segment, i) => ({
      key: `${entry.recorded_at}-${index}-${i}`, stamp, author, version: null, text: phrases.figure(figure(segment.before_minor), figure(segment.after_minor)), figure: true,
    }));
  });
}

/** El nombre de la pareja en Nosotros, de `figures` (la lectura única); en Yo, ninguno. */
export const partnerOf = (screen: DistributionScreen) => screen.figures?.find((f) => f.person === "partner")?.name ?? null;
