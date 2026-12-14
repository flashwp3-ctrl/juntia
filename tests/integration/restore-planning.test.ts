// Restauración sintética en una transacción, con postgres dueño alojado (no superusuario).
import {randomUUID} from "node:crypto";
import {expect,it} from "vitest";
import {readFileSync} from "node:fs";
import {orderRestoreData} from "../../scripts/order-restore-data.mjs";
import {planningRestoreFixture,planningDump,planningCorruptions,corruptPlanningFixture} from "../support/restore-planning.mjs";
import {runnerSql} from "./support/sql";
import {coupleRejected,restoreDiagnostic} from "../../scripts/restore-diagnostics.mjs";
import {isDevTarget} from "../support/dev-target";
const owner="88888888-1111-4111-8111-111111111111",member="88888888-2222-4222-8222-222222222222",group="88888888-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const setup=()=>`select tests.create_user('${owner}','restore-planning-owner@seed.test');select tests.create_user('${member}','restore-planning-member@seed.test');select tests.seed_couple('${group}','${owner}','${member}');`;
const validation=()=>readFileSync("supabase/restore/check-invariants.sql","utf8");

// Solo coordinación de fixtures: no reintenta la prueba ni una restauración fallida.
// NOWAIT evita retener un bloqueo parcial mientras otra spec prueba sus carreras.
const locks=`do $fixture_locks$ declare deadline timestamptz:=clock_timestamp()+interval '15 seconds';begin loop begin
 lock table juntia_data.goal_usage_confirmations,juntia_data.goal_ledger_entries,juntia_data.goal_usage_allocations in access exclusive mode nowait;exit;
 exception when lock_not_available then if clock_timestamp()>=deadline then raise;end if;perform pg_sleep(0.02);end;end loop;end $fixture_locks$;`;
function load(f:ReturnType<typeof planningRestoreFixture>){
 // Una ida/vuelta a dev: el mismo SQL y las mismas comprobaciones, sin mantener
 // DDL global entre docenas de viajes de psql por la red mientras corren las RPC.
 const sql=setup()+`select tests.create_user('${f.outsider}','restore-outsider-${f.outsider}@seed.test');`+orderRestoreData(planningDump(f))+validation();
 return "do $restore_load$ begin execute '"+sql.replaceAll("'","''")+"';end $restore_load$;";
}

