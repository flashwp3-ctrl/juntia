"use client";
// T047 (spec 003, PR C) / FR-022, FR-023, FR-057, FR-059; US-7.1–7.4; Q12. Editar y «Eliminar gasto» sobre el detalle de un
// gasto compartido. Editar abre la hoja de Anotar en modo edición compartida con la `version` leída al pintar el detalle.
// Eliminar abre el diálogo de 02·1 (`alertdialog`, foco inicial en Cancelar) y anula con motivo `delete` y la versión
// esperada: si el otro ya lo editó o lo eliminó, el servidor rechaza sin cambiar nada y se dice con su nombre. Con un
// resultado desconocido nunca se afirma que no se eliminó: «Reintentar» (la misma clave) y «Comprobar estado».
// 004 PR D (T063; FR-057; Q17; F64-1): con una meta, la confirmación avisa que el uso también se quita y la solicitud
// pendiente se cancela en la misma operación; si una meta archivada vuelve a estar activa, el aviso lo dice.
import { useRouter } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Toast } from "@/components/ui/toast";
import { formatMoney, parseAmountMinor } from "@/domain/money";
import { useWrite } from "@/features/shared/use-write";
import { WriteUnknown } from "@/features/shared/write-unknown";
import { copy } from "@/lib/copy/es";
import { useAnnotate } from "./annotate-provider";
import { ConfirmDialog } from "./confirm-dialog";
import { newIdempotencyKey } from "./idempotency";
import type { SavedShared, SharedActions, SharedVoidPayload } from "./shared-types";
import { useExpenseFunding } from "./goal-funding/funding-context";
import { reactivationMessage } from "./goal-funding/reactivation";

import { SaveAsPreset } from "@/features/presets/save-as-preset";

export function SharedTransactionActions({ expense, backHref }: { expense: SavedShared; backHref: string }) {
  const router = useRouter();
  const { openEditShared, notify, sharedActions, couple } = useAnnotate();
  const [confirming, setConfirming] = useState(false);
  // F57-3 (revisión del PR #57): con el resultado desconocido, cerrar pide confirmación y conserva la intención.
  const [confirmingClose, setConfirmingClose] = useState(false);
  const key = useRef("");
  const deleteButton = useRef<HTMLButtonElement | null>(null);
  const partner = couple?.members.find((member) => !member.isMe)?.name ?? "";
  const title = expense.description ?? copy.categories[expense.categoryId];
  const funding = useExpenseFunding(expense.id);

  const run = useCallback((payload: SharedVoidPayload) => sharedActions!.voidShared(payload), [sharedActions]);
  const check = useCallback((input: Parameters<SharedActions["check"]>[0]) => sharedActions!.check(input), [sharedActions]);
  const done = useCallback((result: { reactivatedGoals?: { goalId: string; name: string; returnedMinor: string }[] }) => {
    setConfirming(false);
    notify({ tone: "success", message: [copy.remove.done.expense, reactivationMessage(result.reactivatedGoals)].filter(Boolean).join(". ") });
    router.push(backHref);
  }, [backHref, notify, router]);
  const write = useWrite<SharedVoidPayload, { id: string; version: number; reactivatedGoals?: { goalId: string; name: string; returnedMinor: string }[] }>({ action: "void_shared_expense", run, check, onOk: done });
  if (!sharedActions) return null;

  const openDialog = () => {
    key.current = newIdempotencyKey();
    write.reset();
    setConfirming(true);
  };
  const remove = () => void write.submit({ idempotencyKey: key.current, transactionId: expense.id, expectedVersion: expense.version, reason: "delete" });

  const notice = write.state.phase === "rejected" ? (
    write.state.error === "versionConflict"
      ? <Toast tone="error" message={copy.shared.errors.versionConflict} action={{ label: copy.annotate.reload, onAction: () => { setConfirming(false); router.refresh(); } }} />
      : write.state.error === "alreadyDeleted" || write.state.error === "notFound"
        ? <Toast tone="error" message={copy.shared.errors.alreadyDeleted} />
        : write.state.error === "sessionExpired"
          ? <Toast tone="error" message={copy.errors.sessionExpired} />
          : <Toast tone="error" message={copy.errors.unexpected} />
  ) : write.state.phase === "unknown" ? (
    <WriteUnknown checking={write.state.checking} notFound={write.state.notFound} onRetry={() => void write.retry()} onCheck={() => void write.checkStatus()} />
  ) : null;

  return (
    <div className="flex flex-col gap-2.5">
      <Button variant="secondary" size="lg" icon="pencil-simple" className="w-full" onClick={(event) => openEditShared(expense, event.currentTarget, () => router.refresh())}>
        {copy.detail.edit}
      </Button>
      {/* 007 PR C (07·14d, [P]): un atajo a partir de este gasto; «La pareja» copia el pagador y el reparto (P3). */}
      <SaveAsPreset movement={{ transactionId: expense.id, type: "expense", categoryId: expense.categoryId, description: expense.description, shared: true }} />
      <Button ref={deleteButton} variant="danger" size="lg" icon="trash" className="w-full" onClick={openDialog}>
        {copy.remove.action.expense}
      </Button>
      <ConfirmDialog
        open={confirming}
        onOpenChange={(next) => {
          if (!next && write.pending) return;
          if (!next && write.locked) { setConfirmingClose(true); return; }
          setConfirming(next);
        }}
        title={copy.remove.title.expense}
        description={copy.shared.remove.description(title, formatMoney(parseAmountMinor(expense.amountMinor)), partner)}
        onCloseAutoFocus={(event) => { event.preventDefault(); deleteButton.current?.focus(); }}
        cancel={(ref) => <Button ref={ref} variant="ghost" disabled={write.pending} onClick={() => (write.locked ? setConfirmingClose(true) : setConfirming(false))}>{write.locked ? copy.annotate.uncertain.close : copy.remove.cancel}</Button>}
        confirm={write.locked ? <span /> : <Button variant="danger" icon="trash" loading={write.pending} loadingLabel={copy.remove.deleting} onClick={remove}>{copy.remove.confirm}</Button>}
      >
        {/* Con uso aplicado, los fondos vuelven; con solo una solicitud pendiente, solo se cancela la solicitud. */}
        {funding?.funded ? <p className="text-[0.8125rem] leading-[1.45] text-ink">{copy.goalExpense.deleteWarning(funding.goalName)}</p> : null}
        {funding?.request?.status === "pending" ? <p className="text-[0.8125rem] leading-[1.45] text-ink">{copy.goalExpense.remove.pendingNote}</p> : null}
        {notice}
        <ConfirmDialog
          open={confirmingClose}
          onOpenChange={setConfirmingClose}
          title={copy.writes.close.title}
          description={copy.annotate.uncertain.description}
          cancel={(ref) => <Button ref={ref} variant="ghost" onClick={() => setConfirmingClose(false)}>{copy.writes.close.keep}</Button>}
          confirm={<Button variant="secondary" onClick={() => { setConfirmingClose(false); setConfirming(false); write.reset(); }}>{copy.writes.close.confirm}</Button>}
        />
      </ConfirmDialog>
    </div>
  );
}
