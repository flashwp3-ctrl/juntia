// 012 · T011 · Adaptador de Proyecciones y escenarios (ADR-025; Plan R1, R3 y R4). Una lectura (`projection_inputs`, que
// compone en UNA sentencia las instancias de la 007, los créditos de la 009, el patrimonio de la 010, las metas, los
// supuestos, las marcas y los escenarios, con un único hoy) y cuatro escrituras por sus envoltorios `public`. La base NO
// calcula cifras proyectadas: las calcula el dominio (src/domain/projections/) al leer, y nada de ellas se guarda.
// Coherencia (F188-01): antes de calcular, cada instancia (también las de lo que queda de cada regla con fin) casa con su
// versión exacta, cada vínculo crédito–recurrencia es el mismo en `credit_links` y en `credits_screen`, y ningún compromiso
// con fin es la recurrencia de un crédito. Si algo no casa, se relee UNA vez y, si sigue sin casar, el error es claro
// (`projectionIncoherent`): nunca se mezclan versiones ni se devuelven cifras parciales. Un ajuste cuyo elemento ya no está
// en las entradas NO es un error de coherencia: queda «sin efecto» en el dominio (FR-066).
// Escrituras (F178-02): la clave de idempotencia nace una vez por intención en la Server Action, viaja hasta la RPC y el
// reintento la reutiliza. La base es la AUTORIDAD y mira la clave ANTES de validar o comparar versiones, así que aquí no se
// lee nada antes de escribir: un reintento devuelve el resultado original. Ante un conflicto (`projectionVersionConflict`,
// `projectionAssumptionsConflict`), quien llama vuelve a leer.
// Transporte: importes en unidades menores como texto; aquí son `bigint`, nunca `number`. El dominio trabaja en pesos
// enteros: la conversión (÷ 100 al leer, × 100 al escribir) de lo propio de Proyecciones vive SOLO en este archivo; lo de
// la 007 a la 010 se lee con los mismos analizadores que ellas usan.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CommitmentSource } from "@/domain/cash-flow";
import { CoherenceError } from "@/domain/cash-flow/coherence";
import {
  compare, MAX_HORIZON_MONTHS,
  type Adjustment, type Amount, type AssetPaymentMark, type BaseAssumptions, type Comparison, type OtherExpenses,
  type ProjectionInput, type ProjectionItem, type Scenario,
} from "@/domain/projections";
import { parseCashFlowMonth } from "./cash-flow";
import { DbError } from "./errors";
import { parseNetWorthScreen, toDomainItem, type NetWorthListItem } from "./net-worth";
import { planningMoney } from "./planning";
import { withRetry } from "./retry";
import { requireClaims } from "./session";

export type ProjectionContext = "me" | "us";
export type ProjectionAssumptionsRecord = BaseAssumptions & Readonly<{ id: string; declaredOn: string; author: "me" | "partner" }>;
export type ProjectionMarkRecord = AssetPaymentMark & Readonly<{ version: number; context: ProjectionContext }>;
export type ScenarioSummary = Readonly<{ id: string; name: string; horizonMonths: number; version: number }>;
export type ScenarioRecord = Scenario & Readonly<{ version: number }>;
export type CreditLink = Readonly<{ creditId: string; ruleId: string }>;
/** Lo leído, ya en pesos: la entrada del dominio y lo que la pantalla necesita para escribir (ids y versiones). */
export type ProjectionRead = Readonly<{
  context: ProjectionContext;
  /** El horizonte efectivo que resolvió la base: hasta ahí llegan las instancias leídas (R4). */
  horizonMonths: number;
  input: ProjectionInput;
  assumptions: ProjectionAssumptionsRecord | null;
  marks: readonly ProjectionMarkRecord[];
  scenarios: readonly ScenarioSummary[];
  selected: readonly ScenarioRecord[];
  creditLinks: readonly CreditLink[];
}>;
/** La lectura y lo calculado: la base y, con escenarios elegidos, cada uno comparado con ella (C-14). */
export type ProjectionOverview = Readonly<{ read: ProjectionRead; comparison: Comparison }>;

