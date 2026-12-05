// 007 · Recurrentes · concurrencia (contracts/ci.md, `recurrences-races.test.ts`; T016).
// ADR-016 P9 y §14; ADR-018 §4 y `[V]` 5; research R16 y R20; F141-28. Cada carrera pasa por raceUnderLock: la barrera
// toma la raíz (la pareja, o el gasto en el caso privado), los dos contendientes se ven esperando en pg_locks y solo
// entonces se suelta, así que el orden efectivo es el de llegada. Ninguna carrera puede acabar en 40P01. La reanudación
// se prueba aparte con una transacción abierta de verdad (F141-28). Datos sintéticos; «hoy» es el día de Bogotá.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { raceUnderLock, type Contender } from "./support/locked-race";
import { PsqlClient } from "./support/psql-client";
import { runnerSql } from "./support/sql";

const ids = { sara: randomUUID(), tomas: randomUUID(), group: randomUUID() };
const actors = `('${ids.sara}','${ids.tomas}')`;
const q = (text: string | null) => (text === null ? "null" : `'${text.replaceAll("'", "''")}'`);
const qj = (value: unknown) => (value === null ? "null" : `${q(JSON.stringify(value))}::jsonb`);
let today = "";
let sara: PsqlClient, sara2: PsqlClient, tomas: PsqlClient, tomas2: PsqlClient;

beforeAll(async () => {
  today = runnerSql("select (now() at time zone 'America/Bogota')::date;");
  runnerSql(`begin;
select tests.create_user('${ids.sara}','${ids.sara}@seed.test');
select tests.create_user('${ids.tomas}','${ids.tomas}@seed.test');
select tests.seed_couple('${ids.group}','${ids.sara}','${ids.tomas}');
commit;`);
  sara = await new PsqlClient("Sara").open(); sara2 = await new PsqlClient("Sara2").open();
  tomas = await new PsqlClient("Tomas").open(); tomas2 = await new PsqlClient("Tomas2").open();
  for (const c of [sara, sara2]) await c.as(ids.sara);
  for (const c of [tomas, tomas2]) await c.as(ids.tomas);
});

afterAll(async () => {
  await Promise.all([sara, sara2, tomas, tomas2].filter(Boolean).map((c) => c.close()));
  runnerSql(`begin; set local session_replication_role='replica';
delete from juntia_data.recurring_occurrence_links where occurrence_id in(select o.id from juntia_data.recurring_occurrences o join juntia_data.recurring_rules r on r.id=o.rule_id where r.created_by in ${actors});
delete from juntia_data.recurring_occurrences where rule_id in(select id from juntia_data.recurring_rules where created_by in ${actors});
delete from juntia_data.recurring_rule_versions where rule_id in(select id from juntia_data.recurring_rules where created_by in ${actors});
delete from juntia_data.recurring_rule_pauses where rule_id in(select id from juntia_data.recurring_rules where created_by in ${actors});
delete from juntia_data.recurring_rules where created_by in ${actors};
delete from juntia_data.goal_status_events where goal_id in(select id from juntia_data.savings_goals where created_by in ${actors});
delete from juntia_data.goal_usage_allocations where entry_id in(select id from juntia_data.goal_ledger_entries where goal_id in(select id from juntia_data.savings_goals where created_by in ${actors}));
delete from juntia_data.goal_usage_confirmations where goal_id in(select id from juntia_data.savings_goals where created_by in ${actors});
delete from juntia_data.goal_ledger_entries where goal_id in(select id from juntia_data.savings_goals where created_by in ${actors});
delete from juntia_data.savings_goals where created_by in ${actors};
delete from juntia_data.transaction_allocations where transaction_id in(select id from juntia_data.transactions where created_by in ${actors});
delete from juntia_data.transactions where created_by in ${actors};
delete from juntia_data.audit_events where actor_user_id in ${actors};
delete from juntia_data.idempotency_records where actor_user_id in ${actors};
delete from juntia_data.group_invitations where group_id='${ids.group}';
delete from juntia_data.group_members where group_id='${ids.group}';
delete from juntia_data.groups where id='${ids.group}';
delete from auth.users where id in ${actors};
commit;`);
});

