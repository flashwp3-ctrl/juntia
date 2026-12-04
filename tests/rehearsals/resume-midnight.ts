// 007 · T043 (research R18; ADR-018 [V] 4; F141-29, F141-32, F141-33). Ensayo REAL de medianoche, fuera de la CI y sin
// reloj artificial: lo lanza el gestor a mano en juntia-dev unos minutos antes de las 00:00 de Bogotá (T046), con
//
//   npm run rehearsal:dev
//
// Tres variantes a la vez, cada una con su meta privada de Sara (dataset ficticio, correos @seed.test):
//   1. sin cambios: la reanudación espera, la pausa manual se cierra en la fecha NUEVA y el ancla toma la versión leída
//      después de la espera;
//   2. meta lograda: pasada la medianoche A logra la meta; la reanudación falla con goalNotOpen y no cambia nada;
//   3. el contraejemplo de F110-10, solo con transiciones de MVP-1: meta privada con saldo exactamente cero (lo consumió un
//      gasto financiado con ella, asiento usage), sin solicitudes y una regla de aporte vigente sin pausa manual, con el
//      ancla en v. Pasada la medianoche A archiva la meta (v + 1) y anula el gasto con reason = 'delete';
//      goal_void_reactivate la reactiva (v + 2). La reanudación materializa una pausa derivada de duración cero en el día
//      nuevo y pone el ancla en v + 2.
// En las tres, A toma el bloqueo de la meta a las 23:59 como dueño, con select … for update; B llama a la RPC pública de
// reanudar y espera de verdad (pg_stat_activity y pg_locks); A suelta el bloqueo pasada la medianoche. El script imprime
// las horas de bloqueo, espera y fin, leídas del reloj de la base.
//
// JUNTIA_REHEARSAL_DRY=1 hace un ensayo en seco a cualquier hora: el mismo recorrido con una espera de unos segundos, sin
// cruzar la medianoche. Sirve para comprobar el script; su salida lo dice y NO cierra ADR-018 [V] 4.
import { randomUUID } from "node:crypto";
import { expect, it, vi } from "vitest";
import { PsqlClient } from "../integration/support/psql-client";
import { runnerSql } from "../integration/support/sql";

const dry = process.env.JUNTIA_REHEARSAL_DRY === "1";
const BOGOTA = "America/Bogota";
const k = () => `'${randomUUID()}'`;
// Sin esperas fijas (ADR-011 §6, regla 4): cada espera sondea una condición leída de la base, con su límite.
const until = (what: string, check: () => Promise<boolean>, timeout: number, interval = 500) =>
  vi.waitFor(async () => { if (!(await check())) throw new Error(what); }, { timeout, interval });
const log = (line: string) => console.log(line);

type Variant = "sin cambios" | "meta lograda" | "contraejemplo F110-10";
type Case = { variant: Variant; goal: string; rule: string; tx?: string; txVersion?: number; goalV: number; ruleV: number };

