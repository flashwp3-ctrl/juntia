import "server-only";
// 012 PR B · T020 y T033 (FR-001 a FR-004, FR-020, FR-080, FR-118; R4, R6). La lectura de /plan/proyecciones con el
// cliente de la petición: `projectionOverview` (projection_inputs + el dominio, del PR A). En Nosotros, la pareja se
// comprueba antes de leer nada del grupo. Un escenario pedido que no está es su propio estado; un fallo de lectura, o una
// lectura que no casa (`projectionIncoherent`), es el estado de error, nunca un vacío ni un cero. El modelo se arma aquí, en
// el servidor, con lo que ya calculó el dominio (R6); el dominio no se recalcula en la interfaz.
import { redirect } from "next/navigation";
import { compare, DEFAULT_HORIZON_MONTHS, type Adjustment, type Comparison } from "@/domain/projections";
import { loadCouple } from "@/features/couple/load";
import { projectionOverview, projectionRead, projectionReadProblems, type ProjectionContext, type ProjectionRead } from "@/lib/db/projections";
import { DbError, mapDbError } from "@/lib/db/errors";
import { timed, type P95Alert } from "@/lib/perf/p95-alert";
import { createClient } from "@/lib/supabase/server";
import {
  adjustmentNames, projectionView, type AdjustmentNames, type Names, type ProjectionScreen, type Reference, type ScenarioOpen,
} from "./model";
import type { Prefill } from "./paths";

export type ProjectionsLoad =
  | { status: "ok"; screen: ProjectionScreen }
  | { status: "noCouple" }
  | { status: "notFound" }
  | { status: "error"; incoherent: boolean };

export type ProjectionsRequest = Readonly<{
  context: ProjectionContext;
  section: "base" | "scenarios";
  horizonMonths: number | null;
  scenarioId: string | null;
  compareIds: readonly string[];
  prefill: Prefill | null;
  volver: string;
}>;

/** T033 (FR-118): la alerta simple de p95 de la ruta, sobre la lectura del servidor. */
const P95: P95Alert = { route: "/plan/proyecciones", thresholdMs: 800, window: 50, cooldownMs: 600_000 };

const kindOf = (error: unknown) => (error instanceof DbError ? error : mapDbError(error)).kind;

async function couple(): Promise<{ ok: true; active: boolean; me: string; partner: string } | { ok: false }> {
  try {
    const c = await loadCouple();
    if (c.status !== "active") return { ok: true, active: false, me: "", partner: "" };
    return {
      ok: true,
      active: true,
      me: c.members.find((m) => m.isMe)?.name ?? "",
      partner: c.members.find((m) => !m.isMe)?.name ?? "",
    };
  } catch {
    return { ok: false };
  }
}

function references(read: ProjectionRead): ProjectionScreen["catalog"] {
  const rules = new Map<string, Reference>(), credits = new Map<string, Reference>(), goals = new Map<string, Reference>(), items = new Map<string, Reference>();
  const add = (map: Map<string, Reference>, id: string, name: string, context: "me" | "us") => { if (!map.has(id)) map.set(id, { id, name, context }); };
  for (const o of read.input.occurrences) {
    const open = o.certainty === "conditional" || o.amount.kind === "unknown";
    const seen = rules.get(o.ruleId);
    if (!seen) rules.set(o.ruleId, { id: o.ruleId, name: o.name, context: o.context, kind: o.kind, open });
    else if (open && !seen.open) rules.set(o.ruleId, { ...seen, open });
  }
  for (const c of read.input.commitments) add(rules, c.rule.ruleId, c.rule.name, c.rule.context);
  for (const c of read.input.credits) add(credits, c.id, c.name, c.context);
  for (const g of read.input.goals) add(goals, g.id, g.name, g.context);
  for (const i of read.input.items) add(items, i.id, i.name, i.context);
  return {
    rules: [...rules.values()].sort((a, b) => a.name.localeCompare(b.name, "es")),
    credits: [...credits.values()].sort((a, b) => a.name.localeCompare(b.name, "es")),
    goals: [...goals.values()].sort((a, b) => a.name.localeCompare(b.name, "es")),
    items: [...items.values()].sort((a, b) => a.name.localeCompare(b.name, "es")),
  };
}

/** C-10: solo las recurrencias de gasto de importe fijo y los bienes activos del contexto. */
function markOptions(read: ProjectionRead, context: "me" | "us"): ProjectionScreen["markOptions"] {
  const items = read.input.items
    .filter((i) => i.context === context && i.itemClass === "asset" && i.status === "active")
    .map((i) => ({ id: i.id, name: i.name, context }));
  const rules = new Map<string, string>();
  for (const o of read.input.occurrences) {
    if (o.context !== context || o.kind !== "expense" || o.amount.kind !== "fixed") continue;
    if (!rules.has(o.ruleId)) rules.set(o.ruleId, o.name);
  }
  return [...rules.entries()].map(([ruleId, ruleName]) => ({ ruleId, ruleName, items }));
}

function names(read: ProjectionRead, who: { me: string; partner: string }): { names: AdjustmentNames; members: Names } {
  const memberNames: Record<string, string> = {};
  for (const m of read.input.members) memberNames[m.userId] = m.userId === read.input.viewer ? who.me : who.partner;
  const base: AdjustmentNames = {
    rules: Object.fromEntries(references(read).rules.map((r) => [r.id, r.name])),
    credits: Object.fromEntries(references(read).credits.map((c) => [c.id, c.name])),
    goals: Object.fromEntries(references(read).goals.map((g) => [g.id, g.name])),
    items: Object.fromEntries(references(read).items.map((i) => [i.id, i.name])),
    adjustments: {},
    members: memberNames,
  };
  return { names: base, members: memberNames };
}

