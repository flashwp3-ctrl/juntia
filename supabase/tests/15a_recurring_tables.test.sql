-- 007 · Recurrentes · pgTAP de las tablas (contracts/ci.md, `15a_recurring_tables`).
--
-- Sección «C1» (T001, sonda bloqueante; ADR-016 C1; research R2; D2; F142-1). Casos 1 a 3 de ADR-016 C1:
--   «1. `juntia_writer` borra directamente un vínculo: **rechazado**;
--    2. `juntia_writer` borra por SQL directo una regla con historia: **rechazado** por la protección en la raíz, antes
--       de la cascada;
--    3. la función borra una regla sin historia: **permitido**, y la cascada borra sus versiones y pausas (dentro de la
--       cascada, `current_user` es el dueño de la tabla y los triggers hijos lo dejan pasar).»
-- La eliminación todavía no existe (T031): el caso 3 usa un prototipo en el esquema desechable c1_probe, security
-- definer y propiedad de juntia_writer, con su envoltorio security invoker. Los casos 4 y 5 (borrado administrativo)
-- corren fuera de pgTAP, con una copia temporal del script real; la prueba definitiva es T020. Las pruebas definitivas
-- de los casos 1 a 3, con la función real, van en la sección «tablas» (T005).
-- Cada caso corre en esta transacción, que termina en rollback. Dataset ficticio de contracts/dataset.md (D-1, D-2);
-- fechas relativas al día real de la base (regla 12; research R18).
begin;
select no_plan();

-- =====================================================================================================================
-- C1 · Montaje, como dueño.
-- =====================================================================================================================
select tests.create_user('11111111-1111-4111-8111-111111111111','sara@seed.test');
select tests.create_user('22222222-2222-4222-8222-222222222222','tomas@seed.test');
select tests.create_user('33333333-3333-4333-8333-333333333333','ana@seed.test');
select tests.seed_couple('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222');

-- Movimientos reales, con las funciones de MVP-1 y como cada persona: el privado de Sara y el compartido «Internet».
create temp table c1(key text primary key, id uuid);
grant all on c1 to authenticated;
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
insert into c1 values('tx_arriendo',(public.create_transaction(gen_random_uuid()::text,'expense','180000000','home',
  ((current_date-25)::text),null)->>'id')::uuid);
insert into c1 values('tx_internet',(public.create_shared_expense(gen_random_uuid()::text,'9500000','services',((current_date-20)::text),null,
  '11111111-1111-4111-8111-111111111111','equal',null,
  jsonb_build_object('11111111-1111-4111-8111-111111111111','4750000','22222222-2222-4222-8222-222222222222','4750000'))->>'id')::uuid);
reset role;

-- Reglas, insertadas directamente (las escrituras todavía no existen, T031).
insert into juntia_data.recurring_rules(id,kind,owner_user_id,group_id,unit,"interval",origin_period_start,start_date,created_by,updated_by) values
 ('c1000001-0000-4000-8000-000000000001','expense','11111111-1111-4111-8111-111111111111',null,'month',1,
  date_trunc('month',current_date-90)::date,current_date-90,'11111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-111111111111'),
 ('c1000002-0000-4000-8000-000000000002','expense','11111111-1111-4111-8111-111111111111',null,'month',1,
  date_trunc('month',current_date-60)::date,current_date-60,'11111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-111111111111'),
 ('c1000003-0000-4000-8000-000000000003','expense',null,'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','month',1,
  date_trunc('month',current_date-60)::date,current_date-60,'11111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-111111111111');
