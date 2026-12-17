"use client";
// 007 PR A2b · T064 · Vincular una instancia a un movimiento que ya existe (07·9). Hasta 3 sugerencias del filtro duro (las elige el
// servidor; research R8) y una búsqueda manual sin límite de fechas, paginada con el cursor del último resultado. Nada se vincula
// solo (FR-015): cada fila tiene su botón. Vincular no crea nada, así que no hay Deshacer (C-3). `linkNotAllowed` es un error
// genérico: no dice por qué (07·9e), para no revelar lo privado de la otra persona. Cumple: FR-014, FR-015; 07·9.
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatMoney } from "@/domain/money";
import { useOptionalAnnotate } from "@/features/expenses/annotate-provider";
import { newIdempotencyKey } from "@/features/expenses/idempotency";
import { OutingSheetFrame } from "@/features/outings/outing-sheet-frame";
import { useWrite } from "@/features/shared/use-write";
import { WriteUnknown } from "@/features/shared/write-unknown";
import { copy } from "@/lib/copy/es";
import { shortDate } from "@/lib/format";
import { FieldError, Notice } from "./form-fields";
import { rejectionText, type OccurrenceTarget } from "./model";
import { linkOccurrenceAction, linkSearchAction, linkSuggestionsAction, occurrenceWriteStatusAction, type LinkCandidate } from "./occurrence-actions";
import { DISCARD_IGNORE } from "@/components/ui/bottom-sheet";

const l = copy.recurrences.occurrence.link;
export const money = (minor: string) => formatMoney({ amountMinor: BigInt(minor), currency: "COP" });
export const SUGGESTIONS = 3;

type LinkPayload = { idempotencyKey: string; ruleId: string; position: number; plannedDate: string; versionNo: number; transactionId: string | null; goalEntryId: string | null };

/** La identidad completa de la instancia (R7): toda escritura la lleva y el servidor la vuelve a comprobar bajo el bloqueo. */
export const identity = (t: OccurrenceTarget) => ({ ruleId: t.ruleId, position: t.position, plannedDate: t.plannedDate, versionNo: t.versionNo });

export function scopeText(t: Pick<OccurrenceTarget, "kind" | "context">) {
  return t.kind === "expense" ? l.scope.expense[t.context] : l.scope[t.kind];
}

/** Vincular: la escritura, sus avisos y el cierre. La usan esta hoja y las sugerencias de ConfirmSheet (07·8a). */
export function useLink(target: OccurrenceTarget, onClose: () => void) {
  const router = useRouter();
  const annotate = useOptionalAnnotate();
  const [error, setError] = useState<string | null>(null);
  const write = useWrite<LinkPayload, { linked: true }>({
    action: "link_occurrence",
    run: linkOccurrenceAction,
    check: occurrenceWriteStatusAction,
    onOk: () => {
      annotate?.notify({ tone: "success", message: l.done });
      onClose();
      router.refresh();
    },
    onRejected: (e) => setError(rejectionText(e)),
  });
  const link = (c: LinkCandidate) => {
    setError(null);
    void write.submit({ idempotencyKey: newIdempotencyKey(), ...identity(target), transactionId: c.transactionId, goalEntryId: c.goalEntryId });
  };
  return { write, link, error };
}

export function CandidateList({ rows, onLink, disabled, label }: { rows: LinkCandidate[]; onLink: (c: LinkCandidate) => void; disabled: boolean; label: string }) {
  return (
    <ul aria-label={label} className="flex flex-col divide-y divide-border rounded-[16px] bg-sunken px-3.5">
      {rows.map((c) => {
        const what = c.description || copy.recurrences.occurrence.confirm.fromRule;
        return (
          <li key={c.transactionId ?? c.goalEntryId} className="flex min-h-[60px] items-center gap-3 py-2.5">
            <div className="min-w-0 flex-1">
              <p className="truncate text-[0.9375rem] font-semibold text-ink">{what}</p>
              <p className="text-[0.8125rem] text-ink tabular-nums">{shortDate(c.date)}</p>
            </div>
            <span className="shrink-0 text-[0.9375rem] font-semibold text-ink tabular-nums">{money(c.amountMinor)}</span>
            <Button variant="secondary" size="sm" icon="link" disabled={disabled} onClick={() => onLink(c)}>
              {l.action}{" "}<span className="sr-only">· {what} · {shortDate(c.date)} · {money(c.amountMinor)}</span>
            </Button>
          </li>
        );
      })}
    </ul>
  );
}

type Search = { query: string; rows: LinkCandidate[]; more: boolean; loading: boolean; failed: boolean; done: boolean };
const noSearch: Search = { query: "", rows: [], more: false, loading: false, failed: false, done: false };

