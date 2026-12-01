-- 006 · T010–T011 · Rol juntia_outing_relay y Mover a Pareja con planes (research R6, R7; F125-3, F125-5, F125-16,
-- F125-18, F125-22, F127-3, F127-10). En rojo hasta T031. Cifras hipotéticas de contracts/dataset.md (D-9), en minor.
begin;
select no_plan();

-- ===================================================================================================================
-- T010 · Rol (catálogo). Estado final después de la migración.
-- ===================================================================================================================
select has_role('juntia_outing_relay','existe el rol dedicado');
select ok((select not rolcanlogin and not rolbypassrls and not rolsuper and not rolcreatedb and not rolcreaterole and not rolreplication
  from pg_roles where rolname='juntia_outing_relay'),'NOLOGIN, NOBYPASSRLS y sin privilegios administrativos');
select is((select array_agg(r.rolname order by r.rolname) from pg_auth_members m join pg_roles r on r.oid=m.roleid
  where m.member='juntia_outing_relay'::regrole),array['juntia_writer']::name[],'su única membresía es juntia_writer');
select ok((select inherit_option and not admin_option from pg_auth_members
  where member='juntia_outing_relay'::regrole and roleid='juntia_writer'::regrole),'con herencia explícita y sin ADMIN OPTION');
-- Precisión aprobada por el gestor (30 nov 2026; R6, F125-22 punto 4): PostgreSQL ≥ 16 da al creador no superusuario
-- (postgres) una membresía automática concedida por supabase_admin, que postgres no puede revocar; igual que
-- juntia_membership desde la 003. Se afirma esa fila EXACTA y ninguna otra: si cambia un atributo, la prueba falla.
select is((select jsonb_agg(jsonb_build_object('member',m.member::regrole::text,'grantor',m.grantor::regrole::text,'admin',m.admin_option,
  'inherit',m.inherit_option,'set',m.set_option)) from pg_auth_members m where m.roleid='juntia_outing_relay'::regrole),
  '[{"member":"postgres","grantor":"supabase_admin","admin":true,"inherit":false,"set":false}]'::jsonb,
  'una sola fila: la automática de la plataforma (postgres, sin inherit ni set); el migrador no conserva la suya');
select is((select count(*)::int from pg_auth_members m join pg_roles r on r.oid=m.member where m.roleid='juntia_outing_relay'::regrole
  and r.rolname in('authenticated','anon','juntia_writer','juntia_membership','service_role','authenticator')),0,'ningún rol de la app es miembro');
select ok(not pg_has_role('postgres','juntia_outing_relay','USAGE') and not pg_has_role('postgres','juntia_outing_relay','SET'),
  'postgres no hereda ni puede asumir el rol');
select ok(not pg_has_role('juntia_writer','juntia_outing_relay','MEMBER'),'juntia_writer no puede asumir el rol');
select ok(not pg_has_role('authenticated','juntia_outing_relay','MEMBER'),'authenticated no puede asumir el rol');
select is((select array_agg(p.oid::regprocedure::text order by p.oid::regprocedure::text) from pg_proc p
  where p.proowner='juntia_outing_relay'::regrole),
  array['juntia_private.reclassify_to_shared(text,uuid,integer,text,smallint[],jsonb)',
        'juntia_private.undo_reclassify_to_shared(text,uuid,integer)'],'es dueño solo de las dos funciones de Mover a Pareja');
select is((select count(*)::int from pg_class where relowner='juntia_outing_relay'::regrole)
  + (select count(*)::int from pg_namespace where nspowner='juntia_outing_relay'::regrole),0,'no es dueño de tablas ni esquemas');
select ok((select bool_and(prosecdef and proconfig @> array['search_path=""']) from pg_proc where proowner='juntia_outing_relay'::regrole),
  'las dos conservan security definer y search_path vacío');
