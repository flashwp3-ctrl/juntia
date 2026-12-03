-- 007 · Recurrentes · pgTAP de privacidad (contracts/ci.md, `15b_recurring_privacy`).
--
-- Sección «C3» (T003, sonda bloqueante; ADR-016 C3; research R3, «Sonda de C3»; D2; F142-4):
--   «C3. Lecturas sin `usage` sobre `juntia_data` (§11). Las funciones de lectura con cuerpo SQL estándar y las vistas
--    leen las tablas nuevas con `authenticated`, sin conceder `usage` sobre `juntia_data` ni ningún privilegio de
--    esquema que ADR-013 prohíba.»
-- Es el PASS de construcción: el patrón sirve sin usage. La comprobación definitiva, sobre las lecturas reales, con el
-- inventario exacto de execute y la dependencia de today_bogota(), es T007 y T010 (F142-4).
-- El caso que Planes no cubre: una lectura de public con cuerpo SQL estándar que llama a una función immutable de
-- juntia_private (el prototipo de recurring_positions) y a otra lectura de public (una vista security_invoker).
-- Los prototipos solo reciben lo que el inventario de R3 ya prevé: execute de recurring_positions para authenticated, y
-- las lecturas de public para authenticated. No se amplía ningún privilegio para que la sonda pase.
-- Todo corre en esta transacción, que termina en rollback; los prototipos se borran antes y se comprueba el catálogo.
begin;
select no_plan();

-- =====================================================================================================================
-- C3 · Montaje, como dueño (dataset ficticio de contracts/dataset.md, D-1 y D-2; fechas relativas al día real).
-- =====================================================================================================================
select tests.create_user('11111111-1111-4111-8111-111111111111','sara@seed.test');
select tests.create_user('22222222-2222-4222-8222-222222222222','tomas@seed.test');
select tests.create_user('33333333-3333-4333-8333-333333333333','ana@seed.test');
select tests.seed_couple('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222');
insert into juntia_data.recurring_rules(id,kind,owner_user_id,group_id,unit,"interval",origin_period_start,start_date,created_by,updated_by) values
 ('c3000001-0000-4000-8000-000000000001','expense','11111111-1111-4111-8111-111111111111',null,'month',1,
  date_trunc('month',current_date-90)::date,current_date-90,'11111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-111111111111'),
 ('c3000002-0000-4000-8000-000000000002','expense',null,'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','month',1,
  date_trunc('month',current_date-90)::date,current_date-90,'22222222-2222-4222-8222-222222222222','22222222-2222-4222-8222-222222222222'),
 ('c3000003-0000-4000-8000-000000000003','expense','33333333-3333-4333-8333-333333333333',null,'month',1,
  date_trunc('month',current_date-90)::date,current_date-90,'33333333-3333-4333-8333-333333333333','33333333-3333-4333-8333-333333333333');
insert into juntia_data.recurring_rule_versions(rule_id,version_no,effective_from_position,day_from_position,name,amount_kind,amount_minor,
  category_id,payer_user_id,split_mode,ref_day,created_by) values
 ('c3000001-0000-4000-8000-000000000001',1,1,1,'Arriendo','fixed',180000000,'home',null,null,5,'11111111-1111-4111-8111-111111111111'),
 ('c3000002-0000-4000-8000-000000000002',1,1,1,'Plan de celular','fixed',6500000,'services','22222222-2222-4222-8222-222222222222','equal',8,
  '22222222-2222-4222-8222-222222222222'),
 ('c3000003-0000-4000-8000-000000000003',1,1,1,'Gimnasio','fixed',12000000,'health',null,null,15,'33333333-3333-4333-8333-333333333333');

