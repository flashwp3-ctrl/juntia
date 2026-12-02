-- 006 · T004–T008 · Auditoría, crear y editar, etiquetas, bloqueo y eliminar (contracts/db-api.md; data-model §3).
-- Escrita antes de las funciones: en rojo hasta T022–T029. Firmas de contracts/db-api.md, con p_idempotency_key primero.
-- Importes en unidades menores (pesos × 100), como el resto de P0; cifras hipotéticas de contracts/dataset.md.
begin;
select no_plan();

-- Personas: Sara (join_order 1), Tomás (2) y Ana (tercera cuenta, sin pareja).
select tests.create_user('11111111-1111-4111-8111-111111111111','sara@seed.test');
select tests.create_user('22222222-2222-4222-8222-222222222222','tomas@seed.test');
select tests.create_user('33333333-3333-4333-8333-333333333333','ana@seed.test');
select tests.seed_couple('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222');

-- ===================================================================================================================
-- T004 · Auditoría ampliada (FR-004, FR-005; ADR-015 §1).
-- ===================================================================================================================
select has_column('juntia_data','audit_events','visible_to_user_id','existe visible_to_user_id');
select col_is_null('juntia_data','audit_events','visible_to_user_id','visible_to_user_id es nula: clasificación, no permiso');
select is((select confdeltype from pg_constraint where conrelid='juntia_data.audit_events'::regclass and contype='f'
  and conkey=array[(select attnum from pg_attribute where attrelid='juntia_data.audit_events'::regclass and attname='visible_to_user_id')]),
  'a'::"char",'visible_to_user_id: FK sin cascada');
select ok(pg_get_constraintdef((select oid from pg_constraint where conname='audit_events_entity_type_check'))
  ~ 'outing''' and pg_get_constraintdef((select oid from pg_constraint where conname='audit_events_entity_type_check')) ~ 'outing_tag'
  and pg_get_constraintdef((select oid from pg_constraint where conname='audit_events_entity_type_check')) ~ 'cover_photo',
  'entity_type admite outing, outing_tag y cover_photo (reservado)');
select ok(pg_get_constraintdef((select oid from pg_constraint where conname='audit_events_action_check')) ~ 'close'
  and pg_get_constraintdef((select oid from pg_constraint where conname='audit_events_action_check')) ~ 'reopen'
  and pg_get_constraintdef((select oid from pg_constraint where conname='audit_events_action_check')) ~ 'delete'
  and pg_get_constraintdef((select oid from pg_constraint where conname='audit_events_action_check')) ~ '''tag'''
  and pg_get_constraintdef((select oid from pg_constraint where conname='audit_events_action_check')) ~ 'untag',
  'action admite close, reopen, delete, tag y untag');
select ok(pg_get_constraintdef((select oid from pg_constraint where conname='idempotency_records_action_check')) ~ 'create_outing'
  and pg_get_constraintdef((select oid from pg_constraint where conname='idempotency_records_action_check')) ~ 'tag_expenses'
  and pg_get_constraintdef((select oid from pg_constraint where conname='idempotency_records_action_check')) ~ 'create_shared_expense_in_outing',
  'idempotency_records admite las acciones nuevas, incluidas las compuestas');
select has_trigger('juntia_data','audit_events','audit_events_append_only','se conserva el solo inserción');
select has_trigger('juntia_data','audit_events','audit_events_no_truncate','se conserva el no truncate');
select ok(not has_table_privilege('authenticated','juntia_data.audit_events','select'),'authenticated sigue sin leer audit_events');

-- ===================================================================================================================
-- T005 · Crear y editar (US-1, escenario 1; FR-001–FR-004; ADR-015 V7).
-- ===================================================================================================================
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
select set_config('t.priv',public.create_outing('a0000000-0000-4000-8000-000000000001','me','Ir al pueblo',null,null,null,null)::text,true);
select ok((current_setting('t.priv')::jsonb->>'owner_user_id')='11111111-1111-4111-8111-111111111111','Sara crea un plan privado propio');
select is(public.create_outing('a0000000-0000-4000-8000-000000000001','me','Ir al pueblo',null,null,null,null),
  current_setting('t.priv')::jsonb,'la misma clave devuelve el mismo plan, sin escribir dos veces');