insert into juntia_data.recurring_rule_versions(rule_id,version_no,effective_from_position,day_from_position,name,amount_kind,amount_minor,
  category_id,payer_user_id,split_mode,ref_day,created_by) values
 ('c1000001-0000-4000-8000-000000000001',1,1,1,'Arriendo','fixed',180000000,'home',null,null,5,'11111111-1111-4111-8111-111111111111'),
 ('c1000002-0000-4000-8000-000000000002',1,1,1,'Gimnasio','fixed',12000000,'health',null,null,28,'11111111-1111-4111-8111-111111111111'),
 ('c1000003-0000-4000-8000-000000000003',1,1,1,'Internet','fixed',9500000,'services','11111111-1111-4111-8111-111111111111','equal',12,
  '11111111-1111-4111-8111-111111111111');
-- Regla con historia: una pausa cerrada, una instancia omitida y una confirmada con su vínculo al gasto privado activo.
insert into juntia_data.recurring_rule_pauses(rule_id,reason,started_on,ended_on,created_by,ended_by) values
 ('c1000001-0000-4000-8000-000000000001','manual',current_date-50,current_date-40,'11111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-111111111111');
insert into juntia_data.recurring_occurrences(id,rule_id,position,planned_date,rule_version_no,skipped_at,skipped_by,created_by) values
 ('c1000011-0000-4000-8000-000000000011','c1000001-0000-4000-8000-000000000001',1,current_date-85,1,now(),'11111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-111111111111'),
 ('c1000012-0000-4000-8000-000000000012','c1000001-0000-4000-8000-000000000001',3,current_date-25,1,null,null,'11111111-1111-4111-8111-111111111111');
insert into juntia_data.recurring_occurrence_links(id,occurrence_id,transaction_id,mode,created_by) values
 ('c1000021-0000-4000-8000-000000000021','c1000012-0000-4000-8000-000000000012',(select id from c1 where key='tx_arriendo'),'created','11111111-1111-4111-8111-111111111111');
-- Regla sin historia: solo su versión 1 y una pausa.
insert into juntia_data.recurring_rule_pauses(rule_id,reason,started_on,created_by) values
 ('c1000002-0000-4000-8000-000000000002','manual',current_date-10,'11111111-1111-4111-8111-111111111111');
-- Regla compartida con un vínculo al gasto compartido.
insert into juntia_data.recurring_occurrences(id,rule_id,position,planned_date,rule_version_no,created_by) values
 ('c1000013-0000-4000-8000-000000000013','c1000003-0000-4000-8000-000000000003',2,current_date-20,1,'11111111-1111-4111-8111-111111111111');
insert into juntia_data.recurring_occurrence_links(id,occurrence_id,transaction_id,mode,created_by) values
 ('c1000022-0000-4000-8000-000000000022','c1000013-0000-4000-8000-000000000013',(select id from c1 where key='tx_internet'),'linked','11111111-1111-4111-8111-111111111111');

-- Los triggers nuevos, todos activos antes de empezar.
create temp table c1_new_triggers as
 select t.tgrelid::regclass::text as rel,t.tgname from pg_trigger t
 where not t.tgisinternal and t.tgrelid in('juntia_data.recurring_rules'::regclass,'juntia_data.recurring_rule_versions'::regclass,
  'juntia_data.recurring_rule_pauses'::regclass,'juntia_data.recurring_occurrences'::regclass,'juntia_data.recurring_occurrence_links'::regclass);
select ok((select count(*) from c1_new_triggers)>=10, 'C1 · los triggers nuevos existen');
select is((select count(*) from pg_trigger t join c1_new_triggers n on n.rel=t.tgrelid::regclass::text and n.tgname=t.tgname where t.tgenabled<>'O'),
  0::bigint, 'C1 · ningún trigger nuevo está suspendido antes de los casos');

-- =====================================================================================================================
-- C1 · caso 1. juntia_writer borra directamente un vínculo: rechazado.
-- =====================================================================================================================
-- pgTAP vive en extensions: juntia_writer necesita usage para llamar a sus funciones (como 04_writer); se revoca abajo.
grant usage on schema extensions to juntia_writer;
set local "request.jwt.claims" = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}';
set local role juntia_writer;
select is((select count(*) from juntia_data.recurring_occurrence_links where id='c1000021-0000-4000-8000-000000000021'), 1::bigint,
  'C1 · caso 1 · control: juntia_writer, como Sara, ve el vínculo (un rechazo no viene de la RLS)');
