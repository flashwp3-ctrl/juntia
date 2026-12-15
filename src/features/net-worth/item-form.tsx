"use client";
// 010 PR B · T021, T028 (FR-002, FR-010 a FR-012, FR-024, FR-031, FR-034, FR-036; R10, R11). Agregar o editar un elemento:
// clase (cuenta, bien u otra deuda), tipo de una lista cerrada, nombre, disponibilidad solo en cuentas (con el valor por
// defecto de la decisión 37.12; el fondo y la bolsa quedan «sin indicar»), vencimiento con «con vencimiento», valor de compra
// y precio final informativos, titularidad y nota. Al crear, la primera foto es opcional (sin ella, «sin saldo»). Los
// importes usan la entrada de Patrimonio (`limit="netWorth"`, hasta $999.999.999.999). Al crear una otra deuda, los avisos
// de posible doble conteo y de la constructora salen del dominio en el servidor (R10) y no bloquean.
import { useEffect, useId, useState } from "react";
import { AmountInput } from "@/components/ui/amount-input";
import { Button } from "@/components/ui/button";
import { InlineNotice } from "@/components/ui/inline-notice";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { GuardedSheet, useSheetBusy, useSheetReload } from "@/features/credits/guarded-sheet";
import { toPesos } from "@/features/credits/format";
import { WriteUnknown } from "@/features/shared/write-unknown";
import { defaultAvailability, ITEM_TYPES, type Availability, type ItemClass, type ItemType, type NetWorthWarning } from "@/domain/net-worth";
import type { NetWorthItemRecord } from "@/lib/db/net-worth";
import { copy } from "@/lib/copy/es";
import { createNetWorthItemAction, netWorthWarningsAction, updateNetWorthItemAction, type FieldsPayload } from "./actions";
import { netWorthErrorText, type NetWorthError } from "./outcome";
import { NetWorthConflictReload } from "./sheets";
import { useNetWorthWrite } from "./use-net-worth-write";

const c = copy.netWorth;
const f = c.form;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const select = "min-h-12 w-full rounded-[var(--radius-md)] bg-sunken px-3 text-[length:max(var(--field-text-min),var(--body-m-size))] font-medium text-ink shadow-[var(--comp-field-inset)] focus-visible:outline-[length:var(--border-focus)] focus-visible:outline-offset-[var(--focus-offset)] focus-visible:outline-focus focus-visible:outline-solid disabled:opacity-60";

export type ItemDraft = {
  itemClass: ItemClass; itemType: ItemType; name: string; note: string; holder: string;
  availability: Availability | ""; maturity: string; acquisition: number | null; finalPrice: number | null;
  firstAmount: number | null; firstDate: string;
};
type Errors = Partial<Record<"name" | "maturity" | "firstAmount" | "firstDate", string>>;

export function emptyDraft(itemClass: ItemClass, today: string): ItemDraft {
  const itemType = ITEM_TYPES[itemClass][0];
  return {
    itemClass, itemType, name: "", note: "", holder: "", availability: itemClass === "account" ? defaultAvailability(itemType) ?? "" : "",
    maturity: "", acquisition: null, finalPrice: null, firstAmount: null, firstDate: today,
  };
}

function draftOf(item: NetWorthItemRecord, today: string): ItemDraft {
  return {
    itemClass: item.itemClass, itemType: item.itemType, name: item.name, note: item.note ?? "", holder: item.legalHolder ?? "",
    availability: item.availability ?? "", maturity: item.maturityDate ?? "",
    acquisition: item.acquisitionMinor === null ? null : Number(item.acquisitionMinor / 100n),
    finalPrice: item.finalPriceMinor === null ? null : Number(item.finalPriceMinor / 100n),
    firstAmount: null, firstDate: today,
  };
}

/** Los campos como los pide la Server Action (pesos en texto), o los errores por campo. Puro: lo usan el formulario y las pruebas. */
export function validateItemDraft(d: ItemDraft, today: string, creating: boolean): { ok: true; fields: FieldsPayload; firstSnapshot: { amount: string; asOfDate: string } | null } | { ok: false; errors: Errors } {
  const errors: Errors = {};
  const name = d.name.trim();
  if (name === "") errors.name = f.required;
  else if ([...name].length > 60) errors.name = f.nameTooLong;
  const account = d.itemClass === "account";
  const availability = account && d.availability !== "" ? d.availability : null;
  if (availability === "term" && d.maturity !== "" && !DATE.test(d.maturity)) errors.maturity = f.required;
  const first = creating ? toPesos(d.firstAmount) : null;
  if (creating && first !== null && (!DATE.test(d.firstDate))) errors.firstDate = f.required;
  else if (creating && first !== null && d.firstDate > today) errors.firstDate = f.future;
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  const acquisition = d.itemClass === "asset" ? toPesos(d.acquisition) : null;
  const finalPrice = d.itemType === "off_plan" ? toPesos(d.finalPrice) : null;
  return {
    ok: true,
    fields: {
      itemType: d.itemType, name, note: d.note.trim() === "" ? null : d.note.trim(), legalHolder: d.holder.trim() === "" ? null : d.holder.trim(),
      availability, maturityDate: availability === "term" && d.maturity !== "" ? d.maturity : null,
      acquisition: acquisition !== null && acquisition > 0n ? acquisition.toString() : null,
      finalPrice: finalPrice !== null && finalPrice > 0n ? finalPrice.toString() : null,
    },
    firstSnapshot: first === null ? null : { amount: first.toString(), asOfDate: d.firstDate },
  };
}

