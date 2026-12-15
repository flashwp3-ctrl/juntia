-- 012 · Proyecciones y escenarios · pgTAP de las escrituras y la lectura (PR A, T007). ADR-025; data-model.md; V4. Las
-- cuatro escrituras con su versión esperada o la declaración vigente vista; la idempotencia resuelta ANTES de validar; la
-- auditoría; el conflicto de dos ediciones de un escenario de Nosotros sin escribir la segunda (FR-067); borrar un
-- escenario borra sus ajustes y deja auditoría sin contenido; la llamada directa inválida no escribe ni audita; ninguna
-- escritura inserta ni cambia filas de otras tablas (FR-001, FR-090); projection_inputs: sus errores, sus límites, la
-- versión exacta de cada instancia y lo que queda por regla; projection_export. Las dos sesiones que crean a la vez el
-- undécimo escenario las prueba la integración (tests/integration/projections.test.ts): pgTAP corre en una sola sesión.
-- Todo ficticio. Termina en rollback.
begin;
select no_plan();
set local timezone to 'America/Bogota';
-- SELECT directo como authenticated con USAGE temporal de prueba (como en 10a): no altera los grants de la app, que la
-- transacción revierte; los privilegios de tabla y la RLS siguen siendo los reales.
grant usage on schema juntia_data to authenticated;

select tests.create_user('a0120000-0000-4000-8000-0000000000c1','ana.proyfn@seed.test');
select tests.create_user('b0120000-0000-4000-8000-0000000000c2','bruno.proyfn@seed.test');
select tests.seed_couple('90120000-0000-4000-8000-0000000000c0','a0120000-0000-4000-8000-0000000000c1','b0120000-0000-4000-8000-0000000000c2');

create function pg_temp.err(q text) returns text language plpgsql as $$
declare st text; msg text; det text;
begin
 execute q; return 'ok';
exception when others then
 get stacked diagnostics st=returned_sqlstate,msg=message_text,det=pg_exception_detail;
 return st||'|'||msg||'|'||coalesce(det,'');
end $$;
create temp table k(name text primary key,v jsonb);
create function pg_temp.v(n text) returns jsonb language sql stable return (select v from k where name=n);
create function pg_temp.id(n text) returns uuid language sql stable
 return (select coalesce(v->>'id',v->>'item_id',v->>'rule_id',v->>'scenario_id',v->>'assumption_id')::uuid from k where name=n);
create function pg_temp.day(n integer) returns date language sql stable return (statement_timestamp() at time zone 'America/Bogota')::date+n;
create function pg_temp.adj(p_kind text,p_extra jsonb default '{}') returns jsonb language sql
 return jsonb_build_object('id',gen_random_uuid(),'position',1,'kind',p_kind,'starts_on',pg_temp.day(10))||p_extra;
grant execute on function pg_temp.err(text),pg_temp.v(text),pg_temp.id(text),pg_temp.day(integer),pg_temp.adj(text,jsonb) to authenticated;
grant select,insert,update on k to authenticated;

-- La huella de TODAS las tablas que estas escrituras no deben tocar, leída como dueño.
create function pg_temp.others() returns jsonb language plpgsql as $$
declare t text; out jsonb:='{}'; h text;
begin
 foreach t in array array['transactions','transaction_allocations','settlements','savings_goals','goal_ledger_entries','goal_usage_allocations',
  'goal_usage_confirmations','goal_status_events','recurring_rules','recurring_rule_versions','recurring_rule_pauses','recurring_occurrences',
  'recurring_occurrence_links','budgets','budget_versions','distributions','distribution_revisions','distribution_allocations',
  'distribution_shared_figures','distribution_provision_marks','credits','credit_events','credit_shares','net_worth_items','net_worth_snapshots',
  'net_worth_item_shares','net_worth_credit_links','goal_account_links','essential_expense_declarations','outings','outing_transactions',
  'capture_presets'] loop
  execute format('select md5(coalesce(string_agg(x::text,%L order by x::text),%L)) from juntia_data.%I x',',','',t) into h;
  out:=out||jsonb_build_object(t,h);
 end loop;
 return out;