const flags=`select json_build_object('disabled',(select count(*) from pg_trigger where tgrelid in('juntia_data.goal_ledger_entries'::regclass,'juntia_data.goal_usage_allocations'::regclass,'juntia_data.goal_usage_confirmations'::regclass) and tgenabled<>'O'),'deferred',(select condeferrable from pg_constraint where conrelid='juntia_data.goal_ledger_entries'::regclass and conname='goal_ledger_entries_confirmation_id_fkey'));`;
// Cada prueba declara su límite: no depende de los 5 s por defecto de Vitest (que rigen en la CI) ni de los 60 s que el
// envoltorio de dev pasa a todas. El bloqueo de las tablas de metas (`locks`) puede esperar hasta 15 s a que otro archivo
// en paralelo (goal-races, recurrences-races, recurrences) suelte las suyas, y la restauración de 007 encadena decenas de RPC.
const TIMEOUT=60_000;
it.each([false,true])("004: snapshot histórico, ciclo, voids y archivada de nuevo=%s; postgres alojado restablece todo",(archivedAgain)=>{
 if(isDevTarget())expect(runnerSql("select current_user||':'||rolsuper::text from pg_roles where rolname=current_user")).toBe("postgres:false");
 const f=planningRestoreFixture({owner,member,group});
 if(archivedAgain){
  Object.assign(f.rows.find((r:{key:string})=>r.key==='reactivated')!.values,{status:'archived',archived_at:'2026-10-08T12:00:00Z'});
  f.rows.push({key:'later-withdrawal',table:'juntia_data.goal_ledger_entries',values:{id:randomUUID(),goal_id:f.ids.reactivated,kind:'withdrawal',amount_minor:10000,member_user_id:owner,created_by:owner,entry_date:'2026-10-07',reason:'reasignar',created_at:'2026-10-07T12:00:00Z'}});
  f.rows.push({key:'later-archive',table:'juntia_data.audit_events',values:{id:randomUUID(),actor_user_id:owner,entity_type:'goal',entity_id:f.ids.reactivated,action:'archive',after:JSON.stringify({status:'archived',archived_at:'2026-10-08T12:00:00Z'}),occurred_at:'2026-10-08T12:00:00Z'}});
 }
 const result=runnerSql(`\\set VERBOSITY terse\nbegin;${locks}${load(f)}set constraints all immediate;${flags}select status from juntia_data.savings_goals where id='${f.ids.reactivated}';select count(*) from juntia_data.audit_events where entity_id='${f.ids.reactivated}';rollback;`);
 const lines=result.split(/\r?\n/);expect(JSON.parse(lines.at(-3)!)).toEqual({disabled:0,deferred:false});expect(lines.at(-2)).toBe(archivedAgain?"archived":"active");expect(lines.at(-1)).toBe(archivedAgain?"3":"2");
 expect(runnerSql(`select count(*) from juntia_data.savings_goals where id='${f.ids.goal}'`)).toBe("0");
},TIMEOUT);
for(const [kind,marker] of Object.entries(planningCorruptions))it(`004: rechaza respaldo ${kind}, rollback conserva datos y protocolo`,()=>{
 const f=corruptPlanningFixture(planningRestoreFixture({owner,member,group}),kind);
 expect(()=>runnerSql(`\\set VERBOSITY terse\nbegin;${locks}${load(f)}set constraints all immediate;commit;`)).toThrow(marker?new RegExp('RESTORE_INVARIANTS: '+marker):new RegExp(kind==='duplicate-budget'?'unique constraint':kind==='allocation-nonusage'||kind==='income-category'?'foreign key constraint':'check constraint'));
 expect(JSON.parse(runnerSql(flags))).toEqual({disabled:0,deferred:false});
 expect(runnerSql(`select count(*) from juntia_data.savings_goals where id='${f.ids.goal}'`)).toBe("0");
},TIMEOUT);
it("004: manifiesto descubre las seis tablas y calcula count/huella con PK completa",()=>{
 const script=readFileSync("scripts/backup-manifest.sh","utf8");
 const query=script.slice(script.indexOf("select format('select %L"),script.indexOf("\\gexec")+7);
 const result=runnerSql("begin isolation level repeatable read read only;"+query+"\nrollback;");
 // 007 (research R14): también las seis tablas de Recurrentes.
 for(const table of ["budgets","budget_versions","savings_goals","goal_ledger_entries","goal_usage_allocations","goal_usage_confirmations",
  "goal_status_events","recurring_rules","recurring_rule_versions","recurring_rule_pauses","recurring_occurrences","recurring_occurrence_links",
  // 007 · PR B · T083: también el descarte del módulo de Inicio.
  "home_dismissals",
  // 008 (ADR-021 §7.4): las cinco tablas de la distribución; tres no tienen clave primaria y ordenan por la fila entera.
  "distributions","distribution_revisions","distribution_allocations","distribution_provision_marks","distribution_shared_figures"]){expect(result).toMatch(new RegExp('table=juntia_data\\.'+table+'\\|[0-9]+\\|[0-9a-f]{32}'));}
},TIMEOUT);