-- =====================================================================================================================
-- C3 · punto 1. Antes del prototipo: foto de los privilegios efectivos de authenticated y de juntia_writer.
-- =====================================================================================================================
create temp table c3_privileges(label text primary key, snapshot jsonb);
create function pg_temp.c3_snapshot() returns jsonb language sql as $$
 select jsonb_build_object(
  'schemas',(select jsonb_object_agg(r||'|'||s||'|'||p,has_schema_privilege(r,s,p))
   from unnest(array['authenticated','juntia_writer']) r,unnest(array['juntia_data','juntia_private','public']) s,unnest(array['usage','create']) p),
  'tables',(select jsonb_object_agg(r||'|'||c.oid::regclass::text||'|'||p,has_table_privilege(r,c.oid,p))
   from unnest(array['authenticated','juntia_writer']) r,pg_class c,unnest(array['select','insert','update','delete','truncate']) p
   where c.relnamespace in('juntia_data'::regnamespace,'public'::regnamespace) and c.relkind in('r','v','m','p')),
  'functions',(select jsonb_object_agg(r||'|'||f.oid::regprocedure::text,has_function_privilege(r,f.oid,'execute'))
   from unnest(array['authenticated','juntia_writer']) r,pg_proc f
   where f.pronamespace in('juntia_data'::regnamespace,'juntia_private'::regnamespace,'public'::regnamespace)))
$$;
insert into c3_privileges values('antes',pg_temp.c3_snapshot());
select ok((select snapshot->'schemas'->>'authenticated|juntia_data|usage' from c3_privileges where label='antes')='false',
  'C3 · punto 3 · antes: authenticated no tiene usage sobre juntia_data');
select is(has_schema_privilege('authenticated','juntia_data','usage'), false, 'C3 · punto 3 · has_schema_privilege(authenticated, juntia_data, usage) es false antes');

-- =====================================================================================================================
-- C3 · Prototipos (research R3). La función pura de calendario en juntia_private, immutable y con cuerpo SQL estándar;
-- una vista security_invoker de public sobre las tablas nuevas; y una lectura de public con cuerpo SQL estándar,
-- security invoker, que llama a la función immutable y a la vista. La expresión de «hoy» es la canónica de R18.
-- =====================================================================================================================
create function juntia_private.recurring_positions(p_origin date,p_start date,p_ref_day smallint,p_from date,p_to date)
returns table("position" integer,period_start date,planned_date date)
language sql immutable security invoker set search_path=''
begin atomic
 select (row_number() over(order by m))::integer,m::date,
  (m+make_interval(days=>least(p_ref_day,extract(day from (m+interval '1 month'-interval '1 day'))::integer)-1))::date
 from pg_catalog.generate_series(p_origin::timestamp,p_to::timestamp,interval '1 month') m
 where (m+make_interval(days=>least(p_ref_day,extract(day from (m+interval '1 month'-interval '1 day'))::integer)-1))::date between greatest(p_start,p_from) and p_to;
end;
revoke all on function juntia_private.recurring_positions(date,date,smallint,date,date) from public,anon,authenticated;
grant execute on function juntia_private.recurring_positions(date,date,smallint,date,date) to authenticated;

create view public.c3_probe_rules with(security_invoker=true) as
 select r.id as rule_id,case when r.group_id is null then 'me' else 'us' end as scope,v.name,r.origin_period_start,r.start_date,v.ref_day
 from juntia_data.recurring_rules r join juntia_data.recurring_rule_versions v on v.rule_id=r.id and v.version_no=1;
revoke all on public.c3_probe_rules from public,anon,authenticated;
grant select on public.c3_probe_rules to authenticated;

create function public.c3_probe_occurrences_between(p_from date,p_to date)
returns table(rule_id uuid,scope text,name text,"position" integer,planned_date date,due boolean)
language sql stable security invoker set search_path=''
begin atomic
 select r.rule_id,r.scope,r.name,p."position",p.planned_date,p.planned_date<=(clock_timestamp() at time zone 'America/Bogota')::date
 from public.c3_probe_rules r
 cross join lateral juntia_private.recurring_positions(r.origin_period_start,r.start_date,r.ref_day,p_from,p_to) p
 order by r.rule_id,p."position";
end;
revoke all on function public.c3_probe_occurrences_between(date,date) from public,anon,authenticated;
grant execute on function public.c3_probe_occurrences_between(date,date) to authenticated;

select is((select prosqlbody is not null from pg_proc where oid='public.c3_probe_occurrences_between(date,date)'::regprocedure), true,
  'C3 · la lectura de public tiene cuerpo SQL estándar (prosqlbody)');
