// 010 · T012 · Cuentas, activos y patrimonio por el adaptador del servidor (src/lib/db/net-worth.ts) contra la base real
// (ADR-023; FR-010, FR-021, FR-025, FR-033, FR-051, FR-074; R3, R5). Crear las tres clases en Yo y en Nosotros; fotos,
// anulación y la vigente de P2; «Revisar saldos» atómico; archivar; vincular y desvincular un crédito real de la 009 (P4)
// con su saldo de creditBalanceAt sin recalcular; la participación de P5; la llamada directa a la RPC que la base rechaza
// sin escribir; dos fotos simultáneas; la participación concurrente con conflicto de versión; P2b con dos sesiones sobre
// un elemento de Nosotros, en secuencia y en carrera bajo el bloqueo de la fila (en los dos órdenes); el transporte de
// importes grandes como bigint exacto (P5b); y la respuesta perdida de editar, registrar y vincular. Todo ficticio.
//
// La base corre con su «hoy» real (no el 20 de diciembre de 2026 del contrato): las fechas son relativas a hoy y los
// totales que dependen de la fecha (el saldo del crédito) se comparan con el dominio, no con la cifra del contrato, que
// ya cubren las pruebas de dominio (T004).
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { creditBalanceAt } from "../../src/domain/credits";
import { currentSnapshot } from "../../src/domain/net-worth";
import { createCredit, creditEvents, creditTerms, setCreditShares } from "../../src/lib/db/credits";
import {
  archiveNetWorthItem, createNetWorthItem, linkCreditToItem, netWorthItemDetail, netWorthOverview, netWorthScreen,
  recordNetWorthSnapshots, setNetWorthItemShares, toDomainItem, unlinkCreditFromItem, updateNetWorthItem, voidNetWorthSnapshot,
  type NetWorthListItem,
} from "../../src/lib/db/net-worth";
import { NW_MAX_SNAPSHOT_MINOR, P1, P2, P2B, P3, P4, P4_CREDIT, P5, P5B } from "../fixtures/net-worth/cases";
import { setupCoupleFixtures } from "./support/couple";
import { raceUnderLock } from "./support/locked-race";
import { runnerSql } from "./support/sql";

const CASE_TIMEOUT = 90_000;
const fixtures = setupCoupleFixtures();
const minor = (pesos: bigint) => pesos * 100n;
/** Una fecha civil de Bogotá, `days` días antes de hoy. */
const daysAgo = (days: number) => runnerSql(`select ((now() at time zone 'America/Bogota')::date-${days})::text`);
const snapshotsOf = (itemId: string) => Number(runnerSql(`select count(*) from juntia_data.net_worth_snapshots where item_id='${itemId}'`));
const versionOf = (itemId: string) => Number(runnerSql(`select version from juntia_data.net_worth_items where id='${itemId}'`));
const auditOf = (ids: readonly string[]) => runnerSql(`select count(*) from juntia_data.audit_events where actor_user_id in(${ids.map((id) => `'${id}'`).join(",")})`);

type Created = Awaited<ReturnType<typeof createNetWorthItem>>;
async function account(c: SupabaseClient, context: "me" | "us", itemType: string, name: string, amount: bigint | null, date: string | null): Promise<Created> {
  return createNetWorthItem(c, {
    idempotencyKey: randomUUID(), context, itemClass: "account", itemType: itemType as never, name,
    availability: itemType === "cdt" ? "term" : "on_demand",
    firstSnapshot: amount === null ? null : { amountMinor: minor(amount), asOfDate: date! },
  });
}
async function other(c: SupabaseClient, context: "me" | "us", itemClass: "asset" | "liability", itemType: string, name: string, amount: bigint, date: string) {
  return createNetWorthItem(c, {
    idempotencyKey: randomUUID(), context, itemClass, itemType: itemType as never, name, availability: null,
    firstSnapshot: { amountMinor: minor(amount), asOfDate: date },
  });
}
const current = (item: NetWorthListItem | undefined) => currentSnapshot(toDomainItem(item!).snapshots);
const p4Credit = {
  name: "Hipoteca del apartamento", startKind: P4_CREDIT.startKind, startDate: P4_CREDIT.startDate, principalMinor: minor(P4_CREDIT.principal),
  rateEaMillionths: P4_CREDIT.rateEaMillionths, installmentMinor: minor(P4_CREDIT.installment), termMonths: P4_CREDIT.termMonths,
  firstDueDate: P4_CREDIT.firstDueDate, payDay: P4_CREDIT.payDay,
};

