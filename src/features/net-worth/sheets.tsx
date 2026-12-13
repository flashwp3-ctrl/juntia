"use client";
// 010 PR B · T023, T026, T027 (FR-005, FR-020, FR-021, FR-033, FR-051, FR-052, FR-081, FR-083, FR-090; M1 y FR-021 de GPT).
// Las hojas del detalle y del resumen: una foto (saldo o valor nuevo con fecha no futura; reutiliza la del saldo del extracto
// de la 009), anular una foto, archivar, la participación, vincular y desvincular un crédito. Todas van en `GuardedSheet` de
// la 009, importado sin modificarlo (F181-02: no se cierra con una escritura pendiente o desconocida, y reintentar usa la
// misma clave). Las que cambian el elemento se abren sobre una versión y se envían con ella; tras JT802, «Cargar lo
// vigente» descarta el borrador (F181-01). Cada escritura sigue el protocolo de la 008: ok, rechazo o desconocido.
import { useState, type ReactNode } from "react";
import { AmountInput } from "@/components/ui/amount-input";
import { Button } from "@/components/ui/button";
import { InlineNotice } from "@/components/ui/inline-notice";
import { Input } from "@/components/ui/input";
import { GuardedSheet, useSheetBusy, useSheetReload } from "@/features/credits/guarded-sheet";
import { cop, dateLabel, toPesos } from "@/features/credits/format";
import { WriteUnknown } from "@/features/shared/write-unknown";
import type { ItemClass, ItemType } from "@/domain/net-worth";
import { copy } from "@/lib/copy/es";
import {
  archiveNetWorthItemAction, linkCreditAction, recordNetWorthSnapshotsAction, setNetWorthSharesAction, unlinkCreditAction,
  voidNetWorthSnapshotAction, type NetWorthWriteAction,
} from "./actions";
import type { LinkOption, Member, ShareEntry } from "./model";
import { netWorthErrorText, type NetWorthError, type NetWorthOutcome } from "./outcome";
import { useNetWorthWrite, type NetWorthPayload } from "./use-net-worth-write";

const c = copy.netWorth;
const newKey = () => crypto.randomUUID();
const DATE = /^\d{4}-\d{2}-\d{2}$/;

// ---------------------------------------------------------------------------------------------------------------------
// La escritura de una hoja: el estado del envío y su pie (desconocido, conflicto o rechazo).
// ---------------------------------------------------------------------------------------------------------------------
type WriteOpts = { action: NetWorthWriteAction; run: (p: NetWorthPayload) => Promise<NetWorthOutcome>; onSaved: () => void; onConflict?: () => void };
export function useSheetWrite({ action, run, onSaved, onConflict }: WriteOpts) {
  const [error, setError] = useState<NetWorthError | null>(null);
  const write = useNetWorthWrite({
    action, run,
    onOk: () => { setError(null); onSaved(); },
    onRejected: (r) => { setError(r.error); if (r.error === "netWorthVersionConflict") onConflict?.(); },
  });
  useSheetBusy(write.pending || write.locked);
  return { ...write, error };
}

/** F181-01 con el copy de Patrimonio: tras JT802, el borrador abierto sobre otra versión no se reenvía; se carga lo vigente. */
export function NetWorthConflictReload({ onReload }: { onReload: () => void }) {
  return (
    <div role="alert" className="flex flex-col gap-2.5 rounded-[16px] bg-danger-subtle px-3.5 py-3 text-[0.8125rem] leading-[1.45] font-medium text-ink">
      <span className="text-pretty">{c.notices.conflictDraft}</span>
      <Button size="sm" variant="secondary" icon="arrow-clockwise" className="self-start" onClick={onReload}>{c.notices.reload}</Button>
    </div>
  );
}

