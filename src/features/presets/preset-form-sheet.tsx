"use client";
// 007 · PR C · T110 (FR-073, FR-074; ADR-019 §5; comp 07·14c y 07·14d). La hoja de un atajo: crear a mano, editar o
// guardar desde un movimiento. Solo el nombre es obligatorio; el importe es opcional y vacío es «sin importe». «De quién
// es» empieza en «Solo yo» (P3), también desde un gasto de la pareja: elegir «La pareja» es la acción explícita de
// FR-074, y solo entonces se copian el pagador y el reparto (se aparta de 07·14d, que lo marcaba de entrada; lo aprueban
// los fundadores en T113). Desde un movimiento, la copia la hace el servidor con la lista cerrada de §5, y el importe
// empieza vacío (P2). Al editar, el contexto y el tipo no cambian (P6). Guardar un atajo nunca anota nada.
// Resultados: `ok`, `rejected` con su texto, o `unknown` con «Reintentar» (la misma clave en un alta; la misma versión en
// una edición, que si ya se aplicó responde con un conflicto y lo dice).
import { useId, useRef, useState } from "react";
import { SheetDock } from "@/components/ui/bottom-sheet";
import { AmountInput } from "@/components/ui/amount-input";
import { AppIcon } from "@/components/ui/app-icon";
import { Button } from "@/components/ui/button";
import { categoryLook } from "@/components/ui/category-icon";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { PRESET_NAME_MAX, type CapturePreset, type PresetScope } from "@/domain/presets";
import { CATEGORY_CATALOG, type CategoryId, type TransactionType } from "@/domain/transactions";
import { ConfirmDialog } from "@/features/expenses/confirm-dialog";
import type { SheetMember } from "@/features/expenses/shared-types";
import { SplitEditor } from "@/features/expenses/split-editor";
import { evaluateSplit, initialSplit, type SplitDraft } from "@/features/expenses/split-state";
import { SheetError } from "@/features/goals/goal-sheet-frame";
import { OutingSheetFrame } from "@/features/outings/outing-sheet-frame";
import type { WriteError, WriteOutcome, WriteRejectionDetail } from "@/features/shared/write-result";
import { copy } from "@/lib/copy/es";
import { createPresetAction, createPresetFromTransactionAction, deletePresetAction, updatePresetAction } from "./actions";
import { payerLabel, presetRejection, presetSplitDraft, validatePresetFields, type PresetFieldErrors } from "./model";

const t = copy.presets.form;

/** Lo que la hoja enseña del movimiento de origen (07·14d, «Copia»). La copia de verdad la hace el servidor. */
export type PresetSourceMovement = { transactionId: string; type: TransactionType; categoryId: CategoryId; description: string | null; shared: boolean };
export type PresetFormMode = { kind: "create" } | { kind: "edit"; preset: CapturePreset } | { kind: "fromTransaction"; movement: PresetSourceMovement };
type Outcome = WriteOutcome<unknown>;
type Phase = { kind: "idle" } | { kind: "pending" } | { kind: "rejected"; error: WriteError; detail?: WriteRejectionDetail } | { kind: "unknown" };

const field = "relative flex min-h-12 items-center justify-center gap-2 rounded-[14px] text-[length:var(--label-m-size)] font-semibold text-ink shadow-[0_0_0_1.5px_var(--color-border-subtle)] has-[:checked]:shadow-[inset_0_0_0_2px_var(--color-text-primary)] has-[:disabled]:opacity-50";
const radio = "absolute inset-0 m-0 cursor-[inherit] appearance-none rounded-[14px] opacity-0";
const pesos = (minor: string | null) => (minor === null ? null : Number(BigInt(minor) / 100n));

/** El reparto de la hoja como el del atajo: con un solo participante, el 100 % es un porcentaje (el atajo no guarda participantes). */
function splitOf(draft: SplitDraft, amount: number | null, members: readonly SheetMember[]) {
  const ordered = [...members].sort((a, b) => a.joinOrder - b.joinOrder);
  const status = evaluateSplit(draft, amount, members);
  if (draft.participants.length === 1) {
    return { ok: true as const, split: { payerUserId: draft.payerUserId, splitMode: "percent" as const, splitPercents: ordered.map((m) => (draft.participants.includes(m.userId) ? 100 : 0)), partsPesos: null } };
  }
  if (draft.mode === "equal") return { ok: true as const, split: { payerUserId: draft.payerUserId, splitMode: "equal" as const, splitPercents: null, partsPesos: null } };
  if (draft.mode === "percent") {
    const values = ordered.map((m) => Number(draft.percents[m.userId]));
    const valid = values.every((v) => Number.isInteger(v) && v >= 0 && v <= 100) && values[0] + values[1] === 100;
    return valid ? { ok: true as const, split: { payerUserId: draft.payerUserId, splitMode: "percent" as const, splitPercents: values, partsPesos: null } } : { ok: false as const };
  }
  // Por importe: con importe, las partes tienen que sumarlo; sin importe, son una plantilla que se comprueba al anotar.
  if (amount !== null && status.kind !== "ok") return { ok: false as const };
  const parts = Object.fromEntries(ordered.map((m) => [m.userId, draft.amounts[m.userId] ?? ""]));
  return Object.values(parts).every((p) => /^[0-9]{1,9}$/.test(p)) ? { ok: true as const, split: { payerUserId: draft.payerUserId, splitMode: "amount" as const, splitPercents: null, partsPesos: parts } } : { ok: false as const };
}

