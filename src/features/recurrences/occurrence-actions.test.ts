// 007 PR A2b · T063, T064, T065, T069, T071 (la frontera de servidor de las hojas) — capa: unidad (Vitest, proyecto components).
// Lo que llega a la capa de datos, no lo que arma la hoja: la Server Action no se cree lo del navegador. La identidad completa de
// la instancia (R7), la lista blanca de cada borrador (contracts/db-api.md: una clave de más la rechazaría la base con JT407), el
// importe mostrado del toque único de un ingreso (ADR-016 §7.2), exactamente un movimiento al vincular y la página de 20 de la
// búsqueda con su cursor (R8). Con `ok` se invalida el layout (ADR-020). Se simula src/lib/db/recurrences.ts. Datos ficticios.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const cache = vi.hoisted(() => ({ revalidatePath: vi.fn() }));
vi.mock("next/cache", () => cache);
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn(async () => ({})) }));
const db = vi.hoisted(() => ({
  confirmExpenseOccurrence: vi.fn(async () => ({ movement: { kind: "transaction", transaction_id: TX, version: 1 } })),
  confirmIncomeOccurrence: vi.fn(async () => ({ movement: { kind: "transaction", transaction_id: TX, version: 1 } })),
  confirmContributionOccurrence: vi.fn(async () => ({ movement: { kind: "goal_entry", entry_id: ENTRY } })),
  linkOccurrence: vi.fn(async () => ({})), skipOccurrence: vi.fn(async () => ({})), unskipOccurrence: vi.fn(async () => ({})),
  recurringLinkSuggestions: vi.fn(), recurringLinkSearchPage: vi.fn(),
}));
vi.mock("@/lib/db/recurrences", () => db);
vi.mock("@/lib/db/write-status", () => ({ writeStatus: vi.fn() }));

const KEY = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const RULE = "11111111-1111-4111-8111-111111111111";
const TX = "22222222-2222-4222-8222-222222222222";
const ENTRY = "33333333-3333-4333-8333-333333333333";
const TOMAS = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const { confirmOccurrenceAction, linkOccurrenceAction, linkSearchAction, skipOccurrenceAction } = await import("./occurrence-actions");

const identity = { idempotencyKey: KEY, ruleId: RULE, position: 7, plannedDate: "2026-11-12", versionNo: 2 };
const confirm = (over: Record<string, unknown>) => confirmOccurrenceAction({ ...identity, effectiveDate: "2026-11-14", kind: "expense", context: "me", draft: null, shownAmountMinor: null, ...over });
const INVALID = { status: "rejected", error: "invalid" };
const row = (n: number) => ({ transaction_id: `4444444${n % 10}-4444-4444-8444-${String(n).padStart(12, "0")}`, goal_entry_id: null, movement_date: "2026-11-01", amount_minor: "9500000", category_id: "services", description: `Gasto ${n}` });
beforeEach(() => vi.clearAllMocks());