/** Un contendiente psql para raceUnderLock: `name` es la función que aparece en la consulta y la que se busca en pg_stat_activity. */
const contender = (name: string, c: PsqlClient, sql: string, wait: Contender["wait"] = { row: "groups" }): Contender => ({
  name, wait, run: async () => {
    const r = await c.run(sql);
    if (r.error) throw Object.assign(new Error(r.error.message), { code: r.error.code });
    return r.rows.length ? JSON.parse(r.rows[r.rows.length - 1]) : null;
  },
});
const codeOf = (r: PromiseSettledResult<unknown>) => (r.status === "rejected" ? (r.reason as { code: string }).code : "ok");
const daysAgo = (n: number) => runnerSql(`select '${today}'::date-${n};`);
const goalVersion = (goal: string) => Number(runnerSql(`select version from juntia_data.savings_goals where id='${goal}';`));
const ruleState = async (rule: string) => (await sara.json(`select to_jsonb(o)::text from public.recurring_rules_overview o where o.id='${rule}';`)).state as string;
const pauses = (rule: string) => runnerSql(`select coalesce(string_agg(reason||':'||coalesce(ended_on::text,'abierta'),',' order by started_on,id),'') from juntia_data.recurring_rule_pauses where rule_id='${rule}';`);

async function sharedGoal(withBalance: boolean) {
  const goal = (await sara.json(`select public.create_goal(${q(randomUUID())},'us','Viaje','travel','900000000',null)::text;`)).id as string;
  if (withBalance) await tomas.value(`select public.contribute_to_goal(${q(randomUUID())},'${goal}','100000',${q(today)},'reserved')::text;`);
  return goal;
}
async function contributionRule(goal: string, start = daysAgo(2)) {
  return (await sara.json(`select public.create_recurring_rule(${q(randomUUID())},'goal_contribution','me','${goal}','day',1,${q(start)},null,null,null,
${qj({ name: "Aporte al viaje", amount_kind: "fixed", amount_minor: "2000000", funding_mode: "reserved" })})::text;`)).rule_id as string;
}
const confirmContribution = (rule: string, pos: number, c = sara) =>
  contender("confirm_contribution_occurrence", c, `select public.confirm_contribution_occurrence(${q(randomUUID())},'${rule}',${pos},'${daysAgo(3 - pos)}'::date,1,'${today}',null)::text;`);
const goalAction = (action: "complete_goal" | "archive_goal", goal: string, c = tomas) =>
  contender(action, c, `select public.${action}(${q(randomUUID())},'${goal}',${goalVersion(goal)})::text;`);
const ruleAction = (action: "pause_recurring_rule" | "resume_recurring_rule", rule: string, c = sara) =>
  contender(action, c, `select public.${action}(${q(randomUUID())},'${rule}',${runnerSql(`select version from juntia_data.recurring_rules where id='${rule}';`)})::text;`);
const noDeadlock = (results: PromiseSettledResult<unknown>[]) => { for (const r of results) expect(codeOf(r)).not.toBe("40P01"); };

