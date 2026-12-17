"use client";
// T050 (spec 003, PR C) / FR-031–FR-036, FR-041, FR-059; US-8.2–8.9; precisión F47-4; 04·10 A2–A5; decisión 20.3
// (ChangePreview aprobado en su forma). Hoja por debajo de 768 px y diálogo de 520 desde 768 (COMPONENT_SPECIFICATIONS,
// «Flujo Mover a Pareja»).
//   A2  importe y pagador fijos («Se mantiene», ADR-001 punto 2); se eligen participantes y reparto.
//   A3  ChangePreview: solo cifras de quien mira (privados, su parte, el gasto de Nosotros y el saldo), antes y después,
//       con el aviso de visibilidad. Las de antes las lee una Server Action al pedir la vista previa.
//   A3b confirmando, con los campos bloqueados.
//   A4  lo hace el proveedor con `onDone`: pasa a Nosotros, resalta la fila «movido desde Yo» y avisa con «Deshacer».
//   A5  rechazo confirmado: dice que no se movió y que sigue en Yo. Resultado desconocido: nunca lo afirma, conserva la clave
//       y bloquea la intención; «Reintentar» idéntico y «Comprobar estado» (`write_status`); cerrar pregunta antes.
import { useCallback, useId, useState, useSyncExternalStore , useEffect , useRef } from "react";
import { BottomSheet, SheetCloseButton, SheetDock } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { DialogTitle, Modal } from "@/components/ui/modal";
import { AppIcon } from "@/components/ui/app-icon";
import { computeBalance } from "@/domain/balances";
import type { Allocation } from "@/domain/allocations";
import { formatMoney, parseAmountMinor, type Money } from "@/domain/money";
import { useWrite , TIMED_OUT, withTimeout } from "@/features/shared/use-write";
import { WriteUnknown } from "@/features/shared/write-unknown";
import { copy } from "@/lib/copy/es";
import { monthName } from "@/lib/format";
import { ConfirmDialog, useCloseThen } from "./confirm-dialog";
import { SplitEditor } from "./split-editor";
import { evaluateSplit, initialSplit, splitPayload, type SplitDraft } from "./split-state";
import type { MovePreviewBase, MoveResult, ReclassifyPayload, SharedActions, SheetMember } from "./shared-types";
import Link from "next/link";
import { outingRejection, type PickerPlan } from "@/features/outings/model";
import type { ExpensePlanSource } from "@/features/outings/outing-picker";
import type { SavedTransaction } from "./types";

const WIDE = "(min-width: 768px)";
const subscribeWide = (onChange: () => void) => {
  if (typeof window.matchMedia !== "function") return () => {};
  const query = window.matchMedia(WIDE);
  query.addEventListener?.("change", onChange);
  return () => query.removeEventListener?.("change", onChange);
};
const readWide = () => typeof window.matchMedia === "function" && window.matchMedia(WIDE).matches;
const money = (amountMinor: bigint): Money => ({ amountMinor, currency: "COP" });
const abs = (value: bigint) => (value < 0n ? -value : value);

type PreviewRow = { label: string; before: Money; after: Money };
type Preview = { rows: PreviewRow[]; myShare: Money; done: string };

/**
 * ChangePreview: el después a partir del antes y del reparto elegido (FR-041: solo cifras de quien mira). El saldo sigue el
 * cálculo de `computeBalance`: quien pagó suma el importe y cada uno resta lo que le corresponde.
 */
export function movePreview(base: MovePreviewBase, amount: Money, allocations: readonly Allocation[], members: readonly SheetMember[]): Preview {
  const me = members.find((member) => member.isMe)!;
  const partner = members.find((member) => !member.isMe)!;
  const mine = allocations.find((part) => part.userId === me.userId)?.amount.amountMinor ?? 0n;
  const net = (userId: string) => BigInt(base.balance.find((row) => row.userId === userId)?.netMinor ?? "0");
  const ordered = [...members].sort((a, b) => a.joinOrder - b.joinOrder).map((member) => ({ userId: member.userId, joinOrder: member.joinOrder }));
  const delta = computeBalance([{ amount, payerUserId: me.userId, status: "active", allocations }], [], ordered);
  const myAfter = net(me.userId) + (delta.find((row) => row.userId === me.userId)?.net.amountMinor ?? 0n);
  const myBefore = net(me.userId);
  const owes = (value: bigint) => (value > 0n ? copy.move.preview.owes(partner.name, me.name) : value < 0n ? copy.move.preview.owes(me.name, partner.name) : copy.move.preview.settled);
  const label = myAfter !== 0n ? owes(myAfter) : owes(myBefore);
  const done = myAfter === 0n ? copy.move.doneSettled
    : myAfter > 0n ? copy.move.done(partner.name, me.name, formatMoney(money(myAfter))) : copy.move.done(me.name, partner.name, formatMoney(money(-myAfter)));
  return {
    myShare: money(mine), done,
    rows: [
      { label: copy.move.preview.private, before: parseAmountMinor(base.privateMinor), after: money(BigInt(base.privateMinor) - amount.amountMinor) },
      { label: copy.move.preview.sharedPart, before: parseAmountMinor(base.sharedPartMinor), after: money(BigInt(base.sharedPartMinor) + mine) },
      { label: copy.move.preview.couple, before: parseAmountMinor(base.coupleTotalMinor), after: money(BigInt(base.coupleTotalMinor) + amount.amountMinor) },
      { label, before: money(abs(myBefore)), after: money(abs(myAfter)) },
    ],
  };
}

