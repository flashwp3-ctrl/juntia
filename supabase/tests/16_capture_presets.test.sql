-- 007 · Atajos de captura · pgTAP (T102; PR C). ADR-019 §1–§4 y §8 (Aceptado, con P1–P7); data-model §9;
-- contracts/db-api.md, «B y C»; FR-073–FR-075, FR-092; D-9. Escrita en rojo antes de la migración (T106).
-- Tres cuentas (Sara, Tomás y Ana, contracts/dataset.md): Sara y Tomás forman la pareja; Ana no tiene pareja.
-- Termina en rollback.
--
-- Criterios que cubre:
--  - RLS: un privado, solo su dueña; uno de la pareja, los dos; Ana no ve ninguno (D-9).
--  - Privado XOR de la pareja; el ingreso, solo privado; el reparto, solo en uno de la pareja.
--  - P1, el tope: 10 privados por persona y 10 de la pareja por pareja, contados por separado; el undécimo, rechazado,
--    lo cree quien lo cree, con un error que dice qué tope y nunca un recuento.
--  - P5–P7: cualquiera de los dos edita o borra uno de la pareja; las cuatro escrituras se auditan con su actor; los
--    eventos de uno privado llevan visible_to_user_id = su dueña; las altas son idempotentes; el contexto no se edita.
--  - La versión: editar o borrar con una versión vieja falla con su error y no cambia nada.
--  - El borrado físico, con el evento conservado; authenticated sigue sin leer audit_events.
--  - El inventario de execute con las cuatro escrituras (la lista completa la fijan 01_privileges y 15a).
begin;
select no_plan();
set local timezone to 'America/Bogota';

select tests.create_user('11111111-1111-4111-8111-111111111111','sara@seed.test');
select tests.create_user('22222222-2222-4222-8222-222222222222','tomas@seed.test');
select tests.create_user('33333333-3333-4333-8333-333333333333','ana@seed.test');
select tests.seed_couple('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222');

create temp table k(name text primary key, v jsonb);
grant all on k to authenticated;
create function pg_temp.pid(p_name text) returns uuid language sql stable return (select (v->>'id')::uuid from k where name=p_name);
create function pg_temp.ver(p_name text) returns integer language sql stable return (select (v->>'version')::integer from k where name=p_name);
-- Ejecuta una sentencia y devuelve «ok» o «SQLSTATE|mensaje|detalle», para comprobar también el detalle de un error.
create function pg_temp.err(q text) returns text language plpgsql as $$
declare st text; msg text; det text;
begin
 execute q; return 'ok';
exception when others then
 get stacked diagnostics st=returned_sqlstate,msg=message_text,det=pg_exception_detail;
 return st||'|'||msg||'|'||coalesce(det,'');
end $$;
create function pg_temp.mine(p_scope text default null) returns bigint language sql stable
 return (select count(*) from public.capture_presets_list where p_scope is null or scope=p_scope);
grant execute on function pg_temp.pid(text),pg_temp.ver(text),pg_temp.err(text),pg_temp.mine(text) to authenticated;
-- Lecturas de comprobación como dueño (authenticated no tiene usage sobre juntia_data, C3).
create temp view v_presets as select * from juntia_data.capture_presets;
create temp view v_events as select actor_user_id,entity_type,entity_id,action,"before","after",visible_to_user_id,occurred_at from juntia_data.audit_events
 where entity_type='capture_preset';
create temp view v_tx as select id,version,updated_at,category_id,description,amount_minor from juntia_data.transactions;
grant select on v_presets,v_events,v_tx to authenticated;

-- =====================================================================================================================
-- Tabla, RLS y permisos (data-model §9; ADR-019 §1 y §8).
-- =====================================================================================================================
select has_table('juntia_data','capture_presets','tabla · existe juntia_data.capture_presets');
select columns_are('juntia_data','capture_presets',array['id','owner_user_id','group_id','kind','name','category_id','amount_minor','payer_user_id',
 'split_mode','split_percents','parts','note','version','created_by','updated_by','created_at','updated_at'],
 'tabla · las columnas de data-model §9 con updated_by (ADR-019 §1), sin estado, calendario, fecha, plan ni vínculo financiero');