describe("ADR-018 [V] 5: los siete órdenes de §4, sin interbloqueos", { timeout: 180_000 }, () => {
  it("confirmar y después lograr: el aporte vale y la regla queda pausada desde la inactivación (US6.6)", async () => {
    const goal = await sharedGoal(true), rule = await contributionRule(goal);
    const results = await raceUnderLock({ row: "groups", id: ids.group }, confirmContribution(rule, 1), goalAction("complete_goal", goal));
    noDeadlock(results);
    expect(results.map(codeOf)).toEqual(["ok", "ok"]);
    expect(runnerSql(`select status from juntia_data.savings_goals where id='${goal}';`)).toBe("completed");
    expect(await ruleState(rule)).toBe("paused");
    expect(runnerSql(`select count(*) from juntia_data.goal_ledger_entries where goal_id='${goal}' and member_user_id='${ids.sara}' and kind='contribution';`)).toBe("1");
  });

  it("lograr y después confirmar: goalNotOpen y la instancia sigue pendiente (F101-16)", async () => {
    const goal = await sharedGoal(true), rule = await contributionRule(goal);
    const results = await raceUnderLock({ row: "groups", id: ids.group }, goalAction("complete_goal", goal), confirmContribution(rule, 1));
    noDeadlock(results);
    expect(results.map(codeOf)).toEqual(["ok", "JT202"]);
    expect((await sara.json(`select to_jsonb(x)::text from public.recurring_occurrences_between(null,'infinity'::date,'any','${rule}',1) x;`)).state).toBe("pending");
  });

  it("un aporte que deja saldo, y después archivar: archivar sigue sus propios requisitos", async () => {
    const goal = await sharedGoal(false), rule = await contributionRule(goal);
    const results = await raceUnderLock({ row: "groups", id: ids.group }, confirmContribution(rule, 1), goalAction("archive_goal", goal));
    noDeadlock(results);
    expect(results.map(codeOf)).toEqual(["ok", "JT214"]);
    expect(runnerSql(`select status from juntia_data.savings_goals where id='${goal}';`)).toBe("active");
  });

  it("reanudar y después lograr: se reanuda, avanza el ancla y la inactivación abre una pausa nueva", async () => {
    const goal = await sharedGoal(true), rule = await contributionRule(goal);
    await sara.value(`select public.pause_recurring_rule(${q(randomUUID())},'${rule}',1)::text;`);
    const before = goalVersion(goal);
    const results = await raceUnderLock({ row: "groups", id: ids.group }, ruleAction("resume_recurring_rule", rule), goalAction("complete_goal", goal));
    noDeadlock(results);
    expect(results.map(codeOf)).toEqual(["ok", "ok"]);
    expect(runnerSql(`select goal_ack_version from juntia_data.recurring_rules where id='${rule}';`)).toBe(String(before));
    expect(pauses(rule)).toBe(`manual:${today}`);
    expect(await ruleState(rule)).toBe("paused");
  });

  it("lograr y después reanudar: reanudar falla porque la meta no está activa bajo su bloqueo", async () => {
    const goal = await sharedGoal(true), rule = await contributionRule(goal);
    await sara.value(`select public.pause_recurring_rule(${q(randomUUID())},'${rule}',1)::text;`);
    const results = await raceUnderLock({ row: "groups", id: ids.group }, goalAction("complete_goal", goal), ruleAction("resume_recurring_rule", rule));
    noDeadlock(results);
    expect(results.map(codeOf)).toEqual(["ok", "JT202"]);
    expect(pauses(rule)).toBe("manual:abierta");
  });

  it("pausar a mano y después inactivar: la pausa manual cubre la inactivación y no se deriva otra (F110-3)", async () => {
    const goal = await sharedGoal(true), rule = await contributionRule(goal);
    const results = await raceUnderLock({ row: "groups", id: ids.group }, ruleAction("pause_recurring_rule", rule), goalAction("complete_goal", goal));
    noDeadlock(results);
    expect(results.map(codeOf)).toEqual(["ok", "ok"]);
    expect(pauses(rule)).toBe("manual:abierta");
    expect(await ruleState(rule)).toBe("paused");
  });

  it("inactivar y después pausar a mano: pausar no está disponible y no se crea una segunda pausa (F110-3)", async () => {
    const goal = await sharedGoal(true), rule = await contributionRule(goal);
    const results = await raceUnderLock({ row: "groups", id: ids.group }, goalAction("complete_goal", goal), ruleAction("pause_recurring_rule", rule));
    noDeadlock(results);
    expect(results.map(codeOf)).toEqual(["ok", "JT406"]);
    expect(pauses(rule)).toBe("");
  });
});