export function LinkSheet({ target, onClose }: { target: OccurrenceTarget; onClose: () => void }) {
  // Tras vincular, la hoja se cierra sola (el aviso queda fuera del diálogo, visible y anunciado), aunque quien la abrió tarde.
  const [closed, setClosed] = useState(false);
  const [suggestions, setSuggestions] = useState<LinkCandidate[] | "loading" | "failed">("loading");
  const [searching, setSearching] = useState(false);
  const [text, setText] = useState("");
  const [search, setSearch] = useState<Search>(noSearch);
  const { write, link, error } = useLink(target, () => { setClosed(true); onClose(); });
  const { ruleId, position } = target;

  // Leer no toca el estado; el efecto pinta el resultado solo si la hoja sigue abierta, y reintentar vuelve antes a «cargando».
  const readSuggestions = useCallback(async (): Promise<LinkCandidate[] | "failed"> => {
    try {
      const r = await linkSuggestionsAction({ ruleId, position });
      return r.ok ? r.value.slice(0, SUGGESTIONS) : "failed";
    } catch {
      return "failed";
    }
  }, [ruleId, position]);
  useEffect(() => {
    let live = true;
    void readSuggestions().then((next) => { if (live) setSuggestions(next); });
    return () => { live = false; };
  }, [readSuggestions]);
  const loadSuggestions = () => { setSuggestions("loading"); void readSuggestions().then(setSuggestions); };

  const runSearch = async (query: string, after: { date: string; id: string } | null, before: LinkCandidate[]) => {
    setSearch({ query, rows: before, more: false, loading: true, failed: false, done: before.length > 0 });
    try {
      const r = await linkSearchAction({ ruleId, position, query, after });
      if (!r.ok) { setSearch({ query, rows: before, more: false, loading: false, failed: true, done: true }); return; }
      setSearch({ query, rows: [...before, ...r.value.rows], more: r.value.more, loading: false, failed: false, done: true });
    } catch {
      setSearch({ query, rows: before, more: false, loading: false, failed: true, done: true });
    }
  };
  const submitSearch = (e: FormEvent) => {
    e.preventDefault();
    const query = text.trim();
    if (query) void runSearch(query, null, []);
  };
  const loadMore = () => {
    const last = search.rows.at(-1);
    if (last) void runSearch(search.query, { date: last.date, id: (last.transactionId ?? last.goalEntryId)! }, search.rows);
  };

  if (closed) return null;
  const busy = write.pending;
  const phase = write.state.phase === "unknown" ? "unknown" : busy ? "pending" : "idle";
  return (
    <OutingSheetFrame title={l.title} onClose={onClose} phase={phase} onRetry={() => void write.retry()}>
      <p className="text-[0.8125rem] text-ink-secondary">{target.name} · {copy.recurrences.occurrence.confirm.plannedShort(shortDate(target.plannedDate))}</p>
      <section className="flex flex-col gap-2">
        <h3 className="text-[0.6875rem] font-semibold tracking-[.08em] text-ink-secondary uppercase">{l.suggestions(shortDate(target.plannedDate))}</h3>
        {suggestions === "loading" ? <p aria-busy="true" className="text-[0.8125rem] text-ink-secondary">{copy.recurrences.occurrence.confirm.loadingSuggestions}</p> : null}
        {suggestions === "failed" ? (
          <div className="flex flex-col items-start gap-2">
            <FieldError>{l.loadError}</FieldError>
            <Button variant="secondary" icon="arrow-clockwise" onClick={() => void loadSuggestions()}>{copy.recurrences.occurrence.confirm.retry}</Button>
          </div>
        ) : null}
        {Array.isArray(suggestions) && suggestions.length === 0 ? <p className="text-[0.8125rem] text-ink-secondary">{l.noSuggestions}</p> : null}
        {Array.isArray(suggestions) && suggestions.length > 0 ? <CandidateList rows={suggestions} onLink={link} disabled={busy || write.locked} label={l.suggestions(shortDate(target.plannedDate))} /> : null}
      </section>
      {searching ? (
        <section className="flex flex-col gap-2">
          {/* Buscar no es un cambio que se pierda al cerrar: no pide confirmar el descarte. */}
          <form onSubmit={submitSearch} className="flex items-end gap-2" {...DISCARD_IGNORE}>
            <Input label={l.searchLabel} value={text} onChange={(e) => setText(e.target.value)} fieldClassName="flex-1" endIcon="magnifying-glass" />
            <Button type="submit" variant="secondary" loading={search.loading && search.rows.length === 0}>{l.searchAction}</Button>
          </form>
          {search.done && !search.failed ? <p className="font-mono text-[length:var(--meta-mono-size)] text-ink-secondary">{l.noLimit}</p> : null}
          {search.failed ? <FieldError>{l.loadError}</FieldError> : null}
          {search.done && !search.failed && search.rows.length === 0 ? (
            <div className="flex flex-col gap-0.5 rounded-[14px] bg-sunken px-3.5 py-3">
              <p className="text-[0.875rem] font-semibold text-ink">{l.noResults}</p>
              <p className="text-[0.8125rem] text-ink">{l.noResultsBody}</p>
            </div>
          ) : null}
          {search.rows.length > 0 ? <CandidateList rows={search.rows} onLink={link} disabled={busy || write.locked} label={l.searchLabel} /> : null}
          {search.more ? <Button variant="ghost" className="self-start" loading={search.loading} onClick={loadMore}>{l.more}</Button> : null}
        </section>
      ) : (
        <Button variant="ghost" icon="magnifying-glass" className="self-start" onClick={() => setSearching(true)}>{l.search}</Button>
      )}
      <Notice icon="info">{scopeText(target)}</Notice>
      {error ? <div role="alert"><FieldError>{error}</FieldError></div> : null}
      {write.state.phase === "unknown" ? (
        <WriteUnknown checking={write.state.checking} notFound={write.state.notFound} onRetry={() => void write.retry()} onCheck={() => void write.checkStatus()} />
      ) : null}
    </OutingSheetFrame>
  );
}
