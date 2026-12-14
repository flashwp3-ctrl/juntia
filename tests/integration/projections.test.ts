// 012 · T012 · Proyecciones y escenarios por el adaptador del servidor (src/lib/db/projections.ts) contra la base real
// (ADR-025; FR-010 a FR-069, FR-105; Plan R1 a R4). La base de un contexto con cuentas, recurrencias, un crédito con
// recurrencia vinculada y otro sin ella, metas y un inmueble con su marca; declarar y cambiar los supuestos; crear, editar,
// comparar y borrar un escenario; lo que apunta a algo borrado queda «sin efecto» (E10); los 60 meses y su tiempo; la
// coherencia con una edición real entre dos lecturas; la llamada directa que la base rechaza sin escribir (V4); las carreras
// por el tope de 10; y la respuesta perdida (F178-02). Todo ficticio.
//
// La base corre con su «hoy» real: las fechas son relativas a hoy y las cifras exactas de los casos sintéticos ya las cubren
// las pruebas de dominio (T004). El recorrido F178-02 se prueba desde el adaptador, que es lo que llamará la Server Action
// del PR B con la clave que la acción genera una vez por intención; aquí la clave nace en la prueba y se reutiliza.
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import type { Adjustment } from "../../src/domain/projections";
import { createCredit } from "../../src/lib/db/credits";
import { archiveNetWorthItem, createNetWorthItem } from "../../src/lib/db/net-worth";
import {
  declareBaseAssumptions, deleteScenario, projectionOverview, projectionRead, saveScenario, setAssetPaymentMark,
} from "../../src/lib/db/projections";
import { P4_CREDIT } from "../fixtures/net-worth/cases";
import { rpc, setupCoupleFixtures } from "./support/couple";
import { runnerSql } from "./support/sql";

const CASE_TIMEOUT = 180_000;
const fixtures = setupCoupleFixtures();
const minor = (pesos: bigint) => pesos * 100n;
const text = (pesos: bigint) => minor(pesos).toString();
/** Una fecha civil de Bogotá, `days` días después de hoy (negativo: antes). */
const day = (days: number) => runnerSql(`select ((now() at time zone 'America/Bogota')::date+${days})::text`);
const nextMonthFirst = () => runnerSql(`select (date_trunc('month',(now() at time zone 'America/Bogota'))+interval '1 month')::date::text`);
const footprint = (ids: readonly string[]) => {
  const list = ids.map((x) => `'${x}'`).join(",");
  return runnerSql(`select jsonb_build_object(
    'assumptions',(select count(*) from juntia_data.projection_base_assumptions where author_user_id in(${list})),
    'marks',(select count(*) from juntia_data.projection_asset_payment_marks where created_by in(${list})),
    'scenarios',(select coalesce(jsonb_agg(s order by s.id),'[]') from juntia_data.projection_scenarios s where created_by in(${list})),
    'adjustments',(select count(*) from juntia_data.projection_adjustments where created_by in(${list})),
    'audit',(select count(*) from juntia_data.audit_events where actor_user_id in(${list})),
    'keys',(select count(*) from juntia_data.idempotency_records where actor_user_id in(${list})))::text`);
};

type RuleOpts = { kind?: "expense" | "income"; context?: "me" | "us"; unit?: "day" | "month"; start: string; count?: number | null };
async function rule(c: SupabaseClient, version: Record<string, unknown>, o: RuleOpts) {
  const unit = o.unit ?? "month";
  return ((await rpc(c, "create_recurring_rule", { p_idempotency_key: randomUUID(), p_kind: o.kind ?? "expense", p_context: o.context ?? "me",
    p_goal_id: null, p_unit: unit, p_interval: 1, p_start_date: o.start, p_day: unit === "month" ? { ref_day: Number(o.start.slice(8, 10)) } : null,
    p_end_date: null, p_occurrence_count: o.count ?? null, p_version: version })) as { rule_id: string }).rule_id;
}
const fixedExpense = (name: string, pesos: bigint) => ({ name, amount_kind: "fixed", amount_minor: text(pesos), category_id: "services" });
const account = (c: SupabaseClient, name: string, pesos: bigint) => createNetWorthItem(c, {
  idempotencyKey: randomUUID(), context: "me", itemClass: "account", itemType: "savings", name, availability: "on_demand", maturityDate: null,
  firstSnapshot: { amountMinor: minor(pesos), asOfDate: day(0) },
});
const credit = (name: string, recurringRuleId: string | null = null) => ({
  name, startKind: P4_CREDIT.startKind, startDate: P4_CREDIT.startDate, principalMinor: minor(P4_CREDIT.principal),
  rateEaMillionths: P4_CREDIT.rateEaMillionths, installmentMinor: minor(P4_CREDIT.installment), termMonths: P4_CREDIT.termMonths,
  firstDueDate: P4_CREDIT.firstDueDate, payDay: P4_CREDIT.payDay, recurringRuleId,
});
/** Los ids de los ajustes los genera quien escribe. */
const adjustment = <T extends Omit<Adjustment, "id" | "position">>(position: number, a: T) => ({ id: randomUUID(), position, ...a }) as unknown as Adjustment;

