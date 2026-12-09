// 007 · PR C · T107 (FR-070–FR-075; ADR-019 §3, §4 y §6). Los Atajos de captura en el dominio, sin interfaz ni
// proveedor (maestro §7.2). Un atajo es una plantilla: rellena el borrador de Anotar y nunca guarda (FR-070). No es
// dinero: nada de aquí entra en una cifra, el calendario, los avisos ni el total de lo previsto (FR-072; §7).
import { splitAmount, type OrderedMember, type SplitMode } from "../allocations";
import { moneyFromPesos } from "../money";
import { validateDraft, type CategoryId, type TransactionType } from "../transactions";

/** P1: 10 privados por persona y 10 de la pareja por pareja, contados por separado. */
export const PRESET_LIMIT = 10;
/** data-model §9: el nombre visible va de 1 a 40 caracteres. */
export const PRESET_NAME_MAX = 40;

/** Privado (de quien lo ve) o de la pareja (§2). El ingreso es solo privado. */
export type PresetScope = "me" | "couple";
/** El contexto de Anotar (FR-062): Yo o Nosotros. */
export type AnnotateContext = "me" | "us";

/**
 * El pagador y el reparto de un atajo de la pareja (§1). Las partes, en unidades menores y solo en «amount». `splitMode`
 * `null`: solo el pagador, sin reparto (decisión de Alejandro del 9 dic 2026 sobre ADR-019 §5, «Copiar pagador, no el
 * reparto»: un atajo copiado de un gasto por importe). El reparto se elige al anotar.
 */
export type PresetSplit = Readonly<{
  payerUserId: string; splitMode: SplitMode | null; splitPercents: readonly number[] | null; parts: Readonly<Record<string, string>> | null;
}>;

export type CapturePreset = Readonly<{
  id: string; scope: PresetScope; kind: TransactionType; name: string; categoryId: CategoryId;
  /** Unidades menores como texto (ADR-013 §4), o `null`: el importe es opcional. */
  amountMinor: string | null;
  split: PresetSplit | null; note: string | null; version: number;
}>;

/**
 * P4 (ADR-019 §3): en Yo, los atajos privados propios y los de la pareja; en Nosotros, solo los de la pareja. La lista
 * ya viene filtrada por la RLS de quien lee: nunca trae un privado de la otra persona.
 */
export function presetsFor(presets: readonly CapturePreset[], context: AnnotateContext): CapturePreset[] {
  return context === "me" ? [...presets] : presets.filter((preset) => preset.scope === "couple");
}

/** Lo que el atajo pone en el borrador. Nunca su id, su nombre ni su versión: el movimiento no sabe de qué atajo salió (§6). */
export type FilledDraft = {
  type: TransactionType; amountPesos: number | null; categoryId: CategoryId; description: string; context: AnnotateContext;
  split: PresetSplit | null;
};

/**
 * Rellena el borrador de Anotar con los campos del atajo, también el contexto (§3): uno de la pareja elegido en Yo
 * rellena un gasto de la pareja. Es una función pura: no guarda, no escribe y no cambia el atajo (FR-070).
 */
export function fillFromPreset(preset: CapturePreset): FilledDraft {
  const couple = preset.scope === "couple" && preset.kind === "expense";
  return {
    type: preset.kind,
    amountPesos: preset.amountMinor === null ? null : Number(BigInt(preset.amountMinor) / 100n),
    categoryId: preset.categoryId,
    description: preset.note ?? "",
    context: couple ? "us" : "me",
    split: couple && preset.split ? {
      payerUserId: preset.split.payerUserId, splitMode: preset.split.splitMode,
      splitPercents: preset.split.splitPercents ? [...preset.split.splitPercents] : null,
      parts: preset.split.parts ? { ...preset.split.parts } : null,
    } : null,
  };
}

/** El borrador de Anotar, venga de un atajo o escrito a mano: lo mismo, campo por campo. */
export type DraftValues = {
  type: TransactionType; amountPesos: number | null; categoryId: CategoryId | null; transactionDate: string; description: string;
  context: AnnotateContext; split: PresetSplit | null;
};

type PrivateEntry = { context: "me"; type: TransactionType; amountMinor: string; categoryId: CategoryId; transactionDate: string; description: string | null };
type SharedEntry = Omit<PrivateEntry, "context"> & {
  context: "us"; payerUserId: string; splitMode: SplitMode; splitPercents: readonly number[] | null; parts: Record<string, string>;
};
/** La entrada de guardado: lo que llega a la función de guardar de siempre (create_transaction o create_shared_expense). */
export type SaveEntry = PrivateEntry | SharedEntry;

const normalize = (text: string) => (text.trim() === "" ? null : text.trim());

/**
 * FR-071: la entrada de guardado de un borrador, con las mismas validaciones que Anotar (validateDraft y ADR-002). No
 * distingue de dónde salió el borrador. Sin un borrador completo devuelve `null`: un atajo sin importe nunca guarda.
 * `initial` es el reparto inicial efectivo de la hoja (el de antes del primer atajo, o el último que usó la pareja):
 * con un atajo de solo el pagador (I1), la hoja guarda ese reparto con ese pagador. Sin él, el de una pareja sin
 * historial, 50/50.
 */
export function saveEntry(values: DraftValues, members: readonly OrderedMember[],
  initial: Pick<PresetSplit, "splitMode" | "splitPercents" | "parts"> = { splitMode: "equal", splitPercents: null, parts: null }): SaveEntry | null {
  const { type, amountPesos, categoryId, transactionDate, description, context } = values;
  if (amountPesos === null || !Number.isInteger(amountPesos) || amountPesos <= 0 || categoryId === null) return null;
  const amount = moneyFromPesos(BigInt(amountPesos));
  const base = { type, amountMinor: amount.amountMinor.toString(), categoryId, transactionDate, description: normalize(description) };
  if (validateDraft({ type, amount, categoryId, transactionDate, description: base.description }).length > 0) return null;
  if (context === "me") return { context: "me", ...base };
  if (type !== "expense" || values.split === null || members.length !== 2) return null;
  // Con solo el pagador (I1), la hoja usa su reparto inicial efectivo con ese pagador (concilia la revisión de GPT
  // sobre ce41f01): así lo modela el dominio, para que SC-001 compare lo que hace la interfaz.
  const split = values.split.splitMode === null ? { ...values.split, splitMode: initial.splitMode ?? "equal", splitPercents: initial.splitPercents, parts: initial.parts } : values.split;
  const mode = split.splitMode ?? "equal";
  try {
    const values = mode === "percent"
      ? Object.fromEntries(members.map((member, index) => [member.userId, split.splitPercents?.[index] ?? -1]))
      : mode === "amount"
        ? Object.fromEntries(members.map((member) => [member.userId, BigInt(split.parts?.[member.userId] ?? "-1")]))
        : {};
    const parts = splitAmount(amount, mode, members, values);
    return {
      context: "us", ...base, payerUserId: split.payerUserId, splitMode: mode,
      splitPercents: mode === "percent" ? [...(split.splitPercents ?? [])] : null,
      parts: Object.fromEntries(parts.map((part) => [part.userId, part.amount.amountMinor.toString()])),
    };
  } catch {
    return null;
  }
}