function isEmpty(read: ProjectionRead): boolean {
  const p = read.input;
  return p.occurrences.length === 0 && p.credits.filter((c) => c.status === "active").length === 0
    && p.goals.length === 0 && p.items.every((i) => i.snapshots.length === 0) && p.commitments.length === 0;
}

/**
 * El resultado de un borrador sin guardar (P-5a): se lee lo mismo que la pantalla y se calcula con el dominio. Solo lee.
 * Lanza si la lectura no casa; quien llama lo convierte en el estado de error.
 */
export async function previewScenario(context: ProjectionContext, horizonMonths: number, adjustments: readonly Adjustment[]) {
  const pair = await couple();
  if (!pair.ok || (context === "us" && !pair.active)) throw new DbError("coupleNotActive");
  const data = await projectionRead(await createClient(), { context, horizonMonths });
  if (projectionReadProblems(data).length > 0) throw new DbError("projectionIncoherent");
  const comparison: Comparison = compare(data.input, {
    context, horizonMonths, scenarios: [{ id: "draft", context, name: "draft", horizonMonths, adjustments }],
  });
  const { names: baseNames } = names(data, pair);
  const scenario = comparison.scenarios[0]!;
  return {
    result: projectionView(scenario.projection, { ...baseNames, adjustments: adjustmentNames(adjustments, baseNames) }, adjustments),
    difference: scenario.difference,
  };
}

export async function loadProjections(request: ProjectionsRequest): Promise<ProjectionsLoad> {
  const pair = await couple();
  if (!pair.ok) return { status: "error", incoherent: false };
  if (request.context === "us" && !pair.active) return { status: "noCouple" };
  try {
    const client = await createClient();
    const scenarios = request.section === "scenarios" && request.scenarioId === null ? request.compareIds : [];
    const read = (horizonMonths: number | null, scenarioIds: readonly string[]) =>
      timed(P95, () => projectionOverview(client, { context: request.context, horizonMonths: horizonMonths ?? undefined, scenarioIds }));
    let overview = await read(request.horizonMonths, scenarios);

    // El resultado de un escenario abierto se lee a SU horizonte (12·2c), aunque pase del de la base.
    const openId = request.section === "scenarios" ? request.scenarioId : null;
    if (openId !== null) {
      const summary = overview.read.scenarios.find((s) => s.id === openId);
      if (!summary) return { status: "notFound" };
      if (summary.horizonMonths > overview.read.horizonMonths) overview = await read(summary.horizonMonths, [openId]);
    }

    const { read: data, comparison } = overview;
    const { names: baseNames, members } = names(data, pair);
    const base = projectionView(comparison.base, baseNames);
    const compared = comparison.scenarios.map((s) => {
      const record = data.selected.find((r) => r.id === s.scenarioId);
      const adjustmentMap = adjustmentNames(record?.adjustments ?? [], baseNames);
      const namesForScenario = { ...baseNames, adjustments: adjustmentMap };
      return {
        id: s.scenarioId, name: s.name,
        projection: projectionView(s.projection, namesForScenario, record?.adjustments ?? []),
        difference: s.difference,
      };
    });
    const openRecord = openId === null ? null : data.selected.find((s) => s.id === openId) ?? null;
    const openCompared = openId === null ? null : compared.find((c) => c.id === openId) ?? null;
    const open: ScenarioOpen | null = openRecord && openCompared
      ? { id: openRecord.id, name: openRecord.name, horizonMonths: openRecord.horizonMonths, version: openRecord.version, adjustments: openRecord.adjustments, result: openCompared.projection }
      : null;
    const credit = request.prefill === null ? null : data.input.credits.find((c) => c.id === request.prefill!.creditId);
    const prefill = request.prefill && credit
      ? { ...request.prefill, creditName: credit.name }
      : null;

    return {
      status: "ok",
      screen: {
        context: request.context,
        today: data.input.today,
        section: request.section,
        horizonMonths: comparison.base.horizonMonths,
        defaultHorizonMonths: data.assumptions?.defaultHorizonMonths ?? DEFAULT_HORIZON_MONTHS,
        scenarios: data.scenarios,
        base,
        compareIds: compared.map((c) => c.id),
        compare: compared.length > 0 ? comparison : null,
        compared,
        open,
        catalog: references(data),
        assumptions: data.assumptions
          ? { id: data.assumptions.id, declaredOn: data.assumptions.declaredOn, author: data.assumptions.author, defaultHorizonMonths: data.assumptions.defaultHorizonMonths }
          : null,
        marks: data.marks.map((m) => ({ ruleId: m.ruleId, itemId: m.itemId, version: m.version })),
        markOptions: markOptions(data, request.context),
        names: { viewerId: data.input.viewer, me: pair.me, partner: pair.partner, first: members[data.input.members[0]?.userId ?? ""] ?? "" },
        empty: isEmpty(data),
        prefill,
      },
    };
  } catch (error) {
    const kind = kindOf(error);
    if (kind === "notAuthenticated") redirect(`/entrar?volver=${encodeURIComponent(request.volver)}`);
    if (kind === "coupleNotActive") return { status: "noCouple" };
    if (kind === "projectionScenarioNotFound") return { status: "notFound" };
    return { status: "error", incoherent: kind === "projectionIncoherent" };
  }
}
