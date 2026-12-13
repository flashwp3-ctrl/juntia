// 010 · T002 · Activos, deudas, neto y «tu parte» (P1, P3 a P8b; FR-070 a FR-073), al peso, y las propiedades del
// contrato (neto = activos − deudas, partes que suman, determinismo). El saldo del crédito sale de creditBalanceAt (009).
import { creditBalanceAt, type ShareMember } from "../credits";
import { NW_TODAY, P1, P3, P4, P4B, P4_CREDIT, P5, P6, P7, P8, P8B, P10 } from "../golden/net-worth";
import type { Snapshot } from "./snapshot";
import { assetEquity, netWorth, personShare, type NetWorthCreditInput, type NetWorthItemInput } from "./totals";
import type { ItemClass, ItemType } from "./types";

let ids = 0;
const snap = (amount: bigint, date: string): Snapshot => ({ id: `s${++ids}`, asOfDate: date, createdAt: `2026-12-19T10:00:00.${String(ids).padStart(6, "0")}Z`, amount, voided: false });
const item = (itemClass: ItemClass, itemType: ItemType, amount: bigint | null, date: string | null = "2026-12-01",
  o: Partial<{ status: "active" | "archived"; shares: ShareMember[] | null; id: string }> = {}): NetWorthItemInput => ({
  id: o.id ?? `i${++ids}`, itemClass, itemType, status: o.status ?? "active", snapshots: amount === null ? [] : [snap(amount, date!)], shares: o.shares ?? null,
});
const split = (ana: number, beto: number): ShareMember[] => [{ userId: "ana", joinOrder: 1, percent: ana }, { userId: "beto", joinOrder: 2, percent: beto }];
const credit = (status: "active" | "paid" | "archived" = "active", shares: ShareMember[] | null = null): NetWorthCreditInput =>
  ({ id: "credito", status, terms: P4_CREDIT, events: [], shares });

const p1 = () => P1.items.map(i => item("account", i.itemType, i.amount, i.date));
const p4Items = (o: { cdtStatus?: "active" | "archived"; shares?: boolean } = {}) => [
  item("asset", "home", P4.items[0].amount, P4.items[0].date, { id: "apto", shares: o.shares ? split(50, 50) : null }),
  item("account", "cdt", P4.items[1].amount, P4.items[1].date, { status: o.cdtStatus, shares: o.shares ? split(60, 40) : null }),
];

describe("el crédito de P4 por creditBalanceAt (009, sin recalcular)", () => {
  it("al 20 de diciembre de 2026, después de la cuota 24: $89.085.668", () => {
    expect(creditBalanceAt(P4_CREDIT, [], NW_TODAY).balance).toBe(P4.creditBalance);
  });
});

