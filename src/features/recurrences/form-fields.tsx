"use client";
// 007 PR A2a · Piezas de las hojas de Recurrentes (07·2, 07·4, 07·5): grupos de opciones como radios nativos (navegables con
// flechas, [V] de 07·2), listas nativas y la vista previa de fechas. El contorno de la opción marcada es de 2 px en tinta, como
// la hoja de Planes; el texto nunca depende del color.
import { useId, type ReactNode } from "react";
import { AppIcon, type AppIconName } from "@/components/ui/app-icon";
import { copy } from "@/lib/copy/es";
import { shortDate } from "@/lib/format";
import { FREQUENCIES, type FrequencyDraft, type FrequencyErrors } from "./rule-input";

export const legendClass = "pb-2 text-[length:var(--label-m-size)] font-semibold text-ink";
const optionClass = "relative flex min-h-12 items-center justify-center gap-1.5 rounded-[14px] px-2 text-center text-[0.8125rem] leading-tight font-semibold text-ink shadow-[0_0_0_1.5px_var(--color-border-subtle)] has-[:checked]:bg-sunken has-[:checked]:shadow-[inset_0_0_0_2px_var(--color-text-primary)] has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-45 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink";

export type Option<T extends string> = { value: T; label: string; icon?: AppIconName; disabled?: boolean };