select throws_ok($$select public.create_outing('a0000000-0000-4000-8000-000000000001','me','Otro nombre',null,null,null,null)$$,
  'JT008',null,'la misma clave con otro cuerpo: idempotencyKeyReused');
select set_config('t.shared',public.create_outing(gen_random_uuid()::text,'couple','Cartagena','2026-12-05','2026-12-09','300000000','trip')::text,true);
select ok((current_setting('t.shared')::jsonb->>'group_id')='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','Sara crea un plan de la pareja activa');
select throws_ok($$select public.create_outing(gen_random_uuid()::text,'me','',null,null,null,null)$$,null,'invalidOutingName','nombre vacío');
select throws_ok($$select public.create_outing(gen_random_uuid()::text,'me','Fechas','2026-12-09','2026-12-05',null,null)$$,null,'invalidOutingDates','fin antes de inicio');
select throws_ok($$select public.create_outing(gen_random_uuid()::text,'me','Cero',null,null,'0',null)$$,null,null,'presupuesto cero rechazado');
reset role;
select tests.authenticate_as('33333333-3333-4333-8333-333333333333');
select throws_ok($$select public.create_outing(gen_random_uuid()::text,'couple','Sin pareja',null,null,null,null)$$,'JT105',null,
  'sin pareja activa no hay plan compartido: coupleNotActive');
reset role;
select tests.authenticate_as('22222222-2222-4222-8222-222222222222');
select set_config('t.shared_v2',public.update_outing(gen_random_uuid()::text,(current_setting('t.shared')::jsonb->>'id')::uuid,1,
  'Cartagena','2026-12-05','2026-12-10','300000000','trip')::text,true);
select is((current_setting('t.shared_v2')::jsonb->>'version')::int,2,'Tomás edita el plan compartido: versión 2');
select throws_ok(format('select public.update_outing(gen_random_uuid()::text,%L::uuid,1,''X'',null,null,null,null)',
  current_setting('t.shared')::jsonb->>'id'),'JT011',null,'versión vieja: versionConflict');
select throws_ok(format('select public.update_outing(gen_random_uuid()::text,%L::uuid,1,''Ajeno'',null,null,null,null)',
  current_setting('t.priv')::jsonb->>'id'),null,'outingNotFound','Tomás no ve ni edita el plan privado de Sara');
reset role;
select is((select count(*)::int from juntia_data.audit_events where entity_type='outing' and action='create'
  and entity_id=(current_setting('t.shared')::jsonb->>'id')::uuid and actor_user_id='11111111-1111-4111-8111-111111111111'),1,
  'evento outing/create con el actor correcto');
select is((select count(*)::int from juntia_data.audit_events where entity_type='outing' and action='update'
  and entity_id=(current_setting('t.shared')::jsonb->>'id')::uuid and actor_user_id='22222222-2222-4222-8222-222222222222'),1,
  'evento outing/update con el actor correcto');
select throws_ok($$update juntia_data.audit_events set action='update' where entity_type='outing'$$,null,null,'el evento no se edita');
select throws_ok($$delete from juntia_data.audit_events where entity_type='outing'$$,null,null,'el evento no se borra');

-- ===================================================================================================================
-- T006 · Etiquetas (FR-012–FR-014; Q15; US-4; F127-22).
-- ===================================================================================================================
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
select set_config('t.g1',public.create_transaction(gen_random_uuid()::text,'expense','6000000','transport','2026-12-01',null)::text,true);
select set_config('t.g2',public.create_transaction(gen_random_uuid()::text,'expense','8500000','market','2026-12-02',null)::text,true);
select set_config('t.s1',public.create_shared_expense(gen_random_uuid()::text,'90000000','transport','2026-12-05',null,
  '11111111-1111-4111-8111-111111111111','equal',null,
  '{"11111111-1111-4111-8111-111111111111":"45000000","22222222-2222-4222-8222-222222222222":"45000000"}'::jsonb)::text,true);