select ok((select relrowsecurity from pg_class where oid='juntia_data.capture_presets'::regclass),'tabla · RLS activa');
select throws_ok($$insert into juntia_data.capture_presets(owner_user_id,group_id,kind,name,category_id,created_by,updated_by)
 values('11111111-1111-4111-8111-111111111111','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','expense','Las dos','market','11111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-111111111111')$$,
 '23514',null,'tabla · privado XOR de la pareja: no las dos cosas');
select throws_ok($$insert into juntia_data.capture_presets(kind,name,category_id,created_by,updated_by)
 values('expense','Ninguna','market','11111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-111111111111')$$,
 '23514',null,'tabla · privado XOR de la pareja: no ninguna');
select throws_ok($$insert into juntia_data.capture_presets(group_id,kind,name,category_id,created_by,updated_by)
 values('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','income','Salario','income','11111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-111111111111')$$,
 '23514',null,'tabla · el ingreso es solo privado (28.9)');
select throws_ok($$insert into juntia_data.capture_presets(owner_user_id,kind,name,category_id,payer_user_id,split_mode,created_by,updated_by)
 values('11111111-1111-4111-8111-111111111111','expense','Privado','market','11111111-1111-4111-8111-111111111111','equal','11111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-111111111111')$$,
 '23514',null,'tabla · un atajo privado no lleva pagador ni reparto');
select throws_ok($$insert into juntia_data.capture_presets(owner_user_id,kind,name,category_id,created_by,updated_by)
 values('11111111-1111-4111-8111-111111111111','expense','Categoría de ingreso','income','11111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-111111111111')$$,
 '23503',null,'tabla · la categoría es del mismo tipo que el atajo');
select throws_ok($$insert into juntia_data.capture_presets(owner_user_id,kind,name,category_id,created_by,updated_by)
 values('11111111-1111-4111-8111-111111111111','expense','Un nombre de más de cuarenta caracteres en total','market','11111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-111111111111')$$,
 '23514',null,'tabla · el nombre va de 1 a 40 caracteres');
select ok(not has_table_privilege('authenticated','juntia_data.capture_presets','INSERT') and not has_table_privilege('authenticated','juntia_data.capture_presets','UPDATE')
 and not has_table_privilege('authenticated','juntia_data.capture_presets','DELETE'),'permisos · authenticated no escribe la tabla directamente (ADR-013 §2)');
select ok(not has_table_privilege('anon','juntia_data.capture_presets','SELECT'),'permisos · anon no la lee');
select ok(not has_column_privilege('juntia_writer','juntia_data.capture_presets','owner_user_id','UPDATE')
 and not has_column_privilege('juntia_writer','juntia_data.capture_presets','group_id','UPDATE')
 and not has_column_privilege('juntia_writer','juntia_data.capture_presets','kind','UPDATE')
 and not has_column_privilege('juntia_writer','juntia_data.capture_presets','created_by','UPDATE'),
 'P6 · el contexto, el tipo y la autora no se editan: juntia_writer no tiene update sobre esas columnas');
select ok(has_table_privilege('juntia_writer','juntia_data.capture_presets','DELETE'),'permisos · juntia_writer borra (el borrado es físico, §8)');
select is((select count(*)::int from pg_proc where oid in ('juntia_private.create_capture_preset(text,text,text,text,text,text,text,uuid,text,smallint[],jsonb)'::regprocedure,
 'juntia_private.create_capture_preset_from_transaction(text,uuid,text,text,text)'::regprocedure,
 'juntia_private.update_capture_preset(uuid,integer,text,text,text,text,uuid,text,smallint[],jsonb)'::regprocedure,
 'juntia_private.delete_capture_preset(uuid,integer)'::regprocedure) and prosecdef and proowner='juntia_writer'::regrole),4,
 'permisos · las cuatro escrituras son security definer de juntia_writer (patrón de P0)');
select is((select count(*)::int from pg_proc where oid in ('public.create_capture_preset(text,text,text,text,text,text,text,uuid,text,smallint[],jsonb)'::regprocedure,
 'public.create_capture_preset_from_transaction(text,uuid,text,text,text)'::regprocedure,
 'public.update_capture_preset(uuid,integer,text,text,text,text,uuid,text,smallint[],jsonb)'::regprocedure,
 'public.delete_capture_preset(uuid,integer)'::regprocedure) and not prosecdef
 and has_function_privilege('authenticated',oid,'EXECUTE') and not has_function_privilege('anon',oid,'EXECUTE')),4,
 'permisos · los cuatro envoltorios de public son invoker; authenticated los ejecuta y anon no');