type FormProps = {
  context: "me" | "us";
  today: string;
  /** Al crear, la clase que se eligió (desde el vacío, por ejemplo). */
  initialClass?: ItemClass;
  item?: NetWorthItemRecord | null;
  onSaved: (message: string, itemId: string | null) => void;
  onConflict?: () => void;
  onCancel?: () => void;
};

export function ItemForm({ context, today, initialClass = "account", item: current = null, onSaved, onConflict, onCancel }: FormProps) {
  // F181-01: el borrador se abre sobre una versión y se envía con ella; tras un refresh, no se reenvía con la nueva.
  const [item] = useState(current);
  const availabilityHelpId = useId();
  const editing = item !== null;
  const reload = useSheetReload();
  const [d, setD] = useState<ItemDraft>(() => (item ? draftOf(item, today) : emptyDraft(initialClass, today)));
  const [errors, setErrors] = useState<Errors>({});
  const [rejected, setRejected] = useState<NetWorthError | null>(null);
  const [warnings, setWarnings] = useState<NetWorthWarning[]>([]);
  const write = useNetWorthWrite({
    action: editing ? "update_net_worth_item" : "create_net_worth_item",
    run: editing ? updateNetWorthItemAction : createNetWorthItemAction,
    onOk: (v) => onSaved(editing ? f.savedEdit : f.saved, v.itemId),
    onRejected: (r) => { setRejected(r.error); if (r.error === "netWorthVersionConflict") onConflict?.(); },
  });
  useSheetBusy(write.pending || write.locked);
  const set = <K extends keyof ItemDraft>(key: K, value: ItemDraft[K]) => { setD((x) => ({ ...x, [key]: value })); setErrors((e) => ({ ...e, [key]: undefined })); };
  // B11 (verificación por agentes, 15 dic 2026): cambiar «Qué es» rehace el formulario y la fecha aparece al escribir un
  // importe; las dos cosas pasan sin mover el foco, así que se anuncian en una región educada.
  const [announce, setAnnounce] = useState("");
  const setClass = (itemClass: ItemClass) => {
    setD((x) => ({ ...emptyDraft(itemClass, today), name: x.name, note: x.note, holder: x.holder, firstAmount: x.firstAmount, firstDate: x.firstDate }));
    if (itemClass !== d.itemClass) setAnnounce(f.classChanged(c.classes[itemClass]));
  };
  const setFirstAmount = (v: number | null) => {
    if (d.firstAmount === null && v !== null) setAnnounce(f.firstDateShown);
    set("firstAmount", v);
  };
  const setType = (itemType: ItemType) => setD((x) => ({ ...x, itemType, availability: x.itemClass === "account" ? defaultAvailability(itemType) ?? "" : "" }));

  // R10: los avisos al crear una otra deuda (FR-031, FR-036). Solo al crear y solo en Deudas; no bloquean.
  const liability = !editing && d.itemClass === "liability";
  const name = d.name;
  useEffect(() => {
    if (!liability) return;
    let live = true;
    const t = setTimeout(() => { void netWorthWarningsAction({ context, name }).then((w) => { if (live) setWarnings(w); }); }, 350);
    return () => { live = false; clearTimeout(t); };
  }, [liability, context, name]);
  const shownWarnings = liability ? warnings : [];

  const submit = () => {
    setRejected(null);
    const result = validateItemDraft(d, today, !editing);
    if (!result.ok) { setErrors(result.errors); return; }
    const key = crypto.randomUUID();
    void write.submit(editing
      ? { idempotencyKey: key, itemId: item.id, expectedVersion: item.version, itemClass: item.itemClass, fields: result.fields }
      : { idempotencyKey: key, context, itemClass: d.itemClass, fields: result.fields, firstSnapshot: result.firstSnapshot });
  };

  const s = write.state;
  const amountKey = d.itemType === "off_plan" ? "off_plan" : d.itemClass;
  return (
    <form className="flex flex-col gap-4" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
      {!editing ? <p className="text-[0.8125rem] leading-[1.45] text-ink-secondary">{context === "us" ? f.contextUs : f.contextMe}</p> : null}
      {!editing ? (
        <div className="flex flex-col gap-2">
          <span className="text-[length:var(--label-m-size)] font-semibold text-ink">{f.itemClass}</span>
          <Segmented role="radiogroup" label={f.itemClass} stretch value={d.itemClass} onValueChange={setClass} disabled={write.pending || write.locked}
            options={[{ value: "account", label: c.classes.account }, { value: "asset", label: c.classes.asset }, { value: "liability", label: c.classes.liability }]} />
        </div>
      ) : null}
      <label className="flex flex-col gap-1.5 text-[length:var(--label-s-size)] font-medium text-ink-secondary">
        {f.type}
        <select value={d.itemType} disabled={write.pending || write.locked} onChange={(e) => setType(e.target.value as ItemType)} className={select}>
          {ITEM_TYPES[d.itemClass].map((t) => <option key={t} value={t}>{c.types[t]}</option>)}
        </select>
      </label>
      <Input label={f.name} placeholder={f.namePlaceholder} value={d.name} maxLength={60} onChange={(e) => set("name", e.target.value)} error={errors.name} disabled={write.pending || write.locked} inputClassName="text-base" />
      {shownWarnings.map((w) => <InlineNotice key={w} icon="warning-circle">{c.warnings[w]}</InlineNotice>)}
      {d.itemClass === "account" ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {/* La ayuda va fuera del <label>, como descripción: dentro se sumaba al nombre (verificación por agentes, 15 dic 2026). */}
          <div className="flex flex-col gap-1.5 text-[length:var(--label-s-size)] font-medium text-ink-secondary">
            <label className="flex flex-col gap-1.5">
              {f.availability}
              <select aria-describedby={availabilityHelpId} value={d.availability} disabled={write.pending || write.locked} onChange={(e) => set("availability", e.target.value as Availability | "")} className={select}>
                <option value="">{c.availability.unset}</option>
                <option value="on_demand">{c.availability.on_demand}</option>
                <option value="term">{c.availability.term}</option>
                <option value="restricted">{c.availability.restricted}</option>
              </select>
            </label>
            <span id={availabilityHelpId} className="font-normal leading-[1.4]">{f.availabilityHelp}</span>
          </div>
          {d.availability === "term" ? <Input type="date" label={f.maturity} value={d.maturity} onChange={(e) => set("maturity", e.target.value)} error={errors.maturity} disabled={write.pending || write.locked} inputClassName="text-base" /> : null}
        </div>
      ) : null}
      {!editing ? (
        // B4 (#187): a ancho completo, para que $999.999.999.999 se vea entero; la fecha va debajo.
        <div className="flex flex-col gap-4">
          <AmountInput label={f.firstAmount[amountKey]} help={f.firstAmountHelp[amountKey]} limit="netWorth" value={d.firstAmount} onValueChange={setFirstAmount} error={errors.firstAmount} disabled={write.pending || write.locked} />
          {d.firstAmount !== null ? <Input type="date" label={f.firstDate} value={d.firstDate} max={today} onChange={(e) => set("firstDate", e.target.value)} error={errors.firstDate} disabled={write.pending || write.locked} inputClassName="text-base" /> : null}
        </div>
      ) : null}
      {d.itemType === "off_plan" ? (
        <>
          <InlineNotice icon="info">{f.offPlanNote}</InlineNotice>
          <AmountInput label={f.finalPrice} help={f.finalPriceHelp} limit="netWorth" value={d.finalPrice} onValueChange={(v) => set("finalPrice", v)} disabled={write.pending || write.locked} />
        </>
      ) : null}
      {d.itemClass === "asset" ? <AmountInput label={f.acquisition} help={f.acquisitionHelp} limit="netWorth" value={d.acquisition} onValueChange={(v) => set("acquisition", v)} disabled={write.pending || write.locked} /> : null}
      <Input label={f.holder} help={f.holderHelp} value={d.holder} maxLength={120} onChange={(e) => set("holder", e.target.value)} disabled={write.pending || write.locked} inputClassName="text-base" />
      <Input label={f.note} value={d.note} maxLength={280} onChange={(e) => set("note", e.target.value)} disabled={write.pending || write.locked} inputClassName="text-base" />
      <p aria-live="polite" className="sr-only">{announce}</p>
      {s.phase === "unknown" ? <WriteUnknown checking={s.checking} notFound={s.notFound} onRetry={() => void write.retry()} onCheck={() => void write.checkStatus()} /> : null}
      {rejected === "netWorthVersionConflict" && editing && reload ? <NetWorthConflictReload onReload={reload} />
        : rejected ? <InlineNotice tone="danger" icon="warning-circle">{rejected === "netWorthVersionConflict" ? c.notices.conflict : netWorthErrorText(rejected)}</InlineNotice> : null}
      <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
        {onCancel ? <Button variant="ghost" onClick={onCancel} disabled={write.pending || write.locked}>{c.confirm.cancel}</Button> : null}
        <Button type="submit" icon="check" loading={write.pending} loadingLabel={copy.primitives.loading} disabled={write.pending || write.locked}>{editing ? f.saveEdit : f.save}</Button>
      </div>
    </form>
  );
}

/** Agregar o editar en una hoja (los formularios aprobados; no hay ruta de alta propia). */
export function ItemFormSheet({ open, onOpenChange, ...props }: FormProps & { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <GuardedSheet open={open} onOpenChange={onOpenChange} title={props.item ? f.editTitle : f.createTitle} adaptive expanded>
      {open ? <ItemForm {...props} onCancel={() => onOpenChange(false)} /> : null}
    </GuardedSheet>
  );
}
