"use client";
// 009 PR B · T027 (comps 09·3a a 09·3c; FR-080, FR-081; C-6; K-4). Simular un abono, único o mensual, con el mismo motor de
// la tabla y sin guardar nada: el estado vive en esta pantalla y se pierde al salir. Las dos alternativas (reducir plazo y
// reducir cuota) se muestran lado a lado, en condicional, sin recomendar una. «Registrar como abono real» abre la hoja del
// abono con el importe y la fecha, nunca con el modo.
import Link from "next/link";
import { useState } from "react";
import { AmountInput } from "@/components/ui/amount-input";
import { AppIcon } from "@/components/ui/app-icon";
import { InlineNotice } from "@/components/ui/inline-notice";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { creditBalanceAt, simulateCredit, type InstallmentRow, type Scenario } from "@/domain/credits";
import type { CreditDetail } from "@/lib/db/credits";
import { carryToScenarioHref, type Prefill } from "@/features/projections/paths";
import { copy } from "@/lib/copy/es";
import { CreditHeader, creditPath, linkStyles } from "./credit-ui";
import { cop, dateLabel, monthYear, rateLabel, toPesos } from "./format";
import { buildCreditModel, type CreditModel, type Member } from "./model";
import { NativeSelect } from "@/components/ui/native-select";

const c = copy.credits;
const s = c.simulator;
type Kind = "single" | "monthly";

const remainingIn = (sc: Scenario, today: string) => sc.schedule.rows.filter((r): r is InstallmentRow => r.kind === "installment" && r.dueDate > today);

export function CreditSimulatorView({ detail, members }: { detail: CreditDetail; members: readonly Member[] | null }) {
  const model = buildCreditModel(detail, members);
  const { credit, today } = model;
  const future = model.installments.filter((r) => r.dueDate > today);
  const [kind, setKind] = useState<Kind>("single");
  const [amount, setAmount] = useState<number | null>(null);
  const [date, setDate] = useState(today);
  const [fromN, setFromN] = useState<number | null>(future[0]?.n ?? null);
  const value = toPesos(amount);
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= today;
  const fromRow = future.find((r) => r.n === fromN) ?? null;
  const owed = kind === "single" && validDate ? creditBalanceAt(model.terms, model.events, date).balance : model.balance.balance;
  const over = value !== null && value > owed;
  const afterN = [...model.installments].reverse().find((r) => r.dueDate <= date)?.n ?? null;

  const result = (() => {
    if (value === null || value <= 0n || over) return null;
    if (kind === "single" && !validDate) return null;
    if (kind === "monthly" && !fromRow) return null;
    const hyp = kind === "single" ? { kind: "single" as const, date, amount: value } : { kind: "monthly" as const, from: fromRow!.dueDate, amount: value };
    return simulateCredit(model.terms, model.events, hyp, today);
  })();

  const insurance = model.next?.insurance ?? 0n;
  const end = model.estimatedEnd ? monthYear(model.estimatedEnd) : "";
  const kindLabel = kind === "single" ? s.single : s.monthly;
  const carry = (mode: "term" | "payment") => (value === null ? null : carryToScenarioHref({
    creditId: credit.id, amount: value.toString(), mode, date: kind === "single" ? date : fromRow!.dueDate, frequency: kind === "single" ? "once" : "monthly",
  } satisfies Prefill));

  return (
    <>
      <CreditHeader title={s.title} back={{ href: creditPath(credit.id), label: credit.name }} meta={s.meta(credit.name, cop(model.balance.balance))} />
      <div className="flex flex-col gap-5 pt-5 pb-8 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start lg:gap-x-8 lg:pt-7">
        <section aria-label={s.kind} className="flex flex-col gap-4 rounded-[22px] bg-overlay p-[18px] shadow-[0_0_0_1px_var(--color-border-subtle)]">
          <InlineNotice icon="eye-slash">{s.notSaved}</InlineNotice>
          <Segmented role="radiogroup" label={s.kind} stretch value={kind} onValueChange={setKind} options={[{ value: "single", label: s.single }, { value: "monthly", label: s.monthly }]} />
          <AmountInput label={kind === "single" ? s.amount : s.amountMonthly} value={amount} onValueChange={setAmount} error={over ? s.over : undefined} />
          {kind === "single" ? (
            <Input type="date" label={s.date} value={date} min={today} help={validDate ? s.dateHint(afterN) : undefined} onChange={(e) => setDate(e.target.value)} inputClassName="text-base"
              error={!validDate && date !== "" ? copy.credits.form.required : undefined} />
          ) : (
            <label className="flex flex-col gap-1.5">
              <span className="text-[length:var(--label-m-size)] font-semibold text-ink">{s.from}</span>
              <NativeSelect value={fromN ?? ""} onChange={(e) => setFromN(Number(e.target.value))}
                className="min-h-12 rounded-[var(--radius-md)] bg-raised px-3 text-base text-ink shadow-[inset_0_0_0_1.5px_var(--color-border-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)]">
                {future.slice(0, 120).map((r) => <option key={r.n} value={r.n}>{s.fromOption(r.n, dateLabel(r.dueDate))}</option>)}
              </NativeSelect>
            </label>
          )}
          <details className="group rounded-[16px] bg-raised px-3.5 py-3">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-[length:var(--label-m-size)] font-semibold text-ink [&::-webkit-details-marker]:hidden">
              {s.assumptions}<AppIcon name="caret-down" weight="bold" size={16} className="transition-transform group-open:rotate-180" />
            </summary>
            <ul className="flex list-disc flex-col gap-1.5 pt-1 pl-5 text-[0.8125rem] leading-[1.45] text-pretty text-ink">
              <li>{s.aRate(rateLabel(credit.rateEaMillionths))}</li>
              <li>{s.aInstallment(cop(model.currentTotal), model.hasInsurance ? cop(insurance) : null)}</li>
              <li>{kind === "single" ? s.aWhen(dateLabel(validDate ? date : today), s.dateHint(afterN)) : s.aWhenMonthly(fromRow?.n ?? 1)}</li>
              <li>{s.aNoProrate}</li>
              <li>{s.aOnTime}</li>
              <li>{s.aBank}</li>
            </ul>
          </details>
        </section>

        <section aria-labelledby="sim-alternatives" aria-live="polite" className="flex flex-col gap-4">
          {model.estimatedEnd ? (
            <p className="flex items-center gap-2.5 rounded-[16px] border-[1.5px] border-dashed border-border-emphasis px-3.5 py-3 text-[0.8125rem] leading-[1.45] text-pretty text-ink-secondary">
              <AppIcon name="equals" weight="bold" size={18} className="shrink-0" />
              {s.baseline(cop(model.currentTotal), model.remaining, end)}
            </p>
          ) : null}
          <h2 id="sim-alternatives" className="text-[0.75rem] leading-[1.3] font-semibold tracking-[0.04em] text-ink-secondary uppercase">{s.alternatives} · {kindLabel}</h2>
          {result ? (
            <div className="grid gap-4 lg:grid-cols-2">
              <Alternative title={s.term} icon="flag-checkered" model={model} scenario={result.term} insurance={insurance} mode="term" carry={carry("term")} />
              <Alternative title={s.installment} icon="arrow-line-down" model={model} scenario={result.installment} insurance={insurance} mode="installment" carry={carry("payment")} />
            </div>
          ) : (
            <p className="rounded-[16px] bg-raised px-3.5 py-4 text-[0.875rem] text-ink-secondary">{s.empty}</p>
          )}
          <p className="text-[0.75rem] leading-[1.45] text-pretty text-ink-secondary">{s.order}</p>
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            {kind === "single" && result && value !== null ? (
              <Link href={`${creditPath(credit.id)}?abono=${value.toString()}&fecha=${date <= today ? date : today}`} className={linkStyles.primary}>
                <AppIcon name="arrow-line-down" weight="bold" size={18} />{s.register}
              </Link>
            ) : null}
            <Link href={creditPath(credit.id)} className={linkStyles.secondary}>{s.exit}</Link>
          </div>
        </section>
      </div>
    </>
  );
}