type Props = {
  mode: PresetFormMode;
  /** Los miembros de la pareja activa, o `null` sin pareja: entonces «La pareja» no se ofrece. */
  members: readonly SheetMember[] | null;
  onClose: () => void;
  onDone: (message: string) => void;
};

export function PresetFormSheet({ mode, members, onClose, onDone }: Props) {
  const editing = mode.kind === "edit" ? mode.preset : null;
  const movement = mode.kind === "fromTransaction" ? mode.movement : null;
  const [name, setName] = useState(editing?.name ?? (movement?.description ? [...movement.description].slice(0, PRESET_NAME_MAX).join("") : undefined) ?? "");
  const [kind, setKind] = useState<TransactionType>(editing?.kind ?? movement?.type ?? "expense");
  const [categoryId, setCategoryId] = useState<CategoryId | null>(editing?.categoryId ?? null);
  const [amount, setAmount] = useState<number | null>(pesos(editing?.amountMinor ?? null));
  const [note, setNote] = useState(editing?.note ?? "");
  // P3: «Solo yo» de entrada; al editar, el del atajo.
  const [scope, setScope] = useState<PresetScope>(editing?.scope ?? "me");
  const [split, setSplit] = useState<SplitDraft | null>(() => {
    if (!members) return null;
    const s = editing?.split;
    if (!s) return initialSplit(members);
    // I1: con solo el pagador, el reparto inicial con ese pagador queda listo por si la persona elige «Elegir reparto».
    if (s.splitMode === null) return { ...initialSplit(members), payerUserId: s.payerUserId };
    return presetSplitDraft({ ...s, splitMode: s.splitMode }, members);
  });
  // Un atajo de la pareja sin reparto (creado desde un movimiento privado) se edita sin él hasta que alguien lo elige. Uno
  // con solo el pagador (I1; ADR-019 §5) también: se edita su pagador y el reparto sigue vacío hasta «Elegir reparto».
  const [withSplit, setWithSplit] = useState(editing ? editing.split !== null && editing.split.splitMode !== null : true);
  const [payerOnly, setPayerOnly] = useState<string | null>(editing?.split?.splitMode === null ? editing.split.payerUserId : null);
  const [errors, setErrors] = useState<PresetFieldErrors>({});
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [deleting, setDeleting] = useState(false);
  const key = useRef(crypto.randomUUID());
  const last = useRef<(() => Promise<Outcome>) | null>(null);
  const statusId = useId();
  const nameId = useId();

  const coupleAllowed = members !== null && kind === "expense";
  const showSplit = mode.kind !== "fromTransaction" && scope === "couple" && members !== null && split !== null && kind === "expense";
  const locked = phase.kind === "pending" || phase.kind === "unknown";
  const choices = CATEGORY_CATALOG.filter((c) => c.kind === kind).map((c) => c.id);

  const run = async (send: () => Promise<Outcome>, success: string) => {
    last.current = send;
    setPhase({ kind: "pending" });
    let outcome: Outcome;
    try { outcome = await send(); } catch { outcome = { status: "unknown" }; }
    if (outcome.status === "ok") { onDone(success); onClose(); return; }
    setPhase(outcome.status === "rejected" ? { kind: "rejected", error: outcome.error, detail: outcome.detail } : { kind: "unknown" });
  };
  const retry = () => { if (last.current) void run(last.current, editing ? t.updated : t.saved); };

  const submit = () => {
    if (locked) return;
    const found = validatePresetFields({ name, amountPesos: amount, note, categoryId: movement ? movement.categoryId : categoryId });
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    const amountPesos = amount === null ? null : String(amount);
    if (movement) {
      void run(() => createPresetFromTransactionAction({ idempotencyKey: key.current, transactionId: movement.transactionId, scope, name: name.trim(), amountPesos }), t.saved);
      return;
    }
    let presetSplit = null;
    if (showSplit && !withSplit && payerOnly !== null) presetSplit = { payerUserId: payerOnly, splitMode: null, splitPercents: null, partsPesos: null };
    if (showSplit && withSplit) {
      const result = splitOf(split!, amount, members!);
      if (!result.ok) { setPhase({ kind: "rejected", error: "invalidSplit" }); return; }
      presetSplit = result.split;
    }
    const fields = { name: name.trim(), kind, categoryId, amountPesos, note: note.trim() === "" ? null : note.trim(), split: presetSplit };
    if (editing) void run(() => updatePresetAction({ ...fields, presetId: editing.id, expectedVersion: editing.version }), t.updated);
    else void run(() => createPresetAction({ ...fields, idempotencyKey: key.current, scope }), t.saved);
  };
  const remove = () => {
    if (!editing) return;
    setDeleting(false);
    void run(() => deletePresetAction({ presetId: editing.id, expectedVersion: editing.version }), t.deleted);
  };

  const title = editing ? t.editTitle : movement ? t.fromTitle : t.newTitle;
  const frame = phase.kind === "unknown" ? "unknown" : phase.kind === "pending" ? "pending" : "idle";
  const copied = movement ? [copy.presets.kind[movement.type], copy.categories[movement.categoryId], movement.description, copy.presets.noAmount].filter(Boolean).join(" · ") : null;

  return (
    <OutingSheetFrame title={title} onClose={onClose} phase={frame} onRetry={retry}>
      <form noValidate onSubmit={(event) => { event.preventDefault(); event.stopPropagation(); submit(); }} className="flex flex-col gap-4">
        <Input id={nameId} label={t.name} value={name} placeholder={t.namePlaceholder} disabled={locked} error={errors.name}
          onChange={(event) => { setName(event.target.value); setErrors((e) => ({ ...e, name: undefined })); }} />
        {movement ? (
          <div className="flex flex-col gap-2.5 rounded-[16px] bg-[var(--comp-preset-copy-bg)] px-3.5 py-3 text-[0.8125rem] leading-[1.45] shadow-[var(--comp-field-inset)]">
            {/* M4 del pase de Impeccable sobre 5ccaded4: en claro, sobre `surface.sunken`, `text.secondary` quedaba en 4,3:1
                (11 y 13 px); sobre `surface.raised`, 4,63:1. En oscuro sigue en `surface.sunken` (5,59:1): `raised` es más
                oscuro que la hoja y la caja casi desaparecía (revisión 2 del #213, NIT 5). */}
            <div><p className="text-[0.6875rem] font-semibold tracking-[0.06em] text-ink-secondary uppercase">{t.copies}</p><p className="font-medium text-ink">{copied}</p></div>
            <div><p className="text-[0.6875rem] font-semibold tracking-[0.06em] text-ink-secondary uppercase">{t.noCopies}</p><p className="text-ink-secondary">{t.noCopiesText}</p></div>
          </div>
        ) : (
          <>
            {editing ? null : (
              <Segmented<TransactionType> role="radiogroup" label={t.type} stretch value={kind} disabled={locked}
                onValueChange={(next) => { setKind(next); setCategoryId(next === "income" ? "income" : null); if (next === "income") setScope("me"); }}
                options={[{ value: "expense", label: copy.presets.kind.expense }, { value: "income", label: copy.presets.kind.income }]} />
            )}
            <fieldset disabled={locked} className="flex flex-col gap-2">
              <legend className="pb-2 text-[length:var(--label-m-size)] font-semibold text-ink">{t.category}</legend>
              <div className="grid grid-cols-4 gap-2">
                {choices.map((id) => (
                  <label key={id} className={`${field} min-h-[64px] cursor-pointer flex-col gap-1 px-1 py-2 text-center text-[0.6875rem]`}>
                    <input type="radio" name={`${nameId}-category`} checked={categoryId === id} onChange={() => { setCategoryId(id); setErrors((e) => ({ ...e, category: undefined })); }} className={radio} aria-label={copy.categories[id]} />
                    <AppIcon name={categoryLook(id).icon} weight="duotone" size={20} />
                    <span aria-hidden="true">{copy.categories[id]}</span>
                  </label>
                ))}
              </div>
              {errors.category ? <p className="text-[0.8125rem] font-medium text-[var(--comp-danger-text-fg)]">{errors.category}</p> : null}
            </fieldset>
          </>
        )}
        <AmountInput label={t.amount} value={amount} placeholder={t.amountPlaceholder} disabled={locked} error={errors.amount} className="w-full" fieldClassName="w-full"
          onValueChange={(next) => { setAmount(next); setErrors((e) => ({ ...e, amount: undefined })); }} />
        {editing ? (
          <p className="flex items-start gap-2 text-[0.8125rem] text-ink-secondary">
            <AppIcon name={editing.scope === "me" ? "lock-simple" : "users-three"} size={16} className="mt-0.5 shrink-0" />
            <span>{copy.presets.scope[editing.scope]}. {t.fixedScope}</span>
          </p>
        ) : (
          <fieldset disabled={locked} className="flex flex-col gap-2">
            <legend className="pb-2 text-[length:var(--label-m-size)] font-semibold text-ink">{t.whose}</legend>
            <div className="grid grid-cols-2 gap-2">
              {(["me", "couple"] as const).map((value) => (
                <label key={value} className={`${field} ${value === "couple" && !coupleAllowed ? "cursor-not-allowed" : "cursor-pointer"}`}>
                  <input type="radio" name={`${nameId}-scope`} checked={scope === value} disabled={value === "couple" && !coupleAllowed} onChange={() => setScope(value)} className={radio} />
                  {scope === value ? <AppIcon name="check" weight="bold" size={16} /> : null}
                  {value === "me" ? t.me : t.couple}
                </label>
              ))}
            </div>
            <p className="text-[0.75rem] text-ink-secondary">{scope === "couple" && movement?.shared ? t.copiesSplit : t.privateHint}</p>
          </fieldset>
        )}
        {showSplit && withSplit ? (
          <div className="flex flex-col gap-2">
            <span className="text-[length:var(--label-m-size)] font-semibold text-ink">{t.split}</span>
            <SplitEditor members={members!} draft={split!} onChange={setSplit} amountPesos={amount} statusId={statusId} disabled={locked} />
          </div>
        ) : showSplit && !withSplit && payerOnly !== null ? (
          <fieldset disabled={locked} className="flex flex-col gap-2">
            <legend className="pb-2 text-[length:var(--label-m-size)] font-semibold text-ink">{t.payer}</legend>
            <div className="grid grid-cols-2 gap-2">
              {members!.map((member) => (
                <label key={member.userId} className={`${field} cursor-pointer`}>
                  <input type="radio" name={`${nameId}-payer`} checked={payerOnly === member.userId} onChange={() => setPayerOnly(member.userId)} className={radio} />
                  {payerOnly === member.userId ? <AppIcon name="check" weight="bold" size={16} /> : null}
                  {payerLabel(member.userId, members!)}
                </label>
              ))}
            </div>
            <p className="text-[0.75rem] text-ink-secondary">{t.splitAtSave}</p>
            <Button variant="secondary" icon="users-three" onClick={() => { setSplit((s) => (s ? { ...s, payerUserId: payerOnly } : s)); setWithSplit(true); }}>{t.chooseSplit}</Button>
          </fieldset>
        ) : showSplit && !withSplit ? (
          <Button variant="secondary" icon="users-three" onClick={() => setWithSplit(true)} disabled={locked}>{t.split}</Button>
        ) : null}
        {movement ? null : (
          <Input label={t.note} value={note} disabled={locked} error={errors.note} onChange={(event) => { setNote(event.target.value); setErrors((e) => ({ ...e, note: undefined })); }} />
        )}
        <p className="text-[0.75rem] leading-[1.45] text-ink-secondary">{t.noForecast}</p>
        <SheetDock>
          {phase.kind === "rejected" ? <SheetError id={`${nameId}-error`}>{presetRejection(phase.error, phase.detail)}</SheetError> : null}
          {phase.kind === "unknown" ? (
            <div role="alert" className="flex flex-col gap-2.5 rounded-[16px] bg-warning-subtle px-3.5 py-3 text-[0.8125rem] font-medium text-ink">
              <span className="flex items-start gap-2.5"><AppIcon name="warning" weight="bold" size={18} className="mt-px shrink-0 text-warning" />{t.unknown}</span>
              <Button variant="secondary" icon="arrow-clockwise" className="self-start" onClick={retry}>{t.retry}</Button>
            </div>
          ) : (
            <Button type="submit" size="lg" icon="check" className="w-full" loading={phase.kind === "pending"} loadingLabel={t.saving}>{t.save}</Button>
          )}
          {editing && phase.kind !== "unknown" ? (
            <Button variant="ghost" icon="trash" className="w-full text-danger" disabled={locked} onClick={() => setDeleting(true)}>{t.delete}</Button>
          ) : null}
        </SheetDock>
      </form>
      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title={t.deleteConfirm.title}
        description={t.deleteConfirm.description}
        cancel={(ref) => <Button ref={ref} variant="ghost" onClick={() => setDeleting(false)}>{t.deleteConfirm.keep}</Button>}
        confirm={<Button variant="danger" onClick={remove}>{t.deleteConfirm.confirm}</Button>}
      />
    </OutingSheetFrame>
  );
}