select is((select jsonb_agg(p.proname::text order by p.proname) from pg_proc p where p.pronamespace='juntia_private'::regnamespace
  and has_function_privilege('authenticated',p.oid,'EXECUTE') and p.proname ~ 'capture_preset'),
  '["create_capture_preset","create_capture_preset_from_transaction","delete_capture_preset","update_capture_preset"]'::jsonb,
  'inventario · authenticated ejecuta exactamente las cuatro escrituras de los Atajos (research.md:106, «En C, cuatro»), y ningún auxiliar');
select ok((select bool_and(not has_function_privilege('authenticated',p.oid,'EXECUTE')) from pg_proc p where p.pronamespace='juntia_private'::regnamespace
  and p.proname in ('capture_preset_payload','capture_preset_event','capture_preset_fields','capture_preset_split','capture_preset_root','lock_capture_preset')),
  'inventario · los auxiliares de los Atajos no se ejecutan como authenticated');
select ok(not exists(select 1 from pg_policies where schemaname='juntia_data' and tablename='audit_events' and cmd in ('SELECT','ALL') and 'authenticated'=any(roles)),
  'auditoría · authenticated sigue sin ninguna política de lectura sobre audit_events (ADR-015 §1)');

-- =====================================================================================================================
-- Alta, RLS y contexto (§2, §3).
-- =====================================================================================================================
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
insert into k select 'almuerzo',public.create_capture_preset('c0000000-0000-4000-8000-000000000001','me','expense','Almuerzo del trabajo','restaurants',null,null,null,null,null,null);
insert into k select 'mercado',public.create_capture_preset('c0000000-0000-4000-8000-000000000002','couple','expense','Mercado de la semana','market',null,'Mercado',
 '22222222-2222-4222-8222-222222222222','equal',null,null);
insert into k select 'salario',public.create_capture_preset(gen_random_uuid()::text,'me','income','Salario','income','400000000',null,null,null,null,null);
select is((select v->>'scope' from k where name='almuerzo'),'me','alta · privado por defecto: el contexto me crea uno privado (FR-074)');
select is((select v->>'scope' from k where name='mercado'),'couple','alta · el contexto couple crea uno de la pareja (la acción explícita)');
select is((select v->>'amount_minor' from k where name='salario'),'400000000','alta · el importe opcional viaja como texto');
select is(pg_temp.err($$select public.create_capture_preset(gen_random_uuid()::text,'couple','income','Salario','income',null,null,null,null,null,null)$$),
 'JT503|presetInvalid|','alta · un ingreso de la pareja se rechaza: el ingreso es solo privado');
select is(pg_temp.err($$select public.create_capture_preset(gen_random_uuid()::text,'me','expense','Con pagador','market',null,null,'11111111-1111-4111-8111-111111111111','equal',null,null)$$),
 'JT503|presetInvalid|','alta · un privado con pagador o reparto se rechaza');
select is(pg_temp.err($$select public.create_capture_preset(gen_random_uuid()::text,'me','expense','','market',null,null,null,null,null,null)$$),
 'JT503|presetInvalid|','alta · sin nombre, rechazado');
select is(pg_temp.err($$select public.create_capture_preset(gen_random_uuid()::text,'me','expense','Ingreso como gasto','income',null,null,null,null,null,null)$$),
 'JT503|presetInvalid|','alta · la categoría tiene que ser del tipo del atajo');
select is(pg_temp.err($$select public.create_capture_preset(gen_random_uuid()::text,'couple','expense','Pagador ajeno','market',null,null,'33333333-3333-4333-8333-333333333333','equal',null,null)$$),
 'JT111|notCoupleMember|','alta · el pagador de uno de la pareja es un miembro activo');
select is(pg_temp.err($$select public.create_capture_preset(gen_random_uuid()::text,'couple','expense','Porcentaje malo','market',null,null,'11111111-1111-4111-8111-111111111111','percent','{60,30}',null)$$),
 'JT110|invalidSplit|','alta · los porcentajes suman 100');
select is(pg_temp.err($$select public.create_capture_preset(gen_random_uuid()::text,'couple','expense','Partes malas','market','5000000',null,'11111111-1111-4111-8111-111111111111','amount',null,
 '{"11111111-1111-4111-8111-111111111111":"3000000","22222222-2222-4222-8222-222222222222":"1000000"}')$$),
 'JT110|invalidSplit|','alta · con importe, las partes por importe suman el importe');
