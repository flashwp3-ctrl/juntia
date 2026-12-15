"use client";
// 012 PR B · T021, T024 y T029 (comps 12·1 y 12·3; R10; FR-102, FR-110, FR-111). La gráfica propia: una serie por línea,
// cada una con trazo, forma de punto y trama propios, además del color. El primer mes es HOY y va con el punto sólido; lo
// demás, punteado. El patrimonio va como banda de dos extremos (nunca un punto medio), salvo en Nosotros, que es exacto y
// va como línea. La tabla equivalente está siempre visible: tabla a 1440 y un bloque por mes a 390. La gráfica es
// decorativa para lectores de pantalla (`aria-hidden`): la información viaja en la tabla con texto y cifras.
import { useId, useState } from "react";
import { cop } from "@/features/credits/format";
import { copy } from "@/lib/copy/es";
import { monthName, monthTitle } from "@/lib/format";

const c = copy.projections;
type Point = Readonly<{ month: string; low: bigint | null; high: bigint | null; exact: boolean }>;
export type ChartSeries = Readonly<{
  id: string;
  label: string;
  /** `balance` y `debts` son líneas; `netWorth` es banda (o línea si es exacta). */
  kind: "line" | "band";
  shape: "circle" | "square" | "triangle" | "diamond";
  dash: string;
  points: readonly Point[];
}>;

const W = 340, H = 190, PAD = { left: 44, right: 10, top: 10, bottom: 24 };
const SERIES_COLOR = [
  "var(--color-text-primary)",
  "var(--color-finance-saving)",
  "var(--color-goal-tint-travel-icon)",
  "var(--color-goal-tint-home-icon)",
] as const;

function shortMoney(v: bigint): string {
  const neg = v < 0n, abs = neg ? -v : v, sign = neg ? "−" : "";
  if (abs >= 1_000_000n) { const m = abs / 100_000n; return `${sign}$${m / 10n},${m % 10n} M`; }
  if (abs >= 1_000n) return `${sign}$${abs / 1_000n} K`;
  return `${sign}$${abs}`;
}

/** El eje: desde $0 (o por debajo si hay negativos), en pasos redondos y con cinco divisiones como mucho. */
function scale(values: readonly bigint[]): { lo: bigint; hi: bigint; step: bigint } {
  const max = values.reduce((a, b) => (b > a ? b : a), 0n);
  const min = values.reduce((a, b) => (b < a ? b : a), 0n);
  for (let unit = 1n; ; unit *= 10n) {
    for (const base of [1n, 2n, 5n]) {
      const step = base * unit;
      const lo = -((-min + step - 1n) / step) * step;
      let hi = ((max + step - 1n) / step) * step;
      if (hi === lo) hi = lo + step;
      if ((hi - lo) / step <= 5n) return { lo, hi, step };
    }
  }
}

function Marker({ shape, x, y, solid }: { shape: ChartSeries["shape"]; x: number; y: number; solid: boolean }) {
  const fill = solid ? "var(--color-text-primary)" : "var(--color-surface-overlay)";
  if (shape === "square") return <rect x={x - 3} y={y - 3} width={6} height={6} rx={1} fill={fill} stroke="currentColor" strokeWidth={1.4} />;
  if (shape === "triangle") return <polygon points={`${x},${y - 4} ${x + 4},${y + 3} ${x - 4},${y + 3}`} fill={fill} stroke="currentColor" strokeWidth={1.2} />;
  if (shape === "diamond") return <polygon points={`${x},${y - 4} ${x + 4},${y} ${x},${y + 4} ${x - 4},${y}`} fill={fill} stroke="currentColor" strokeWidth={1.2} />;
  return <circle cx={x} cy={y} r={3} fill={fill} stroke="currentColor" strokeWidth={1.4} />;
}

