"use client";
// 008 PR B · T048, T051, T053, T055, T059 (contracts/ui.md, «Vista de Yo», «Vista de Nosotros», «Meses»; comps 08·2–08·8).
// La vista de un mes: el mes con su insignia, los avisos del tipo de mes, la base y «Sin asignar» (o la intención en
// Nosotros), la base desactualizada con «Sigue igual» (D-18; R12), las acciones del mes (editar, crear o quitar un ajuste,
// historial) y los destinos. A 390 la edición es otra pantalla y a 1440 se abre en línea, con la misma acción (D-13).
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { AppIcon } from "@/components/ui/app-icon";
import { Button } from "@/components/ui/button";
import { InlineNotice } from "@/components/ui/inline-notice";
import { Modal } from "@/components/ui/modal";
import { WriteUnknown } from "@/features/shared/write-unknown";
import { addMonths } from "@/domain/distribution";
import { copy } from "@/lib/copy/es";
import { useFocusOnArrival } from "@/lib/a11y/focus-on-arrival";
import { shortDate } from "@/lib/format";
import { checkDistributionWriteAction, saveDistributionAction } from "./actions";
import { DistributionEditor, type SavedKind } from "./distribution-editor";
import { DistributionHistory } from "./distribution-history";
import { BaseCard, Destinations, IntentionCard, MonthBar, MonthList, ReadingNotes, UnassignedMe, UnassignedUs, cardClass, editHref } from "./distribution-parts";
import { DistributionState, linkStyles, monthLong } from "./distribution-states";
import { isStale, lowerMonth, monthKind, partnerOf, unassignedOfScreen, unassignedUsOfScreen, upperMonth, type DistributionData } from "./model";
import { useDistributionWrite } from "./use-distribution-write";

const c = copy.distribution;
const newKey = () => crypto.randomUUID();

function savedMessage(saved: string | undefined, month: string): string | null {
  const next = upperMonth(addMonths(month, 1));
  switch (saved) {
    case "created": return c.saved.created;
    case "from": return c.saved.from;
    case "only": return c.saved.only(lowerMonth(month), next);
    case "adjustment": return c.saved.adjustment(lowerMonth(month));
    case "cleared": return c.saved.cleared(lowerMonth(month));
    default: return null;
  }
}

