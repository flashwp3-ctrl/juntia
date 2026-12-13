-- 011 · Flujo y liquidez · pgTAP de las escrituras y la lectura (PR A, T007). ADR-024 §5 y §6; data-model.md; V4. Las tres
-- escrituras con su versión esperada o la declaración vigente vista; la idempotencia resuelta ANTES de validar (un reintento
-- con la misma clave devuelve el resultado original aunque ya no pasaría la validación); la auditoría; el conflicto de una
-- segunda declaración en Nosotros sin escribir (FR-074); la prueba negativa de llamada directa como authenticated (meta o
-- cuenta ajenas, importe cero o no múltiplo de 100, fecha futura): rechazo sin escribir ni auditar; y que ninguna escritura
-- inserte ni cambie filas de otras tablas (FR-086). La lectura cash_flow_month: sus errores, la versión exacta de cada
-- instancia y lo que falta de un compromiso leído por regla (C-15; R4). El bloqueo con dos sesiones concurrentes (FOR
-- UPDATE de la meta; pg_advisory_xact_lock del contexto) lo prueba la integración (tests/integration/cash-flow.test.ts):
-- pgTAP corre en una sola sesión. Todo ficticio. Termina en rollback.
begin;
select no_plan();
set local timezone to 'America/Bogota';

select tests.create_user('a0110000-0000-4000-8000-0000000000c1','ana.flujofn@seed.test');
select tests.create_user('b0110000-0000-4000-8000-0000000000c2','bruno.flujofn@seed.test');
select tests.seed_couple('90110000-0000-4000-8000-0000000000c0','a0110000-0000-4000-8000-0000000000c1','b0110000-0000-4000-8000-0000000000c2');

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
 return (select coalesce(v->>'id',v->>'item_id',v->>'rule_id',v->>'declaration_id')::uuid from k where name=n);
create function pg_temp.month() returns date language sql stable return date_trunc('month',(statement_timestamp() at time zone 'America/Bogota'))::date;
grant execute on function pg_temp.err(text),pg_temp.v(text),pg_temp.id(text),pg_temp.month() to authenticated;
grant select,insert,update on k to authenticated;
create temp table rd(name text primary key,s jsonb);
grant insert on rd to authenticated;
create function pg_temp.rd(n text) returns jsonb language sql stable return (select s from rd where name=n);

-- La huella de TODAS las tablas que estas escrituras no deben tocar (FR-086), leída como dueño.
create function pg_temp.others() returns jsonb language plpgsql as $$
declare t text; out jsonb:='{}'; h text;
begin
 foreach t in array array['transactions','transaction_allocations','settlements','savings_goals','goal_ledger_entries','goal_usage_allocations',
  'goal_usage_confirmations','goal_status_events','recurring_rules','recurring_rule_versions','recurring_rule_pauses','recurring_occurrences',
  'recurring_occurrence_links','budgets','budget_versions','distributions','distribution_revisions','distribution_allocations',
  'distribution_shared_figures','distribution_provision_marks','credits','credit_events','credit_shares','net_worth_items','net_worth_snapshots',
  'net_worth_item_shares','net_worth_credit_links','outings','outing_transactions','capture_presets'] loop
  execute format('select md5(coalesce(string_agg(x::text,%L order by x::text),%L)) from juntia_data.%I x',',','',t) into h;
  out:=out||jsonb_build_object(t,h);
 end loop;
 return out;
end $$;
-- Lo que hay escrito en las tablas de esta spec, con su auditoría y sus claves.
create function pg_temp.mine() returns jsonb language sql stable
 return jsonb_build_object('links',(select jsonb_agg(jsonb_build_object('g',goal_id,'i',item_id,'v',version) order by goal_id) from juntia_data.goal_account_links),
  'essential',(select count(*) from juntia_data.essential_expense_declarations),
  'audit',(select count(*) from juntia_data.audit_events where entity_type in ('goal_account_link','essential_expense')),
  'keys',(select count(*) from juntia_data.idempotency_records where action in ('link_goal_to_account','unlink_goal_from_account','declare_essential_expense')));