end $$;
-- Lo escrito en las tablas de esta spec, con su auditoría y sus claves.
create function pg_temp.mine() returns jsonb language sql stable
 return jsonb_build_object(
  'assumptions',(select count(*) from juntia_data.projection_base_assumptions),
  'marks',(select jsonb_agg(jsonb_build_object('r',rule_id,'i',item_id,'v',version) order by rule_id) from juntia_data.projection_asset_payment_marks),
  'scenarios',(select jsonb_agg(to_jsonb(s) order by s.id) from juntia_data.projection_scenarios s),
  'adjustments',(select jsonb_agg(to_jsonb(a) order by a.scenario_id,a.id) from juntia_data.projection_adjustments a),
  'audit',(select count(*) from juntia_data.audit_events where entity_type like 'projection%'),
  'keys',(select count(*) from juntia_data.idempotency_records where action like 'projection%'));

select tests.authenticate_as('a0120000-0000-4000-8000-0000000000c1');
insert into k select 'gym',public.create_recurring_rule(gen_random_uuid()::text,'expense','me',null,'month',1,pg_temp.day(1)::text,
 jsonb_build_object('ref_day',extract(day from pg_temp.day(1))::int),null,null,
 '{"name":"Gimnasio","amount_kind":"fixed","amount_minor":"10000000","category_id":"home"}');
insert into k select 'seis',public.create_recurring_rule(gen_random_uuid()::text,'expense','me',null,'month',1,pg_temp.day(1)::text,
 jsonb_build_object('ref_day',extract(day from pg_temp.day(1))::int),null,6,
 '{"name":"Seis cuotas","amount_kind":"fixed","amount_minor":"35000000","category_id":"home"}');
insert into k select 'arriendo_nos',public.create_recurring_rule(gen_random_uuid()::text,'expense','us',null,'month',1,pg_temp.day(1)::text,
 jsonb_build_object('ref_day',extract(day from pg_temp.day(1))::int),null,null,
 '{"name":"Arriendo","amount_kind":"fixed","amount_minor":"200000000","category_id":"home","payer_user_id":"a0120000-0000-4000-8000-0000000000c1","split_mode":"equal","parts":{"a0120000-0000-4000-8000-0000000000c1":"100000000","b0120000-0000-4000-8000-0000000000c2":"100000000"}}');
insert into k select 'meta',public.create_goal(gen_random_uuid()::text,'me','Fondo','emergency','1000000000',null);
insert into k select 'casa',public.create_net_worth_item(gen_random_uuid()::text,'me','asset','home','Apartamento');
reset role;
create temp table base as select pg_temp.others() as o;

-- =====================================================================================================================
-- Supuestos de la base: declaración vigente vista, idempotencia, fecha del servidor, auditoría.
-- =====================================================================================================================
select tests.authenticate_as('a0120000-0000-4000-8000-0000000000c1');
insert into k select 'd1',public.projection_declare_base_assumptions('d0120000-0000-4000-8000-000000000001','me','fixed',24,null,array['on_demand'],true,'30000000');
select is(pg_temp.v('d1')->>'status','ok','supuestos · primera declaración');
select is(pg_temp.v('d1')->>'declared_on',pg_temp.day(0)::text,'supuestos · la fecha es la del servidor');
select is(pg_temp.err($q$select public.projection_declare_base_assumptions(gen_random_uuid()::text,'me','none',12,null,array['on_demand'],true)$q$),
 'JT924|projectionAssumptionsConflict|'||pg_temp.id('d1'),'supuestos · otra declaración vigente: conflicto con la nueva');
select is(public.projection_declare_base_assumptions('d0120000-0000-4000-8000-000000000001','me','fixed',24,null,array['on_demand'],true,'30000000')->>'status',
 'completed','supuestos · el reintento devuelve lo guardado aunque ya no pasaría');