describe("netWorth", () => {
  it("P1 · solo cuentas: «Corriente» sin saldo no suma; deudas «ninguna» (null), no 0", () => {
    const r = netWorth({ items: p1(), credits: [], today: NW_TODAY });
    expect(r).toMatchObject({ assets: P1.assets, debts: P1.debts, net: P1.net });
    const corriente = r.items[3]!;
    expect(corriente).toMatchObject({ value: null, counts: false, current: null });
  });
  it("sin nada, el estado vacío: todo null", () => {
    expect(netWorth({ items: [], credits: [], today: NW_TODAY })).toMatchObject({ assets: null, debts: null, net: null, staleCount: 0 });
    expect(netWorth({ items: [item("account", "checking", null, null)], credits: [], today: NW_TODAY }).net).toBeNull();
  });
  it("un 0 escrito es un saldo de $0, no «sin saldo»; una otra deuda en 0 hace deudas = 0, no null", () => {
    const r = netWorth({ items: [item("account", "savings", 0n), item("liability", "credit_card", 0n)], credits: [], today: NW_TODAY });
    expect(r).toMatchObject({ assets: 0n, debts: 0n, net: 0n });
  });
  it("P3 · neto negativo con su signo", () => {
    const r = netWorth({ items: P3.items.map(i => item(i.itemClass, i.itemType, i.amount)), credits: [], today: NW_TODAY });
    expect(r).toMatchObject({ assets: P3.assets, debts: P3.debts, net: P3.net });
  });
  it("P4 · Nosotros: un bien, un CDT y el crédito; el vínculo no cambia ninguna suma", () => {
    const r = netWorth({ items: p4Items(), credits: [credit()], today: NW_TODAY });
    expect(r).toMatchObject({ assets: P4.assets, debts: P4.debts, net: P4.net });
    expect(r.credits[0]).toMatchObject({ balance: P4.creditBalance, origin: "calculated", counts: true });
    const apto = r.items.find(i => i.id === "apto")!;
    expect(assetEquity(apto, r.credits)).toBe(P4.apartmentEquity);
  });
  it.each(["paid", "archived"] as const)("P4b · con el crédito %s, deudas «ninguna» y neto = activos", (status) => {
    const r = netWorth({ items: p4Items(), credits: [credit(status)], today: NW_TODAY });
    expect(r).toMatchObject(P4B.paidOrArchived);
    // El archivado se excluye por su estado aunque su saldo según la tabla siga siendo el de la cuota 24 (FR-030).
    expect(r.credits[0]!.balance).toBe(P4.creditBalance);
  });
  it("P4b · con el crédito activo y el CDT archivado", () => {
    const r = netWorth({ items: p4Items({ cdtStatus: "archived" }), credits: [credit()], today: NW_TODAY });
    expect(r).toMatchObject(P4B.cdtArchived);
  });
  it("P5 · Nosotros con el efectivo de la casa", () => {
    const cash = item("account", "cash", P5.cash.amount, P5.cash.date, { shares: split(50, 50) });
    const r = netWorth({ items: [...p4Items({ shares: true }), cash], credits: [credit("active", split(60, 40))], today: NW_TODAY });
    expect(r).toMatchObject(P5.us);
  });
  it("P7 · las metas no son entradas del cálculo: los activos de P1 no cambian", () => {
    expect(netWorth({ items: p1(), credits: [], today: NW_TODAY }).assets).toBe(P7.assets);
  });
  it("P8 · sobre planos por lo pagado; el precio final no suma", () => {
    expect(netWorth({ items: [item("asset", "off_plan", P8.item.amount, P8.item.date)], credits: [], today: NW_TODAY }))
      .toMatchObject({ assets: P8.assets, debts: P8.debts, net: P8.net });
  });
  it("P8b punto 2 · guardada de todos modos, el cálculo hace lo declarado", () => {
    const items = [item("asset", "off_plan", P8.item.amount, P8.item.date), item("liability", "other_liability", P8B.liability.amount, P8B.liability.date)];
    expect(netWorth({ items, credits: [], today: NW_TODAY })).toMatchObject({ assets: P8B.assets, debts: P8B.debts, net: P8B.net });
  });
  it("P10 · cuatro desactualizados, que siguen sumando con su fecha; un archivado no cuenta", () => {
    const items = P10.rows.map(r => item(r.itemType === "credit_card" ? "liability" : ["home", "vehicle"].includes(r.itemType) ? "asset" : "account", r.itemType, 1_000n, r.date));
    const r = netWorth({ items, credits: [], today: NW_TODAY });
    expect(r.staleCount).toBe(P10.staleCount);
    expect(r.assets).toBe(8_000n);
    expect(r.debts).toBe(1_000n);
    const archived = netWorth({ items: [item("account", "cash", 5n, "2026-01-01", { status: "archived" })], credits: [], today: NW_TODAY });
    expect(archived).toMatchObject({ assets: null, staleCount: 0 });
  });
});

describe("personShare («tu parte de lo de Nosotros»)", () => {
  const p5 = () => ({
    items: [...p4Items({ shares: true }), item("account", "cash", P5.cash.amount, P5.cash.date, { shares: split(50, 50) })],
    credits: [credit("active", split(60, 40))], today: NW_TODAY,
  });
  it("P5 · Ana y Beto al peso", () => {
    expect(personShare({ ...p5(), userId: "ana" })).toMatchObject(P5.ana);
    expect(personShare({ ...p5(), userId: "beto" })).toMatchObject(P5.beto);
  });
  it("propiedad: las partes de los dos suman exactamente lo de Nosotros, en activos, deudas y neto", () => {
    const us = netWorth(p5()), a = personShare({ ...p5(), userId: "ana" }), b = personShare({ ...p5(), userId: "beto" });
    expect(a.assets! + b.assets!).toBe(us.assets);
    expect(a.debts! + b.debts!).toBe(us.debts);
    expect(a.net! + b.net!).toBe(us.net);
  });
  it("P6 · lo propio y «tu parte» se calculan aparte; ningún resultado lleva su suma", () => {
    const own = netWorth({ items: p1(), credits: [], today: NW_TODAY });
    const share = personShare({ ...p5(), userId: "ana" });
    expect(own.net).toBe(P6.ownNet);
    expect(share.net).toBe(P6.shareNet);
    const fields = JSON.stringify({ own: { assets: own.assets, debts: own.debts, net: own.net }, share }, (_k, v) => (typeof v === "bigint" ? v.toString() : v));
    expect(fields).not.toContain(P6.forbiddenCombined.toString());
  });
  it("sin elementos de Nosotros, «tu parte» es su estado vacío", () => {
    expect(personShare({ items: p1(), credits: [], today: NW_TODAY, userId: "ana" })).toMatchObject({ assets: null, debts: null, net: null });
  });
});

