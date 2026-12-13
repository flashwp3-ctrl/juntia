// 011 · T011 · Adaptador de Flujo y liquidez (ADR-024 §2, §5 y §6; Plan R2 a R4). Una lectura (`cash_flow_month`, que ya
// compone en UNA sentencia las instancias de la 007, los créditos de la 009 y las cuentas de la 010, con un único hoy) y
// tres escrituras por sus envoltorios `public`. La base es la AUTORIDAD: valida y rechaza sin escribir. Aquí se valida
// antes SOLO para dar un buen mensaje, y nunca se impide recuperar un resultado idempotente (F178-02): la clave nace una
// vez por intención en la Server Action, viaja hasta la RPC y el reintento la reutiliza; si ya está completada, la acción
// no lee ni valida y deja que la RPC devuelva lo guardado (o JT008 si la carga es otra).
// Coherencia (F188-01): antes de calcular, cada instancia casa con su versión exacta (`rule_id + version_no`), cada
// vínculo meta–cuenta con su meta y su cuenta y ningún compromiso con fin es la recurrencia de un crédito. Si algo no
// casa, se relee UNA vez el mes completo y, si sigue sin casar, el error es claro (`cashFlowIncoherent`): nunca se
// sustituye una versión ni se devuelven cifras parciales.
// Transporte: importes en unidades menores como texto; aquí son `bigint`, nunca `number`. El dominio trabaja en pesos
// enteros: la conversión (÷ 100 al leer, × 100 al escribir) vive SOLO en este archivo. Ninguna respuesta lleva una cifra
// combinada (DEC-R17): este archivo no suma nada; las cifras salen del dominio, que tampoco combina.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { SplitMode } from "@/domain/allocations";
import {
  cashFlow, CoherenceError, coherenceProblems,
  type CashFlow, type CashFlowInput, type CommitmentSource, type EssentialDeclaration, type FlowAccount, type FlowAmount,
  type FlowContext, type FlowCredit, type FlowGoal, type FlowMovement, type FlowOccurrence, type FlowRuleVersion, type GoalLink,
  type Member, type OccurrenceState,
} from "@/domain/cash-flow";
import type { ShareMember } from "@/domain/credits";
import { todayInBogota } from "@/domain/transactions";
import { creditEvents, creditTerms, parseCreditsScreen, type CreditListItem, type CreditShareRecord } from "./credits";
import { DbError, type DbErrorKind } from "./errors";
import { getGoal } from "./goals";
import { netWorthScreen, parseNetWorthScreen, toDomainItem, type NetWorthListItem } from "./net-worth";
import { planningMoney } from "./planning";
import { withRetry } from "./retry";
import { requireClaims } from "./session";
import { writeStatus } from "./write-status";

export type CashFlowContext = FlowContext;
/** Lo leído de un mes, ya en pesos: la entrada del dominio, sin nada calculado. */
export type CashFlowRead = CashFlowInput;
/** El mes leído y calculado. `flow` sale del dominio: sin cifra combinada (ADR-024 §3). */
export type CashFlowOverview = Readonly<{ input: CashFlowRead; flow: CashFlow }>;

export type GoalLinkResult = Readonly<{ status: "ok" | "completed"; goalId: string; itemId: string | null; version: number }>;
export type EssentialResult = Readonly<{
  status: "ok" | "completed"; declarationId: string; context: CashFlowContext; amountMinor: bigint; declaredOn: string;
}>;

// ---------------------------------------------------------------------------------------------------------------------
// Transporte.
// ---------------------------------------------------------------------------------------------------------------------
type Json = Record<string, unknown>;
const DIGITS = /^[0-9]{1,19}$/;
function big(value: unknown): bigint {
  if (typeof value !== "string" || !DIGITS.test(value)) throw new DbError("unexpected");
  return BigInt(value);
}
const str = (value: unknown) => {
  if (typeof value !== "string") throw new DbError("unexpected");
  return value;
};
const strOrNull = (value: unknown) => (value === null || value === undefined ? null : str(value));
const int = (value: unknown) => {
  if (typeof value !== "number" || !Number.isInteger(value)) throw new DbError("unexpected");
  return value;
};
const intOrNull = (value: unknown) => (value === null || value === undefined ? null : int(value));
const arr = (value: unknown) => {
  if (!Array.isArray(value)) throw new DbError("unexpected");
  return value as Json[];
};
const ctx = (value: unknown): FlowContext => {
  if (value !== "me" && value !== "us") throw new DbError("unexpected");
  return value;
};
const person = (value: unknown) => {
  if (value !== "me" && value !== "partner") throw new DbError("unexpected");
  return value;
};