select is(pg_temp.err($q$select public.projection_declare_base_assumptions('d0120000-0000-4000-8000-000000000001','me','none',24,null,array['on_demand'],true)$q$),
 'JT008|idempotencyKeyReused|','supuestos · misma clave, otra carga');
insert into k select 'd2',public.projection_declare_base_assumptions(gen_random_uuid()::text,'me','range',36,pg_temp.id('d1'),array['on_demand','term'],false,null,'100','200');
select is(pg_temp.v('d2')->>'status','ok','supuestos · la segunda, con la vigente vista');
select lives_ok($q$select public.projection_declare_base_assumptions(gen_random_uuid()::text,'us','none',60)$q$,'supuestos · Nosotros solo el horizonte');
select is((public.projection_inputs('me')->'assumptions'->>'default_horizon_months')::int,36,'supuestos · rige la última');
reset role;
select is((select count(*)::int from juntia_data.audit_events where entity_type='projection_assumption' and action='create'),3,'supuestos · tres auditorías');

-- =====================================================================================================================
-- Escenarios: crear, reemplazar, conflicto, idempotencia, borrar.
-- =====================================================================================================================
select tests.authenticate_as('a0120000-0000-4000-8000-0000000000c1');
insert into k select 'adj_gym',pg_temp.adj('expense_monthly',jsonb_build_object('rule_id',pg_temp.id('gym'),'amount_minor','0'));
insert into k select 'adj_inv',pg_temp.adj('invest','{"amount_minor":"100000000","position":2,"rate_ea_millionths":90000}');
insert into k select 'e1',public.projection_save_scenario('e0120000-0000-4000-8000-000000000001','me','  Sin gimnasio ',24,
 jsonb_build_array(pg_temp.v('adj_gym'),pg_temp.v('adj_inv')));
select is((select (name,horizon_months,version)::text from juntia_data.projection_scenarios where id=pg_temp.id('e1')),'("Sin gimnasio",24,1)','escenario · creado, nombre recortado');
select is((select count(*)::int from juntia_data.projection_adjustments where scenario_id=pg_temp.id('e1')),2,'escenario · dos ajustes');
select is(public.projection_save_scenario('e0120000-0000-4000-8000-000000000001','me','  Sin gimnasio ',24,
 jsonb_build_array(pg_temp.v('adj_gym'),pg_temp.v('adj_inv')))->>'scenario_id',pg_temp.id('e1')::text,'escenario · el reintento no crea otro');
insert into k select 'adj_inv_at',to_jsonb(created_at) from juntia_data.projection_adjustments where id=(pg_temp.v('adj_inv')->>'id')::uuid;
insert into k select 'e1b',public.projection_save_scenario(gen_random_uuid()::text,'me','Sin gimnasio',12,
 jsonb_build_array(pg_temp.v('adj_inv')||'{"position":1}',pg_temp.adj('invest','{"amount_minor":"200","position":2}')),pg_temp.id('e1'),1);
select is(pg_temp.v('e1b')->>'version','2','escenario · versión 2');
select is((select array_agg(position::int order by position)::text from juntia_data.projection_adjustments where scenario_id=pg_temp.id('e1')),'{1,2}','escenario · posiciones');
select ok(not exists(select 1 from juntia_data.projection_adjustments where id=(pg_temp.v('adj_gym')->>'id')::uuid),'escenario · lo que no viene se borra');
select is((select to_jsonb(created_at) from juntia_data.projection_adjustments where id=(pg_temp.v('adj_inv')->>'id')::uuid),pg_temp.v('adj_inv_at'),
 'escenario · el que no cambió no se volvió a insertar');
select is(pg_temp.err(format($q$select public.projection_save_scenario(gen_random_uuid()::text,'me','Otro',12,'[]',%L,1)$q$,pg_temp.id('e1'))),
 'JT922|projectionVersionConflict|2','escenario · versión vieja');
