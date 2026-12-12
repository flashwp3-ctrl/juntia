// 010 · T003 · La foto vigente (FR-021; ADR-023 §2). Rige la no anulada con la fecha mayor; entre las del mismo día, la
// registrada después (`createdAt`), y si también coincide, la de `id` mayor. El resultado no depende del orden de
// lectura. `createdAt` llega de la base en UTC con ancho fijo (microsegundos), así que se compara como texto.

export type Snapshot = Readonly<{
  id: string;
  /** 'YYYY-MM-DD', fecha de la foto en America/Bogota. */
  asOfDate: string;
  /** 'YYYY-MM-DDTHH:MM:SS.ffffffZ'. */
  createdAt: string;
  /** Pesos enteros, ≥ 0. */
  amount: bigint;
  voided: boolean;
}>;

/** −1 si `a` rige antes que `b` (es más reciente), 1 si después, 0 si son la misma. */
export function compareSnapshots(a: Snapshot, b: Snapshot): number {
  if (a.asOfDate !== b.asOfDate) return a.asOfDate > b.asOfDate ? -1 : 1;
  if (a.createdAt !== b.createdAt) return a.createdAt > b.createdAt ? -1 : 1;
  if (a.id !== b.id) return a.id > b.id ? -1 : 1;
  return 0;
}

export function currentSnapshot(snapshots: readonly Snapshot[]): Snapshot | null {
  let best: Snapshot | null = null;
  for (const s of snapshots) {
    if (s.voided) continue;
    if (best === null || compareSnapshots(s, best) < 0) best = s;
  }
  return best;
}