/** ÷ 100, exacto: la base solo guarda múltiplos de 100. */
function pesos(minor: bigint): bigint {
  if (minor % 100n !== 0n) throw new DbError("unexpected");
  return minor / 100n;
}
const pesosOf = (value: unknown) => pesos(big(value));
const pesosOrNull = (value: unknown) => (value === null || value === undefined ? null : pesosOf(value));
/** Pesos × 100, para escribir. */
export const toMinor = (pesosValue: bigint) => pesosValue * 100n;

const STATES: readonly OccurrenceState[] = ["forecast", "pending", "confirmed", "skipped", "cancelled", "consumed", "outside"];
const KINDS = ["expense", "income", "goal_contribution"] as const;
function kindOf(value: unknown) {
  if (!KINDS.includes(value as (typeof KINDS)[number])) throw new DbError("unexpected");
  return value as (typeof KINDS)[number];
}

function parseAmount(raw: Json): FlowAmount {
  if (raw.amount_kind === "fixed") return { kind: "fixed", amount: pesosOf(raw.amount_minor) };
  if (raw.amount_kind === "range") return { kind: "range", min: pesosOf(raw.amount_min_minor), max: pesosOf(raw.amount_max_minor) };
  if (raw.amount_kind === "unknown") return { kind: "unknown" };
  throw new DbError("unexpected");
}
function parseOccurrence(raw: Json): FlowOccurrence {
  if (!STATES.includes(raw.state as OccurrenceState)) throw new DbError("unexpected");
  const certainty = raw.certainty === null || raw.certainty === undefined ? null : str(raw.certainty);
  if (certainty !== null && !["fixed", "estimated", "conditional"].includes(certainty)) throw new DbError("unexpected");
  return {
    ruleId: str(raw.rule_id), kind: kindOf(raw.kind), context: ctx(raw.context), position: int(raw.position),
    plannedDate: str(raw.planned_date), versionNo: int(raw.version_no), state: raw.state as OccurrenceState,
    occurrenceCount: intOrNull(raw.occurrence_count), name: str(raw.name), amount: parseAmount(raw),
    certainty: certainty as FlowOccurrence["certainty"], goalId: strOrNull(raw.goal_id),
  };
}
const UNITS = ["once", "day", "week", "month", "semimonth"] as const;
function unitOf(value: unknown) {
  if (!UNITS.includes(value as (typeof UNITS)[number])) throw new DbError("unexpected");
  return value as (typeof UNITS)[number];
}
function splitModeOf(value: unknown): SplitMode | null {
  const mode = value === null || value === undefined ? null : str(value);
  if (mode !== null && !["equal", "percent", "amount"].includes(mode)) throw new DbError("unexpected");
  return mode as SplitMode | null;
}
const percentsOf = (value: unknown) => value === null || value === undefined ? null
  : Object.fromEntries(arr(value).map((p) => [person(p.person), int(p.percent)]));