describe("010 · crear, leer y totales", () => {
  it("P1 y P3 en Yo: cuentas con y sin foto, una deuda; activos, deudas «ninguna» y neto negativo, al peso", async () => {
    const { sara } = await fixtures.accounts();
    for (const [i, x] of P1.items.entries()) await account(sara.client, "me", x.itemType, x.name, x.amount, x.amount === null ? null : daysAgo(10 + i));
    const before = await netWorthOverview(sara.client, { context: "me" });
    expect(before.totals).toMatchObject({ assets: P1.assets, debts: null, net: P1.net });
    expect(before.items).toHaveLength(4);
    const card = P3.items[1];
    await other(sara.client, "me", "liability", card.itemType, card.name, card.amount, daysAgo(3));
    const after = await netWorthOverview(sara.client, { context: "me" });
    expect(after.totals).toMatchObject({ assets: P1.assets, debts: card.amount, net: P1.assets - card.amount });
    expect(after.yourShare).toEqual({ assets: null, debts: null, net: null, staleCount: 0 });
    expect(typeof after.totals.assets).toBe("bigint");
  }, CASE_TIMEOUT);

  it("P9 punto 4: Sara, con pareja y solo elementos de Yo, ve Nosotros sin elementos y con los totales en null", async () => {
    const p = await fixtures.couple();
    await account(p.sara.client, "me", "savings", "Ahorros", 3_250_000n, daysAgo(2));
    await other(p.sara.client, "me", "liability", "credit_card", "Tarjeta", 2_450_000n, daysAgo(2));
    const us = await netWorthOverview(p.sara.client, { context: "us" });
    expect(us.items).toEqual([]);
    expect(us.totals).toEqual({ assets: null, debts: null, net: null, staleCount: 0 });
    expect((await netWorthOverview(p.sara.client, { context: "me" })).totals).toMatchObject({ assets: 3_250_000n, debts: 2_450_000n, net: 800_000n });
  }, CASE_TIMEOUT);

  it("P2: la vigente es la de fecha mayor y, a igual fecha, la registrada después; anular la deja en el historial", async () => {
    const { sara } = await fixtures.accounts();
    const { itemId } = await account(sara.client, "me", "savings", "Ahorros", null, null);
    // Las fechas de P2 conservan su orden: 1 < 5 < 2 = 3 < 4.
    const dates: Record<number, string> = { 1: daysAgo(40), 2: daysAgo(10), 3: daysAgo(10), 4: daysAgo(5), 5: daysAgo(30) };
    const ids: Record<number, string> = {};
    for (const s of P2.snapshots) {
      const r = await recordNetWorthSnapshots(sara.client, { idempotencyKey: randomUUID(), rows: [{ itemId, kind: "new", amountMinor: minor(s.amount), asOfDate: dates[s.n]! }] });
      ids[s.n] = r.snapshots[0]!.snapshotId;
    }
    await voidNetWorthSnapshot(sara.client, { idempotencyKey: randomUUID(), snapshotId: ids[4]! });
    const item = (await netWorthScreen(sara.client, { context: "me" })).items.find((x) => x.id === itemId);
    expect(current(item)).toMatchObject({ id: ids[P2.current], amount: P2.currentAmount });
    expect(item!.snapshots).toHaveLength(4);
    await voidNetWorthSnapshot(sara.client, { idempotencyKey: randomUUID(), snapshotId: ids[3]! });
    expect(current((await netWorthScreen(sara.client, { context: "me" })).items.find((x) => x.id === itemId))).toMatchObject({ id: ids[P2.afterVoiding3], amount: P2.afterVoiding3Amount });
    // El detalle conserva las anuladas, con su fecha de anulación (FR-055).
    const detail = await netWorthItemDetail(sara.client, { itemId });
    expect(detail.snapshots).toHaveLength(5);
    expect(detail.snapshots.filter((s) => s.voidedAt !== null).map((s) => s.id).sort()).toEqual([ids[3], ids[4]].sort());
    await expect(voidNetWorthSnapshot(sara.client, { idempotencyKey: randomUUID(), snapshotId: ids[4]! })).rejects.toMatchObject({ kind: "netWorthSnapshotAlreadyVoided" });
  }, CASE_TIMEOUT);

  it("«Revisar saldos»: varias filas de una vez, nuevas y «sin cambio»; archivar saca el elemento de los totales", async () => {
    const { sara } = await fixtures.accounts();
    const a = await account(sara.client, "me", "savings", "Ahorros", 3_050_000n, daysAgo(20));
    const b = await account(sara.client, "me", "cash", "Billetera", 180_000n, daysAgo(20));
    const today = daysAgo(0);
    const r = await recordNetWorthSnapshots(sara.client, { idempotencyKey: randomUUID(), rows: [
      { itemId: a.itemId, kind: "confirm", confirmsSnapshotId: a.snapshotId! },
      { itemId: b.itemId, kind: "new", amountMinor: minor(150_000n), asOfDate: today },
    ] });
    expect(r.snapshots.map((s) => s.itemId)).toEqual([a.itemId, b.itemId]);
    const detail = await netWorthItemDetail(sara.client, { itemId: a.itemId });
    expect(detail.snapshots.find((s) => s.id === r.snapshots[0]!.snapshotId)).toMatchObject({ asOfDate: today, amountMinor: minor(3_050_000n), confirmsSnapshotId: a.snapshotId });
    expect((await netWorthOverview(sara.client, { context: "me" })).totals).toMatchObject({ assets: 3_200_000n, staleCount: 0 });
    const archived = await archiveNetWorthItem(sara.client, { idempotencyKey: randomUUID(), itemId: b.itemId, expectedVersion: 1 });
    expect(archived).toMatchObject({ status: "ok", version: 2, itemStatus: "archived" });
    expect((await netWorthOverview(sara.client, { context: "me" })).totals).toMatchObject({ assets: 3_050_000n, debts: null, net: 3_050_000n });
    await expect(recordNetWorthSnapshots(sara.client, { idempotencyKey: randomUUID(), rows: [{ itemId: b.itemId, kind: "new", amountMinor: 0n, asOfDate: today }] }))
      .rejects.toMatchObject({ kind: "netWorthItemArchived" });
  }, CASE_TIMEOUT);
});