select throws_ok($$delete from juntia_data.recurring_occurrence_links where id='c1000021-0000-4000-8000-000000000021'$$,
  '42501', 'permission denied for table recurring_occurrence_links', 'C1 · caso 1 · rechazado (42501): sin delete sobre los vínculos');
reset role;
select is((select count(*) from juntia_data.recurring_occurrence_links where id='c1000021-0000-4000-8000-000000000021'), 1::bigint,
  'C1 · caso 1 · el vínculo sigue');

-- =====================================================================================================================
-- C1 · caso 2. juntia_writer borra por SQL directo una regla con historia: rechazado en la raíz, antes de la cascada.
-- =====================================================================================================================
set local role juntia_writer;
select ok(has_table_privilege('juntia_writer','juntia_data.recurring_rules','delete'),
  'C1 · caso 2 · control: juntia_writer tiene delete sobre la raíz (el rechazo no es de privilegios)');
select is((select count(*) from juntia_data.recurring_rules where id='c1000001-0000-4000-8000-000000000001'), 1::bigint,
  'C1 · caso 2 · control: juntia_writer, como Sara, ve la regla con historia');
select throws_ok($$delete from juntia_data.recurring_rules where id='c1000001-0000-4000-8000-000000000001'$$,
  '42501', 'recurrenceHasHistory', 'C1 · caso 2 · rechazado (42501, recurrenceHasHistory) por la protección en la raíz');
reset role;
select is((select jsonb_build_array(
   (select count(*) from juntia_data.recurring_rules where id='c1000001-0000-4000-8000-000000000001'),
   (select count(*) from juntia_data.recurring_rule_versions where rule_id='c1000001-0000-4000-8000-000000000001'),
   (select count(*) from juntia_data.recurring_rule_pauses where rule_id='c1000001-0000-4000-8000-000000000001'),
   (select count(*) from juntia_data.recurring_occurrences where rule_id='c1000001-0000-4000-8000-000000000001'),
   (select count(*) from juntia_data.recurring_occurrence_links where occurrence_id in('c1000011-0000-4000-8000-000000000011','c1000012-0000-4000-8000-000000000012')))),
  '[1,1,1,2,1]'::jsonb, 'C1 · caso 2 · la cascada no empezó: regla, versión, pausa, instancias y vínculo siguen');

-- =====================================================================================================================
-- C1 · caso 3. El prototipo de la eliminación borra, por su envoltorio y como Sara, la regla sin historia: permitido.
-- =====================================================================================================================
create schema c1_probe;
-- Permiso temporal para transferir la propiedad (PostgreSQL exige CREATE en el esquema al nuevo dueño); se revoca abajo.
grant create on schema c1_probe to juntia_writer;
create function c1_probe.delete_rule_without_history_internal(p_rule_id uuid) returns integer
language plpgsql security definer set search_path='' as $$
declare n integer;
begin
 -- Como hará delete_recurring_rule (T031): solo una regla sin historia (§6.3) se borra; la RLS acota a quien la ve.
 if exists(select 1 from juntia_data.recurring_occurrences where rule_id=p_rule_id) then
  raise exception using errcode='42501',message='recurrenceHasHistory';
 end if;
 delete from juntia_data.recurring_rules where id=p_rule_id;
 get diagnostics n=row_count;
 return n;