describe("ADR-016 P9: concurrencia de confirmar, editar y vincular", { timeout: 240_000 }, () => {
  async function sharedRule() {
    return (await sara.json(`select public.create_recurring_rule(${q(randomUUID())},'expense','us',null,'day',1,${q(daysAgo(2))},null,null,null,
${qj({ name: "Internet", amount_kind: "fixed", amount_minor: "9500000", category_id: "services", payer_user_id: ids.sara, split_mode: "equal", parts: { [ids.sara]: "4750000", [ids.tomas]: "4750000" } })})::text;`)).rule_id as string;
  }
  const confirmShared = (rule: string, c: PsqlClient) =>
    contender("confirm_expense_occurrence", c, `select public.confirm_expense_occurrence(${q(randomUUID())},'${rule}',1,'${daysAgo(2)}'::date,1,'${today}',null)::text;`);
  const occurrenceTransactions = (rule: string) => runnerSql(`select count(*) from juntia_data.recurring_occurrence_links l join juntia_data.recurring_occurrences o on o.id=l.occurrence_id where o.rule_id='${rule}' and o.position=1;`);

  it("confirmación simultánea de la misma instancia compartida desde las dos cuentas: un solo gasto (D-2)", async () => {
    const rule = await sharedRule();
    const before = runnerSql(`select count(*) from juntia_data.transactions where group_id='${ids.group}';`);
    const results = await raceUnderLock({ row: "groups", id: ids.group }, confirmShared(rule, sara), confirmShared(rule, tomas));
    noDeadlock(results);
    expect(results.map(codeOf)).toEqual(["ok", "JT403"]);
    expect(Number(runnerSql(`select count(*) from juntia_data.transactions where group_id='${ids.group}';`)) - Number(before)).toBe(1);
    expect(occurrenceTransactions(rule)).toBe("1");
  });

  for (const order of ["confirmar primero", "editar primero"] as const) for (const edit of ["update_recurring_rule", "pause_recurring_rule", "end_recurring_rule"] as const) {
    it(`confirmar contra ${edit}, ${order}`, async () => {
      const rule = await sharedRule();
      const preview = await sara.json(`select public.recurring_end_preview('${rule}','end')::text;`);
      const sql = edit === "update_recurring_rule" ? `select public.update_recurring_rule(${q(randomUUID())},'${rule}',1,${qj({ amount_minor: "9700000", parts: { [ids.sara]: "4850000", [ids.tomas]: "4850000" } })})::text;`
        : edit === "pause_recurring_rule" ? `select public.pause_recurring_rule(${q(randomUUID())},'${rule}',1)::text;`
        : `select public.end_recurring_rule(${q(randomUUID())},'${rule}',1,${qj(preview.expected)})::text;`;
      const confirm = confirmShared(rule, sara), other = contender(edit, tomas, sql);
      const results = await raceUnderLock({ row: "groups", id: ids.group }, order === "confirmar primero" ? confirm : other, order === "confirmar primero" ? other : confirm);
      noDeadlock(results);
      const [first, second] = results.map(codeOf);
      expect(first).toBe("ok");
      // La posición 1 ya pasó: editar y pausar no la tocan. Finalizar con la lista de antes choca con la confirmación (o la cancela).
      if (edit === "end_recurring_rule") expect(second).toBe(order === "confirmar primero" ? "JT402" : "JT404");
      else expect(second).toBe("ok");
      expect(occurrenceTransactions(rule)).toBe(edit === "end_recurring_rule" && order === "editar primero" ? "0" : "1");
    });
  }

  it("un gasto con meta compartida confirmado contra la aprobación de una solicitud de uso: el saldo nunca queda negativo", async () => {
    const goal = await sharedGoal(false);
    await sara.value(`select public.contribute_to_goal(${q(randomUUID())},'${goal}','3000000',${q(today)},'reserved')::text;`);
    await tomas.value(`select public.contribute_to_goal(${q(randomUUID())},'${goal}','3000000',${q(today)},'reserved')::text;`);
    const pending = await sara.json(`select public.create_expense_with_goal(${q(randomUUID())},'us','4000000','transport',${q(today)},null,'${ids.sara}','equal',null,
${qj({ [ids.sara]: "2000000", [ids.tomas]: "2000000" })},'${goal}','1000000','3000000')::text;`);
    const request = runnerSql(`select id from juntia_data.goal_usage_confirmations where transaction_id='${pending.id}';`);
    const rule = (await sara.json(`select public.create_recurring_rule(${q(randomUUID())},'expense','us',null,'day',1,${q(daysAgo(2))},null,null,null,
${qj({ name: "Tiquetes", amount_kind: "fixed", amount_minor: "4000000", category_id: "transport", payer_user_id: ids.sara, split_mode: "equal", parts: { [ids.sara]: "2000000", [ids.tomas]: "2000000" } })})::text;`)).rule_id;
    const confirm = contender("confirm_expense_occurrence", sara, `select public.confirm_expense_occurrence(${q(randomUUID())},'${rule}',1,'${daysAgo(2)}'::date,1,'${today}',
${qj({ goal_id: goal, own_minor: "2000000", requested_minor: "0" })})::text;`);
    const approve = contender("approve_usage_request", tomas, `select public.approve_usage_request(${q(randomUUID())},'${request}',1)::text;`);
    for (const results of [await raceUnderLock({ row: "groups", id: ids.group }, confirm, approve)]) {
      noDeadlock(results);
      for (const r of results) expect(["ok", "JT204", "JT212"]).toContain(codeOf(r));
    }
    expect(runnerSql(`select count(*) from (select member_user_id from juntia_data.goal_ledger_entries where goal_id='${goal}' and member_user_id is not null group by 1) m where juntia_private.goal_member_available('${goal}',m.member_user_id)<0;`)).toBe("0");
  });

  for (const writer of ["update_transaction", "remove_goal_usage"] as const) for (const reverse of [false, true]) {
    it(`caso privado de F103-17: vincular un gasto con meta privada mientras su dueña usa ${writer}${reverse ? ", al revés" : ""}`, async () => {
      const goal = (await sara.json(`select public.create_goal(${q(randomUUID())},'me','Fondo','emergency','900000000',null)::text;`)).id;
      await sara.value(`select public.contribute_to_goal(${q(randomUUID())},'${goal}','5000000',${q(today)},'reserved')::text;`);
      const tx = await sara.json(`select public.create_expense_with_goal(${q(randomUUID())},'me','3000000','transport',${q(today)},null,null,null,null,null,'${goal}','1000000','0')::text;`);
      const rule = (await sara.json(`select public.create_recurring_rule(${q(randomUUID())},'expense','me',null,'day',1,${q(today)},null,null,null,
${qj({ name: "Curso", amount_kind: "fixed", amount_minor: "3000000", category_id: "transport" })})::text;`)).rule_id;
      const link = contender("link_occurrence", sara, `select public.link_occurrence(${q(randomUUID())},'${rule}',1,'${today}'::date,1,'${tx.id}'::uuid,null)::text;`, { row: "transactions" });
      const edit = contender(writer, sara2, writer === "update_transaction"
        ? `select public.update_transaction(${q(randomUUID())},'${tx.id}',${tx.version},'3100000','transport',${q(today)},null)::text;`
        : `select public.remove_goal_usage(${q(randomUUID())},'${tx.id}',${tx.version})::text;`, { row: "transactions" });
      const results = await raceUnderLock({ row: "transactions", id: tx.id }, reverse ? edit : link, reverse ? link : edit);
      noDeadlock(results);
      for (const r of results) expect(["ok", "JT402", "JT011"]).toContain(codeOf(r));
    });
  }

  for (const move of ["reclassify_to_shared", "undo_reclassify_to_shared"] as const) for (const reverse of [false, true]) {
    it(`vincular recorriendo una cadena mientras se hace ${move}${reverse ? ", al revés" : ""}`, async () => {
      const undo = move === "undo_reclassify_to_shared";
      const parts = qj({ [ids.sara]: "3250000", [ids.tomas]: "3250000" });
      // Mover a Pareja compite por T1, que el vínculo de una programación privada recorre como cadena. En su Deshacer, lo
      // único vinculable es el compartido T2, y solo desde una programación compartida: los dos toman primero la pareja
      // (R16), así que compiten por ella.
      const version = { name: "Celular", amount_kind: "fixed", amount_minor: "6500000", category_id: "services",
        ...(undo ? { payer_user_id: ids.sara, split_mode: "amount", parts: { [ids.sara]: "3250000", [ids.tomas]: "3250000" } } : {}) };
      const rule = (await sara.json(`select public.create_recurring_rule(${q(randomUUID())},'expense','${undo ? "us" : "me"}',null,'day',1,${q(today)},null,null,null,${qj(version)})::text;`)).rule_id;
      const t1 = await sara.value(`select public.create_transaction(${q(randomUUID())},'expense','6500000','services',${q(today)},null)->>'id';`);
      let target = t1, sql = `select public.reclassify_to_shared(${q(randomUUID())},'${t1}',1,'amount',null,${parts})::text;`;
      if (undo) {
        target = await sara.value(`select public.reclassify_to_shared(${q(randomUUID())},'${t1}',1,'amount',null,${parts})->'shared'->>'id';`);
        sql = `select public.undo_reclassify_to_shared(${q(randomUUID())},'${target}',1)::text;`;
      }
      const wait = undo ? { row: "groups" as const } : { row: "transactions" as const };
      const link = contender("link_occurrence", sara, `select public.link_occurrence(${q(randomUUID())},'${rule}',1,'${today}'::date,1,'${target}'::uuid,null)::text;`, wait);
      const other = contender(move, sara2, sql, wait);
      const results = await raceUnderLock(undo ? { row: "groups", id: ids.group } : { row: "transactions", id: target }, reverse ? other : link, reverse ? link : other);
      noDeadlock(results);
      const linked = codeOf(results[reverse ? 1 : 0]), moved = codeOf(results[reverse ? 0 : 1]);
      expect(moved).toBe("ok");
      // Primero el vínculo: entra, y después la cadena lo lleva a T2 (Mover) o D1 reabre la instancia (Deshacer). Primero el
      // otro: el movimiento que se iba a vincular ya está anulado cuando el vínculo obtiene el bloqueo, y se rechaza.
      expect(linked).toBe(reverse ? "JT405" : "ok");
      const occ = await sara.json(`select to_jsonb(x)::text from public.recurring_occurrences_between(null,'infinity'::date,'any','${rule}',1) x;`);
      expect([occ.state, occ.reopened]).toEqual(reverse ? ["pending", false] : undo ? ["pending", true] : ["confirmed", false]);
    });
  }

  for (const kind of ["crear", "sustituir"] as const) for (const action of ["complete_goal", "archive_goal"] as const) for (const reverse of [false, true]) {
    it(`${kind} una regla de aporte contra ${action}${reverse ? ", la meta primero" : ""}`, async () => {
      const goal = await sharedGoal(action === "complete_goal");
      let mine: Contender;
      if (kind === "crear") {
        mine = contender("create_recurring_rule", sara, `select public.create_recurring_rule(${q(randomUUID())},'goal_contribution','me','${goal}','day',1,${q(today)},null,null,null,
${qj({ name: "Aporte diario", amount_kind: "fixed", amount_minor: "3000000", funding_mode: "reserved" })})::text;`);
      } else {
        const rule = await contributionRule(goal);
        const newRule = { unit: "week", interval: 1, start_date: runnerSql(`select '${today}'::date+1;`), day: { weekday: Number(runnerSql(`select extract(isodow from '${today}'::date+1);`)) },
          version: { name: "Aporte al viaje", amount_kind: "fixed", amount_minor: "2000000", funding_mode: "reserved" } };
        const preview = await sara.json(`select public.recurring_end_preview('${rule}','change',${qj(newRule)})::text;`);
        mine = contender("change_recurring_frequency", sara, `select public.change_recurring_frequency(${q(randomUUID())},'${rule}',1,${qj(preview.expected)},${qj(newRule)})::text;`);
      }
      const results = await raceUnderLock({ row: "groups", id: ids.group }, reverse ? goalAction(action, goal) : mine, reverse ? mine : goalAction(action, goal));
      noDeadlock(results);
      expect(results.map(codeOf)).toEqual(reverse ? ["ok", "JT202"] : ["ok", "ok"]);
    });
  }
});