describe("010 · Nosotros: crédito vinculado y participación (P4, P5)", () => {
  it("vincular el crédito S1 al apartamento: deudas = creditBalanceAt de la 009; la parte de cada uno suma lo de Nosotros", async () => {
    const p = await fixtures.couple();
    const apartment = await other(p.sara.client, "us", "asset", "home", P4.items[0].name, P4.items[0].amount, daysAgo(60));
    const cdt = await account(p.sara.client, "us", "cdt", P4.items[1].name, P4.items[1].amount, daysAgo(5));
    const cash = await account(p.tomas.client, "us", "cash", P5.cash.name, P5.cash.amount, daysAgo(1));
    const { creditId } = await createCredit(p.sara.client, { idempotencyKey: randomUUID(), context: "us", ...p4Credit });
    await setCreditShares(p.sara.client, { idempotencyKey: randomUUID(), creditId, expectedVersion: 1, shares: { [p.sara.id]: P5.credit.ana, [p.tomas.id]: P5.credit.beto } });
    const linked = await linkCreditToItem(p.tomas.client, { idempotencyKey: randomUUID(), itemId: apartment.itemId, expectedVersion: 1, creditId });
    expect(linked).toMatchObject({ status: "ok", version: 2 });
    for (const [created, row] of [[apartment, P5.rows[0]], [cdt, P5.rows[1]], [cash, P5.rows[2]]] as const) {
      const version = versionOf(created.itemId);
      await setNetWorthItemShares(p.sara.client, { idempotencyKey: randomUUID(), itemId: created.itemId, expectedVersion: version, shares: { [p.sara.id]: row.ana, [p.tomas.id]: row.beto } });
    }
    const us = await netWorthOverview(p.tomas.client, { context: "us" });
    const credit = us.credits.find((c) => c.id === creditId)!;
    const balance = creditBalanceAt(creditTerms(credit), creditEvents(credit.events), us.today).balance;
    expect(us.creditLines).toEqual([expect.objectContaining({ id: creditId, balance, counts: true })]);
    expect(us.totals).toMatchObject({ assets: P5.us.assets, debts: balance, net: P5.us.assets - balance });
    expect(us.items.find((x) => x.id === apartment.itemId)!.creditIds).toEqual([creditId]);
    // P5: la parte de cada uno, con el desempate al que entró primero (Sara invitó: entra primero).
    const sara = (await netWorthOverview(p.sara.client, { context: "me" })).yourShare!;
    const tomas = (await netWorthOverview(p.tomas.client, { context: "me" })).yourShare!;
    expect(sara.assets).toBe(P5.ana.assets);
    expect(tomas.assets).toBe(P5.beto.assets);
    expect(sara.debts! + tomas.debts!).toBe(balance);
    // Desvincular no cambia los totales: el crédito sigue siendo una deuda de Nosotros (FR-033).
    await unlinkCreditFromItem(p.sara.client, { idempotencyKey: randomUUID(), itemId: apartment.itemId, expectedVersion: versionOf(apartment.itemId), creditId });
    const again = await netWorthOverview(p.sara.client, { context: "us" });
    expect(again.totals).toEqual(us.totals);
    expect(again.items.find((x) => x.id === apartment.itemId)!.creditIds).toEqual([]);
  }, CASE_TIMEOUT);

  it("un crédito de Yo no se vincula a un bien de Nosotros (JT809) y el privado del otro no existe (JT811)", async () => {
    const p = await fixtures.couple();
    const apartment = await other(p.sara.client, "us", "asset", "home", "Apartamento", 230_000_000n, daysAgo(60));
    const own = await createCredit(p.sara.client, { idempotencyKey: randomUUID(), context: "me", ...p4Credit, name: "Libre inversión" });
    const tomasCredit = await createCredit(p.tomas.client, { idempotencyKey: randomUUID(), context: "me", ...p4Credit, name: "Crédito carro" });
    await expect(linkCreditToItem(p.sara.client, { idempotencyKey: randomUUID(), itemId: apartment.itemId, expectedVersion: 1, creditId: own.creditId }))
      .rejects.toMatchObject({ kind: "netWorthLinkNotAllowed" });
    await expect(linkCreditToItem(p.sara.client, { idempotencyKey: randomUUID(), itemId: apartment.itemId, expectedVersion: 1, creditId: tomasCredit.creditId }))
      .rejects.toMatchObject({ kind: "netWorthCreditNotFound" });
    expect(runnerSql(`select count(*) from juntia_data.net_worth_credit_links where item_id='${apartment.itemId}'`)).toBe("0");
    expect(versionOf(apartment.itemId)).toBe(1);
  }, CASE_TIMEOUT);
});