describe("012 · la base de Yo y sus supuestos (FR-010 a FR-041)", () => {
  it("cuentas, recurrencias, créditos, meta e inmueble con marca: cada cosa en su línea; declarar y cambiar los supuestos; la marca", async () => {
    const { sara } = await fixtures.accounts();
    const next = nextMonthFirst();
    await account(sara.client, "Ahorros", 5_000_000n);
    const salary = await rule(sara.client, { name: "Sueldo", amount_kind: "fixed", amount_minor: text(3_000_000n), income_type: "usual", certainty: "fixed" },
      { kind: "income", start: next });
    const gym = await rule(sara.client, fixedExpense("Gimnasio", 100_000n), { start: next });
    await rule(sara.client, { name: "Clases dadas", amount_kind: "range", amount_min_minor: text(100_000n), amount_max_minor: text(300_000n),
      income_type: "extraordinary", certainty: "estimated" }, { kind: "income", start: next });
    const conditional = await rule(sara.client, { name: "Bono", amount_kind: "unknown", income_type: "extraordinary", certainty: "conditional",
      condition_text: "Si cierran el proyecto" }, { kind: "income", start: next, count: 1 });
    const installmentRule = await rule(sara.client, fixedExpense("Cuota hipoteca", P4_CREDIT.installment), { start: next, count: 12 });
    await createCredit(sara.client, { idempotencyKey: randomUUID(), context: "me", ...credit("Hipoteca", installmentRule) });
    const loose = await createCredit(sara.client, { idempotencyKey: randomUUID(), context: "me", ...credit("Libre inversión") });
    const downPayment = await rule(sara.client, fixedExpense("Cuota inicial", 900_000n), { start: next, count: 6 });
    const home = await createNetWorthItem(sara.client, { idempotencyKey: randomUUID(), context: "me", itemClass: "asset", itemType: "home", name: "Apartamento",
      availability: null, maturityDate: null, firstSnapshot: { amountMinor: minor(30_000_000n), asOfDate: day(0) } });

    const first = await projectionOverview(sara.client, { context: "me" });
    const base = first.comparison.base;
    expect(first.read.input.today).toBe(day(0));
    expect(base.horizonMonths).toBe(12);
    expect(base.months).toHaveLength(13);
    expect(base.startPoint).toMatchObject({ amount: 5_000_000n, accountCount: 1 });
    expect(first.read.assumptions).toBeNull();
    expect(base.alerts.map((a) => a.code)).toContain("no_other_expenses");
    const month1 = base.months[1]!.lines;
    expect(month1).toContainEqual(expect.objectContaining({ source: "recurrence", ref: salary, direction: "in", amount: { kind: "fixed", amount: 3_000_000n } }));
    expect(month1).toContainEqual(expect.objectContaining({ source: "recurrence", ref: gym, direction: "out", amount: { kind: "fixed", amount: 100_000n } }));
    // El crédito sin recurrencia sale de su tabla; el vinculado, de su recurrencia, una sola vez.
    expect(month1).toContainEqual(expect.objectContaining({ source: "credit_table", ref: loose.creditId }));
    expect(month1.filter((l) => l.ref === installmentRule)).toHaveLength(1);
    expect(base.outsideBase.map((o) => o.ruleId)).toContain(conditional);

    const declared = await declareBaseAssumptions(sara.client, { idempotencyKey: randomUUID(), context: "me", expectedCurrentId: null,
      otherExpenses: { kind: "fixed", amount: 1_000_000n }, defaultHorizonMonths: 24, startGroups: ["on_demand"], includePartnerShare: true });
    expect(declared).toMatchObject({ status: "ok", context: "me", declaredOn: day(0) });
    await expect(declareBaseAssumptions(sara.client, { idempotencyKey: randomUUID(), context: "me", expectedCurrentId: null,
      otherExpenses: { kind: "none" }, defaultHorizonMonths: 12, startGroups: ["on_demand"], includePartnerShare: true }))
      .rejects.toMatchObject({ kind: "projectionAssumptionsConflict", detail: { currentDeclarationId: declared.assumptionId } });
    const second = await projectionOverview(sara.client, { context: "me" });
    expect(second.read.assumptions).toMatchObject({ id: declared.assumptionId, author: "me", defaultHorizonMonths: 24 });
    expect(second.comparison.base.months).toHaveLength(25);
    expect(second.comparison.base.months[1]!.lines).toContainEqual(expect.objectContaining({ source: "other_expenses", amount: { kind: "fixed", amount: 1_000_000n } }));
    expect(second.comparison.base.months[0]!.lines.map((l) => l.source)).not.toContain("other_expenses");

    // La marca (C-10): ponerla, el conflicto de versión, quitarla; un ingreso no la admite.
    expect(await setAssetPaymentMark(sara.client, { idempotencyKey: randomUUID(), ruleId: downPayment, itemId: home.itemId, expectedVersion: null }))
      .toEqual({ status: "ok", ruleId: downPayment, itemId: home.itemId, version: 1 });
    expect((await projectionRead(sara.client, { context: "me" })).marks).toEqual([{ ruleId: downPayment, itemId: home.itemId, version: 1, context: "me" }]);
    await expect(setAssetPaymentMark(sara.client, { idempotencyKey: randomUUID(), ruleId: downPayment, itemId: null, expectedVersion: null }))
      .rejects.toMatchObject({ kind: "projectionVersionConflict", detail: { currentVersion: 1 } });
    expect(await setAssetPaymentMark(sara.client, { idempotencyKey: randomUUID(), ruleId: downPayment, itemId: null, expectedVersion: 1 }))
      .toMatchObject({ itemId: null, version: 2 });
    await expect(setAssetPaymentMark(sara.client, { idempotencyKey: randomUUID(), ruleId: salary, itemId: home.itemId, expectedVersion: null }))
      .rejects.toMatchObject({ kind: "projectionMarkNotAllowed" });
  }, CASE_TIMEOUT);
});