select is(pg_temp.err(format($q$select public.projection_save_scenario(gen_random_uuid()::text,'me','Otro',12,'[]',%L)$q$,pg_temp.id('e1'))),
 'JT922|projectionVersionConflict|2','escenario · reemplazar exige la versión');
select is(pg_temp.err($q$select public.projection_save_scenario(gen_random_uuid()::text,'me','Otro',12,'[]',null,1)$q$),
 'JT923|projectionInvalid|expectedVersion','escenario · versión sin escenario');
-- FR-067: Ana y Bruno editan a la vez el mismo escenario de Nosotros.
insert into k select 'nos',public.projection_save_scenario(gen_random_uuid()::text,'us','De los dos',12,'[]');
reset role;
select tests.authenticate_as('b0120000-0000-4000-8000-0000000000c2');
select lives_ok(format($q$select public.projection_save_scenario(gen_random_uuid()::text,'us','De los dos, por Bruno',12,%L::jsonb,%L,1)$q$,
 jsonb_build_array(pg_temp.adj('expense_once','{"label":"Nevera","amount_minor":"300000000"}')),pg_temp.id('nos')),'Nosotros · Bruno guarda primero');
reset role;
create temp table m as select pg_temp.mine() as s;
grant select on m to authenticated;
select tests.authenticate_as('a0120000-0000-4000-8000-0000000000c1');
select is(pg_temp.err(format($q$select public.projection_save_scenario('e0120000-0000-4000-8000-000000000002','us','De Ana',12,'[]',%L,1)$q$,pg_temp.id('nos'))),
 'JT922|projectionVersionConflict|2','Nosotros · Ana recibe el conflicto');
reset role;
select is(pg_temp.mine(),(select s from m),'Nosotros · y no se escribió nada, ni auditoría ni clave');

-- =====================================================================================================================
-- La llamada directa inválida: sin escribir ni auditar.
-- =====================================================================================================================
select tests.authenticate_as('a0120000-0000-4000-8000-0000000000c1');
reset role;
create temp table neg(name text,q text);
grant select,insert on neg to authenticated;
select tests.authenticate_as('a0120000-0000-4000-8000-0000000000c1');
insert into neg values
 ('elemento ajeno o inexistente',format($q$select public.projection_save_scenario(gen_random_uuid()::text,'me','N',12,%L::jsonb)$q$,
   jsonb_build_array(pg_temp.adj('expense_monthly',jsonb_build_object('rule_id',gen_random_uuid(),'amount_minor','0'))))),
 ('matriz inválida',format($q$select public.projection_save_scenario(gen_random_uuid()::text,'me','N',12,%L::jsonb)$q$,
   jsonb_build_array(pg_temp.adj('invest','{"amount_minor":"100","label":"x"}')))),
 ('tipo que no vale en el contexto',format($q$select public.projection_save_scenario(gen_random_uuid()::text,'us','N',12,%L::jsonb)$q$,
   jsonb_build_array(pg_temp.adj('invest','{"amount_minor":"100"}')))),
 ('importe cero',format($q$select public.projection_save_scenario(gen_random_uuid()::text,'me','N',12,%L::jsonb)$q$,
   jsonb_build_array(pg_temp.adj('invest','{"amount_minor":"0"}')))),
 ('no múltiplo de 100',format($q$select public.projection_save_scenario(gen_random_uuid()::text,'me','N',12,%L::jsonb)$q$,
   jsonb_build_array(pg_temp.adj('invest','{"amount_minor":"199"}')))),
 ('tasa fuera de rango',format($q$select public.projection_save_scenario(gen_random_uuid()::text,'me','N',12,%L::jsonb)$q$,
   jsonb_build_array(pg_temp.adj('invest','{"amount_minor":"100","rate_ea_millionths":1000001}')))),
 ('tasa que no cabe en un entero',format($q$select public.projection_save_scenario(gen_random_uuid()::text,'me','N',12,%L::jsonb)$q$,
   jsonb_build_array(pg_temp.adj('invest','{"amount_minor":"100","rate_ea_millionths":99999999999}')))),
 ('horizonte 61',$q$select public.projection_save_scenario(gen_random_uuid()::text,'me','N',61,'[]')$q$),
 ('ajustes que no son una lista',$q$select public.projection_save_scenario(gen_random_uuid()::text,'me','N',12,'{}')$q$),
 ('supuestos con importe no múltiplo',format($q$select public.projection_declare_base_assumptions(gen_random_uuid()::text,'me','fixed',12,%L,array['on_demand'],true,'150')$q$,pg_temp.id('d2'))),
 ('contexto desconocido',$q$select public.projection_declare_base_assumptions(gen_random_uuid()::text,'them','none',12)$q$);
