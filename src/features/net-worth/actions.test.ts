// 010 PR B · GO condicionado del #187 (no bloqueante) — capa: unidad (Vitest, proyecto components). Un JT808 que llega sin
// detalle: la acción reconstruye las filas afectadas con la misma lectura del elemento que usa M3, para que la hoja muestre el
// saldo vigente nuevo y conserve los borradores. Se simula la frontera de src/lib/db/net-worth.ts. Datos ficticios.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DbError } from "@/lib/db/errors";

const db = vi.hoisted(() => ({ detail: new Map<string, unknown>(), failRead: new Set<string>(), staleDetail: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn(async () => ({})) }));
vi.mock("@/lib/db/net-worth", async (original) => ({
  ...(await original<object>()),
  recordNetWorthSnapshots: vi.fn(async () => { throw new DbError("netWorthConfirmStale", db.staleDetail as never); }),
  netWorthItemDetail: vi.fn(async (_c: unknown, { itemId }: { itemId: string }) => {
    if (db.failRead.has(itemId)) throw new Error("lectura fallida");
    return db.detail.get(itemId);
  }),
}));

const A = "aaaaaaaa-0000-4000-8000-000000000001";
const B = "aaaaaaaa-0000-4000-8000-000000000002";
const SEEN_A = "bbbbbbbb-0000-4000-8000-000000000001";
const NEW_A = "bbbbbbbb-0000-4000-8000-000000000002";
const SEEN_B = "bbbbbbbb-0000-4000-8000-000000000003";
const KEY = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const snap = (id: string, asOfDate: string, amountMinor: bigint, author: "me" | "partner") =>
  ({ id, asOfDate, amountMinor, author, confirmsSnapshotId: null, createdAt: `${asOfDate}T10:00:00Z`, voidedAt: null });
const { recordNetWorthSnapshotsAction } = await import("./actions");
const send = () => recordNetWorthSnapshotsAction({ idempotencyKey: KEY, rows: [
  { itemId: A, kind: "confirm", confirmsSnapshotId: SEEN_A },
  { itemId: B, kind: "confirm", confirmsSnapshotId: SEEN_B },
] });

describe("recordNetWorthSnapshotsAction: JT808 sin detalle", () => {
  beforeEach(() => {
    db.detail.clear(); db.failRead.clear(); db.staleDetail = undefined;
    db.detail.set(A, { snapshots: [snap(SEEN_A, "2026-12-01", 100_000_00n, "me"), snap(NEW_A, "2026-12-19", 120_000_00n, "partner")] });
    db.detail.set(B, { snapshots: [snap(SEEN_B, "2026-12-01", 50_000_00n, "me")] });
  });

  it("reconstruye solo las filas cuya foto vigente ya no es la confirmada, con su autor", async () => {
    const out = await send();
    expect(out).toEqual({ status: "rejected", error: "netWorthConfirmStale", staleConfirms: [
      { itemId: A, currentSnapshotId: NEW_A, currentAmountMinor: "12000000", currentAsOfDate: "2026-12-19", currentAuthor: "partner" },
    ] });
  });

  it("si la lectura falla, devuelve el JT808 sin detalle (la hoja desmarca todos los «sin cambio»)", async () => {
    db.failRead.add(A);
    expect(await send()).toEqual({ status: "rejected", error: "netWorthConfirmStale" });
  });
});