describe("010 · la base es la autoridad (llamada directa a la RPC)", () => {
  it("lo ajeno, la fecha futura, el tipo de otra clase y el lote con una fila mala: rechazos sin escribir ni auditar", async () => {
    const { sara, tomas } = await fixtures.accounts();
    const a = await account(sara.client, "me", "savings", "Ahorros", 1_000_000n, daysAgo(5));
    const b = await account(sara.client, "me", "cash", "Billetera", 50_000n, daysAgo(5));
    const before = [auditOf([sara.id, tomas.id]), snapshotsOf(a.itemId), snapshotsOf(b.itemId), versionOf(a.itemId)];
    const future = runnerSql(`select ((now() at time zone 'America/Bogota')::date+1)::text`);
    const foreign = await tomas.client.rpc("update_net_worth_item", { p_idempotency_key: randomUUID(), p_item_id: a.itemId, p_expected_version: 1, p_item_type: "savings", p_name: "Mía" });
    expect(foreign.error?.code).toBe("JT801");
    const foreignSnapshot = await tomas.client.rpc("record_net_worth_snapshots", { p_idempotency_key: randomUUID(),
      p_snapshots: [{ item_id: a.itemId, kind: "new", amount_minor: "100", as_of_date: daysAgo(0) }] });
    expect(foreignSnapshot.error?.code).toBe("JT801");
    const futureFirst = await sara.client.rpc("create_net_worth_item", { p_idempotency_key: randomUUID(), p_context: "me", p_item_class: "account",
      p_item_type: "savings", p_name: "Directo", p_availability: "on_demand", p_first_amount_minor: "100", p_first_as_of_date: future });
    expect(futureFirst.error?.code).toBe("JT805");
    const wrongType = await sara.client.rpc("create_net_worth_item", { p_idempotency_key: randomUUID(), p_context: "me", p_item_class: "account",
      p_item_type: "home", p_name: "Directo" });
    expect(wrongType.error).toMatchObject({ code: "JT804", details: "type" });
    const notMultiple = await sara.client.rpc("create_net_worth_item", { p_idempotency_key: randomUUID(), p_context: "me", p_item_class: "asset",
      p_item_type: "home", p_name: "Directo", p_first_amount_minor: "150", p_first_as_of_date: daysAgo(0) });
    expect(notMultiple.error).toMatchObject({ code: "JT804", details: "amount" });
    // Atómico: la primera fila es válida y la segunda tiene fecha futura; no se escribe ninguna.
    const batch = await sara.client.rpc("record_net_worth_snapshots", { p_idempotency_key: randomUUID(), p_snapshots: [
      { item_id: a.itemId, kind: "new", amount_minor: "200000000", as_of_date: daysAgo(0) },
      { item_id: b.itemId, kind: "new", amount_minor: "100", as_of_date: future },
    ] });
    expect(batch.error?.code).toBe("JT805");
    // Un «sin cambio» directo con un importe propio no existe: la foto confirmada pone el importe.
    const confirmForeign = await sara.client.rpc("record_net_worth_snapshots", { p_idempotency_key: randomUUID(), p_snapshots: [
      { item_id: b.itemId, kind: "confirm", confirms_snapshot_id: a.snapshotId },
    ] });
    expect(confirmForeign.error?.code).toBe("JT808");
    expect([auditOf([sara.id, tomas.id]), snapshotsOf(a.itemId), snapshotsOf(b.itemId), versionOf(a.itemId)]).toEqual(before);
    expect(runnerSql(`select count(*) from juntia_data.net_worth_items where name='Directo'`)).toBe("0");
  }, CASE_TIMEOUT);
});