reset role;
delete from m;
insert into m select pg_temp.mine();
select tests.authenticate_as('a0120000-0000-4000-8000-0000000000c1');
select matches(pg_temp.err(n.q),'^JT9(23|24|25)\|','rechazo: '||n.name) from neg n;
reset role;
select is(pg_temp.mine(),(select s from m),'ningún rechazo escribe ni audita');

-- =====================================================================================================================
-- La marca: versión, auditoría, idempotencia.
-- =====================================================================================================================
select tests.authenticate_as('a0120000-0000-4000-8000-0000000000c1');
insert into k select 'mk',public.projection_set_asset_mark('f0120000-0000-4000-8000-000000000001',pg_temp.id('gym'),pg_temp.id('casa'));
select is(pg_temp.v('mk')->>'version','1','marca · versión 1');
select is(public.projection_set_asset_mark('f0120000-0000-4000-8000-000000000001',pg_temp.id('gym'),pg_temp.id('casa'))->>'status','completed','marca · reintento');
select is(public.projection_set_asset_mark(gen_random_uuid()::text,pg_temp.id('gym'),null,1)->>'version','2','marca · quitada');
reset role;
select is((select string_agg(action,',' order by "after"->>'version') from juntia_data.audit_events where entity_type='projection_asset_mark'),'link,unlink','marca · auditoría');

-- =====================================================================================================================
-- Borrar un escenario.
-- =====================================================================================================================
select tests.authenticate_as('a0120000-0000-4000-8000-0000000000c1');
select is(pg_temp.err(format($q$select public.projection_delete_scenario(gen_random_uuid()::text,%L,1)$q$,pg_temp.id('e1'))),
 'JT922|projectionVersionConflict|2','borrar · versión vieja');
select lives_ok(format($q$select public.projection_delete_scenario('e0120000-0000-4000-8000-000000000003',%L,2)$q$,pg_temp.id('e1')),'borrar');
select is(public.projection_delete_scenario('e0120000-0000-4000-8000-000000000003',pg_temp.id('e1'),2)->>'status','completed','borrar · reintento');
reset role;
select is((select count(*)::int from juntia_data.projection_adjustments where scenario_id=pg_temp.id('e1')),0,'borrar · sin ajustes');
select is((select "before" from juntia_data.audit_events where entity_type='projection_scenario' and action='delete' and entity_id=pg_temp.id('e1')),
 '{"context":"me","version":2}'::jsonb,'borrar · auditoría sin el contenido');

select is(pg_temp.others(),(select o from base),'FR-001 · ninguna escritura tocó otras tablas');

-- =====================================================================================================================
-- La lectura.
-- =====================================================================================================================
select tests.authenticate_as('a0120000-0000-4000-8000-0000000000c1');
select is(pg_temp.err($q$select public.projection_inputs('me',0)$q$),'JT923|projectionInvalid|horizonMonths','lectura · horizonte 0');
select is(pg_temp.err($q$select public.projection_inputs('me',61)$q$),'JT923|projectionInvalid|horizonMonths','lectura · más de 60 meses');
select lives_ok($q$select public.projection_inputs('me',60)$q$,'lectura · 60 meses');
select is(pg_temp.err($q$select public.projection_inputs('them',1)$q$),'JT923|projectionInvalid|context','lectura · contexto');
select is(pg_temp.err($q$select public.projection_inputs('me',1,array[gen_random_uuid(),gen_random_uuid(),gen_random_uuid()])$q$),
 'JT923|projectionInvalid|scenarios','lectura · tres escenarios');
