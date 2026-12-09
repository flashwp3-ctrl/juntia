-- 007 · T093 · pgTAP de la solución O1 (specs/007-recurrentes-calendario/t093-diagnostico.md, §6.1 y §7).
-- O1 materializa eff2 en public.recurring_occurrences_between. Este archivo acredita que es SOLO eso: la referencia de
-- antes (tests.recurring_between_before, en seed.sql) es fiel; la forma que fija el plan sigue en su sitio; la firma, el
-- dueño y los permisos no cambian. La equivalencia canónica, con la RLS real y los datos de cada archivo, la comprueban
-- 15_recurring, 15b, 15c, 15e y 15f al final, con tests.between_equivalence(). Termina en rollback.
begin;
select no_plan();
set local timezone to 'America/Bogota';

-- El cuerpo desde BEGIN ATOMIC. Si el deparse califica un parámetro con el nombre de su función, ese nombre se quita:
-- es lo único que difiere legítimamente entre las dos.
create temp view defs(nueva,antes) as select
 regexp_replace(substring(pg_get_functiondef('public.recurring_occurrences_between(date,date,text,uuid,integer)'::regprocedure) from 'BEGIN ATOMIC.*$'),
  '\mrecurring_occurrences_between\.(p_\w+)','\1','g'),
 regexp_replace(substring(pg_get_functiondef('tests.recurring_between_before(date,date,text,uuid,integer)'::regprocedure) from 'BEGIN ATOMIC.*$'),
  '\mrecurring_between_before\.(p_\w+)','\1','g');

-- La forma (ADR-011, prueba de plan): eff2 materializada. Si alguien la quita, vuelve el nested loop por fila en rango.
select ok((select nueva from defs)~'eff2 AS MATERIALIZED \(','O1 · eff2 está materializada en la función nueva');
select ok((select antes from defs)!~'eff2 AS MATERIALIZED','O1 · la referencia de antes no la materializa');
-- Fidelidad de la referencia: el cuerpo nuevo, sin `MATERIALIZED` en eff2, es exactamente el de antes.
select is((select replace(nueva,'eff2 AS MATERIALIZED (','eff2 AS (') from defs),(select antes from defs),
 'O1 · el único cambio del cuerpo es materializar eff2: la referencia de antes es fiel');
select is((select count(*) from regexp_matches((select nueva from defs),'AS MATERIALIZED','g')),
 (select count(*) from regexp_matches((select antes from defs),'AS MATERIALIZED','g'))+1,'O1 · una sola CTE materializada más que antes');

-- La firma, la volatilidad, la seguridad y el search_path no cambian.
select is(pg_get_function_result('public.recurring_occurrences_between(date,date,text,uuid,integer)'::regprocedure),
 pg_get_function_result('tests.recurring_between_before(date,date,text,uuid,integer)'::regprocedure),'O1 · las mismas columnas, en el mismo orden');
select is(pg_get_function_arguments('public.recurring_occurrences_between(date,date,text,uuid,integer)'::regprocedure),
 'p_from date, p_to date, p_context text, p_rule_id uuid DEFAULT NULL::uuid, p_position integer DEFAULT NULL::integer','O1 · la misma firma, con sus valores por defecto');
select is((select row(p.provolatile,p.prosecdef,p.proconfig)::text from pg_proc p where p.oid='public.recurring_occurrences_between(date,date,text,uuid,integer)'::regprocedure),
 row('s'::"char",false,array['search_path=""'])::text,'O1 · stable, security invoker, search_path vacío');

-- El dueño y los permisos (create or replace los conserva).
select isnt(pg_get_userbyid((select proowner from pg_proc where oid='public.recurring_occurrences_between(date,date,text,uuid,integer)'::regprocedure)),
 'authenticated','O1 · el dueño no es un rol de la app');
select ok(has_function_privilege('authenticated','public.recurring_occurrences_between(date,date,text,uuid,integer)','execute'),'O1 · authenticated la ejecuta');
select ok(not has_function_privilege('anon','public.recurring_occurrences_between(date,date,text,uuid,integer)','execute'),'O1 · anon no la ejecuta');
select is((select count(*) from aclexplode((select proacl from pg_proc where oid='public.recurring_occurrences_between(date,date,text,uuid,integer)'::regprocedure))
 where grantee=0),0::bigint,'O1 · public no tiene ningún permiso sobre ella');

-- Sin datos, la equivalencia es trivial pero corre: lo ejercitan de verdad los archivos con datos.
select tests.create_user('11111111-1111-4111-8111-111111111111','sara@seed.test');
select ok(not has_function_privilege('authenticated','tests.between_equivalence(boolean)','execute') and not has_function_privilege('authenticated','tests.recurring_between_before(date,date,text,uuid,integer)','execute')
  and not has_function_privilege('anon','tests.between_equivalence(boolean)','execute') and not has_function_privilege('anon','tests.recurring_between_before(date,date,text,uuid,integer)','execute'),
  'O1 · las funciones de equivalencia (tests) no tienen EXECUTE persistente para authenticated ni anon (F40-2)');
-- T093: concesión solo dentro de esta transacción, que se revierte (seed.sql no deja EXECUTE persistente; F40-2).
grant execute on function tests.between_equivalence(boolean), tests.recurring_between_before(date,date,text,uuid,integer) to authenticated;
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
select is(tests.between_equivalence()->'distintos','[]'::jsonb,'O1 · equivalencia · sin reglas: ningún caso distinto');
reset role;

select * from finish();
rollback;
