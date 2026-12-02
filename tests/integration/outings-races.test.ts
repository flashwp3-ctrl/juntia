// 006 · T016 · Concurrencia de Planes (research R9; F125-3, F125-6). Dos sesiones reales; la barrera retiene la fila de
// la pareja (`groups`), que todas las escrituras compartidas bloquean primero (R9), y suelta a los dos contendientes a la
// vez. En rojo hasta T025–T031. Importes en unidades menores; cifras hipotéticas.
import { createHash, randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { expect, it } from "vitest";
import { expense, rpc, setupCoupleFixtures } from "./support/couple";
import { raceUnderLock, type Contender } from "./support/locked-race";
import { runnerSql } from "./support/sql";
import { runnerEnv } from "./support/env";
import { seedGoal, fundedArgs, type PlanningPair } from "./support/planning";

const fixtures = setupCoupleFixtures();
const outing = async (p: PlanningPair, name = "Cartagena") =>
  (await rpc(p.sara.client, "create_outing", { p_idempotency_key: randomUUID(), p_scope: "couple", p_name: name, p_starts_on: null, p_ends_on: null,
    p_budget: null, p_outing_type: null })) as { id: string; version: number };
const shared = async (p: PlanningPair) => (await rpc(p.sara.client, "create_shared_expense", expense(p))) as { id: string };
const tagsOf = (plan: string) => Number(runnerSql(`select count(*) from juntia_data.outing_transactions where outing_id='${plan}'`));
const statusOf = (plan: string) => runnerSql(`select status from juntia_data.outings where id='${plan}'`);
const call = (who: PlanningPair["sara"], name: string, args: Record<string, unknown>): Contender =>
  ({ name, wait: { row: "groups" }, run: () => rpc(who.client, name, { p_idempotency_key: randomUUID(), ...args }) });

it.each([false, true])("cerrar frente a asociar: o cierra con la etiqueta dentro, o la asociación falla sin aplicar nada; invertir=%s", async (reverse) => {
  const p = await fixtures.couple(), plan = await outing(p), tx = await shared(p);
  const close = call(p.sara, "close_outing", { p_outing_id: plan.id, p_expected_version: 1 });
  const tag = call(p.tomas, "tag_expenses", { p_outing_id: plan.id, p_transaction_ids: [tx.id] });
  const results = await raceUnderLock({ row: "groups", id: p.groupId }, reverse ? tag : close, reverse ? close : tag);
  expect(statusOf(plan.id)).toBe("closed");
  const tagResult = results[reverse ? 0 : 1];
  if (tagResult.status === "rejected") { expect(tagResult.reason.message).toBe("outingClosed"); expect(tagsOf(plan.id)).toBe(0); }
  else expect(tagsOf(plan.id)).toBe(1);
});

it.each([false, true])("eliminar frente a asociar: nunca queda una etiqueta de un plan inexistente; invertir=%s", async (reverse) => {
  const p = await fixtures.couple(), plan = await outing(p), tx = await shared(p);
  const del = call(p.sara, "delete_outing", { p_outing_id: plan.id, p_expected_version: 1 });
  const tag = call(p.tomas, "tag_expenses", { p_outing_id: plan.id, p_transaction_ids: [tx.id] });
  await raceUnderLock({ row: "groups", id: p.groupId }, reverse ? tag : del, reverse ? del : tag);
  expect(Number(runnerSql(`select count(*) from juntia_data.outings where id='${plan.id}'`))).toBe(0);
  expect(Number(runnerSql(`select count(*) from juntia_data.outing_transactions where transaction_id='${tx.id}'`))).toBe(0);
});

it("reasignar A→B frente a B→A sobre dos gastos: sin bloqueo mutuo (planes por id)", async () => {
  const p = await fixtures.couple(), a = await outing(p, "A"), b = await outing(p, "B"), x = await shared(p), y = await shared(p);
  await rpc(p.sara.client, "tag_expenses", { p_idempotency_key: randomUUID(), p_outing_id: a.id, p_transaction_ids: [x.id] });
  await rpc(p.sara.client, "tag_expenses", { p_idempotency_key: randomUUID(), p_outing_id: b.id, p_transaction_ids: [y.id] });
  const results = await raceUnderLock({ row: "groups", id: p.groupId },
    call(p.sara, "set_expense_outing", { p_transaction_id: x.id, p_outing_id: b.id }),
    call(p.tomas, "set_expense_outing", { p_transaction_id: y.id, p_outing_id: a.id }));
  expect(results.map((r) => r.status)).toEqual(["fulfilled", "fulfilled"]);
});

it.each([false, true])("Mover a Pareja frente a cerrar el plan compartido (dueño juntia_outing_relay): el gasto nuevo queda en el plan; invertir=%s", async (reverse) => {
  const p = await fixtures.couple(), plan = await outing(p);
  const own = (await rpc(p.sara.client, "create_transaction", { p_idempotency_key: randomUUID(), p_type: "expense", p_amount_minor: "4000000",
    p_category_id: "restaurants", p_transaction_date: "2026-12-06", p_description: null })) as { id: string };
  await rpc(p.sara.client, "tag_expenses", { p_idempotency_key: randomUUID(), p_outing_id: plan.id, p_transaction_ids: [own.id] });
  const move = call(p.sara, "reclassify_to_shared", { p_transaction_id: own.id, p_expected_version: 1, p_split_mode: "equal", p_split_percents: null,
    p_parts: { [p.sara.id]: "2000000", [p.tomas.id]: "2000000" } });
  const close = call(p.tomas, "close_outing", { p_outing_id: plan.id, p_expected_version: 1 });
  const results = await raceUnderLock({ row: "groups", id: p.groupId }, reverse ? close : move, reverse ? move : close);
  expect(results.map((r) => r.status)).toEqual(["fulfilled", "fulfilled"]);
  const moved = (results[reverse ? 1 : 0] as PromiseFulfilledResult<{ shared: { id: string } }>).value;
  expect(runnerSql(`select outing_id from juntia_data.outing_transactions where transaction_id='${moved.shared.id}'`)).toBe(plan.id);
});

it("Deshacer frente a eliminar el plan privado: el Deshacer se hace y el gasto vuelve sin plan o con él, nunca a medias", async () => {
  const p = await fixtures.couple();
  const plan = (await rpc(p.sara.client, "create_outing", { p_idempotency_key: randomUUID(), p_scope: "me", p_name: "Ir al pueblo", p_starts_on: null,
    p_ends_on: null, p_budget: null, p_outing_type: null })) as { id: string };
  const own = (await rpc(p.sara.client, "create_transaction", { p_idempotency_key: randomUUID(), p_type: "expense", p_amount_minor: "8500000",
    p_category_id: "market", p_transaction_date: "2026-12-06", p_description: null })) as { id: string };
  await rpc(p.sara.client, "tag_expenses", { p_idempotency_key: randomUUID(), p_outing_id: plan.id, p_transaction_ids: [own.id] });
  const moved = (await rpc(p.sara.client, "reclassify_to_shared", { p_idempotency_key: randomUUID(), p_transaction_id: own.id, p_expected_version: 1,
    p_split_mode: "equal", p_split_percents: null, p_parts: { [p.sara.id]: "4250000", [p.tomas.id]: "4250000" } })) as { shared: { id: string } };
  const [undo, del] = await Promise.allSettled([
    rpc(p.sara.client, "undo_reclassify_to_shared", { p_idempotency_key: randomUUID(), p_shared_transaction_id: moved.shared.id, p_expected_version: 1 }),
    rpc(p.sara.client, "delete_outing", { p_idempotency_key: randomUUID(), p_outing_id: plan.id, p_expected_version: 1 }),
  ]);
  expect(undo.status).toBe("fulfilled");
  expect(del.status).toBe("fulfilled");
  const restored = (undo as PromiseFulfilledResult<{ restored_private_id: string }>).value.restored_private_id;
  expect(Number(runnerSql(`select count(*) from juntia_data.outing_transactions where transaction_id='${restored}'`))).toBe(0);
});

it("Anotar con meta y plan frente a aprobar una solicitud de la misma meta: sin bloqueo mutuo", async () => {
  const p = await fixtures.couple(), plan = await outing(p), goal = seedGoal(p).id;
  const pending = (await rpc(p.sara.client, "create_expense_with_goal", fundedArgs(p, goal))) as { id: string };
  const request = runnerSql(`select id from juntia_data.goal_usage_confirmations where transaction_id='${pending.id}'`);
  const results = await raceUnderLock({ row: "groups", id: p.groupId },
    call(p.sara, "create_expense_with_goal_in_outing", (({ p_idempotency_key: _key, ...rest }) => ({ ...rest, p_outing_id: plan.id }))(fundedArgs(p, goal))),
    call(p.tomas, "approve_usage_request", { p_request_id: request, p_expected_version: 1 }));
  for (const r of results) if (r.status === "rejected") expect(r.reason.code).not.toBe("40P01");
});

it("editar el plan con una versión vieja: versionConflict", async () => {
  const p = await fixtures.couple(), plan = await outing(p);
  await rpc(p.sara.client, "update_outing", { p_idempotency_key: randomUUID(), p_outing_id: plan.id, p_expected_version: 1, p_name: "Cartagena",
    p_starts_on: null, p_ends_on: null, p_budget: null, p_outing_type: "trip" });
  await expect(rpc(p.tomas.client, "update_outing", { p_idempotency_key: randomUUID(), p_outing_id: plan.id, p_expected_version: 1, p_name: "Otro",
    p_starts_on: null, p_ends_on: null, p_budget: null, p_outing_type: null })).rejects.toMatchObject({ code: "JT011" });
});

it("cadena concurrente: un sucesor creado y confirmado por otra sesión no tiene ningún camino a un plan cerrado", async () => {
  const p = await fixtures.couple(), plan = await outing(p);
  const own = (await rpc(p.sara.client, "create_transaction", { p_idempotency_key: randomUUID(), p_type: "expense", p_amount_minor: "4000000",
    p_category_id: "restaurants", p_transaction_date: "2026-12-06", p_description: null })) as { id: string };
  await rpc(p.sara.client, "tag_expenses", { p_idempotency_key: randomUUID(), p_outing_id: plan.id, p_transaction_ids: [own.id] });
  await rpc(p.sara.client, "close_outing", { p_idempotency_key: randomUUID(), p_outing_id: plan.id, p_expected_version: 1 });
  // Otra sesión crea y confirma un gasto compartido cualquiera; ninguna llamada de la app lo puede etiquetar en el plan cerrado.
  const other = await shared(p);
  await expect(rpc(p.tomas.client, "tag_expenses", { p_idempotency_key: randomUUID(), p_outing_id: plan.id, p_transaction_ids: [other.id] }))
    .rejects.toMatchObject({ message: "outingClosed" });
  await expect(rpc(p.tomas.client, "set_expense_outing", { p_idempotency_key: randomUUID(), p_transaction_id: other.id, p_outing_id: plan.id }))
    .rejects.toMatchObject({ message: "outingClosed" });
  // Y como escritor directo, tampoco (el trigger exige current_user = juntia_outing_relay).
  expect(() => runnerSql(`begin; set local "request.jwt.claims"='{"sub":"${p.sara.id}","role":"authenticated"}'; set local role juntia_writer;
    insert into juntia_data.outing_transactions(transaction_id,outing_id,tagged_by,tagged_at) values('${other.id}','${plan.id}','${p.sara.id}',now()); rollback;`)).toThrow();
  expect(tagsOf(plan.id)).toBe(1);
});

// F128-2 (revisión del PR #128): dos sesiones de LA MISMA cuenta. La etiqueta de un gasto se serializa con FOR UPDATE en
// la fila del gasto, sea cual sea el ámbito del plan (advisory de la dueña o fila de la pareja), y lo que decide la
// operación se vuelve a leer bajo los bloqueos.
const secondSession = (who: PlanningPair["sara"]) => {
  const { apiUrl, publishableKey } = runnerEnv();
  return createClient(apiUrl, publishableKey, { auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${who.token}` } } });
};
const privateExpense = async (p: PlanningPair) => (await rpc(p.sara.client, "create_transaction", { p_idempotency_key: randomUUID(), p_type: "expense",
  p_amount_minor: "3000000", p_category_id: "market", p_transaction_date: "2026-12-06", p_description: null })) as { id: string };
const planOf = (tx: string) => runnerSql(`select coalesce(string_agg(outing_id::text,','),'') from juntia_data.outing_transactions where transaction_id='${tx}'`);
const as = (client: unknown, name: string, args: Record<string, unknown>, wait: Contender["wait"]): Contender =>
  ({ name, wait, run: () => rpc(client as Parameters<typeof rpc>[0], name, { p_idempotency_key: randomUUID(), ...args }) });

it("misma cuenta, dos sesiones: el mismo privado a un plan privado y a uno compartido a la vez → una gana, la otra outingSelectionChanged", async () => {
  const p = await fixtures.couple();
  const mine = (await rpc(p.sara.client, "create_outing", { p_idempotency_key: randomUUID(), p_scope: "me", p_name: "Ir al pueblo", p_starts_on: null,
    p_ends_on: null, p_budget: null, p_outing_type: null })) as { id: string };
  const ours = await outing(p), tx = await privateExpense(p), other = secondSession(p.sara);
  const results = await raceUnderLock({ row: "transactions", id: tx.id },
    as(p.sara.client, "tag_expenses", { p_outing_id: mine.id, p_transaction_ids: [tx.id] }, { row: "transactions" }),
    as(other, "tag_expenses", { p_outing_id: ours.id, p_transaction_ids: [tx.id] }, { row: "transactions" }));
  expect(results.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
  const loser = results.find((r) => r.status === "rejected") as PromiseRejectedResult;
  expect(loser.reason.message).toBe("outingSelectionChanged");
  const winner = results[0].status === "fulfilled" ? mine.id : ours.id;
  expect(planOf(tx.id)).toBe(winner);
});

it.each([["al compartido", true], ["a ninguno", false]])("misma cuenta, dos sesiones: cambiar el plan %s mientras la otra lo mueve; el origen cambia bajo la espera y nunca queda a medias", async (_label, toShared) => {
  const p = await fixtures.couple();
  const mine = (await rpc(p.sara.client, "create_outing", { p_idempotency_key: randomUUID(), p_scope: "me", p_name: "Ir al pueblo", p_starts_on: null,
    p_ends_on: null, p_budget: null, p_outing_type: null })) as { id: string };
  const ours = await outing(p), boda = await outing(p, "Boda"), tx = await privateExpense(p), other = secondSession(p.sara);
  await rpc(p.sara.client, "tag_expenses", { p_idempotency_key: randomUUID(), p_outing_id: mine.id, p_transaction_ids: [tx.id] });
  // Las dos sesiones toman primero el advisory de Sara: la barrera lo retiene y las suelta a la vez.
  const results = await raceUnderLock({ people: [p.sara.id] },
    as(p.sara.client, "set_expense_outing", { p_transaction_id: tx.id, p_outing_id: ours.id }, { person: p.sara.id }),
    as(other, "set_expense_outing", { p_transaction_id: tx.id, p_outing_id: toShared ? boda.id : null }, { person: p.sara.id }));
  // Las dos se aplican en serie, cada una sobre el origen que encuentra bajo los bloqueos.
  expect(results.map((r) => r.status)).toEqual(["fulfilled", "fulfilled"]);
  const final = planOf(tx.id);
  expect(final.split(",").filter(Boolean).length).toBeLessThanOrEqual(1);
  expect([ours.id, toShared ? boda.id : ""]).toContain(final);
  // El rastro de auditoría es coherente con el estado final: el último evento de la etiqueta lo describe.
  const last = runnerSql(`select coalesce("after"->>'outing_id','') from juntia_data.audit_events where entity_type='outing_tag' and entity_id='${tx.id}'
    order by occurred_at desc, id desc limit 1`);
  expect(last).toBe(final);
});

// F128-15 y F128-16 (revisión del PR #128; research R8, R9): colisión CONCURRENTE entre una llamada ordinaria a P0 y el
// alta compuesta, con la clave que la ronda anterior derivaba (md5(clave:acción:expense)). La compuesta llega primero a la
// fila de la pareja; la ordinaria ya insertó su registro de idempotencia y espera la pareja. Como la compuesta llama a P0
// con una clave acuñada en la llamada, nunca espera esa clave: ningún interbloqueo, las dos se completan y cada gasto
// queda con lo suyo. (Con la clave derivada, la compuesta esperaba la clave de la ordinaria reteniendo la pareja.)
const derivedKey = (key: string, action: string) => {
  const hex = createHash("md5").update(`${key}:${action}:expense`).digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
};
const plain = (client: unknown, name: string, args: Record<string, unknown>): Contender =>
  ({ name, wait: { row: "groups" }, run: () => rpc(client as Parameters<typeof rpc>[0], name, args) });

it.each(["gasto compartido", "meta compartida"])("colisión concurrente P0 ordinario frente a alta compuesta (%s): sin interbloqueo, cada uno su gasto", async (kind) => {
  const p = await fixtures.couple(), plan = await outing(p), other = secondSession(p.sara), key = randomUUID();
  const withGoal = kind === "meta compartida";
  const goal = withGoal ? seedGoal(p).id : null;
  const composite = withGoal ? "create_expense_with_goal_in_outing" : "create_shared_expense_in_outing";
  const base = withGoal ? fundedArgs(p, goal!, { p_idempotency_key: key }) : expense(p, { p_idempotency_key: key });
  const ordinary = withGoal ? "create_expense_with_goal" : "create_shared_expense";
  const results = await raceUnderLock({ row: "groups", id: p.groupId },
    plain(p.sara.client, composite, { ...base, p_outing_id: plan.id }),
    plain(other, ordinary, { ...base, p_idempotency_key: derivedKey(key, composite) }));
  for (const r of results) if (r.status === "rejected") expect(r.reason.code).not.toBe("40P01");
  expect(results.map((r) => r.status)).toEqual(["fulfilled", "fulfilled"]);
  const [mine, theirs] = results.map((r) => (r as PromiseFulfilledResult<{ id: string }>).value.id);
  expect(mine).not.toBe(theirs);
  expect(planOf(mine)).toBe(plan.id);
  expect(planOf(theirs)).toBe("");
});