const payerOf = (value: unknown) => (value === null || value === undefined ? null : person(value));
function parseVersion(raw: Json): FlowRuleVersion {
  const mode = splitModeOf(raw.split_mode);
  const percents = percentsOf(raw.split_percents);
  const parts = raw.parts === null || raw.parts === undefined ? null
    : Object.fromEntries(Object.entries(raw.parts as Json).map(([k, v]) => [person(k), pesosOf(v)]));
  return {
    ruleId: str(raw.rule_id), versionNo: int(raw.version_no), payer: payerOf(raw.payer),
    splitMode: mode, splitPercents: percents, parts, conditionText: strOrNull(raw.condition_text),
    categoryId: strOrNull(raw.category_id), unit: unitOf(raw.unit), interval: int(raw.interval),
    refDay: intOrNull(raw.ref_day), weekday: intOrNull(raw.weekday),
    semimonthDays: raw.semimonth_days === null || raw.semimonth_days === undefined ? null : (raw.semimonth_days as unknown[]).map(int),
  };
}
function parseMovement(raw: Json): FlowMovement {
  if (raw.type !== "income" && raw.type !== "expense") throw new DbError("unexpected");
  const o = raw.occurrence as Json | null | undefined;
  return {
    id: str(raw.id), type: raw.type, context: ctx(raw.context), date: str(raw.date), amount: pesosOf(raw.amount_minor),
    viewerShare: pesosOrNull(raw.viewer_share_minor),
    occurrence: o === null || o === undefined ? null
      : { ruleId: str(o.rule_id), position: int(o.position), occurrenceCount: intOrNull(o.occurrence_count) },
    description: strOrNull(raw.description), categoryId: str(raw.category_id), payer: payerOf(raw.payer),
    splitMode: splitModeOf(raw.split_mode), splitPercents: percentsOf(raw.split_percents),
  };
}
function parseGoal(raw: Json): FlowGoal {
  const status = str(raw.status);
  if (!["active", "completed", "archived"].includes(status)) throw new DbError("unexpected");
  return {
    id: str(raw.id), context: ctx(raw.context), name: str(raw.name), goalType: str(raw.goal_type), status: status as FlowGoal["status"],
    entries: arr(raw.entries).map((e) => {
      const kind = str(e.kind);
      if (!["contribution", "withdrawal", "usage", "void"].includes(kind)) throw new DbError("unexpected");
      return {
        id: str(e.id), kind: kind as FlowGoal["entries"][number]["kind"],
        memberUserId: e.member === null || e.member === undefined ? null : person(e.member),
        amount: pesosOrNull(e.amount_minor), entryDate: strOrNull(e.entry_date), voidsEntryId: strOrNull(e.voids_entry_id),
      };
    }),
  };
}
function parseEssential(raw: Json): EssentialDeclaration {
  return {
    id: str(raw.id), context: ctx(raw.context), amount: pesosOf(raw.amount_minor), declaredOn: str(raw.declared_on),
    author: person(raw.author), createdAt: str(raw.created_at),
  };
}
function parseCommitment(raw: Json): CommitmentSource {
  return {
    rule: {
      ruleId: str(raw.rule_id), name: str(raw.name), kind: kindOf(raw.kind), context: ctx(raw.context),
      unit: unitOf(raw.unit), endDate: strOrNull(raw.end_date), occurrenceCount: intOrNull(raw.occurrence_count),
    },
    occurrences: arr(raw.occurrences).map(parseOccurrence),
  };
}

function shareMembers(shares: readonly CreditShareRecord[]): ShareMember[] {
  // La persona («me» o «partner») es el identificador del reparto; el orden de ingreso, el desempate (ADR-002).
  return shares.map((s, i) => ({ userId: s.person, joinOrder: s.joinOrder ?? 1000 + i, percent: s.percent }));
}
function toFlowCredit(credit: CreditListItem, context: FlowContext): FlowCredit {
  const events = creditEvents(credit.events);
  return {
    id: credit.id, context, name: credit.name, status: credit.status, terms: creditTerms(credit),
    events: events.map((e, i) => ({ ...e, author: credit.events[i]!.author })),
    recurringRuleId: credit.recurringRuleId, shares: credit.shares === null ? null : shareMembers(credit.shares),
  };
}
function toFlowAccount(item: NetWorthListItem, context: FlowContext): FlowAccount {
  const domain = toDomainItem(item);
  return {
    id: item.id, context, name: item.name, itemType: item.itemType, availability: item.availability, maturityDate: item.maturityDate,
    status: item.status, shares: domain.shares,
    // El autor de cada foto (11·2b) viene de net_worth_screen; el dominio de la 010 no lo lleva.
    snapshots: domain.snapshots.map((s) => ({ ...s, author: item.snapshots.find((r) => r.id === s.id)!.author })),
  };
}

/** El objeto de `cash_flow_month`, ya en pesos. La persona que lee es «me»; la otra, «partner». */
export function parseCashFlowMonth(raw: Json): CashFlowRead {
  const context = ctx(raw.context);
  const credits = parseCreditsScreen(raw.credits as Json);
  const worth = parseNetWorthScreen(raw.net_worth as Json);
  return {
    context, month: str(raw.month), today: str(raw.today), viewer: "me",
    members: arr(raw.members).map((m): Member => ({ userId: person(m.person), joinOrder: int(m.join_order) })),
    movements: arr(raw.movements).map(parseMovement),
    occurrences: arr(raw.occurrences).map(parseOccurrence),
    versions: arr(raw.versions).map(parseVersion),
    credits: [
      ...credits.credits.map((x) => toFlowCredit(x, context)),
      ...(credits.sharedCredits ?? []).map((x) => toFlowCredit(x, "us")),
    ],
    goals: arr(raw.goals).map(parseGoal),
    accounts: [
      ...worth.items.filter((x) => x.itemClass === "account").map((x) => toFlowAccount(x, context)),
      ...(worth.sharedItems ?? []).filter((x) => x.itemClass === "account").map((x) => toFlowAccount(x, "us")),
    ],
    links: arr(raw.links).map((l): GoalLink => ({ goalId: str(l.goal_id), itemId: strOrNull(l.item_id), version: int(l.version) })),
    essential: arr(raw.essential).map(parseEssential),
    commitments: arr(raw.commitments).map(parseCommitment),
  };
}

