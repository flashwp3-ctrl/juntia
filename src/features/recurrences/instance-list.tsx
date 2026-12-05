"use client";
// 007 PR A2a · F147-7 (revisión del PR #147): las instancias del detalle (07·3) con el historial completo. Lo que está por
// venir y lo por confirmar se ven siempre; lo resuelto, de 12 en 12, con «Ver 12 más · quedan N» (el mismo patrón y el mismo
// texto que la lista de gastos de Planes). Nada queda fuera sin decirlo.
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { copy } from "@/lib/copy/es";
import type { OccurrenceView } from "./model";
import { OccurrenceRow } from "./occurrence-row";

export const HISTORY_PAGE = 12;

export function InstanceList({ ruleId, rows }: { ruleId: string; rows: OccurrenceView[] }) {
  const [shown, setShown] = useState(HISTORY_PAGE);
  const open = rows.filter((o) => o.state === "forecast" || o.state === "pending");
  const resolved = rows.filter((o) => o.state !== "forecast" && o.state !== "pending");
  const visible = new Set([...open, ...resolved.slice(0, shown)]);
  const left = resolved.length - shown;
  const d = copy.recurrences.detail;
  if (rows.length === 0) return null;
  return (
    <section className="flex flex-col gap-1">
      <h2 id={`instancias-${ruleId}`} className="text-[0.6875rem] font-semibold tracking-[.08em] text-ink-secondary uppercase">{d.instances}</h2>
      <ul aria-labelledby={`instancias-${ruleId}`} className="flex flex-col divide-y divide-border">
        {rows.filter((o) => visible.has(o)).map((o) => <OccurrenceRow key={o.position} occurrence={o} />)}
      </ul>
      {left > 0 ? (
        <Button variant="ghost" className="self-start" onClick={() => setShown(shown + HISTORY_PAGE)}>{d.more(Math.min(HISTORY_PAGE, left), left)}</Button>
      ) : null}
    </section>
  );
}