insert into k select 'partes',public.create_capture_preset(gen_random_uuid()::text,'couple','expense','Arriendo','home',null,null,'11111111-1111-4111-8111-111111111111','amount',null,
 '{"11111111-1111-4111-8111-111111111111":"100000000","22222222-2222-4222-8222-222222222222":"80000000"}');
select is((select v->>'split_mode' from k where name='partes'),'amount','alta · sin importe, las partes por importe se guardan como plantilla (§6: se contrastan al guardar)');
select is(pg_temp.mine(),4::bigint,'RLS · Sara ve sus dos privados y los dos de la pareja');

select tests.authenticate_as('22222222-2222-4222-8222-222222222222');
select is(pg_temp.mine('me'),0::bigint,'RLS · Tomás no ve los privados de Sara');
select is(pg_temp.mine('couple'),2::bigint,'RLS · Tomás ve los dos de la pareja');

select tests.authenticate_as('33333333-3333-4333-8333-333333333333');
select is(pg_temp.mine(),0::bigint,'RLS · Ana no ve ninguno (D-9)');
select is(pg_temp.err($$select public.create_capture_preset(gen_random_uuid()::text,'couple','expense','Sin pareja','market',null,null,null,null,null,null)$$),
 'JT105|coupleNotActive|','alta · sin pareja activa no hay atajo de la pareja');
select is(pg_temp.err(format('select public.update_capture_preset(%L,1,''X'',''market'',null,null,''22222222-2222-4222-8222-222222222222'',''equal'',null,null)',pg_temp.pid('mercado'))),
 'JT501|presetNotFound|','RLS · Ana no edita uno de la pareja ajena: responde como inexistente');
select is(pg_temp.err(format('select public.delete_capture_preset(%L,1)',pg_temp.pid('almuerzo'))),
 'JT501|presetNotFound|','RLS · Ana no borra un privado ajeno: responde como inexistente');
select is(pg_temp.err(format('select public.delete_capture_preset(%L,1)',gen_random_uuid())),
 'JT501|presetNotFound|','RLS · un id inventado responde igual (FR-061)');

-- =====================================================================================================================
-- P5–P6: editar con la versión, el contexto no se edita, cualquiera de los dos en uno de la pareja.
-- =====================================================================================================================
select tests.authenticate_as('22222222-2222-4222-8222-222222222222');
insert into k select 'mercado_v2',public.update_capture_preset(pg_temp.pid('mercado'),1,'Mercado grande','market','30000000','Mercado',
 '22222222-2222-4222-8222-222222222222','percent','{40,60}',null);
select is(pg_temp.ver('mercado_v2'),2,'P5 · Tomás edita uno de la pareja que creó Sara: versión 2');
select is(pg_temp.err(format('select public.update_capture_preset(%L,1,''Otro'',''market'',null,null,''22222222-2222-4222-8222-222222222222'',''equal'',null,null)',pg_temp.pid('mercado'))),
 'JT011|versionConflict|','versión · editar con una versión vieja falla con su error');
select is(pg_temp.err(format('select public.update_capture_preset(%L,%s,''Tomás edita'',''restaurants'',null,null,null,null,null,null)',pg_temp.pid('almuerzo'),1)),
 'JT501|presetNotFound|','P5 · uno privado solo lo edita su dueña: para Tomás, inexistente');
reset role;
select is((select name||'|'||coalesce(amount_minor::text,'')||'|'||version from v_presets where id=pg_temp.pid('mercado')),'Mercado grande|30000000|2',
 'versión · la edición rechazada no cambió nada');
select is((select (owner_user_id is null and group_id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' and updated_by='22222222-2222-4222-8222-222222222222'
 and created_by='11111111-1111-4111-8111-111111111111') from v_presets where id=pg_temp.pid('mercado')),true,
 'P6 · update_capture_preset no cambia owner_user_id ni group_id; updated_by es quien editó y created_by no cambia');

-- =====================================================================================================================
-- P1: el tope, 10 privados por persona y 10 de la pareja por pareja, contados por separado.
-- =====================================================================================================================
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
-- Sara ya tiene 2 privados (almuerzo, salario); llega a 10.
select public.create_capture_preset(gen_random_uuid()::text,'me','expense','Privado '||i,'other',null,null,null,null,null,null) from generate_series(3,10) i;
select is(pg_temp.mine('me'),10::bigint,'tope · Sara tiene 10 privados');
select is(pg_temp.err($$select public.create_capture_preset(gen_random_uuid()::text,'me','expense','Privado 11','other',null,null,null,null,null,null)$$),
 'JT502|presetLimitReached|me','tope · el undécimo privado se rechaza (D-9); el error dice el tope privado y ningún recuento');
