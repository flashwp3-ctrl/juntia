-- 006 · T009 · Privacidad de Planes con tres cuentas (FR-020–FR-022; SC-002; ADR-015 V2 y V6; US-3, escenarios 1, 2 y 5).
-- Cada vista y función de lectura, llamada directamente, sin filtros de cliente. En rojo hasta T024 y T027.
-- Cifras de D-1 (contracts/dataset.md), en unidades menores (pesos × 100).
begin;
select no_plan();

select tests.create_user('11111111-1111-4111-8111-111111111111','sara@seed.test');
select tests.create_user('22222222-2222-4222-8222-222222222222','tomas@seed.test');
select tests.create_user('33333333-3333-4333-8333-333333333333','ana@seed.test');
select tests.seed_couple('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222');

-- Montaje de D-1 sin P1: «Cartagena» con C1–C6 y V1 (anulado), y N1 fuera del plan.
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
select set_config('t.plan',public.create_outing(gen_random_uuid()::text,'couple','Cartagena','2026-12-05','2026-12-09','300000000','trip')::text,true);
create temp table d1(key text primary key, id uuid, by_user uuid);
grant all on d1 to authenticated;
create function pg_temp.shared(p_key text, p_amount text, p_cat text, p_payer uuid, p_mode text, p_percents smallint[], p_sara text, p_tomas text)
returns void language plpgsql as $$
begin
  insert into d1 values(p_key,(public.create_shared_expense(gen_random_uuid()::text,p_amount,p_cat,'2026-12-06',null,p_payer,p_mode,p_percents,
    jsonb_build_object('11111111-1111-4111-8111-111111111111',p_sara,'22222222-2222-4222-8222-222222222222',p_tomas))->>'id')::uuid,auth.uid());
end $$;
select pg_temp.shared('C1','90000000','transport','11111111-1111-4111-8111-111111111111','equal',null,'45000000','45000000');
select pg_temp.shared('C3','18000000','restaurants','11111111-1111-4111-8111-111111111111','equal',null,'9000000','9000000');
select pg_temp.shared('C5','20000000','entertainment','11111111-1111-4111-8111-111111111111','percent','{70,30}','14000000','6000000');
select pg_temp.shared('V1','5000000','transport','11111111-1111-4111-8111-111111111111','equal',null,'2500000','2500000');
reset role;
select tests.authenticate_as('22222222-2222-4222-8222-222222222222');
select pg_temp.shared('C2','80000000','other','22222222-2222-4222-8222-222222222222','equal',null,'40000000','40000000');
select pg_temp.shared('C4','22000000','restaurants','22222222-2222-4222-8222-222222222222','equal',null,'11000000','11000000');
select pg_temp.shared('C6','10000000','market','22222222-2222-4222-8222-222222222222','amount',null,'4000000','6000000');
select pg_temp.shared('N1','7500000','market','22222222-2222-4222-8222-222222222222','equal',null,'3750000','3750000');
select lives_ok(format('select public.tag_expenses(gen_random_uuid()::text,%L::uuid,%L::uuid[])',current_setting('t.plan')::jsonb->>'id',
  (select array_agg(id) from d1 where key in('C1','C2','C3','C4','C5','C6','V1'))),'C1–C6 y V1 en el plan');
select lives_ok(format('select public.void_shared_expense(gen_random_uuid()::text,%L::uuid,1,''delete'')',(select id from d1 where key='V1')),
  'V1 anulado');
reset role;

-- Las ocho cifras compartidas, leídas con una identidad: total, desglose y porcentajes (de los insumos), consumido,
-- restante y los insumos de «Quién pagó». Se guardan en una tabla para comparar las cuatro lecturas.
create temp table readings(label text primary key, total bigint, categories jsonb, payer_inputs jsonb, list_total bigint,
  own_private bigint, version int, updated_at timestamptz);
grant all on readings to authenticated;
create function pg_temp.read(p_label text) returns void language plpgsql as $$
declare d jsonb := public.outing_detail((current_setting('t.plan')::jsonb->>'id')::uuid);
begin
  insert into readings values(p_label,(d->>'total_minor')::bigint,d->'categories',d->'payer_inputs',
    (select total_minor::bigint from public.outings_list where id=(current_setting('t.plan')::jsonb->>'id')::uuid),
    (d->>'own_private_minor')::bigint,
    (select version from public.outings_list where id=(current_setting('t.plan')::jsonb->>'id')::uuid),
    (d->'outing'->>'updated_at')::timestamptz);