-- Ningún permiso temporal sobrevive (regla 9).
select ok(not has_schema_privilege('juntia_outing_relay','juntia_private','create'),'sin CREATE temporal para el rol');
select ok(not has_schema_privilege('juntia_writer','juntia_private','create'),'sin CREATE temporal para juntia_writer');
-- Privilegios efectivos iguales a los de juntia_writer, objeto por objeto y columna por columna.
select is((select count(*)::int from pg_class c join pg_namespace n on n.oid=c.relnamespace
  cross join unnest(array['select','insert','update','delete']) priv
  where n.nspname in('juntia_data','public') and c.relkind in('r','v')
  and has_table_privilege('juntia_outing_relay',c.oid,priv)<>has_table_privilege('juntia_writer',c.oid,priv)),0,
  'privilegios de tabla iguales a los de juntia_writer');
select is((select count(*)::int from pg_attribute a join pg_class c on c.oid=a.attrelid join pg_namespace n on n.oid=c.relnamespace
  cross join unnest(array['select','insert','update']) priv
  where n.nspname='juntia_data' and c.relkind='r' and a.attnum>0 and not a.attisdropped
  and has_column_privilege('juntia_outing_relay',c.oid,a.attnum,priv)<>has_column_privilege('juntia_writer',c.oid,a.attnum,priv)),0,
  'privilegios por columna iguales (incluidos los grant update(…) de P0)');
select is((select count(*)::int from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname in('juntia_private','public')
  and has_function_privilege('juntia_outing_relay',p.oid,'execute')<>has_function_privilege('juntia_writer',p.oid,'execute')),0,
  'execute igual al de juntia_writer');
select ok(has_schema_privilege('juntia_outing_relay','juntia_data','usage')=has_schema_privilege('juntia_writer','juntia_data','usage')
  and has_schema_privilege('juntia_outing_relay','juntia_private','usage')=has_schema_privilege('juntia_writer','juntia_private','usage'),
  'usage de esquema igual');
-- execute y aislamiento de las dos funciones (F127-3).
select ok(has_function_privilege('authenticated','public.reclassify_to_shared(text,uuid,integer,text,smallint[],jsonb)','execute')
  and has_function_privilege('authenticated','public.undo_reclassify_to_shared(text,uuid,integer)','execute'),
  'los envoltorios públicos siguen ejecutables por authenticated');
select ok(not has_function_privilege('anon','juntia_private.reclassify_to_shared(text,uuid,integer,text,smallint[],jsonb)','execute')
  and not has_function_privilege('anon','juntia_private.undo_reclassify_to_shared(text,uuid,integer)','execute'),'anon no las ejecuta');

-- ===================================================================================================================
-- T011 · Casos (research R7; D-9; F1–F7).
-- ===================================================================================================================
select tests.create_user('11111111-1111-4111-8111-111111111111','sara@seed.test');
select tests.create_user('22222222-2222-4222-8222-222222222222','tomas@seed.test');
select tests.create_user('33333333-3333-4333-8333-333333333333','ana@seed.test');
select tests.seed_couple('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222');

create temp table ids(k text primary key, v uuid);
grant all on ids to authenticated;
create function pg_temp.id(p text) returns uuid language sql as $$ select v from ids where k=p $$;
create function pg_temp.private(p_key text, p_amount text, p_cat text) returns uuid language plpgsql as $$
declare r uuid := (public.create_transaction(gen_random_uuid()::text,'expense',p_amount,p_cat,'2026-12-06',null)->>'id')::uuid;
begin insert into ids values(p_key,r); return r; end $$;
create function pg_temp.move(p_key text, p_amount text) returns jsonb language plpgsql as $$
declare r jsonb := public.reclassify_to_shared(gen_random_uuid()::text,pg_temp.id(p_key),1,'equal',null,
  jsonb_build_object('11111111-1111-4111-8111-111111111111',(p_amount::bigint/2)::text,'22222222-2222-4222-8222-222222222222',(p_amount::bigint/2)::text));