describe("010 · transporte exacto (P5b)", () => {
  it("1.234.567.891 y 999.999.999.999 pesos ida y vuelta como bigint, al crear, al editar y en el lote; uno más se rechaza", async () => {
    const p = await fixtures.couple();
    const farm = await other(p.sara.client, "us", "asset", "investment_property", P5B[0].name, P5B[0].value, daysAgo(2));
    const building = await other(p.sara.client, "us", "asset", "other_asset", P5B[1].name, P5B[1].value, daysAgo(2));
    await updateNetWorthItem(p.sara.client, { idempotencyKey: randomUUID(), itemId: building.itemId, expectedVersion: 1, itemType: "other_asset",
      name: P5B[1].name, availability: null, acquisitionMinor: NW_MAX_SNAPSHOT_MINOR });
    await recordNetWorthSnapshots(p.tomas.client, { idempotencyKey: randomUUID(), rows: [
      { itemId: farm.itemId, kind: "new", amountMinor: minor(P5B[0].value), asOfDate: daysAgo(0) },
      { itemId: building.itemId, kind: "new", amountMinor: NW_MAX_SNAPSHOT_MINOR, asOfDate: daysAgo(0) },
    ] });
    for (const [created, row] of [[farm, P5B[0]], [building, P5B[1]]] as const) {
      await setNetWorthItemShares(p.sara.client, { idempotencyKey: randomUUID(), itemId: created.itemId, expectedVersion: versionOf(created.itemId), shares: { [p.sara.id]: row.ana, [p.tomas.id]: row.beto } });
    }
    const detail = await netWorthItemDetail(p.tomas.client, { itemId: building.itemId });
    expect(detail.item.acquisitionMinor).toBe(NW_MAX_SNAPSHOT_MINOR);
    expect(detail.snapshots.map((s) => s.amountMinor)).toEqual([NW_MAX_SNAPSHOT_MINOR, NW_MAX_SNAPSHOT_MINOR]);
    expect(runnerSql(`select string_agg(amount_minor::text,',' order by amount_minor) from juntia_data.net_worth_snapshots where item_id='${farm.itemId}'`))
      .toBe(`${minor(P5B[0].value)},${minor(P5B[0].value)}`);
    const us = await netWorthOverview(p.sara.client, { context: "us" });
    expect(us.totals.assets).toBe(P5B[0].value + P5B[1].value);
    expect((await netWorthOverview(p.sara.client, { context: "me" })).yourShare!.assets).toBe(P5B[0].anaPart + P5B[1].anaPart);
    expect((await netWorthOverview(p.tomas.client, { context: "me" })).yourShare!.assets).toBe(P5B[0].betoPart + P5B[1].betoPart);
    const over = await p.sara.client.rpc("record_net_worth_snapshots", { p_idempotency_key: randomUUID(),
      p_snapshots: [{ item_id: farm.itemId, kind: "new", amount_minor: (NW_MAX_SNAPSHOT_MINOR + 100n).toString(), as_of_date: daysAgo(0) }] });
    expect(over.error).toMatchObject({ code: "JT804", details: "amount" });
    await expect(recordNetWorthSnapshots(p.sara.client, { idempotencyKey: randomUUID(), rows: [{ itemId: farm.itemId, kind: "new", amountMinor: NW_MAX_SNAPSHOT_MINOR + 100n, asOfDate: daysAgo(0) }] }))
      .rejects.toMatchObject({ kind: "netWorthInvalid" });
  }, CASE_TIMEOUT);
});

/** La RPC directa con la sesión real, para las carreras: el bloqueo y la versión están en la base (R3), y la lectura previa
 * de la acción (write_status y su lectura) solo alarga la espera del primero bajo la latencia de dev hasta el
 * statement_timeout de authenticated (revisión del PR #186, M2). El recorrido de la acción lo cubren los casos en secuencia. */
const directRpc = (c: SupabaseClient, name: string, args: Record<string, unknown>) => async () => {
  const { data, error } = await c.rpc(name, { p_idempotency_key: randomUUID(), ...args });
  if (error) throw error;
  return data as unknown;
};