end $$;
grant execute on function pg_temp.read(text) to authenticated;
select tests.authenticate_as('11111111-1111-4111-8111-111111111111'); select pg_temp.read('sara_antes'); reset role;
select tests.authenticate_as('22222222-2222-4222-8222-222222222222'); select pg_temp.read('tomas_antes'); reset role;

-- Sara etiqueta su privado P1 en el plan compartido (Q6).
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
insert into d1 values('P1',(public.create_transaction(gen_random_uuid()::text,'expense','15000000','shopping','2026-12-07',null)->>'id')::uuid,auth.uid());
select lives_ok(format('select public.tag_expenses(gen_random_uuid()::text,%L::uuid,array[%L::uuid])',current_setting('t.plan')::jsonb->>'id',
  (select id from d1 where key='P1')),'Sara asocia su privado P1 al plan compartido');
select pg_temp.read('sara_despues');
reset role;
select tests.authenticate_as('22222222-2222-4222-8222-222222222222'); select pg_temp.read('tomas_despues'); reset role;

-- US-3, escenario 5 (V6): las cifras compartidas son idénticas en las cuatro lecturas.
select is((select count(distinct (total,categories,payer_inputs,list_total)) from readings)::int,1,
  'V6: total, desglose, insumos de Quién pagó y total de la lista, idénticos en las cuatro lecturas');
select is((select total from readings where label='tomas_despues'),240000000::bigint,'D-1: total compartido 2.400.000 (V1, P1 y N1 fuera)');
select is((select count(distinct version) from readings)::int,1,'etiquetar no cambia outings.version');
select is((select count(distinct updated_at) from readings)::int,1,'etiquetar no cambia outings.updated_at (FR-020)');
select is((select own_private from readings where label='sara_despues'),15000000::bigint,'Sara ve aparte sus privados: 150.000');
select ok((select own_private is null from readings where label='tomas_despues'),'para Tomás la línea de privados no existe, ni con cero');

-- Tomás, por cada vista y función, sin rastro de P1 (V2).
select tests.authenticate_as('22222222-2222-4222-8222-222222222222');
select is((select count(*)::int from public.outing_expenses where outing_id=(current_setting('t.plan')::jsonb->>'id')::uuid),6,
  'outing_expenses: Tomás ve los seis compartidos activos, no P1');
select is((select count(*)::int from public.expense_outings where transaction_id=(select id from d1 where key='P1')),0,
  'expense_outings: la etiqueta de P1 no existe para Tomás');
-- authenticated no tiene USAGE en juntia_data ([V7]); la RLS de la tabla se prueba con el escritor y el JWT de Tomás.
select set_config('t.p1',(select id::text from d1 where key='P1'),true);
set local role juntia_writer;
select set_config('t.p1_tags',(select count(*) from juntia_data.outing_transactions where transaction_id=current_setting('t.p1')::uuid)::text,true);
reset role;
select is(current_setting('t.p1_tags')::int,0,'outing_transactions: RLS esconde la etiqueta privada ajena');
select tests.authenticate_as('22222222-2222-4222-8222-222222222222');
select is((public.outing_delete_preview((current_setting('t.plan')::jsonb->>'id')::uuid)->>'visible_count')::int,6,
  'la confirmación de Tomás no cuenta P1');
select is((select count(*)::int from public.outing_candidates((current_setting('t.plan')::jsonb->>'id')::uuid)
  where id=(select id from d1 where key='P1')),0,'outing_candidates no muestra el privado ajeno');
select throws_ok(format('select public.set_expense_outing(gen_random_uuid()::text,%L::uuid,null)',(select id from d1 where key='P1')),
  'JT010',null,'el error por un privado ajeno es el mismo transactionNotFound de siempre');
reset role;
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
select is((select count(*)::int from public.outing_expenses where outing_id=(current_setting('t.plan')::jsonb->>'id')::uuid and is_own_private),1,
  'outing_expenses: Sara ve P1 marcado como privado propio');
reset role;

-- Ana, tercera cuenta: nada.
select tests.authenticate_as('33333333-3333-4333-8333-333333333333');
select is((select count(*)::int from public.outings_list),0,'outings_list: Ana no ve planes ajenos');
select is((select count(*)::int from public.outing_expenses),0,'outing_expenses: nada para Ana');
select is((select count(*)::int from public.expense_outings),0,'expense_outings: nada para Ana');
select is(public.outing_detail((current_setting('t.plan')::jsonb->>'id')::uuid),null,
  'outing_detail: el plan ajeno es como si no existiera (null, igual que uno inexistente; el adaptador lo da como outingNotFound)');
select is(public.outing_detail(gen_random_uuid()),null,'outing_detail: un plan inexistente da lo mismo');
reset role;

select * from finish();
rollback;
