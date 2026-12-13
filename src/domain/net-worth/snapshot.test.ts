// 010 · T002 · La foto vigente (P2; FR-021; propiedad: no depende del orden de lectura).
import { P2 } from "../golden/net-worth";
import { compareSnapshots, currentSnapshot, type Snapshot } from "./snapshot";

const at = (n: number) => `2026-12-19T15:00:0${n}.000000Z`;
const p2: Snapshot[] = P2.snapshots.map(s => ({ id: `0000000${s.n}-0000-4000-8000-000000000000`, asOfDate: s.date, createdAt: at(s.n), amount: s.amount, voided: s.voided }));
const byN = (n: number) => p2.find(s => s.id.startsWith(`0000000${n}`))!;

function permutations<T>(xs: readonly T[]): T[][] {
  if (xs.length <= 1) return [[...xs]];
  return xs.flatMap((x, i) => permutations([...xs.slice(0, i), ...xs.slice(i + 1)]).map(p => [x, ...p]));
}

describe("currentSnapshot (P2)", () => {
  it("rige la 3: la 4 está anulada, la 3 se registró después que la 2 el mismo día y la 5 tiene una fecha anterior", () => {
    expect(currentSnapshot(p2)).toBe(byN(P2.current));
    expect(currentSnapshot(p2)!.amount).toBe(P2.currentAmount);
  });
  it("anulada también la 3, rige la 2; anuladas todas, «sin saldo»", () => {
    const voided3 = p2.map(s => (s === byN(3) ? { ...s, voided: true } : s));
    expect(currentSnapshot(voided3)!.amount).toBe(P2.afterVoiding3Amount);
    expect(currentSnapshot(p2.map(s => ({ ...s, voided: true })))).toBeNull();
    expect(currentSnapshot([])).toBeNull();
  });
  it("con la misma fecha y el mismo created_at, gana el id mayor", () => {
    const a: Snapshot = { id: "aaaaaaaa-0000-4000-8000-000000000000", asOfDate: "2026-12-10", createdAt: at(1), amount: 1n, voided: false };
    const b: Snapshot = { ...a, id: "bbbbbbbb-0000-4000-8000-000000000000", amount: 2n };
    expect(currentSnapshot([a, b])).toBe(b);
    expect(currentSnapshot([b, a])).toBe(b);
    expect(compareSnapshots(a, a)).toBe(0);
  });
  it("propiedad: el resultado no depende del orden de lectura (las 120 permutaciones de P2)", () => {
    const all = permutations(p2);
    expect(all).toHaveLength(120);
    for (const order of all) expect(currentSnapshot(order)).toBe(byN(3));
  });
  it("una fecha mayor gana aunque se registre antes", () => {
    const old: Snapshot = { id: "1", asOfDate: "2026-12-12", createdAt: at(1), amount: 5n, voided: false };
    const late: Snapshot = { id: "2", asOfDate: "2026-12-01", createdAt: at(9), amount: 7n, voided: false };
    expect(currentSnapshot([late, old])).toBe(old);
  });
});