// ---------------------------------------------------------------------------------------------------------------------
// Transporte.
// ---------------------------------------------------------------------------------------------------------------------
type Json = Record<string, unknown>;
const DIGITS = /^[0-9]{1,19}$/;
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
const ctx = (value: unknown): ProjectionContext => {
  if (value !== "me" && value !== "us") throw new DbError("unexpected");
  return value;
};
const person = (value: unknown) => {
  if (value !== "me" && value !== "partner") throw new DbError("unexpected");
  return value;
};
const oneOf = <T extends string>(value: unknown, options: readonly T[]): T => {
  if (!options.includes(value as T)) throw new DbError("unexpected");
  return value as T;
};
/** ÷ 100, exacto: la base solo guarda múltiplos de 100. */
function pesos(value: unknown): bigint {
  if (typeof value !== "string" || !DIGITS.test(value)) throw new DbError("unexpected");
  const minor = BigInt(value);
  if (minor % 100n !== 0n) throw new DbError("unexpected");
  return minor / 100n;
}
const pesosOrNull = (value: unknown) => (value === null || value === undefined ? null : pesos(value));
/** Pesos × 100, como texto, para escribir. */
const minor = (value: bigint) => (value * 100n).toString();

async function rpc(c: SupabaseClient, name: string, args: Record<string, unknown>): Promise<Json> {
  await requireClaims(c);
  return planningMoney(await withRetry<Json>(() => c.rpc(name, args)));
}

// ---------------------------------------------------------------------------------------------------------------------
// Analizar lo leído.
// ---------------------------------------------------------------------------------------------------------------------
function otherExpensesOf(kind: unknown, amount: unknown, min: unknown, max: unknown): OtherExpenses {
  const k = oneOf(kind, ["none", "fixed", "range"] as const);
  if (k === "none") return { kind: "none" };
  return k === "fixed" ? { kind: "fixed", amount: pesos(amount) } : { kind: "range", min: pesos(min), max: pesos(max) };
}

function parseAssumptions(raw: Json): ProjectionAssumptionsRecord {
  return {
    id: str(raw.id),
    startGroups: raw.start_groups === null || raw.start_groups === undefined ? null
      : (raw.start_groups as unknown[]).map((g) => oneOf(g, ["on_demand", "term", "restricted"] as const)),
    otherExpenses: otherExpensesOf(raw.other_expenses_kind, raw.other_expenses_minor, raw.other_expenses_min_minor, raw.other_expenses_max_minor),
    includePartnerShare: raw.include_partner_share === null || raw.include_partner_share === undefined ? null : raw.include_partner_share === true,
    defaultHorizonMonths: int(raw.default_horizon_months), declaredOn: str(raw.declared_on), author: person(raw.author),
  };
}

/** Un importe de un ajuste: fijo o de dos extremos. */
function amountOf(raw: Json): Amount {
  return raw.amount_minor === null || raw.amount_minor === undefined
    ? { kind: "range", min: pesos(raw.amount_min_minor), max: pesos(raw.amount_max_minor) }
    : { kind: "fixed", amount: pesos(raw.amount_minor) };
}

