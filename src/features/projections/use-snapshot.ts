"use client";
// 012 PR B · la instantánea del editor. Solo se vuelve a leer si el borrador pide un horizonte mayor que el leído; nunca
// hay dos lecturas a la vez, y al terminar una se pide, como mucho, la que todavía falte. Una instantánea nueva del
// servidor (guardar, conflicto, volver a la pantalla) descarta lo leído aquí.
import { useEffect, useRef, useState } from "react";
import { projectionSnapshotAction } from "./actions";
import type { ProjectionSnapshot } from "./preview";

export function useSnapshot(base: ProjectionSnapshot, context: "me" | "us", months: number) {
  const [wider, setWider] = useState<{ base: ProjectionSnapshot; snapshot: ProjectionSnapshot } | null>(null);
  const [failed, setFailed] = useState<{ base: ProjectionSnapshot; months: number } | null>(null);
  const inFlight = useRef(false);
  const snapshot = wider?.base === base ? wider.snapshot : base;
  const missing = months > snapshot.horizonMonths;
  const error = missing && failed?.base === base && failed.months === months;

  useEffect(() => {
    if (!missing || error || inFlight.current) return;
    inFlight.current = true;
    void projectionSnapshotAction({ context, horizonMonths: months })
      .catch(() => ({ status: "error" as const }))
      .then((out) => {
        inFlight.current = false;
        if (out.status === "ok" && out.snapshot.horizonMonths >= months) setWider({ base, snapshot: out.snapshot });
        else setFailed({ base, months });
      });
    // `snapshot` y `failed` vuelven a evaluar lo que falte cuando termina la lectura en curso.
  }, [base, context, months, missing, error, snapshot, failed]);

  return { snapshot, loading: missing && !error, error, retry: () => setFailed(null) };
}
