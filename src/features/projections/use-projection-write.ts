"use client";
// 012 PR B · T022 y T023 (F178-02, F181-02): el lado del cliente de una escritura de Proyecciones, con el protocolo de la
// 008 a la 011 (src/features/cash-flow/use-cash-flow-write.ts): tiempo agotado de 15 s, generaciones, «Reintentar» con la
// misma clave y la misma carga, y «Comprobar estado» por `write_status`. La clave nace una vez por intención (quien llama
// la crea al pulsar Guardar) y el reintento reenvía la carga guardada tal cual, sin rehacerla del formulario.
import { useCallback, useRef, useState } from "react";
import { TIMED_OUT, withTimeout } from "@/features/shared/use-write";
import { checkProjectionWriteAction, type ProjectionWriteAction } from "./actions";
import { keepsUnknown, type ProjectionError, type ProjectionOutcome, type ProjectionSaved, type ProjectionStatusOutcome } from "./outcome";

export type ProjectionPayload = { idempotencyKey: string } & Record<string, unknown>;
export type ProjectionRejection = Extract<ProjectionOutcome, { status: "rejected" }>;
export type ProjectionWriteState =
  | { phase: "idle" }
  | { phase: "pending" }
  | { phase: "ok"; value: ProjectionSaved }
  | { phase: "rejected"; rejection: ProjectionRejection }
  | { phase: "unknown"; checking: boolean; notFound: boolean; notice?: ProjectionError };

type Options = {
  action: ProjectionWriteAction;
  run: (payload: ProjectionPayload) => Promise<ProjectionOutcome>;
  check?: (input: { action: ProjectionWriteAction; idempotencyKey: string }) => Promise<ProjectionStatusOutcome>;
  onOk?: (value: ProjectionSaved) => void;
  onRejected?: (rejection: ProjectionRejection) => void;
};

export function useProjectionWrite({ action, run, check = checkProjectionWriteAction, onOk, onRejected }: Options) {
  const [state, setState] = useState<ProjectionWriteState>({ phase: "idle" });
  const last = useRef<ProjectionPayload | null>(null);
  const busy = useRef(false);
  const generation = useRef(0);
  // Si la fase anterior era «desconocido», un rechazo que no depende de la carga no lo borra.
  const wasUnknown = useRef(false);

  const send = useCallback(async (payload: ProjectionPayload) => {
    if (busy.current) return;
    busy.current = true;
    last.current = payload;
    const mine = ++generation.current;
    setState({ phase: "pending" });
    let outcome: ProjectionOutcome | typeof TIMED_OUT;
    try {
      outcome = await withTimeout(run(payload));
    } catch {
      outcome = { status: "unknown" };
    }
    if (mine !== generation.current) return;
    if (outcome === TIMED_OUT) { generation.current++; outcome = { status: "unknown" }; }
    busy.current = false;
    const fromUnknown = wasUnknown.current;
    wasUnknown.current = false;
    if (outcome.status === "ok") {
      setState({ phase: "ok", value: outcome.value });
      onOk?.(outcome.value);
    } else if (outcome.status === "rejected" && fromUnknown && keepsUnknown(outcome.error)) {
      wasUnknown.current = true;
      setState({ phase: "unknown", checking: false, notFound: false, notice: outcome.error });
    } else if (outcome.status === "rejected") {
      setState({ phase: "rejected", rejection: outcome });
      onRejected?.(outcome);
    } else {
      wasUnknown.current = true;
      setState({ phase: "unknown", checking: false, notFound: false });
    }
  }, [run, onOk, onRejected]);

  const locked = state.phase === "unknown";
  const submit = useCallback((payload: ProjectionPayload) => (locked ? Promise.resolve() : send(payload)), [locked, send]);
  const retry = useCallback(() => (last.current ? send(last.current) : Promise.resolve()), [send]);

  const checkStatus = useCallback(async () => {
    const payload = last.current;
    if (!payload || busy.current) return;
    busy.current = true;
    const mine = ++generation.current;
    setState({ phase: "unknown", checking: true, notFound: false });
    let result: ProjectionStatusOutcome | typeof TIMED_OUT | null = null;
    try {
      result = await withTimeout(check({ action, idempotencyKey: payload.idempotencyKey }));
    } catch {
      result = null;
    }
    if (mine !== generation.current) return;
    if (result === TIMED_OUT) { generation.current++; result = null; }
    busy.current = false;
    if (result?.state === "completed") {
      wasUnknown.current = false;
      setState({ phase: "ok", value: result.value });
      onOk?.(result.value);
    } else {
      wasUnknown.current = true;
      setState({ phase: "unknown", checking: false, notFound: result?.state === "not_found" });
    }
  }, [action, check, onOk]);

  const reset = useCallback(() => {
    generation.current++;
    last.current = null;
    busy.current = false;
    wasUnknown.current = false;
    setState({ phase: "idle" });
  }, []);

  return { state, locked, pending: state.phase === "pending" || (state.phase === "unknown" && state.checking), submit, retry, checkStatus, reset };
}
