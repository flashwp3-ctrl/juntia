"use client";
// 008 PR B · T046 / FR-062; contracts/ui.md, «Edición» y «Estados». El lado del cliente de una escritura de la distribución:
// el mismo protocolo que src/features/shared/use-write.ts (tiempo agotado de 15 s, generaciones, «Reintentar» con la misma
// clave y la misma carga, «Comprobar estado» por `write_status`), con los errores de la 008. La clave nace por intento de la
// persona (quien llama la crea al pulsar Guardar) y se repite solo al reintentar.
import { useCallback, useRef, useState } from "react";
import { TIMED_OUT, withTimeout } from "@/features/shared/use-write";
import type { DistributionWriteInput, SavedDistribution } from "./actions";
import type { DistributionDetail, DistributionError, DistributionOutcome, DistributionStatusOutcome } from "./outcome";

export type DistributionWriteState =
  | { phase: "idle" }
  | { phase: "pending" }
  | { phase: "ok"; value: SavedDistribution; input: DistributionWriteInput }
  | { phase: "rejected"; error: DistributionError; detail?: DistributionDetail; input: DistributionWriteInput }
  | { phase: "unknown"; checking: boolean; notFound: boolean };

type Options = {
  run: (input: DistributionWriteInput) => Promise<DistributionOutcome<SavedDistribution>>;
  check: (input: { kind: DistributionWriteInput["kind"]; idempotencyKey: string }) => Promise<DistributionStatusOutcome<SavedDistribution>>;
  onOk?: (value: SavedDistribution, input: DistributionWriteInput) => void;
  /** Un rechazo confirmado: quien llama decide qué leer (JT601) o qué decir (JT602). */
  onRejected?: (error: DistributionError, input: DistributionWriteInput) => void;
};

export function useDistributionWrite({ run, check, onOk, onRejected }: Options) {
  const [state, setState] = useState<DistributionWriteState>({ phase: "idle" });
  const last = useRef<DistributionWriteInput | null>(null);
  const busy = useRef(false);
  const generation = useRef(0);

  const send = useCallback(async (input: DistributionWriteInput) => {
    if (busy.current) return;
    busy.current = true;
    last.current = input;
    const mine = ++generation.current;
    setState({ phase: "pending" });
    let outcome: DistributionOutcome<SavedDistribution> | typeof TIMED_OUT;
    try {
      outcome = await withTimeout(run(input));
    } catch {
      outcome = { status: "unknown" };
    }
    if (mine !== generation.current) return;
    if (outcome === TIMED_OUT) { generation.current++; outcome = { status: "unknown" }; }
    busy.current = false;
    if (outcome.status === "ok") {
      setState({ phase: "ok", value: outcome.value, input });
      onOk?.(outcome.value, input);
    } else if (outcome.status === "rejected") {
      setState(outcome.detail ? { phase: "rejected", error: outcome.error, detail: outcome.detail, input } : { phase: "rejected", error: outcome.error, input });
      onRejected?.(outcome.error, input);
    } else {
      setState({ phase: "unknown", checking: false, notFound: false });
    }
  }, [run, onOk, onRejected]);

  const locked = state.phase === "unknown";
  const submit = useCallback((input: DistributionWriteInput) => (locked ? Promise.resolve() : send(input)), [locked, send]);
  /** La misma carga con la misma clave (FR-062). */
  const retry = useCallback(() => (last.current ? send(last.current) : Promise.resolve()), [send]);

  const checkStatus = useCallback(async () => {
    const input = last.current;
    if (!input || busy.current) return;
    busy.current = true;
    const mine = ++generation.current;
    setState({ phase: "unknown", checking: true, notFound: false });
    let result: DistributionStatusOutcome<SavedDistribution> | typeof TIMED_OUT | null = null;
    try {
      result = await withTimeout(check({ kind: input.kind, idempotencyKey: input.idempotencyKey }));
    } catch {
      result = null;
    }
    if (mine !== generation.current) return;
    if (result === TIMED_OUT) { generation.current++; result = null; }
    busy.current = false;
    if (result?.state === "completed") {
      setState({ phase: "ok", value: result.value, input });
      onOk?.(result.value, input);
    } else {
      setState({ phase: "unknown", checking: false, notFound: result?.state === "not_found" });
    }
  }, [check, onOk]);

  const reset = useCallback(() => {
    generation.current++;
    last.current = null;
    busy.current = false;
    setState({ phase: "idle" });
  }, []);

  return { state, locked, pending: state.phase === "pending" || (state.phase === "unknown" && state.checking), submit, retry, checkStatus, reset };
}
