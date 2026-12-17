"use client";
// 007 PR A2b · T065 · Omitir una instancia y deshacer una omisión (07·10). Omitir no crea nada; se puede omitir una por confirmar
// o, por adelantado, la siguiente prevista (D3). El aviso de que no se podrá deshacer sale solo en una regla finalizada a mano o
// archivada (07·10b [P]). Deshacer sigue la precedencia de ADR-016 §6.4: si no está disponible, el motivo va en lugar del botón
// (07·10c [P]), nunca un botón deshabilitado sin explicación; lo demás lo decide el servidor (skipNotReversible). Cumple: FR-017.
import { useState } from "react";
import { SheetDock } from "@/components/ui/bottom-sheet";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useOptionalAnnotate } from "@/features/expenses/annotate-provider";
import { newIdempotencyKey } from "@/features/expenses/idempotency";
import { OutingSheetFrame } from "@/features/outings/outing-sheet-frame";
import { useWrite } from "@/features/shared/use-write";
import { WriteUnknown } from "@/features/shared/write-unknown";
import { copy } from "@/lib/copy/es";
import { shortDate } from "@/lib/format";
import { FieldError, Notice } from "./form-fields";
import { identity } from "./link-sheet";
import { rejectionText, type OccurrenceTarget, type UnskipBlock } from "./model";
import { occurrenceWriteStatusAction, skipOccurrenceAction, unskipOccurrenceAction } from "./occurrence-actions";

const s = copy.recurrences.occurrence.skip;
const u = copy.recurrences.occurrence.unskip;
type Payload = { idempotencyKey: string; ruleId: string; position: number; plannedDate: string; versionNo: number };

export function SkipSheet({ target, onClose }: { target: OccurrenceTarget; onClose: () => void }) {
  const router = useRouter();
  const annotate = useOptionalAnnotate();
  const [key] = useState(newIdempotencyKey);
  const [error, setError] = useState<string | null>(null);
  const [closed, setClosed] = useState(false);
  const write = useWrite<Payload, { skipped: true }>({
    action: "skip_occurrence",
    run: skipOccurrenceAction,
    check: occurrenceWriteStatusAction,
    onOk: () => {
      annotate?.notify({ tone: "success", message: s.done });
      setClosed(true);
      onClose();
      router.refresh();
    },
    onRejected: (e) => setError(rejectionText(e)),
  });
  if (closed) return null;
  const ruleClosed = target.ruleState === "archived" || target.ruleState === "ended_manual" ? target.ruleState : null;
  const phase = write.state.phase === "unknown" ? "unknown" : write.pending ? "pending" : "idle";
  return (
    <OutingSheetFrame title={s.title} onClose={onClose} phase={phase} onRetry={() => void write.retry()}>
      <div className="flex flex-col gap-1 text-center">
        <p className="text-[0.9375rem] font-semibold text-ink">{target.name} · {copy.recurrences.occurrence.confirm.plannedShort(shortDate(target.plannedDate))}</p>
        <p className="text-[0.875rem] text-ink-secondary">{s.body}</p>
      </div>
      {ruleClosed ? <Notice icon="warning" tone="warning">{s.closedWarning[ruleClosed]}</Notice> : null}
      <SheetDock>
        {error ? <div role="alert"><FieldError>{error}</FieldError></div> : null}
        {write.state.phase === "unknown" ? (
          <WriteUnknown checking={write.state.checking} notFound={write.state.notFound} onRetry={() => void write.retry()} onCheck={() => void write.checkStatus()} />
        ) : (
          <Button size="lg" variant="primary" icon="minus-circle" className="w-full" loading={write.pending} loadingLabel={s.action}
            onClick={() => { setError(null); void write.submit({ idempotencyKey: key, ...identity(target) }); }}>{s.action}</Button>
        )}
      </SheetDock>
    </OutingSheetFrame>
  );
}

export function unskipReason(block: UnskipBlock): string {
  if (block.kind === "paused") return block.to ? u.paused(shortDate(block.from), shortDate(block.to)) : u.pausedOpen(shortDate(block.from));
  return u[block.kind];
}

/** El «Deshacer» de una fila omitida, o el motivo por el que ya no se puede (07·10c). */
export function UnskipControl({ target, block }: { target: OccurrenceTarget; block: UnskipBlock | null }) {
  const router = useRouter();
  const annotate = useOptionalAnnotate();
  const [key, setKey] = useState(newIdempotencyKey);
  const [refused, setRefused] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const write = useWrite<Payload, { unskipped: true }>({
    action: "unskip_occurrence",
    run: unskipOccurrenceAction,
    check: occurrenceWriteStatusAction,
    onOk: () => {
      annotate?.notify({ tone: "success", message: u.done });
      router.refresh();
    },
    onRejected: (e) => {
      setKey(newIdempotencyKey());
      // skipNotReversible es definitivo: se dice y el botón se va, sin invitar a reintentar en bucle.
      if (e === "skipNotReversible") setRefused(rejectionText(e));
      else setError(rejectionText(e));
    },
  });
  const reason = block ? unskipReason(block) : refused;
  if (reason) {
    return (
      <div className="flex flex-col gap-0.5 text-[0.8125rem] leading-[1.45] text-ink-secondary">
        <p>{reason}</p>
        <p>{u.noManual}</p>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-start gap-2">
      {write.state.phase === "unknown" ? (
        <WriteUnknown checking={write.state.checking} notFound={write.state.notFound} onRetry={() => void write.retry()} onCheck={() => void write.checkStatus()} />
      ) : (
        <Button variant="secondary" size="sm" icon="arrow-u-up-left" loading={write.pending} loadingLabel={u.action}
          onClick={() => { setError(null); void write.submit({ idempotencyKey: key, ...identity(target) }); }}>{u.action}</Button>
      )}
      {error ? <div role="alert"><FieldError>{error}</FieldError></div> : null}
    </div>
  );
}
