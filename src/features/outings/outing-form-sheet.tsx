"use client";
// 006 PR B · T053 · Crear y editar un plan (06·2; FR-001, FR-071). Solo el nombre es obligatorio; tipo, fechas y presupuesto
// son opcionales, y el presupuesto vacío es «sin presupuesto», nunca $0 (DEC-R01). Sin campo de foto (portadas trasladadas,
// P-1 d). «De quién es» empieza en el contexto actual ([P]) y solo se elige al crear: un plan no cambia de alcance. Editar
// lleva la versión leída: con una versión vieja falla, no cambia nada y lo dice (16.15). Resultado desconocido: campos
// bloqueados, «Reintentar» con la misma clave y «Comprobar estado».
import { useRouter } from "next/navigation";
import { SheetDock } from "@/components/ui/bottom-sheet";
import { useCallback, useId, useState } from "react";
import { AmountInput } from "@/components/ui/amount-input";
import { AppIcon } from "@/components/ui/app-icon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAccount } from "@/features/account/account-context";
import { SheetError } from "@/features/goals/goal-sheet-frame";
import { useWrite } from "@/features/shared/use-write";
import type { WriteError } from "@/features/shared/write-result";
import { WriteUnknown } from "@/features/shared/write-unknown";
import { copy } from "@/lib/copy/es";
import { createOutingAction, outingWriteStatusAction, updateOutingAction, type SavedOuting } from "./actions";
import { outingIcon } from "./format";
import { outingRejection, type OutingError, type OutingSummary } from "./model";
import { OutingSheetFrame } from "./outing-sheet-frame";

const TYPES = ["trip", "outing", "event", "other"] as const;
/** `fixedScope`: al crear desde Anotar, el alcance es el del contexto de la hoja y no se elige (F130-6; FR-050). */
type Mode = { kind: "create"; scope: "me" | "couple"; fixedScope?: boolean } | { kind: "edit"; outing: OutingSummary };
type Payload = { idempotencyKey: string; name: string; startsOn: string | null; endsOn: string | null; budgetPesos: string | null;
  outingType: (typeof TYPES)[number] | null; scope?: "me" | "couple"; outingId?: string; expectedVersion?: number };

const OUTING_ERRORS: readonly WriteError[] = ["outingNotFound", "outingClosed", "outingIncompatible", "outingSelectionChanged", "invalidOutingName", "invalidOutingDates", "outingRelayDenied"];
const dateField = "min-h-12 w-full rounded-[var(--radius-md)] bg-sunken px-3 text-[length:max(var(--field-text-min),var(--body-m-size))] font-medium text-ink shadow-[var(--comp-field-inset)] disabled:opacity-60";