describe("F143-1: Omitir y editar un aporte toman la meta antes que la regla (ADR-016 §14; ADR-018 §4)", { timeout: 240_000 }, () => {
  // Una meta privada de Sara: la única raíz común es la fila de la meta, así que la espera prueba el bloqueo de la meta.
  // La otra sesión es la misma persona (complete_goal de una meta privada), con una transacción abierta de verdad.
  async function privateGoalRule() {
    const goal = (await sara.json(`select public.create_goal(${q(randomUUID())},'me','Moto','vehicle','900000000',null)::text;`)).id as string;
    await sara.value(`select public.contribute_to_goal(${q(randomUUID())},'${goal}','100000',${q(today)},'reserved')::text;`);
    return { goal, rule: await contributionRule(goal) };
  }
  /** c espera un bloqueo que tiene holder (pg_stat_activity y pg_blocking_pids), y en la fila de la meta. */
  const waitsFor = (c: PsqlClient, holder: PsqlClient) => vi.waitFor(() => {
    expect(runnerSql(`select wait_event_type from pg_stat_activity where pid=${c.pid};`)).toBe("Lock");
    expect(runnerSql(`select ${holder.pid}=any(pg_blocking_pids(${c.pid}));`)).toBe("t");
    expect(runnerSql(`select count(*)>0 from pg_locks where pid=${holder.pid} and granted and relation='juntia_data.savings_goals'::regclass;`)).toBe("t");
  }, { timeout: 20000, interval: 200 });
  const tomorrow = () => runnerSql(`select '${today}'::date+1;`);
  // La posición 4 de la diaria que empezó hace dos días es la de mañana: prevista, y consumida si la meta se logra hoy.
  const skipSql = (rule: string) => `select public.skip_occurrence(${q(randomUUID())},'${rule}',4,'${tomorrow()}'::date,1)::text;`;
  const updateSql = (rule: string) => `select public.update_recurring_rule(${q(randomUUID())},'${rule}',${runnerSql(`select version from juntia_data.recurring_rules where id='${rule}';`)},${qj({ amount_minor: "2500000" })})::text;`;
  const completeSql = (goal: string) => `select public.complete_goal(${q(randomUUID())},'${goal}',${goalVersion(goal)})::text;`;
  const effects = (rule: string) => runnerSql(`select jsonb_build_object('rule',(select version from juntia_data.recurring_rules where id='${rule}'),
 'versions',(select count(*) from juntia_data.recurring_rule_versions where rule_id='${rule}'),
 'occurrences',(select coalesce(jsonb_agg(jsonb_build_object('p',position,'skipped',skipped_at is not null) order by position),'[]') from juntia_data.recurring_occurrences where rule_id='${rule}'),
 'audit',(select count(*) from juntia_data.audit_events where entity_id='${rule}' or entity_id in(select id from juntia_data.recurring_occurrences where rule_id='${rule}')))::text;`);
  const settle = async () => { await sara.run("rollback;"); await sara2.run("rollback;"); };

  for (const op of ["omitir", "editar"] as const) {
    it(`${op}, la meta primero: espera a la meta y revalida bajo su bloqueo`, async () => {
      const { goal, rule } = await privateGoalRule();
      const before = effects(rule);
      try {
        await sara.value(`begin; ${completeSql(goal)}`);
        const pending = sara2.run(op === "omitir" ? skipSql(rule) : updateSql(rule));
        await waitsFor(sara2, sara);
        await sara.value("commit; select 'ok';");
        const r = await pending;
        if (op === "omitir") {
          // Con la meta lograda, la de mañana queda consumida por la pausa derivada: no es elegible, sin ningún efecto.
          expect([r.error?.code, r.error?.message]).toEqual(["JT404", "occurrenceNotEligible"]);
          expect(effects(rule)).toBe(before);
          expect((await sara.json(`select to_jsonb(x)::text from public.recurring_occurrences_between(null,'infinity'::date,'any','${rule}',4) x;`)).state).toBe("consumed");
        } else {
          // Editar sigue disponible con la regla pausada por la meta: la versión nueva se calcula con el estado ya logrado.
          expect(r.error).toBeUndefined();
          expect(await ruleState(rule)).toBe("paused");
          expect(JSON.parse(effects(rule)).versions).toBe(2);
        }
      } finally { await settle(); }
    });

    it(`${op}, la regla primero: lograr la meta espera a que termine`, async () => {
      const { goal, rule } = await privateGoalRule();
      try {
        await sara2.value(`begin; ${op === "omitir" ? skipSql(rule) : updateSql(rule)}`);
        const pending = sara.run(completeSql(goal));
        await waitsFor(sara, sara2);
        await sara2.value("commit; select 'ok';");
        expect((await pending).error).toBeUndefined();
        expect(runnerSql(`select status from juntia_data.savings_goals where id='${goal}';`)).toBe("completed");
        const after = JSON.parse(effects(rule));
        if (op === "omitir") expect(after.occurrences).toEqual([{ p: 4, skipped: true }]);
        else expect(after.versions).toBe(2);
      } finally { await settle(); }
    });
  }
});