export function Choice<T extends string>({ legend, options, value, onChange, disabled, help, columns, error }: {
  legend: string; options: readonly Option<T>[]; value: T; onChange: (value: T) => void; disabled?: boolean; help?: ReactNode; columns?: number; error?: string;
}) {
  const name = useId();
  return (
    <fieldset disabled={disabled} className="flex min-w-0 flex-col" aria-describedby={error ? `${name}-error` : undefined}>
      <legend className={legendClass}>{legend}</legend>
      <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${columns ?? options.length}, minmax(0, 1fr))` }}>
        {options.map((o) => (
          <label key={o.value} className={`${optionClass} ${o.disabled ? "" : "cursor-pointer"}`}>
            <input type="radio" name={name} value={o.value} checked={value === o.value} disabled={o.disabled} onChange={() => onChange(o.value)}
              className="absolute inset-0 m-0 cursor-[inherit] appearance-none rounded-[14px] opacity-0" />
            {value === o.value ? <AppIcon name="check" weight="bold" size={14} className="shrink-0" /> : o.icon ? <AppIcon name={o.icon} size={15} className="shrink-0" /> : null}
            <span>{o.label}</span>
          </label>
        ))}
      </div>
      {help ? <div className="pt-1.5 text-[0.75rem] leading-[1.45] text-ink-secondary">{help}</div> : null}
      {error ? <div className="pt-1.5"><FieldError id={`${name}-error`}>{error}</FieldError></div> : null}
    </fieldset>
  );
}

const selectClass = "min-h-12 w-full appearance-none rounded-[var(--radius-md)] bg-sunken px-3 pr-9 text-[length:max(var(--field-text-min),var(--body-m-size))] font-medium text-ink shadow-[var(--comp-field-inset)] disabled:opacity-60 aria-[invalid=true]:shadow-[0_0_0_var(--border-strong)_var(--color-status-danger)]";

export function SelectField({ label, value, onChange, children, help, error, disabled }: {
  label: string; value: string; onChange: (value: string) => void; children: ReactNode; help?: string; error?: string; disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-[length:var(--label-m-size)] font-semibold text-ink">{label}</label>
      <div className="relative">
        <select id={id} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : help ? `${id}-help` : undefined} className={selectClass}>
          {children}
        </select>
        <AppIcon name="caret-down" weight="bold" size={14} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink-secondary" />
      </div>
      {error ? <FieldError id={`${id}-error`}>{error}</FieldError> : help ? <p id={`${id}-help`} className="text-[0.75rem] text-ink-secondary">{help}</p> : null}
    </div>
  );
}

export function FieldError({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p id={id} className="flex items-start gap-1.5 text-[0.8125rem] font-medium text-[var(--comp-danger-text-fg)]">
      <AppIcon name="warning-circle" weight="bold" size={15} className="mt-px shrink-0 text-danger" />
      <span>{children}</span>
    </p>
  );
}

const dateClass = "min-h-12 w-full rounded-[var(--radius-md)] bg-sunken px-3 text-[length:max(var(--field-text-min),var(--body-m-size))] font-medium text-ink shadow-[var(--comp-field-inset)] disabled:opacity-60 aria-[invalid=true]:shadow-[0_0_0_var(--border-strong)_var(--color-status-danger)]";

export function DateField({ label, value, onChange, error, help, min, max, disabled }: {
  label: string; value: string; onChange: (value: string) => void; error?: string; help?: string; min?: string; max?: string; disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-[length:var(--label-m-size)] font-semibold text-ink">{label}</label>
      <input id={id} type="date" value={value} min={min} max={max} disabled={disabled} onChange={(e) => onChange(e.target.value)} aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : help ? `${id}-help` : undefined} className={dateClass} />
      {error ? <FieldError id={`${id}-error`}>{error}</FieldError> : help ? <p id={`${id}-help`} className="text-[0.75rem] text-ink-secondary">{help}</p> : null}
    </div>
  );
}

export function NumberField({ label, value, onChange, error, help, min, max, disabled }: {
  label: string; value: number | null; onChange: (value: number | null) => void; error?: string; help?: string; min?: number; max?: number; disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-[length:var(--label-m-size)] font-semibold text-ink">{label}</label>
      <input id={id} type="number" inputMode="numeric" min={min} max={max} step={1} value={value ?? ""} disabled={disabled}
        onChange={(e) => onChange(e.target.value === "" ? null : Math.trunc(Number(e.target.value)))} aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : help ? `${id}-help` : undefined} className={dateClass} />
      {error ? <FieldError id={`${id}-error`}>{error}</FieldError> : help ? <p id={`${id}-help`} className="text-[0.75rem] text-ink-secondary">{help}</p> : null}
    </div>
  );
}

/** Frecuencia, día, inicio y fin (07·2, 07·2e). `allowOnce` es falso cuando «una sola fecha» no es un destino (F143-11). */
export function FrequencyFields({ draft, set, errors, allowOnce = true, showEnd = true, startHelp, minStart, disabled }: {
  draft: FrequencyDraft; set: (patch: Partial<FrequencyDraft>) => void; errors: FrequencyErrors; allowOnce?: boolean; showEnd?: boolean; startHelp?: string; minStart?: string; disabled?: boolean;
}) {
  const f = copy.recurrences.form;
  const fr = draft.frequency;
  const unit = fr === "custom" ? draft.customUnit : fr === "quarter" || fr === "half" || fr === "year" ? "month" : fr;
  const weekdays = copy.recurrences.frequency.weekdays;
  return (
    <div className="flex flex-col gap-4">
      <SelectField label={f.frequency} value={fr} disabled={disabled} onChange={(v) => set({ frequency: v as FrequencyDraft["frequency"] })}>
        {FREQUENCIES.filter((x) => allowOnce || x !== "once").map((x) => <option key={x} value={x}>{f.frequencies[x]}</option>)}
      </SelectField>
      {fr === "custom" ? (
        <div className="grid grid-cols-2 gap-3">
          <NumberField label={f.every} value={draft.customInterval} min={1} disabled={disabled} error={errors.interval} onChange={(v) => set({ customInterval: v })} />
          <SelectField label={f.frequencies.custom} value={draft.customUnit} disabled={disabled} onChange={(v) => set({ customUnit: v as FrequencyDraft["customUnit"] })}>
            {(["day", "week", "month"] as const).map((u) => <option key={u} value={u}>{f.units[u]}</option>)}
          </SelectField>
        </div>
      ) : null}
      {unit === "semimonth" ? (
        <div className="grid grid-cols-2 gap-3">
          <NumberField label={f.firstDay} value={draft.first} min={1} max={15} disabled={disabled} help={f.firstDayHelp} error={errors.firstDay} onChange={(v) => set({ first: v })} />
          <NumberField label={f.secondDay} value={draft.second} min={16} max={31} disabled={disabled} help={f.secondDayHelp} error={errors.secondDay} onChange={(v) => set({ second: v })} />
        </div>
      ) : null}
      <div className="grid grid-cols-2 gap-3">
        {unit === "month" ? <NumberField label={f.dayOfMonth} value={draft.day} min={1} max={31} disabled={disabled} help={f.dayHelp} error={errors.day} onChange={(v) => set({ day: v })} /> : null}
        {unit === "week" ? (
          <SelectField label={f.weekday} value={String(draft.weekday)} disabled={disabled} onChange={(v) => set({ weekday: Number(v) })}>
            {weekdays.map((w, i) => <option key={w} value={i + 1}>{w}</option>)}
          </SelectField>
        ) : null}
        <div className={unit === "month" || unit === "week" ? "" : "col-span-2"}>
          <DateField label={fr === "once" ? f.date : f.start} value={draft.start} min={minStart} disabled={disabled} error={errors.start} help={startHelp} onChange={(v) => set({ start: v })} />
        </div>
      </div>
      {fr === "once" || !showEnd ? null : (
        <>
          <Choice legend={f.end} value={draft.endMode} disabled={disabled} onChange={(v) => set({ endMode: v })}
            options={[{ value: "none", label: f.endNone }, { value: "date", label: f.endDate }, { value: "count", label: f.endCount }]} />
          {draft.endMode === "date" ? <DateField label={f.endDateLabel} value={draft.endDate} min={draft.start} disabled={disabled} error={errors.endDate} onChange={(v) => set({ endDate: v })} /> : null}
          {draft.endMode === "count" ? <NumberField label={f.countLabel} value={draft.count} min={1} disabled={disabled} error={errors.count} onChange={(v) => set({ count: v })} /> : null}
        </>
      )}
    </div>
  );
}

/** «Próximas fechas», al pie y en mono ([P] de 07·2). */
export function NextDates({ dates }: { dates: string[] }) {
  if (dates.length === 0) return null;
  return (
    <div className="flex flex-col gap-1 rounded-[14px] bg-sunken px-3.5 py-3">
      <p className="text-[0.6875rem] font-semibold tracking-[.08em] text-ink uppercase">{copy.recurrences.form.nextDates}</p>
      <p className="font-mono text-[length:var(--meta-mono-size)] text-ink">{dates.map(shortDate).join(" · ")}</p>
    </div>
  );
}

/** Un aviso neutro con su ícono: C-8, el importe desconocido, la privacidad del aporte. */
export function Notice({ icon, children, tone = "neutral" }: { icon: AppIconName; children: ReactNode; tone?: "neutral" | "warning" }) {
  return (
    <div className={`flex items-start gap-2.5 rounded-[14px] px-3.5 py-3 text-[0.8125rem] leading-[1.45] font-medium text-ink ${tone === "warning" ? "bg-warning-subtle" : "bg-sunken"}`}>
      <AppIcon name={icon} weight="bold" size={17} className={`mt-px shrink-0 ${tone === "warning" ? "text-warning" : "text-ink-secondary"}`} />
      <div>{children}</div>
    </div>
  );
}