-- Los privados no cuentan para el de la pareja: Sara, con 10 privados, sigue creando de la pareja.
select public.create_capture_preset(gen_random_uuid()::text,'couple','expense','Pareja '||i,'other',null,null,null,null,null,null) from generate_series(3,6) i;
select tests.authenticate_as('22222222-2222-4222-8222-222222222222');
-- Los privados de Sara no cuentan para Tomás: crea uno privado con Sara en su tope.
insert into k select 'gym_tomas',public.create_capture_preset(gen_random_uuid()::text,'me','expense','Gimnasio','health',null,null,null,null,null,null);
select is((select v->>'scope' from k where name='gym_tomas'),'me','tope · los privados de Sara no cuentan para el tope privado de Tomás');
select public.create_capture_preset(gen_random_uuid()::text,'couple','expense','Pareja '||i,'other',null,null,null,null,null,null) from generate_series(7,10) i;
select is(pg_temp.mine('couple'),10::bigint,'tope · la pareja tiene 10 de la pareja, creados por los dos');
select is(pg_temp.err($$select public.create_capture_preset(gen_random_uuid()::text,'couple','expense','Pareja 11','other',null,null,null,null,null,null)$$),
 'JT502|presetLimitReached|couple','tope · el undécimo de la pareja se rechaza para Tomás, sin revelar los privados de Sara');
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
select is(pg_temp.err($$select public.create_capture_preset(gen_random_uuid()::text,'couple','expense','Pareja 11','other',null,null,null,null,null,null)$$),
 'JT502|presetLimitReached|couple','tope · y para Sara, lo cree quien lo cree');
select is(pg_temp.err(format('select public.create_capture_preset_from_transaction(gen_random_uuid()::text,%L,''me'',''Desde movimiento'',null)',gen_random_uuid())),
 'JT502|presetLimitReached|me','tope · también se aplica al alta desde un movimiento');
-- Editar no cuenta: Sara, en su tope, edita uno privado.
select is(pg_temp.err(format('select public.update_capture_preset(%L,1,''Almuerzo'',''restaurants'',''2500000'',null,null,null,null,null)',pg_temp.pid('almuerzo'))),
 'ok','tope · editar no cuenta para el tope');

-- =====================================================================================================================
-- P6: idempotencia de las altas, en el orden de ADR-013 §3.
-- =====================================================================================================================
-- La misma clave con la misma huella devuelve el mismo atajo, también con el tope ya alcanzado.
select is((public.create_capture_preset('c0000000-0000-4000-8000-000000000001','me','expense','Almuerzo del trabajo','restaurants',null,null,null,null,null,null)->>'id')::uuid,
 pg_temp.pid('almuerzo'),'idempotencia · el reintento con la misma clave devuelve el mismo atajo, aunque el tope ya se alcanzó');
select is(pg_temp.err($$select public.create_capture_preset('c0000000-0000-4000-8000-000000000001','me','expense','Otro nombre','restaurants',null,null,null,null,null,null)$$),
 'JT008|idempotencyKeyReused|','idempotencia · la misma clave con otra huella falla con su error propio');
reset role;
select is((select count(*) from v_presets where owner_user_id='11111111-1111-4111-8111-111111111111'),10::bigint,'idempotencia · el reintento no creó otro ni consumió el tope');

-- =====================================================================================================================
-- Borrado físico y auditoría (§8; P5, P7).
-- =====================================================================================================================
select tests.authenticate_as('22222222-2222-4222-8222-222222222222');
select is(pg_temp.err(format('select public.delete_capture_preset(%L,1)',pg_temp.pid('mercado'))),'JT011|versionConflict|','versión · borrar con una versión vieja falla');
select is((public.delete_capture_preset(pg_temp.pid('mercado'),2)->>'deleted')::uuid,pg_temp.pid('mercado'),'P5 · Tomás borra uno de la pareja que creó Sara');
reset role;
select is((select count(*) from v_presets where id=pg_temp.pid('mercado')),0::bigint,'borrado · físico: no queda la fila');
select is((select string_agg(action||':'||case actor_user_id when '11111111-1111-4111-8111-111111111111' then 'sara' when '22222222-2222-4222-8222-222222222222' then 'tomas' else '?' end,',' order by array_position(array['create','update','delete'],action))
 from v_events where entity_id=pg_temp.pid('mercado')),'create:sara,update:tomas,delete:tomas',
 'auditoría · las tres escrituras de uno de la pareja dejan su evento con el actor de quien la hizo, y el del borrado sobrevive al borrado físico');