type MoveDialogProps = {
  /** 006 PR B: el plan del gasto (GET /api/planes/gasto/{id}). Sin él, no se avisa ni se bloquea antes; el servidor decide igual. */
  planOf?: ExpensePlanSource["load"];
  transaction: SavedTransaction;
  idempotencyKey: string;
  members: readonly SheetMember[];
  actions: SharedActions;
  onClose: () => void;
  onDone: (result: MoveResult, message: string) => void;
};

export default function MoveDialog({ transaction, idempotencyKey, members, actions, onClose, onDone, planOf }: MoveDialogProps) {
  // 006 PR B (Q23; 06·9d; F130-3): el plan del gasto, en cuatro estados: cargando, sin plan, con plan o error. Uno personal
  // cerrado bloquea la operación antes de empezar; uno personal activo se pierde (el compartido no lleva plan) y se dice;
  // uno de la pareja pasa al compartido. No se confirma sin una lectura válida, y al confirmar se vuelve a leer: si la
  // asociación cambió, se dice y no se envía. El aviso final sale de lo que hizo el servidor (outing, outing_dropped).
  type PlanRead = { state: "loading" } | { state: "ready"; plan: PickerPlan | null } | { state: "error" };
  const [planRead, setPlanRead] = useState<PlanRead>(() => (planOf ? { state: "loading" } : { state: "ready", plan: null }));
  const [planChanged, setPlanChanged] = useState(false);
  const readPlan = useCallback(async (): Promise<PlanRead> => {
    if (!planOf) return { state: "ready", plan: null };
    // F130-16: con el mismo límite que las escrituras (WRITE_TIMEOUT_MS). Una lectura colgada termina en el estado de error
    // recuperable (Reintentar) y su respuesta tardía ya no cuenta: la carrera la ganó el límite, y no se envía nada.
    const result = await withTimeout(planOf({ transactionId: transaction.id, purpose: "move" }).catch(() => ({ ok: false as const })));
    return result !== TIMED_OUT && result.ok ? { state: "ready", plan: result.current } : { state: "error" };
  }, [planOf, transaction.id]);
  const loadPlan = useCallback(async () => { setPlanRead({ state: "loading" }); setPlanRead(await readPlan()); }, [readPlan]);
  useEffect(() => {
    let live = true;
    void readPlan().then((next) => { if (live) setPlanRead(next); });
    return () => { live = false; };
  }, [readPlan]);
  const plan = planRead.state === "ready" ? planRead.plan : null;
  const planReady = planRead.state === "ready";
  const blocked = plan !== null && plan.scope === "me" && plan.status === "closed";
  const sameAssociation = (a: PickerPlan | null, b: PickerPlan | null) => (a?.id ?? null) === (b?.id ?? null) && a?.status === b?.status && a?.scope === b?.scope;
  const wide = useSyncExternalStore(subscribeWide, readWide, () => false);
  const amount = parseAmountMinor(transaction.amountMinor);
  const pesos = Number(amount.amountMinor / 100n);
  const me = members.find((member) => member.isMe)!;
  const partner = members.find((member) => !member.isMe)!;
  const title = transaction.description ?? copy.categories[transaction.categoryId];
  const [step, setStep] = useState<"choose" | "preview">("choose");
  const [split, setSplit] = useState<SplitDraft>(() => ({ ...initialSplit(members), payerUserId: me.userId }));
  const [base, setBase] = useState<{ state: "loading" } | { state: "ready"; value: MovePreviewBase } | { state: "failed" }>({ state: "loading" });
  const [confirmingClose, setConfirmingClose] = useState(false);
  const after = useCloseThen();
  const [rejectedShown, setRejectedShown] = useState(false);
  const statusId = `${useId()}-split`;
  const status = evaluateSplit(split, pesos, members);
  const payload = splitPayload(split, status, members);
  const preview = base.state === "ready" && status.kind === "ok" ? movePreview(base.value, amount, status.allocations, members) : null;

  const run = useCallback((input: ReclassifyPayload) => actions.reclassify!(input), [actions]);
  const check = useCallback((input: Parameters<SharedActions["check"]>[0]) => actions.check(input), [actions]);
  const finish = (result: MoveResult) => {
    const base = preview?.done ?? copy.move.donePrefix;
    // F130-14: el aviso depende solo de lo que devolvió el servidor: el plan que conservó (con su nombre) o que quedó sin plan
    // (sin nombre: outing_dropped no lo trae, y el de la lectura anterior puede ser otro dentro de la ventana de F130-11).
    const note = result.outing ? copy.outings.move.carried(result.outing.name) : result.outingDropped ? copy.outings.move.droppedDone : null;
    onDone(result, note ? `${base}. ${note}` : base);
  };
  const write = useWrite<ReclassifyPayload, MoveResult>({ action: "reclassify_to_shared", run, check, onOk: finish, onRejected: () => setRejectedShown(true) });

  const loadPreview = useCallback(async () => {
    setBase({ state: "loading" });
    const result = await (actions.previewMove?.({ transactionId: transaction.id }) ?? Promise.resolve({ ok: false as const })).catch(() => ({ ok: false as const }));
    setBase(result.ok ? { state: "ready", value: result.value } : { state: "failed" });
  }, [actions, transaction.id]);
  const toPreview = () => { setStep("preview"); void loadPreview(); };

  // F130-10: «confirmación en curso» mientras se vuelve a leer la asociación: no hay una segunda confirmación, ni volver,
  // ni cerrar; y una continuación de una confirmación abandonada (el diálogo se desmontó) no envía nada (token).
  const [confirmingRead, setConfirmingRead] = useState(false);
  const confirmToken = useRef(0);
  useEffect(() => () => { confirmToken.current += 1; }, []);
  const confirm = async () => {
    if (!payload || !planReady || blocked || confirmingRead || write.pending || write.locked) return;
    const token = ++confirmToken.current;
    setConfirmingRead(true);
    // F130-3: la asociación se vuelve a leer justo antes de enviar; si cambió (o falla la lectura), no se envía.
    // F130-11: esta segunda lectura reduce la ventana, pero NO es una garantía atómica: cambiar la etiqueta de un gasto no
    // sube su versión (Q15), así que entre esta GET y la escritura la asociación puede cambiar. Lo que el servidor haga con
    // el plan se dice con su respuesta (outing, outing_dropped). Riesgo residual aceptado por los fundadores (1 dic 2026,
    // «Sí, ratificado»); el control de concurrencia de la asociación queda para antes de abrir al público (MVP-2).
    const latest = await readPlan();
    if (token !== confirmToken.current) return;
    setConfirmingRead(false);
    if (latest.state !== "ready") { setPlanRead(latest); return; }
    if (!sameAssociation(latest.plan, plan)) { setPlanRead(latest); setPlanChanged(true); return; }
    setPlanChanged(false);
    const { payerUserId: _payer, ...rest } = payload;
    void _payer;
    void write.submit({ idempotencyKey, transactionId: transaction.id, expectedVersion: transaction.version, ...rest });
  };

  const requestClose = (next: boolean) => {
    if (next) return;
    if (write.state.phase === "pending" || confirmingRead) return;
    if (write.locked) { setConfirmingClose(true); return; }
    if (step === "preview" && !rejectedShown) { setStep("choose"); return; }
    onClose();
  };

  const header = (
    <div className="grid grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] items-center gap-2">
      <span />
      <div className="flex min-w-0 flex-col items-center text-center">
        <p className="max-w-full truncate text-[0.75rem] font-medium text-[var(--comp-field-muted-fg)]">{title}</p>
        <DialogTitle className="font-serif text-[1.4375rem] leading-[1.04] font-medium tracking-[-0.015em] text-balance">{copy.move.action}</DialogTitle>
      </div>
      <SheetCloseButton label={copy.annotate.close} />
    </div>
  );

  const blockedView = plan ? (
    <div className="flex flex-col gap-3" data-move-blocked="">
      <p role="alert" className="rounded-[16px] bg-warning-subtle px-3.5 py-3 text-[0.875rem] font-medium text-ink">{outingRejection("outingClosed", { plan: plan.name, action: "move" })}</p>
      <Button size="lg" variant="secondary" className="w-full" onClick={onClose}>{copy.outings.move.understood}</Button>
      <Link href={`/actividad/planes/${plan.id}`} onClick={onClose} className="inline-flex min-h-11 items-center justify-center gap-2 text-[length:var(--label-m-size)] font-semibold text-ink underline-offset-4 hover:underline">
        <AppIcon name="arrow-clockwise" size={16} />{copy.outings.move.reopen(plan.name)}
      </Link>
    </div>
  ) : null;
  const planNote = planRead.state === "loading" ? (
    <p role="status" className="text-[0.8125rem] text-[var(--comp-field-muted-fg)]" data-move-plan="loading">{copy.outings.move.loading}</p>
  ) : planRead.state === "error" ? (
    <div role="alert" className="flex flex-col gap-2 rounded-[16px] bg-warning-subtle px-3.5 py-3 text-[0.8125rem] font-medium text-ink" data-move-plan="error">
      <span>{copy.outings.move.readFailed}</span>
      <Button variant="secondary" icon="arrow-clockwise" onClick={() => void loadPlan()}>{copy.outings.move.retry}</Button>
    </div>
  ) : (
    <>
      {planChanged ? <p role="alert" className="rounded-[14px] bg-warning-subtle px-3 py-2.5 text-[0.8125rem] font-medium text-ink" data-move-plan="changed">{copy.outings.move.changed}</p> : null}
      {plan && !blocked ? (
        <p className="flex items-start gap-2 rounded-[14px] bg-sunken px-3 py-2.5 text-[0.8125rem] font-medium text-ink" data-move-plan="">
          <AppIcon name="bookmark-simple" size={16} className="mt-px shrink-0 text-ink-secondary" />
          {plan.scope === "me" ? copy.outings.move.dropped(plan.name) : copy.outings.move.carried(plan.name)}
        </p>
      ) : null}
    </>
  );

  const choose = (
    <>
      <p className="text-center text-[length:var(--body-s-size)] text-[var(--comp-field-muted-fg)]">{copy.move.lead}</p>
      <div className="flex min-h-11 items-center justify-between gap-3 border-b-[length:var(--border-hairline)] border-border">
        <span className="text-[0.75rem] font-medium text-ink-secondary">{copy.move.amount}</span>
        <span className="flex items-center gap-2"><span className="text-[1.0625rem] font-semibold text-ink tabular-nums">{formatMoney(amount)}</span><span className="text-[0.75rem] font-medium text-[var(--comp-field-muted-fg)]">{copy.move.kept}</span></span>
      </div>
      <SplitEditor members={members} draft={split} onChange={setSplit} amountPesos={pesos} statusId={statusId} payerFixed />
      <SheetDock>
        {status.kind === "ok" ? <p className="text-center text-[0.8125rem] font-semibold text-ink">{copy.shared.summary.parts(status.allocations.map((part) => [members.find((m) => m.userId === part.userId)!.name, formatMoney(part.amount)] as const))}</p> : null}
        <Button size="lg" icon="arrow-right" className="w-full" disabled={!payload} aria-describedby={payload ? undefined : statusId} onClick={toPreview}>{copy.move.review}</Button>
      </SheetDock>
    </>
  );

  const locked = write.locked || write.pending;
  const changePreview = (
    <>
      <p className="text-center text-[0.75rem] font-semibold tracking-[var(--overline-tracking)] uppercase text-ink-secondary">{copy.move.preview.eyebrow}</p>
      {rejectedShown && write.state.phase === "rejected" ? (
        <div role="alert" className="flex items-start gap-2.5 rounded-[16px] bg-danger-subtle px-3.5 py-3 text-[0.8125rem] leading-[1.45] font-medium text-ink">
          <AppIcon name="warning-circle" weight="bold" size={20} className="shrink-0 text-danger" />
          <span>{write.state.error === "outingClosed" && plan ? outingRejection("outingClosed", { plan: plan.name, action: "move" }) : copy.move.rejected(title)}</span>
        </div>
      ) : null}
      {base.state === "loading" ? <p role="status" className="text-center text-[0.8125rem] text-[var(--comp-field-muted-fg)]">{copy.move.preview.loading}</p> : null}
      {base.state === "failed" ? (
        <div role="alert" className="flex flex-col gap-2 rounded-[16px] bg-warning-subtle px-3.5 py-3 text-[0.8125rem] font-medium text-ink">
          <span>{copy.move.preview.failed}</span>
          <Button variant="secondary" icon="arrow-clockwise" onClick={() => void loadPreview()}>{copy.annotate.retry}</Button>
        </div>
      ) : null}
      {preview && base.state === "ready" ? (
        <>
          <h3 className="font-serif text-[length:var(--title-m-size)] leading-[var(--title-m-line)] font-medium text-ink">{copy.move.preview.title(monthName(base.value.month))}</h3>
          <ul role="list" aria-label={copy.move.preview.title(monthName(base.value.month))} className="flex flex-col divide-y-[length:var(--border-hairline)] divide-border">
            {preview.rows.map((row) => (
              <li key={row.label} aria-label={copy.move.preview.row(row.label, formatMoney(row.before), formatMoney(row.after))} className="flex min-h-12 items-center justify-between gap-3 py-2">
                <span aria-hidden="true" className="min-w-0 text-[0.8125rem] font-medium text-ink-secondary">{row.label}</span>
                <span aria-hidden="true" className="flex shrink-0 items-baseline gap-2 tabular-nums">
                  <s className="text-[0.8125rem] text-ink-secondary">{formatMoney(row.before)}</s>
                  <AppIcon name="arrow-right" size={12} className="text-ink-secondary" />
                  <span className="text-[0.9375rem] font-semibold text-ink">{formatMoney(row.after)}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="text-[0.75rem] text-[var(--comp-field-muted-fg)]">{copy.move.preview.paidNote(me.name, formatMoney(amount), formatMoney(preview.myShare))}</p>
          <p className="flex items-start gap-2 rounded-[14px] bg-sunken px-3 py-2.5 text-[0.8125rem] font-medium text-ink"><AppIcon name="eye" size={16} className="mt-px shrink-0 text-ink-secondary" />{copy.move.preview.visibility(partner.name, title)}</p>
          {planNote}
          <p className="text-[0.75rem] text-[var(--comp-field-muted-fg)]">{copy.move.preview.atomic}</p>
        </>
      ) : null}
      {write.state.phase === "unknown" ? (
        <WriteUnknown checking={write.state.checking} notFound={write.state.notFound} onRetry={() => void write.retry()} onCheck={() => void write.checkStatus()} />
      ) : null}
      <SheetDock className="!gap-2.5">
        {rejectedShown && write.state.phase === "rejected" ? (
          <Button size="lg" variant="secondary" className="w-full" onClick={onClose}>{copy.annotate.close}</Button>
        ) : write.state.phase === "unknown" ? null : (
          <>
            <Button size="lg" icon="users-three" className="w-full" disabled={!preview || !planReady || confirmingRead} loading={write.pending || confirmingRead} loadingLabel={copy.move.moving} onClick={() => void confirm()}>{copy.move.confirm}</Button>
            {locked ? null : <Button size="lg" variant="ghost" className="w-full" disabled={confirmingRead} onClick={() => setStep("choose")}>{copy.move.back}</Button>}
          </>
        )}
      </SheetDock>
    </>
  );

  const body = (
    <div className="flex flex-col gap-3.5">
      {header}
      {blocked ? blockedView : step === "choose" ? choose : changePreview}
      <ConfirmDialog
        open={confirmingClose}
        onOpenChange={setConfirmingClose}
        title={copy.writes.close.title}
        description={copy.annotate.uncertain.description}
        cancel={(ref) => <Button ref={ref} variant="ghost" icon="arrow-clockwise" onClick={() => { setConfirmingClose(false); void write.retry(); }}>{copy.writes.retry}</Button>}
        confirm={<Button variant="secondary" onClick={() => after.closeThen(() => setConfirmingClose(false), onClose)}>{copy.writes.close.confirm}</Button>}
        onClosed={after.onClosed}
      />
    </div>
  );
  const props = { open: true, onOpenChange: requestClose, title: copy.move.action, bare: true };
  // En la vista previa, Escape vuelve a elegir: no es cerrar, así que tampoco pregunta por descartar.
  const guarded = write.state.phase === "pending" || write.state.phase === "ok" || confirmingRead || write.locked || (step === "preview" && !rejectedShown);
  return wide ? <Modal {...props} confirmDiscard closeGuarded={guarded}>{body}</Modal> : <BottomSheet {...props} closeGuarded={guarded}>{body}</BottomSheet>;
}
