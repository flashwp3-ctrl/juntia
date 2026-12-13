// 011 · T012 · Flujo y liquidez por el adaptador del servidor (src/lib/db/cash-flow.ts) contra la base real (ADR-024;
// FR-010 a FR-064, FR-095 a FR-097; R2 a R4; F188-01 a F188-03; F178-02). Un mes con movimientos reales, recurrencias de
// las tres formas, un crédito con recurrencia vinculada y otro sin ella, un abono y aportes; el vínculo meta–cuenta
// (vincular, cambiar, quitar) y el gasto esencial (declarar, confirmar sin cambio, conflicto); la llamada directa que la
// base rechaza sin escribir (V4); F11 sobre la lectura real; la coherencia con una edición real entre dos lecturas
// (F188-01, F2b); la condición de un ingreso condicional; las carreras bajo el bloqueo de la meta y bajo la clave
// consultiva del gasto esencial; y la respuesta perdida de vincular y de declarar (F178-02). Todo ficticio.
//
// La base corre con su «hoy» real: las fechas son relativas a hoy y las cifras que dependen de él se comparan con lo que
// la propia lectura devuelve, no con las del contrato, que ya cubren las pruebas de dominio (T004).
// El recorrido F178-02 se prueba desde el adaptador, que es lo que llamará la Server Action del PR B con la clave que la
// acción genera una vez por intención; aquí la clave nace en la prueba y el reintento la reutiliza.
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { occurrenceViewerPart } from "../../src/domain/cash-flow";
import { createCredit, recordCreditEvent } from "../../src/lib/db/credits";
import {
  cashFlowOverview, cashFlowRead, declareEssentialExpense, linkGoalToAccount, unlinkGoalFromAccount,
} from "../../src/lib/db/cash-flow";
import { createNetWorthItem, recordNetWorthSnapshots } from "../../src/lib/db/net-worth";
import { P4_CREDIT } from "../fixtures/net-worth/cases";
import { rpc, setupCoupleFixtures } from "./support/couple";
import { raceUnderLock } from "./support/locked-race";
import { runnerSql } from "./support/sql";

const CASE_TIMEOUT = 120_000;
const fixtures = setupCoupleFixtures();
const minor = (pesos: bigint) => pesos * 100n;
const text = (pesos: bigint) => minor(pesos).toString();
/** Una fecha civil de Bogotá, `days` días después de hoy (negativo: antes). */
const day = (days: number) => runnerSql(`select ((now() at time zone 'America/Bogota')::date+${days})::text`);
/** El mes de una fecha y el siguiente, 'YYYY-MM'. */
const monthOf = (date: string) => date.slice(0, 7);
const nextMonthFirst = () => runnerSql(`select (date_trunc('month',(now() at time zone 'America/Bogota'))+interval '1 month')::date::text`);
const footprint = (ids: readonly string[]) => runnerSql(`select jsonb_build_object(
  'links',(select coalesce(jsonb_agg(l order by goal_id),'[]') from juntia_data.goal_account_links l where created_by in(${ids.map((x) => `'${x}'`).join(",")})),
  'essential',(select count(*) from juntia_data.essential_expense_declarations where author_user_id in(${ids.map((x) => `'${x}'`).join(",")})),
  'audit',(select count(*) from juntia_data.audit_events where actor_user_id in(${ids.map((x) => `'${x}'`).join(",")})),
  'keys',(select count(*) from juntia_data.idempotency_records where actor_user_id in(${ids.map((x) => `'${x}'`).join(",")})))::text`);

async function goal(c: SupabaseClient, context: "me" | "us", name: string) {
  return ((await rpc(c, "create_goal", { p_idempotency_key: randomUUID(), p_context: context, p_name: name, p_goal_type: "other",
    p_target_minor: text(10_000_000n), p_target_month: null })) as { id: string }).id;
}
async function contribute(c: SupabaseClient, goalId: string, pesos: bigint, date: string) {
  return rpc(c, "contribute_to_goal", { p_idempotency_key: randomUUID(), p_goal_id: goalId, p_amount_minor: text(pesos), p_entry_date: date, p_funding_mode: "reserved" });
}
async function account(c: SupabaseClient, context: "me" | "us", name: string, pesos: bigint, date: string, itemType: "savings" | "cdt" = "savings") {
  return createNetWorthItem(c, {
    idempotencyKey: randomUUID(), context, itemClass: "account", itemType, name, availability: itemType === "cdt" ? "term" : "on_demand",
    maturityDate: null, firstSnapshot: { amountMinor: minor(pesos), asOfDate: date },
  });
}
type RuleOpts = { kind?: "expense" | "income"; context?: "me" | "us"; unit?: "day" | "month"; start: string; count?: number | null; end?: string | null };
async function rule(c: SupabaseClient, version: Record<string, unknown>, o: RuleOpts) {
  const unit = o.unit ?? "day";
  return ((await rpc(c, "create_recurring_rule", { p_idempotency_key: randomUUID(), p_kind: o.kind ?? "expense", p_context: o.context ?? "me",
    p_goal_id: null, p_unit: unit, p_interval: 1, p_start_date: o.start, p_day: unit === "month" ? { ref_day: Number(o.start.slice(8, 10)) } : null,
    p_end_date: o.end ?? null, p_occurrence_count: o.count ?? null, p_version: version })) as { rule_id: string }).rule_id;
}
const credit = (name: string, recurringRuleId: string | null = null) => ({
  name, startKind: P4_CREDIT.startKind, startDate: P4_CREDIT.startDate, principalMinor: minor(P4_CREDIT.principal),
  rateEaMillionths: P4_CREDIT.rateEaMillionths, installmentMinor: minor(P4_CREDIT.installment), termMonths: P4_CREDIT.termMonths,
  firstDueDate: P4_CREDIT.firstDueDate, payDay: P4_CREDIT.payDay, recurringRuleId,
});
/** La RPC pública tal cual, para las carreras (sin la validación previa del adaptador). */
const directRpc = (c: SupabaseClient, name: string, args: Record<string, unknown>) => async () => {
  const { data, error } = await c.rpc(name, { p_idempotency_key: randomUUID(), ...args });
  if (error) throw error;
  return data;
};

