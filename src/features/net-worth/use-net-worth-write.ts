"use client";
// 010 PR B · T020 (FR-083, FR-090): el lado del cliente de una escritura de Patrimonio, con el protocolo de la 008 y la 009
// (src/features/credits/use-credit-write.ts): tiempo agotado de 15 s, generaciones, «Reintentar» con la misma clave y la
// misma carga, y «Comprobar estado» por `write_status`. La clave nace por intento (quien llama la crea al pulsar Guardar).
// El rechazo llega entero a quien llama: «Revisar saldos» necesita los elementos de JT808 (F182-02).
import { useCallback, useRef, useState } from "react";
import { TIMED_OUT, withTimeout } from "@/features/shared/use-write";
import { checkNetWorthWriteAction, type NetWorthWriteAction } from "./actions";
import type { NetWorthOutcome, NetWorthSaved, NetWorthStatusOutcome } from "./outcome";

export type NetWorthPayload = { idempotencyKey: string } & Record<string, unknown>;
export type NetWorthRejection = Extract<NetWorthOutcome, { status: "rejected" }>;
export type NetWorthWriteState =
  | { phase: "idle" }
  | { phase: "pending" }
  | { phase: "ok"; value: NetWorthSaved }
  | { phase: "rejected"; rejection: NetWorthRejection }
  | { phase: "unknown"; checking: boolean; notFound: boolean };

type Options = {
  action: NetWorthWriteAction;
  run: (payload: NetWorthPayload) => Promise<NetWorthOutcome>;
  check?: (input: { action: NetWorthWriteAction; idempotencyKey: string }) => Promise<NetWorthStatusOutcome>;
  onOk?: (value: NetWorthSaved) => void;
  onRejected?: (rejection: NetWorthRejection) => void;
};

export function useNetWorthWrite({ action, run, check = checkNetWorthWriteAction, onOk, onRejected }: Options) {
  const [state, setState] = useState<NetWorthWriteState>({ phase: "idle" });
  const last = useRef<NetWorthPayload | null>(null);
  const busy = useRef(false);
  const generation = useRef(0);

  const send = useCallback(async (payload: NetWorthPayload) => {
    if (busy.current) return;
    busy.current = true;
    last.current = payload;
    const mine = ++generation.current;
    setState({ phase: "pending" });
    let outcome: NetWorthOutcome | typeof TIMED_OUT;
    try {
      outcome = await withTimeout(run(payload));
    } catch {
      outcome = { status: "unknown" };
    }
    if (mine !== generation.current) return;
    if (outcome === TIMED_OUT) { generation.current++; outcome = { status: "unknown" }; }
    busy.current = false;
    if (outcome.status === "ok") {
      setState({ phase: "ok", value: outcome.value });
      onOk?.(outcome.value);
    } else if (outcome.status === "rejected") {
      setState({ phase: "rejected", rejection: outcome });
      onRejected?.(outcome);
    } else {
      setState({ phase: "unknown", checking: false, notFound: false });
    }
  }, [run, onOk, onRejected]);

  const locked = state.phase === "unknown";
  const submit = useCallback((payload: NetWorthPayload) => (locked ? Promise.resolve() : send(payload)), [locked, send]);
  const retry = useCallback(() => (last.current ? send(last.current) : Promise.resolve()), [send]);

  const checkStatus = useCallback(async () => {
    const payload = last.current;
    if (!payload || busy.current) return;
    busy.current = true;
    const mine = ++generation.current;
    setState({ phase: "unknown", checking: true, notFound: false });
    let result: NetWorthStatusOutcome | typeof TIMED_OUT | null = null;
    try {
      result = await withTimeout(check({ action, idempotencyKey: payload.idempotencyKey }));
    } catch {
      result = null;
    }
    if (mine !== generation.current) return;
    if (result === TIMED_OUT) { generation.current++; result = null; }
    busy.current = false;
    if (result?.state === "completed") {
      setState({ phase: "ok", value: result.value });
      onOk?.(result.value);
    } else {
      setState({ phase: "unknown", checking: false, notFound: result?.state === "not_found" });
    }
  }, [action, check, onOk]);

  const reset = useCallback(() => {
    generation.current++;
    last.current = null;
    busy.current = false;
    setState({ phase: "idle" });
  }, []);

  return { state, locked, pending: state.phase === "pending" || (state.phase === "unknown" && state.checking), submit, retry, checkStatus, reset };
}
