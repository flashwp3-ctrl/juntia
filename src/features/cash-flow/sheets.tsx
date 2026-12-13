"use client";
// 011 PR B · T024 y T026 (FR-050 a FR-052, FR-060 a FR-064, FR-074, FR-090; F178-02, F181-01, F181-02). Las tres hojas de
// Flujo: vincular una meta con una cuenta, quitar ese vínculo y declarar el gasto esencial. Todas van en `GuardedSheet` de
// la 009, importado sin modificarlo: no se cierran con una escritura pendiente o de resultado desconocido, y «Reintentar»
// reenvía la misma carga con la misma clave (la clave nace una vez por intención, al pulsar Guardar). Cada borrador se
// envía con lo que se vio AL ABRIR (F181-01): la versión del vínculo de cada meta y la declaración vigente del gasto
// esencial, congeladas en el estado inicial; un cambio de otro lado llega como conflicto (JT903, JT905) y «Cargar lo
// vigente» descarta el borrador y vuelve a montar la hoja con los datos nuevos.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { AmountInput } from "@/components/ui/amount-input";
import { Button } from "@/components/ui/button";
import { InlineNotice } from "@/components/ui/inline-notice";
import { GuardedSheet, useSheetBusy, useSheetReload } from "@/features/credits/guarded-sheet";
import { cop, dateLabel, toPesos } from "@/features/credits/format";
import { WriteUnknown } from "@/features/shared/write-unknown";
import { copy } from "@/lib/copy/es";
import { declareEssentialAction, linkGoalAction, unlinkGoalAction, type CashFlowWriteAction } from "./actions";
import type { EssentialModel, LinkableGoal } from "./model";
import { cashFlowErrorText, type CashFlowError, type CashFlowOutcome } from "./outcome";
import { useCashFlowWrite, type CashFlowPayload } from "./use-cash-flow-write";

const c = copy.cashFlow;
const newKey = () => crypto.randomUUID();
const CONFLICTS: ReadonlySet<CashFlowError> = new Set(["cashFlowLinkConflict", "cashFlowEssentialConflict"]);

/** M2 de la pre-revisión del #193: `stamp` es la identidad del modelo que pinta la pantalla. Tras un conflicto, «Cargar lo
 * vigente» espera a que `router.refresh()` traiga un modelo nuevo; si no, volvería a montar la hoja con lo viejo. */
type WriteOpts = { action: CashFlowWriteAction; run: (p: CashFlowPayload) => Promise<CashFlowOutcome>; onSaved: () => void; onConflict?: () => void; stamp: unknown };
function useSheetWrite({ action, run, onSaved, onConflict, stamp }: WriteOpts) {
  const [error, setError] = useState<CashFlowError | null>(null);
  const [conflictStamp, setConflictStamp] = useState<{ at: unknown } | null>(null);
  const write = useCashFlowWrite({
    action, run,
    onOk: () => { setError(null); onSaved(); },
    onRejected: (r) => { setError(r.error); if (CONFLICTS.has(r.error)) { setConflictStamp({ at: stamp }); onConflict?.(); } },
  });
  useSheetBusy(write.pending || write.locked);
  return { ...write, error, fresh: conflictStamp !== null && conflictStamp.at !== stamp };
}

function ConflictReload({ text, action, onReload, ready }: { text: string; action: string; onReload: () => void; ready: boolean }) {
  return (
    <div role="alert" className="flex flex-col gap-2.5 rounded-[16px] bg-danger-subtle px-3.5 py-3 text-[0.8125rem] leading-[1.45] font-medium text-ink">
      <span className="text-pretty">{text}</span>
      <Button size="sm" variant="secondary" icon="arrow-clockwise" className="self-start" onClick={onReload} loading={!ready} loadingLabel={c.reloading}>{action}</Button>
    </div>
  );
}

function WriteFeedback({ write, conflict }: { write: ReturnType<typeof useSheetWrite>; conflict: { text: string; action: string } }) {
  const s = write.state;
  const reload = useSheetReload();
  if (s.phase === "unknown") return <WriteUnknown checking={s.checking} notFound={s.notFound} message={s.notice ? `${cashFlowErrorText(s.notice)} ${copy.writes.unknown}` : undefined} onRetry={() => void write.retry()} onCheck={() => void write.checkStatus()} />;
  if (write.error && CONFLICTS.has(write.error) && reload) return <ConflictReload text={conflict.text} action={conflict.action} onReload={reload} ready={write.fresh} />;
  if (write.error) return <InlineNotice tone="danger" icon="warning-circle">{cashFlowErrorText(write.error)}</InlineNotice>;
  return null;
}

function SheetActions({ children }: { children: ReactNode }) {
  return <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">{children}</div>;
}

type Base = { open: boolean; onOpenChange: (open: boolean) => void; onSaved: (message: string) => void; onConflict?: () => void; stamp: unknown };