export function WriteFeedback({ write, draft = false }: { write: ReturnType<typeof useSheetWrite>; draft?: boolean }) {
  const s = write.state;
  const reload = useSheetReload();
  if (s.phase === "unknown") return <WriteUnknown checking={s.checking} notFound={s.notFound} onRetry={() => void write.retry()} onCheck={() => void write.checkStatus()} />;
  if (write.error === "netWorthVersionConflict" && draft && reload) return <NetWorthConflictReload onReload={reload} />;
  if (write.error) return <InlineNotice tone="danger" icon="warning-circle">{write.error === "netWorthVersionConflict" ? c.notices.conflict : netWorthErrorText(write.error)}</InlineNotice>;
  return null;
}

export function SheetActions({ children }: { children: ReactNode }) {
  return <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">{children}</div>;
}

/** Lo que una hoja necesita del elemento: su id, su versión de apertura, su clase y su tipo. */
export type SheetItem = { id: string; name: string; version: number; itemClass: ItemClass; itemType: ItemType };
type Base = { open: boolean; onOpenChange: (open: boolean) => void; onSaved: (message: string) => void; onConflict?: () => void };

const amountKey = (item: Pick<SheetItem, "itemClass" | "itemType">) => (item.itemType === "off_plan" ? "off_plan" : item.itemClass);

// ---------------------------------------------------------------------------------------------------------------------
// T023 · Una foto (FR-020, FR-021, FR-023): importe en pesos enteros (hasta $999.999.999.999, R11) y fecha no futura. Un 0
// escrito es un saldo declarado de $0, distinto de «sin saldo». No crea un gasto ni un movimiento.
// ---------------------------------------------------------------------------------------------------------------------
export type SnapshotTarget = SheetItem & { current: { amount: bigint; asOfDate: string } | null };
export function SnapshotSheet({ open, onOpenChange, item, today, onSaved }: Base & { item: SnapshotTarget | null; today: string }) {
  const title = !item ? c.snapshot.titleBalance : item.current === null ? c.snapshot.titleFirst
    : item.itemType === "off_plan" ? c.snapshot.titlePaid : item.itemClass === "asset" ? c.snapshot.titleValue : c.snapshot.titleBalance;
  return (
    <GuardedSheet open={open && item !== null} onOpenChange={onOpenChange} title={title} description={c.snapshot.description} adaptive>
      {open && item ? <SnapshotForm item={item} today={today} onSaved={onSaved} onCancel={() => onOpenChange(false)} /> : null}
    </GuardedSheet>
  );
}