describe("012 · escenarios (FR-060 a FR-069)", () => {
  it("crear, comparar, editar con conflicto, nombre repetido, ajustes sobre lo mismo, respuesta perdida y borrar", async () => {
    const { sara } = await fixtures.accounts();
    const today = day(0), next = nextMonthFirst();
    await account(sara.client, "Ahorros", 5_000_000n);
    const gym = await rule(sara.client, fixedExpense("Gimnasio", 100_000n), { start: next });
    const adjustments = [
      adjustment(1, { kind: "expense_once", startsOn: next, label: "Viaje", amount: 1_200_000n, installments: 3, shareFirstMemberBp: null }),
      adjustment(2, { kind: "expense_monthly", startsOn: today, ruleId: gym, label: null, amount: { kind: "fixed", amount: 0n }, endsOn: null,
        installments: null, shareFirstMemberBp: null }),
      adjustment(3, { kind: "income_new", startsOn: next, label: "Trabajo extra", amount: { kind: "range", min: 200_000n, max: 500_000n }, frequency: "monthly",
        endsOn: null, installments: null }),
      adjustment(4, { kind: "invest", startsOn: next, amount: 1_000_000n, rateEaMillionths: 90_000 }),
      adjustment(5, { kind: "base_override", startsOn: next, otherExpenses: { kind: "fixed", amount: 700_000n }, includePartnerShare: null }),
    ];
    const key = randomUUID();
    const write = { context: "me" as const, name: "Mudanza", horizonMonths: 12, adjustments };
    const created = await saveScenario(sara.client, { idempotencyKey: key, ...write });
    expect(created).toMatchObject({ status: "ok", version: 1 });
    // F178-02: la respuesta se perdió y se reintenta con la misma clave: el resultado original, sin escribir de nuevo.
    const after = footprint([sara.id]);
    expect(await saveScenario(sara.client, { idempotencyKey: key, ...write })).toEqual({ ...created, status: "completed" });
    expect(footprint([sara.id])).toBe(after);
    await expect(saveScenario(sara.client, { idempotencyKey: key, ...write, name: "Otra cosa" })).rejects.toMatchObject({ kind: "idempotencyKeyReused" });

    const compared = await projectionOverview(sara.client, { context: "me", scenarioIds: [created.scenarioId] });
    expect(compared.read.selected).toEqual([{ id: created.scenarioId, context: "me", name: "Mudanza", horizonMonths: 12, version: 1, adjustments }]);
    const [only] = compared.comparison.scenarios;
    expect(only!.projection.adjustments.map((a) => a.status)).toEqual(["applied", "applied", "applied", "applied", "applied"]);
    expect(only!.difference.balance).not.toBeNull();
    expect(only!.projection.months[1]!.lines.map((l) => l.ref)).not.toContain(gym);
    expect(compared.comparison.base.months[1]!.lines.map((l) => l.ref)).toContain(gym);

    const edited = await saveScenario(sara.client, { idempotencyKey: randomUUID(), ...write, name: "Mudanza larga", horizonMonths: 24,
      adjustments: adjustments.slice(0, 2), scenarioId: created.scenarioId, expectedVersion: 1 });
    expect(edited.version).toBe(2);
    await expect(saveScenario(sara.client, { idempotencyKey: randomUUID(), ...write, scenarioId: created.scenarioId, expectedVersion: 1 }))
      .rejects.toMatchObject({ kind: "projectionVersionConflict", detail: { currentVersion: 2 } });
    await expect(saveScenario(sara.client, { idempotencyKey: randomUUID(), ...write, name: "Mudanza larga" })).rejects.toMatchObject({ kind: "projectionNameTaken" });
    const twice = adjustment(2, { kind: "expense_monthly", startsOn: today, ruleId: gym, label: null, amount: { kind: "fixed", amount: 90_000n }, endsOn: null,
      installments: null, shareFirstMemberBp: null });
    await expect(saveScenario(sara.client, { idempotencyKey: randomUUID(), ...write, name: "Doble",
      adjustments: [{ ...adjustments[1]!, position: 1 }, twice] })).rejects.toMatchObject({ kind: "projectionOverlap", detail: { adjustmentId: twice.id } });

    expect(await deleteScenario(sara.client, { idempotencyKey: randomUUID(), scenarioId: created.scenarioId, expectedVersion: 2 }))
      .toEqual({ status: "ok", scenarioId: created.scenarioId });
    await expect(projectionRead(sara.client, { context: "me", scenarioIds: [created.scenarioId] })).rejects.toMatchObject({ kind: "projectionScenarioNotFound" });
  }, CASE_TIMEOUT);

  it("E10 · la recurrencia borrada y el bien archivado: el ajuste queda «sin efecto», el escenario sigue y se puede guardar sin tocarlo", async () => {
    const { sara } = await fixtures.accounts();
    const next = nextMonthFirst();
    await account(sara.client, "Ahorros", 1_000_000n);
    const gym = await rule(sara.client, fixedExpense("Gimnasio", 100_000n), { start: next });
    const car = await createNetWorthItem(sara.client, { idempotencyKey: randomUUID(), context: "me", itemClass: "asset", itemType: "vehicle", name: "Carro",
      availability: null, maturityDate: null, firstSnapshot: { amountMinor: minor(20_000_000n), asOfDate: day(0) } });
    const adjustments = [
      adjustment(1, { kind: "expense_monthly", startsOn: next, ruleId: gym, label: null, amount: { kind: "fixed", amount: 0n }, endsOn: null, installments: null,
        shareFirstMemberBp: null }),
      adjustment(2, { kind: "asset_value", startsOn: next, itemId: car.itemId, label: null, amount: 18_000_000n, rateEaMillionths: null }),
    ];
    const saved = await saveScenario(sara.client, { idempotencyKey: randomUUID(), context: "me", name: "Sin gimnasio", horizonMonths: 12, adjustments });
    const preview = (await rpc(sara.client, "recurring_end_preview", { p_rule_id: gym, p_mode: "delete" })) as { expected: unknown };
    await rpc(sara.client, "delete_recurring_rule", { p_idempotency_key: randomUUID(), p_rule_id: gym, p_expected_version: 1, p_expected_cancellations: preview.expected });
    await archiveNetWorthItem(sara.client, { idempotencyKey: randomUUID(), itemId: car.itemId, expectedVersion: car.version });

    const read = await projectionOverview(sara.client, { context: "me", scenarioIds: [saved.scenarioId] });
    expect(read.comparison.scenarios[0]!.projection.adjustments.map((a) => a.status)).toEqual(["no_effect", "no_effect"]);
    expect(await saveScenario(sara.client, { idempotencyKey: randomUUID(), context: "me", name: "Sin gimnasio", horizonMonths: 24, adjustments,
      scenarioId: saved.scenarioId, expectedVersion: 1 })).toMatchObject({ version: 2 });
  }, CASE_TIMEOUT);

  it("dos sesiones crean a la vez el undécimo: una entra y la otra recibe el tope", async () => {
    const { sara } = await fixtures.accounts();
    const create = (name: string) => saveScenario(sara.client, { idempotencyKey: randomUUID(), context: "me", name, horizonMonths: 12, adjustments: [] });
    for (let i = 1; i <= 9; i++) await create(`Escenario ${i}`);
    const settled = await Promise.allSettled([create("Décimo A"), create("Décimo B")]);
    expect(settled.map((s) => s.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(settled.find((s) => s.status === "rejected")).toMatchObject({ reason: { kind: "projectionScenarioLimit" } });
    expect(runnerSql(`select count(*) from juntia_data.projection_scenarios where owner_user_id='${sara.id}'`)).toBe("10");
  }, CASE_TIMEOUT);

  it("V4 · la llamada directa con una sesión real: lo ajeno como lo inexistente y la tabla sin escritura, sin dejar rastro", async () => {
    const p = await fixtures.couple();
    const next = nextMonthFirst();
    const his = await rule(p.tomas.client, fixedExpense("Privada de Tomás", 100_000n), { start: next });
    const hisScenario = await saveScenario(p.tomas.client, { idempotencyKey: randomUUID(), context: "me", name: "De Tomás", horizonMonths: 12, adjustments: [] });
    const before = footprint([p.sara.id, p.tomas.id]);
    const direct = async (name: string, args: Record<string, unknown>) => (await p.sara.client.rpc(name, { p_idempotency_key: randomUUID(), ...args })).error;
    for (const ruleId of [his, randomUUID()]) {
      const id = randomUUID();
      expect(await direct("projection_save_scenario", { p_context: "me", p_name: "Ajeno", p_horizon_months: 12,
        p_adjustments: [{ id, position: 1, kind: "expense_monthly", rule_id: ruleId, amount_minor: "0", starts_on: next }] }))
        .toMatchObject({ code: "JT925", details: id });
    }
    expect(await direct("projection_delete_scenario", { p_scenario_id: hisScenario.scenarioId, p_expected_version: 1 })).toMatchObject({ code: "JT921" });
    expect(await direct("projection_set_asset_mark", { p_rule_id: his })).toMatchObject({ code: "JT925" });
    const table = await p.sara.client.schema("juntia_data" as never).from("projection_scenarios")
      .insert({ owner_user_id: p.sara.id, name: "Directo", horizon_months: 12, created_by: p.sara.id, updated_by: p.sara.id });
    expect(table.error).not.toBeNull();
    expect(footprint([p.sara.id, p.tomas.id])).toBe(before);
  }, CASE_TIMEOUT);
});

describe("012 · 60 meses y coherencia (R4; F188-01)", () => {
  it("una recurrencia diaria a 60 meses: la expansión es acotada y llega completa en un tiempo razonable", async () => {
    const { sara } = await fixtures.accounts();
    await account(sara.client, "Ahorros", 1_000_000n);
    const daily = await rule(sara.client, fixedExpense("Café", 5_000n), { unit: "day", start: day(0) });
    const started = performance.now();
    const read = await projectionOverview(sara.client, { context: "me", horizonMonths: 60 });
    const elapsed = performance.now() - started;
    console.info(`012 · 60 meses con una recurrencia diaria: ${Math.round(elapsed)} ms`);
    expect(read.comparison.base.months).toHaveLength(61);
    expect(read.read.input.occurrences.filter((o) => o.ruleId === daily).length).toBeGreaterThan(1_800);
    expect(elapsed).toBeLessThan(20_000);
  }, CASE_TIMEOUT);

  it("R4 · una consulta de 3 o 12 meses no expande 60: las instancias llegan solo hasta el horizonte efectivo (F197-01)", async () => {
    const { sara } = await fixtures.accounts();
    const next = nextMonthFirst();
    const monthly = await rule(sara.client, fixedExpense("Gimnasio", 100_000n), { start: next });
    const short = await saveScenario(sara.client, { idempotencyKey: randomUUID(), context: "me", name: "Corto", horizonMonths: 3, adjustments: [] });
    const read = async (o: { horizonMonths?: number; scenarioIds?: string[] }) => {
      const r = await projectionRead(sara.client, { context: "me", ...o });
      return [r.horizonMonths, r.input.occurrences.filter((x) => x.ruleId === monthly).length];
    };
    // Una instancia el día 1 de cada mes desde el siguiente: tantas como meses de horizonte.
    expect(await read({ horizonMonths: 3 })).toEqual([3, 3]);
    expect(await read({})).toEqual([12, 12]);
    expect(await read({ horizonMonths: 24, scenarioIds: [short.scenarioId] })).toEqual([3, 3]);
    expect(await read({ horizonMonths: 60 })).toEqual([60, 60]);
  }, CASE_TIMEOUT);

  it("una edición real de una recurrencia compartida entre dos lecturas: cada instancia conserva el importe y el reparto de SU versión", async () => {
    const p = await fixtures.couple();
    const today = day(0);
    const parts = (total: bigint, sara: bigint) => ({ [p.sara.id]: text(sara), [p.tomas.id]: text(total - sara) });
    const ruleId = await rule(p.sara.client, { ...fixedExpense("Internet", 100_000n), payer_user_id: p.sara.id, split_mode: "equal", parts: parts(100_000n, 50_000n) },
      { context: "us", unit: "day", start: day(-3) });
    const first = await projectionRead(p.tomas.client, { context: "us", horizonMonths: 1 });
    expect(new Set(first.input.occurrences.filter((o) => o.ruleId === ruleId).map((o) => o.versionNo))).toEqual(new Set([1]));
    await rpc(p.sara.client, "update_recurring_rule", { p_idempotency_key: randomUUID(), p_rule_id: ruleId, p_expected_version: 1,
      p_changes: { amount_minor: text(140_000n), split_mode: "percent", split_percents: [70, 30], parts: parts(140_000n, 98_000n) } });
    const after = await projectionOverview(p.tomas.client, { context: "us", horizonMonths: 1 });
    for (const o of after.read.input.occurrences.filter((x) => x.ruleId === ruleId)) {
      const v = after.read.input.versions.find((x) => x.ruleId === ruleId && x.versionNo === o.versionNo)!;
      expect(o.amount).toEqual({ kind: "fixed", amount: o.plannedDate <= today ? 100_000n : 140_000n });
      expect(v.splitMode).toBe(o.plannedDate <= today ? "equal" : "percent");
    }
    // Las partes del mes siguiente, sobre la versión nueva: 70 % de Sara y 30 % de Tomás, que suman el total.
    const line = after.comparison.base.months[1]!.lines.find((l) => l.ref === ruleId)!;
    expect(line.parts?.map((x) => x.amount)).toEqual([{ kind: "fixed", amount: 98_000n }, { kind: "fixed", amount: 42_000n }]);
  }, CASE_TIMEOUT);
});