export function DistributionView({ data, saved }: { data: DistributionData; saved?: string }) {
  const router = useRouter();
  const { screen } = data;
  const ctx = screen.context;
  const kind = monthKind(screen);
  const month = lowerMonth(screen.month);
  const [inline, setInline] = useState(false);
  const [localSaved, setLocalSaved] = useState<SavedKind | null>(null);
  const [clearOpen, setClearOpen] = useState(false);
  /** Pre-revisión del PR #176 (hallazgo 3): ante JT601 o JT602, la vista vuelve a leer y lo dice (contracts/ui.md, Estados). */
  const [reread, setReread] = useState<"changed" | "month" | null>(null);

  const onOk = (_: unknown, input: { kind: string }) => {
    setLocalSaved(input.kind === "clear" ? "cleared" : "reviewed");
    setClearOpen(false);
    router.refresh();
  };
  const onRejected = (error: string) => {
    if (error !== "distributionVersionConflict" && error !== "distributionMonthChanged") return;
    setReread(error === "distributionVersionConflict" ? "changed" : "month");
    router.refresh();
  };
  const write = useDistributionWrite({ run: saveDistributionAction, check: checkDistributionWriteAction, onOk, onRejected });

  const message = localSaved === "reviewed" ? c.saved.reviewed(shortDate(screen.today)) : savedMessage(localSaved ?? saved, screen.month);
  // Foco al llegar tras guardar en la pantalla de edición (verificación por agentes, 15 dic 2026): el mes, con el aviso
  // de lo guardado como descripción para que el lector lo diga al recibir el foco.
  const heading = useRef<HTMLHeadingElement>(null);
  useFocusOnArrival(heading);
  // En línea (1440) no hay navegación: al cerrarse el editor, el foco va al mes si se guardó y al botón de editar si se canceló.
  const returnFocus = useRef<"heading" | "edit" | null>(null);
  useEffect(() => {
    const target = returnFocus.current;
    returnFocus.current = null;
    if (target === "heading") heading.current?.focus();
    else if (target === "edit") document.querySelector<HTMLElement>("[data-return=\"edit\"]")?.focus();
  }, [inline]);
  const noticeId = useId();
  const notice = message ? <div id={noticeId}><InlineNotice tone="success" icon="check-circle">{message}</InlineNotice></div> : null;
  const monthBar = <MonthBar screen={screen} headingRef={heading} describedBy={message ? noticeId : undefined} />;

  // --- Sin distribución -----------------------------------------------------------------------------------------------
  if (!screen.rule) {
    const past = kind === "past";
    const create = editHref(ctx, screen.current_month);
    const createText = ctx === "me" ? c.actions.create(lowerMonth(screen.current_month)) : c.actions.createUs;
    return (
      <div className="flex flex-col gap-5 pt-4 pb-8 lg:pt-8">
        {notice}
        {monthBar}
        <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)] lg:items-start lg:gap-x-10">
          <div className="flex flex-col gap-4">
            {past ? (
              <DistributionState icon="lock-simple" tone="neutral"
                title={ctx === "me" ? c.empty.past.title(upperMonth(screen.month)) : c.empty.pastUs.title(upperMonth(screen.month))}
                body={ctx === "me" ? c.empty.past.body : c.empty.pastUs.body} />
            ) : (
              <DistributionState icon="sliders-horizontal"
                title={ctx === "me" ? c.empty.me.title : c.empty.us.title(month)} body={ctx === "me" ? c.empty.me.body : c.empty.us.body}
                actions={<Link href={create} className={linkStyles.primary}><AppIcon name="plus" weight="bold" size={17} />{createText}</Link>} />
            )}
            {ctx === "us" && !past ? <IntentionCard screen={screen} /> : null}
          </div>
          <aside aria-label={c.aside} className="flex flex-col gap-3"><MonthList screen={screen} /></aside>
        </div>
      </div>
    );
  }

  // --- Con distribución -----------------------------------------------------------------------------------------------
  const rule = screen.rule;
  const stale = isStale(screen);
  const adjustment = rule.kind === "adjustment";
  const last = screen.month === screen.horizon_last_month;
  const editable = kind !== "past";
  const editName = kind === "future" ? (adjustment ? c.actions.editAdjustment(month) : c.actions.createAdjustment(month)) : c.actions.edit(month);
  const reviewKind = adjustment && rule.base.state === "own" ? "adjustment" as const : "standing" as const;
  const review = () => { setReread(null); void write.submit({
    kind: reviewKind, idempotencyKey: newKey(), context: ctx, expectedVersion: screen.version, seenMonth: screen.current_month, month: screen.month, payload: null, reviewBase: true,
  }); };
  const clear = () => { setReread(null); void write.submit({
    kind: "clear", idempotencyKey: newKey(), context: ctx, expectedVersion: screen.version, seenMonth: screen.current_month, month: screen.month, payload: null,
  }); };
  const failed = write.state.phase === "rejected";
  const unknown = write.state.phase === "unknown" ? write.state : null;
  const rejectedText = reread === "changed" ? c.notice.changed : reread === "month" ? c.notice.monthChanged
    : write.state.phase === "rejected" ? c.editor.rejected(c.errors[write.state.error as keyof typeof c.errors]) : "";
  /** Hallazgo 4: el rechazo y el resultado desconocido, donde la persona los ve (dentro del diálogo si está abierto). */
  const writeFeedback = unknown
    ? <WriteUnknown checking={unknown.checking} notFound={unknown.notFound} onRetry={() => void write.retry()} onCheck={() => void write.checkStatus()} />
    : failed ? <p role="alert" className="text-[length:var(--body-s-size)] font-medium text-ink">{rejectedText}</p> : null;

  const monthNotice = kind === "past"
    ? c.notice.past(month)
    : adjustment && kind === "future" ? c.notice.adjustment(month)
      : kind === "future" ? c.notice.futureStanding(upperMonth(screen.month)) : null;

  return (
    <div className="flex flex-col gap-5 pt-4 pb-8 lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)] lg:grid-rows-[auto_auto_1fr] lg:items-start lg:gap-x-10 lg:gap-y-5 lg:pt-8">
      <div className="flex flex-col gap-3 lg:col-start-1 lg:row-start-1">
        {notice}
        {monthBar}
        {monthNotice ? <p className="flex items-start gap-2.5 rounded-[16px] bg-sunken px-3.5 py-3 text-[0.8125rem] leading-[1.45] font-medium text-ink">
          <AppIcon name={kind === "past" ? "lock-simple" : "calendar-blank"} weight="bold" size={20} className="shrink-0 text-ink-secondary" /><span>{monthNotice}</span>
        </p> : null}
        {last ? <p className="text-[length:var(--body-s-size)] text-ink-secondary">{c.notice.last(monthLong(screen.horizon_last_month))}</p> : null}
      </div>

      <aside aria-label={c.aside} className="flex flex-col gap-3 lg:col-start-2 lg:row-span-3 lg:row-start-1">
        {ctx === "me" ? (
          <>
            <BaseCard screen={screen} />
            {stale ? (
              <section className={`${cardClass} flex flex-col gap-2 bg-warning-subtle shadow-none`}>
                <h3 className="text-[length:var(--body-m-size)] font-semibold text-pretty text-ink">{c.stale.title(shortDate(rule.base.written_on!))}</h3>
                <p className="text-[length:var(--body-s-size)] text-ink-secondary">{c.stale.body}</p>
                <p className="text-[length:var(--body-s-size)] text-pretty text-ink-secondary">{c.stale.hint}</p>
                {failed && !reread ? <p role="alert" className="text-[length:var(--body-s-size)] font-medium text-ink">{c.stale.failed}</p> : clearOpen ? null : failed ? writeFeedback : null}
                {unknown && !clearOpen ? writeFeedback : null}
                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" icon="check" loading={write.pending} loadingLabel={c.editor.saving} disabled={write.locked} onClick={review}>{c.stale.keep}</Button>
                  <Link href={editHref(ctx, screen.month)} className={linkStyles.secondary}>{c.stale.change}</Link>
                </div>
              </section>
            ) : null}
            <UnassignedMe amount={unassignedOfScreen(screen)} />
          </>
        ) : (
          <>
            <IntentionCard screen={screen} />
            <UnassignedUs result={unassignedUsOfScreen(screen)} partnerName={partnerOf(screen) ?? ""} />
          </>
        )}

        <div className="flex flex-wrap gap-2">
          {editable ? (
            <>
              <Link href={editHref(ctx, screen.month)} className={`${linkStyles.primary} lg:hidden`}><AppIcon name="pencil-simple" weight="bold" size={17} />{editName}</Link>
              {/* El contenedor oculta el botón a 390: la clase propia del Button (inline-flex) gana a un «hidden» suyo. */}
              <div className="hidden lg:contents"><Button icon="pencil-simple" data-return="edit" onClick={() => setInline(true)} aria-expanded={inline}>{editName}</Button></div>
            </>
          ) : null}
          {editable && adjustment && kind === "future" ? (
            <Button variant="ghost" icon="arrow-u-up-left" data-return="clear" onClick={() => setClearOpen(true)}>{c.actions.clearAdjustment(month)}</Button>
          ) : null}
          <DistributionHistory screen={screen} />
        </div>
        {!stale && !clearOpen ? writeFeedback : null}
        <Link href="/plan" className={`${linkStyles.chip} self-start`}><AppIcon name="chart-pie-slice" weight="bold" size={16} />{c.actions.budgets}</Link>
        <MonthList screen={screen} />
      </aside>

      <div className="flex flex-col gap-4 lg:col-start-1 lg:row-start-2">
        {inline ? (
          <div className="hidden lg:block">
            <DistributionEditor data={data} variant="inline" onDone={(kindSaved) => { returnFocus.current = kindSaved ? "heading" : "edit"; setInline(false); if (kindSaved) setLocalSaved(kindSaved); }} />
          </div>
        ) : null}
        <div className={inline ? "lg:hidden" : undefined}>
          <Destinations screen={screen} />
        </div>
      </div>
      <div className="lg:col-start-1 lg:row-start-3"><ReadingNotes /></div>

      <Modal open={clearOpen} onOpenChange={setClearOpen} role="alertdialog" size="confirm"
        onCloseAutoFocus={(event) => { event.preventDefault(); document.querySelector<HTMLElement>("[data-return=\"clear\"]")?.focus(); }} title={c.clear.title(month)} description={c.clear.body(upperMonth(screen.month))}
        actions={<><Button variant="ghost" onClick={() => setClearOpen(false)}>{c.clear.cancel}</Button><Button variant="danger" icon="arrow-u-up-left" loading={write.pending} loadingLabel={c.editor.saving} disabled={write.locked} onClick={clear}>{c.clear.confirm}</Button></>}>
        {writeFeedback}
      </Modal>
    </div>
  );
}