function Alternative({ title, icon, model, scenario, insurance, mode, carry }: { title: string; icon: "flag-checkered" | "arrow-line-down"; model: CreditModel; scenario: Scenario; insurance: bigint; mode: "term" | "installment"; carry: string | null }) {
  const remaining = remainingIn(scenario, model.today);
  const end = scenario.summary.estimatedEndDate ? monthYear(scenario.summary.estimatedEndDate) : "";
  const newTotal = scenario.summary.installmentCi + insurance;
  const sameCount = remaining.length === model.remaining;
  return (
    <article className="flex flex-col gap-3.5 rounded-[22px] bg-overlay p-[18px] shadow-[0_0_0_1px_var(--color-border-strong)]">
      <h3 className="flex items-center gap-2 font-serif text-[1.3125rem] leading-[1.12] font-semibold text-ink"><AppIcon name={icon} weight="duotone" size={22} />{title}</h3>
      <div className="flex flex-col gap-0.5 border-t border-border pt-2.5">
        <span className="text-[0.8125rem] text-ink-secondary">{mode === "term" ? copy.credits.simulator.keeps : copy.credits.simulator.lowers}</span>
        <b className="text-[1.25rem] font-semibold tracking-[-0.01em] text-ink tabular-nums">{cop(mode === "term" ? model.currentTotal : newTotal)}</b>
        <span className="text-[0.8125rem] text-ink-secondary">{mode === "term" ? copy.credits.simulator.keepsNote : copy.credits.simulator.lowersNote(cop(model.currentTotal))}</span>
      </div>
      <div className="flex flex-col gap-0.5 border-t border-border pt-2.5">
        <span className="text-[0.8125rem] text-ink-secondary">{copy.credits.simulator.ends}</span>
        <b className="text-[1.25rem] font-semibold tracking-[-0.01em] text-ink tabular-nums">{copy.credits.simulator.count(remaining.length)}</b>
        <span className="text-[0.8125rem] text-ink-secondary">{sameCount ? copy.credits.simulator.same(end) : copy.credits.simulator.instead(model.remaining, end)}</span>
      </div>
      <div className="flex flex-col gap-0.5 border-t border-border pt-2.5">
        <span className="text-[0.8125rem] text-ink-secondary">{copy.credits.simulator.saved}</span>
        <b className="text-[1.25rem] font-semibold tracking-[-0.01em] text-saving tabular-nums">{cop(scenario.summary.interestSaved)}</b>
        <span className="text-[0.8125rem] text-ink-secondary">{copy.credits.simulator.savedNote}</span>
      </div>
      {carry ? (
        <Link href={carry} aria-label={`${copy.projections.carry}: ${title}`} className={linkStyles.secondary}>
          <AppIcon name="chart-line-up" weight="bold" size={18} />{copy.projections.carry}
        </Link>
      ) : null}
    </article>
  );
}