describe("010 · carreras (R3)", () => {
  it("dos fotos simultáneas del mismo elemento: las dos quedan y rige la registrada después", async () => {
    const p = await fixtures.couple();
    const { itemId } = await account(p.sara.client, "us", "savings", "Ahorros", 1_000_000n, daysAgo(5));
    // Las fechas, antes de la carrera: runnerSql es síncrono y bloquearía el proceso mientras el primero espera.
    const today = daysAgo(0);
    const write = (c: SupabaseClient, pesos: bigint) =>
      directRpc(c, "record_net_worth_snapshots", { p_snapshots: [{ item_id: itemId, kind: "new", amount_minor: minor(pesos).toString(), as_of_date: today }] });
    const settled = await raceUnderLock({ row: "net_worth_items", id: itemId },
      { name: "record_net_worth_snapshots", wait: { row: "net_worth_items" }, run: write(p.sara.client, 1_100_000n) },
      { name: "record_net_worth_snapshots", wait: { row: "net_worth_items" }, run: write(p.tomas.client, 1_200_000n) });
    expect(settled.map((s) => s.status)).toEqual(["fulfilled", "fulfilled"]);
    expect(snapshotsOf(itemId)).toBe(3);
    expect(current((await netWorthScreen(p.sara.client, { context: "us" })).items.find((x) => x.id === itemId))).toMatchObject({ amount: 1_200_000n });
  }, CASE_TIMEOUT);

  it("la participación editada a la vez por los dos: gana la primera; la segunda recibe el conflicto con la versión actual", async () => {
    const p = await fixtures.couple();
    const { itemId } = await other(p.sara.client, "us", "asset", "home", "Apartamento", 230_000_000n, daysAgo(60));
    const write = (c: SupabaseClient, sara: number) =>
      directRpc(c, "set_net_worth_item_shares", { p_item_id: itemId, p_expected_version: 1, p_shares: { [p.sara.id]: sara, [p.tomas.id]: 100 - sara } });
    const settled = await raceUnderLock({ row: "net_worth_items", id: itemId },
      { name: "set_net_worth_item_shares", wait: { row: "net_worth_items" }, run: write(p.sara.client, 70) },
      { name: "set_net_worth_item_shares", wait: { row: "net_worth_items" }, run: write(p.tomas.client, 30) });
    expect(settled[0].status, JSON.stringify(settled[0])).toBe("fulfilled");
    expect(settled[1]).toMatchObject({ status: "rejected", reason: { code: "JT802", details: "2" } });
    expect(runnerSql(`select percent from juntia_data.net_worth_item_shares where item_id='${itemId}' and user_id='${p.sara.id}'`)).toBe("70");
    expect(versionOf(itemId)).toBe(2);
  }, CASE_TIMEOUT);
});