begin insert into ids values(p_key||'_S',(r->'shared'->>'id')::uuid); return r; end $$;
create function pg_temp.plan_of(p uuid) returns uuid language sql as $$ select outing_id from juntia_data.outing_transactions where transaction_id=p $$;
create function pg_temp.total(p_plan uuid) returns bigint language sql as $$ select (public.outing_detail(p_plan)->>'total_minor')::bigint $$;
grant execute on function pg_temp.id(text),pg_temp.private(text,text,text),pg_temp.move(text,text),pg_temp.total(uuid) to authenticated;

select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
insert into ids values('pueblo',(public.create_outing(gen_random_uuid()::text,'me','Ir al pueblo',null,null,null,null)->>'id')::uuid);
insert into ids values('cartagena',(public.create_outing(gen_random_uuid()::text,'couple','Cartagena',null,null,null,null)->>'id')::uuid);
insert into ids values('boda',(public.create_outing(gen_random_uuid()::text,'couple','Boda de Ana',null,null,null,null)->>'id')::uuid);
insert into ids values('c2024',(public.create_outing(gen_random_uuid()::text,'couple','Cartagena 2024',null,null,null,null)->>'id')::uuid);
insert into ids values('pueblo25',(public.create_outing(gen_random_uuid()::text,'me','Ir al pueblo 2025',null,null,null,null)->>'id')::uuid);

-- Los cuatro casos de R7.
select pg_temp.private('nada','4000000','restaurants');
select is((pg_temp.move('nada','4000000'))->'outing','null'::jsonb,'sin plan: el compartido nuevo sin plan');
select pg_temp.private('compartido','4000000','restaurants');
select lives_ok(format('select public.tag_expenses(gen_random_uuid()::text,%L::uuid,array[%L::uuid])',pg_temp.id('cartagena'),pg_temp.id('compartido')),
  'privado en el plan compartido');
select ok((pg_temp.move('compartido','4000000'))->'outing'->>'id'=pg_temp.id('cartagena')::text,'compartido: el gasto nuevo hereda el plan');
select pg_temp.private('privado','8500000','market');
select lives_ok(format('select public.tag_expenses(gen_random_uuid()::text,%L::uuid,array[%L::uuid])',pg_temp.id('pueblo'),pg_temp.id('privado')),
  'privado en su plan privado');
select is((pg_temp.move('privado','8500000'))->>'outing_dropped','true','privado activo: la etiqueta no pasa (outing_dropped)');
select pg_temp.private('cerrado','3000000','other');
select lives_ok(format('select public.tag_expenses(gen_random_uuid()::text,%L::uuid,array[%L::uuid])',pg_temp.id('pueblo25'),pg_temp.id('cerrado')),'');
select lives_ok(format('select public.close_outing(gen_random_uuid()::text,%L::uuid,1)',pg_temp.id('pueblo25')),'Ir al pueblo 2025 cerrado');
select throws_ok(format('select public.reclassify_to_shared(gen_random_uuid()::text,%L::uuid,1,''equal'',null,''{"11111111-1111-4111-8111-111111111111":"1500000","22222222-2222-4222-8222-222222222222":"1500000"}''::jsonb)',
  pg_temp.id('cerrado')),null,'outingClosed','privado cerrado: se rechaza');
reset role;
select is((select status from juntia_data.transactions where id=pg_temp.id('cerrado')),'active','y no anuló nada');
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');

-- D-9: Deshacer con el plan privado elegible, cerrado o eliminado en la ventana.
select pg_temp.private('g','8500000','market');
select lives_ok(format('select public.tag_expenses(gen_random_uuid()::text,%L::uuid,array[%L::uuid])',pg_temp.id('pueblo'),pg_temp.id('g')),'G en Ir al pueblo');
select pg_temp.move('g','8500000');
select set_config('t.undo_g',public.undo_reclassify_to_shared('c0000000-0000-4000-8000-000000000009',pg_temp.id('g_S'),1)::text,true);
select ok(current_setting('t.undo_g')::jsonb->'outing'->>'id'=pg_temp.id('pueblo')::text,'D-9 elegible: R recupera Ir al pueblo');
select is(public.undo_reclassify_to_shared('c0000000-0000-4000-8000-000000000009',pg_temp.id('g_S'),1),current_setting('t.undo_g')::jsonb,
  'D-9 repetición: la misma clave devuelve lo mismo, sin escribir');