describe("confirmOccurrenceAction", () => {
  it("el toque único de un gasto: la identidad completa y borrador nulo; devuelve el movimiento para el Deshacer e invalida", async () => {
    expect(await confirm({})).toEqual({ status: "ok", value: { kind: "transaction", id: TX, version: 1 } });
    expect(db.confirmExpenseOccurrence).toHaveBeenCalledWith({}, { ruleId: RULE, position: 7, plannedDate: "2026-11-12", versionNo: 2, idempotencyKey: KEY, effectiveDate: "2026-11-14", draft: null });
    expect(cache.revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("la lista blanca del gasto: en Yo solo el importe; pagador y reparto solo en Nosotros", async () => {
    expect(await confirm({ draft: { amount_minor: "9900000" } })).toMatchObject({ status: "ok" });
    expect(await confirm({ draft: { payer_user_id: TOMAS } })).toEqual(INVALID);
    expect(await confirm({ draft: { amount_minor: "9900000", category_id: "food" } })).toEqual(INVALID);
    expect(await confirm({ context: "us", draft: { payer_user_id: TOMAS, split_mode: "percent", split_percents: [60, 40] } })).toMatchObject({ status: "ok" });
    expect(db.confirmExpenseOccurrence).toHaveBeenCalledTimes(2);
  });

  // 007 PR A2c · 07·8e (US2.10): con meta, el borrador lleva goal_id, own_minor y requested_minor, juntos y con el importe.
  it("07·8e: la meta viaja completa (meta, uso propio y pedido, con el importe); en Yo nunca se pide nada al otro", async () => {
    const GOAL = "55555555-5555-4555-8555-555555555555";
    const goal = { amount_minor: "20000000", goal_id: GOAL, own_minor: "20000000", requested_minor: "0" };
    expect(await confirm({ draft: goal })).toMatchObject({ status: "ok" });
    expect(db.confirmExpenseOccurrence).toHaveBeenLastCalledWith({}, expect.objectContaining({ draft: goal }));
    expect(await confirm({ context: "us", draft: { ...goal, own_minor: "10000000", requested_minor: "10000000", payer_user_id: TOMAS } })).toMatchObject({ status: "ok" });
    expect(await confirm({ context: "us", draft: { ...goal, own_minor: "0", requested_minor: "20000000" } })).toMatchObject({ status: "ok" });
    for (const draft of [
      { ...goal, requested_minor: "100" }, // Yo: nada pedido
      { ...goal, goal_id: "no-uuid" },
      { amount_minor: "20000000", goal_id: GOAL, own_minor: "20000000" }, // sin requested_minor
      { goal_id: GOAL, own_minor: "100", requested_minor: "0" }, // sin importe
      { amount_minor: "20000000", own_minor: "100", requested_minor: "0" }, // fondos sin meta
      { ...goal, own_minor: "0" }, // uso cero
      { ...goal, own_minor: "-1" },
    ]) expect(await confirm({ draft })).toEqual(INVALID);
    expect(await confirm({ kind: "income", draft: { amount_minor: "100", goal_id: GOAL, own_minor: "100", requested_minor: "0" } })).toEqual(INVALID);
  });

  it("los porcentajes: dos enteros que suman 100 y solo con split_mode percent; percent sin porcentajes no viaja", async () => {
    for (const draft of [{ split_mode: "percent", split_percents: [60, 30] }, { split_mode: "equal", split_percents: [50, 50] }, { split_mode: "percent" }, { split_mode: "amount" }]) {
      expect(await confirm({ context: "us", draft })).toEqual(INVALID);
    }
    expect(db.confirmExpenseOccurrence).not.toHaveBeenCalled();
  });

  // Defecto de la corrida T079 de A2c: con otro importe u otro reparto, las partes de la versión ya no suman y la base respondía
  // JT110. La hoja manda las del importe nuevo y aquí viajan, solo en Nosotros y con la forma que valida la base: dos integrantes
  // con unidades menores enteras (puede haber una en 0). Que sumen el importe y sigan ADR-002 lo vuelve a validar la base.
  it("las partes del reparto: viajan en Nosotros con su forma; en Yo, mal formadas o de más, no viajan", async () => {
    const SARA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    const parts = { [SARA]: "5250100", [TOMAS]: "5250000" };
    expect(await confirm({ context: "us", draft: { amount_minor: "10500100", parts } })).toMatchObject({ status: "ok" });
    expect(db.confirmExpenseOccurrence).toHaveBeenLastCalledWith({}, expect.objectContaining({ draft: { amount_minor: "10500100", parts } }));
    expect(await confirm({ context: "us", draft: { split_mode: "percent", split_percents: [0, 100], parts: { [SARA]: "0", [TOMAS]: "9500000" } } })).toMatchObject({ status: "ok" });
    expect(db.confirmExpenseOccurrence).toHaveBeenCalledTimes(2);
    for (const bad of [{ [SARA]: "5250100" }, { [SARA]: "1", [TOMAS]: "2", [RULE]: "3" }, { [SARA]: 5250100, [TOMAS]: "5250000" }, { [SARA]: "-100", [TOMAS]: "100" },
      { [SARA]: "12.5", [TOMAS]: "100" }, { sara: "100", [TOMAS]: "100" }, [SARA, TOMAS], "5250100", null]) {
      expect(await confirm({ context: "us", draft: { amount_minor: "10500100", parts: bad } })).toEqual(INVALID);
    }
    expect(await confirm({ draft: { amount_minor: "10500100", parts } })).toEqual(INVALID);
    expect(await confirm({ kind: "income", context: "us", draft: { amount_minor: "10500100", parts } })).toEqual(INVALID);
    expect(db.confirmExpenseOccurrence).toHaveBeenCalledTimes(2);
  });

  it("F157-1: el null de los porcentajes viaja solo al pasar a 50/50 (quita los de la versión)", async () => {
    expect(await confirm({ context: "us", draft: { split_mode: "equal", split_percents: null } })).toMatchObject({ status: "ok" });
    expect(db.confirmExpenseOccurrence).toHaveBeenLastCalledWith({}, expect.objectContaining({ draft: { split_mode: "equal", split_percents: null } }));
    for (const draft of [{ split_mode: "percent", split_percents: null }, { split_percents: null }]) expect(await confirm({ context: "us", draft })).toEqual(INVALID);
    expect(db.confirmExpenseOccurrence).toHaveBeenCalledTimes(1);
  });

  it("un importe que no es un entero positivo en unidades menores no viaja (nunca $0)", async () => {
    for (const amount_minor of ["0", "-100", "12.5", 9900000]) expect(await confirm({ draft: { amount_minor } })).toEqual(INVALID);
  });

  it("un ingreso: el toque único lleva el importe mostrado; el borrador, el importe obligatorio; sin ninguno de los dos, nada", async () => {
    expect(await confirm({ kind: "income", shownAmountMinor: "310000000" })).toMatchObject({ status: "ok" });
    expect(db.confirmIncomeOccurrence).toHaveBeenLastCalledWith({}, expect.objectContaining({ draft: null, shownAmountMinor: "310000000" }));
    expect(await confirm({ kind: "income", draft: { amount_minor: "120000000" } })).toMatchObject({ status: "ok" });
    expect(await confirm({ kind: "income" })).toEqual(INVALID);
    expect(await confirm({ kind: "income", draft: {} })).toEqual(INVALID);
    expect(await confirm({ kind: "income", draft: { amount_minor: "1" }, context: "us" })).toMatchObject({ status: "ok" });
  });

  it("un aporte: solo funding_mode; nunca el importe", async () => {
    expect(await confirm({ kind: "goal_contribution", draft: { funding_mode: "transferred_declared" } })).toEqual({ status: "ok", value: { kind: "goal_entry", id: ENTRY } });
    expect(await confirm({ kind: "goal_contribution", draft: { amount_minor: "100" } })).toEqual(INVALID);
    expect(await confirm({ kind: "goal_contribution", draft: { funding_mode: "otro" } })).toEqual(INVALID);
  });

  it("sin identidad completa o con una fecha efectiva mal formada no se escribe nada", async () => {
    for (const over of [{ versionNo: 0 }, { position: "7" }, { plannedDate: "12/11/2026" }, { effectiveDate: null }, { ruleId: "x" }, { kind: "transfer" }]) {
      expect(await confirm(over)).toEqual(INVALID);
    }
    expect(db.confirmExpenseOccurrence).not.toHaveBeenCalled();
  });
});

describe("vincular, omitir y buscar", () => {
  it("vincular exige exactamente un movimiento", async () => {
    expect(await linkOccurrenceAction({ ...identity, transactionId: TX, goalEntryId: null })).toEqual({ status: "ok", value: { linked: true } });
    expect(await linkOccurrenceAction({ ...identity, transactionId: TX, goalEntryId: ENTRY })).toEqual(INVALID);
    expect(await linkOccurrenceAction({ ...identity, transactionId: null, goalEntryId: null })).toEqual(INVALID);
    expect(db.linkOccurrence).toHaveBeenCalledTimes(1);
  });

  it("omitir lleva la identidad completa", async () => {
    expect(await skipOccurrenceAction(identity)).toEqual({ status: "ok", value: { skipped: true } });
    expect(db.skipOccurrence).toHaveBeenCalledWith({}, identity);
  });

  it("la búsqueda pide 21 para saber si hay más, devuelve 20 y pasa el cursor tal cual (R8)", async () => {
    db.recurringLinkSearchPage.mockResolvedValueOnce([...Array(21).keys()].map((i) => row(i + 1)));
    const result = await linkSearchAction({ ruleId: RULE, position: 7, query: "  gim  ", after: { date: "2026-09-02", id: TX } });
    expect(db.recurringLinkSearchPage).toHaveBeenCalledWith({}, { ruleId: RULE, position: 7, query: "gim", after: { movementDate: "2026-09-02", id: TX }, limit: 21 });
    expect(result.ok && result.value.rows).toHaveLength(20);
    expect(result.ok && result.value.more).toBe(true);
  });

  it("una lectura que falla es un error, no «sin resultados»", async () => {
    db.recurringLinkSearchPage.mockRejectedValueOnce(new Error("red"));
    expect(await linkSearchAction({ ruleId: RULE, position: 7, query: "x", after: null })).toEqual({ ok: false });
  });
});