export function OutingFormSheet({ mode, onClose, onDone }: { mode: Mode; onClose: () => void; onDone?: (saved: SavedOuting) => void }) {
  const router = useRouter();
  const couple = useAccount()?.couple === "active";
  const editing = mode.kind === "edit" ? mode.outing : null;
  const [name, setName] = useState(editing?.name ?? "");
  const [scope, setScope] = useState<"me" | "couple">(editing ? editing.scope : mode.kind === "create" ? mode.scope : "me");
  const [outingType, setOutingType] = useState<Payload["outingType"]>(editing?.outingType ?? null);
  const [startsOn, setStartsOn] = useState(editing?.startsOn ?? "");
  const [endsOn, setEndsOn] = useState(editing?.endsOn ?? "");
  const [budget, setBudget] = useState<number | null>(editing?.budgetMinor ? Number(editing.budgetMinor / 100n) : null);
  const [invalid, setInvalid] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  const [key, setKey] = useState(() => crypto.randomUUID());
  const id = useId();
  const datesError = startsOn && endsOn && endsOn < startsOn ? copy.outings.errors.invalidOutingDates : null;

  const run = useCallback((payload: Payload) => (payload.outingId ? updateOutingAction(payload) : createOutingAction(payload)), []);
  const check = useCallback((input: { action: string; idempotencyKey: string }) => outingWriteStatusAction<SavedOuting>(input), []);
  const onRejected = useCallback((error: WriteError) => { if (error === "versionConflict") { setConflict(true); router.refresh(); } }, [router]);
  const write = useWrite<Payload, SavedOuting>({ action: editing ? "update_outing" : "create_outing", run, check,
    onOk: (saved) => { onDone?.(saved); onClose(); }, onRejected });
  const locked = write.locked || write.pending || conflict;

  const submit = () => {
    if (conflict) return;
    const trimmed = name.trim();
    if (trimmed === "" || [...trimmed].length > 60) { setInvalid(copy.outings.errors.invalidOutingName); return; }
    if (datesError) { setInvalid(datesError); return; }
    setInvalid(null);
    const base = { idempotencyKey: key, name: trimmed, startsOn: startsOn || null, endsOn: endsOn || null, budgetPesos: budget === null ? null : String(budget), outingType };
    void write.submit(editing ? { ...base, outingId: editing.id, expectedVersion: editing.version }
      : { ...base, scope: mode.kind === "create" && mode.fixedScope ? mode.scope : scope });
  };
  // «Revisar» adopta lo vigente (la hoja recibe el plan releído) con una clave nueva; solo entonces se puede guardar.
  const review = () => {
    if (editing) { setName(editing.name); setOutingType(editing.outingType ?? null); setStartsOn(editing.startsOn ?? ""); setEndsOn(editing.endsOn ?? "");
      setBudget(editing.budgetMinor ? Number(editing.budgetMinor / 100n) : null); }
    setConflict(false); setKey(crypto.randomUUID()); write.reset(); router.refresh(); };
  const rejected = write.state.phase === "rejected" && !conflict ? write.state.error : null;
  const message = invalid ?? (rejected ? (OUTING_ERRORS.includes(rejected) ? outingRejection(rejected as OutingError, { plan: name }) : `${copy.outings.form.rejected} ${copy.errors.unexpected}`) : null);
  const phase = write.state.phase === "unknown" ? "unknown" : write.pending ? "pending" : "idle";

  return (
    <OutingSheetFrame title={editing ? copy.outings.form.editTitle : copy.outings.form.createTitle} onClose={onClose} phase={phase} onRetry={() => void write.retry()}>
      <form noValidate onSubmit={(event) => { event.preventDefault(); event.stopPropagation(); submit(); }} className="flex flex-col gap-4">
        <Input label={copy.outings.form.name} value={name} maxLength={60} disabled={locked} help={copy.outings.form.counter([...name].length)}
          onChange={(event) => { setName(event.target.value); setInvalid(null); }} />
        {editing || (mode.kind === "create" && mode.fixedScope) ? null : (
          <fieldset disabled={locked} className="flex flex-col gap-2">
            <legend className="pb-2 text-[length:var(--label-m-size)] font-semibold text-ink">{copy.outings.form.scope}</legend>
            <div className="grid grid-cols-2 gap-2">
              {(["me", "couple"] as const).map((value) => (
                <label key={value} className={`relative flex min-h-12 items-center justify-center gap-2 rounded-[14px] text-[length:var(--label-m-size)] font-semibold text-ink shadow-[0_0_0_1.5px_var(--color-border-subtle)] has-[:checked]:shadow-[inset_0_0_0_2px_var(--color-text-primary)] has-[:disabled]:opacity-50 ${value === "couple" && !couple ? "cursor-not-allowed" : "cursor-pointer"}`}>
                  <input type="radio" name={`${id}-scope`} value={value} checked={scope === value} disabled={value === "couple" && !couple} onChange={() => setScope(value)} className="absolute inset-0 m-0 cursor-[inherit] appearance-none rounded-[14px] opacity-0" />
                  <AppIcon name={value === "me" ? "lock-simple" : "users-three"} size={17} />
                  {value === "me" ? copy.outings.form.scopeMe : copy.outings.form.scopeCouple}
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <fieldset disabled={locked} className="flex flex-col gap-2">
          <legend className="pb-2 text-[length:var(--label-m-size)] font-semibold text-ink">{copy.outings.form.type}</legend>
          <div className="grid grid-cols-4 gap-2">
            {TYPES.map((type) => (
              <label key={type} className="relative flex min-h-[64px] cursor-pointer flex-col items-center justify-center gap-1 rounded-[14px] px-1 py-2 text-center text-[0.75rem] font-semibold text-ink shadow-[0_0_0_1.5px_var(--color-border-subtle)] has-[:checked]:shadow-[inset_0_0_0_2px_var(--color-text-primary)]">
                <input type="checkbox" checked={outingType === type} onChange={() => setOutingType(outingType === type ? null : type)} className="absolute inset-0 m-0 cursor-pointer appearance-none rounded-[14px] opacity-0" aria-label={copy.outings.types[type]} />
                <AppIcon name={outingIcon[type]} weight="regular" size={22} />
                <span aria-hidden="true">{copy.outings.types[type]}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1.5 text-[length:var(--label-m-size)] font-semibold text-ink">
            {copy.outings.form.startsOn}
            <input type="date" value={startsOn} disabled={locked} onChange={(event) => { setStartsOn(event.target.value); setInvalid(null); }} className={dateField} />
          </label>
          <label className="flex flex-col gap-1.5 text-[length:var(--label-m-size)] font-semibold text-ink">
            {copy.outings.form.endsOn}
            <input type="date" value={endsOn} min={startsOn || undefined} disabled={locked} aria-invalid={datesError ? true : undefined} aria-describedby={datesError ? `${id}-dates` : undefined}
              onChange={(event) => { setEndsOn(event.target.value); setInvalid(null); }} className={dateField} />
          </label>
        </div>
        {datesError ? <p id={`${id}-dates`} role="alert" className="-mt-2 text-[0.8125rem] font-medium text-[var(--comp-danger-text-fg)]">{datesError}</p> : null}
        <AmountInput label={copy.outings.form.budget} value={budget} onValueChange={(next) => { setBudget(next); setInvalid(null); }} disabled={locked} className="w-full" fieldClassName="w-full" />
        <p className="-mt-2 text-[0.75rem] text-ink-secondary">{copy.outings.form.budgetHelp}</p>
        {conflict ? (
          <div role="alert" className="flex flex-col gap-2.5 rounded-[16px] bg-warning-subtle px-3.5 py-3 text-[0.8125rem] font-medium text-ink">
            <span className="flex items-start gap-2.5"><AppIcon name="warning" weight="bold" size={18} className="mt-px shrink-0 text-warning" />{copy.outings.form.conflict}</span>
            <Button variant="secondary" icon="arrow-clockwise" className="self-start" onClick={review}>{copy.outings.form.review}</Button>
          </div>
        ) : null}
        <SheetDock>
          {message && message !== datesError ? <SheetError id={`${id}-error`}>{message}</SheetError> : null}
          {conflict ? null : write.state.phase === "unknown" ? (
            <WriteUnknown checking={write.state.checking} notFound={write.state.notFound} onRetry={() => void write.retry()} onCheck={() => void write.checkStatus()} />
          ) : (
            <Button type="submit" size="lg" icon="check" className="w-full" loading={write.pending} loadingLabel={copy.outings.form.submitting}>
              {editing ? copy.outings.form.submitEdit : copy.outings.form.submitCreate}
            </Button>
          )}
        </SheetDock>
      </form>
    </OutingSheetFrame>
  );
}