select is(pg_temp.total(pg_temp.id('pueblo')),8500000::bigint,'el gasto cuenta una vez en el plan');

-- F1–F7 (F125-5): la asociación original manda, no la etiqueta de S en la ventana.
-- F1 · inverso: H sin plan; S se asocia a Cartagena en la ventana; R queda sin plan.
select pg_temp.private('h1','4000000','restaurants');
select set_config('t.cart_before',pg_temp.total(pg_temp.id('cartagena'))::text,true);
select pg_temp.move('h1','4000000');
reset role;
select tests.authenticate_as('22222222-2222-4222-8222-222222222222');
select lives_ok(format('select public.set_expense_outing(gen_random_uuid()::text,%L::uuid,%L::uuid)',pg_temp.id('h1_S'),pg_temp.id('cartagena')),
  'Tomás asocia S a Cartagena en la ventana');
reset role;
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
select set_config('t.f1',public.undo_reclassify_to_shared(gen_random_uuid()::text,pg_temp.id('h1_S'),1)::text,true);
select ok(current_setting('t.f1')::jsonb->'outing'='null'::jsonb and current_setting('t.f1')::jsonb->'outing_skipped'='null'::jsonb,
  'F1: R sin plan; outing y outing_skipped nulos');
select is(pg_temp.total(pg_temp.id('cartagena'))::text,current_setting('t.cart_before'),'F1: Cartagena con las cifras de antes de mover');
-- F3 · original Cartagena; S pasa a Boda; R vuelve a Cartagena (privado en plan compartido).
select pg_temp.private('h3','4000000','restaurants');
select lives_ok(format('select public.tag_expenses(gen_random_uuid()::text,%L::uuid,array[%L::uuid])',pg_temp.id('cartagena'),pg_temp.id('h3')),'');
select set_config('t.boda_before',pg_temp.total(pg_temp.id('boda'))::text,true);
select pg_temp.move('h3','4000000');
select lives_ok(format('select public.set_expense_outing(gen_random_uuid()::text,%L::uuid,%L::uuid)',pg_temp.id('h3_S'),pg_temp.id('boda')),
  'S cambia a Boda de Ana en la ventana');
select set_config('t.f3',public.undo_reclassify_to_shared('c0000000-0000-4000-8000-000000000003',pg_temp.id('h3_S'),1)::text,true);
select ok(current_setting('t.f3')::jsonb->'outing'->>'id'=pg_temp.id('cartagena')::text,'F3: R recupera Cartagena');
select is(pg_temp.total(pg_temp.id('boda'))::text,current_setting('t.boda_before'),'F3: Boda con las cifras de antes; S anulado no cuenta');
select is((public.outing_detail(pg_temp.id('cartagena'))->>'own_private_minor')::bigint,4000000::bigint,'F3: R cuenta solo en la línea privada de Sara');
-- F7 · repetición de F3.
select is(public.undo_reclassify_to_shared('c0000000-0000-4000-8000-000000000003',pg_temp.id('h3_S'),1),current_setting('t.f3')::jsonb,
  'F7: la repetición no escribe');