select set_config('t.tag1',public.tag_expenses('b0000000-0000-4000-8000-000000000001',(current_setting('t.priv')::jsonb->>'id')::uuid,
  array[(current_setting('t.g1')::jsonb->>'id')::uuid,(current_setting('t.g2')::jsonb->>'id')::uuid])::text,true);
select is((current_setting('t.tag1')::jsonb->>'tagged')::int,2,'Añadir gastos: los dos en una operación');
select is(public.tag_expenses('b0000000-0000-4000-8000-000000000001',(current_setting('t.priv')::jsonb->>'id')::uuid,
  array[(current_setting('t.g1')::jsonb->>'id')::uuid,(current_setting('t.g2')::jsonb->>'id')::uuid]),current_setting('t.tag1')::jsonb,
  'repetir con la misma clave no duplica nada');
select is((public.tag_expenses(gen_random_uuid()::text,(current_setting('t.priv')::jsonb->>'id')::uuid,
  array[(current_setting('t.g1')::jsonb->>'id')::uuid])->>'tagged')::int,0,'un gasto ya en este plan cuenta como hecho, sin escribir');
select throws_ok(format('select public.tag_expenses(gen_random_uuid()::text,%L::uuid,array[%L::uuid])',
  current_setting('t.priv')::jsonb->>'id',current_setting('t.s1')::jsonb->>'id'),null,'outingSelectionChanged',
  'FR-012: un compartido en un plan privado se rechaza por llamada directa');
select throws_ok(format('select public.tag_expenses(gen_random_uuid()::text,%L::uuid,array[]::uuid[])',current_setting('t.priv')::jsonb->>'id'),
  null,null,'de 1 a 200 ids');
reset role;
select is((select version from juntia_data.transactions where id=(current_setting('t.g1')::jsonb->>'id')::uuid),1,
  'etiquetar no sube la versión del gasto');
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
select lives_ok(format('select public.set_expense_outing(gen_random_uuid()::text,%L::uuid,%L::uuid)',
  current_setting('t.s1')::jsonb->>'id',current_setting('t.shared')::jsonb->>'id'),'set_expense_outing pone el plan compartido');
select lives_ok(format('select public.set_expense_outing(gen_random_uuid()::text,%L::uuid,null)',current_setting('t.g2')::jsonb->>'id'),
  'set_expense_outing quita el plan');
reset role;
select ok((select tagged_by is not null and tagged_at is not null and private_owner_user_id is null from juntia_data.outing_transactions
  where transaction_id=(current_setting('t.s1')::jsonb->>'id')::uuid),'etiqueta compartida: actor y fecha, sin dueña privada');
select is((select private_owner_user_id from juntia_data.outing_transactions where transaction_id=(current_setting('t.g1')::jsonb->>'id')::uuid),
  '11111111-1111-4111-8111-111111111111'::uuid,'etiqueta privada: private_owner_user_id = Sara');
select is((select count(*)::int from juntia_data.audit_events where entity_type='outing_tag' and action='tag'
  and entity_id=(current_setting('t.g1')::jsonb->>'id')::uuid and visible_to_user_id='11111111-1111-4111-8111-111111111111'),1,
  'el evento de un privado queda clasificado para su dueña');
-- tag_expense_internal no es una vía alternativa (F127-22).
select ok(not has_function_privilege('authenticated','juntia_private.tag_expense_internal(text,uuid,uuid)','execute'),
  'authenticated no ejecuta tag_expense_internal');
select ok(not has_function_privilege('anon','juntia_private.tag_expense_internal(text,uuid,uuid)','execute'),
  'anon no ejecuta tag_expense_internal');
select is((select count(*)::int from pg_proc where proname='tag_expense_internal' and pronamespace='public'::regnamespace),0,
  'sin envoltorio público');

