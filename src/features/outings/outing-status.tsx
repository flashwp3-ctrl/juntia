"use client";
// 006 PR B · T062–T066 · Cerrar, reabrir y eliminar un plan desde su detalle (06·8, 06·9; FR-042–FR-044; Q12, Q14).
// Cerrar pide confirmación con el texto de 06·8c sin «o la foto» (portadas trasladadas) y usa el primario, porque es
// reversible; eliminar usa el de peligro y dice cuántos gastos quedan en Actividad, contados como los ve quien elimina
// (sin mencionar privados de nadie). Un plan cerrado no se edita ni se elimina: dice desde cuándo está cerrado
// («Cerrado el {fecha}», que sale de updated_at: mientras está cerrado nada lo cambia) y ofrece reabrirlo. Cada escritura
// lleva la versión leída y una clave propia; con un resultado desconocido, «Reintentar» y «Comprobar estado».
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { AppIcon } from "@/components/ui/app-icon";
import { Button } from "@/components/ui/button";
import { todayInBogota } from "@/domain/transactions";
import { ConfirmDialog } from "@/features/expenses/confirm-dialog";
import { useOptionalAnnotate } from "@/features/expenses/annotate-provider";
import { useWrite } from "@/features/shared/use-write";
import type { WriteAction, WriteError } from "@/features/shared/write-result";
import { WriteUnknown } from "@/features/shared/write-unknown";
import { copy } from "@/lib/copy/es";
import { shortDate } from "@/lib/format";
import { closeOutingAction, deleteOutingAction, deletePreviewAction, outingWriteStatusAction, reopenOutingAction } from "./actions";
import { outingRejection } from "./model";

type Outing = { id: string; name: string; version: number; status: "active" | "closed"; updatedAt: string };
type Versioned = { idempotencyKey: string; outingId: string; expectedVersion: number };

/** «30 ago 2024»: el día de Bogotá del último cambio, que para un plan cerrado es el del cierre. */
export function closedOn(updatedAt: string) {
  const day = todayInBogota(new Date(updatedAt));
  return `${shortDate(day)} ${day.slice(0, 4)}`;
}

function rejectionText(error: WriteError, plan: string, action: "delete" | "change") {
  if (error === "versionConflict") return copy.outings.detail.changed;
  if (error === "outingClosed") return outingRejection("outingClosed", { plan, action: action === "delete" ? "delete" : undefined });
  if (error === "outingNotFound") return copy.outings.errors.outingNotFound;
  return copy.errors.unexpected;
}

function useStatusWrite<T>(action: WriteAction, run: (payload: Versioned) => Promise<import("@/features/shared/write-result").WriteOutcome<T>>, onOk: (value: T) => void) {
  const router = useRouter();
  const check = useCallback((input: { action: string; idempotencyKey: string }) => outingWriteStatusAction<T>(input), []);
  const onRejected = useCallback((error: WriteError) => { if (error === "versionConflict" || error === "outingClosed") router.refresh(); }, [router]);
  return useWrite<Versioned, T>({ action, run, check, onOk, onRejected });
}

