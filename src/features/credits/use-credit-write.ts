"use client";
// 009 PR B · T024, T025, T030 (FR-074, FR-090): el lado del cliente de una escritura de un crédito, con el mismo protocolo que
// src/features/shared/use-write.ts y la 008 (tiempo agotado de 15 s, generaciones, «Reintentar» con la misma clave y la misma
// carga, «Comprobar estado» por `write_status`). La clave nace por intento (quien llama la crea al pulsar Guardar).
import { useCallback, useRef, useState } from "react";
import { TIMED_OUT, withTimeout } from "@/features/shared/use-write";
import { checkCreditWriteAction, type CreditWriteAction } from "./actions";
import type { CreditError, CreditOutcome, CreditSaved, CreditStatusOutcome } from "./outcome";

export type CreditPayload = { idempotencyKey: string } & Record<string, unknown>;
export type CreditWriteState =
  | { phase: "idle" }
  | { phase: "pending" }
  | { phase: "ok"; value: CreditSaved }
  | { phase: "rejected"; error: CreditError }
  | { phase: "unknown"; checking: boolean; notFound: boolean };

type Options = {
  action: CreditWriteAction;
  run: (payload: CreditPayload) => Promise<CreditOutcome>;
  check?: (input: { action: CreditWriteAction; idempotencyKey: string }) => Promise<CreditStatusOutcome>;
  onOk?: (value: CreditSaved) => void;
  onRejected?: (error: CreditError) => void;
};

export function useCreditWrite({ action, run, check = checkCreditWriteAction, onOk, onRejected }: Options) {
  const [state, setState] = useState<CreditWriteState>({ phase: "idle" });
  const last = useRef<CreditPayload | null>(null);
  const busy = useRef(false);
  const generation = useRef(0);

  const send = useCallback(async (payload: CreditPayload) => {
    if (busy.current) return;
    busy.current = true;
    last.current = payload;
    const mine = ++generation.current;
    setState({ phase: "pending" });
    let outcome: CreditOutcome | typeof TIMED_OUT;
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
      setState({ phase: "rejected", error: outcome.error });
      onRejected?.(outcome.error);
    } else {
      setState({ phase: "unknown", checking: false, notFound: false });
    }
  }, [run, onOk, onRejected]);

  const locked = state.phase === "unknown";
  const submit = useCallback((payload: CreditPayload) => (locked ? Promise.resolve() : send(payload)), [locked, send]);
  const retry = useCallback(() => (last.current ? send(last.current) : Promise.resolve()), [send]);

  const checkStatus = useCallback(async () => {
    const payload = last.current;
    if (!payload || busy.current) return;
    busy.current = true;
    const mine = ++generation.current;
    setState({ phase: "unknown", checking: true, notFound: false });
    let result: CreditStatusOutcome | typeof TIMED_OUT | null = null;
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