export function parseAdjustment(raw: Json): Adjustment {
  const base = { id: str(raw.id), position: int(raw.position), startsOn: str(raw.starts_on) };
  const endsOn = strOrNull(raw.ends_on), installments = intOrNull(raw.installments);
  const shareFirstMemberBp = intOrNull(raw.share_first_member_bp);
  const frequency = () => oneOf(raw.frequency, ["once", "monthly"] as const);
  switch (raw.kind) {
    case "income_change": return { ...base, kind: "income_change", ruleId: str(raw.rule_id), amount: pesos(raw.amount_minor), endsOn };
    case "income_new": return { ...base, kind: "income_new", label: str(raw.label), amount: amountOf(raw), frequency: frequency(), endsOn, installments };
    case "income_include_conditional":
      return { ...base, kind: "income_include_conditional", ruleId: str(raw.rule_id), amount: pesosOrNull(raw.amount_minor), endsOn };
    case "expense_once":
      return { ...base, kind: "expense_once", label: str(raw.label), amount: pesos(raw.amount_minor), installments, shareFirstMemberBp };
    case "expense_monthly":
      return { ...base, kind: "expense_monthly", ruleId: strOrNull(raw.rule_id), label: strOrNull(raw.label), amount: amountOf(raw), endsOn, installments, shareFirstMemberBp };
    case "credit_extra_payment":
      return { ...base, kind: "credit_extra_payment", creditId: str(raw.credit_id), amount: pesos(raw.amount_minor), frequency: frequency(),
        creditMode: oneOf(raw.credit_mode, ["term", "payment"] as const) };
    case "credit_hypothetical":
      return { ...base, kind: "credit_hypothetical", label: str(raw.label), amount: pesos(raw.amount_minor),
        rateEaMillionths: int(raw.rate_ea_millionths), installments: int(raw.installments), shareFirstMemberBp };
    case "goal_contribution":
      return { ...base, kind: "goal_contribution", goalId: strOrNull(raw.goal_id), label: strOrNull(raw.label),
        goalTarget: pesosOrNull(raw.goal_target_minor), amount: pesos(raw.amount_minor), frequency: frequency(), endsOn, installments };
    case "asset_value":
      return { ...base, kind: "asset_value", itemId: strOrNull(raw.item_id), label: strOrNull(raw.label), amount: pesos(raw.amount_minor),
        rateEaMillionths: intOrNull(raw.rate_ea_millionths) };
    case "invest": return { ...base, kind: "invest", amount: pesos(raw.amount_minor), rateEaMillionths: intOrNull(raw.rate_ea_millionths) };
    case "base_override":
      return { ...base, kind: "base_override",
        otherExpenses: raw.other_expenses_kind === null || raw.other_expenses_kind === undefined ? null
          : otherExpensesOf(raw.other_expenses_kind, raw.amount_minor, raw.amount_min_minor, raw.amount_max_minor),
        includePartnerShare: raw.include_partner_share === null || raw.include_partner_share === undefined ? null : raw.include_partner_share === true };
    default: throw new DbError("unexpected");
  }
}

const summaryOf = (raw: Json): ScenarioSummary => ({ id: str(raw.id), name: str(raw.name), horizonMonths: int(raw.horizon_months), version: int(raw.version) });
const markOf = (raw: Json): ProjectionMarkRecord => ({ ruleId: str(raw.rule_id), itemId: strOrNull(raw.item_id), version: int(raw.version), context: ctx(raw.context) });