it.each([false,true])("N10: grupo sin segundo miembro, con P0-3=%s, devuelve rechazo de pareja inequívoco",(withPlanning)=>{
 const f=planningRestoreFixture({owner,member,group});
 const authOnly=setup().split("select tests.seed_couple")[0];
 // Es la corrupción N10: se omite solo la membresía del segundo integrante.
 const groupRows=`INSERT INTO juntia_data.groups (id,owner_user_id,status,activated_at) VALUES ('${group}','${owner}','active',now());
 INSERT INTO juntia_data.group_members (group_id,user_id,role,status,join_order) VALUES ('${group}','${owner}','owner','active',1);
 INSERT INTO juntia_data.group_invitations (group_id,email,token_hash,status,created_by,inviter_display_name,accepted_by,accepted_at) VALUES ('${group}','restore-planning-member@seed.test',repeat('8',64),'accepted','${owner}','Sara','${member}',now());`;
 const sql=authOnly+orderRestoreData(groupRows+(withPlanning?planningDump(f):""))+validation();
 let raw="";
 try{runnerSql(`\\set VERBOSITY verbose\nbegin;${locks}do $n10$ begin execute '${sql.replaceAll("'","''")}';end $n10$;rollback;`);}catch(error){raw=String((error as {stderr?:unknown}).stderr??error);}
 expect(coupleRejected(raw)).toBe(true);
 if(withPlanning)expect(restoreDiagnostic(raw).sqlstate).toBe("JT111");else expect(restoreDiagnostic(raw).marker).toBe("pareja/membresias/invitaciones");
 expect(JSON.parse(runnerSql(flags))).toEqual({disabled:0,deferred:false});
},TIMEOUT);
it("diagnóstico seguro del rol de restauración y propietarios de las seis tablas",()=>{
 const role=JSON.parse(runnerSql(readFileSync("supabase/restore/describe-role.sql","utf8")));
 // 008 (research R11): seis de P0-3 y las cinco de la distribución. 009 (ADR-022 §11): y las tres de Créditos y deudas.
 // 010 (ADR-023 §9): y las cuatro de Patrimonio. 011 (ADR-024 §6): y las dos de Flujo. 012 (ADR-025): y las cuatro de Proyecciones.
 expect(role.tables).toHaveLength(24);expect(role.tables.every((t:{can_act_as_owner:boolean})=>t.can_act_as_owner)).toBe(true);
 if(isDevTarget()){expect(role.current_user).toBe("postgres");expect(role.superuser).toBe(false);}
 console.info("[restore-role] "+JSON.stringify(role));
},TIMEOUT);