async function rpc(c: SupabaseClient, name: string, args: Record<string, unknown>): Promise<Json> {
  await requireClaims(c);
  return planningMoney(await withRetry<Json>(() => c.rpc(name, args)));
}

// ---------------------------------------------------------------------------------------------------------------------
// Lectura.
// ---------------------------------------------------------------------------------------------------------------------
const MONTH_RE = /^[0-9]{4}-(?:0[1-9]|1[0-2])$/;

/** La lectura de un mes ('YYYY-MM'), sin calcular. La base rechaza un mes fuera del horizonte (JT904 month). */
export async function cashFlowRead(c: SupabaseClient, i: { context: CashFlowContext; month: string }): Promise<CashFlowRead> {
  if (!MONTH_RE.test(i.month)) throw new DbError("cashFlowInvalid");
  return parseCashFlowMonth(await rpc(c, "cash_flow_month", { p_context: i.context, p_month: `${i.month}-01` }));
}

/**
 * F188-01 · lo que debe casar antes de calcular, además de lo que comprueba el dominio (versiones exactas, vínculo con
 * su meta): la cuenta de cada vínculo está entre las cuentas leídas y ningún compromiso con fin es la recurrencia de un
 * crédito (R4: esos van por su tabla). Vacío si todo casa.
 */
export function readProblems(input: CashFlowRead): string[] {
  const problems = coherenceProblems(input);
  const accounts = new Set(input.accounts.map((a) => a.id));
  for (const l of input.links) if (l.itemId !== null && !accounts.has(l.itemId)) problems.push(`account ${l.goalId}`);
  const creditRules = new Set(input.credits.map((x) => x.recurringRuleId).filter((x): x is string => x !== null));
  for (const s of input.commitments) if (creditRules.has(s.rule.ruleId)) problems.push(`commitment ${s.rule.ruleId}`);
  return [...new Set(problems)].sort();
}

/**
 * El mes leído y calculado (FR-010 a FR-064). Si algo no casa, relee una vez; si sigue sin casar, `cashFlowIncoherent`
 * sin cifras. El dominio vuelve a comprobar las versiones y falla con CoherenceError antes de calcular nada.
 */