function SnapshotForm({ item, today, onSaved, onCancel }: { item: SnapshotTarget; today: string; onSaved: (m: string) => void; onCancel: () => void }) {
  const [amount, setAmount] = useState<number | null>(null);
  const [date, setDate] = useState(today);
  const [tried, setTried] = useState(false);
  const write = useSheetWrite({ action: "record_net_worth_snapshots", run: recordNetWorthSnapshotsAction, onSaved: () => onSaved(c.snapshot.saved) });
  const value = toPesos(amount);
  const validDate = DATE.test(date);
  const future = validDate && date > today;
  const amountError = tried && value === null ? c.form.required : undefined;
  const dateError = future ? c.form.future : tried && !validDate ? c.form.required : undefined;
  const submit = () => {
    setTried(true);
    if (value === null || !validDate || future) return;
    void write.submit({ idempotencyKey: newKey(), rows: [{ itemId: item.id, kind: "new", amount: value.toString(), asOfDate: date }] });
  };
  return (
    <form className="flex flex-col gap-4" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
      {item.current ? <p className="text-[length:var(--body-s-size)] leading-[1.5] text-pretty text-ink-secondary">{c.snapshot.current(cop(item.current.amount), dateLabel(item.current.asOfDate))}</p> : null}
      <AmountInput label={c.snapshot.amount[amountKey(item)]} limit="netWorth" value={amount} onValueChange={setAmount} error={amountError} disabled={write.pending || write.locked} />
      <Input type="date" label={c.snapshot.date} value={date} max={today} onChange={(e) => setDate(e.target.value)} error={dateError} disabled={write.pending || write.locked} inputClassName="text-base" />
      <WriteFeedback write={write} />
      <SheetActions>
        <Button variant="ghost" onClick={onCancel} disabled={write.pending || write.locked}>{c.confirm.cancel}</Button>
        <Button type="submit" icon="check" loading={write.pending} loadingLabel={copy.primitives.loading} disabled={write.pending || write.locked}>{c.snapshot.save}</Button>
      </SheetActions>
    </form>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// Anular una foto (FR-021). GPT: anular una foto NO anula los «sin cambio» que la confirmaron; la hoja lo explica.
// ---------------------------------------------------------------------------------------------------------------------
export function VoidSheet({ open, onOpenChange, snapshot, onSaved }: Base & { snapshot: { id: string; amount: bigint; asOfDate: string } | null }) {
  return (
    <GuardedSheet open={open && snapshot !== null} onOpenChange={onOpenChange} title={c.confirm.voidTitle} description={c.confirm.voidBody} adaptive>
      {open && snapshot ? <VoidBody snapshot={snapshot} onSaved={onSaved} onCancel={() => onOpenChange(false)} /> : null}
    </GuardedSheet>
  );
}

function VoidBody({ snapshot, onSaved, onCancel }: { snapshot: { id: string; amount: bigint; asOfDate: string }; onSaved: (m: string) => void; onCancel: () => void }) {
  const write = useSheetWrite({ action: "void_net_worth_snapshot", run: voidNetWorthSnapshotAction, onSaved: () => onSaved(c.confirm.voided) });
  return (
    <div className="flex flex-col gap-4">
      <p className="text-[length:var(--body-m-size)] font-semibold text-ink tabular-nums">{cop(snapshot.amount)} · <span className="font-mono font-medium">{dateLabel(snapshot.asOfDate)}</span></p>
      <InlineNotice icon="info">{c.confirm.voidConfirmations}</InlineNotice>
      <WriteFeedback write={write} />
      <SheetActions>
        <Button variant="ghost" onClick={onCancel} disabled={write.pending || write.locked}>{c.confirm.cancel}</Button>
        <Button variant="danger" icon="x" onClick={() => void write.submit({ idempotencyKey: newKey(), snapshotId: snapshot.id })} loading={write.pending} loadingLabel={copy.primitives.loading} disabled={write.pending || write.locked}>{c.confirm.voidAction}</Button>
      </SheetActions>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// Archivar (FR-005). M1 del #186: un bien archivado conserva su vínculo con el crédito y se puede desvincular después.
// ---------------------------------------------------------------------------------------------------------------------
export function ArchiveSheet({ open, onOpenChange, item, linked, onSaved, onConflict }: Base & { item: SheetItem; linked: boolean }) {
  return (
    <GuardedSheet open={open} onOpenChange={onOpenChange} title={c.confirm.archiveTitle} description={c.confirm.archiveBody} adaptive>
      {open ? <ArchiveBody item={item} linked={linked} onSaved={onSaved} onConflict={onConflict} onCancel={() => onOpenChange(false)} /> : null}
    </GuardedSheet>
  );
}

function ArchiveBody({ item, linked, onSaved, onConflict, onCancel }: { item: SheetItem; linked: boolean; onSaved: (m: string) => void; onConflict?: () => void; onCancel: () => void }) {
  const [openedVersion] = useState(item.version);
  const write = useSheetWrite({ action: "archive_net_worth_item", run: archiveNetWorthItemAction, onSaved: () => onSaved(c.confirm.archived), onConflict });
  return (
    <div className="flex flex-col gap-4">
      {linked ? <InlineNotice icon="link">{c.confirm.archiveLinked}</InlineNotice> : null}
      <WriteFeedback write={write} draft />
      <SheetActions>
        <Button variant="ghost" onClick={onCancel} disabled={write.pending || write.locked}>{c.confirm.cancel}</Button>
        <Button variant="danger" icon="archive" onClick={() => void write.submit({ idempotencyKey: newKey(), itemId: item.id, expectedVersion: openedVersion })} loading={write.pending} loadingLabel={copy.primitives.loading} disabled={write.pending || write.locked}>{c.confirm.archiveAction}</Button>
      </SheetActions>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// T027 · La participación (FR-051, FR-052, FR-083): enteros que suman 100; informativa. Con la versión de apertura (F181-01).
// ---------------------------------------------------------------------------------------------------------------------
export function SharesSheet({ open, onOpenChange, ...rest }: Base & { item: SheetItem; members: readonly Member[]; shares: readonly ShareEntry[] }) {
  return (
    <GuardedSheet open={open} onOpenChange={onOpenChange} title={c.shares.sheetTitle} description={c.shares.sheetBody} adaptive>
      {open ? <SharesForm {...rest} onCancel={() => onOpenChange(false)} /> : null}
    </GuardedSheet>
  );
}

function SharesForm({ item, members, shares, onSaved, onConflict, onCancel }: { item: SheetItem; members: readonly Member[]; shares: readonly ShareEntry[]; onSaved: (m: string) => void; onConflict?: () => void; onCancel: () => void }) {
  const [openedVersion] = useState(item.version);
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(members.map((m) => [m.userId, String(shares.find((s) => s.isMe === m.isMe)?.percent ?? 50)])));
  const [tried, setTried] = useState(false);
  const write = useSheetWrite({ action: "set_net_worth_item_shares", run: setNetWorthSharesAction, onSaved: () => onSaved(c.shares.saved), onConflict });
  const nums = members.map((m) => Number(values[m.userId] ?? ""));
  const valid = nums.every((n) => Number.isInteger(n) && n >= 0 && n <= 100) && nums.reduce((s, n) => s + n, 0) === 100;
  const submit = () => {
    setTried(true);
    if (!valid) return;
    void write.submit({ idempotencyKey: newKey(), itemId: item.id, expectedVersion: openedVersion, shares: Object.fromEntries(members.map((m, i) => [m.userId, nums[i]])) });
  };
  return (
    <form className="flex flex-col gap-4" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
      {members.map((m) => (
        <Input key={m.userId} label={c.shares.percentLabel(m.name)} inputMode="numeric" value={values[m.userId] ?? ""} inputClassName="text-base"
          onChange={(e) => setValues((v) => ({ ...v, [m.userId]: e.target.value.replace(/\D/g, "").slice(0, 3) }))} disabled={write.pending || write.locked} />
      ))}
      {tried && !valid ? <p role="alert" className="text-[length:var(--body-s-size)] font-medium text-danger">{c.shares.sumError}</p> : null}
      <WriteFeedback write={write} draft />
      <SheetActions>
        <Button variant="ghost" onClick={onCancel} disabled={write.pending || write.locked}>{c.confirm.cancel}</Button>
        <Button type="submit" icon="check" loading={write.pending} loadingLabel={copy.primitives.loading} disabled={write.pending || write.locked}>{c.shares.save}</Button>
      </SheetActions>
    </form>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// T026 · Vincular un crédito (FR-033, FR-081): solo créditos activos del mismo contexto y sin otro bien. Con la versión de
// apertura del bien (F181-01).
// ---------------------------------------------------------------------------------------------------------------------
export function LinkSheet({ open, onOpenChange, ...rest }: Base & { item: SheetItem; options: readonly LinkOption[] }) {
  return (
    <GuardedSheet open={open} onOpenChange={onOpenChange} title={c.link.sheetTitle} description={c.link.sheetBody} adaptive>
      {open ? <LinkForm {...rest} onCancel={() => onOpenChange(false)} /> : null}
    </GuardedSheet>
  );
}

function LinkForm({ item, options, onSaved, onConflict, onCancel }: { item: SheetItem; options: readonly LinkOption[]; onSaved: (m: string) => void; onConflict?: () => void; onCancel: () => void }) {
  const [openedVersion] = useState(item.version);
  const [choice, setChoice] = useState<string | null>(null);
  const write = useSheetWrite({ action: "link_credit_to_item", run: linkCreditAction, onSaved: () => onSaved(c.link.saved), onConflict });
  return (
    <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); if (choice) void write.submit({ idempotencyKey: newKey(), itemId: item.id, expectedVersion: openedVersion, creditId: choice }); }}>
      {options.length === 0 ? <InlineNotice icon="info">{c.link.none}</InlineNotice> : (
        <fieldset className="flex flex-col gap-2">
          <legend className="sr-only">{c.link.sheetTitle}</legend>
          {options.map((o) => (
            <label key={o.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-[16px] px-3.5 py-3 shadow-[inset_0_0_0_1.5px_var(--color-border-subtle)] has-[:checked]:shadow-[inset_0_0_0_2px_var(--color-action-primary)] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--color-focus-ring)]">
              <input type="radio" name="link-credit" value={o.id} checked={choice === o.id} onChange={() => setChoice(o.id)} disabled={write.pending || write.locked} className="size-4 shrink-0 accent-[var(--color-action-primary)]" />
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-[length:var(--label-m-size)] font-semibold text-ink">{o.name}</span>
                <span className="text-[length:var(--body-s-size)] text-ink-secondary tabular-nums">{c.link.balance(cop(o.balance))}</span>
              </span>
            </label>
          ))}
        </fieldset>
      )}
      <WriteFeedback write={write} draft />
      <SheetActions>
        <Button variant="ghost" onClick={onCancel} disabled={write.pending || write.locked}>{c.confirm.cancel}</Button>
        {options.length > 0 ? <Button type="submit" icon="link" loading={write.pending} loadingLabel={copy.primitives.loading} disabled={write.locked || choice === null}>{c.link.save}</Button> : null}
      </SheetActions>
    </form>
  );
}

/** Desvincular (M1): el crédito sigue igual; también desde un bien archivado, para que pueda ir a otro bien. */
export function UnlinkSheet({ open, onOpenChange, item, credit, onSaved, onConflict }: Base & { item: SheetItem; credit: { id: string; name: string } | null }) {
  return (
    <GuardedSheet open={open && credit !== null} onOpenChange={onOpenChange} title={c.link.unlinkTitle} description={c.link.unlinkBody} adaptive>
      {open && credit ? <UnlinkBody item={item} credit={credit} onSaved={onSaved} onConflict={onConflict} onCancel={() => onOpenChange(false)} /> : null}
    </GuardedSheet>
  );
}

function UnlinkBody({ item, credit, onSaved, onConflict, onCancel }: { item: SheetItem; credit: { id: string; name: string }; onSaved: (m: string) => void; onConflict?: () => void; onCancel: () => void }) {
  const [openedVersion] = useState(item.version);
  const write = useSheetWrite({ action: "unlink_credit_from_item", run: unlinkCreditAction, onSaved: () => onSaved(c.link.unlinked), onConflict });
  return (
    <div className="flex flex-col gap-4">
      <p className="text-[length:var(--body-m-size)] font-semibold text-ink">{credit.name}</p>
      <WriteFeedback write={write} draft />
      <SheetActions>
        <Button variant="ghost" onClick={onCancel} disabled={write.pending || write.locked}>{c.confirm.cancel}</Button>
        <Button variant="danger" icon="link-break" onClick={() => void write.submit({ idempotencyKey: newKey(), itemId: item.id, expectedVersion: openedVersion, creditId: credit.id })} loading={write.pending} loadingLabel={copy.primitives.loading} disabled={write.pending || write.locked}>{c.actions.unlink}</Button>
      </SheetActions>
    </div>
  );
}
