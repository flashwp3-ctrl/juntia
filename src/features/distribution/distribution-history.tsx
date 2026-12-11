"use client";
// 008 PR B · T061 (contracts/ui.md, «Historial»; 08·10; D-17; 34.20). El historial detrás de «Ver historial»: hoja a 390 y
// panel lateral a 1440 que no tapa los destinos. Una entrada por operación con autor, fecha y versión; los cambios de la
// cifra de lo común por tramos, sin versión. Si la versión de la pantalla cambia con el historial abierto, se vuelve a pedir
// la primera página y, si `newest` es otro, se avisa «Hay algo nuevo» sin mover lo que se está leyendo.
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import type { DistributionHistoryEntry, DistributionHistoryPage, DistributionScreen } from "@/lib/db/distribution";
import { copy } from "@/lib/copy/es";
import { useMediaQuery } from "@/lib/use-media-query";
import { readDistributionHistoryAction } from "./actions";
import { historyLines, partnerOf } from "./model";

const c = copy.distribution.history;
type Loaded = { entries: DistributionHistoryEntry[]; next: string | null; newest: string | null };

function HistoryList({ screen, state, onMore, loadingMore }: { screen: DistributionScreen; state: Loaded; onMore: () => void; loadingMore: boolean }) {
  const lines = historyLines(state.entries, partnerOf(screen));
  if (lines.length === 0) return <p className="text-[length:var(--body-s-size)] text-ink-secondary">{c.empty}</p>;
  return (
    <>
      <ol className="flex flex-col">
        {lines.map((line) => (
          <li key={line.key} className="flex flex-col gap-1 border-b border-border py-3 last:border-b-0">
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[length:var(--label-s-size)] text-ink-secondary">
              <span className="font-semibold text-ink">{line.author}</span>
              <span>{line.stamp}</span>
              {line.figure ? (
                <span className="rounded-full bg-sunken px-2 py-0.5 font-semibold text-ink">{c.figureTag}</span>
              ) : line.version !== null ? (
                <span className="rounded-full bg-sunken px-2 py-0.5 font-semibold text-ink tabular-nums">{c.version(line.version)}</span>
              ) : null}
            </span>
            <span className="text-[length:var(--body-s-size)] text-pretty [overflow-wrap:anywhere] text-ink">{line.text}</span>
          </li>
        ))}
      </ol>
      {state.next ? <Button variant="ghost" loading={loadingMore} loadingLabel={c.loading} onClick={onMore}>{c.more}</Button> : null}
    </>
  );
}

export function DistributionHistory({ screen, triggerClassName = "" }: { screen: DistributionScreen; triggerClassName?: string }) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<Loaded | null>(null);
  const [error, setError] = useState(false);
  const [newer, setNewer] = useState<DistributionHistoryPage | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const wide = useMediaQuery("(min-width: 1024px)");
  const trigger = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const title = screen.context === "me" ? c.titleMe : c.titleUs;
  const lastVersion = useRef(screen.version);
  const panelTitle = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (open && wide) panelTitle.current?.focus({ preventScroll: true }); }, [open, wide]);

  const first = useCallback(async () => {
    const result = await readDistributionHistoryAction({ context: screen.context, cursor: null }).catch(() => ({ status: "error" as const }));
    return result.status === "ok" ? result.page : null;
  }, [screen.context]);

  const show = useCallback(async () => {
    setOpen(true);
    setError(false);
    setNewer(null);
    const page = await first();
    if (!page) { setError(true); return; }
    setState({ entries: page.entries, next: page.next_cursor, newest: page.newest });
  }, [first]);

  // Con el historial abierto, una versión nueva de la pantalla pide la primera página y avisa si trae algo nuevo.
  useEffect(() => {
    if (lastVersion.current === screen.version) return;
    lastVersion.current = screen.version;
    if (!open || !state) return;
    let live = true;
    void first().then((page) => { if (live && page && page.newest !== state.newest) setNewer(page); });
    return () => { live = false; };
  }, [screen.version, open, state, first]);

  const more = async () => {
    if (!state?.next) return;
    setLoadingMore(true);
    const result = await readDistributionHistoryAction({ context: screen.context, cursor: state.next }).catch(() => ({ status: "error" as const }));
    setLoadingMore(false);
    if (result.status === "ok") setState({ entries: [...state.entries, ...result.page.entries], next: result.page.next_cursor, newest: state.newest });
  };
  const close = () => { setOpen(false); };

  const body = (
    <div className="flex flex-col gap-3">
      <p className="text-[length:var(--body-s-size)] text-pretty text-ink-secondary">{screen.context === "me" ? c.subMe : c.subUs}</p>
      {newer ? (
        <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-[16px] bg-saving-subtle px-3.5 py-2.5 text-[0.8125rem] font-medium text-ink">
          <span>{c.newer}</span>
          <Button variant="secondary" size="sm" onClick={() => { setState({ entries: newer.entries, next: newer.next_cursor, newest: newer.newest }); setNewer(null); }}>{c.newerAction}</Button>
        </div>
      ) : null}
      {error ? <p role="alert" className="text-[length:var(--body-s-size)] font-medium text-ink">{c.error}</p> : state ? (
        <HistoryList screen={screen} state={state} onMore={more} loadingMore={loadingMore} />
      ) : <p role="status" className="text-[length:var(--body-s-size)] text-ink-secondary">{c.loading}</p>}
    </div>
  );

  const button = (
    <Button ref={trigger} variant="ghost" icon="clock-counter-clockwise" className={triggerClassName} aria-expanded={wide ? open : undefined} onClick={() => (open && wide ? close() : void show())}>
      {copy.distribution.actions.history}
    </Button>
  );

  if (wide) {
    // A 1440, un panel no modal al lado (D-17): los destinos siguen a la vista. El foco entra al título y vuelve al cerrar.
    return (
      <>
        {button}
        {open ? (
          <section role="dialog" aria-modal="false" aria-labelledby={titleId} className="flex flex-col gap-2 rounded-[var(--radius-lg)] bg-raised p-4 shadow-raised"
            onKeyDown={(event) => { if (event.key === "Escape") { close(); trigger.current?.focus(); } }}>
            <h2 id={titleId} tabIndex={-1} ref={panelTitle} className="font-serif text-[length:var(--title-l-size)] font-medium text-ink focus-visible:outline-none">{title}</h2>
            {body}
            <div className="flex justify-end">
              <Button variant="ghost" onClick={() => { close(); trigger.current?.focus(); }}>{c.close}</Button>
            </div>
          </section>
        ) : null}
      </>
    );
  }
  return (
    <>
      {button}
      <BottomSheet open={open} onOpenChange={(next) => (next ? void show() : close())} title={title} closeLabel={c.close}
        onCloseAutoFocus={(event) => { event.preventDefault(); trigger.current?.focus(); }}>
        {body}
      </BottomSheet>
    </>
  );
}
