"use client";
// 012 PR B · T023 a T028 (comps 12·2 y 12·3; FR-060 a FR-069, FR-080 a FR-083). «Escenarios»: la lista, el editor y la
// comparación. Un escenario guarda solo supuestos; lo que se ve al editar se calcula en el navegador sobre lo ya leído (preview.ts), sin escribir nada. Se
// guarda con la versión que se vio al abrir: si el escenario cambió en otro lugar, se muestra lo guardado y el cambio
// propio queda a la vista para volver a añadirlo (P-7a). La comparación no ordena ni califica (FR-065, DEC-R17).
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { AppIcon } from "@/components/ui/app-icon";
import { Button } from "@/components/ui/button";
import { InlineNotice } from "@/components/ui/inline-notice";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { MAX_ADJUSTMENTS, validateScenario, type ViolationCode } from "@/domain/projections/validation";
import type { Adjustment, Band } from "@/domain/projections";
import { cop, dateLabel } from "@/features/credits/format";
import { WriteUnknown } from "@/features/shared/write-unknown";
import { copy } from "@/lib/copy/es";
import { monthTitle } from "@/lib/format";
import { saveScenarioAction } from "./actions";
import { encodeAdjustment } from "./adjustment";
import { Alerts, AssumptionsCard, GoalsCard, MonthlyTable } from "./base-section";
import { ProjectionChart, type ChartSeries } from "./chart";
import { describeAdjustment, referencesOf, type AdjustmentNames, type ProjectionScreen, type ProjectionView } from "./model";
import { projectionErrorText, type ProjectionError } from "./outcome";
import { previewDraft, type DraftPreview } from "./preview";
import { useSnapshot } from "./use-snapshot";
import { linkStyles, projectionsHref } from "./paths";
import { AdjustmentSheet, DeleteScenarioSheet } from "./sheets";
import { BandValue, body, cardClass, Mark, meta, Note, overline } from "./ui";
import { useProjectionWrite } from "./use-projection-write";
import { NativeSelect } from "@/components/ui/native-select";

const c = copy.projections;
export const MAX_SCENARIOS = 10;
const heading = "font-serif text-[1.3125rem] leading-[1.12] font-semibold text-ink";

const listHref = (compare: readonly string[] = []) => projectionsHref({ section: "scenarios", compare });
const openHref = (id: string) => projectionsHref({ section: "scenarios", scenario: id });
export const NEW_HREF = `${projectionsHref({ section: "scenarios" })}&escenario=nuevo`;

/** Los nombres para describir un ajuste, a partir del catálogo que rige en el editor. */
function namesOf(screen: ProjectionScreen, catalog: ProjectionScreen["catalog"]): AdjustmentNames {
  const by = (list: ProjectionScreen["catalog"]["rules"]) => Object.fromEntries(list.map((r) => [r.id, r.name]));
  const { rules, credits, goals, items } = catalog;
  const input = screen.snapshot?.input;
  const members = Object.fromEntries((input?.members ?? []).map((m) => [m.userId, m.userId === input!.viewer ? screen.names.me : screen.names.partner]));
  return { rules: by(rules), credits: by(credits), goals: by(goals), items: by(items), adjustments: {}, members };
}

// ---------------------------------------------------------------------------------------------------------------------
// La comparación (12·3).
// ---------------------------------------------------------------------------------------------------------------------
type Magnitude = "balance" | "debts" | "netWorth";

const bandOf = (view: ProjectionView, i: number, magnitude: Magnitude): Band | null => {
  const m = view.months[i];
  if (!m) return null;
  if (magnitude === "debts") return m.debtTotal === null ? null : { low: m.debtTotal, high: m.debtTotal };
  return magnitude === "balance" ? m.balance : m.netWorth;
};

/** La diferencia en palabras (P-9a). Con dos extremos distintos se dicen los dos; si cambian de sentido, también. */
export function differenceText(name: string, what: string, diff: Band | null): string {
  if (diff === null) return c.compare.difference.noneFor(name);
  const { low, high } = diff;
  const abs = (v: bigint) => cop(v < 0n ? -v : v);
  if (low === 0n && high === 0n) return c.compare.difference.sameFor(name, what);
  if (low >= 0n && high >= 0n) return c.compare.difference.higherFor(name, what, low === high ? abs(low) : c.chart.range(abs(low < high ? low : high), abs(low < high ? high : low)));
  if (low <= 0n && high <= 0n) {
    const a = -low, b = -high;
    return c.compare.difference.lowerFor(name, what, a === b ? cop(a) : c.chart.range(cop(a < b ? a : b), cop(a < b ? b : a)));
  }
  return c.compare.difference.mixedFor(name, what, abs(low < 0n ? low : high), abs(low < 0n ? high : low));
}