-- Montaje como Ana: metas y cuentas de Yo y de Nosotros.
select tests.authenticate_as('a0110000-0000-4000-8000-0000000000c1');
insert into k select 'meta',public.create_goal(gen_random_uuid()::text,'me','Fondo','emergency','1000000000',null);
insert into k select 'meta2',public.create_goal(gen_random_uuid()::text,'me','Viaje','travel','1000000000',null);
insert into k select 'meta_nos',public.create_goal(gen_random_uuid()::text,'us','Casa','home','1000000000',null);
insert into k select 'ahorros',public.create_net_worth_item(gen_random_uuid()::text,'me','account','savings','Ahorros');
insert into k select 'cdt',public.create_net_worth_item(gen_random_uuid()::text,'me','account','cdt','CDT',p_availability=>'term');
insert into k select 'casa',public.create_net_worth_item(gen_random_uuid()::text,'me','asset','home','Apartamento');
insert into k select 'cuenta_nos',public.create_net_worth_item(gen_random_uuid()::text,'us','account','checking','Cuenta de los dos');
insert into k select 'vieja',public.create_net_worth_item(gen_random_uuid()::text,'me','account','cash','Billetera vieja');
select public.archive_net_worth_item(gen_random_uuid()::text,pg_temp.id('vieja'),1);
reset role;
create temp table base as select pg_temp.others() as o;

-- =====================================================================================================================
-- Vincular y desvincular (C-9; FR-050 a FR-053).
-- =====================================================================================================================
select tests.authenticate_as('a0110000-0000-4000-8000-0000000000c1');
insert into k select 'l1',public.link_goal_to_account('11000000-0011-4000-8000-000000000001',pg_temp.id('meta'),pg_temp.id('ahorros'),null);
insert into rd select 'l1_replay',public.link_goal_to_account('11000000-0011-4000-8000-000000000001',pg_temp.id('meta'),pg_temp.id('ahorros'),null);
insert into rd select 'l1_other_payload',to_jsonb(pg_temp.err(format($q$select public.link_goal_to_account('11000000-0011-4000-8000-000000000001',%L,%L,null)$q$,
 pg_temp.id('meta'),pg_temp.id('cdt'))));
