// 012 PR B · la vista previa de un borrador (P-5a), calculada en el navegador con el mismo dominio puro y sin volver a leer.
// La instantánea es la lectura que la persona ya tiene autorizada (projection_inputs), acotada a un horizonte; entre
// horizontes, la lectura solo cambia en hasta qué mes llegan las instancias, así que recortarla equivale a leer uno menor.
// Cada render nuevo del servidor trae otra instantánea: no se guarda entre visitas (ADR-025 §8).
import { compare, type Adjustment, type Comparison, type ProjectionInput } from "@/domain/projections";
import { monthsOf } from "@/domain/projections/base";
import { adjustmentNames, projectionView, referencesOf, type AdjustmentNames, type ProjectionView } from "./model";

export type ProjectionSnapshot = Readonly<{ input: ProjectionInput; horizonMonths: number }>;

export type DraftPreview = Readonly<{ result: ProjectionView; difference: Comparison["scenarios"][number]["difference"] }>;

/** Lo que viaja al navegador: la entrada del cálculo, sin las categorías, que Proyecciones no usa. */
export function snapshotOf(input: ProjectionInput, horizonMonths: number): ProjectionSnapshot {
  return { input: { ...input, versions: input.versions.map((v) => ({ ...v, categoryId: null })) }, horizonMonths };
}

/** Las instancias hasta el cierre del horizonte y ni un día más, como las acota la lectura. */
export function trimToHorizon(input: ProjectionInput, horizonMonths: number): ProjectionInput {
  const last = monthsOf(input.today, horizonMonths).at(-1)!;
  return { ...input, occurrences: input.occurrences.filter((o) => o.plannedDate.slice(0, 7) <= last) };
}

export function previewDraft(
  snapshot: ProjectionSnapshot,
  draft: Readonly<{ context: "me" | "us"; horizonMonths: number; adjustments: readonly Adjustment[] }>,
  members: AdjustmentNames["members"],
): DraftPreview {
  const { context, horizonMonths, adjustments } = draft;
  if (horizonMonths > snapshot.horizonMonths) throw new RangeError("snapshotTooShort");
  const catalog = referencesOf(snapshot.input);
  const byId = (list: readonly { id: string; name: string }[]) => Object.fromEntries(list.map((x) => [x.id, x.name]));
  const names: AdjustmentNames = {
    rules: byId(catalog.rules), credits: byId(catalog.credits), goals: byId(catalog.goals), items: byId(catalog.items),
    adjustments: {}, members,
  };
  const scenario = compare(trimToHorizon(snapshot.input, horizonMonths), {
    context, horizonMonths, scenarios: [{ id: "draft", context, name: "draft", horizonMonths, adjustments }],
  }).scenarios[0]!;
  return {
    result: projectionView(scenario.projection, { ...names, adjustments: adjustmentNames(adjustments, names) }, adjustments),
    difference: scenario.difference,
  };
}