/** `table={false}`: quien la usa pinta su propia tabla equivalente con las mismas cifras (la «Mes a mes» de la base). */
export function ProjectionChart({ series, caption, ariaLabel, table = true }: { series: readonly ChartSeries[]; caption: string; ariaLabel: string; table?: boolean }) {
  const patternPrefix = useId().replace(/:/g, "");
  // Con más de doce meses, la tabla va año a año (el cierre de cada año y el último mes) con «Ver los N meses», como el
  // mes a mes de la base (decisión 46.1; verificación por agentes, 15 dic 2026: 61 tarjetas a 390 pasaban de 10.000 px).
  const [all, setAll] = useState(false);
  const months = series[0]?.points.map((p) => p.month) ?? [];
  const values = series.flatMap((s) => s.points.flatMap((p) => [p.low, p.high]).filter((v): v is bigint => v !== null));
  if (months.length === 0 || values.length === 0) return <p role="note" className="text-[0.8125rem] text-ink-secondary">{c.chart.empty}</p>;

  const { lo, hi, step } = scale(values);
  const range = hi - lo;
  // En milésimas de unidad del dibujo, con enteros; solo la coordenada es un número.
  const y = (v: bigint) => PAD.top + Number(((hi - v) * BigInt((H - PAD.top - PAD.bottom) * 1000)) / range) / 1000;
  const gridLines = [...Array(Number(range / step) + 1).keys()].map((k) => lo + BigInt(k) * step);
  // El margen izquierdo sigue a la etiqueta más larga: con cientos de millones no cabe en el fijo.
  const left = Math.max(PAD.left, 8 + 6 * Math.max(...gridLines.map((v) => shortMoney(v).length)));
  const x = (i: number) => left + (months.length === 1 ? (W - left - PAD.right) / 2 : (i * (W - left - PAD.right)) / (months.length - 1));
  const zeroY = lo < 0n && hi > 0n ? y(0n) : null;
  // Con horizontes largos: un marcador cada varios meses (los dos extremos, siempre) y el año en el eje.
  const long = months.length > 13;
  const last = months.length - 1;
  const every = Math.ceil(months.length / 8);
  const marked = (i: number) => !long || i === last || (i % every === 0 && last - i >= every / 2);
  const tickEvery = Math.max(1, Math.ceil(months.length / (long ? 4 : 6)));
  const ticks = months.map((_, i) => i).filter((i) => i === last || (i % tickEvery === 0 && (i === 0 || last - i >= tickEvery / 2)));
  const tick = (month: string) => `${monthName(month).slice(0, 3)}${long ? ` ${month.slice(2, 4)}` : ""}`;
  const folded = months.length > 13 && !all;
  const yearEnds = new Map<string, number>();
  months.forEach((m, i) => yearEnds.set(m.slice(0, 4), i));
  const rows = folded ? [...yearEnds.values()] : months.map((_, i) => i);

  return (
    <figure className="flex min-w-0 flex-col gap-3">
      <div aria-hidden="true" className="min-w-0 overflow-hidden rounded-[16px] bg-raised p-2">
        <svg viewBox={`0 0 ${W} ${H}`} role="presentation" focusable="false" className="h-auto w-full">
          <defs>
            {series.map((s, index) => (
              <pattern key={s.id} id={`${patternPrefix}-pat-${index}`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <line x1="0" y1="0" x2="0" y2="6" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.28" />
              </pattern>
            ))}
          </defs>
          {gridLines.map((v) => (
            <g key={String(v)}>
              <line x1={left} x2={W - PAD.right} y1={y(v)} y2={y(v)} stroke="var(--color-border-subtle)" strokeWidth="0.6" />
              <text x={left - 5} y={y(v) + 2.8} textAnchor="end" fontSize="10" fill="var(--color-text-secondary)">{shortMoney(v)}</text>
            </g>
          ))}
          {zeroY !== null ? <line x1={left} x2={W - PAD.right} y1={zeroY} y2={zeroY} stroke="var(--color-border-strong)" strokeWidth="0.8" strokeDasharray="2 2" /> : null}
          {series.map((s, index) => {
            const pts = s.points.flatMap((p, i) => (p.high === null ? [] : [{ i, month: p.month, x: x(i), low: p.low ?? p.high, high: p.high, yHigh: y(p.high), yLow: y(p.low ?? p.high) }]));
            const line = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.yHigh.toFixed(1)}`).join(" ");
            const band = s.kind === "band" && pts.some((p) => p.low !== p.high)
              ? `${pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.yHigh.toFixed(1)}`).join(" ")} ${[...pts].reverse().map((p) => `L${p.x.toFixed(1)},${p.yLow.toFixed(1)}`).join(" ")} Z`
              : null;
            const color = SERIES_COLOR[index % SERIES_COLOR.length];
            return (
              <g key={s.id} style={{ color }}>
                {band ? <path d={band} fill={`url(#${patternPrefix}-pat-${index})`} stroke="none" /> : null}
                <path d={line} fill="none" stroke="currentColor" strokeWidth={2} strokeDasharray={s.dash} strokeLinecap="round" strokeLinejoin="round" />
                {band ? <path d={pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.yLow.toFixed(1)}`).join(" ")} fill="none" stroke="currentColor" strokeWidth={2} strokeDasharray={s.dash} strokeLinecap="round" strokeLinejoin="round" /> : null}
                {pts.map((p) => (marked(p.i) ? <Marker key={p.month} shape={s.shape} x={p.x} y={p.yHigh} solid={p.i === 0} /> : null))}
                {band ? pts.map((p) => (p.low === p.high || !marked(p.i) ? null : <Marker key={`low-${p.month}`} shape={s.shape} x={p.x} y={p.yLow} solid={p.i === 0} />)) : null}
              </g>
            );
          })}
          {ticks.map((i) => <text key={i} x={x(i)} y={H - 6} textAnchor={i === last ? "end" : "middle"} fontSize="10" fill="var(--color-text-secondary)">{tick(months[i]!)}</text>)}
        </svg>
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1.5" aria-hidden="true">
        {series.map((s) => (
          <li key={s.id} className="flex items-center gap-1.5 text-[0.75rem] text-ink-secondary">
            <svg viewBox="0 0 24 8" width="24" height="8" className="shrink-0" aria-hidden="true">
              <line x1="1" y1="4" x2="23" y2="4" stroke="currentColor" strokeWidth="1.5" strokeDasharray={s.dash} />
              <Marker shape={s.shape} x={12} y={4} solid={false} />
            </svg>
            {s.label}
          </li>
        ))}
        <li className="text-[0.75rem] text-ink-secondary">{c.chart.todayKey}</li>
      </ul>
      <figcaption className="text-[0.75rem] leading-[1.45] text-pretty text-ink-secondary">{caption}</figcaption>
      {table ? (
      <div role="group" aria-label={ariaLabel}>
        <p className="mb-2 lg:hidden">{c.chart.table}</p>
        <div className="flex flex-col gap-2 lg:hidden">
          {rows.map((i) => ({ p: series[0]!.points[i]!, i })).map(({ p, i }) => (
            <dl key={p.month} className="flex flex-wrap justify-between gap-x-3 gap-y-1 rounded-[12px] bg-raised px-3 py-2 text-[0.8125rem]">
              <dt className="font-semibold text-ink">{monthTitle(p.month)}</dt>
              <dd className="text-right text-[0.75rem] font-medium text-ink-secondary">{i === 0 ? c.mark.today : c.mark.projected}</dd>
              {series.map((s) => {
                const point = s.points[i];
                return (
                  <div key={s.id} className="flex w-full flex-wrap justify-between gap-x-3">
                    <dt className="text-ink-secondary">{s.label}</dt>
                    <dd className="ml-auto text-right break-words text-ink tabular-nums">{point?.high == null ? c.noFigure : point.low === point.high ? cop(point.high) : c.chart.range(cop(point.low ?? point.high), cop(point.high))}</dd>
                  </div>
                );
              })}
            </dl>
          ))}
        </div>
        <table className="hidden w-full text-left text-[0.8125rem] lg:table">
          <caption className="pb-2 text-left text-[0.75rem] text-ink-secondary">{c.chart.table}</caption>
          <thead>
            <tr className="border-b border-border text-[0.75rem] text-ink-secondary">
              <th scope="col" className="py-1.5 pr-3 font-semibold">{c.chart.column.month}</th>
              {series.map((s) => <th key={s.id} scope="col" className="py-1.5 pr-3 text-right font-semibold">{s.label}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((i) => ({ p: series[0]!.points[i]!, i })).map(({ p, i }) => (
              <tr key={p.month} className="border-b border-border last:border-b-0">
                <th scope="row" className="py-1.5 pr-3 font-medium text-ink">
                  {monthTitle(p.month)}{i === 0 ? <span className="pl-1.5 text-[0.6875rem] font-semibold text-ink-secondary">{c.mark.today}</span> : null}
                </th>
                {series.map((s) => {
                  const point = s.points[i];
                  return <td key={s.id} className="py-1.5 pr-3 text-right text-ink tabular-nums">{point?.high == null ? c.noFigure : point.low === point.high ? cop(point.high) : c.chart.range(cop(point.low ?? point.high), cop(point.high))}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
        {months.length > 13 ? (
          <button type="button" onClick={() => setAll((v) => !v)} aria-expanded={all} className="mt-2 inline-flex min-h-11 items-center gap-1.5 self-start text-[0.8125rem] font-semibold text-ink underline underline-offset-4">
            {all ? c.base.viewYears : c.base.viewAll(months.length - 1)}
          </button>
        ) : null}
      </div>
      ) : null}
    </figure>
  );
}