-- R4: el horizonte efectivo sale de lo pedido o de los supuestos (36 los de Ana, arriba).
select is((public.projection_inputs('me')->>'horizon_months')::int,36,'lectura · sin pedirlo, el declarado');
select is((public.projection_inputs('me',3)->>'horizon_months')::int,3,'lectura · el pedido');
-- F198-01: abrir un escenario pide 60 meses y la lectura se recorta al horizonte del escenario elegido, y lo trae.
select is((public.projection_inputs('us',60,array[pg_temp.id('nos')])->>'horizon_months')::int,12,'lectura · recortada al horizonte del escenario');
select is(jsonb_array_length(public.projection_inputs('us',60,array[pg_temp.id('nos')])->'selected'),1,'lectura · con el escenario elegido');
insert into k select 'in',public.projection_inputs('me',12);
select is(pg_temp.v('in')->>'today',pg_temp.day(0)::text,'lectura · un hoy');
select ok(not exists(select 1 from jsonb_array_elements(pg_temp.v('in')->'occurrences') o where not exists(
  select 1 from jsonb_array_elements(pg_temp.v('in')->'versions') v where v->>'rule_id'=o->>'rule_id' and v->>'version_no'=o->>'version_no')),
 'lectura · cada instancia con su versión');
select ok(not exists(select 1 from jsonb_array_elements(pg_temp.v('in')->'occurrences') o
  where (o->>'planned_date')::date<date_trunc('month',pg_temp.day(0))::date or (o->>'planned_date')::date>=(date_trunc('month',pg_temp.day(0))+interval '13 months')::date),
 'lectura · acotada del día 1 del mes al fin pedido');
select is((select array_agg(c->>'name')::text from jsonb_array_elements(pg_temp.v('in')->'commitments') c),'{"Seis cuotas"}',
 'lectura · por regla, solo la que tiene fin');
select is((select jsonb_array_length(c->'occurrences') from jsonb_array_elements(pg_temp.v('in')->'commitments') c),6,'lectura · sus seis instancias');
select is((select count(*)::int from jsonb_array_elements(public.projection_inputs('me',1)->'commitments') c
  cross join lateral jsonb_array_elements(c->'occurrences')),6,'lectura · lo que queda no depende del horizonte');
select is((select array_agg(distinct o->>'context' order by o->>'context')::text from jsonb_array_elements(pg_temp.v('in')->'occurrences') o),'{me,us}',
 'lectura · en Yo, también las de Nosotros para «tu parte»');
select ok((select bool_and(o->>'context'='us') from jsonb_array_elements(public.projection_inputs('us',4)->'occurrences') o),
 'lectura · Nosotros solo lo de Nosotros');
select is(jsonb_array_length(pg_temp.v('in')->'marks'),1,'lectura · la marca quitada viaja con su versión');
select is(jsonb_array_length(pg_temp.v('in')->'goals'),1,'lectura · metas');

-- La exportación: la historia de supuestos, marcas y escenarios, sin cifras calculadas.
insert into k select 'ex',public.projection_export();
select is(jsonb_array_length(pg_temp.v('ex')->'assumptions'),3,'exportación · tres declaraciones (dos de Yo y una de Nosotros)');
select is(jsonb_array_length(pg_temp.v('ex')->'marks'),1,'exportación · la marca');
select is((select array_agg(s->>'name')::text from jsonb_array_elements(pg_temp.v('ex')->'scenarios') s),'{"De los dos, por Bruno"}','exportación · escenarios');
select is(jsonb_array_length(pg_temp.v('ex')->'scenarios'->0->'adjustments'),1,'exportación · con sus ajustes');
reset role;

select * from finish();
rollback;