describe("propiedades", () => {
  it("neto = activos − deudas y determinismo, con entradas pseudoaleatorias", () => {
    let seed = 7;
    const next = () => (seed = (seed * 1103515245 + 12345) % 2147483648);
    const types: [ItemClass, ItemType][] = [["account", "savings"], ["asset", "home"], ["liability", "informal_debt"]];
    for (let k = 0; k < 200; k++) {
      const items: NetWorthItemInput[] = [];
      for (let n = next() % 6; n > 0; n--) {
        const [c, t] = types[next() % 3]!;
        items.push(item(c, t, next() % 4 === 0 ? null : BigInt(next()) * 100n, "2026-12-01", { status: next() % 5 === 0 ? "archived" : "active" }));
      }
      const credits = next() % 2 === 0 ? [credit()] : [];
      const r1 = netWorth({ items, credits, today: NW_TODAY });
      const r2 = netWorth({ items: [...items].reverse(), credits, today: NW_TODAY });
      expect([r2.assets, r2.debts, r2.net, r2.staleCount]).toEqual([r1.assets, r1.debts, r1.net, r1.staleCount]);
      if (r1.net !== null) expect(r1.net).toBe((r1.assets ?? 0n) - (r1.debts ?? 0n));
    }
  });
});

// F186-01 (ADR-023 §8): el cálculo es a una fecha. Las fotos posteriores no cuentan y un crédito no se imputa antes de su
// punto de partida conocido. Datos ficticios; el cálculo a hoy de los casos sintéticos lo cubren las pruebas de arriba.
describe("a una fecha (F186-01)", () => {
  const history = (o: Partial<{ shares: ShareMember[] }> = {}): NetWorthItemInput => ({
    id: "ahorros", itemClass: "account", itemType: "savings", status: "active", shares: o.shares ?? null,
    snapshots: [snap(10_000_000n, "2026-12-01"), snap(15_000_000n, "2026-12-10")],
  });
  it("con fotos del 1 y del 10 de diciembre, al 5 de diciembre rige la del 1", () => {
    expect(netWorth({ items: [history()], credits: [], today: "2026-12-05" })).toMatchObject({ assets: 10_000_000n, net: 10_000_000n });
    expect(netWorth({ items: [history()], credits: [], today: "2026-12-10" }).assets).toBe(15_000_000n);
  });
  it("antes de todas las fotos, «sin saldo»: el elemento no suma y los totales quedan vacíos", () => {
    const r = netWorth({ items: [history()], credits: [], today: "2026-11-30" });
    expect(r.items[0]).toMatchObject({ current: null, value: null, counts: false, daysSince: null });
    expect([r.assets, r.debts, r.net]).toEqual([null, null, null]);
  });
  it("personShare usa el mismo criterio", () => {
    const input = { items: [history({ shares: split(60, 40) })], credits: [], userId: "ana" };
    expect(personShare({ ...input, today: "2026-12-05" }).assets).toBe(6_000_000n);
    expect(personShare({ ...input, today: "2026-11-30" }).assets).toBeNull();
  });
  it("un crédito no se imputa antes de su punto de partida conocido; desde ese día, sí (motor de la 009 sin cambios)", () => {
    const before = netWorth({ items: [], credits: [credit()], today: "2024-12-14" });
    expect(before.credits[0]!.counts).toBe(false);
    expect([before.debts, before.net]).toEqual([null, null]);
    expect(personShare({ items: [], credits: [credit("active", split(60, 40))], today: "2024-12-14", userId: "ana" }).debts).toBeNull();
    expect(netWorth({ items: [], credits: [credit()], today: P4_CREDIT.startDate }).debts).toBe(creditBalanceAt(P4_CREDIT, [], P4_CREDIT.startDate).balance);
  });
  it("a hoy, P4 no cambia", () => {
    expect(netWorth({ items: p4Items(), credits: [credit()], today: NW_TODAY })).toMatchObject({ assets: P4.assets, debts: P4.debts, net: P4.net });
  });
});