// ---------------------------------------------------------------------------------------------------------------------
// Vincular una meta (FR-050 a FR-052): las metas del contexto; la que ya está en esta cuenta va marcada y no se reenvía.
// ---------------------------------------------------------------------------------------------------------------------
export type LinkTarget = { itemId: string; name: string };
export function LinkGoalSheet({ open, onOpenChange, account, goals, accountName, ...rest }: Base & { account: LinkTarget | null; goals: readonly LinkableGoal[]; accountName: (itemId: string) => string | null }) {
  return (
    <GuardedSheet open={open && account !== null} onOpenChange={onOpenChange} title={account ? c.linkSheet.title(account.name) : ""} description={c.linkSheet.description} adaptive>
      {open && account ? <LinkForm account={account} goals={goals} accountName={accountName} {...rest} onCancel={() => onOpenChange(false)} /> : null}
    </GuardedSheet>
  );
}

function LinkForm({ account, goals, accountName, onSaved, onConflict, onCancel, stamp }: { account: LinkTarget; goals: readonly LinkableGoal[]; accountName: (itemId: string) => string | null; onSaved: (m: string) => void; onConflict?: () => void; onCancel: () => void; stamp: unknown }) {
  // F181-01: la versión del vínculo de cada meta, tal como estaba al abrir la hoja. Un refresco por detrás no la cambia.
  const [opened] = useState(() => new Map(goals.map((g) => [g.id, g.linkVersion] as const)));
  const [choice, setChoice] = useState<string | null>(null);
  const write = useSheetWrite({ action: "link_goal_to_account", run: linkGoalAction, onSaved: () => onSaved(c.linkSheet.saved), onConflict, stamp });
  const busy = write.pending || write.locked;
  const submit = () => {
    if (choice === null) return;
    void write.submit({ idempotencyKey: newKey(), goalId: choice, itemId: account.itemId, expectedVersion: opened.get(choice) ?? null });
  };
  return (
    <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      {goals.length === 0 ? <InlineNotice icon="info">{c.linkSheet.none}</InlineNotice> : (
        <fieldset className="flex flex-col gap-2">
          <legend className="sr-only">{c.linkSheet.legend}</legend>
          {goals.map((g) => {
            const here = g.itemId === account.itemId;
            const elsewhere = g.itemId !== null && !here ? accountName(g.itemId) : null;
            const meta = here ? c.linkSheet.here : elsewhere ? c.linkSheet.elsewhere(elsewhere) : c.linkSheet.noAccount;
            return (
              <label key={g.id} className={`flex min-h-11 items-center gap-3 rounded-[16px] px-3.5 py-3 shadow-[inset_0_0_0_1.5px_var(--color-border-subtle)] has-[:checked]:shadow-[inset_0_0_0_2px_var(--color-action-primary)] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--color-focus-ring)] ${here ? "cursor-default" : "cursor-pointer"}`}>
                <input type="radio" name="link-goal" value={g.id} checked={choice === g.id} onChange={() => setChoice(g.id)} disabled={busy || here} className="size-4 shrink-0 accent-[var(--color-action-primary)]" />
                <span className="flex min-w-0 flex-col">
                  <span className="text-[length:var(--label-m-size)] font-semibold break-words text-ink">{g.name}</span>
                  <span className="text-[length:var(--body-s-size)] text-ink-secondary">{g.status === "completed" ? `${meta} · ${c.linkSheet.completed}` : meta}</span>
                </span>
              </label>
            );
          })}
        </fieldset>
      )}
      <WriteFeedback write={write} conflict={{ text: c.linkSheet.conflict, action: c.linkSheet.reload }} />
      <SheetActions>
        <Button variant="ghost" onClick={onCancel} disabled={busy}>{c.linkSheet.cancel}</Button>
        {goals.length > 0 ? <Button type="submit" icon="link" loading={write.pending} loadingLabel={copy.primitives.loading} disabled={write.locked || choice === null}>{c.linkSheet.save}</Button> : null}
      </SheetActions>
    </form>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// Quitar el vínculo: la meta sigue igual; solo deja de mostrarse como apartado en esta cuenta.
// ---------------------------------------------------------------------------------------------------------------------
// A1 de la pre-revisión del #193: la vista deriva el nombre y la versión de la meta del modelo vivo (como item-detail.tsx de
// la 010). Así «Cargar lo vigente» vuelve a montar la hoja con la versión nueva. F193-01: `onUnresolved` le avisa de una
// escritura en curso o desconocida, para que el modelo vivo no desmonte la hoja y con ella la clave y la carga.
export type UnlinkTarget = { goalId: string; goalName: string; linkVersion: number };
export function UnlinkGoalSheet({ open, onOpenChange, target, onUnresolved, onSaved, onConflict, stamp }: Base & { target: UnlinkTarget | null; onUnresolved: (unresolved: boolean) => void }) {
  return (
    <GuardedSheet open={open && target !== null} onOpenChange={onOpenChange} title={target ? c.linkSheet.unlinkTitle(target.goalName) : ""} description={c.linkSheet.unlinkBody} adaptive>
      {open && target ? <UnlinkBody target={target} onUnresolved={onUnresolved} onSaved={onSaved} onConflict={onConflict} stamp={stamp} onCancel={() => onOpenChange(false)} /> : null}
    </GuardedSheet>
  );
}

function UnlinkBody({ target, onUnresolved, onSaved, onConflict, onCancel, stamp }: { target: UnlinkTarget; onUnresolved: (unresolved: boolean) => void; onSaved: (m: string) => void; onConflict?: () => void; onCancel: () => void; stamp: unknown }) {
  const [openedVersion] = useState(target.linkVersion);
  const write = useSheetWrite({ action: "unlink_goal_from_account", run: unlinkGoalAction, onSaved: () => onSaved(c.linkSheet.unlinked), onConflict, stamp });
  const busy = write.pending || write.locked;
  useEffect(() => { onUnresolved(busy); return () => onUnresolved(false); }, [onUnresolved, busy]);
  return (
    <div className="flex flex-col gap-4">
      <WriteFeedback write={write} conflict={{ text: c.linkSheet.conflict, action: c.linkSheet.reload }} />
      <SheetActions>
        <Button variant="ghost" onClick={onCancel} disabled={busy}>{c.linkSheet.cancel}</Button>
        <Button variant="danger" icon="link-break" loading={write.pending} loadingLabel={copy.primitives.loading} disabled={busy}
          onClick={() => void write.submit({ idempotencyKey: newKey(), goalId: target.goalId, expectedVersion: openedVersion })}>{c.linkSheet.unlinkAction}</Button>
      </SheetActions>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// Gasto esencial (FR-060 a FR-064): el importe de un mes, en pesos enteros. «Sigue igual» confirma el vigente con la fecha
// de hoy (mismo importe, declaración nueva). La vigente se congela al abrir (F181-01): si otra la reemplazó, JT905.
// ---------------------------------------------------------------------------------------------------------------------
export function EssentialSheet({ open, onOpenChange, context, current, currentId, showAuthor, ...rest }: Base & { context: "me" | "us"; current: EssentialModel | null; currentId: string | null; showAuthor: boolean }) {
  return (
    <GuardedSheet open={open} onOpenChange={onOpenChange} title={c.essentialSheet.title} description={c.essentialSheet.description[context]} adaptive>
      {open ? <EssentialForm context={context} current={current} currentId={currentId} showAuthor={showAuthor} {...rest} onCancel={() => onOpenChange(false)} /> : null}
    </GuardedSheet>
  );
}

function EssentialForm({ context, current, currentId, showAuthor, onSaved, onConflict, onCancel, stamp }: { context: "me" | "us"; current: EssentialModel | null; currentId: string | null; showAuthor: boolean; onSaved: (m: string) => void; onConflict?: () => void; onCancel: () => void; stamp: unknown }) {
  const [expectedCurrentId] = useState(currentId);
  const [shown] = useState(current);
  const [amount, setAmount] = useState<number | null>(null);
  const [tried, setTried] = useState(false);
  // Qué botón se pulsó, para el aviso: una ref, porque el resultado llega en el cierre del envío, no en el render siguiente.
  const kept = useRef(false);
  const write = useSheetWrite({ action: "declare_essential_expense", run: declareEssentialAction, onSaved: () => onSaved(kept.current ? c.essentialSheet.kept : c.essentialSheet.saved), onConflict, stamp });
  const busy = write.pending || write.locked;
  const value = toPesos(amount);
  const amountError = tried && (value === null || value < 1n) ? c.essentialSheet.required : undefined;
  const send = (pesos: bigint, keep: boolean) => {
    kept.current = keep;
    void write.submit({ idempotencyKey: newKey(), context, amount: pesos.toString(), expectedCurrentId });
  };
  const submit = () => {
    setTried(true);
    if (value === null || value < 1n) return;
    send(value, false);
  };
  return (
    <form className="flex flex-col gap-4" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
      {shown ? (
        <p className="text-[length:var(--body-s-size)] leading-[1.5] text-pretty text-ink">
          {c.essentialSheet.current(cop(shown.amount), dateLabel(shown.declaredOn), showAuthor ? shown.author : null)}
        </p>
      ) : null}
      <AmountInput label={c.essentialSheet.amount} value={amount} onValueChange={setAmount} error={amountError} disabled={busy} />
      <WriteFeedback write={write} conflict={{ text: c.essentialSheet.conflict, action: c.essentialSheet.reload }} />
      <SheetActions>
        <Button variant="ghost" onClick={onCancel} disabled={busy}>{c.essentialSheet.cancel}</Button>
        {shown ? <Button variant="secondary" icon="equals" disabled={busy} onClick={() => send(shown.amount, true)}>{c.essentialSheet.keep}</Button> : null}
        <Button type="submit" icon="check" loading={write.pending} loadingLabel={copy.primitives.loading} disabled={busy}>{c.essentialSheet.save}</Button>
      </SheetActions>
    </form>
  );
}
