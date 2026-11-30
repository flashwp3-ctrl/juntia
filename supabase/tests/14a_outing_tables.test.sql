-- 006 · T003 · Tablas y permisos de Planes (data-model §1 y §2; FR-001, FR-002, FR-010; F125-17, F127-2).
-- Escrita antes de la migración: en rojo hasta T021–T023.
begin;
select no_plan();

-- outings (data-model §1). Sin cover_id: las portadas están trasladadas (P-1 d).
select has_table('juntia_data','outings','existe juntia_data.outings');
select columns_are('juntia_data','outings',array['id','owner_user_id','group_id','name','starts_on','ends_on','budget_minor',
  'outing_type','status','version','created_by','updated_by','created_at','updated_at'],'columnas de outings, sin cover_id');
select col_is_pk('juntia_data','outings','id','id es la clave');
select col_type_is('juntia_data','outings','budget_minor','bigint','presupuesto en bigint');
select col_is_null('juntia_data','outings','budget_minor','presupuesto opcional: null ≠ 0');
select col_is_null('juntia_data','outings','starts_on','inicio opcional');
select col_is_null('juntia_data','outings','ends_on','fin opcional');
select col_default_is('juntia_data','outings','status','active'::text,'status por defecto active');
select fk_ok('juntia_data','outings','group_id','juntia_data','groups','id','group_id referencia a groups');

select tests.create_user('11111111-1111-4111-8111-111111111111','sara@seed.test');
select tests.create_user('22222222-2222-4222-8222-222222222222','tomas@seed.test');
select tests.seed_couple('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222');

-- Restricciones, como dueño (las inserciones de la app pasan por funciones; aquí se prueba la tabla).
prepare ins_outing(uuid,uuid,text,date,date,bigint,text,text) as
 insert into juntia_data.outings(owner_user_id,group_id,name,starts_on,ends_on,budget_minor,outing_type,status,created_by,updated_by)
 values($1,$2,$3,$4,$5,$6,$7,$8,'11111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-111111111111');
select lives_ok($$execute ins_outing('11111111-1111-4111-8111-111111111111',null,'Ir al pueblo',null,null,null,null,'active')$$,
  'plan privado sin fechas ni presupuesto');
select throws_ok($$execute ins_outing('11111111-1111-4111-8111-111111111111','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','Doble',null,null,null,null,'active')$$,
  '23514',null,'owner_user_id XOR group_id: los dos no');
select throws_ok($$execute ins_outing(null,null,'Ninguno',null,null,null,null,'active')$$,'23514',null,'owner_user_id XOR group_id: ninguno no');
select throws_ok($$execute ins_outing('11111111-1111-4111-8111-111111111111',null,'',null,null,null,null,'active')$$,'23514',null,'nombre: 1–60 caracteres');
select throws_ok($$execute ins_outing('11111111-1111-4111-8111-111111111111',null,repeat('x',61),null,null,null,null,'active')$$,'23514',null,'nombre: máximo 60');
select throws_ok($$execute ins_outing('11111111-1111-4111-8111-111111111111',null,' Cartagena',null,null,null,null,'active')$$,'23514',null,'nombre: btrim(name) = name');
select lives_ok($$execute ins_outing('11111111-1111-4111-8111-111111111111',null,'Ir al pueblo',null,null,null,null,'active')$$,'sin unicidad de nombre');
select lives_ok($$execute ins_outing('11111111-1111-4111-8111-111111111111',null,'Solo inicio','2026-12-05',null,null,null,'active')$$,'inicio y fin independientes');
select throws_ok($$execute ins_outing('11111111-1111-4111-8111-111111111111',null,'Fechas','2026-12-09','2026-12-05',null,null,'active')$$,'23514',null,'ends_on >= starts_on');
select throws_ok($$execute ins_outing('11111111-1111-4111-8111-111111111111',null,'Cero',null,null,0,null,'active')$$,'23514',null,'presupuesto > 0 si existe');
select throws_ok($$execute ins_outing('11111111-1111-4111-8111-111111111111',null,'Centavos',null,null,150,null,'active')$$,'23514',null,'presupuesto % 100 = 0');
select lives_ok($$execute ins_outing('11111111-1111-4111-8111-111111111111',null,'Viaje',null,null,300000000,'trip','active')$$,'outing_type trip y presupuesto válido');
select throws_ok($$execute ins_outing('11111111-1111-4111-8111-111111111111',null,'Tipo',null,null,null,'cruise','active')$$,'23514',null,'outing_type ∈ trip|outing|event|other');
select throws_ok($$execute ins_outing('11111111-1111-4111-8111-111111111111',null,'Estado',null,null,null,null,'archived')$$,'23514',null,'status ∈ active|closed');