/** La tasa escrita, en porcentaje con coma (la hoja la escribe igual): 90.000 millonésimas son «9 %». Solo para mostrarla. */
const rateText = (millionths: number) => `${String(millionths / 10_000).replace(".", ",")} %`;
type Compared = ProjectionScreen["compared"][number];

/** Las tasas de cada escenario comparado, a la vista (FR-100, comp 12·3b); una inversión sin tasa lo dice (C-9). */
function rateNotes(compared: readonly Compared[]): string[] {
  return compared.flatMap((x) => x.projection.adjustments.flatMap((a) => {
    if (a.rateEaMillionths !== null && (a.kind === "invest" || a.kind === "asset_value" || a.kind === "credit_hypothetical")) return [c.compare.rateFor(rateText(a.rateEaMillionths), x.name)];
    return a.kind === "invest" ? [c.compare.noRateFor(x.name)] : [];
  }));
}

/**
 * Por qué dos escenarios dan el mismo saldo (comp 12·3b): solo cuando es cierto por construcción y la cifra se acredita.
 * Cada uno tiene un único ajuste aplicado, un abono único o una inversión, con el mismo importe solicitado y la misma
 * fecha, y el saldo coincide mes a mes. F200-02: el importe que se dice tiene que ser el que salió de verdad. Sin texto si
 * el motor recortó un abono (prepayment_clipped), si la fecha cae fuera del horizonte, o si el saldo de cada escenario no
 * queda, mes a mes, justo ese importe por debajo de la base desde el mes de la fecha (y igual antes). Ante la duda, la
 * comparación queda neutral.
 */
export function sameOutflow(base: ProjectionView, compared: readonly Compared[], months: number): string | null {
  if (compared.length !== 2) return null;
  const single = compared.map((x) => {
    const list = x.projection.adjustments;
    const a = list.length === 1 ? list[0]! : null;
    return a && a.status === "applied" && a.frequency === "once" && a.amount !== null && (a.kind === "invest" || a.kind === "credit_extra_payment") ? a : null;
  });
  const [a, b] = single;
  if (!a || !b || a.amount === null || a.amount !== b.amount || a.startsOn !== b.startsOn) return null;
  if (compared.some((x) => x.projection.alerts.some((al) => al.code === "prepayment_clipped"))) return null;
  const amount = a.amount, outMonth = a.startsOn.slice(0, 7);
  const [x, y] = compared as [Compared, Compared];
  let seen = false;
  for (let i = 0; i <= months; i++) {
    const m = base.months[i], p = x.projection.months[i], q = y.projection.months[i];
    if (!m || !p || !q || m.month !== p.month || m.month !== q.month) return null;
    if (!m.balance || !p.balance || !q.balance || p.balance.low !== q.balance.low || p.balance.high !== q.balance.high) return null;
    const after = m.month.slice(0, 7) >= outMonth;
    if (after) seen = true;
    const expected = after ? amount : 0n;
    if (m.balance.low - p.balance.low !== expected || m.balance.high - p.balance.high !== expected) return null;
  }
  if (!seen) return null;
  return c.compare.sameOutflow(`«${x.name}» y en «${y.name}»`, cop(amount), dateLabel(a.startsOn));
}

/** Un escenario solo de aportes a metas da el mismo saldo: se explica para que no parezca que no funcionó (FR-022). */
const onlyGoals = (x: Compared) => x.projection.adjustments.length > 0 && x.projection.adjustments.every((a) => a.kind === "goal_contribution");
const isZero = (b: Band | null) => b !== null && b.low === 0n && b.high === 0n;