export async function cashFlowOverview(c: SupabaseClient, i: { context: CashFlowContext; month: string }): Promise<CashFlowOverview> {
  let input = await cashFlowRead(c, i);
  if (readProblems(input).length > 0) {
    input = await cashFlowRead(c, i);
    if (readProblems(input).length > 0) throw new DbError("cashFlowIncoherent");
  }
  try {
    return { input, flow: cashFlow(input) };
  } catch (error) {
    // TS-B1: ni un CoherenceError ni un RangeError del dominio (motores de reparto, créditos, patrimonio) salen crudos.
    if (error instanceof CoherenceError || error instanceof RangeError) throw new DbError("cashFlowIncoherent");
    throw error;
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// Escrituras.
// ---------------------------------------------------------------------------------------------------------------------
/** El tope del gasto esencial (data-model), en minor. */
export const ESSENTIAL_MAX_MINOR = 99_999_999_900n;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * El recorrido de una escritura (F178-02; como guardedWrite de credits.ts y net-worth.ts): 1. la clave, sin validar; 2. si
 * no está, `prepare` lee lo mínimo y valida; ante un rechazo, la clave otra vez; 3. la RPC, que es la autoridad.
 * Si `prepare` falla por algo que no es una validación (la lectura previa no pudo hacerse: sin pareja, sesión, red),
 * decide la RPC con su propio error (TS-M2 del #191: declarar en Nosotros sin pareja da coupleNotActive, no
 * cashFlowInvalid). Los conflictos de versión que `prepare` lanza sí salen, después de mirar la clave.
 */
const PREPARE_CONFLICTS: readonly DbErrorKind[] = ["cashFlowLinkConflict", "cashFlowEssentialConflict"];
async function guardedWrite<T>(c: SupabaseClient, action: string, idempotencyKey: string, prepare: () => Promise<DbErrorKind | null>,
  send: () => Promise<Json>, parse: (raw: Json, completed: boolean) => T): Promise<T> {
  if ((await writeStatus(c, action, idempotencyKey)).state === "completed") return parse(await send(), true);
  let rejection: DbErrorKind | null;
  try {
    rejection = await prepare();
  } catch (error) {
    if (!(error instanceof DbError) || !PREPARE_CONFLICTS.includes(error.kind)) return parse(await send(), false);
    // Lo que la acción leyó (la versión del vínculo, la declaración vigente) puede ser el propio envío duplicado que
    // terminó entre medio. La clave, otra vez, antes de dar el error.
    if ((await writeStatus(c, action, idempotencyKey)).state === "completed") return parse(await send(), true);
    throw error;
  }
  if (rejection !== null) {
    if ((await writeStatus(c, action, idempotencyKey)).state === "completed") return parse(await send(), true);
    throw new DbError(rejection);
  }
  return parse(await send(), false);
}

function parseLink(raw: Json, completed: boolean): GoalLinkResult {
  return { status: completed || raw.status === "completed" ? "completed" : "ok", goalId: str(raw.goal_id), itemId: strOrNull(raw.item_id), version: int(raw.version) };
}
function parseDeclaration(raw: Json, completed: boolean): EssentialResult {
  return {
    status: completed || raw.status === "completed" ? "completed" : "ok", declarationId: str(raw.declaration_id), context: ctx(raw.context),
    amountMinor: big(raw.amount_minor), declaredOn: str(raw.declared_on),
  };
}

/**
 * Lo mínimo que la acción necesita para validar un vínculo (TS-M2 del #191), sin la lectura completa del mes: la meta
 * (goals_overview, con la RLS de quien escribe), su vínculo (cash_flow_export) y, si hace falta, los elementos que quien
 * escribe ve (net_worth_screen en me: los propios y los de Nosotros, también los archivados).
 */
async function linkState(c: SupabaseClient, goalId: string, withItems: boolean) {
  const [goal, exported, worth] = await Promise.all([
    UUID_RE.test(goalId) ? getGoal(c, goalId) : Promise.resolve(null), cashFlowExport(c),
    withItems ? netWorthScreen(c, { context: "me" }) : Promise.resolve(null),
  ]);
  const link = exported.links.find((l) => l.goalId === goalId) ?? null;
  const items = worth === null ? [] : [
    ...worth.items.map((x) => ({ id: x.id, itemClass: x.itemClass, status: x.status, context: "me" as CashFlowContext })),
    ...(worth.sharedItems ?? []).map((x) => ({ id: x.id, itemClass: x.itemClass, status: x.status, context: "us" as CashFlowContext })),
  ];
  return { goal: goal === null ? null : { context: (goal.goal_scope === "shared" ? "us" : "me") as CashFlowContext }, link, items };
}

/**
 * Vincular una meta con una cuenta (C-9; FR-050), o cambiar la cuenta. `expectedVersion` es la versión del vínculo que vio
 * quien escribe: `null` si la meta no tenía fila. Si cambió, el conflicto con la versión vigente, sin llamar a la RPC.
 * Un elemento visible que no es una cuenta activa del mismo contexto (un inmueble, una archivada) da cashFlowLinkNotAllowed,
 * como la base (TS-B2); solo uno que no se ve da cashFlowAccountNotFound.
 */
export async function linkGoalToAccount(c: SupabaseClient, i: { idempotencyKey: string; goalId: string; itemId: string; expectedVersion: number | null }) {
  const args = { p_idempotency_key: i.idempotencyKey, p_goal_id: i.goalId, p_item_id: i.itemId, p_expected_version: i.expectedVersion };
  return guardedWrite(c, "link_goal_to_account", i.idempotencyKey, async () => {
    if (!UUID_RE.test(i.itemId)) return "cashFlowInvalid";
    const { goal, link, items } = await linkState(c, i.goalId, true);
    if (goal === null) return "cashFlowGoalNotFound";
    if ((link?.version ?? null) !== i.expectedVersion) throw new DbError("cashFlowLinkConflict", { currentVersion: link?.version ?? 0 });
    const item = items.find((x) => x.id === i.itemId);
    if (item === undefined) return "cashFlowAccountNotFound";
    return item.itemClass !== "account" || item.status !== "active" || item.context !== goal.context ? "cashFlowLinkNotAllowed" : null;
  }, () => rpc(c, "link_goal_to_account", args), parseLink);
}

/** Quitar el vínculo (la fila se conserva con la cuenta vacía y la versión siguiente). */
export async function unlinkGoalFromAccount(c: SupabaseClient, i: { idempotencyKey: string; goalId: string; expectedVersion: number }) {
  const args = { p_idempotency_key: i.idempotencyKey, p_goal_id: i.goalId, p_expected_version: i.expectedVersion };
  return guardedWrite(c, "unlink_goal_from_account", i.idempotencyKey, async () => {
    const { goal, link } = await linkState(c, i.goalId, false);
    if (goal === null) return "cashFlowGoalNotFound";
    if (link === null || link.itemId === null || link.version !== i.expectedVersion) {
      throw new DbError("cashFlowLinkConflict", { currentVersion: link?.version ?? 0 });
    }
    return null;
  }, () => rpc(c, "unlink_goal_from_account", args), parseLink);
}

/**
 * Declarar el gasto esencial mensual de un contexto (C-12; FR-060 a FR-064), o confirmarlo sin cambio con el mismo importe.
 * `expectedCurrentId` es la declaración vigente que vio quien escribe (`null` si no había). Si otra la reemplazó, el
 * conflicto con la vigente nueva (FR-074), sin llamar a la RPC. `declaredOn` es opcional: la base usa hoy en Bogotá; ni
 * futura ni anterior a la vigente (DB-B3). La vigente sale de una lectura mínima (cash_flow_export), no del mes completo.
 */
export async function declareEssentialExpense(c: SupabaseClient, i: {
  idempotencyKey: string; context: CashFlowContext; amountMinor: bigint; expectedCurrentId: string | null; declaredOn?: string | null;
}) {
  const args = {
    p_idempotency_key: i.idempotencyKey, p_context: i.context, p_amount_minor: i.amountMinor.toString(),
    p_expected_current_id: i.expectedCurrentId, p_declared_on: i.declaredOn ?? null,
  };
  return guardedWrite(c, "declare_essential_expense", i.idempotencyKey, async () => {
    if (i.amountMinor < 100n || i.amountMinor % 100n !== 0n || i.amountMinor > ESSENTIAL_MAX_MINOR) return "cashFlowInvalid";
    const today = todayInBogota();
    if (i.declaredOn != null && i.declaredOn > today) return "cashFlowInvalid";
    // La vigente del contexto: la última por fecha, registro e id (cash_flow_export las ordena así, de menor a mayor).
    const current = (await cashFlowExport(c)).essential.filter((d) => d.context === i.context).at(-1) ?? null;
    if ((current?.id ?? null) !== i.expectedCurrentId) throw new DbError("cashFlowEssentialConflict", { currentDeclarationId: current?.id ?? null });
    if (current !== null && (i.declaredOn ?? today) < current.declaredOn) return "cashFlowInvalid";
    return null;
  }, () => rpc(c, "declare_essential_expense", args), parseDeclaration);
}

// ---------------------------------------------------------------------------------------------------------------------
// Exportación (FR-096; T014).
// ---------------------------------------------------------------------------------------------------------------------
export type CashFlowExportLink = Readonly<{ goalId: string; itemId: string | null; version: number; createdAt: string; updatedAt: string }>;
export type CashFlowExportDeclaration = Readonly<{
  id: string; context: CashFlowContext; amountMinor: bigint; declaredOn: string; author: "me" | "partner"; createdAt: string;
}>;
export type CashFlowExport = Readonly<{ links: readonly CashFlowExportLink[]; essential: readonly CashFlowExportDeclaration[] }>;

/** Lo que la RLS deja exportar: lo propio y lo de Nosotros, nunca lo privado del otro. */
export async function cashFlowExport(c: SupabaseClient): Promise<CashFlowExport> {
  const raw = await rpc(c, "cash_flow_export", {});
  return {
    links: arr(raw.links).map((l) => ({ goalId: str(l.goal_id), itemId: strOrNull(l.item_id), version: int(l.version), createdAt: str(l.created_at), updatedAt: str(l.updated_at) })),
    essential: arr(raw.essential).map((d) => ({
      id: str(d.id), context: ctx(d.context), amountMinor: big(d.amount_minor), declaredOn: str(d.declared_on), author: person(d.author), createdAt: str(d.created_at),
    })),
  };
}