select is((select count(*) from v_events where entity_id=pg_temp.pid('mercado') and visible_to_user_id is not null),0::bigint,
 'auditoría · los eventos de uno de la pareja no llevan clasificación privada');
select is((select bool_and(visible_to_user_id='11111111-1111-4111-8111-111111111111' and actor_user_id='11111111-1111-4111-8111-111111111111') from v_events
 where entity_id=pg_temp.pid('almuerzo')),true,'P7 · los eventos de un privado (alta y edición) llevan visible_to_user_id = su dueña');
select is((select string_agg(action,',' order by array_position(array['create','update','delete'],action)) from v_events where entity_id=pg_temp.pid('almuerzo')),'create,update',
 'P7 · también se auditan el alta y la edición de un privado');
select is((select "after" from v_events where entity_id=pg_temp.pid('mercado') and action='delete'),'{"scope":"couple","version":2}'::jsonb,
 'auditoría · el evento del borrado no copia los campos del atajo: solo el contexto y la versión');
select is((select count(*) from v_events where "after" ? 'name' or "after" ? 'note' or "after" ? 'amount_minor' or "before" is not null),0::bigint,
 'auditoría · ningún evento de un atajo copia su nombre, su nota ni su importe');
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
select is(left(pg_temp.err('select count(*) from juntia_data.audit_events'),5),'42501',
 'auditoría · authenticated no lee audit_events');

-- =====================================================================================================================
-- Alta desde un movimiento (§5; P2, P3). Copia cerrada; el movimiento de origen no cambia.
-- =====================================================================================================================
reset role;
-- Libera el tope privado de Sara para esta sección (como dueño: no es una escritura de la app).
delete from juntia_data.capture_presets where owner_user_id='11111111-1111-4111-8111-111111111111' and name like 'Privado %';
delete from juntia_data.capture_presets where group_id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' and name like 'Pareja %';
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
insert into k select 'tx_priv',public.create_transaction(gen_random_uuid()::text,'expense','4500000','restaurants',current_date::text,'Almuerzo con el equipo');
insert into k select 'tx_shared',public.create_shared_expense(gen_random_uuid()::text,'25000000','market',current_date::text,'Mercado',
 '22222222-2222-4222-8222-222222222222','percent','{60,40}','{"11111111-1111-4111-8111-111111111111":"15000000","22222222-2222-4222-8222-222222222222":"10000000"}');
insert into k select 'tx_amount',public.create_shared_expense(gen_random_uuid()::text,'9000000','home',current_date::text,null,
 '11111111-1111-4111-8111-111111111111','amount',null,'{"11111111-1111-4111-8111-111111111111":"6000000","22222222-2222-4222-8222-222222222222":"3000000"}');
create temp table tx_before as select * from v_tx;
grant select on tx_before to authenticated;
insert into k select 'from_priv',public.create_capture_preset_from_transaction(gen_random_uuid()::text,pg_temp.pid('tx_priv'),'me','Almuerzo',null);
select is((select (v->>'scope')||'|'||(v->>'kind')||'|'||(v->>'category_id')||'|'||coalesce(v->>'amount_minor','vacío')||'|'||(v->>'note') from k where name='from_priv'),
 'me|expense|restaurants|vacío|Almuerzo con el equipo','desde un movimiento · copia el tipo, la categoría y la descripción como nota; el importe empieza vacío (P2)');
insert into k select 'from_shared_me',public.create_capture_preset_from_transaction(gen_random_uuid()::text,pg_temp.pid('tx_shared'),'me','Mercado privado',null);
select is((select (v->>'scope')||'|'||coalesce(v->>'payer_user_id','-')||'|'||coalesce(v->>'split_mode','-')||'|'||coalesce(v->>'parts','-') from k where name='from_shared_me'),
 'me|-|-|-','desde un movimiento · de un gasto de la pareja con «Solo yo» (P3): sin pagador ni reparto');