-- F5 · original Cartagena 2024, cerrado: R vuelve por la excepción del relevo.
select pg_temp.private('h5','4000000','restaurants');
select lives_ok(format('select public.tag_expenses(gen_random_uuid()::text,%L::uuid,array[%L::uuid])',pg_temp.id('c2024'),pg_temp.id('h5')),'');
select pg_temp.move('h5','4000000');
select lives_ok(format('select public.close_outing(gen_random_uuid()::text,%L::uuid,1)',pg_temp.id('c2024')),'Cartagena 2024 cerrado');
select set_config('t.f5',public.undo_reclassify_to_shared(gen_random_uuid()::text,pg_temp.id('h5_S'),1)::text,true);
select ok(current_setting('t.f5')::jsonb->'outing'->>'id'=pg_temp.id('c2024')::text,'F5: R recupera el plan cerrado por el relevo');
-- F6 · original Cartagena eliminado en la ventana (F127-10: sin cifras del plan que comparar).
select pg_temp.private('h6','4000000','restaurants');
insert into ids values('cart6',(public.create_outing(gen_random_uuid()::text,'couple','Cartagena 6',null,null,null,null)->>'id')::uuid);
select lives_ok(format('select public.tag_expenses(gen_random_uuid()::text,%L::uuid,array[%L::uuid])',pg_temp.id('cart6'),pg_temp.id('h6')),'');
select pg_temp.move('h6','4000000');
select lives_ok(format('select public.delete_outing(gen_random_uuid()::text,%L::uuid,1)',pg_temp.id('cart6')),'Sara elimina el plan en la ventana');
select set_config('t.f6',public.undo_reclassify_to_shared(gen_random_uuid()::text,pg_temp.id('h6_S'),1)::text,true);
select ok(current_setting('t.f6')::jsonb->'outing'='null'::jsonb and current_setting('t.f6')::jsonb->'outing_skipped'='null'::jsonb,
  'F6: R sin plan y los dos campos nulos');
reset role;
select is(pg_temp.plan_of(pg_temp.id('h6_S')),null,'F6: la etiqueta de S la borró la cascada');
select is((select status from juntia_data.transactions where id=pg_temp.id('h6_S')),'voided','F6: S anulado');

-- Sin rastro para Tomás (F125-16): ve la etiqueta compartida de S, nunca R ni su asociación privada.
select tests.authenticate_as('22222222-2222-4222-8222-222222222222');
select is((select count(*)::int from public.expense_outings where transaction_id=pg_temp.id('h3_S')),1,'Tomás ve la etiqueta compartida de S');
select is((select count(*)::int from public.expense_outings where transaction_id=(current_setting('t.f3')::jsonb->>'restored_private_id')::uuid),0,
  'Tomás no ve R ni su etiqueta');
reset role;

-- Excepción del plan cerrado: ningún camino directo (R6).
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
select pg_temp.private('directo','1000000','other');
reset role;
select throws_ok(format('insert into juntia_data.outing_transactions(transaction_id,outing_id,tagged_by,tagged_at,private_owner_user_id) values(%L,%L,%L,now(),%L)',
  pg_temp.id('directo'),pg_temp.id('c2024'),'11111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-111111111111'),
  null,'outingClosed','insert directo en un plan cerrado: rechazado también para el dueño de la tabla');
set local "request.jwt.claims"='{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}';
select set_config('t.directo',pg_temp.id('directo')::text,true), set_config('t.c2024',pg_temp.id('c2024')::text,true);
set local role juntia_writer;
do $$ begin
  begin
    insert into juntia_data.outing_transactions(transaction_id,outing_id,tagged_by,tagged_at,private_owner_user_id)
     values(current_setting('t.directo')::uuid,current_setting('t.c2024')::uuid,'11111111-1111-4111-8111-111111111111',now(),'11111111-1111-4111-8111-111111111111');
    perform set_config('t.writer_insert','insertado',true);
  exception when others then perform set_config('t.writer_insert',sqlerrm,true);
  end;
end $$;
reset role;
select isnt(current_setting('t.writer_insert'),'insertado','insert directo como juntia_writer: rechazado');
select throws_ok(format('update juntia_data.outing_transactions set outing_id=%L where transaction_id=%L',pg_temp.id('boda'),pg_temp.id('h3_S')),
  null,null,'update de una etiqueta: imposible también como dueño');

