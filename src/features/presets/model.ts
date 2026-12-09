// 007 · PR C · lógica de pantalla de los Atajos, sin React (ADR-019; comp 07·14). Lo que dice cada atajo en una línea,
// el texto de cada rechazo y la validación previa del formulario. La definitiva es la de la base (JT501–JT503).
import { PRESET_LIMIT, PRESET_NAME_MAX, type CapturePreset, type PresetScope, type PresetSplit } from "@/domain/presets";
import type { CategoryId } from "@/domain/transactions";
import type { WriteError, WriteRejectionDetail } from "@/features/shared/write-result";
import type { SheetMember } from "@/features/expenses/shared-types";
import { splitFromSaved, type SplitDraft } from "@/features/expenses/split-state";
import { cop } from "@/features/goals/format";
import { copy } from "@/lib/copy/es";

const t = copy.presets;

/**
 * F167-1 (GPT sobre ce41f01): el reparto guardado de un atajo como borrador de la hoja, sin perder su semántica. Un reparto
 * por importe conserva el modo y sus dos partes, también la que es cero: así Anotar exige que el importe cuadre con ellas,
 * y editar el atajo no lo convierte en 100/0 por porcentaje. `splitFromSaved` (la edición de movimientos) lo trata como un
 * solo participante en 50/50, y esa semántica global no cambia: el adaptador es solo de los atajos. El 50/50 y el
 * porcentaje, 100/0 incluido, van por `splitFromSaved`, que ya los conserva.
 */
export function presetSplitDraft(split: PresetSplit & { splitMode: NonNullable<PresetSplit["splitMode"]> }, members: readonly SheetMember[]): SplitDraft {
  if (split.splitMode !== "amount") {
    return splitFromSaved({ payerUserId: split.payerUserId, splitMode: split.splitMode, splitPercents: split.splitPercents ? [...split.splitPercents] : null, parts: {} }, members);
  }
  const ordered = [...members].sort((a, b) => a.joinOrder - b.joinOrder);
  const amounts = Object.fromEntries(ordered.map((member) => [member.userId, String(BigInt(split.parts?.[member.userId] ?? "0") / 100n)]));
  return { payerUserId: split.payerUserId, mode: "amount", participants: ordered.map((member) => member.userId), percents: {}, amounts, amountsTouched: true };
}

/** «50/50», «60/40», «Por importe» o, con solo el pagador (I1), «Reparto al anotar». */
export function splitLabel(split: Pick<PresetSplit, "splitMode" | "splitPercents">): string {
  if (split.splitMode === null) return t.split.atSave;
  if (split.splitMode === "equal") return t.split.equal;
  if (split.splitMode === "percent" && split.splitPercents?.length === 2) return t.split.percent(split.splitPercents[0], split.splitPercents[1]);
  return t.split.amount;
}

/** Quién paga, dicho desde quien mira: «Tú pagas» o «Tomás paga». */
export function payerLabel(payerUserId: string, members: readonly SheetMember[]): string {
  const payer = members.find((member) => member.userId === payerUserId);
  return !payer || payer.isMe ? t.youPay : t.pays(payer.name);
}

/**
 * La línea de un atajo (07·14b y 07·14e): categoría, de quién es y, en uno de la pareja con reparto, quién paga y el
 * reparto; el importe si lo tiene. Sin el nombre: ese va aparte.
 */
export function presetLine(preset: CapturePreset, members: readonly SheetMember[]): string {
  const parts: string[] = [copy.categories[preset.categoryId], t.scope[preset.scope]];
  if (preset.scope === "couple" && preset.split) parts.push(payerLabel(preset.split.payerUserId, members), splitLabel(preset.split));
  else if (preset.scope === "me" && preset.kind === "expense") parts.push(t.youPay);
  parts.push(preset.amountMinor === null ? t.noAmount : cop(BigInt(preset.amountMinor)));
  return parts.join(" · ");
}

/** El texto de un rechazo confirmado. El tope dice cuál de los dos se alcanzó (ADR-019 P1). */
export function presetRejection(error: WriteError, detail?: WriteRejectionDetail): string {
  switch (error) {
    case "presetLimitReached": return t.screen.limit[detail?.presetScope ?? "me"](PRESET_LIMIT);
    case "presetNotFound": return t.errors.notFound;
    case "versionConflict": return t.errors.versionConflict;
    case "invalidSplit": return t.errors.invalidSplit;
    case "coupleNotActive": return t.errors.coupleNotActive;
    case "notFound": return t.errors.transactionNotFound;
    case "presetInvalid": case "invalid": return t.errors.invalid;
    case "sessionExpired": return copy.errors.sessionExpired;
    default: return copy.errors.unexpected;
  }
}

/** Cuántos atajos hay de cada contexto y si alguno llegó al tope (07·14f). */
export function limits(presets: readonly CapturePreset[], limit: number): Record<PresetScope, boolean> {
  return {
    me: presets.filter((preset) => preset.scope === "me").length >= limit,
    couple: presets.filter((preset) => preset.scope === "couple").length >= limit,
  };
}

export type PresetFieldErrors = Partial<Record<"name" | "amount" | "note" | "category", string>>;
const MAX_PESOS = 999_999_999;

/** Validación previa del formulario (la definitiva es la de la base). */
export function validatePresetFields(input: { name: string; amountPesos: number | null; note: string; categoryId: CategoryId | null }): PresetFieldErrors {
  const errors: PresetFieldErrors = {};
  const name = [...input.name.trim()].length;
  if (name === 0 || name > PRESET_NAME_MAX) errors.name = t.errors.name;
  if (input.amountPesos !== null && (!Number.isInteger(input.amountPesos) || input.amountPesos < 1 || input.amountPesos > MAX_PESOS)) errors.amount = t.errors.amount;
  if ([...input.note.trim()].length > 140) errors.note = t.errors.note;
  if (input.categoryId === null) errors.category = t.errors.category;
  return errors;
}