describe("orden de bloqueo de la reanudación (R20; F141-28): con la meta o la pareja bloqueadas, espera de verdad", { timeout: 180_000 }, () => {
  async function pausedRule() {
    const goal = await sharedGoal(true), rule = await contributionRule(goal);
    await sara.value(`select public.pause_recurring_rule(${q(randomUUID())},'${rule}',1)::text;`);
    return { goal, rule };
  }
  const waiting = (c: PsqlClient) => vi.waitFor(() => {
    expect(runnerSql(`select wait_event_type from pg_stat_activity where pid=${c.pid};`)).toBe("Lock");
    expect(runnerSql(`select count(*)>0 from pg_locks where pid=${c.pid} and not granted;`)).toBe("t");
  }, { timeout: 20000, interval: 200 });
  const resumeSql = (rule: string, via: "rpc" | "directa") => via === "rpc"
    ? `select public.resume_recurring_rule(${q(randomUUID())},'${rule}',${runnerSql(`select version from juntia_data.recurring_rules where id='${rule}';`)})::text;`
    : `select juntia_private.resume_goal_contribution('${rule}')::text;`;

  for (const via of ["rpc", "directa"] as const) {
    it(`${via}: la otra sesión logra la meta y confirma → goalNotOpen sin cambios`, async () => {
      const { goal, rule } = await pausedRule();
      if (via === "directa") await sara2.as(ids.sara, "1s", "juntia_writer");
      const version = runnerSql(`select version||'/'||goal_ack_version from juntia_data.recurring_rules where id='${rule}';`);
      await tomas.value(`begin; select public.complete_goal(${q(randomUUID())},'${goal}',${goalVersion(goal)})::text;`);
      const pending = sara2.run(`begin; ${resumeSql(rule, via)} commit;`);
      await waiting(sara2);
      await tomas.value("commit; select 'ok';");
      const r = await pending;
      expect(r.error?.code).toBe("JT202");
      await sara2.value("rollback; select 'ok';");
      expect(runnerSql(`select version||'/'||goal_ack_version from juntia_data.recurring_rules where id='${rule}';`)).toBe(version);
      expect(pauses(rule)).toBe("manual:abierta");
      await sara2.as(ids.sara);
    });

    it(`${via}: la otra sesión revierte o solo edita → la reanudación termina con la versión leída después de la espera`, async () => {
      for (const other of ["revierte", "edita"] as const) {
        const { goal, rule } = await pausedRule();
        if (via === "directa") await sara2.as(ids.sara, "1s", "juntia_writer");
        const before = goalVersion(goal);
        await tomas.value(other === "revierte" ? `begin; select public.complete_goal(${q(randomUUID())},'${goal}',${before})::text;`
          : `begin; select public.update_goal(${q(randomUUID())},'${goal}',${before},'Viaje editado','travel','900000000',null)::text;`);
        const pending = sara2.run(`begin; ${resumeSql(rule, via)} commit;`);
        await waiting(sara2);
        await tomas.value(`${other === "revierte" ? "rollback" : "commit"}; select 'ok';`);
        const r = await pending;
        expect(r.error, `${via} · ${other}`).toBeUndefined();
        expect(runnerSql(`select goal_ack_version from juntia_data.recurring_rules where id='${rule}';`)).toBe(String(other === "revierte" ? before : before + 1));
        expect(pauses(rule)).toBe(`manual:${today}`);
        await sara2.as(ids.sara);
      }
    });
  }

  it("con solo la pareja bloqueada, la reanudación espera en la pareja y después termina", async () => {
    const { rule } = await pausedRule();
    const gate = await new PsqlClient("Barrera").open();
    try {
      await gate.value(`begin; select id from juntia_data.groups where id='${ids.group}' for update; select 'ok';`);
      const pending = sara2.run(resumeSql(rule, "rpc"));
      await waiting(sara2);
      expect(runnerSql(`select count(*)>0 from pg_locks where pid=${sara2.pid} and granted and relation='juntia_data.groups'::regclass;`)).toBe("t");
      await gate.value("commit; select 'ok';");
      expect((await pending).error).toBeUndefined();
    } finally { await gate.close(); }
  });
});