-- savepoint activo, liberado y abortado.
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
select pg_temp.private('sp','2000000','other');
savepoint dentro;
select lives_ok($$select pg_temp.move('sp','2000000')$$,'Mover a Pareja dentro de un savepoint');
release savepoint dentro;
reset role;
select is((select status from juntia_data.transactions where id=pg_temp.id('sp')),'voided','tras liberar el savepoint, el movimiento queda');
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
select pg_temp.private('sp2','2000000','other');
savepoint abortado;
select pg_temp.move('sp2','2000000');
rollback to savepoint abortado;
reset role;
select is((select status from juntia_data.transactions where id=pg_temp.id('sp2')),'active','tras abortar el savepoint, no queda nada');
reset role;

-- ===================================================================================================================
-- F128-5 (revisión del PR #128): Mover a Pareja y Deshacer con un plan COMPARTIDO CERRADO, dentro de savepoints liberados y
-- abortados: gastos, etiquetas, auditoría e idempotencia.
-- ===================================================================================================================
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
insert into ids values('xc',(public.create_outing(gen_random_uuid()::text,'couple','Cartagena cerrada',null,null,null,null)->>'id')::uuid);
select pg_temp.private('h8','3000000','restaurants');
select pg_temp.private('h9','3000000','restaurants');
select lives_ok(format('select public.tag_expenses(gen_random_uuid()::text,%L::uuid,array[%L::uuid,%L::uuid])',pg_temp.id('xc'),pg_temp.id('h8'),pg_temp.id('h9')),
  'H8 y H9 en el plan compartido');
select lives_ok(format('select public.close_outing(gen_random_uuid()::text,%L::uuid,1)',pg_temp.id('xc')),'el plan compartido se cierra');
-- 006 PR B · «Cerrado el {fecha}» se lee de updated_at: el relevo (Mover a Pareja y Deshacer) no puede tocarlo.
reset role;
select set_config('t.xc_closed',(select updated_at::text||'|'||version::text from juntia_data.outings where id=pg_temp.id('xc')),true);
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
-- Mover a Pareja en un savepoint liberado: el sucesor entra en el plan cerrado por el relevo.
savepoint m8;
select set_config('t.m8',public.reclassify_to_shared('d0000000-0000-4000-8000-000000000008',pg_temp.id('h8'),1,'equal',null,
  '{"11111111-1111-4111-8111-111111111111":"1500000","22222222-2222-4222-8222-222222222222":"1500000"}'::jsonb)::text,true);
release savepoint m8;
select ok(current_setting('t.m8')::jsonb->'outing'->>'id'=pg_temp.id('xc')::text,'savepoint liberado: el sucesor hereda el plan cerrado');
select is(public.reclassify_to_shared('d0000000-0000-4000-8000-000000000008',pg_temp.id('h8'),1,'equal',null,
  '{"11111111-1111-4111-8111-111111111111":"1500000","22222222-2222-4222-8222-222222222222":"1500000"}'::jsonb),current_setting('t.m8')::jsonb,
  'la misma clave devuelve lo mismo, sin escribir');
-- Mover a Pareja en un savepoint abortado: no queda nada.
savepoint m9;
select set_config('t.m9',public.reclassify_to_shared('d0000000-0000-4000-8000-000000000009',pg_temp.id('h9'),1,'equal',null,
  '{"11111111-1111-4111-8111-111111111111":"1500000","22222222-2222-4222-8222-222222222222":"1500000"}'::jsonb)::text,true);
rollback to savepoint m9;
reset role;
select is(pg_temp.plan_of((current_setting('t.m8')::jsonb->'shared'->>'id')::uuid),pg_temp.id('xc'),'la etiqueta del sucesor de H8 quedó');
select is((select status from juntia_data.transactions where id=pg_temp.id('h8')),'voided','H8 anulado');
select is(pg_temp.plan_of(pg_temp.id('h8')),pg_temp.id('xc'),'H8 sigue en el plan como historial');
select is((select count(*)::int from juntia_data.audit_events where entity_type='outing_tag' and action='tag'
  and entity_id=(current_setting('t.m8')::jsonb->'shared'->>'id')::uuid and visible_to_user_id is null),1,'un evento de etiqueta del sucesor, sin clasificación privada');
select is((select status from juntia_data.transactions where id=pg_temp.id('h9')),'active','savepoint abortado: H9 sigue activo');
select is((select count(*)::int from juntia_data.transactions where moved_from_transaction_id=pg_temp.id('h9')),0,'sin sucesor de H9');
select is((select count(*)::int from juntia_data.audit_events where entity_id=pg_temp.id('h9') and action='move'),0,'sin auditoría de H9');
-- Deshacer en un savepoint abortado y después en uno liberado.
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
savepoint u8;
select public.undo_reclassify_to_shared('d0000000-0000-4000-8000-000000000018',(current_setting('t.m8')::jsonb->'shared'->>'id')::uuid,1);
rollback to savepoint u8;
savepoint u8b;
select set_config('t.u8',public.undo_reclassify_to_shared('d0000000-0000-4000-8000-000000000028',(current_setting('t.m8')::jsonb->'shared'->>'id')::uuid,1)::text,true);
release savepoint u8b;
select ok(current_setting('t.u8')::jsonb->'outing'->>'id'=pg_temp.id('xc')::text and current_setting('t.u8')::jsonb->'outing_skipped'='null'::jsonb,
  'Deshacer liberado: R recupera el plan compartido cerrado');
select is(public.undo_reclassify_to_shared('d0000000-0000-4000-8000-000000000028',(current_setting('t.m8')::jsonb->'shared'->>'id')::uuid,1),current_setting('t.u8')::jsonb,
  'la misma clave del Deshacer devuelve lo mismo');
reset role;
select is((select count(*)::int from juntia_data.transactions where restored_from_transaction_id=(current_setting('t.m8')::jsonb->'shared'->>'id')::uuid),1,
  'un solo restaurado: el Deshacer abortado no dejó nada');
select is(pg_temp.plan_of((current_setting('t.u8')::jsonb->>'restored_private_id')::uuid),pg_temp.id('xc'),'R está en el plan cerrado');
select is((select updated_at::text||'|'||version::text from juntia_data.outings where id=pg_temp.id('xc')),current_setting('t.xc_closed'),
  'cerrado → Mover a Pareja y Deshacer por el relevo: el updated_at y la versión del plan no cambian («Cerrado el {fecha}»)');
select is((select count(*)::int from juntia_data.audit_events where entity_type='outing_tag' and action='tag'
  and entity_id=(current_setting('t.u8')::jsonb->>'restored_private_id')::uuid and visible_to_user_id='11111111-1111-4111-8111-111111111111'),1,
  'el evento de R, clasificado para Sara');
select is((select status from juntia_data.transactions where id=(current_setting('t.m8')::jsonb->'shared'->>'id')::uuid),'voided','el sucesor quedó anulado');

-- ===================================================================================================================
-- F128-4 (revisión del PR #128): negativos estructurales del relevo. En esta transacción, que termina en rollback,
-- postgres usa su ADMIN sobre el rol (la fila automática de la plataforma, R6) para concederse SET y actuar como
-- juntia_outing_relay, como podría hacerlo quien controla las migraciones. Aun así, el trigger solo admite la cadena
-- recíproca hacia un plan COMPARTIDO de su pareja: sin cadena, hacia un plan privado o hacia otro plan, se rechaza.
-- ===================================================================================================================
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
select pg_temp.private('h10','2000000','other');
select lives_ok(format('select public.tag_expenses(gen_random_uuid()::text,%L::uuid,array[%L::uuid])',pg_temp.id('cartagena'),pg_temp.id('h10')),'H10 en Cartagena');
select pg_temp.move('h10','2000000');
select pg_temp.private('suelto','1000000','other');
-- F128-12: cadena recíproca VÁLIDA cuyo original está en un plan PRIVADO que se cierra durante la ventana. El Deshacer lo
-- restaura sin plan (outing_skipped), que es lo legítimo; después el rol dedicado no puede meter el restaurado en ese
-- plan privado cerrado. La versión anterior del trigger, que no exigía un plan compartido, sí lo habría admitido.
insert into ids values('p11',(public.create_outing(gen_random_uuid()::text,'me','Ir al pueblo 2026',null,null,null,null)->>'id')::uuid);
select pg_temp.private('h11','2500000','other');
select lives_ok(format('select public.tag_expenses(gen_random_uuid()::text,%L::uuid,array[%L::uuid])',pg_temp.id('p11'),pg_temp.id('h11')),'H11 en su plan privado');
select is((pg_temp.move('h11','2500000'))->>'outing_dropped','true','Mover a Pareja: la etiqueta privada no pasa');
select lives_ok(format('select public.close_outing(gen_random_uuid()::text,%L::uuid,1)',pg_temp.id('p11')),'el plan privado se cierra en la ventana');
select set_config('t.u11',public.undo_reclassify_to_shared(gen_random_uuid()::text,pg_temp.id('h11_S'),1)::text,true);
select ok(current_setting('t.u11')::jsonb->'outing'='null'::jsonb and current_setting('t.u11')::jsonb->'outing_skipped'->>'id'=pg_temp.id('p11')::text,
  'Deshacer: R vuelve sin plan y outing_skipped nombra el plan privado cerrado');
select lives_ok(format('select public.close_outing(gen_random_uuid()::text,%L::uuid,%s)',pg_temp.id('boda'),
  (select version from public.outings_list where id=pg_temp.id('boda'))),'Boda de Ana cerrada');
reset role;
select set_config('t.suelto',pg_temp.id('suelto')::text,true), set_config('t.h10s',pg_temp.id('h10_S')::text,true),
  set_config('t.c2024',pg_temp.id('c2024')::text,true), set_config('t.pueblo25',pg_temp.id('pueblo25')::text,true),
  set_config('t.boda',pg_temp.id('boda')::text,true),
  set_config('t.r11',current_setting('t.u11')::jsonb->>'restored_private_id',true), set_config('t.p11',pg_temp.id('p11')::text,true);
grant juntia_outing_relay to postgres with set true;
set local "request.jwt.claims"='{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}';
set local role juntia_outing_relay;
do $relay$
declare cases text[]:=array['sin_cadena','plan_privado','otro_plan']; k text; tx uuid; plan uuid; owner_id uuid;
begin
 foreach k in array cases loop
  tx:=case k when 'otro_plan' then current_setting('t.h10s') when 'plan_privado' then current_setting('t.r11') else current_setting('t.suelto') end::uuid;
  plan:=case k when 'sin_cadena' then current_setting('t.c2024') when 'plan_privado' then current_setting('t.p11') else current_setting('t.boda') end::uuid;
  owner_id:=case k when 'otro_plan' then null else '11111111-1111-4111-8111-111111111111'::uuid end;
  begin
   insert into juntia_data.outing_transactions(transaction_id,outing_id,tagged_by,tagged_at,private_owner_user_id)
    values(tx,plan,'11111111-1111-4111-8111-111111111111',now(),owner_id);
   perform set_config('t.relay_'||k,'insertado',true);
  exception when others then perform set_config('t.relay_'||k,sqlstate,true);
  end;
 end loop;
end $relay$;
reset role;
select is(current_setting('t.relay_sin_cadena'),'JT307','relevo sin cadena recíproca: outingRelayDenied');
select is(current_setting('t.relay_plan_privado'),'JT307','cadena válida de Deshacer hacia su plan PRIVADO cerrado: outingRelayDenied');
select is(pg_temp.plan_of(current_setting('t.r11')::uuid),null,'R sigue sin plan');
select is(current_setting('t.relay_otro_plan'),'JT307','cadena válida, pero hacia otro plan compartido cerrado: outingRelayDenied');

select * from finish();
rollback;