// 007 · T021 (research R14; ADR-018 «Consecuencias»; F141-5, F141-20; dataset D-5): el ancla histórica sobrevive a la
// restauración. Datos reales por las RPC, respaldo de las seis tablas en el formato de pg_dump --column-inserts, borrado y
// carga por order-restore-data.mjs con check-invariants.sql en la misma transacción, como el dueño.
it("007: ancla histórica, pausas, pausa derivada, «Por confirmar» y calendario idénticos tras respaldo, borrado y restauración",()=>{
 const sara=randomUUID(),tomas=randomUUID(),couple=randomUUID(),viaje=randomUUID(),tag=sara.slice(0,8);
 const T="(now() at time zone 'America/Bogota')::date";
 const as=(id:string)=>`set local role authenticated; select set_config('request.jwt.claims','{"sub":"${id}","role":"authenticated"}',true) is not null;`;
 const k="gen_random_uuid()::text";
 const rule=(kind:string,goal:string,start:string,version:Record<string,unknown>)=>
  `public.create_recurring_rule(${k},'${kind}','me',${goal},'day',1,(${start})::text,null,null,null,'${JSON.stringify(version)}'::jsonb)->>'rule_id'`;
 const mine=`select id from juntia_data.recurring_rules where created_by='${sara}'`;
 try{
  runnerSql(`begin; set local timezone to 'America/Bogota';
select tests.create_user('${sara}','restore-rec-sara-${tag}@seed.test'); select tests.create_user('${tomas}','restore-rec-tomas-${tag}@seed.test');
select tests.seed_couple('${couple}','${sara}','${tomas}');
insert into juntia_data.savings_goals(id,group_id,name,goal_type,target_minor,created_by,created_at) values('${viaje}','${couple}','Viaje','travel',500000000,'${sara}',now()-interval '5 days');
${as(sara)}
-- «Fondo»: privada, con saldo cero porque lo consumió un gasto financiado con ella; archivada y reactivada al quitar el uso.
select public.create_goal(${k},'me','Fondo','emergency','900000000',null)->>'id' as fondo \\gset
select public.contribute_to_goal(${k},:'fondo','1000000',(${T})::text,'reserved') is not null;
select ${rule("goal_contribution",":'fondo'",`${T}+1`,{name:"Aporte al fondo",amount_kind:"fixed",amount_minor:"1000000",funding_mode:"reserved"})} as rule_fondo \\gset
select t->>'id' as tx_id,t->>'version' as tx_version from public.create_expense_with_goal(${k},'me','1000000','transport',(${T})::text,null,null,null,null,null,:'fondo','1000000','0') t \\gset
reset role; select version as fondo_v from juntia_data.savings_goals where id=:'fondo' \\gset
${as(sara)}
select public.archive_goal(${k},:'fondo',:fondo_v) is not null;
select public.remove_goal_usage(${k},:'tx_id',:tx_version) is not null;
-- «Viaje»: compartida, lograda después de dos aportes confirmados desde la programación privada de Sara.
select ${rule("goal_contribution",`'${viaje}'`,`${T}-2`,{name:"Aporte al viaje",amount_kind:"fixed",amount_minor:"2000000",funding_mode:"reserved"})} as rule_viaje \\gset
select public.confirm_contribution_occurrence(${k},:'rule_viaje',1,${T}-2,1,(${T}-2)::text,null) is not null;
select public.confirm_contribution_occurrence(${k},:'rule_viaje',2,${T}-1,1,(${T}-1)::text,null) is not null;
reset role; select version as viaje_v from juntia_data.savings_goals where id='${viaje}' \\gset
${as(sara)}
select public.complete_goal(${k},'${viaje}',:viaje_v) is not null;
-- Una pausa cerrada y una abierta.
select ${rule("expense","null",`${T}-3`,{name:"Gimnasio",amount_kind:"fixed",amount_minor:"5000000",category_id:"entertainment"})} as gym \\gset
select public.pause_recurring_rule(${k},:'gym',1) is not null; select public.resume_recurring_rule(${k},:'gym',2) is not null;
select ${rule("expense","null",`${T}-1`,{name:"Clases",amount_kind:"fixed",amount_minor:"8000000",category_id:"other"})} as classes \\gset
select public.pause_recurring_rule(${k},:'classes',1) is not null;
commit;`);
  const reads=()=>{
   const [user,owner]=runnerSql(`begin; set local timezone to 'America/Bogota'; ${as(sara)}
select jsonb_build_object(
 'details',(select jsonb_agg(public.recurring_rule_detail(o.id) order by o.created_at,o.id) from public.recurring_rules_overview o),
 'pending',(select coalesce(jsonb_agg(to_jsonb(p) order by p.planned_date,p.rule_id,p."position"),'[]') from public.recurring_pending('me',null,null,null,null) p),
 'calendar',(select coalesce(jsonb_agg(to_jsonb(c) order by c.planned_date,c.rule_id,c."position"),'[]') from public.recurring_occurrences_between(${T}-10,${T}+40,'any') c))::text;
reset role;
select jsonb_build_object(
 'goals',(select jsonb_agg(jsonb_build_object('name',g.name,'status',g.status,'version',g.version,'events',
   (select jsonb_agg(jsonb_build_object('v',e.goal_version,'status',e.status,'at',e.occurred_at) order by e.goal_version) from juntia_data.goal_status_events e where e.goal_id=g.id)) order by g.name)
  from juntia_data.savings_goals g where g.created_by='${sara}'),
 'anchors',(select jsonb_agg(jsonb_build_object('rule',r.id,'ack',r.goal_ack_version,'goal_version',g.version,'goal_status',g.status) order by r.id)
  from juntia_data.recurring_rules r join juntia_data.savings_goals g on g.id=r.goal_id where r.created_by='${sara}'))::text;
rollback;`).split(/\r?\n/).filter((l)=>l.startsWith("{"));
   return {user:JSON.parse(user),owner:JSON.parse(owner)};
  };
  const before=reads();
  // El caso que exige el camino administrativo: dos anclas por debajo de la versión de su meta, una lograda y otra reactivada.
  expect(before.owner.anchors).toHaveLength(2);
  for(const a of before.owner.anchors as {ack:number;goal_version:number}[])expect(a.ack).toBeLessThan(a.goal_version);
  expect((before.owner.anchors as {goal_status:string}[]).map(a=>a.goal_status).sort()).toEqual(["active","completed"]);
  expect(before.owner.goals.find((g:{name:string})=>g.name==="Fondo").events.map((e:{status:string})=>e.status)).toEqual(["archived","active"]);
  const pauses=(before.user.details as {rule:{name:string};pauses:{reason:string;ended_on:string|null;derived:boolean}[]}[]).flatMap(d=>d.pauses.map(p=>({name:d.rule.name,...p})));
  expect(pauses.filter(p=>p.derived).map(p=>p.name).sort()).toEqual(["Aporte al fondo","Aporte al viaje"]);
  expect(pauses.filter(p=>!p.derived).map(p=>[p.name,p.ended_on===null])).toEqual(expect.arrayContaining([["Gimnasio",false],["Clases",true]]));
  expect(before.user.pending.length).toBeGreaterThan(0);

  // Respaldo de las seis tablas, con el formato de pg_dump --column-inserts.
  const dump=runnerSql(`with rows as (
 select 'recurring_rules' t,to_jsonb(x) j from juntia_data.recurring_rules x where x.id in(${mine})
 union all select 'recurring_rule_versions',to_jsonb(x) from juntia_data.recurring_rule_versions x where x.rule_id in(${mine})
 union all select 'recurring_rule_pauses',to_jsonb(x) from juntia_data.recurring_rule_pauses x where x.rule_id in(${mine})
 union all select 'recurring_occurrences',to_jsonb(x) from juntia_data.recurring_occurrences x where x.rule_id in(${mine})
 union all select 'recurring_occurrence_links',to_jsonb(x) from juntia_data.recurring_occurrence_links x where x.occurrence_id in(select id from juntia_data.recurring_occurrences where rule_id in(${mine}))
 union all select 'goal_status_events',to_jsonb(x) from juntia_data.goal_status_events x where x.goal_id in(select id from juntia_data.savings_goals where created_by='${sara}'))
select 'INSERT INTO juntia_data.'||t||' ('||(select string_agg(quote_ident(c),', ' order by c) from jsonb_object_keys(j) c)||') VALUES ('
 ||(select string_agg(quote_nullable(j->>c),', ' order by c) from jsonb_object_keys(j) c)||');' from rows;`);
  expect(dump.split("\n").filter(l=>l.startsWith("INSERT INTO juntia_data.goal_status_events")).length).toBe(3);
  const ordered=orderRestoreData(dump);
  expect(ordered).toContain("set_config('juntia.restore_load','on',true)");
  expect(ordered.indexOf("set_config('juntia.restore_load','on',true)")).toBeLessThan(ordered.indexOf("INSERT INTO juntia_data.recurring_rules"));
  expect(ordered.indexOf("set_config('juntia.restore_load','off',true)")).toBeGreaterThan(ordered.lastIndexOf("INSERT INTO"));
  // Borrado y carga en una sola transacción, con las invariantes antes del COMMIT.
  runnerSql(`begin;
delete from juntia_data.recurring_occurrence_links where occurrence_id in(select id from juntia_data.recurring_occurrences where rule_id in(${mine}));
delete from juntia_data.recurring_occurrences where rule_id in(${mine}); delete from juntia_data.recurring_rule_pauses where rule_id in(${mine});
delete from juntia_data.recurring_rule_versions where rule_id in(${mine}); delete from juntia_data.recurring_rules where created_by='${sara}';
delete from juntia_data.goal_status_events where goal_id in(select id from juntia_data.savings_goals where created_by='${sara}');
${ordered}
${validation()}
commit;`);
  expect(reads()).toEqual(before);
  // Después de la carga, el ancla vuelve a sus reglas normales: crear sobre la meta lograda falla con goalNotOpen, y un insert
  // directo como juntia_writer con el indicador activo también falla (solo el dueño usa el camino administrativo).
  expect(()=>runnerSql(`begin; ${as(sara)} select ${rule("goal_contribution",`'${viaje}'`,T,{name:"Otro aporte",amount_kind:"fixed",amount_minor:"1000000",funding_mode:"reserved"})}; rollback;`))
   .toThrow(/goalNotOpen/);
  expect(()=>runnerSql(`begin; set local role juntia_writer; select set_config('juntia.restore_load','on',true);
insert into juntia_data.recurring_rules(id,kind,owner_user_id,goal_id,unit,"interval",origin_period_start,start_date,goal_ack_version,created_by,updated_by)
 values(gen_random_uuid(),'goal_contribution','${sara}','${viaje}','day',1,${T},${T},1,'${sara}','${sara}'); rollback;`)).toThrow(/recurrenceInvalid/);
 }finally{
  runnerSql(`begin; set local session_replication_role='replica';
delete from juntia_data.recurring_occurrence_links where occurrence_id in(select id from juntia_data.recurring_occurrences where rule_id in(${mine}));
delete from juntia_data.recurring_occurrences where rule_id in(${mine}); delete from juntia_data.recurring_rule_pauses where rule_id in(${mine});
delete from juntia_data.recurring_rule_versions where rule_id in(${mine}); delete from juntia_data.recurring_rules where created_by='${sara}';
delete from juntia_data.goal_status_events where goal_id in(select id from juntia_data.savings_goals where created_by='${sara}');
delete from juntia_data.goal_usage_allocations where entry_id in(select id from juntia_data.goal_ledger_entries where created_by='${sara}');
delete from juntia_data.goal_ledger_entries where created_by='${sara}'; delete from juntia_data.savings_goals where created_by='${sara}';
delete from juntia_data.transactions where created_by='${sara}'; delete from juntia_data.audit_events where actor_user_id in('${sara}','${tomas}');
delete from juntia_data.idempotency_records where actor_user_id in('${sara}','${tomas}');
delete from juntia_data.group_invitations where group_id='${couple}'; delete from juntia_data.group_members where group_id='${couple}';
delete from juntia_data.groups where id='${couple}'; commit;`);
 }
},TIMEOUT);