insert into rd select 'l_null_again',to_jsonb(pg_temp.err(format($q$select public.link_goal_to_account(gen_random_uuid()::text,%L,%L,null)$q$,pg_temp.id('meta'),pg_temp.id('cdt'))));
insert into rd select 'l_stale',to_jsonb(pg_temp.err(format($q$select public.link_goal_to_account(gen_random_uuid()::text,%L,%L,7)$q$,pg_temp.id('meta'),pg_temp.id('cdt'))));
insert into k select 'l2',public.link_goal_to_account('11000000-0011-4000-8000-000000000002',pg_temp.id('meta'),pg_temp.id('cdt'),1);
insert into k select 'u1',public.unlink_goal_from_account('11000000-0011-4000-8000-000000000003',pg_temp.id('meta'),2);
insert into rd select 'u_again',to_jsonb(pg_temp.err(format($q$select public.unlink_goal_from_account(gen_random_uuid()::text,%L,3)$q$,pg_temp.id('meta'))));
insert into rd select 'l_old',to_jsonb(pg_temp.err(format($q$select public.link_goal_to_account(gen_random_uuid()::text,%L,%L,2)$q$,pg_temp.id('meta'),pg_temp.id('ahorros'))));
-- Idempotencia antes de validar: el reintento de l2 (versión esperada 1, ya superada) devuelve el resultado original.
insert into rd select 'l2_replay',public.link_goal_to_account('11000000-0011-4000-8000-000000000002',pg_temp.id('meta'),pg_temp.id('cdt'),1);
insert into rd select 'u1_replay',public.unlink_goal_from_account('11000000-0011-4000-8000-000000000003',pg_temp.id('meta'),2);
insert into k select 'l3',public.link_goal_to_account(gen_random_uuid()::text,pg_temp.id('meta'),pg_temp.id('ahorros'),3);
insert into k select 'l_nos',public.link_goal_to_account(gen_random_uuid()::text,pg_temp.id('meta_nos'),pg_temp.id('cuenta_nos'),null);
-- Una cuenta puede tener varias metas.
insert into k select 'l_meta2',public.link_goal_to_account(gen_random_uuid()::text,pg_temp.id('meta2'),pg_temp.id('ahorros'),null);
reset role;
select is(pg_temp.v('l1'),jsonb_build_object('status','ok','goal_id',pg_temp.id('meta'),'item_id',pg_temp.id('ahorros'),'version',1),'vincular · nace en la versión 1');
select is(pg_temp.rd('l1_replay'),pg_temp.v('l1')||'{"status":"completed"}','vincular · la misma clave devuelve el resultado original');
select is(pg_temp.rd('l1_other_payload')#>>'{}','JT008|idempotencyKeyReused|','vincular · la misma clave con otra petición: JT008');
select is(pg_temp.rd('l_null_again')#>>'{}','JT903|cashFlowLinkConflict|1','vincular · versión esperada nula con un vínculo existente: conflicto, con la vigente');
select is(pg_temp.rd('l_stale')#>>'{}','JT903|cashFlowLinkConflict|1','vincular · una versión que no es la vigente');
select is(pg_temp.v('l2')->'version','2'::jsonb,'cambiar de cuenta · versión 2');
select is(pg_temp.v('u1'),jsonb_build_object('status','ok','goal_id',pg_temp.id('meta'),'item_id',null,'version',3),'desvincular · item_id nulo y versión 3');
select is(pg_temp.rd('u_again')#>>'{}','JT903|cashFlowLinkConflict|3','desvincular · uno ya sin cuenta: conflicto');
select is(pg_temp.rd('l_old')#>>'{}','JT903|cashFlowLinkConflict|3','vincular · con la versión de antes de desvincular: rechazo (la fila se conservó)');
select is(pg_temp.rd('l2_replay'),pg_temp.v('l2')||'{"status":"completed"}','idempotencia · el reintento de un cambio ya superado devuelve el original (F178-02)');
select is(pg_temp.rd('u1_replay'),pg_temp.v('u1')||'{"status":"completed"}','idempotencia · el reintento de desvincular, también');
select is(pg_temp.v('l3')->'version','4'::jsonb,'vincular de nuevo · con la versión vigente, versión 4');
select is((select count(*) from juntia_data.goal_account_links where goal_id=pg_temp.id('meta')),1::bigint,'vínculo · una sola fila por meta en toda su historia');
select is((select count(*) from juntia_data.goal_account_links where item_id=pg_temp.id('ahorros')),2::bigint,'vínculo · una cuenta con varias metas');
select is((select jsonb_agg(jsonb_build_object('a',action,'b',"before"->'version','v',"after"->'version') order by ("after"->>'version')::integer) from juntia_data.audit_events
  where entity_type='goal_account_link' and entity_id=pg_temp.id('meta')),
 '[{"a":"link","b":null,"v":1},{"a":"link","b":1,"v":2},{"a":"unlink","b":2,"v":3},{"a":"link","b":3,"v":4}]'::jsonb,
 'auditoría · cada vínculo, cambio y desvínculo, una vez (los reintentos no auditan)');

-- =====================================================================================================================
-- Declarar el gasto esencial (C-10; FR-061, FR-064, FR-074).
-- =====================================================================================================================
select tests.authenticate_as('a0110000-0000-4000-8000-0000000000c1');
insert into k select 'e1',public.declare_essential_expense('11000000-0011-4000-8000-000000000011','me','195000000',null,null);
insert into rd select 'e_none_again',to_jsonb(pg_temp.err($q$select public.declare_essential_expense(gen_random_uuid()::text,'me','200000000',null,null)$q$));
insert into k select 'e2',public.declare_essential_expense(gen_random_uuid()::text,'me','195000000',pg_temp.id('e1'),null);
-- El reintento de e1 (vigente vista «ninguna», ya superada) devuelve el original.
insert into rd select 'e1_replay',public.declare_essential_expense('11000000-0011-4000-8000-000000000011','me','195000000',null,null);
insert into k select 'e_nos',public.declare_essential_expense(gen_random_uuid()::text,'us','300000000',null,null);
select tests.authenticate_as('b0110000-0000-4000-8000-0000000000c2');
-- FR-074: Bruno declaró viendo «ninguna»; Ana ya declaró: conflicto con la vigente nueva, sin escribir.
insert into rd select 'e_nos_bruno',to_jsonb(pg_temp.err($q$select public.declare_essential_expense(gen_random_uuid()::text,'us','280000000',null,null)$q$));
insert into k select 'e_nos2',public.declare_essential_expense(gen_random_uuid()::text,'us','280000000',pg_temp.id('e_nos'),null);
reset role;
select is(pg_temp.v('e1')->>'amount_minor','195000000','declarar · el importe vuelve como texto');
select is(pg_temp.v('e1')->>'declared_on',(statement_timestamp() at time zone 'America/Bogota')::date::text,'declarar · sin fecha, la de hoy en Bogotá');
select is(pg_temp.rd('e_none_again')#>>'{}','JT905|cashFlowEssentialConflict|'||pg_temp.id('e1'),'declarar · viendo «ninguna» con una vigente: conflicto, con su id');
select is(pg_temp.rd('e1_replay'),pg_temp.v('e1')||'{"status":"completed"}','idempotencia · el reintento de una declaración ya superada devuelve el original');
select is((select count(*) from juntia_data.essential_expense_declarations where owner_user_id='a0110000-0000-4000-8000-0000000000c1'),2::bigint,
 'declarar · «sin cambio» es una fila nueva; el reintento no escribe');
select is((select jsonb_agg(action order by entity_id=pg_temp.id('e2')) from juntia_data.audit_events where entity_type='essential_expense'
  and entity_id in (pg_temp.id('e1'),pg_temp.id('e2'))),'["create","confirm"]'::jsonb,'auditoría · declarar y confirmar sin cambio');
select is(pg_temp.rd('e_nos_bruno')#>>'{}','JT905|cashFlowEssentialConflict|'||pg_temp.id('e_nos'),'Nosotros · la segunda declaración simultánea: conflicto (FR-074)');
select is((select author_user_id from juntia_data.essential_expense_declarations where id=pg_temp.id('e_nos2')),'b0110000-0000-4000-8000-0000000000c2'::uuid,
 'Nosotros · cualquiera de los dos declara, con la vigente vista');
select is((select count(*) from juntia_data.essential_expense_declarations where group_id is not null),2::bigint,'Nosotros · el conflicto no escribió');

-- =====================================================================================================================
-- Prueba negativa de llamada directa (V4): como authenticated, entradas no válidas. Rechazo sin escribir ni auditar.
-- =====================================================================================================================
create temp table before_neg as select pg_temp.mine() as m;
create temp table neg(d text,have text,want text);
grant insert on neg to authenticated;
select tests.authenticate_as('a0110000-0000-4000-8000-0000000000c1');
insert into neg select d,pg_temp.err(q),want from (values
 ('importe cero',$q$select public.declare_essential_expense(gen_random_uuid()::text,'me','0',$q$||quote_literal(pg_temp.id('e2'))||$q$,null)$q$,'JT904|cashFlowInvalid|amount'),
 ('importe no múltiplo de 100',$q$select public.declare_essential_expense(gen_random_uuid()::text,'me','195000050',$q$||quote_literal(pg_temp.id('e2'))||$q$,null)$q$,
  'JT904|cashFlowInvalid|amount'),
 ('importe negativo',$q$select public.declare_essential_expense(gen_random_uuid()::text,'me','-100',$q$||quote_literal(pg_temp.id('e2'))||$q$,null)$q$,'JT904|cashFlowInvalid|amount'),
 ('importe con decimales',$q$select public.declare_essential_expense(gen_random_uuid()::text,'me','1950000.5',$q$||quote_literal(pg_temp.id('e2'))||$q$,null)$q$,
  'JT904|cashFlowInvalid|amount'),
 ('importe sobre el tope',$q$select public.declare_essential_expense(gen_random_uuid()::text,'me','100000000000',$q$||quote_literal(pg_temp.id('e2'))||$q$,null)$q$,
  'JT904|cashFlowInvalid|amount'),
 ('fecha futura',$q$select public.declare_essential_expense(gen_random_uuid()::text,'me','195000000',$q$||quote_literal(pg_temp.id('e2'))||$q$,current_date+1)$q$,
  'JT904|cashFlowInvalid|declaredOn'),
 ('contexto desconocido',$q$select public.declare_essential_expense(gen_random_uuid()::text,'todos','195000000',null,null)$q$,'JT904|cashFlowInvalid|context'),
 ('clave no válida',$q$select public.declare_essential_expense('no-es-uuid','me','195000000',null,null)$q$,'JT009|invalidIdempotencyKey|'),
 ('meta inexistente',$q$select public.link_goal_to_account(gen_random_uuid()::text,gen_random_uuid(),$q$||quote_literal(pg_temp.id('cdt'))||$q$,null)$q$,
  'JT901|cashFlowGoalNotFound|'),
 ('cuenta inexistente',$q$select public.link_goal_to_account(gen_random_uuid()::text,$q$||quote_literal(pg_temp.id('meta'))||$q$,gen_random_uuid(),4)$q$,
  'JT902|cashFlowAccountNotFound|'),
 ('sin cuenta',$q$select public.link_goal_to_account(gen_random_uuid()::text,$q$||quote_literal(pg_temp.id('meta'))||$q$,null,4)$q$,'JT904|cashFlowInvalid|item'),
 ('un bien no es una cuenta',$q$select public.link_goal_to_account(gen_random_uuid()::text,$q$||quote_literal(pg_temp.id('meta'))||$q$,$q$||quote_literal(pg_temp.id('casa'))||$q$,4)$q$,
  'JT906|cashFlowLinkNotAllowed|'),
 ('una cuenta archivada',$q$select public.link_goal_to_account(gen_random_uuid()::text,$q$||quote_literal(pg_temp.id('meta'))||$q$,$q$||quote_literal(pg_temp.id('vieja'))||$q$,4)$q$,
  'JT906|cashFlowLinkNotAllowed|'),
 ('desvincular sin versión',$q$select public.unlink_goal_from_account(gen_random_uuid()::text,$q$||quote_literal(pg_temp.id('meta'))||$q$,null)$q$,
  'JT903|cashFlowLinkConflict|4')) x(d,q,want);
reset role;
select is(have,want,'llamada directa · '||d) from neg;
select is(pg_temp.mine(),(select m from before_neg),'llamada directa · ningún rechazo escribió, auditó ni guardó su clave');
-- Sin sesión: anon no tiene execute; authenticated sin sub, JT001.
select ok(not has_function_privilege('anon','public.link_goal_to_account(text,uuid,uuid,integer)','execute')
 and not has_function_privilege('anon','public.declare_essential_expense(text,text,text,uuid,date)','execute')
 and not has_function_privilege('anon','public.cash_flow_month(text,date)','execute'),'anon · sin execute en las funciones de la 011');

-- FR-086: ninguna escritura de esta spec insertó ni cambió filas de otras tablas.
select is(pg_temp.others(),(select o from base),'FR-086 · movimientos, metas, Recurrentes, presupuestos, distribución, créditos y patrimonio, intactos');

-- =====================================================================================================================
-- La lectura cash_flow_month (F188-01; C-15; R4).
-- =====================================================================================================================
select tests.authenticate_as('a0110000-0000-4000-8000-0000000000c1');
-- Una regla de gasto de seis cuotas desde el día 1 del mes: compromiso con fin, leído por regla.
insert into k select 'cuotas',public.create_recurring_rule(gen_random_uuid()::text,'expense','me',null,'month',1,pg_temp.month()::text,'{"ref_day":1}',null,6,
 '{"name":"Seis cuotas","amount_kind":"fixed","amount_minor":"35000000","category_id":"home"}');
-- Una con fecha final dentro de tres meses.
insert into k select 'hasta',public.create_recurring_rule(gen_random_uuid()::text,'expense','me',null,'month',1,pg_temp.month()::text,'{"ref_day":2}',
 (pg_temp.month()+interval '2 months'+interval '27 days')::date::text,null,'{"name":"Hasta marzo","amount_kind":"range","amount_min_minor":"10000000","amount_max_minor":"12000000","category_id":"home"}');
-- Una abierta, sin fin: no es compromiso.
insert into k select 'abierta',public.create_recurring_rule(gen_random_uuid()::text,'expense','me',null,'month',1,pg_temp.month()::text,'{"ref_day":3}',null,null,
 '{"name":"Internet","amount_kind":"fixed","amount_minor":"12000000","category_id":"services"}');
insert into rd values('mes',public.cash_flow_month('me',pg_temp.month()));
insert into rd select 'err_day',to_jsonb(pg_temp.err('select public.cash_flow_month(''me'',date_trunc(''month'',current_date)::date+1)'));
insert into rd select 'err_far',to_jsonb(pg_temp.err('select public.cash_flow_month(''me'',(date_trunc(''month'',current_date)+interval ''13 months'')::date)'));
insert into rd select 'ok_12',to_jsonb(pg_temp.err('select public.cash_flow_month(''me'',(date_trunc(''month'',current_date)+interval ''12 months'')::date)'));
insert into rd select 'err_null',to_jsonb(pg_temp.err('select public.cash_flow_month(''me'',null)'));
reset role;
select is(pg_temp.rd('err_day')#>>'{}','JT904|cashFlowInvalid|month','lectura · el mes empieza el día 1');
select is(pg_temp.rd('err_far')#>>'{}','JT904|cashFlowInvalid|month','lectura · como mucho doce meses adelante');
select is(pg_temp.rd('ok_12')#>>'{}','ok','lectura · doce meses adelante, sí');
select is(pg_temp.rd('err_null')#>>'{}','JT904|cashFlowInvalid|month','lectura · sin mes');
select is(pg_temp.rd('mes')->>'month',to_char(pg_temp.month(),'YYYY-MM'),'lectura · el mes como YYYY-MM');
select is(pg_temp.rd('mes')->>'today',(statement_timestamp() at time zone 'America/Bogota')::date::text,'lectura · un único today, en Bogotá');
select is(pg_temp.rd('mes')->'credits'->>'today',pg_temp.rd('mes')->>'today','lectura · credits_screen, en la misma sentencia, con el mismo today');
select is(pg_temp.rd('mes')->'net_worth'->>'today',pg_temp.rd('mes')->>'today','lectura · net_worth_screen, también');
select is((select jsonb_agg(x->>'name' order by x->>'planned_date') from jsonb_array_elements(pg_temp.rd('mes')->'occurrences') x),
 '["Seis cuotas", "Hasta marzo", "Internet"]'::jsonb,'lectura · las instancias del mes');
select ok((select bool_and(exists(select 1 from jsonb_array_elements(pg_temp.rd('mes')->'versions') v
   where v->>'rule_id'=o->>'rule_id' and v->'version_no'=o->'version_no')) from jsonb_array_elements(pg_temp.rd('mes')->'occurrences') o),
 'versión exacta · cada instancia tiene su (rule_id, version_no) entre las versiones (F188-01)');
select is((select jsonb_agg(x->>'name' order by x->>'name') from jsonb_array_elements(pg_temp.rd('mes')->'commitments') x),'["Hasta marzo", "Seis cuotas"]'::jsonb,
 'compromisos · solo las reglas con fin, no la abierta');
select is((select jsonb_agg((o->>'position')::integer order by (o->>'position')::integer) from jsonb_array_elements(pg_temp.rd('mes')->'commitments') x,
  jsonb_array_elements(x->'occurrences') o where x->>'name'='Seis cuotas'),'[1,2,3,4,5,6]'::jsonb,
 'compromisos · con número de cuotas, la proyección por regla se detiene en la posición N (R4)');
select is((select jsonb_agg((o->>'position')::integer order by (o->>'position')::integer) from jsonb_array_elements(pg_temp.rd('mes')->'commitments') x,
  jsonb_array_elements(x->'occurrences') o where x->>'name'='Hasta marzo'),'[1,2,3]'::jsonb,'compromisos · con fecha final, hasta ella');
select is((select x->'occurrences'->0->>'amount_min_minor' from jsonb_array_elements(pg_temp.rd('mes')->'commitments') x where x->>'name'='Hasta marzo'),'10000000',
 'compromisos · el importe de su versión, como texto');
select is((select jsonb_agg(x->>'goal_id' order by x->>'goal_id') from jsonb_array_elements(pg_temp.rd('mes')->'links') x),
 (select jsonb_agg(g order by g) from unnest(array[pg_temp.id('meta')::text,pg_temp.id('meta2')::text,pg_temp.id('meta_nos')::text]) g),
 'lectura me · los vínculos de sus metas y de las de Nosotros');
select is(pg_temp.rd('mes')->'essential'->0->>'id',pg_temp.id('e2')::text,'lectura me · la declaración vigente (la más reciente)');
select ok((select bool_and(x ? 'entries') from jsonb_array_elements(pg_temp.rd('mes')->'goals') x),'lectura · las metas con su ledger (el dominio calcula goal_balance)');
select is(pg_temp.others(),(select o from base)||jsonb_build_object('recurring_rules',(pg_temp.others())->'recurring_rules','recurring_rule_versions',
  (pg_temp.others())->'recurring_rule_versions','recurring_occurrences',(pg_temp.others())->'recurring_occurrences'),
 'FR-086 · leer Flujo no escribe nada (salvo las reglas que creó esta prueba)');

select * from finish();
rollback;