select is((select provolatile from pg_proc where oid='juntia_private.recurring_positions(date,date,smallint,date,date)'::regprocedure), 'i'::"char",
  'C3 · el prototipo de recurring_positions es immutable');
select ok(exists(select 1 from pg_depend where objid='public.c3_probe_occurrences_between(date,date)'::regprocedure
   and refobjid='juntia_private.recurring_positions(date,date,smallint,date,date)'::regprocedure),
  'C3 · la lectura registra su dependencia de la función immutable (pg_depend)');
select ok(exists(select 1 from pg_depend where objid='public.c3_probe_occurrences_between(date,date)'::regprocedure
   and refobjid='public.c3_probe_rules'::regclass),
  'C3 · y de la otra lectura de public (pg_depend)');

-- =====================================================================================================================
-- C3 · puntos 2 y 4, como authenticated con un JWT de prueba, sin usage sobre juntia_data.
-- =====================================================================================================================
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
select is(current_user::text, 'authenticated', 'C3 · actúa authenticated');
select is(has_schema_privilege('juntia_data','usage'), false, 'C3 · Sara (authenticated) no tiene usage sobre juntia_data');
select lives_ok('select * from public.c3_probe_rules', 'C3 · punto 2 · select de la vista security_invoker sobre las tablas nuevas');
select is((select array_agg(name order by name) from public.c3_probe_rules), array['Arriendo','Plan de celular'],
  'C3 · punto 2 · Sara lee su regla privada y la compartida, y no la de Ana (RLS)');
select lives_ok($$select * from public.c3_probe_occurrences_between(current_date-60,current_date+30)$$,
  'C3 · punto 2 · select de la lectura con cuerpo SQL estándar');
select ok((select count(*) from public.c3_probe_occurrences_between(current_date-60,current_date+30) where name='Arriendo')>=2,
  'C3 · punto 4 · la llamada encadenada (lectura → función immutable de juntia_private y otra lectura de public) devuelve posiciones');
select is((select count(*) from public.c3_probe_occurrences_between(current_date-60,current_date+30) where name='Gimnasio'), 0::bigint,
  'C3 · punto 4 · la cadena respeta la RLS: nada de Ana');
select throws_ok('select count(*) from juntia_data.recurring_rules', '42501', null,
  'C3 · control: la lectura directa de juntia_data sigue rechazada por falta de usage');
reset role;
select tests.authenticate_as('22222222-2222-4222-8222-222222222222');
select is((select array_agg(distinct name) from public.c3_probe_occurrences_between(current_date-60,current_date+30)), array['Plan de celular'],
  'C3 · punto 4 · Tomás solo ve la compartida (nada privado de Sara)');
reset role;
select tests.authenticate_as('33333333-3333-4333-8333-333333333333');
select is((select array_agg(distinct name) from public.c3_probe_occurrences_between(current_date-60,current_date+30)), array['Gimnasio'],
  'C3 · punto 4 · Ana solo ve la suya');
reset role;
select is(has_schema_privilege('authenticated','juntia_data','usage'), false, 'C3 · punto 3 · has_schema_privilege(authenticated, juntia_data, usage) es false después');

-- =====================================================================================================================
-- C3 · punto 5. Después de borrar el prototipo: la misma foto, idéntica, y ningún objeto del prototipo en el catálogo.
-- =====================================================================================================================
drop function public.c3_probe_occurrences_between(date,date);
drop view public.c3_probe_rules;
drop function juntia_private.recurring_positions(date,date,smallint,date,date);
insert into c3_privileges values('después',pg_temp.c3_snapshot());
select is((select snapshot from c3_privileges where label='después'),(select snapshot from c3_privileges where label='antes'),
  'C3 · punto 5 · los privilegios efectivos de authenticated y juntia_writer son idénticos a los de antes');
select is((select count(*) from pg_proc where proname in('recurring_positions','c3_probe_occurrences_between')), 0::bigint,
  'C3 · punto 5 · ninguna función del prototipo en el catálogo');
select ok(to_regclass('public.c3_probe_rules') is null, 'C3 · punto 5 · ninguna vista del prototipo en el catálogo');

select * from finish();
rollback;
