"use client";
// 007 PR B1 · T090 · El módulo «Por confirmar» de Inicio (07·7b–07·7d, 07·7g; FR-050, FR-051; C-1, C-4; P-10). Una tarjeta
// punteada aparte, nunca dentro de la de cifras reales: solo recuentos de un contexto, sin importes (P3 (a)). En Yo, lo tuyo y, en
// otra línea, lo de la pareja «aparte»; en Nosotros, solo lo compartido. «Revisar» lleva a «Por confirmar»: desde Inicio no se
// confirma (C-1). Descartarlo lo oculta solo para quien lo descarta: la interfaz devuelve tal cual la lista opaca de entradas que
// le dio el servidor, que guarda lo que esa persona vio (research R11), y el módulo vuelve en cuanto otra instancia del contexto
// pasa a por confirmar (`show` del servidor). Nada de la otra persona se infiere de aquí (F101-2).
import Link from "next/link";
import { useState, useTransition } from "react";
import { AppIcon } from "@/components/ui/app-icon";
import { Button } from "@/components/ui/button";
import { copy } from "@/lib/copy/es";

const h = copy.recurrences.home;
export type HomePending = { own?: number; couple: number; entries: unknown[]; show: boolean };
export type DismissHomePending = (context: "me" | "us", entries: unknown[]) => Promise<{ ok: boolean }>;

/** La firma del conjunto que el servidor mostró: si cambia, el descarte local ya no aplica. */
const signature = (m: HomePending) => JSON.stringify(m.entries);

function Line({ lead, n, tail, glue = " " }: { lead: string; n: number; tail: string; glue?: string }) {
  return <p>{lead} <strong className="font-semibold tabular-nums">{n}</strong>{glue}{tail}</p>;
}

export function HomePendingModule({ context, module, dismiss }: { context: "me" | "us"; module: HomePending; dismiss: DismissHomePending }) {
  const [dismissed, setDismissed] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [, start] = useTransition();
  const current = signature(module);
  const hidden = dismissed === current;

  if (!module.show) return null;
  if (hidden) return <p role="status" className="sr-only">{h.dismissed}</p>;

  const own = module.own ?? 0;
  const onDismiss = () => {
    setFailed(false);
    setDismissed(current);
    start(async () => {
      const result = await dismiss(context, module.entries).catch(() => ({ ok: false }));
      if (!result.ok) { setDismissed(null); setFailed(true); }
    });
  };
  return (
    <section aria-labelledby={`home-pending-${context}`} className="relative flex flex-col gap-2 rounded-[var(--radius-xl)] border-[length:var(--border-strong)] border-dashed border-border-emphasis p-4 pr-14 text-[length:var(--body-m-size)] leading-[1.45] text-ink lg:max-w-[560px]">
      <h2 id={`home-pending-${context}`} className="flex items-center gap-1.5 text-[0.6875rem] font-semibold tracking-[.08em] text-ink-secondary uppercase">
        <AppIcon name="clock" size={14} className="shrink-0" />
        {h.label}
      </h2>
      {context === "me" ? (
        <>
          {own > 0 ? <Line lead={h.own.lead} n={own} tail={h.own.tail} /> : <p>{h.ownNone}</p>}
          {module.couple > 0 ? <Line lead={h.couple.lead} n={module.couple} tail={h.couple.tail} glue="" /> : null}
        </>
      ) : <Line lead={h.us.lead} n={module.couple} tail={h.us.tail} />}
      <Link href="/plan/recurrentes/por-confirmar" className="-ml-1 inline-flex min-h-11 items-center gap-1 self-start rounded-[var(--radius-md)] px-1 text-[length:var(--label-m-size)] font-semibold text-ink underline-offset-4 hover:underline">
        {h.review}
        <AppIcon name="caret-right" weight="bold" size={14} />
      </Link>
      {failed ? <p role="alert" className="text-[length:var(--body-s-size)] text-ink-secondary">{h.dismissError}</p> : null}
      <div className="absolute top-2 right-2">
        <Button variant="ghost" size="sm" icon="x" label={h.dismiss} onClick={onDismiss} />
      </div>
    </section>
  );
}