insert into k select 'from_shared_couple',public.create_capture_preset_from_transaction(gen_random_uuid()::text,pg_temp.pid('tx_shared'),'couple','Mercado de la semana',null);
select is((select (v->>'scope')||'|'||(v->>'payer_user_id')||'|'||(v->>'split_mode')||'|'||(v->'split_percents')::text||'|'||coalesce(v->>'amount_minor','vacío') from k where name='from_shared_couple'),
 'couple|22222222-2222-4222-8222-222222222222|percent|[60, 40]|vacío','desde un movimiento · con «La pareja», el pagador y el reparto del gasto; el importe sigue vacío');
insert into k select 'from_amount',public.create_capture_preset_from_transaction(gen_random_uuid()::text,pg_temp.pid('tx_amount'),'couple','Arriendo',null);
select is((select (v->>'payer_user_id')||'|'||coalesce(v->>'split_mode','-')||'|'||coalesce(v->>'split_percents','-')||'|'||coalesce(v->>'parts','-') from k where name='from_amount'),
 '11111111-1111-4111-8111-111111111111|-|-|-',
 'desde un movimiento · de un reparto por importe, solo el pagador; el reparto se elige al anotar («Copiar pagador, no el reparto», 9 dic 2026)');
select is(pg_temp.err($$select public.create_capture_preset(gen_random_uuid()::text,'couple','expense','Sin pagador','home',null,null,null,'equal',null,null)$$),
 'JT111|notCoupleMember|','§1 · un reparto sin pagador se rechaza');
select is((select public.create_capture_preset(gen_random_uuid()::text,'couple','expense','Solo pagador','home',null,null,'22222222-2222-4222-8222-222222222222',null,null,null)->>'split_mode'),
 null,'§1 · un atajo de la pareja con el pagador y sin reparto es válido');
reset role;
select is((select count(*) from (select * from v_tx except select * from tx_before) d),0::bigint,'desde un movimiento · el movimiento de origen no cambia');
select is((select count(*) from v_presets p where p.id in (pg_temp.pid('from_priv'),pg_temp.pid('from_shared_me'),pg_temp.pid('from_shared_couple'),pg_temp.pid('from_amount'))),4::bigint,
 'desde un movimiento · las cuatro altas existen');
select tests.authenticate_as('22222222-2222-4222-8222-222222222222');
insert into k select 'tx_tomas',public.create_transaction(gen_random_uuid()::text,'expense','3000000','transport',current_date::text,'Taxi');
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
select is(pg_temp.err(format('select public.create_capture_preset_from_transaction(gen_random_uuid()::text,%L,''me'',''Taxi de Tomás'',null)',pg_temp.pid('tx_tomas'))),
 'JT010|transactionNotFound|','desde un movimiento · un privado ajeno responde como inexistente (FR-061)');
select is(pg_temp.err(format('select public.create_capture_preset_from_transaction(gen_random_uuid()::text,%L,''me'',''Inventado'',null)',gen_random_uuid())),
 'JT010|transactionNotFound|','desde un movimiento · uno inventado responde igual');
select tests.authenticate_as('33333333-3333-4333-8333-333333333333');
select is(pg_temp.err(format('select public.create_capture_preset_from_transaction(gen_random_uuid()::text,%L,''me'',''Ajeno'',null)',pg_temp.pid('tx_shared'))),
 'JT010|transactionNotFound|','desde un movimiento · un compartido de otra pareja responde igual para Ana');

-- =====================================================================================================================
-- Un atajo no es dinero (§7): ninguna lectura de lo previsto ni ninguna cifra lo lee.
-- =====================================================================================================================
reset role;
select is((select count(*)::int from pg_depend d join pg_rewrite r on r.oid=d.objid join pg_class c on c.oid=r.ev_class
 where d.refobjid='juntia_data.capture_presets'::regclass and c.relname<>'capture_presets_list' and c.relnamespace<>pg_my_temp_schema()),0,
 '§7 · ninguna vista salvo capture_presets_list lee capture_presets');
select is((select count(*)::int from pg_proc p where p.pronamespace in ('public'::regnamespace,'juntia_private'::regnamespace)
 and p.proname ~ '(recurr|occurrence|budget|balance|goal|home_pending|analysis)' and (p.prosrc ~ 'capture_preset' or coalesce(pg_get_function_sqlbody(p.oid),'') ~ 'capture_preset')),0,
 '§7 · ninguna función de recurrencias, presupuestos, saldos, metas ni Inicio lee capture_presets');

select * from finish();
rollback;