describe("010 · P2b: «sin cambio» sobre una foto vieja, con dos sesiones en Nosotros", () => {
  async function setup() {
    const p = await fixtures.couple();
    const ahorros = await account(p.sara.client, "us", "savings", "Ahorros", P2B.ahorrosSeen, daysAgo(10));
    const billetera = await account(p.sara.client, "us", "cash", "Billetera", P2B.billeteraSeen, daysAgo(10));
    // Lo que Sara ve al abrir «Revisar saldos».
    const seen = (await netWorthScreen(p.sara.client, { context: "us" })).items.find((x) => x.id === ahorros.itemId)!;
    expect(current(seen)).toMatchObject({ id: ahorros.snapshotId, amount: P2B.ahorrosSeen });
    // Las fechas, antes de cualquier carrera: runnerSql es síncrono y bloquearía el proceso mientras el primero espera.
    const today = daysAgo(0);
    const saraBatch = () => recordNetWorthSnapshots(p.sara.client, { idempotencyKey: randomUUID(), rows: [
      { itemId: ahorros.itemId, kind: "confirm", confirmsSnapshotId: ahorros.snapshotId! },
      { itemId: billetera.itemId, kind: "new", amountMinor: minor(P2B.anaBilleteraNew), asOfDate: today },
    ] });
    const tomasNew = () => recordNetWorthSnapshots(p.tomas.client, { idempotencyKey: randomUUID(), rows: [
      { itemId: ahorros.itemId, kind: "new", amountMinor: minor(P2B.betoNew), asOfDate: today },
    ] });
    // En las carreras, la RPC directa con la sesión real: el bloqueo y la comparación con la vigente están en la base (R3),
    // y la lectura previa de la acción (write_status y net_worth_screen) solo alarga la espera del primero bajo la latencia
    // de dev hasta el statement_timeout de authenticated. El recorrido de la acción lo cubre «en secuencia».
    const direct = (c: SupabaseClient, rows: readonly Record<string, string>[]) => async () => {
      const { data, error } = await c.rpc("record_net_worth_snapshots", { p_idempotency_key: randomUUID(), p_snapshots: rows });
      if (error) throw error;
      return data as unknown;
    };
    const saraDirect = direct(p.sara.client, [
      { item_id: ahorros.itemId, kind: "confirm", confirms_snapshot_id: ahorros.snapshotId! },
      { item_id: billetera.itemId, kind: "new", amount_minor: minor(P2B.anaBilleteraNew).toString(), as_of_date: today },
    ]);
    const tomasDirect = direct(p.tomas.client, [{ item_id: ahorros.itemId, kind: "new", amount_minor: minor(P2B.betoNew).toString(), as_of_date: today }]);
    const ahorrosNow = async () => current((await netWorthScreen(p.sara.client, { context: "us" })).items.find((x) => x.id === ahorros.itemId));
    return { p, ahorros, billetera, saraBatch, tomasNew, saraDirect, tomasDirect, ahorrosNow, today };
  }
  const rejectedStale = (itemId: string) => ({ kind: "netWorthConfirmStale", detail: { staleConfirms: [expect.objectContaining({ itemId, currentAmountMinor: minor(P2B.betoNew).toString() })] } });

  it("en secuencia, por la acción: su lectura previa ve la foto de Tomás y rechaza el lote sin llamar a la RPC", async () => {
    const s = await setup();
    await s.tomasNew();
    await expect(s.saraBatch()).rejects.toMatchObject(rejectedStale(s.ahorros.itemId));
    expect(snapshotsOf(s.billetera.itemId)).toBe(1);
    expect(snapshotsOf(s.ahorros.itemId)).toBe(2);
    expect(await s.ahorrosNow()).toMatchObject({ amount: P2B.currentAfterReject });
  }, CASE_TIMEOUT);

  it("en secuencia, sin la acción: la RPC directa recibe el JT808 de la base, con la vigente en el detalle, sin escribir", async () => {
    const s = await setup();
    await s.tomasNew();
    const rejected = await s.saraDirect().then(() => null, (e: unknown) => e as { code?: string; details?: string });
    expect(rejected?.code).toBe("JT808");
    expect(JSON.parse(rejected!.details!)).toEqual([expect.objectContaining({ item_id: s.ahorros.itemId, current_amount_minor: minor(P2B.betoNew).toString() })]);
    expect(snapshotsOf(s.billetera.itemId)).toBe(1);
    expect(snapshotsOf(s.ahorros.itemId)).toBe(2);
    expect(await s.ahorrosNow()).toMatchObject({ amount: P2B.currentAfterReject });
  }, CASE_TIMEOUT);

  it("punto 3: si Sara escribe un importe nuevo en vez de «sin cambio», el lote se guarda y rige el suyo, registrado después", async () => {
    const s = await setup();
    await s.tomasNew();
    await recordNetWorthSnapshots(s.p.sara.client, { idempotencyKey: randomUUID(), rows: [
      { itemId: s.ahorros.itemId, kind: "new", amountMinor: minor(P2B.ahorrosSeen), asOfDate: daysAgo(0) },
      { itemId: s.billetera.itemId, kind: "new", amountMinor: minor(P2B.anaBilleteraNew), asOfDate: daysAgo(0) },
    ] });
    expect(await s.ahorrosNow()).toMatchObject({ amount: P2B.ahorrosSeen });
    expect(snapshotsOf(s.ahorros.itemId)).toBe(3);
    expect(snapshotsOf(s.billetera.itemId)).toBe(2);
  }, CASE_TIMEOUT);

  it("en carrera, Tomás primero: la base rechaza el lote de Sara bajo el bloqueo, sin escribir la Billetera", async () => {
    const s = await setup();
    const settled = await raceUnderLock({ row: "net_worth_items", id: s.ahorros.itemId },
      { name: "record_net_worth_snapshots", wait: { row: "net_worth_items" }, run: s.tomasDirect },
      { name: "record_net_worth_snapshots", wait: { row: "net_worth_items" }, run: s.saraDirect });
    expect(settled[0].status, JSON.stringify(settled[0])).toBe("fulfilled");
    expect(settled[1]).toMatchObject({ status: "rejected", reason: { code: "JT808" } });
    const stale = JSON.parse((settled[1] as PromiseRejectedResult).reason.details as string) as Record<string, string>[];
    expect(stale).toEqual([expect.objectContaining({ item_id: s.ahorros.itemId, current_amount_minor: minor(P2B.betoNew).toString() })]);
    expect(snapshotsOf(s.billetera.itemId)).toBe(1);
    expect(await s.ahorrosNow()).toMatchObject({ amount: P2B.currentAfterReject });
  }, CASE_TIMEOUT);

  it("en carrera, Sara primero: su «sin cambio» confirma la que era vigente y la de Tomás, posterior, rige", async () => {
    const s = await setup();
    const settled = await raceUnderLock({ row: "net_worth_items", id: s.ahorros.itemId },
      { name: "record_net_worth_snapshots", wait: { row: "net_worth_items" }, run: s.saraDirect },
      { name: "record_net_worth_snapshots", wait: { row: "net_worth_items" }, run: s.tomasDirect });
    expect(settled.map((x) => x.status)).toEqual(["fulfilled", "fulfilled"]);
    // La confirmación de Sara apunta a la que era vigente cuando se escribió, y se registró antes que la de Tomás.
    const rows = runnerSql(`select string_agg(coalesce(confirms_snapshot_id::text,'-')||':'||amount_minor,',' order by created_at,id)
      from juntia_data.net_worth_snapshots where item_id='${s.ahorros.itemId}'`).split(",");
    expect(rows).toEqual([`-:${minor(P2B.ahorrosSeen)}`, `${s.ahorros.snapshotId}:${minor(P2B.ahorrosSeen)}`, `-:${minor(P2B.betoNew)}`]);
    expect(await s.ahorrosNow()).toMatchObject({ amount: P2B.currentAfterReject });
    expect(snapshotsOf(s.billetera.itemId)).toBe(2);
  }, CASE_TIMEOUT);
});