end $$;
alter function c1_probe.delete_rule_without_history_internal(uuid) owner to juntia_writer;
revoke all on function c1_probe.delete_rule_without_history_internal(uuid) from public,anon,authenticated;
grant execute on function c1_probe.delete_rule_without_history_internal(uuid) to authenticated;
create function c1_probe.delete_rule_without_history(p_rule_id uuid) returns integer
language sql security invoker set search_path='' return c1_probe.delete_rule_without_history_internal(p_rule_id);
revoke all on function c1_probe.delete_rule_without_history(uuid) from public,anon;
grant execute on function c1_probe.delete_rule_without_history(uuid) to authenticated;
grant usage on schema c1_probe to authenticated;
revoke create on schema c1_probe from juntia_writer;

select is((select proowner::regrole::text from pg_proc where oid='c1_probe.delete_rule_without_history_internal(uuid)'::regprocedure),
  'juntia_writer', 'C1 · caso 3 · el prototipo es propiedad de juntia_writer');
select ok((select prosecdef from pg_proc where oid='c1_probe.delete_rule_without_history_internal(uuid)'::regprocedure),
  'C1 · caso 3 · el prototipo es security definer');
select ok(not (select prosecdef from pg_proc where oid='c1_probe.delete_rule_without_history(uuid)'::regprocedure),
  'C1 · caso 3 · el envoltorio es security invoker');
select ok(not has_schema_privilege('juntia_writer','c1_probe','create'), 'C1 · caso 3 · no sobrevive el CREATE temporal (regla 11)');
select is((select array_agg(r order by r) from (select grantee::regrole::text r from pg_proc p,aclexplode(p.proacl) a
   where p.oid='c1_probe.delete_rule_without_history(uuid)'::regprocedure and a.privilege_type='EXECUTE' and a.grantee<>p.proowner) x),
  array['authenticated'], 'C1 · caso 3 · el envoltorio solo tiene execute para authenticated');

select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
select is(c1_probe.delete_rule_without_history('c1000002-0000-4000-8000-000000000002'), 1,
  'C1 · caso 3 · permitido: Sara borra la regla sin historia por el envoltorio');
reset role;
select is((select jsonb_build_array(
   (select count(*) from juntia_data.recurring_rules where id='c1000002-0000-4000-8000-000000000002'),
   (select count(*) from juntia_data.recurring_rule_versions where rule_id='c1000002-0000-4000-8000-000000000002'),
   (select count(*) from juntia_data.recurring_rule_pauses where rule_id='c1000002-0000-4000-8000-000000000002'))),
  '[0,0,0]'::jsonb, 'C1 · caso 3 · la cascada borró la regla, su versión y su pausa');
select is((select count(*) from juntia_data.recurring_rules where id in('c1000001-0000-4000-8000-000000000001','c1000003-0000-4000-8000-000000000003')),
  2::bigint, 'C1 · caso 3 · las otras reglas siguen');
select is((select count(*) from pg_trigger t join c1_new_triggers n on n.rel=t.tgrelid::regclass::text and n.tgname=t.tgname where t.tgenabled<>'O'),
  0::bigint, 'C1 · caso 3 · ningún trigger nuevo se suspendió');
-- Contraste: el mismo prototipo, sobre la regla con historia, se niega sin borrar nada.
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
select throws_ok($$select c1_probe.delete_rule_without_history('c1000001-0000-4000-8000-000000000001')$$, '42501', 'recurrenceHasHistory',
  'C1 · caso 3 · contraste: con historia, el prototipo se niega');
reset role;

revoke usage on schema extensions from juntia_writer;

-- Limpieza: c1_probe se borra y no queda ningún objeto ni permiso suyo en el catálogo.
drop schema c1_probe cascade;
select ok(to_regnamespace('c1_probe') is null, 'C1 · limpieza · el esquema c1_probe no existe');
select is((select count(*) from pg_proc where proname like 'delete_rule_without_history%'), 0::bigint,
  'C1 · limpieza · ninguna función del prototipo en el catálogo');
select is((select count(*) from pg_namespace n,aclexplode(n.nspacl) a where n.nspname='c1_probe'), 0::bigint,
  'C1 · limpieza · ningún permiso de la sonda');

select * from finish();
rollback;