export function OutingStatusControls({ outing, onEdit, layout }: { outing: Outing; onEdit: () => void; layout: "stack" | "row" }) {
  const router = useRouter();
  const notify = useOptionalAnnotate()?.notify;
  const [confirm, setConfirm] = useState<null | "close" | { kind: "delete"; count: number }>(null);
  const [readError, setReadError] = useState(false);
  const [counting, setCounting] = useState(false);
  const key = () => crypto.randomUUID();
  const versioned = (): Versioned => ({ idempotencyKey: key(), outingId: outing.id, expectedVersion: outing.version });

  const close = useStatusWrite("close_outing", closeOutingAction, () => { setConfirm(null); router.refresh(); });
  const reopen = useStatusWrite("reopen_outing", reopenOutingAction, () => {
    notify?.({ tone: "success", message: copy.outings.detail.reopened(outing.name) });
    router.refresh();
  });
  const remove = useStatusWrite("delete_outing", deleteOutingAction, () => {
    setConfirm(null);
    notify?.({ tone: "success", message: copy.outings.detail.deleted(outing.name) });
    router.push("/actividad/planes");
  });

  const askDelete = async () => {
    setReadError(false);
    setCounting(true);
    const preview = await deletePreviewAction({ outingId: outing.id }).catch(() => ({ ok: false as const }));
    setCounting(false);
    if (preview.ok) setConfirm({ kind: "delete", count: preview.count });
    else setReadError(true);
  };

  const writes = [close, reopen, remove] as const;
  const unknown = writes.find((w) => w.state.phase === "unknown");
  const rejected = writes.find((w) => w.state.phase === "rejected");
  const busy = writes.some((w) => w.pending || w.locked);
  const notice = unknown && unknown.state.phase === "unknown" ? (
    <WriteUnknown checking={unknown.state.checking} notFound={unknown.state.notFound} onRetry={() => void unknown.retry()} onCheck={() => void unknown.checkStatus()} />
  ) : rejected && rejected.state.phase === "rejected" ? (
    <p role="alert" className="rounded-[14px] bg-danger-subtle px-3.5 py-2.5 text-[0.8125rem] font-medium text-ink">
      {rejectionText(rejected.state.error, outing.name, rejected === remove ? "delete" : "change")}
    </p>
  ) : readError ? <p role="alert" className="rounded-[14px] bg-danger-subtle px-3.5 py-2.5 text-[0.8125rem] font-medium text-ink">{copy.outings.detail.readFailed}</p> : null;

  if (outing.status === "closed") {
    return (
      <div className="flex flex-col gap-3" data-outing-closed="">
        <p className="rounded-[16px] bg-sunken px-3.5 py-3 text-[length:var(--label-m-size)] font-medium text-ink">{copy.outings.detail.closedNote(closedOn(outing.updatedAt))}</p>
        {notice}
        <Button variant="secondary" size="lg" icon="arrow-clockwise" className="w-full" loading={reopen.pending} disabled={busy}
          onClick={() => void reopen.submit(versioned())}>{copy.outings.detail.reopenCta}</Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {notice}
      <div className={layout === "row" ? "grid grid-cols-2 gap-3" : "flex flex-col gap-3"}>
        <Button variant="secondary" size="lg" icon="pencil-simple" onClick={onEdit} disabled={busy} className="w-full">{copy.outings.actions.edit}</Button>
        <Button variant="secondary" size="lg" icon="lock-simple" onClick={() => setConfirm("close")} disabled={busy} className="w-full">{copy.outings.actions.close}</Button>
      </div>
      {/* 06·3: «Eliminar plan» es un texto de peligro, sin el marco de un botón; el de peligro va en la confirmación. */}
      <button type="button" disabled={busy || counting} aria-busy={counting || undefined} onClick={() => void askDelete()}
        className="inline-flex min-h-11 items-center gap-1.5 self-center px-3 text-[length:var(--label-m-size)] font-semibold text-[var(--comp-danger-text-fg)] underline-offset-4 hover:underline disabled:opacity-50">
        <AppIcon name="trash" size={16} />{copy.outings.detail.deletePlan}
      </button>
      <ConfirmDialog
        open={confirm === "close"}
        onOpenChange={(open) => { if (!open && !close.pending) setConfirm(null); }}
        title={copy.outings.detail.closeTitle(outing.name)}
        description={copy.outings.detail.closeBody}
        cancel={(ref) => <Button ref={ref} variant="ghost" onClick={() => setConfirm(null)}>{copy.outings.detail.cancel}</Button>}
        confirm={<Button variant="primary" loading={close.pending} onClick={() => void close.submit(versioned())}>{copy.outings.detail.closeConfirm}</Button>}
      />
      <ConfirmDialog
        open={typeof confirm === "object" && confirm !== null}
        onOpenChange={(open) => { if (!open && !remove.pending) setConfirm(null); }}
        title={copy.outings.detail.deleteTitle(outing.name)}
        description={typeof confirm === "object" && confirm ? copy.outings.detail.deleteBody(confirm.count) : ""}
        cancel={(ref) => <Button ref={ref} variant="ghost" onClick={() => setConfirm(null)}>{copy.outings.detail.cancel}</Button>}
        confirm={<Button variant="danger" loading={remove.pending} onClick={() => void remove.submit(versioned())}>{copy.outings.detail.deleteConfirm}</Button>}
      />
    </div>
  );
}