-- outing_transactions (data-model §2; F127-2).
select has_table('juntia_data','outing_transactions','existe juntia_data.outing_transactions');
select columns_are('juntia_data','outing_transactions',array['transaction_id','outing_id','tagged_by','tagged_at','private_owner_user_id'],
  'columnas de la etiqueta');
select col_is_pk('juntia_data','outing_transactions','transaction_id','un plan por gasto: transaction_id es la clave');
select fk_ok('juntia_data','outing_transactions','transaction_id','juntia_data','transactions','id','la etiqueta apunta al gasto');
select fk_ok('juntia_data','outing_transactions','outing_id','juntia_data','outings','id','la etiqueta apunta al plan');
select col_not_null('juntia_data','outing_transactions','tagged_by','tagged_by no nulo, también en compartidos');
select col_not_null('juntia_data','outing_transactions','tagged_at','tagged_at no nulo, también en compartidos');
select col_is_null('juntia_data','outing_transactions','private_owner_user_id','solo private_owner_user_id es nulo (compartido)');
select is((select confdeltype from pg_constraint where conrelid='juntia_data.outing_transactions'::regclass and contype='f'
  and confrelid='juntia_data.outings'::regclass),'c'::"char",'outing_id: on delete cascade');
select is((select confdeltype from pg_constraint where conrelid='juntia_data.outing_transactions'::regclass and contype='f'
  and confrelid='juntia_data.transactions'::regclass),'a'::"char",'transaction_id: sin cascada');

-- FK a auth.users, todas sin cascada (F125-17).
select is((select count(*)::int from pg_constraint where contype='f' and confrelid='auth.users'::regclass
  and conrelid in('juntia_data.outings'::regclass,'juntia_data.outing_transactions'::regclass) and confdeltype<>'a'),0,
  'ninguna FK a auth.users tiene cascada');
select is((select count(*)::int from pg_constraint where contype='f' and confrelid='auth.users'::regclass
  and conrelid='juntia_data.outing_transactions'::regclass),2,'tagged_by y private_owner_user_id referencian auth.users');

-- Permisos: RLS activada; nada para public, anon y authenticated salvo la lectura que dé la RLS; sin update en la etiqueta.
select ok((select relrowsecurity from pg_class where oid='juntia_data.outings'::regclass),'RLS en outings');
select ok((select relrowsecurity from pg_class where oid='juntia_data.outing_transactions'::regclass),'RLS en outing_transactions');
select ok(not has_table_privilege('anon','juntia_data.outings','select'),'anon no lee outings');
select ok(not has_table_privilege('authenticated','juntia_data.outings','insert,update,delete'),'authenticated no escribe outings');
select ok(not has_table_privilege('authenticated','juntia_data.outing_transactions','insert,update,delete'),'authenticated no escribe etiquetas');
select ok(not has_table_privilege('juntia_writer','juntia_data.outing_transactions','update'),'nadie tiene update en etiquetas');
select is((select count(*)::int from pg_policies where schemaname='juntia_data' and tablename in('outings','outing_transactions')
  and 'authenticated'=any(roles) and cmd<>'SELECT'),0,'ninguna política de escritura para authenticated');
-- El update de una etiqueta se rechaza también para el dueño de la tabla, por trigger.
select has_trigger('juntia_data','outing_transactions','outing_tags_no_update','trigger que rechaza update');

select * from finish();
rollback;