it(`ensayo de medianoche de la reanudación (${dry ? "EN SECO, no cierra ADR-018 [V] 4" : "real"})`, { timeout: 45 * 60_000 }, async () => {
  const sara = randomUUID(), tomas = randomUUID(), couple = randomUUID(), tag = sara.slice(0, 8);
  const monitor = await new PsqlClient("Reloj").open();
  const clock = () => monitor.value(`select to_char(clock_timestamp() at time zone '${BOGOTA}','YYYY-MM-DD HH24:MI:SS.MS');`);
  const secondsToMidnight = async () => Number(await monitor.value(`select extract(epoch from (date_trunc('day',clock_timestamp() at time zone '${BOGOTA}')
 + interval '1 day') - (clock_timestamp() at time zone '${BOGOTA}'))::numeric(12,3);`));
  const dayOf = () => monitor.value(`select (clock_timestamp() at time zone '${BOGOTA}')::date::text;`);
  const clients: PsqlClient[] = [monitor];
  const open = async (name: string) => { const c = await new PsqlClient(name).open(); clients.push(c); return c; };
  try {
    if (!dry) {
      const left = await secondsToMidnight();
      if (left < 120 || left > 30 * 60) throw new Error(`Faltan ${left.toFixed(0)} s para la medianoche de Bogotá: lánzalo entre 30 y 2 minutos antes (o JUNTIA_REHEARSAL_DRY=1 para un ensayo en seco).`);
    }
    log(`Inicio ${await clock()} (Bogotá) · ${dry ? "ENSAYO EN SECO: no cruza la medianoche y no cierra ADR-018 [V] 4" : "ensayo real"}`);

    // Datos por las RPC públicas, como Sara. Cada regla de aporte es diaria y empezó hace dos días, para que haya «Por
    // confirmar» y calendario a los dos lados de la medianoche.
    const as = `set local role authenticated; select set_config('request.jwt.claims','{"sub":"${sara}","role":"authenticated"}',true);`;
    const rule = (goal: string) => `public.create_recurring_rule(${k()},'goal_contribution','me',${goal},'day',1,
 ((now() at time zone '${BOGOTA}')::date-2)::text,null,null,null,'{"name":"Aporte de ensayo","amount_kind":"fixed","amount_minor":"1000000","funding_mode":"reserved"}'::jsonb)->>'rule_id'`;
    runnerSql(`begin; select tests.create_user('${sara}','ensayo-sara-${tag}@seed.test'); select tests.create_user('${tomas}','ensayo-tomas-${tag}@seed.test');
select tests.seed_couple('${couple}','${sara}','${tomas}'); commit;`);
    const cases: Case[] = [];
    for (const variant of ["sin cambios", "meta lograda"] as const) {
      const [goal, ruleId] = runnerSql(`begin; set local timezone to '${BOGOTA}'; ${as}
select public.create_goal(${k()},'me','Ensayo ${variant}','travel','900000000',null)->>'id' as goal \\gset
select :'goal'; select ${rule(":'goal'")} as rule \\gset
select :'rule'; select public.pause_recurring_rule(${k()},:'rule',1) is not null; commit;`).split(/\r?\n/).filter((l) => /^[0-9a-f-]{36}$/.test(l));
      cases.push({ variant, goal, rule: ruleId, goalV: 0, ruleV: 0 });
    }
    {
      const lines = runnerSql(`begin; set local timezone to '${BOGOTA}'; ${as}
select public.create_goal(${k()},'me','Ensayo contraejemplo','emergency','900000000',null)->>'id' as goal \\gset
select :'goal';
select public.contribute_to_goal(${k()},:'goal','1000000',((now() at time zone '${BOGOTA}')::date)::text,'reserved') is not null;
select t->>'id' as tx from public.create_expense_with_goal(${k()},'me','1000000','transport',((now() at time zone '${BOGOTA}')::date)::text,
 null,null,null,null,null,:'goal','1000000','0') t \\gset
select :'tx'; select ${rule(":'goal'")} as rule \\gset
select :'rule'; commit;`).split(/\r?\n/).filter((l) => /^[0-9a-f-]{36}$/.test(l));
      cases.push({ variant: "contraejemplo F110-10", goal: lines[0], tx: lines[1], rule: lines[2], goalV: 0, ruleV: 0 });
    }
    const goalState = (c: Case) => runnerSql(`select g.version||'|'||g.status||'|'||r.version||'|'||r.goal_ack_version||'|'||
 coalesce((select string_agg(reason||':'||started_on||':'||coalesce(ended_on::text,'abierta'),',' order by started_on,id) from juntia_data.recurring_rule_pauses p where p.rule_id=r.id),'')
 from juntia_data.savings_goals g join juntia_data.recurring_rules r on r.goal_id=g.id where r.id='${c.rule}';`);
    for (const c of cases) {
      const [gv, , rv, ack] = goalState(c).split("|");
      c.goalV = Number(gv); c.ruleV = Number(rv);
      expect(Number(ack), `${c.variant}: el ancla empieza en la versión de la meta`).toBe(c.goalV);
      if (c.tx) c.txVersion = Number(runnerSql(`select version from juntia_data.transactions where id='${c.tx}';`));
    }
    const cx = cases[2];
    expect(runnerSql(`select (select coalesce(sum(amount_minor),0) from juntia_data.goal_ledger_entries e
 where e.goal_id='${cx.goal}' and e.kind='contribution' and not exists(select 1 from juntia_data.goal_ledger_entries v where v.voids_entry_id=e.id))
 - (select coalesce(sum(amount_minor),0) from juntia_data.goal_ledger_entries e where e.goal_id='${cx.goal}' and e.kind='usage'
 and not exists(select 1 from juntia_data.goal_ledger_entries v where v.voids_entry_id=e.id));`), "contraejemplo: saldo exactamente cero").toBe("0");
    expect(goalState(cx).split("|")[4], "contraejemplo: sin pausa manual").toBe("");

    // Lecturas de «Por confirmar», calendario y pausas de la regla del contraejemplo, como Sara, desde una sesión aparte.
    const reader = await open("Lectora");
    await reader.as(sara);
    const snapshot = async (c: Case) => reader.json(`select jsonb_build_object(
 'pending',(select coalesce(jsonb_agg(to_jsonb(p) order by p."position"),'[]') from public.recurring_pending('me',null,null,null,null) p where p.rule_id='${c.rule}'),
 'calendar',(select coalesce(jsonb_agg(to_jsonb(x) order by x."position"),'[]') from public.recurring_occurrences_between(juntia_private_today_minus(5),juntia_private_today_minus(-10),'any') x where x.rule_id='${c.rule}'),
 'pauses',public.recurring_rule_detail('${c.rule}')->'pauses')::text;`.replace(/juntia_private_today_minus\((-?\d+)\)/g, (_, n) => `((now() at time zone '${BOGOTA}')::date-(${n}))`));

    // Espera hasta las 23:59:00 de Bogotá (en seco, sigue de inmediato).
    if (!dry) {
      const left = await secondsToMidnight();
      if (left < 45) throw new Error(`La preparación terminó a ${left.toFixed(0)} s de la medianoche: no da tiempo a comprobar la espera. Lánzalo otra noche con más margen.`);
      log(`Preparación lista ${await clock()}; espera hasta las 23:59:00`);
      await until("llegar a las 23:59:00", async () => (await secondsToMidnight()) <= 60, (left - 30) * 1000, 250);
    }
    const dayBefore = await dayOf();

    // A: el bloqueo de cada meta, como dueño; en el contraejemplo la misma transacción pasa después a authenticated. A y B
    // esperan alrededor de un minuto: sin statement_timeout ni idle_in_transaction_session_timeout en sus sesiones.
    const holders = await Promise.all(cases.map((c) => open(`A_${c.variant.slice(0, 4)}`)));
    const resumers = await Promise.all(cases.map((c) => open(`B_${c.variant.slice(0, 4)}`)));
    const times: Record<string, Record<string, string>> = {};
    for (const [i, c] of cases.entries()) {
      await holders[i].value(`set statement_timeout=0; set idle_in_transaction_session_timeout=0; begin; set local timezone to '${BOGOTA}'; select id from juntia_data.savings_goals where id='${c.goal}' for update; select 'ok';`);
      times[c.variant] = { "A bloquea": await clock() };
    }

    // B: la RPC pública de reanudar, con la versión de la regla leída antes; tiene que quedar esperando de verdad.
    const pending = cases.map((c, i) => {
      const run = resumers[i].as(sara).then(() => resumers[i].run(`set statement_timeout=0; select public.resume_recurring_rule(${k()},'${c.rule}',${c.ruleV})::text;`));
      return run;
    });
    for (const [i, c] of cases.entries()) {
      await until(`${c.variant}: B no quedó esperando el bloqueo de la meta`, async () => (await monitor.value(`select coalesce((select wait_event_type
 from pg_stat_activity where pid=${resumers[i].pid})='Lock',false) and exists(select 1 from pg_locks where pid=${resumers[i].pid} and not granted);`)) === "t", 20_000, 200);
      times[c.variant]["B espera desde"] = await clock();
    }

    // A mantiene el bloqueo hasta pasada la medianoche (en seco, unos segundos).
    if (!dry) {
      const left = await secondsToMidnight();
      if (left > 90) throw new Error("La espera empezó antes de las 23:58:30; algo se adelantó");
      await until("pasar la medianoche", async () => (await dayOf()) !== dayBefore, (left + 60) * 1000, 250);
    } else {
      const since = await monitor.value("select extract(epoch from clock_timestamp())::text;");
      await until("esperar tres segundos con el bloqueo", async () => Number(await monitor.value(`select (extract(epoch from clock_timestamp())-${since})::text;`)) >= 3, 20_000, 250);
    }
    const dayAfter = await dayOf();
    if (!dry) expect(dayAfter, "el día de la base cambió durante la espera").not.toBe(dayBefore);
    const midnight = `${dayAfter} 00:00:00.000`;
    // «Por confirmar», calendario y pausas del contraejemplo en el día nuevo, con A todavía sin actuar.
    const baseline = await snapshot(cx);

    // A actúa en el día nuevo y suelta el bloqueo.
    const asSara = `set local role authenticated; select set_config('request.jwt.claims','{"sub":"${sara}","role":"authenticated"}',true);`;
    for (const [i, c] of cases.entries()) {
      if (c.variant === "meta lograda") await holders[i].value(`${asSara} select public.complete_goal(${k()},'${c.goal}',${c.goalV})::text;`);
      if (c.variant === "contraejemplo F110-10") {
        await holders[i].value(`${asSara} select public.archive_goal(${k()},'${c.goal}',${c.goalV})::text;`);
        await holders[i].value(`select public.void_transaction(${k()},'${c.tx}',${c.txVersion},'delete')::text;`);
      }
      times[c.variant]["A suelta"] = await clock();
      await holders[i].value("commit; select 'ok';");
    }
    const results = await Promise.all(pending);
    for (const c of cases) times[c.variant]["B termina"] = await clock();

    // Resultados.
    log(`\nDía antes: ${dayBefore} · día después: ${dayAfter}`);
    for (const [i, c] of cases.entries()) {
      const [gv, status, rv, ack, pausesNow] = goalState(c).split("|");
      const events = runnerSql(`select coalesce(string_agg(goal_version||':'||status||'@'||to_char(occurred_at at time zone '${BOGOTA}','YYYY-MM-DD HH24:MI:SS.MS'),', ' order by goal_version),'')
 from juntia_data.goal_status_events where goal_id='${c.goal}';`);
      log(`\n== ${c.variant} ==`);
      for (const [what, at] of Object.entries(times[c.variant])) log(`  ${what.padEnd(16)} ${at}`);
      log(`  B: ${results[i].error ? `${results[i].error!.code} ${results[i].error!.message}` : "ok"}`);
      log(`  meta v${c.goalV} → v${gv} (${status}) · regla v${c.ruleV} → v${rv} · ancla ${ack} · pausas ${pausesNow || "ninguna"}`);
      log(`  eventos ${events || "ninguno"}`);
      expect(times[c.variant]["B espera desde"] < (dry ? times[c.variant]["A suelta"] : midnight), `${c.variant}: B espera desde antes de la medianoche`).toBe(true);
      if (c.variant === "sin cambios") {
        expect(results[i].error).toBeUndefined();
        expect(pausesNow).toMatch(new RegExp(`^manual:\\d{4}-\\d{2}-\\d{2}:${dayAfter}$`));
        expect(Number(ack)).toBe(c.goalV);
      }
      if (c.variant === "meta lograda") {
        expect(results[i].error?.code).toBe("JT202");
        expect([rv, ack]).toEqual([String(c.ruleV), String(c.goalV)]);
        expect(pausesNow).toMatch(/^manual:[\d-]+:abierta$/);
        expect(status).toBe("completed");
      }
      if (c.variant === "contraejemplo F110-10") {
        expect(results[i].error).toBeUndefined();
        expect(events).toMatch(new RegExp(`^${c.goalV + 1}:archived@${dayAfter} [\\d:.]+, ${c.goalV + 2}:active@${dayAfter} [\\d:.]+$`));
        expect(pausesNow).toBe(`goal_inactive:${dayAfter}:${dayAfter}`);
        expect(Number(ack)).toBe(c.goalV + 2);
        const after = await snapshot(c);
        // Sin diferencia salvo la pausa materializada: «Por confirmar» y el calendario del día nuevo, antes de que A
        // actuara y después de la reanudación.
        expect(after.pending).toEqual(baseline.pending);
        expect(after.calendar).toEqual(baseline.calendar);
        const added = (after.pauses as { reason: string; derived: boolean }[]).filter((p) => !JSON.stringify(baseline.pauses).includes(JSON.stringify(p)));
        expect(added.map((p) => p.reason)).toEqual(["goal_inactive"]);
        log(`  «Por confirmar» ${after.pending.length} · calendario ${after.calendar.length} posiciones: iguales antes y después; única diferencia, la pausa materializada`);
      }
    }
    log(`\nFin ${await clock()} · ${dry ? "EN SECO: no cierra ADR-018 [V] 4" : "ensayo real: la salida va al PR A1 (T046)"}`);
  } finally {
    for (const c of clients) await c.close().catch(() => undefined);
    runnerSql(`begin; set local session_replication_role='replica';
delete from juntia_data.recurring_occurrence_links where occurrence_id in(select o.id from juntia_data.recurring_occurrences o join juntia_data.recurring_rules r on r.id=o.rule_id where r.created_by='${sara}');
delete from juntia_data.recurring_occurrences where rule_id in(select id from juntia_data.recurring_rules where created_by='${sara}');
delete from juntia_data.recurring_rule_pauses where rule_id in(select id from juntia_data.recurring_rules where created_by='${sara}');
delete from juntia_data.recurring_rule_versions where rule_id in(select id from juntia_data.recurring_rules where created_by='${sara}');
delete from juntia_data.recurring_rules where created_by='${sara}';
delete from juntia_data.goal_status_events where goal_id in(select id from juntia_data.savings_goals where created_by='${sara}');
delete from juntia_data.goal_usage_allocations where entry_id in(select id from juntia_data.goal_ledger_entries where created_by='${sara}');
delete from juntia_data.goal_ledger_entries where created_by='${sara}'; delete from juntia_data.savings_goals where created_by='${sara}';
delete from juntia_data.transactions where created_by='${sara}'; delete from juntia_data.audit_events where actor_user_id in('${sara}','${tomas}');
delete from juntia_data.idempotency_records where actor_user_id in('${sara}','${tomas}');
delete from juntia_data.group_invitations where group_id='${couple}'; delete from juntia_data.group_members where group_id='${couple}';
delete from juntia_data.groups where id='${couple}'; commit;`);
  }
});