// 007 · PR B · T083 (research R14; data-model §8; F141-12): el descarte del módulo de Inicio sobrevive a respaldo, borrado
// y restauración: la misma fila y el mismo módulo (recuentos, entradas y «show») antes y después, con check-invariants.sql
// en la misma transacción, como el dueño.
it("007 B: home_dismissals y el módulo de Inicio idénticos tras respaldo, borrado y restauración",()=>{
 const sara=randomUUID(),tag=sara.slice(0,8);
 const as=`set local role authenticated; select set_config('request.jwt.claims','{"sub":"${sara}","role":"authenticated"}',true) is not null;`;
 const T="(now() at time zone 'America/Bogota')::date";
 try{
  runnerSql(`begin; set local timezone to 'America/Bogota';
select tests.create_user('${sara}','restore-home-sara-${tag}@seed.test');
${as}
select public.create_recurring_rule(gen_random_uuid()::text,'expense','me',null,'day',1,(${T}-3)::text,null,null,null,
 '{"name":"Gimnasio","amount_kind":"fixed","amount_minor":"5000000","category_id":"entertainment"}'::jsonb) is not null;
select public.dismiss_home_pending('me',public.home_pending_module('me')->'entries') is not null;
select public.dismiss_home_pending('us','[]'::jsonb) is not null;
commit;`);
  const read=()=>{
   const lines=runnerSql(`begin; set local timezone to 'America/Bogota'; ${as}
select jsonb_build_object('me',public.home_pending_module('me'),'us',public.home_pending_module('us'))::text;
reset role;
select coalesce(jsonb_agg(jsonb_build_object('context',d.context,'acknowledged',d.acknowledged,'dismissed_at',d.dismissed_at) order by d.context),'[]')::text
 from juntia_data.home_dismissals d where d.user_id='${sara}';
rollback;`).split(/\r?\n/).filter((l)=>l.startsWith("{")||l.startsWith("["));
   return {module:JSON.parse(lines[0]),rows:JSON.parse(lines[1])};
  };
  const before=read();
  expect(before.rows).toHaveLength(2);
  expect(before.module.me.show).toBe(false);
  expect(before.module.me.entries.length).toBeGreaterThan(0);
  const dump=runnerSql(`select 'INSERT INTO juntia_data.home_dismissals ('||(select string_agg(quote_ident(c),', ' order by c) from jsonb_object_keys(j) c)||') VALUES ('
 ||(select string_agg(quote_nullable(j->>c),', ' order by c) from jsonb_object_keys(j) c)||');'
 from (select to_jsonb(d) j from juntia_data.home_dismissals d where d.user_id='${sara}') x;`);
  expect(dump.split("\n").filter((l)=>l.startsWith("INSERT INTO juntia_data.home_dismissals"))).toHaveLength(2);
  runnerSql(`begin;
delete from juntia_data.home_dismissals where user_id='${sara}';
${orderRestoreData(dump)}
${validation()}
commit;`);
  expect(read()).toEqual(before);
 }finally{
  runnerSql(`begin; set local session_replication_role='replica';
delete from juntia_data.home_dismissals where user_id='${sara}';
delete from juntia_data.recurring_rule_versions where rule_id in(select id from juntia_data.recurring_rules where created_by='${sara}');
delete from juntia_data.recurring_rules where created_by='${sara}';
delete from juntia_data.audit_events where actor_user_id='${sara}'; delete from juntia_data.idempotency_records where actor_user_id='${sara}';
commit;`);
 }
},TIMEOUT);