describe("010 · idempotencia primero (R5; F178-02)", () => {
  it("editar con la respuesta perdida: el reintento devuelve el resultado original, sin conflicto de versión", async () => {
    const { sara } = await fixtures.accounts();
    const { itemId } = await account(sara.client, "me", "savings", "Ahorros", 1_000n, daysAgo(1));
    const input = { idempotencyKey: randomUUID(), itemId, expectedVersion: 1, itemType: "savings" as const, name: "Ahorros del banco", availability: "on_demand" as const };
    await expect(updateNetWorthItem(losingFirstResponse(sara.client, "update_net_worth_item"), input)).rejects.toMatchObject({ kind: "network" });
    expect(versionOf(itemId)).toBe(2);
    expect(await updateNetWorthItem(sara.client, input)).toMatchObject({ status: "completed", itemId, version: 2 });
    expect(versionOf(itemId)).toBe(2);
  }, CASE_TIMEOUT);

  it("«Revisar saldos» con la respuesta perdida y el elemento archivado después: el reintento recibe las mismas fotos", async () => {
    const { sara } = await fixtures.accounts();
    const a = await account(sara.client, "me", "savings", "Ahorros", 1_000n, daysAgo(3));
    const b = await account(sara.client, "me", "cash", "Billetera", 2_000n, daysAgo(3));
    const input = { idempotencyKey: randomUUID(), rows: [
      { itemId: a.itemId, kind: "confirm" as const, confirmsSnapshotId: a.snapshotId! },
      { itemId: b.itemId, kind: "new" as const, amountMinor: minor(2_500n), asOfDate: daysAgo(0) },
    ] };
    await expect(recordNetWorthSnapshots(losingFirstResponse(sara.client, "record_net_worth_snapshots"), input)).rejects.toMatchObject({ kind: "network" });
    const written = runnerSql(`select string_agg(id::text,',' order by item_id) from juntia_data.net_worth_snapshots where item_id in('${a.itemId}','${b.itemId}') and created_at>(select max(created_at) from juntia_data.net_worth_snapshots where id in('${a.snapshotId}','${b.snapshotId}'))`);
    await archiveNetWorthItem(sara.client, { idempotencyKey: randomUUID(), itemId: b.itemId, expectedVersion: 1 });
    const retried = await recordNetWorthSnapshots(sara.client, input);
    expect(retried.status).toBe("completed");
    expect(retried.snapshots.map((s) => s.snapshotId).sort().join(",")).toBe(written.split(",").sort().join(","));
    expect(snapshotsOf(a.itemId) + snapshotsOf(b.itemId)).toBe(4);
  }, CASE_TIMEOUT);

  it("vincular con la respuesta perdida: el reintento devuelve el resultado guardado y no duplica el vínculo", async () => {
    const p = await fixtures.couple();
    const apartment = await other(p.sara.client, "us", "asset", "home", "Apartamento", 230_000_000n, daysAgo(60));
    const { creditId } = await createCredit(p.sara.client, { idempotencyKey: randomUUID(), context: "us", ...p4Credit });
    const input = { idempotencyKey: randomUUID(), itemId: apartment.itemId, expectedVersion: 1, creditId };
    await expect(linkCreditToItem(losingFirstResponse(p.tomas.client, "link_credit_to_item"), input)).rejects.toMatchObject({ kind: "network" });
    expect(await linkCreditToItem(p.tomas.client, input)).toMatchObject({ status: "completed", itemId: apartment.itemId, version: 2 });
    expect(runnerSql(`select count(*) from juntia_data.net_worth_credit_links where item_id='${apartment.itemId}'`)).toBe("1");
    expect(versionOf(apartment.itemId)).toBe(2);
  }, CASE_TIMEOUT);
});

/** Un cliente cuya primera llamada a `name` se ejecuta de verdad y luego falla como un corte de red. */
function losingFirstResponse(client: SupabaseClient, name: string): SupabaseClient {
  let lost = false;
  return new Proxy(client, {
    get(target, property, receiver) {
      if (property === "rpc") {
        return (fn: string, args: Record<string, unknown>) => {
          const call = target.rpc(fn, args);
          if (fn !== name || lost) return call;
          lost = true;
          return Promise.resolve(call).then(() => { throw new TypeError("fetch failed"); });
        };
      }
      const value: unknown = Reflect.get(target, property, receiver);
      return typeof value === "function" ? (value as (...a: unknown[]) => unknown).bind(target) : value;
    },
  });
}