describe("011 · un mes completo en Yo (FR-010 a FR-018, FR-030 a FR-034)", () => {
  it("movimientos, tres formas de recurrencia, créditos con y sin recurrencia, un abono y un aporte: cada cifra por separado", async () => {
    const { sara } = await fixtures.accounts();
    const today = day(0), month = monthOf(today);
    await rpc(sara.client, "create_transaction", { p_idempotency_key: randomUUID(), p_type: "income", p_amount_minor: text(4_000_000n), p_category_id: "income",
      p_transaction_date: today, p_description: "Salario" });
    await rpc(sara.client, "create_transaction", { p_idempotency_key: randomUUID(), p_type: "expense", p_amount_minor: text(250_000n), p_category_id: "market",
      p_transaction_date: today, p_description: "Mercado" });
    // Las tres formas, en el mes siguiente (siempre futuro y dentro del horizonte).
    const next = nextMonthFirst();
    const fixed = await rule(sara.client, { name: "Gimnasio", amount_kind: "fixed", amount_minor: text(120_000n), category_id: "entertainment" }, { start: next, count: 1 });
    const range = await rule(sara.client, { name: "Clases dadas", amount_kind: "range", amount_min_minor: text(100_000n), amount_max_minor: text(300_000n),
      income_type: "extraordinary", certainty: "estimated" }, { kind: "income", start: next, count: 1 });
    const conditional = await rule(sara.client, { name: "Bono", amount_kind: "unknown", income_type: "extraordinary", certainty: "conditional",
      condition_text: "Si cierran el proyecto" }, { kind: "income", start: next, count: 1 });
    // Un crédito con recurrencia vinculada (su cuota NO es un compromiso con fin: R4) y otro sin ella, con un abono hoy.
    const installmentRule = await rule(sara.client, { name: "Cuota hipoteca", amount_kind: "fixed", amount_minor: minor(P4_CREDIT.installment).toString(),
      category_id: "services" }, { unit: "month", start: next, count: 12 });
    const linked = await createCredit(sara.client, { idempotencyKey: randomUUID(), context: "me", ...credit("Hipoteca", installmentRule) });
    const loose = await createCredit(sara.client, { idempotencyKey: randomUUID(), context: "me", ...credit("Libre inversión") });
    await recordCreditEvent(sara.client, { idempotencyKey: randomUUID(), creditId: loose.creditId, expectedVersion: 1,
      event: { kind: "prepayment", effectiveDate: today, amountMinor: minor(500_000n), mode: "term" } });
    const g = await goal(sara.client, "me", "Viaje");
    await contribute(sara.client, g, 200_000n, today);
    // F191-01: la meta vinculada se identifica por su nombre y su estado; un movimiento con fecha futura (el mes siguiente)
    // conserva su concepto y su categoría.
    const savings = await account(sara.client, "me", "Ahorros", 1_000_000n, today);
    await linkGoalToAccount(sara.client, { idempotencyKey: randomUUID(), goalId: g, itemId: savings.itemId, expectedVersion: null });
    await rpc(sara.client, "create_transaction", { p_idempotency_key: randomUUID(), p_type: "expense", p_amount_minor: text(80_000n), p_category_id: "other",
      p_transaction_date: next, p_description: "Matrícula anticipada" });

    const current = await cashFlowOverview(sara.client, { context: "me", month });
    expect(current.input.today).toBe(today);
    expect(current.flow.month.kind).toBe("current");
    const real = current.flow.month.real!;
    expect(real.prepayments.items).toEqual([expect.objectContaining({ creditId: loose.creditId, amount: 500_000n, date: today })]);
    // TS-M1 del #191: cada cifra de lo real, por separado. El abono NO entra en «salió»; el aporte va aparte.
    expect(real.income).toBe(4_000_000n);
    expect(real.expenses).toBe(250_000n);
    expect(real.difference).toEqual({ direction: "incomeOver", amount: 3_750_000n });
    expect(real.contributions.total).toBe(200_000n);
    expect(real.contributions.items).toEqual([expect.objectContaining({ goalId: g, amount: 200_000n })]);
    expect(real.prepayments.total).toBe(500_000n);
    // F191-01 · lo descriptivo de cada movimiento registrado: el concepto y la categoría; en Yo, sin pagador ni reparto.
    expect(current.input.movements.map((m) => [m.type, m.description, m.categoryId, m.payer, m.splitMode, m.splitPercents]).sort())
      .toEqual([["expense", "Mercado", "market", null, null, null], ["income", "Salario", "income", null, null, null]]);
    // La meta vinculada, con su nombre y su estado, y su vínculo; la foto de la cuenta, con su autor.
    expect(current.input.goals.map((x) => [x.id, x.name, x.status])).toEqual([[g, "Viaje", "active"]]);
    expect(current.input.links).toEqual([expect.objectContaining({ goalId: g, itemId: savings.itemId })]);
    expect(current.input.accounts.find((x) => x.id === savings.itemId)?.snapshots.map((s) => s.author)).toEqual(["me"]);
    expect(current.input.credits.map((x) => x.id).sort()).toEqual([linked.creditId, loose.creditId].sort());
    // R4: la recurrencia del crédito no entra como compromiso con fin.
    expect(current.input.commitments.map((x) => x.rule.ruleId)).not.toContain(installmentRule);
    // DEC-R17: ninguna clave de la respuesta suma lo real con lo previsto ni infiere un disponible.
    expect(JSON.stringify(current.flow, (_k, v: unknown) => (typeof v === "bigint" ? v.toString() : v))).not.toMatch(/available|disponible|margin|accumulated|combined/i);

    const future = await cashFlowOverview(sara.client, { context: "me", month: monthOf(next) });
    expect(future.flow.month.kind).toBe("future");
    expect(future.flow.month.real).toBeNull();
    // F191-01 · lo registrado con fecha futura viaja con su concepto (11·1c: «lo registrado con fecha de ese mes»).
    expect(future.input.movements.map((m) => [m.date, m.amount, m.description, m.categoryId])).toEqual([[next, 80_000n, "Matrícula anticipada", "other"]]);
    // La frecuencia y la categoría de cada versión («Anual», «mensual, el día 10»), de la regla y de su versión exacta.
    const versionOf = (ruleId: string) => future.input.versions.find((x) => x.ruleId === ruleId)!;
    expect(versionOf(fixed)).toMatchObject({ categoryId: "entertainment", unit: "day", interval: 1, refDay: null, weekday: null, semimonthDays: null });
    expect(versionOf(installmentRule)).toMatchObject({ categoryId: "services", unit: "month", interval: 1, refDay: Number(next.slice(8, 10)) });
    const byRule = new Map(future.input.occurrences.map((o) => [o.ruleId, o]));
    expect(byRule.get(fixed)?.amount).toEqual({ kind: "fixed", amount: 120_000n });
    expect(byRule.get(range)?.amount).toEqual({ kind: "range", min: 100_000n, max: 300_000n });
    expect(byRule.get(conditional)?.amount).toEqual({ kind: "unknown" });
    // La condición sale de la versión EXACTA de la instancia.
    const v = future.input.versions.find((x) => x.ruleId === conditional && x.versionNo === byRule.get(conditional)!.versionNo);
    expect(v?.conditionText).toBe("Si cierran el proyecto");
    expect(future.flow.month.forecast!.income!.conditional.map((x) => x.conditionText)).toEqual(["Si cierran el proyecto"]);
    // TS-M1: los totales de lo previsto. Entra: ningún fijo, el rango de las clases; el condicional, listado sin sumar.
    const fc = future.flow.month.forecast!;
    expect(fc.income).toMatchObject({ fixed: null, range: { min: 100_000n, max: 300_000n } });
    // Sale: el gimnasio y la cuota del crédito VINCULADO, que viene de su recurrencia (una sola fuente, A1).
    expect(fc.expenses).toMatchObject({ fixed: 120_000n + P4_CREDIT.installment, range: null });
    // «Según la tabla del crédito»: solo el crédito LIBRE; el vinculado nunca aporta su tabla.
    expect(fc.tableInstallments.items.map((x) => x.creditId)).toEqual([loose.creditId]);
    expect(fc.tableInstallments.total).toBe(fc.tableInstallments.items[0]!.amount);
  }, CASE_TIMEOUT);

  it("F11 sobre la lectura real: cada compromiso con fin se lee POR REGLA y su última instancia es la última de la proyección", async () => {
    const { sara } = await fixtures.accounts();
    const next = nextMonthFirst();
    const counted = await rule(sara.client, { name: "Curso", amount_kind: "fixed", amount_minor: text(90_000n), category_id: "other" },
      { unit: "month", start: next, count: 6 });
    const endAt = runnerSql(`select ('${next}'::date+interval '2 months'+interval '27 days')::date::text`);
    const dated = await rule(sara.client, { name: "Seguro", amount_kind: "fixed", amount_minor: text(45_000n), category_id: "services" },
      { unit: "month", start: next, end: endAt });
    const open = await rule(sara.client, { name: "Internet", amount_kind: "fixed", amount_minor: text(80_000n), category_id: "services" },
      { unit: "month", start: next });
    // Una regla de 4 cuotas con la 2 y la 4 omitidas (resueltas): C-15 solo trae las sin resolver y, además, la ÚLTIMA de la
    // proyección aunque esté resuelta (DB-M3 y TS-B3 del #191).
    const skipped = await rule(sara.client, { name: "Taller", amount_kind: "fixed", amount_minor: text(60_000n), category_id: "other" },
      { unit: "month", start: next, count: 4 });
    const projected = (await rpc(sara.client, "recurring_occurrences_between", { p_from: null, p_to: "infinity", p_context: "me", p_rule_id: skipped })) as
      { position: number; planned_date: string; version_no: number }[];
    for (const o of projected.filter((x) => x.position === 2 || x.position === 4)) {
      await rpc(sara.client, "skip_occurrence", { p_idempotency_key: randomUUID(), p_rule_id: skipped, p_position: o.position, p_planned_date: o.planned_date, p_version_no: o.version_no });
    }
    const read = await cashFlowRead(sara.client, { context: "me", month: monthOf(next) });
    const of = (id: string) => read.commitments.find((x) => x.rule.ruleId === id);
    expect(of(skipped)!.occurrences.map((o) => [o.position, o.state])).toEqual([[1, "forecast"], [3, "forecast"], [4, "skipped"]]);
    expect(of(open)).toBeUndefined();
    expect(of(counted)!.occurrences.map((o) => o.position)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(of(dated)!.occurrences.map((o) => o.position)).toEqual([1, 2, 3]);
    // La misma proyección por regla, leída aparte con p_rule_id y p_to igual a la última cuota: casan al peso.
    for (const id of [counted, dated]) {
      const last = of(id)!.occurrences.at(-1)!;
      const direct = (await rpc(sara.client, "recurring_occurrences_between", { p_from: null, p_to: last.plannedDate, p_context: "me", p_rule_id: id })) as { position: number; planned_date: string }[];
      expect(direct.map((x) => x.position)).toEqual(of(id)!.occurrences.map((o) => o.position));
      expect(direct.at(-1)!.planned_date).toBe(last.plannedDate);
    }
    const lines = (await cashFlowOverview(sara.client, { context: "me", month: monthOf(next) })).flow.commitments;
    expect(lines.map((l) => l.ruleId).sort()).toEqual([counted, dated, skipped].sort());
    expect(lines.find((l) => l.ruleId === skipped)).toMatchObject({ remainingCount: 2, remaining: { fixed: 120_000n, range: null }, last: { position: 4 } });
    for (const l of lines.filter((x) => x.ruleId !== skipped)) expect(l.last).toEqual({ position: of(l.ruleId)!.occurrences.at(-1)!.position, plannedDate: of(l.ruleId)!.occurrences.at(-1)!.plannedDate });
    // Sin total: cada línea trae exactamente sus campos, y ninguno suma entre compromisos.
    for (const l of lines) {
      expect(Object.keys(l).sort()).toEqual(["context", "last", "name", "occurrenceCount", "pastUnresolved", "remaining", "remainingCount", "ruleId"]);
    }
    // DB-B4: el nombre sale de la versión de la última instancia.
    expect(lines.find((l) => l.ruleId === counted)?.name).toBe("Curso");
  }, CASE_TIMEOUT);
});

describe("011 · vínculo meta–cuenta (C-9; FR-050 a FR-053)", () => {
  it("vincular, cambiar y quitar: la versión sube de uno en uno y la fila se conserva; la liquidez separa lo apartado", async () => {
    const { sara } = await fixtures.accounts();
    const today = day(0), month = monthOf(today);
    const g = await goal(sara.client, "me", "Fondo");
    await contribute(sara.client, g, 300_000n, today);
    const a = await account(sara.client, "me", "Ahorros", 1_000_000n, today);
    const b = await account(sara.client, "me", "Bolsillo", 400_000n, today);
    expect(await linkGoalToAccount(sara.client, { idempotencyKey: randomUUID(), goalId: g, itemId: a.itemId, expectedVersion: null }))
      .toMatchObject({ status: "ok", goalId: g, itemId: a.itemId, version: 1 });
    const linked = await cashFlowOverview(sara.client, { context: "me", month });
    expect(linked.input.links).toEqual([{ goalId: g, itemId: a.itemId, version: 1 }]);
    expect(await linkGoalToAccount(sara.client, { idempotencyKey: randomUUID(), goalId: g, itemId: b.itemId, expectedVersion: 1 })).toMatchObject({ version: 2, itemId: b.itemId });
    await expect(linkGoalToAccount(sara.client, { idempotencyKey: randomUUID(), goalId: g, itemId: a.itemId, expectedVersion: 1 }))
      .rejects.toMatchObject({ kind: "cashFlowLinkConflict", detail: { currentVersion: 2 } });
    expect(await unlinkGoalFromAccount(sara.client, { idempotencyKey: randomUUID(), goalId: g, expectedVersion: 2 })).toMatchObject({ version: 3, itemId: null });
    expect((await cashFlowRead(sara.client, { context: "me", month })).links).toEqual([{ goalId: g, itemId: null, version: 3 }]);
    expect(runnerSql(`select count(*) from juntia_data.goal_account_links where goal_id='${g}'`)).toBe("1");
  }, CASE_TIMEOUT);

  it("V4 · la llamada directa con una sesión real: meta ajena, cuenta ajena y escritura en la tabla, rechazadas sin escribir", async () => {
    const p = await fixtures.couple();
    const today = day(0);
    const mine = await goal(p.sara.client, "me", "Privada de Sara");
    const hisAccount = await account(p.tomas.client, "me", "Ahorros de Tomás", 100_000n, today);
    const hisGoal = await goal(p.tomas.client, "me", "Privada de Tomás");
    const before = footprint([p.sara.id, p.tomas.id]);
    const direct = async (name: string, args: Record<string, unknown>) => (await p.sara.client.rpc(name, { p_idempotency_key: randomUUID(), ...args })).error;
    expect(await direct("link_goal_to_account", { p_goal_id: hisGoal, p_item_id: hisAccount.itemId })).toMatchObject({ code: "JT901" });
    expect(await direct("link_goal_to_account", { p_goal_id: mine, p_item_id: hisAccount.itemId })).toMatchObject({ code: "JT902" });
    expect(await direct("link_goal_to_account", { p_goal_id: mine, p_item_id: randomUUID() })).toMatchObject({ code: "JT902" });
    const table = await p.sara.client.schema("juntia_data" as never).from("goal_account_links").insert({ goal_id: mine, item_id: null, created_by: p.sara.id, updated_by: p.sara.id });
    expect(table.error).not.toBeNull();
    expect(footprint([p.sara.id, p.tomas.id])).toBe(before);
  }, CASE_TIMEOUT);

  it("TS-B2 · un elemento visible que no es una cuenta activa (un inmueble, una archivada) da LinkNotAllowed, no AccountNotFound", async () => {
    const { sara } = await fixtures.accounts();
    const g = await goal(sara.client, "me", "Fondo");
    const home = await createNetWorthItem(sara.client, { idempotencyKey: randomUUID(), context: "me", itemClass: "asset", itemType: "home", name: "Casa",
      availability: null, maturityDate: null, firstSnapshot: null });
    await expect(linkGoalToAccount(sara.client, { idempotencyKey: randomUUID(), goalId: g, itemId: home.itemId, expectedVersion: null }))
      .rejects.toMatchObject({ kind: "cashFlowLinkNotAllowed" });
    expect((await sara.client.rpc("link_goal_to_account", { p_idempotency_key: randomUUID(), p_goal_id: g, p_item_id: home.itemId })).error).toMatchObject({ code: "JT906" });
    await expect(linkGoalToAccount(sara.client, { idempotencyKey: randomUUID(), goalId: g, itemId: randomUUID(), expectedVersion: null }))
      .rejects.toMatchObject({ kind: "cashFlowAccountNotFound" });
  }, CASE_TIMEOUT);

  it("carrera bajo el bloqueo de la meta: dos vínculos con la misma versión vista; el segundo recibe el conflicto con la versión 1", async () => {
    const p = await fixtures.couple();
    const today = day(0);
    const g = await goal(p.sara.client, "us", "Casa");
    const a = await account(p.sara.client, "us", "Ahorros de los dos", 500_000n, today);
    const b = await account(p.tomas.client, "us", "CDT de los dos", 900_000n, today, "cdt");
    const settled = await raceUnderLock({ row: "savings_goals", id: g },
      { name: "link_goal_to_account", wait: { row: "savings_goals" }, run: directRpc(p.sara.client, "link_goal_to_account", { p_goal_id: g, p_item_id: a.itemId, p_expected_version: null }) },
      { name: "link_goal_to_account", wait: { row: "savings_goals" }, run: directRpc(p.tomas.client, "link_goal_to_account", { p_goal_id: g, p_item_id: b.itemId, p_expected_version: null }) });
    expect(settled[0].status, JSON.stringify(settled[0])).toBe("fulfilled");
    expect(settled[1]).toMatchObject({ status: "rejected", reason: { code: "JT903", details: "1" } });
    expect(runnerSql(`select item_id||':'||version from juntia_data.goal_account_links where goal_id='${g}'`)).toBe(`${a.itemId}:1`);
  }, CASE_TIMEOUT);
});

describe("011 · gasto esencial (C-12; FR-060 a FR-064, FR-074)", () => {
  it("declarar, confirmar sin cambio y el conflicto: la vigente es siempre la última, y la cobertura usa la vigente", async () => {
    const p = await fixtures.couple();
    const today = day(0), month = monthOf(today);
    const first = await declareEssentialExpense(p.sara.client, { idempotencyKey: randomUUID(), context: "us", amountMinor: minor(3_000_000n), expectedCurrentId: null });
    expect(first).toMatchObject({ status: "ok", context: "us", amountMinor: minor(3_000_000n), declaredOn: today });
    // F191-01 (FR-061, FR-074): Sara declaró la vigente de Nosotros; ella la lee como «me» y Tomás como «partner».
    for (const [who, c, author] of [["Sara", p.sara.client, "me"], ["Tomás", p.tomas.client, "partner"]] as const) {
      expect((await cashFlowRead(c, { context: "us", month })).essential.map((d) => [d.id, d.author]), who).toEqual([[first.declarationId, author]]);
    }
    const same = await declareEssentialExpense(p.tomas.client, { idempotencyKey: randomUUID(), context: "us", amountMinor: minor(3_000_000n), expectedCurrentId: first.declarationId });
    await expect(declareEssentialExpense(p.sara.client, { idempotencyKey: randomUUID(), context: "us", amountMinor: minor(3_200_000n), expectedCurrentId: first.declarationId }))
      .rejects.toMatchObject({ kind: "cashFlowEssentialConflict", detail: { currentDeclarationId: same.declarationId } });
    const read = await cashFlowRead(p.tomas.client, { context: "us", month });
    expect(read.essential).toEqual([expect.objectContaining({ id: same.declarationId, amount: 3_000_000n, context: "us", author: "me" })]);
    expect((await cashFlowRead(p.sara.client, { context: "us", month })).essential.map((d) => d.author)).toEqual(["partner"]);
    // TS-B5: con una meta de emergencia de Nosotros, la cobertura teórica usa la vigente (la confirmación de Tomás).
    const emergency = ((await rpc(p.sara.client, "create_goal", { p_idempotency_key: randomUUID(), p_context: "us", p_name: "Emergencias",
      p_goal_type: "emergency", p_target_minor: text(10_000_000n), p_target_month: null })) as { id: string }).id;
    await contribute(p.sara.client, emergency, 4_500_000n, today);
    const covered = (await cashFlowOverview(p.tomas.client, { context: "us", month })).flow.coverage;
    expect(covered).toMatchObject({ status: "theoretical", tenths: 15n, emergencyBalance: 4_500_000n, essential: { id: same.declarationId, amount: 3_000_000n } });
    // DB-B3: una fecha anterior a la de la vigente se rechaza (en el adaptador y en la base, JT904 declaredOn).
    await expect(declareEssentialExpense(p.sara.client, { idempotencyKey: randomUUID(), context: "us", amountMinor: minor(3_100_000n),
      expectedCurrentId: same.declarationId, declaredOn: day(-1) })).rejects.toMatchObject({ kind: "cashFlowInvalid" });
    expect((await p.sara.client.rpc("declare_essential_expense", { p_idempotency_key: randomUUID(), p_context: "us", p_amount_minor: text(3_100_000n),
      p_expected_current_id: same.declarationId, p_declared_on: day(-1) })).error).toMatchObject({ code: "JT904", details: "declaredOn" });
    // En Yo de Tomás, ninguna declaración: la de Nosotros no se cuela.
    expect((await cashFlowRead(p.tomas.client, { context: "me", month })).essential).toEqual([]);
    expect(runnerSql(`select string_agg(action,',' order by occurred_at,id) from juntia_data.audit_events where entity_type='essential_expense'
      and actor_user_id in('${p.sara.id}','${p.tomas.id}')`)).toBe("create,confirm");
  }, CASE_TIMEOUT);

  // En Nosotros, lock_active_couple() ya toma la fila del grupo (for update) ANTES de la clave consultiva: la carrera se
  // ordena ahí. En Yo no hay pareja que bloquear y la serializa la clave consultiva de la persona.
  it("carrera en Nosotros, bajo la fila del grupo: dos declaraciones sin vigente vista; la segunda recibe la primera como vigente", async () => {
    const p = await fixtures.couple();
    const settled = await raceUnderLock({ row: "groups", id: p.groupId },
      { name: "declare_essential_expense", wait: { row: "groups" },
        run: directRpc(p.sara.client, "declare_essential_expense", { p_context: "us", p_amount_minor: text(2_000_000n), p_expected_current_id: null }) },
      { name: "declare_essential_expense", wait: { row: "groups" },
        run: directRpc(p.tomas.client, "declare_essential_expense", { p_context: "us", p_amount_minor: text(2_500_000n), p_expected_current_id: null }) });
    expect(settled[0].status, JSON.stringify(settled[0])).toBe("fulfilled");
    const winner = (settled[0] as PromiseFulfilledResult<{ declaration_id: string }>).value.declaration_id;
    expect(settled[1]).toMatchObject({ status: "rejected", reason: { code: "JT905", details: winner } });
    expect(runnerSql(`select count(*) from juntia_data.essential_expense_declarations where group_id='${p.groupId}'`)).toBe("1");
  }, CASE_TIMEOUT);

  it("carrera en Yo, bajo la clave consultiva de la persona: dos sesiones de Sara; la segunda recibe la primera como vigente", async () => {
    const { sara } = await fixtures.accounts();
    const key = `juntia.essential_expense:${sara.id}`;
    const settled = await raceUnderLock({ keys: [key] },
      { name: "declare_essential_expense", wait: { key },
        run: directRpc(sara.client, "declare_essential_expense", { p_context: "me", p_amount_minor: text(1_000_000n), p_expected_current_id: null }) },
      { name: "declare_essential_expense", wait: { key },
        run: directRpc(sara.client, "declare_essential_expense", { p_context: "me", p_amount_minor: text(1_100_000n), p_expected_current_id: null }) });
    expect(settled[0].status, JSON.stringify(settled[0])).toBe("fulfilled");
    const winner = (settled[0] as PromiseFulfilledResult<{ declaration_id: string }>).value.declaration_id;
    expect(settled[1]).toMatchObject({ status: "rejected", reason: { code: "JT905", details: winner } });
    expect(runnerSql(`select count(*) from juntia_data.essential_expense_declarations where owner_user_id='${sara.id}'`)).toBe("1");
  }, CASE_TIMEOUT);
});

describe("011 · escrituras sin pareja (TS-M2)", () => {
  it("declarar en Nosotros sin pareja: decide la base (coupleNotActive), no la lectura previa (cashFlowInvalid); nada se escribe", async () => {
    const { sara } = await fixtures.accounts();
    const before = footprint([sara.id]);
    await expect(declareEssentialExpense(sara.client, { idempotencyKey: randomUUID(), context: "us", amountMinor: minor(2_000_000n), expectedCurrentId: null }))
      .rejects.toMatchObject({ kind: "coupleNotActive" });
    expect(footprint([sara.id])).toBe(before);
  }, CASE_TIMEOUT);
});

describe("011 · coherencia entre lecturas (F188-01; F2b; M6)", () => {
  it("una edición real de una recurrencia compartida entre dos lecturas: cada instancia conserva el importe y el reparto de SU versión", async () => {
    const p = await fixtures.couple();
    const today = day(0);
    const parts = (total: bigint, sara: bigint) => ({ [p.sara.id]: text(sara), [p.tomas.id]: text(total - sara) });
    const ruleId = await rule(p.sara.client, { name: "Internet", amount_kind: "fixed", amount_minor: text(100_000n), category_id: "services",
      payer_user_id: p.sara.id, split_mode: "equal", parts: parts(100_000n, 50_000n) }, { context: "us", start: day(-3) });
    const first = await cashFlowRead(p.tomas.client, { context: "us", month: monthOf(today) });
    expect(new Set(first.occurrences.filter((o) => o.ruleId === ruleId).map((o) => o.versionNo))).toEqual(new Set([1]));
    // La sesión de Sara edita importe y reparto ENTRE las dos lecturas de Tomás.
    await rpc(p.sara.client, "update_recurring_rule", { p_idempotency_key: randomUUID(), p_rule_id: ruleId, p_expected_version: 1,
      p_changes: { amount_minor: text(140_000n), split_mode: "percent", split_percents: [70, 30], parts: parts(140_000n, 98_000n) } });
    const months = [monthOf(today), monthOf(nextMonthFirst())];
    for (const month of months) {
      const read = await cashFlowRead(p.tomas.client, { context: "us", month });
      for (const o of read.occurrences.filter((x) => x.ruleId === ruleId)) {
        const v = read.versions.find((x) => x.ruleId === ruleId && x.versionNo === o.versionNo)!;
        expect(v, `versión ${o.versionNo} de la posición ${o.position}`).toBeDefined();
        if (o.plannedDate <= today) {
          expect(o.versionNo).toBe(1);
          expect(o.amount).toEqual({ kind: "fixed", amount: 100_000n });
          expect(v.splitMode).toBe("equal");
          expect(occurrenceViewerPart(o, read.versions, read.members, read.viewer)).toEqual({ kind: "fixed", amount: 50_000n });
        } else {
          expect(o.versionNo).toBe(2);
          expect(o.amount).toEqual({ kind: "fixed", amount: 140_000n });
          expect(v).toMatchObject({ splitMode: "percent", splitPercents: { me: 30, partner: 70 } });
          // Tomás (30 %) sobre la versión nueva.
          expect(occurrenceViewerPart(o, read.versions, read.members, read.viewer)).toEqual({ kind: "fixed", amount: 42_000n });
        }
      }
      // La lectura casa: el cálculo no falla con CoherenceError.
      await expect(cashFlowOverview(p.tomas.client, { context: "us", month })).resolves.toBeDefined();
    }
  }, CASE_TIMEOUT);

  it("TS-B5 · «tu parte» en Yo con un gasto compartido repartido por montos (amount): sale la parte guardada de cada quien", async () => {
    const p = await fixtures.couple();
    const next = nextMonthFirst();
    const ruleId = await rule(p.sara.client, { name: "Arriendo", amount_kind: "fixed", amount_minor: text(1_000_000n), category_id: "home",
      payer_user_id: p.tomas.id, split_mode: "amount", parts: { [p.sara.id]: text(300_000n), [p.tomas.id]: text(700_000n) } },
    { context: "us", unit: "month", start: next, count: 1 });
    for (const [who, part] of [[p.sara, 300_000n], [p.tomas, 700_000n]] as const) {
      const flow = await cashFlowOverview(who.client, { context: "me", month: monthOf(next) });
      const v = flow.input.versions.find((x) => x.ruleId === ruleId)!;
      expect(v).toMatchObject({ splitMode: "amount", parts: { me: part, partner: 1_000_000n - part } });
      expect(flow.flow.month.yourShare!.forecast!.expenses).toEqual({ fixed: part, range: null });
      // Lo de Nosotros no entra en lo previsto de Yo: va solo en «tu parte».
      expect(flow.flow.month.forecast!.items.map((x) => x.ruleId)).not.toContain(ruleId);
    }
  }, CASE_TIMEOUT);

  it("M6 · una escritura entre dos lecturas: cada respuesta trae su today y sus fuentes de la misma sentencia y su propia foto vigente", async () => {
    const { sara } = await fixtures.accounts();
    const today = day(0), month = monthOf(today);
    const a = await account(sara.client, "me", "Ahorros", 700_000n, day(-5));
    // DB-B5: en una misma respuesta, el today de Flujo es el de net_worth_screen: las fuentes salen de la misma sentencia.
    const raw = (await sara.client.rpc("cash_flow_month", { p_context: "me", p_month: `${month}-01` })).data as { today: string; net_worth: { today: string } };
    expect(raw.net_worth.today).toBe(raw.today);
    const before = await cashFlowOverview(sara.client, { context: "me", month });
    await recordNetWorthSnapshots(sara.client, { idempotencyKey: randomUUID(), rows: [{ itemId: a.itemId, kind: "new", amountMinor: minor(820_000n), asOfDate: today }] });
    const after = await cashFlowOverview(sara.client, { context: "me", month });
    const balance = (o: typeof before) => o.flow.liquidity.groups.flatMap((g) => g.accounts).find((x) => x.id === a.itemId)?.value;
    expect(balance(before)).toBe(700_000n);
    expect(balance(after)).toBe(820_000n);
    for (const o of [before, after]) expect(o.input.accounts.every((x) => x.snapshots.length > 0)).toBe(true);
  }, CASE_TIMEOUT);

  it("la condición de un ingreso condicional sale de su versión exacta y Tomás no la lee en ningún contexto", async () => {
    const p = await fixtures.couple();
    const next = nextMonthFirst();
    const ruleId = await rule(p.sara.client, { name: "Bono", amount_kind: "unknown", income_type: "extraordinary", certainty: "conditional",
      condition_text: "Si renuevan el contrato" }, { kind: "income", start: next, count: 1 });
    const saraRead = await cashFlowRead(p.sara.client, { context: "me", month: monthOf(next) });
    expect(saraRead.versions.find((v) => v.ruleId === ruleId)?.conditionText).toBe("Si renuevan el contrato");
    for (const context of ["me", "us"] as const) {
      const raw = JSON.stringify((await p.tomas.client.rpc("cash_flow_month", { p_context: context, p_month: `${monthOf(next)}-01` })).data);
      expect(raw).not.toContain("Si renuevan el contrato");
      expect(raw).not.toContain(ruleId);
    }
  }, CASE_TIMEOUT);
});

describe("011 · idempotencia primero (F178-02)", () => {
  it("vincular con la respuesta perdida: el reintento devuelve el resultado guardado aunque la versión vista ya subió", async () => {
    const { sara } = await fixtures.accounts();
    const g = await goal(sara.client, "me", "Viaje");
    const a = await account(sara.client, "me", "Ahorros", 100_000n, day(0));
    const input = { idempotencyKey: randomUUID(), goalId: g, itemId: a.itemId, expectedVersion: null };
    await expect(linkGoalToAccount(losingFirstResponse(sara.client, "link_goal_to_account"), input)).rejects.toMatchObject({ kind: "network" });
    // La validación previa ya no pasaría (el vínculo existe con versión 1 y se vio «sin fila»): la clave manda.
    expect(await linkGoalToAccount(sara.client, input)).toMatchObject({ status: "completed", goalId: g, itemId: a.itemId, version: 1 });
    expect(runnerSql(`select version from juntia_data.goal_account_links where goal_id='${g}'`)).toBe("1");
  }, CASE_TIMEOUT);

  it("declarar con la respuesta perdida: el reintento devuelve la misma declaración aunque la «vigente vista» ya es la propia", async () => {
    const { sara } = await fixtures.accounts();
    const input = { idempotencyKey: randomUUID(), context: "me" as const, amountMinor: minor(1_800_000n), expectedCurrentId: null };
    await expect(declareEssentialExpense(losingFirstResponse(sara.client, "declare_essential_expense"), input)).rejects.toMatchObject({ kind: "network" });
    const written = runnerSql(`select id from juntia_data.essential_expense_declarations where owner_user_id='${sara.id}'`);
    const retried = await declareEssentialExpense(sara.client, input);
    expect(retried).toMatchObject({ status: "completed", declarationId: written, amountMinor: minor(1_800_000n) });
    expect(runnerSql(`select count(*) from juntia_data.essential_expense_declarations where owner_user_id='${sara.id}'`)).toBe("1");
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