/** El objeto de `projection_inputs`, ya en pesos. La persona que lee es «me»; la otra, «partner». */
export function parseProjectionInputs(raw: Json): ProjectionRead {
  const context = ctx(raw.context);
  // Instancias, versiones, créditos, metas y compromisos tienen la forma de `cash_flow_month`: los lee su mismo analizador.
  const flow = parseCashFlowMonth({ context, month: raw.today, today: raw.today, members: raw.members, movements: [], occurrences: raw.occurrences,
    versions: raw.versions, credits: raw.credits, net_worth: raw.net_worth, goals: raw.goals, links: [], essential: [], commitments: raw.commitments });
  const targets = new Map(arr(raw.goals).map((g) => [str(g.id), pesos(g.target_minor)]));
  const worth = parseNetWorthScreen(raw.net_worth as Json);
  const item = (x: NetWorthListItem, of: ProjectionContext): ProjectionItem =>
    ({ ...toDomainItem(x), context: of, name: x.name, availability: x.availability });
  const assumptions = raw.assumptions === null || raw.assumptions === undefined ? null : parseAssumptions(raw.assumptions as Json);
  const marks = arr(raw.marks).map(markOf);
  return {
    context,
    horizonMonths: int(raw.horizon_months),
    input: {
      today: flow.today, viewer: flow.viewer, members: flow.members, occurrences: flow.occurrences, versions: flow.versions, credits: flow.credits,
      goals: flow.goals.map((g) => ({ ...g, target: targets.get(g.id)! })),
      items: [...worth.items.map((x) => item(x, context)), ...(worth.sharedItems ?? []).map((x) => item(x, "us"))],
      assumptions: assumptions === null ? {} : { [context]: assumptions },
      marks: marks.map((m) => ({ ruleId: m.ruleId, itemId: m.itemId })),
      commitments: flow.commitments as readonly CommitmentSource[],
    },
    assumptions, marks,
    scenarios: arr(raw.scenarios).map(summaryOf),
    selected: arr(raw.selected).map((s) => ({ ...summaryOf(s), context, adjustments: arr(s.adjustments).map(parseAdjustment) })),
    creditLinks: arr(raw.credit_links).map((l) => ({ creditId: str(l.credit_id), ruleId: str(l.rule_id) })),
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// Lectura y cálculo.
// ---------------------------------------------------------------------------------------------------------------------
/**
 * La lectura de un contexto, sin calcular. `horizonMonths` es hasta dónde se quiere mirar (sin él, el de los supuestos
 * vigentes); `scenarioIds`, cero, uno o dos escenarios del contexto. La base recorta al escenario más corto y solo expande
 * las recurrencias hasta ahí (R4).
 */
export async function projectionRead(c: SupabaseClient, i: {
  context: ProjectionContext; horizonMonths?: number; scenarioIds?: readonly string[];
}): Promise<ProjectionRead> {
  const months = i.horizonMonths ?? null;
  if (months !== null && (!Number.isInteger(months) || months < 1 || months > MAX_HORIZON_MONTHS)) {
    throw new DbError("projectionInvalid", { field: "horizonMonths" });
  }
  return parseProjectionInputs(await rpc(c, "projection_inputs", {
    p_context: i.context, p_horizon_months: months, p_scenario_ids: i.scenarioIds?.length ? [...i.scenarioIds] : null,
  }));
}

/** Lo que debe casar antes de calcular (T011). Vacío si todo casa. */
export function projectionReadProblems(read: ProjectionRead): string[] {
  const { input, creditLinks } = read;
  const problems: string[] = [];
  const versions = new Set(input.versions.map((v) => `${v.ruleId}#${v.versionNo}`));
  for (const o of [...input.occurrences, ...input.commitments.flatMap((s) => s.occurrences)]) {
    if (!versions.has(`${o.ruleId}#${o.versionNo}`)) problems.push(`version ${o.ruleId}#${o.versionNo}`);
  }
  const screen = new Set(input.credits.filter((x) => x.recurringRuleId !== null).map((x) => `${x.id} ${x.recurringRuleId}`));
  const links = new Set(creditLinks.map((l) => `${l.creditId} ${l.ruleId}`));
  for (const k of new Set([...screen, ...links])) if (!screen.has(k) || !links.has(k)) problems.push(`link ${k}`);
  const creditRules = new Set(creditLinks.map((l) => l.ruleId));
  for (const s of input.commitments) if (creditRules.has(s.rule.ruleId)) problems.push(`commitment ${s.rule.ruleId}`);
  return [...new Set(problems)].sort();
}

/**
 * La proyección leída y calculada. Si algo no casa, relee una vez; si sigue sin casar, `projectionIncoherent` sin cifras.
 * Ni un CoherenceError ni un RangeError del dominio salen crudos.
 */
export async function projectionOverview(c: SupabaseClient, i: {
  context: ProjectionContext; horizonMonths?: number; scenarioIds?: readonly string[];
}): Promise<ProjectionOverview> {
  const read = () => projectionRead(c, { context: i.context, horizonMonths: i.horizonMonths, scenarioIds: i.scenarioIds });
  let first = await read();
  if (projectionReadProblems(first).length > 0) {
    first = await read();
    if (projectionReadProblems(first).length > 0) throw new DbError("projectionIncoherent");
  }
  try {
    return { read: first, comparison: compare(first.input, { context: i.context, horizonMonths: first.horizonMonths, scenarios: first.selected }) };
  } catch (error) {
    if (error instanceof CoherenceError || error instanceof RangeError) throw new DbError("projectionIncoherent");
    throw error;
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// Escrituras.
// ---------------------------------------------------------------------------------------------------------------------
export type WriteState = "ok" | "completed";
export type AssumptionsResult = Readonly<{ status: WriteState; assumptionId: string; context: ProjectionContext; declaredOn: string }>;
export type MarkResult = Readonly<{ status: WriteState; ruleId: string; itemId: string | null; version: number }>;
export type ScenarioResult = Readonly<{ status: WriteState; scenarioId: string; version: number }>;
export type ScenarioDeleteResult = Readonly<{ status: WriteState; scenarioId: string }>;
const stateOf = (raw: Json): WriteState => (raw.status === "completed" ? "completed" : "ok");

const amountArgs = (a: OtherExpenses) => ({
  amount_minor: a.kind === "fixed" ? minor(a.amount) : null,
  amount_min_minor: a.kind === "range" ? minor(a.min) : null,
  amount_max_minor: a.kind === "range" ? minor(a.max) : null,
});

/** Un ajuste del dominio (pesos) como lo espera `projection_save_scenario` (texto en minor). Solo los campos con valor. */
export function adjustmentPayload(a: Adjustment): Record<string, unknown> {
  const fields: Record<string, unknown> = { id: a.id, position: a.position, kind: a.kind, starts_on: a.startsOn };
  switch (a.kind) {
    case "income_change": Object.assign(fields, { rule_id: a.ruleId, amount_minor: minor(a.amount), ends_on: a.endsOn }); break;
    case "income_new":
      Object.assign(fields, { label: a.label, ...amountArgs(a.amount), frequency: a.frequency, ends_on: a.endsOn, installments: a.installments }); break;
    case "income_include_conditional":
      Object.assign(fields, { rule_id: a.ruleId, amount_minor: a.amount === null ? null : minor(a.amount), ends_on: a.endsOn }); break;
    case "expense_once":
      Object.assign(fields, { label: a.label, amount_minor: minor(a.amount), installments: a.installments, share_first_member_bp: a.shareFirstMemberBp }); break;
    case "expense_monthly":
      Object.assign(fields, { rule_id: a.ruleId, label: a.label, ...amountArgs(a.amount), ends_on: a.endsOn, installments: a.installments,
        share_first_member_bp: a.shareFirstMemberBp });
      break;
    case "credit_extra_payment":
      Object.assign(fields, { credit_id: a.creditId, amount_minor: minor(a.amount), frequency: a.frequency, credit_mode: a.creditMode }); break;
    case "credit_hypothetical":
      Object.assign(fields, { label: a.label, amount_minor: minor(a.amount), rate_ea_millionths: a.rateEaMillionths, installments: a.installments,
        share_first_member_bp: a.shareFirstMemberBp });
      break;
    case "goal_contribution":
      Object.assign(fields, { goal_id: a.goalId, label: a.label, goal_target_minor: a.goalTarget === null ? null : minor(a.goalTarget),
        amount_minor: minor(a.amount), frequency: a.frequency, ends_on: a.endsOn, installments: a.installments });
      break;
    case "asset_value":
      Object.assign(fields, { item_id: a.itemId, label: a.label, amount_minor: minor(a.amount), rate_ea_millionths: a.rateEaMillionths }); break;
    case "invest": Object.assign(fields, { amount_minor: minor(a.amount), rate_ea_millionths: a.rateEaMillionths }); break;
    case "base_override":
      Object.assign(fields, { other_expenses_kind: a.otherExpenses?.kind ?? null, ...(a.otherExpenses === null ? {} : amountArgs(a.otherExpenses)),
        include_partner_share: a.includePartnerShare });
      break;
  }
  return Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== null && v !== undefined));
}

/**
 * Declarar los supuestos de la base de un contexto (FR-012, FR-020, FR-068, FR-082). `expectedCurrentId` es la declaración
 * vigente que vio quien escribe (`null` si no había); si otra la reemplazó, `projectionAssumptionsConflict` con la nueva.
 * La fecha la pone el servidor.
 */
export async function declareBaseAssumptions(c: SupabaseClient, i: {
  idempotencyKey: string; context: ProjectionContext; expectedCurrentId: string | null; otherExpenses: OtherExpenses;
  defaultHorizonMonths: number; startGroups?: readonly string[] | null; includePartnerShare?: boolean | null;
}): Promise<AssumptionsResult> {
  const amounts = amountArgs(i.otherExpenses);
  const raw = await rpc(c, "projection_declare_base_assumptions", {
    p_idempotency_key: i.idempotencyKey, p_context: i.context, p_other_expenses_kind: i.otherExpenses.kind,
    p_default_horizon_months: i.defaultHorizonMonths, p_expected_current_id: i.expectedCurrentId,
    p_start_groups: i.startGroups == null ? null : [...i.startGroups], p_include_partner_share: i.includePartnerShare ?? null,
    p_other_expenses_minor: amounts.amount_minor, p_other_expenses_min_minor: amounts.amount_min_minor,
    p_other_expenses_max_minor: amounts.amount_max_minor,
  });
  return { status: stateOf(raw), assumptionId: str(raw.assumption_id), context: ctx(raw.context), declaredOn: str(raw.declared_on) };
}

/** Marcar o quitar (`itemId` nulo) la recurrencia que paga un bien (C-10). `expectedVersion`: nula si no había fila. */
export async function setAssetPaymentMark(c: SupabaseClient, i: {
  idempotencyKey: string; ruleId: string; itemId: string | null; expectedVersion: number | null;
}): Promise<MarkResult> {
  const raw = await rpc(c, "projection_set_asset_mark", {
    p_idempotency_key: i.idempotencyKey, p_rule_id: i.ruleId, p_item_id: i.itemId, p_expected_version: i.expectedVersion,
  });
  return { status: stateOf(raw), ruleId: str(raw.rule_id), itemId: strOrNull(raw.item_id), version: int(raw.version) };
}

/**
 * Crear (sin `scenarioId`) o guardar un escenario con todos sus ajustes. Los ids de los ajustes los genera quien escribe y
 * viajan con ellos; uno sin cambios se conserva tal cual, aunque su fecha ya haya pasado.
 */
export async function saveScenario(c: SupabaseClient, i: {
  idempotencyKey: string; context: ProjectionContext; name: string; horizonMonths: number; adjustments: readonly Adjustment[];
  scenarioId?: string | null; expectedVersion?: number | null;
}): Promise<ScenarioResult> {
  const raw = await rpc(c, "projection_save_scenario", {
    p_idempotency_key: i.idempotencyKey, p_context: i.context, p_name: i.name, p_horizon_months: i.horizonMonths,
    p_adjustments: i.adjustments.map(adjustmentPayload), p_scenario_id: i.scenarioId ?? null, p_expected_version: i.expectedVersion ?? null,
  });
  return { status: stateOf(raw), scenarioId: str(raw.scenario_id), version: int(raw.version) };
}

export async function deleteScenario(c: SupabaseClient, i: {
  idempotencyKey: string; scenarioId: string; expectedVersion: number;
}): Promise<ScenarioDeleteResult> {
  const raw = await rpc(c, "projection_delete_scenario", {
    p_idempotency_key: i.idempotencyKey, p_scenario_id: i.scenarioId, p_expected_version: i.expectedVersion,
  });
  return { status: stateOf(raw), scenarioId: str(raw.scenario_id) };
}

// ---------------------------------------------------------------------------------------------------------------------
// Exportación (FR-084; T014).
// ---------------------------------------------------------------------------------------------------------------------
export type ProjectionExport = Readonly<{ assumptions: readonly Json[]; marks: readonly Json[]; scenarios: readonly Json[] }>;

/** Lo que la RLS deja exportar: lo propio y lo de Nosotros, nunca lo privado del otro. Sin cifras calculadas. */
export async function projectionExport(c: SupabaseClient): Promise<ProjectionExport> {
  const raw = await rpc(c, "projection_export", {});
  return { assumptions: arr(raw.assumptions), marks: arr(raw.marks), scenarios: arr(raw.scenarios) };
}