export function Comparison({ screen }: { screen: ProjectionScreen }) {
  const me = screen.context === "me";
  const [magnitude, setMagnitude] = useState<Magnitude>(me ? "balance" : "netWorth");
  // Cambiar la magnitud cambia la gráfica y su tabla: se anuncia, como el cambio de contexto (MOTION_SYSTEM §1).
  const [announce, setAnnounce] = useState("");
  const base = screen.base;
  const columns = [{ id: "base", name: c.compare.base, projection: base }, ...screen.compared];
  const horizon = screen.compare?.horizonMonths ?? base.horizonMonths;
  const lastMonth = columns[0]!.projection.months[horizon]?.month ?? base.last.month;
  const shapes = ["circle", "square", "triangle"] as const;
  const dashes = ["6 4", "2 3", "8 3 2 3"] as const;
  const series: ChartSeries[] = columns.map((col, index) => ({
    id: col.id, label: col.name, kind: "band", shape: shapes[index]!, dash: dashes[index]!,
    points: col.projection.months.slice(0, horizon + 1).map((m, i) => {
      const band = bandOf(col.projection, i, magnitude);
      return { month: m.month, low: band?.low ?? null, high: band?.high ?? null, exact: band?.low === band?.high };
    }),
  }));
  const last = (view: ProjectionView) => view.months[horizon] ?? view.last;
  const extraCredits = new Set(screen.compared.flatMap((x) => x.projection.credits.filter((cr) => cr.simulatedFrom !== null || cr.supposed).map((cr) => cr.creditId)));
  const invests = screen.compared.some((x) => last(x.projection).investments !== null);
  const rows: { label: string; of: (v: ProjectionView) => React.ReactNode }[] = [
    ...(me ? [{ label: c.base.final.balance, of: (v: ProjectionView) => { const b = last(v).balance; return b ? <BandValue band={b} /> : c.noFigure; } }] : []),
    { label: c.base.final.debts, of: (v) => { const d = last(v).debtTotal; return d === null ? c.noFigure : cop(d); } },
    { label: c.base.final.netWorth, of: (v) => { const n = last(v).netWorth; return n ? <BandValue band={n} /> : c.noFigure; } },
    { label: c.base.final.earmarked, of: (v) => { const e = last(v).earmarked; return e === null ? c.noFigure : cop(e); } },
    ...[...extraCredits].map((id) => ({
      label: `${c.compare.interest} · ${screen.catalog.credits.find((r) => r.id === id)?.name ?? screen.compared.flatMap((x) => x.projection.credits).find((cr) => cr.creditId === id)?.name ?? c.line.fallbackCredit}`,
      of: (v: ProjectionView) => { const cr = v.credits.find((x) => x.creditId === id); return cr ? cop(cr.horizonInterest) : c.noFigure; },
    })),
    ...(invests ? [{ label: c.compare.investment, of: (v: ProjectionView) => { const x = last(v).investments; return x === null ? c.noFigure : cop(x); } }] : []),
  ];
  const magnitudes: { value: Magnitude; label: string }[] = [
    ...(me ? [{ value: "balance" as const, label: c.compare.magnitude.balance }] : []),
    { value: "debts", label: c.compare.magnitude.debts },
    { value: "netWorth", label: c.compare.magnitude.netWorth },
  ];
  const what = magnitude === "balance" ? c.compare.what.balance : magnitude === "debts" ? c.compare.what.debts : c.compare.what.netWorth;
  const differenceOf = (x: ProjectionScreen["compared"][number]): Band | null => {
    if (magnitude !== "debts") return magnitude === "balance" ? x.difference.balance : x.difference.netWorth;
    return x.difference.debtTotal === null ? null : { low: x.difference.debtTotal, high: x.difference.debtTotal };
  };
  const rates = rateNotes(screen.compared);
  const same = me ? sameOutflow(screen.base, screen.compared, horizon) : null;

  return (
    <div className="flex flex-col gap-5">
      <p className={body}>{c.compare.lead(monthTitle(lastMonth))}</p>
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] lg:items-start lg:gap-6">
        <section aria-label={c.compare.title} className={cardClass}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className={heading}>{c.compare.title}</h2>
            <Mark kind="projected" />
          </div>
          <Segmented role="radiogroup" label={c.compare.magnitude.label} stretch value={magnitude} options={magnitudes}
            onValueChange={(v) => { setMagnitude(v); setAnnounce(c.compare.nowShowing(magnitudes.find((m) => m.value === v)?.label ?? "")); }} />
          <p role="status" className="sr-only">{announce}</p>
          <ProjectionChart series={series} caption={`${c.chart.caption(monthTitle(lastMonth))}. ${c.mark.projected}.`} ariaLabel={c.compare.title} />
        </section>
        <div className="flex flex-col gap-3">
          {rates.map((text) => <Note key={text} tone="raised" icon="percent">{text}</Note>)}
          <ul className="flex flex-col gap-2">
            {screen.compared.map((x) => {
              const diff = differenceOf(x);
              return (
                <li key={x.id}>
                  <Note tone="raised">{differenceText(x.name, what, diff)}{isZero(diff) && magnitude !== "debts" && onlyGoals(x) ? <span className={`block ${meta}`}>{c.compare.goalsNoBalance}</span> : null}</Note>
                </li>
              );
            })}
          </ul>
          {same && magnitude === "balance" ? <p className={meta}>{same}</p> : null}
          <section aria-labelledby="compare-supposed" className={cardClass}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="compare-supposed" className={heading}>{c.compare.supposedTitle}</h2>
              <Mark kind="assumption" />
            </div>
            {screen.compared.map((x) => (
              <div key={x.id} className="flex flex-col gap-1">
                <span className={`${overline} break-words`}>{x.name}</span>
                {x.projection.adjustments.length === 0 ? <p className={meta}>{c.editor.empty}</p> : (
                  <ul className="flex flex-col gap-1 text-[0.8125rem] text-ink">
                    {x.projection.adjustments.map((a) => (
                      <li key={a.id} className="break-words">
                        {a.description}{a.rateEaMillionths !== null ? `, ${c.compare.rate(rateText(a.rateEaMillionths))}` : ""}{" "}
                        <span className={meta}>{dateLabel(a.startsOn)}{a.status === "no_effect" ? ` · ${c.scenarios.noEffect}` : a.status === "expired" ? ` · ${c.scenarios.expired}` : ""}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </section>
          <p className={meta}>{c.compare.noVerdict}</p>
        </div>
      </div>
      <section aria-labelledby="compare-table" className={cardClass}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="compare-table" className={heading}>{c.compare.table}</h2>
          <Mark kind="projected" />
        </div>
        {/* A 390, cada concepto con sus columnas debajo; a 1440, tabla. */}
        <div className="flex flex-col gap-2 lg:hidden">
          {rows.map((row) => (
            <div key={row.label} className="flex flex-col gap-1 rounded-[14px] bg-raised px-3.5 py-2.5 text-[0.8125rem]">
              <p className="font-semibold text-ink">{row.label}</p>
              <dl className="flex flex-col gap-1">
                {columns.map((col) => (
                  <div key={col.id} className="flex flex-wrap justify-between gap-x-3"><dt className="break-words text-ink-secondary">{col.name}</dt><dd className="ml-auto text-right text-ink tabular-nums">{row.of(col.projection)}</dd></div>
                ))}
              </dl>
            </div>
          ))}
        </div>
        <table className="hidden w-full text-[0.8125rem] lg:table">
          <thead>
            <tr className="border-b border-border-strong text-[0.75rem] text-ink-secondary">
              <th scope="col" className="py-1.5 pr-3 text-left font-semibold">{c.compare.concept}</th>
              {columns.map((col) => <th key={col.id} scope="col" className="py-1.5 pl-3 text-right font-semibold">{col.name}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label} className="border-b border-border last:border-b-0">
                <th scope="row" className="py-2 pr-3 text-left font-semibold text-ink">{row.label}</th>
                {columns.map((col) => <td key={col.id} className="py-2 pl-3 text-right text-ink tabular-nums">{row.of(col.projection)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
        <AssumptionsCard screen={screen} view={base} idPrefix="compare" />
        {/* Los ajustes de cada escenario ya están arriba, junto a la comparación; aquí, solo sus avisos. */}
        {screen.compared.some((x) => x.projection.alerts.length > 0) ? (
          <div className="flex flex-col gap-4">
            {screen.compared.filter((x) => x.projection.alerts.length > 0).map((x) => (
              <div key={x.id} className="flex flex-col gap-1">
                <span className={`${overline} break-words`}>{x.name}</span>
                <Alerts alerts={x.projection.alerts} catalog={screen.catalog} idPrefix={`compare-${x.id}`} />
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// La lista (12·2a, 12·2f).
// ---------------------------------------------------------------------------------------------------------------------
export function ScenarioList({ screen }: { screen: ProjectionScreen }) {
  const full = screen.scenarios.length >= MAX_SCENARIOS;
  const selected = screen.compareIds;
  return (
    <section aria-labelledby="projection-scenarios" className="flex flex-col gap-3">
      <h2 id="projection-scenarios" className={overline}>{c.scenarios.count(screen.scenarios.length)} · {c.editor.adjustmentCount(screen.scenarios.length, MAX_SCENARIOS)}</h2>
      <p className={body}>{c.scenarios.lead[screen.context]}</p>
      {screen.scenarios.length === 0 ? <Note>{c.scenarios.empty}</Note> : (
        <ul className="flex flex-col divide-y divide-border">
          {screen.scenarios.map((s) => {
            const on = selected.includes(s.id);
            const next = on ? selected.filter((id) => id !== s.id) : [...selected, s.id];
            const blocked = !on && selected.length >= 2;
            return (
              <li key={s.id} className="flex flex-wrap items-center gap-2 py-2">
                <Link href={openHref(s.id)} aria-label={`${c.scenarios.open(s.name)} ${c.scenarios.where(c.horizon.months(s.horizonMonths))}`} className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-[var(--radius-md)] px-1 hover:bg-sunken">
                  <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-[12px] bg-sunken text-ink"><AppIcon name="chart-line-up" weight="bold" size={18} /></span>
                  <span className="flex min-w-0 flex-col">
                    <span className="text-[0.875rem] font-semibold break-words text-ink">{s.name}</span>{" "}
                    <span className={meta}>{c.scenarios.where(c.horizon.months(s.horizonMonths))}</span>
                  </span>
                  <AppIcon name="caret-right" weight="bold" size={16} className="ml-auto shrink-0 text-ink-secondary" />
                </Link>
                {blocked ? null : (
                  <Link href={listHref(next)} scroll={false} aria-label={on ? c.scenarios.compareOn(s.name) : c.scenarios.compare(s.name)}
                    className={`inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-[0.75rem] font-semibold ${on ? "bg-ink text-canvas" : "bg-raised text-ink shadow-[inset_0_0_0_1.5px_var(--color-border-subtle)]"}`}>
                    <AppIcon name={on ? "check" : "arrows-left-right"} weight="bold" size={14} />{c.compare.title}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {/* El tope de dos se dice siempre junto a los botones «Comparación», no solo al llegar a él. */}
      {screen.scenarios.length > 0 ? <p className={meta}>{selected.length >= 2 ? c.compare.two : c.compare.nothing}</p> : null}
      {full ? <Note>{c.scenarios.limit}</Note> : <Link href={NEW_HREF} className={linkStyles.primary}><AppIcon name="plus" weight="bold" size={18} />{c.scenarios.create}</Link>}
      <p className={meta}>{c.scenarios.recalculated}</p>
    </section>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// El editor (12·2b a 12·2g).
// ---------------------------------------------------------------------------------------------------------------------
type Draft = Readonly<{ name: string; months: number; adjustments: readonly Adjustment[] }>;
type Opened = Draft & Readonly<{ version: number | null }>;
const fingerprint = (a: Adjustment) => JSON.stringify(Object.entries(a).filter(([k]) => k !== "position").sort(([x], [y]) => (x < y ? -1 : 1)),
  (_k, v) => (typeof v === "bigint" ? `${v}n` : v));
const numbered = (list: readonly Adjustment[]) => list.map((a, i) => ({ ...a, position: i + 1 }));

export function ScenarioEditor({ screen, onSaved, onConflict }: { screen: ProjectionScreen; onSaved: (message: string) => void; onConflict: () => void }) {
  const router = useRouter();
  const open = screen.open;
  const fromServer = (): Opened => open
    ? { name: open.name, months: open.horizonMonths, adjustments: open.adjustments, version: open.version }
    : { name: "", months: screen.horizonMonths, adjustments: screen.prefill ? [prefilled(screen)] : [], version: null };
  const [opened, setOpened] = useState<Opened>(fromServer);
  const [draft, setDraft] = useState<Draft>(opened);
  const [pending, setPending] = useState<Draft & { base: Draft } | null>(null);
  const [conflicted, setConflicted] = useState(false);
  const [sheet, setSheet] = useState<{ initial: Adjustment | null } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<ProjectionError | "name" | null>(null);

  // La versión nueva del servidor (tras guardar o tras un conflicto): se adopta lo guardado; si venía de un conflicto, el
  // borrador propio queda a la vista (P-7a). Se ajusta en el render, como en la 011.
  if (open && open.version !== opened.version) {
    const next = fromServer();
    if (conflicted) setPending({ ...draft, base: opened });
    setConflicted(false);
    setOpened(next);
    setDraft(next);
    setError(null);
  }

  const dirty = draft.name !== opened.name || draft.months !== opened.months
    || draft.adjustments.map(fingerprint).join("|") !== opened.adjustments.map(fingerprint).join("|");

  const change = (patch: Partial<Draft>) => {
    setDraft({ ...draft, ...patch });
    setError(null);
  };

  const write = useProjectionWrite({
    action: "projection_save_scenario",
    run: saveScenarioAction,
    onOk: (value) => {
      onSaved(c.scenarios.saved);
      if (!open && value.kind === "scenario") router.replace(openHref(value.scenarioId));
      else router.refresh();
    },
    onRejected: (r) => {
      setError(r.error);
      if (r.error === "projectionVersionConflict") { setConflicted(true); onConflict(); router.refresh(); }
    },
  });
  const busy = write.pending || write.locked;

  const save = () => {
    if (draft.name.trim().length < 1 || draft.name.trim().length > 60) return setError("name");
    setError(null);
    setPending(null);
    void write.submit({
      idempotencyKey: crypto.randomUUID(), context: screen.context, scenarioId: open?.id ?? null, expectedVersion: opened.version,
      name: draft.name.trim(), horizonMonths: draft.months, adjustments: numbered(draft.adjustments).map(encodeAdjustment),
    });
  };

  const wider = useSnapshot(screen.snapshot!, screen.context, draft.months);
  // F198-02: selectores, nombres y validación salen de la instantánea vigente; al ampliar el horizonte aparecen referencias nuevas.
  const catalog = useMemo(() => referencesOf(wider.snapshot.input), [wider.snapshot]);
  const names = useMemo(() => namesOf(screen, catalog), [screen, catalog]);
  const firstName = screen.names.first;
  const check = (value: Adjustment): ViolationCode | null => {
    const others = draft.adjustments.filter((a) => a.id !== value.id);
    const run = (adjustments: readonly Adjustment[]) => validateScenario({
      context: screen.context, today: screen.today, catalog,
      previous: { id: open?.id ?? "draft", context: screen.context, name: "x", horizonMonths: opened.months, adjustments: opened.adjustments },
      next: { id: open?.id ?? "draft", context: screen.context, name: "x", horizonMonths: draft.months, adjustments },
    });
    const index = draft.adjustments.findIndex((a) => a.id === value.id);
    const next = index < 0 ? [...others, value] : draft.adjustments.map((a) => (a.id === value.id ? value : a));
    const before = new Set(run(others).map((v) => `${v.code}|${v.adjustmentId}`));
    return run(numbered(next)).find((v) => v.adjustmentId === value.id || !before.has(`${v.code}|${v.adjustmentId}`))?.code ?? null;
  };
  const submitAdjustment = (value: Adjustment) => {
    const exists = draft.adjustments.some((a) => a.id === value.id);
    change({ adjustments: exists ? draft.adjustments.map((a) => (a.id === value.id ? value : a)) : [...draft.adjustments, value] });
    setSheet(null);
  };

  // La vista previa se calcula aquí, sobre la instantánea (preview.ts): cambiar un ajuste no vuelve a leer.
  const computed = useMemo<DraftPreview | "error" | null>(() => {
    if (draft.months > wider.snapshot.horizonMonths) return null;
    try {
      return previewDraft(wider.snapshot, { context: screen.context, horizonMonths: draft.months, adjustments: numbered(draft.adjustments) }, names.members);
    } catch {
      return "error";
    }
  }, [wider.snapshot, screen.context, draft.months, draft.adjustments, names.members]);
  const shown = computed !== "error" ? computed : null;
  const preview = computed === "error" || wider.error ? "error" : wider.loading ? "loading" : null;
  const result = shown?.result ?? open?.result ?? screen.base;
  const difference = shown?.difference ?? null;
  const status = new Map(result.adjustments.map((a) => [a.id, a.status]));
  const full = !open && screen.scenarios.length >= MAX_SCENARIOS;
  const me = screen.context === "me";
  const headline = me ? result.last.balance : result.last.netWorth;
  const headlineDiff = difference ? (me ? difference.balance : difference.netWorth) : null;

  if (full) {
    return (
      <div className="flex flex-col gap-3">
        <Note>{c.scenarios.limit}</Note>
        <Link href={listHref()} className={linkStyles.secondary}>{c.editor.backToList}</Link>
      </div>
    );
  }

  const changedPending = pending ? pending.adjustments.filter((a) => !draft.adjustments.some((b) => fingerprint(a) === fingerprint(b))
    && !pending.base.adjustments.some((b) => fingerprint(a) === fingerprint(b))) : [];
  const removedPending = pending ? draft.adjustments.filter((a) => pending.base.adjustments.some((b) => b.id === a.id) && !pending.adjustments.some((b) => b.id === a.id)) : [];

  return (
    <div className="flex flex-col gap-5">
      <Link href={listHref()} className="inline-flex min-h-11 items-center gap-1 self-start text-[0.8125rem] font-semibold text-ink-secondary hover:text-ink">
        <AppIcon name="caret-left" weight="bold" size={16} />{c.editor.backToList}
      </Link>
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start lg:gap-6">
        <div className="flex min-w-0 flex-col gap-4">
          <h2 className={heading}>{open ? open.name : c.editor.newTitle}</h2>

          {pending ? (
            <div role="alert" className="flex flex-col gap-2 rounded-[16px] bg-danger-subtle px-3.5 py-3 text-[0.8125rem] text-ink">
              <b>{c.scenarios.pendingTitle}</b>
              <span>{c.scenarios.pendingBody}</span>
              <ul className="flex flex-col gap-1.5">
                {pending.name !== pending.base.name && pending.name !== draft.name ? (
                  <li className="flex flex-wrap items-center justify-between gap-2"><span>{c.scenarios.pendingName(pending.name)}</span><Button size="sm" variant="secondary" onClick={() => change({ name: pending.name })}>{c.scenarios.pendingAgain}</Button></li>
                ) : null}
                {pending.months !== pending.base.months && pending.months !== draft.months ? (
                  <li className="flex flex-wrap items-center justify-between gap-2"><span>{c.scenarios.pendingHorizon(c.horizon.months(pending.months))}</span><Button size="sm" variant="secondary" onClick={() => change({ months: pending.months })}>{c.scenarios.pendingAgain}</Button></li>
                ) : null}
                {changedPending.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center justify-between gap-2">
                    <span>{describeAdjustment(a, names)} · {dateLabel(a.startsOn)}</span>
                    <Button size="sm" variant="secondary" onClick={() => submitAdjustment(a)}>{c.scenarios.pendingAgain}</Button>
                  </li>
                ))}
                {removedPending.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center justify-between gap-2">
                    <span>{c.scenarios.pendingRemoved(describeAdjustment(a, names))}</span>
                    <Button size="sm" variant="secondary" onClick={() => change({ adjustments: draft.adjustments.filter((b) => b.id !== a.id) })}>{c.editor.remove}</Button>
                  </li>
                ))}
              </ul>
              <Button size="sm" variant="ghost" className="self-start" onClick={() => setPending(null)}>{c.scenarios.pendingDiscard}</Button>
            </div>
          ) : null}

          <Input label={c.editor.name} value={draft.name} maxLength={60} placeholder={c.editor.namePlaceholder} disabled={busy}
            onChange={(e) => change({ name: e.target.value })} error={error === "name" ? c.editor.errors.name : undefined} inputClassName="text-base" />
          <label className="flex flex-col gap-1.5">
            <span className="text-[length:var(--label-m-size)] font-semibold text-ink">{c.editor.horizon}</span>
            <NativeSelect value={draft.months} disabled={busy} onChange={(e) => change({ months: Number(e.target.value) })}
              className="min-h-12 w-full rounded-[var(--radius-md)] bg-raised px-3 text-base text-ink shadow-[inset_0_0_0_1.5px_var(--color-border-subtle)]">
              {[...Array(60).keys()].map((i) => <option key={i} value={i + 1}>{c.horizon.months(i + 1)}</option>)}
            </NativeSelect>
          </label>

          <h3 className={overline}>{c.editor.adjustments} · {c.editor.adjustmentCount(draft.adjustments.length, MAX_ADJUSTMENTS)}</h3>
          {draft.adjustments.length === 0 ? <p className={body}>{c.editor.empty}</p> : (
            <ul className="flex flex-col gap-2">
              {draft.adjustments.map((a) => {
                const state = a.startsOn < screen.today ? "expired" : status.get(a.id);
                const off = state === "no_effect" || state === "expired";
                const text = describeAdjustment(a, names);
                return (
                  <li key={a.id} className={`flex flex-col gap-1 rounded-[16px] px-3.5 py-3 ${off ? "border-[1.5px] border-dashed border-border-emphasis" : "bg-raised"}`}>
                    <span className="text-[0.8125rem] font-semibold break-words text-ink">{text}</span>
                    <span className={meta}>{c.kinds[a.kind]} · {dateLabel(a.startsOn)}{"endsOn" in a && a.endsOn ? ` – ${dateLabel(a.endsOn)}` : ""}</span>
                    {off ? <Mark kind="off">{state === "expired" ? c.scenarios.expired : c.scenarios.noEffect}</Mark> : null}
                    {state === "no_effect" ? <span className={meta}>{c.scenarios.noEffectNote}</span> : null}
                    <span className="flex flex-wrap gap-2">
                      <Button size="sm" variant="secondary" disabled={busy} onClick={() => setSheet({ initial: a })}>{c.editor.edit}<span className="sr-only">: {text}</span></Button>
                      <Button size="sm" variant="ghost" disabled={busy} onClick={() => change({ adjustments: draft.adjustments.filter((b) => b.id !== a.id) })}>{c.editor.remove}<span className="sr-only">: {text}</span></Button>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
          {draft.adjustments.length < MAX_ADJUSTMENTS
            ? <Button variant="secondary" icon="plus" disabled={busy} onClick={() => setSheet({ initial: null })}>{c.editor.add}</Button>
            : <p className={meta}>{c.editor.limit(MAX_ADJUSTMENTS)}</p>}

          {write.state.phase === "unknown" ? (
            <WriteUnknown checking={write.state.checking} notFound={write.state.notFound} onRetry={() => void write.retry()} onCheck={() => void write.checkStatus()} />
          ) : null}
          {error && error !== "name" ? <InlineNotice tone="danger" icon="warning-circle">{error === "projectionVersionConflict" ? c.scenarios.conflict : projectionErrorText(error)}</InlineNotice> : null}
          {dirty && open ? <p className={meta}>{c.scenarios.unsaved}</p> : null}
          <Button icon="check" loading={write.pending} loadingLabel={c.editor.saving} disabled={busy} onClick={save}>{c.editor.save}</Button>
          {open ? <Button variant="ghost" icon="trash" disabled={busy} onClick={() => setDeleting(true)}>{c.scenarios.deleteAction}</Button> : null}
          <p className={meta}>{c.scenarios.onlySupposed}</p>
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <section aria-labelledby="scenario-result" aria-live="polite" className={cardClass}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 id="scenario-result" className={heading}>{c.scenarios.resultAt(monthTitle(result.last.month))}</h3>
              <Mark kind="projected" />
            </div>
            {preview === "loading" ? <p className={meta}>{c.scenarios.previewLoading}</p> : null}
            {preview === "error" ? (
              <>
                <InlineNotice tone="danger" icon="warning-circle">{c.scenarios.previewFailed}</InlineNotice>
                {wider.error ? <Button size="sm" variant="secondary" className="self-start" onClick={wider.retry}>{c.scenarios.previewRetry}</Button> : null}
              </>
            ) : (
              <>
                <span className={overline}>{me ? c.base.final.balance : c.base.final.netWorth}</span>
                <span className="text-[1.5rem] font-medium break-words text-ink">{headline ? <BandValue band={headline} /> : c.noFigure}</span>
                {headlineDiff ? (
                  <Note tone="raised" icon="arrows-left-right">
                    {differenceText(draft.name.trim() || c.scenarios.newDraft, me ? c.compare.what.balance : c.compare.what.netWorth, headlineDiff)}
                    {isZero(headlineDiff) && draft.adjustments.length > 0 && draft.adjustments.every((a) => a.kind === "goal_contribution") ? <span className={meta}>{c.compare.goalsNoBalance}</span> : null}
                  </Note>
                ) : null}
                {shown && dirty ? <p className={meta}>{c.scenarios.preview}</p> : null}
              </>
            )}
            {open && !dirty ? <Link href={listHref([open.id])} className={linkStyles.secondary}>{c.scenarios.compareWithBase}</Link> : null}
          </section>
          {preview === "error" ? null : (
            <>
              <Alerts alerts={result.alerts} catalog={catalog} idPrefix="scenario" />
              <AssumptionsCard screen={screen} view={result} idPrefix="scenario" />
              <section aria-labelledby="scenario-monthly" className={cardClass}>
                <h3 id="scenario-monthly" className={heading}>{c.base.monthly}</h3>
                <MonthlyTable view={result} rows={result.horizonMonths > 12 ? result.months.filter((m, i) => m.month.endsWith("-12") || i === result.months.length - 1) : result.months} />
              </section>
              {result.goals.length > 0 ? <GoalsCard goals={result.goals} view={result} idPrefix="scenario" /> : null}
            </>
          )}
        </div>
      </div>

      <AdjustmentSheet open={sheet !== null} onOpenChange={(o) => { if (!o) setSheet(null); }} context={screen.context} today={screen.today}
        position={sheet?.initial?.position ?? draft.adjustments.length + 1} initial={sheet?.initial ?? null} catalog={catalog}
        firstName={firstName} check={check} onSubmit={submitAdjustment} />
      <DeleteScenarioSheet open={deleting} onOpenChange={setDeleting} screen={screen} scenarioId={open?.id ?? null} stamp={screen}
        onSaved={(message) => { setDeleting(false); onSaved(message); router.replace(listHref()); router.refresh(); }} onConflict={() => router.refresh()} />
    </div>
  );
}

/** T025 (C-16): el abono que llega del simulador de Créditos, como primer ajuste de un escenario sin guardar. */
function prefilled(screen: ProjectionScreen): Adjustment {
  const p = screen.prefill!;
  return {
    id: crypto.randomUUID(), position: 1, kind: "credit_extra_payment", creditId: p.creditId, amount: BigInt(p.amount),
    startsOn: p.date < screen.today ? screen.today : p.date, frequency: p.frequency, creditMode: p.mode,
  };
}