-- F128-1 (revisión del PR #128; R10, FR-014): un gasto que ya está en el plan solo cuenta como hecho si sigue activo y
-- compatible. Selección mixta: un anulado con su etiqueta y un activo sin plan → outingSelectionChanged, ninguno se asocia.
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
select set_config('t.g3',public.create_transaction(gen_random_uuid()::text,'expense','2000000','market','2026-12-03',null)::text,true);
select lives_ok(format('select public.void_transaction(gen_random_uuid()::text,%L::uuid,1,''delete'')',current_setting('t.g1')::jsonb->>'id'),
  'G1, ya en Ir al pueblo, se anula (conserva su etiqueta)');
select throws_ok(format('select public.tag_expenses(gen_random_uuid()::text,%L::uuid,array[%L::uuid,%L::uuid])',current_setting('t.priv')::jsonb->>'id',
  current_setting('t.g1')::jsonb->>'id',current_setting('t.g3')::jsonb->>'id'),'JT305',null,'anulado con etiqueta + activo sin plan: outingSelectionChanged');
select is(public.tag_expenses('b0000000-0000-4000-8000-000000000001',(current_setting('t.priv')::jsonb->>'id')::uuid,
  array[(current_setting('t.g1')::jsonb->>'id')::uuid,(current_setting('t.g2')::jsonb->>'id')::uuid]),current_setting('t.tag1')::jsonb,
  'la misma clave sigue devolviendo el resultado guardado');
reset role;
select is((select count(*)::int from juntia_data.outing_transactions where transaction_id=(current_setting('t.g3')::jsonb->>'id')::uuid),0,
  'el activo no se asoció');

-- F128-11, F128-15 y F128-16 (revisión del PR #128; R8): la operación compuesta llama a P0 con una clave acuñada en la
-- llamada, así que una llamada ordinaria a P0 con cualquier clave (también la md5 derivada de la ronda anterior) no puede
-- hacer que reutilice en silencio un gasto ajeno: el alta compuesta crea y etiqueta SU gasto, y el de P0 queda intacto.
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
select set_config('t.colision',public.create_transaction(
  md5('e0000000-0000-4000-8000-000000000011'||':create_transaction_in_outing:expense')::uuid::text,'expense','3300000','market','2026-12-04',null)::text,true);
select set_config('t.compuesta',public.create_transaction_in_outing('e0000000-0000-4000-8000-000000000011','expense','3300000','market','2026-12-04',null,
  (current_setting('t.priv')::jsonb->>'id')::uuid)::text,true);
select isnt(current_setting('t.compuesta')::jsonb->>'id',current_setting('t.colision')::jsonb->>'id','el alta compuesta crea su propio gasto');
select is(public.create_transaction_in_outing('e0000000-0000-4000-8000-000000000011','expense','3300000','market','2026-12-04',null,
  (current_setting('t.priv')::jsonb->>'id')::uuid),current_setting('t.compuesta')::jsonb,'y su repetición devuelve lo guardado');
reset role;
select is((select count(*)::int from juntia_data.outing_transactions where transaction_id=(current_setting('t.colision')::jsonb->>'id')::uuid),0,
  'el gasto de la llamada ordinaria no recibió etiqueta');
select is((select outing_id from juntia_data.outing_transactions where transaction_id=(current_setting('t.compuesta')::jsonb->>'id')::uuid),
  (current_setting('t.priv')::jsonb->>'id')::uuid,'el de la compuesta, sí');

-- ===================================================================================================================
-- T007 · Bloqueo del plan cerrado (FR-042, FR-043; Q12, Q21, Q22; ADR-015 V3).
-- ===================================================================================================================
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
select set_config('t.closed',public.close_outing(gen_random_uuid()::text,(current_setting('t.shared')::jsonb->>'id')::uuid,2)::text,true);
select is(current_setting('t.closed')::jsonb->>'status','closed','Sara cierra el plan compartido');
select is((current_setting('t.closed')::jsonb->>'version')::int,3,'cerrar sube la versión');
select is(public.close_outing(gen_random_uuid()::text,(current_setting('t.shared')::jsonb->>'id')::uuid,1)->>'version','3',
  'cerrar un plan ya cerrado: idempotente por estado, aunque la versión no coincida');
select set_config('t.s2',public.create_shared_expense(gen_random_uuid()::text,'18000000','restaurants','2026-12-06',null,
  '11111111-1111-4111-8111-111111111111','equal',null,
  '{"11111111-1111-4111-8111-111111111111":"9000000","22222222-2222-4222-8222-222222222222":"9000000"}'::jsonb)::text,true);
select throws_ok(format('select public.tag_expenses(gen_random_uuid()::text,%L::uuid,array[%L::uuid])',
  current_setting('t.shared')::jsonb->>'id',current_setting('t.s2')::jsonb->>'id'),null,'outingClosed','asociar a un plan cerrado');
select throws_ok(format('select public.set_expense_outing(gen_random_uuid()::text,%L::uuid,null)',current_setting('t.s1')::jsonb->>'id'),
  null,'outingClosed','quitar de un plan cerrado');
select throws_ok(format('select public.set_expense_outing(gen_random_uuid()::text,%L::uuid,%L::uuid)',
  current_setting('t.s2')::jsonb->>'id',current_setting('t.shared')::jsonb->>'id'),null,'outingClosed','cambiar hacia un plan cerrado');
select throws_ok(format('select public.update_outing(gen_random_uuid()::text,%L::uuid,3,''Otro'',null,null,null,null)',
  current_setting('t.shared')::jsonb->>'id'),null,'outingClosed','editar un plan cerrado');
-- El dinero sigue editable (Q12 regla 5; Q22).
select lives_ok(format('select public.update_shared_expense(gen_random_uuid()::text,%L::uuid,1,''20000000'',''transport'',''2026-12-05'',null,%L::uuid,''equal'',null,''{"11111111-1111-4111-8111-111111111111":"10000000","22222222-2222-4222-8222-222222222222":"10000000"}''::jsonb)',
  current_setting('t.s1')::jsonb->>'id','11111111-1111-4111-8111-111111111111'),'editar el importe de un gasto del plan cerrado funciona');
select lives_ok(format('select public.void_shared_expense(gen_random_uuid()::text,%L::uuid,2,''delete'')',current_setting('t.s1')::jsonb->>'id'),
  'anular un gasto del plan cerrado funciona');
reset role;
select ok(exists(select 1 from juntia_data.outing_transactions where transaction_id=(current_setting('t.s1')::jsonb->>'id')::uuid),
  'el gasto anulado conserva su etiqueta (Q22)');
select tests.authenticate_as('22222222-2222-4222-8222-222222222222');
select set_config('t.reopened',public.reopen_outing(gen_random_uuid()::text,(current_setting('t.shared')::jsonb->>'id')::uuid,3)::text,true);
select is(current_setting('t.reopened')::jsonb->>'status','active','Tomás lo reabre');
select is((public.reopen_outing(gen_random_uuid()::text,(current_setting('t.shared')::jsonb->>'id')::uuid,3)->>'version')::int,
  (current_setting('t.reopened')::jsonb->>'version')::int,'reabrir un plan ya activo: idempotente por estado, sin versión nueva');
select throws_ok(format('select public.close_outing(gen_random_uuid()::text,%L::uuid,3)',current_setting('t.shared')::jsonb->>'id'),
  'JT011',null,'cerrar con versión vieja cuando hay que cambiar el estado: versionConflict');
reset role;
select is((select count(*)::int from juntia_data.audit_events where entity_type='outing' and action in('close','reopen')
  and entity_id=(current_setting('t.shared')::jsonb->>'id')::uuid),2,'eventos close y reopen (el idempotente no añade otro)');

-- ===================================================================================================================
-- T008 · Eliminar, con las tablas reales: prueba definitiva de ADR-015 V1 y V5 (D-7; FR-044; Q14, Q21). Parada si falla.
-- ===================================================================================================================
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
select set_config('t.del',public.create_outing(gen_random_uuid()::text,'couple','Plan a eliminar',null,null,null,null)::text,true);
select set_config('t.c1',public.create_shared_expense(gen_random_uuid()::text,'90000000','transport','2026-12-05',null,
  '11111111-1111-4111-8111-111111111111','equal',null,
  '{"11111111-1111-4111-8111-111111111111":"45000000","22222222-2222-4222-8222-222222222222":"45000000"}'::jsonb)::text,true);
select set_config('t.c3',public.create_shared_expense(gen_random_uuid()::text,'18000000','restaurants','2026-12-06',null,
  '11111111-1111-4111-8111-111111111111','equal',null,
  '{"11111111-1111-4111-8111-111111111111":"9000000","22222222-2222-4222-8222-222222222222":"9000000"}'::jsonb)::text,true);
select set_config('t.p1',public.create_transaction(gen_random_uuid()::text,'expense','15000000','shopping','2026-12-06',null)::text,true);
select lives_ok(format('select public.tag_expenses(gen_random_uuid()::text,%L::uuid,array[%L::uuid,%L::uuid,%L::uuid])',
  current_setting('t.del')::jsonb->>'id',current_setting('t.c1')::jsonb->>'id',current_setting('t.c3')::jsonb->>'id',
  current_setting('t.p1')::jsonb->>'id'),'dos compartidos y un privado de Sara en el plan');
select is((public.outing_delete_preview((current_setting('t.del')::jsonb->>'id')::uuid)->>'visible_count')::int,3,'confirmación de Sara: 3');
reset role;
select tests.authenticate_as('22222222-2222-4222-8222-222222222222');
select is((public.outing_delete_preview((current_setting('t.del')::jsonb->>'id')::uuid)->>'visible_count')::int,2,'confirmación de Tomás: 2');
-- Elimina Tomás, como authenticated y por el envoltorio público.
select is(public.delete_outing(gen_random_uuid()::text,(current_setting('t.del')::jsonb->>'id')::uuid,1),
  jsonb_build_object('deleted',current_setting('t.del')::jsonb->>'id'),'delete_outing devuelve solo { deleted }');
select throws_ok('select count(*) from juntia_data.audit_events','42501',null,'Tomás no lee audit_events');
reset role;
select is((select count(*)::int from juntia_data.outing_transactions where outing_id=(current_setting('t.del')::jsonb->>'id')::uuid),0,
  'V1: la cascada borró físicamente las tres etiquetas, también la privada de Sara');
select is((select ("after"->>'shared_count')::int from juntia_data.audit_events where entity_type='outing' and action='delete'
  and entity_id=(current_setting('t.del')::jsonb->>'id')::uuid),2,'V5: el evento outing/delete dice 2, no 3');
select is((select count(*)::int from juntia_data.audit_events where entity_type='outing_tag' and action='untag'
  and entity_id=(current_setting('t.p1')::jsonb->>'id')::uuid and actor_user_id='22222222-2222-4222-8222-222222222222'
  and visible_to_user_id='11111111-1111-4111-8111-111111111111'),1,'V5: el untag del privado, con actor Tomás y clasificado para Sara');
select is((select count(*)::int from juntia_data.audit_events where entity_type='outing_tag' and action='untag'
  and entity_id in((current_setting('t.c1')::jsonb->>'id')::uuid,(current_setting('t.c3')::jsonb->>'id')::uuid)
  and "after"->>'outing_id'=current_setting('t.del')::jsonb->>'id'),0,'las etiquetas compartidas no generan untag por cascada');
select ok((select bool_and(status='active' and version=1) from juntia_data.transactions where id in(
  (current_setting('t.c1')::jsonb->>'id')::uuid,(current_setting('t.c3')::jsonb->>'id')::uuid,(current_setting('t.p1')::jsonb->>'id')::uuid)),
  'SC-004: los tres gastos siguen activos y con la misma versión');
-- Un plan cerrado no se elimina (Q21).
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
select set_config('t.del2',public.create_outing(gen_random_uuid()::text,'me','Cerrado',null,null,null,null)::text,true);
select lives_ok(format('select public.close_outing(gen_random_uuid()::text,%L::uuid,1)',current_setting('t.del2')::jsonb->>'id'),'cerrado');
select throws_ok(format('select public.delete_outing(gen_random_uuid()::text,%L::uuid,2)',current_setting('t.del2')::jsonb->>'id'),
  null,'outingClosed','eliminar un plan cerrado: «Reábrelo para eliminarlo»');
reset role;

select * from finish();
rollback;
