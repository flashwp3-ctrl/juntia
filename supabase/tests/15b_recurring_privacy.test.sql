-- 007 · Recurrentes · pgTAP de privacidad (contracts/ci.md, `15b_recurring_privacy`; T010).
-- C3 definitiva sobre las once lecturas reales (F142-4): todas responden como authenticated sin usage sobre juntia_data,
-- también la llamada de recurring_occurrences_between a recurring_positions. Después, con Sara, Tomás y Ana, cada lectura
-- se llama también sin filtros de cliente: lo privado de Sara no aparece para nadie más en ninguna fila, recuento, error,
-- sugerencia ni max(created_at), y lo ajeno responde igual que lo inexistente.
-- Dataset ficticio de contracts/dataset.md (D-1, D-2, D-4, D-5); «hoy» es el día de Bogotá (R18). Termina en rollback.
begin;
select no_plan();
set local timezone to 'America/Bogota';

select tests.create_user('11111111-1111-4111-8111-111111111111','sara@seed.test');
select tests.create_user('22222222-2222-4222-8222-222222222222','tomas@seed.test');
select tests.create_user('33333333-3333-4333-8333-333333333333','ana@seed.test');
select tests.seed_couple('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222');
create temp table k(name text primary key, v jsonb);
grant all on k to authenticated;
create function pg_temp.rid(p_name text) returns uuid language sql stable return (select (v->>'rule_id')::uuid from k where name=p_name);
grant execute on function pg_temp.rid(text) to authenticated;
-- Recorre «Por confirmar» entera, página a página (de 3 en 3), con el cursor de la lectura.
create function pg_temp.walk_pending(p_context text) returns integer language plpgsql as $$
declare n integer:=0; d date; r uuid; p integer; got integer;
begin
 loop
  select count(*),max(x.planned_date),(array_agg(x.rule_id order by x.planned_date desc,x.rule_id desc,x.position desc))[1],
   (array_agg(x.position order by x.planned_date desc,x.rule_id desc,x.position desc))[1]
   into got,d,r,p from public.recurring_pending(p_context,d,r,p,3) x;
  n:=n+got;
  exit when got<3;
 end loop;
 return n;
end $$;
grant execute on function pg_temp.walk_pending(text) to authenticated;

-- =====================================================================================================================
-- Montaje con las funciones reales, como cada persona.
-- =====================================================================================================================
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
insert into k select 'arriendo',public.create_recurring_rule(gen_random_uuid()::text,'expense','me',null,'month',1,((current_date-80)::text),'{"ref_day":5}',null,null,
 '{"name":"Arriendo","amount_kind":"fixed","amount_minor":"180000000","category_id":"home"}');
insert into k select 'servicios',public.create_recurring_rule(gen_random_uuid()::text,'expense','me',null,'month',1,((current_date-80)::text),'{"ref_day":20}',null,null,
 '{"name":"Servicios públicos","amount_kind":"range","amount_min_minor":"18000000","amount_max_minor":"24000000","category_id":"services"}');
insert into k select 'salario',public.create_recurring_rule(gen_random_uuid()::text,'income','me',null,'semimonth',1,((current_date-40)::text),'{"semimonth_days":[15,30]}',null,null,
 '{"name":"Salario","amount_kind":"fixed","amount_minor":"400000000","income_type":"usual","certainty":"fixed"}');
insert into k select 'internet',public.create_recurring_rule(gen_random_uuid()::text,'expense','us',null,'month',1,((current_date-80)::text),'{"ref_day":12}',null,null,
 '{"name":"Internet","amount_kind":"fixed","amount_minor":"9500000","category_id":"services","payer_user_id":"11111111-1111-4111-8111-111111111111","split_mode":"equal",
 "parts":{"11111111-1111-4111-8111-111111111111":"4750000","22222222-2222-4222-8222-222222222222":"4750000"}}');
-- Meta compartida «Viaje» y el aporte programado de Sara (D-5): privado aunque la meta sea compartida.
insert into k select 'viaje',public.create_goal(gen_random_uuid()::text,'us','Viaje','travel','900000000',null);
insert into k select 'aporte',public.create_recurring_rule(gen_random_uuid()::text,'goal_contribution','me',(select (v->>'id')::uuid from k where name='viaje'),'month',1,
 ((current_date+2)::text),'{"ref_day":10}',null,null,'{"name":"Ahorro viaje","amount_kind":"fixed","amount_minor":"30000000","funding_mode":"reserved"}');
-- Un gasto privado de Sara con el mismo importe que el Internet compartido: no debe aparecer como sugerencia para Tomás.
insert into k select 'tx_privado',public.create_transaction(gen_random_uuid()::text,'expense','9500000','services',((current_date-1)::text),'Datos móviles');
-- Sara vincula un gasto privado al Arriendo (enlace privado) y confirma una del Internet (enlace compartido).
insert into k select 'tx_arr',public.create_transaction(gen_random_uuid()::text,'expense','180000000','home',((current_date-2)::text),null);
insert into k select 'l_arr',public.link_occurrence(gen_random_uuid()::text,x.rule_id,x.position,x.planned_date,x.version_no,(select (v->>'id')::uuid from k where name='tx_arr'),null)
 from public.recurring_occurrences_between(null,current_date,'me',pg_temp.rid('arriendo')) x where x.state='pending' order by x.planned_date desc limit 1;
insert into k select 'c_int',public.confirm_expense_occurrence(gen_random_uuid()::text,x.rule_id,x.position,x.planned_date,x.version_no,x.planned_date::text,'{"amount_minor":"9500000"}')
 from public.recurring_occurrences_between(null,current_date,'us',pg_temp.rid('internet')) x where x.state='pending' order by x.planned_date limit 1;
select tests.authenticate_as('22222222-2222-4222-8222-222222222222');
insert into k select 'celular',public.create_recurring_rule(gen_random_uuid()::text,'expense','us',null,'month',1,((current_date-80)::text),'{"ref_day":8}',null,null,
 '{"name":"Plan de celular","amount_kind":"fixed","amount_minor":"6500000","category_id":"services","payer_user_id":"22222222-2222-4222-8222-222222222222","split_mode":"equal",
 "parts":{"11111111-1111-4111-8111-111111111111":"3250000","22222222-2222-4222-8222-222222222222":"3250000"}}');
insert into k select 'gym_tomas',public.create_recurring_rule(gen_random_uuid()::text,'expense','me',null,'month',1,((current_date-80)::text),'{"ref_day":3}',null,null,
 '{"name":"Gimnasio de Tomás","amount_kind":"fixed","amount_minor":"9000000","category_id":"health"}');
select tests.authenticate_as('33333333-3333-4333-8333-333333333333');
insert into k select 'gym_ana',public.create_recurring_rule(gen_random_uuid()::text,'expense','me',null,'month',1,((current_date-80)::text),'{"ref_day":15}',null,null,
 '{"name":"Gimnasio","amount_kind":"fixed","amount_minor":"12000000","category_id":"health"}');
reset role;
select is((select count(*) from k where name in('arriendo','servicios','salario','internet','aporte','celular','gym_tomas','gym_ana') and v ? 'rule_id'),8::bigint,'montaje · ocho reglas');
select is((select count(*) from k where name in('l_arr','c_int') and v->>'state'='confirmed'),2::bigint,'montaje · un enlace privado y uno compartido');
-- Lo que solo es de Sara.
create temp table sara_private as select id from juntia_data.recurring_rules where owner_user_id='11111111-1111-4111-8111-111111111111';
grant select on sara_private to authenticated;
select is((select count(*) from sara_private),4::bigint,'montaje · cuatro reglas privadas de Sara (gasto, rango, ingreso y aporte)');

-- =====================================================================================================================
-- C3 definitiva (F142-4): las once lecturas, como authenticated y sin usage sobre juntia_data.
-- =====================================================================================================================
select ok(not has_schema_privilege('authenticated','juntia_data','usage'),'C3 · authenticated sin usage sobre juntia_data');
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
select lives_ok($$select * from public.recurring_occurrences_between(current_date-60,current_date+30,'any')$$,'C3 · recurring_occurrences_between (llama a recurring_positions)');
select ok((select count(*) from public.recurring_occurrences_between(current_date-60,current_date+30,'any') where state='forecast')>0,
 'C3 · recurring_occurrences_between enumera posiciones con recurring_positions');
select lives_ok($$select * from public.recurring_rules_overview$$,'C3 · recurring_rules_overview');
select lives_ok(format($$select public.recurring_rule_detail(%L)$$,pg_temp.rid('arriendo')),'C3 · recurring_rule_detail');
select lives_ok($$select * from public.recurring_pending('me')$$,'C3 · recurring_pending');
select lives_ok($$select public.recurring_pending_counts('me')$$,'C3 · recurring_pending_counts');
select lives_ok($$select public.recurring_expense_total(current_date,'me')$$,'C3 · recurring_expense_total');
select lives_ok(format($$select public.recurring_end_preview(%L,'end')$$,pg_temp.rid('arriendo')),'C3 · recurring_end_preview');
select lives_ok(format($$select * from public.recurring_link_search(%L,1)$$,pg_temp.rid('arriendo')),'C3 · recurring_link_search');
select lives_ok(format($$select * from public.recurring_link_suggestions(%L,1)$$,pg_temp.rid('arriendo')),'C3 · recurring_link_suggestions');
select lives_ok($$select * from public.occurrence_links$$,'C3 · occurrence_links');
select lives_ok($$select * from public.recurring_link_history$$,'C3 · recurring_link_history');
reset role;
select ok(not has_schema_privilege('authenticated','juntia_data','usage'),'C3 · authenticated sigue sin usage después');

-- =====================================================================================================================
-- Privacidad por persona, en cada lectura.
-- =====================================================================================================================
-- Resumen.
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
select is((select array_agg(name order by name) from public.recurring_rules_overview),
 array['Ahorro viaje','Arriendo','Internet','Plan de celular','Salario','Servicios públicos'],'privacidad · resumen · Sara: lo suyo y lo compartido');
select tests.authenticate_as('22222222-2222-4222-8222-222222222222');
select is((select array_agg(name order by name) from public.recurring_rules_overview),array['Gimnasio de Tomás','Internet','Plan de celular'],
 'privacidad · resumen · Tomás: lo suyo y lo compartido, nada privado de Sara (tampoco el aporte a la meta compartida)');
select is((select max(created_at) from public.recurring_rules_overview),(select max(created_at) from public.recurring_rules_overview where id not in(select id from sara_private)),
 'privacidad · resumen · Tomás: max(created_at) no delata reglas privadas de Sara');
select tests.authenticate_as('33333333-3333-4333-8333-333333333333');
select is((select array_agg(name order by name) from public.recurring_rules_overview),array['Gimnasio'],'privacidad · resumen · Ana: solo lo suyo');
-- Calendario, sin filtro de cliente.
select tests.authenticate_as('22222222-2222-4222-8222-222222222222');
select is((select count(*) from public.recurring_occurrences_between(current_date-120,current_date+120,'any') x where x.rule_id in(select id from sara_private)),0::bigint,
 'privacidad · calendario · Tomás no recibe ninguna posición privada de Sara');
select is((select array_agg(distinct x.context) from public.recurring_occurrences_between(current_date-120,current_date+120,'us') x),array['us'],
 'privacidad · calendario · Nosotros solo trae lo compartido');
select is((select count(*) from public.recurring_occurrences_between(current_date-120,current_date+120,'us') x where x.kind='income'),0::bigint,
 'privacidad · un ingreso solo existe en Yo');
select is((select count(*) from public.recurring_occurrences_between(current_date-120,current_date+120,'any',pg_temp.rid('arriendo'))),0::bigint,
 'privacidad · calendario · pedir la regla privada de Sara por id: nada');
select tests.authenticate_as('33333333-3333-4333-8333-333333333333');
select is((select array_agg(distinct x.name) from public.recurring_occurrences_between(current_date-120,current_date+120,'any') x),array['Gimnasio'],
 'privacidad · calendario · Ana solo ve lo suyo');
select is((select count(*) from public.recurring_occurrences_between(current_date-120,current_date+120,'us')),0::bigint,'privacidad · calendario · Ana sin pareja: Nosotros vacío');
-- Detalle, vista previa y búsqueda: lo ajeno responde igual que lo inexistente.
select tests.authenticate_as('22222222-2222-4222-8222-222222222222');
select is(public.recurring_rule_detail(pg_temp.rid('arriendo')),public.recurring_rule_detail(gen_random_uuid()),'privacidad · detalle · lo ajeno es igual que lo inexistente');
select ok(public.recurring_rule_detail(pg_temp.rid('arriendo')) is null,'privacidad · detalle · nulo (el adaptador lo traduce a recurrenceNotFound)');
select is(public.recurring_end_preview(pg_temp.rid('arriendo'),'end'),public.recurring_end_preview(gen_random_uuid(),'end'),'privacidad · vista previa · igual que lo inexistente');
select is((select count(*) from public.recurring_link_search(pg_temp.rid('arriendo'),1)),0::bigint,'privacidad · búsqueda · sobre una regla ajena: nada');
select is((select count(*) from public.recurring_link_suggestions(pg_temp.rid('arriendo'),1)),0::bigint,'privacidad · sugerencias · sobre una regla ajena: nada');
select ok(public.recurring_rule_detail(pg_temp.rid('internet')) is not null,'privacidad · detalle · Tomás ve el compartido');
-- Errores: lo ajeno da recurrenceNotFound, igual que lo inexistente.
select throws_ok(format($$select public.skip_occurrence(gen_random_uuid()::text,%L,1,current_date,1)$$,pg_temp.rid('arriendo')),'JT401','recurrenceNotFound',
 'privacidad · error · omitir una ajena: recurrenceNotFound');
select throws_ok($$select public.skip_occurrence(gen_random_uuid()::text,gen_random_uuid(),1,current_date,1)$$,'JT401','recurrenceNotFound',
 'privacidad · error · omitir una inexistente: recurrenceNotFound');
select throws_ok(format($$select public.pause_recurring_rule(gen_random_uuid()::text,%L,1)$$,pg_temp.rid('aporte')),'JT401','recurrenceNotFound',
 'privacidad · error · pausar el aporte de Sara: recurrenceNotFound');
-- Sugerencias sin datos privados ajenos: para el Internet, el gasto privado de Sara con el mismo importe no aparece.
select is((select count(*) from public.recurring_occurrences_between(null,current_date,'us',pg_temp.rid('internet')) x
  cross join lateral public.recurring_link_suggestions(x.rule_id,x.position) s where s.transaction_id=(select (v->>'id')::uuid from k where name='tx_privado')),0::bigint,
 'privacidad · sugerencias · ningún movimiento privado de Sara en las sugerencias de Tomás');
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
select is((select count(*) from public.recurring_occurrences_between(null,current_date,'us',pg_temp.rid('internet')) x
  cross join lateral public.recurring_link_search(x.rule_id,x.position) s where s.transaction_id=(select (v->>'id')::uuid from k where name='tx_privado')),0::bigint,
 'privacidad · búsqueda · ni para Sara: un gasto privado no es candidato de una compartida (mismo contexto)');
-- Enlaces de Actividad e historial: solo con autorización (FR-019).
select is((select count(*) from public.occurrence_links),2::bigint,'privacidad · enlaces · Sara ve los dos');
select tests.authenticate_as('22222222-2222-4222-8222-222222222222');
select is((select array_agg(context) from public.occurrence_links),array['us'],'privacidad · enlaces · Tomás solo ve el compartido');
select is((select count(*) from public.recurring_link_history where transaction_id=(select (v->>'id')::uuid from k where name='tx_arr')),0::bigint,
 'privacidad · historial · Tomás no ve el vínculo privado de Sara');
select tests.authenticate_as('33333333-3333-4333-8333-333333333333');
select is((select count(*) from public.occurrence_links)+(select count(*) from public.recurring_link_history),0::bigint,'privacidad · enlaces · Ana no ve ninguno');
-- «Por confirmar»: recuentos iguales a recorrer la lista entera, página a página (R10).
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
select is((public.recurring_pending_counts('me')->>'own')::integer,pg_temp.walk_pending('me'),'pendientes · Sara · Yo: recuento = lista paginada');
select is((public.recurring_pending_counts('me')->>'couple')::integer,pg_temp.walk_pending('us'),'pendientes · Sara · pareja: recuento = lista paginada');
select is((public.recurring_pending_counts('us')->>'couple')::integer,pg_temp.walk_pending('us'),'pendientes · Sara · Nosotros: recuento = lista paginada');
select ok(pg_temp.walk_pending('me')>3,'pendientes · Sara · la lista ocupa más de una página');
select tests.authenticate_as('22222222-2222-4222-8222-222222222222');
select is((public.recurring_pending_counts('me')->>'own')::integer,pg_temp.walk_pending('me'),'pendientes · Tomás · Yo: recuento = lista paginada');
select is((select count(*) from public.recurring_pending('me',null,null,null,null) x where x.rule_id in(select id from sara_private)),0::bigint,
 'pendientes · Tomás · nada privado de Sara');
select is((public.recurring_pending_counts('me')->>'couple')::integer,(select count(*)::integer from public.recurring_pending('us',null,null,null,null)),
 'pendientes · Tomás · el recuento de pareja solo cuenta lo compartido');
select tests.authenticate_as('33333333-3333-4333-8333-333333333333');
select is(public.recurring_pending_counts('me'),jsonb_build_object('own',pg_temp.walk_pending('me'),'couple',0),'pendientes · Ana · solo lo suyo, pareja 0');
-- Total (ADR-017 [V] 2): Yo solo con los privados propios, Nosotros solo con los compartidos.
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
select is((public.recurring_expense_total(current_date,'me')->>'included_count')::bigint,
 (select count(*) from public.recurring_occurrences_between(date_trunc('month',current_date)::date,(date_trunc('month',current_date)+interval '1 month -1 day')::date,'me') x
  where x.kind='expense' and x.state in('forecast','pending') and x.rule_id in(select id from sara_private)),'total · Sara · Yo: solo sus gastos privados');
select is((public.recurring_expense_total(current_date,'us')->>'included_count')::bigint,
 (select count(*) from public.recurring_occurrences_between(date_trunc('month',current_date)::date,(date_trunc('month',current_date)+interval '1 month -1 day')::date,'us') x
  where x.kind='expense' and x.state in('forecast','pending')),'total · Sara · Nosotros: solo los compartidos');
select tests.authenticate_as('22222222-2222-4222-8222-222222222222');
insert into k select 'tot_tomas',jsonb_build_object('us',public.recurring_expense_total(current_date,'us'),'me',public.recurring_expense_total(current_date,'me'));
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
select is((select v->'us' from k where name='tot_tomas'),public.recurring_expense_total(current_date,'us'),'total · Nosotros es el mismo para Sara y para Tomás');
select ok((select (v->'me'->>'fixed_minor')::bigint from k where name='tot_tomas') in (0,9000000),'total · Tomás · Yo: solo su gimnasio, nada de Sara');
reset role;

-- =====================================================================================================================
-- T093 (O1): equivalencia canónica con los datos de este archivo y la RLS real de cada persona (15g; seed.sql). La función
-- nueva y la de antes de O1 deben devolver las mismas filas, en el mismo orden, en Yo, Nosotros y las dos desde el
-- principio hasta hoy + 400 días, y en una regla y una posición (lo mínimo: db-sql tiene presupuesto; más ventanas, una vez, en 15).
-- =====================================================================================================================
reset role;
create temp table o1_eq(who text primary key, r jsonb);
-- T093: concesión solo dentro de esta transacción, que se revierte (seed.sql no deja EXECUTE persistente; F40-2).
grant execute on function tests.between_equivalence(boolean), tests.recurring_between_before(date,date,text,uuid,integer) to authenticated;
grant all on o1_eq to authenticated;
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
insert into o1_eq select 'Sara',tests.between_equivalence();
select tests.authenticate_as('22222222-2222-4222-8222-222222222222');
insert into o1_eq select 'Tomás',tests.between_equivalence();
select tests.authenticate_as('33333333-3333-4333-8333-333333333333');
insert into o1_eq select 'Ana',tests.between_equivalence();
reset role;
select is(r->'distintos','[]'::jsonb,'O1 · equivalencia · '||who||': ningún caso distinto de la definición de antes') from o1_eq order by who;
select ok((select sum((r->>'filas')::bigint) from o1_eq)>0,'O1 · equivalencia · se compararon filas de verdad');
select diag('O1 · equivalencia · '||who||': sin ninguna posición con vínculo visible en la semilla de este archivo; ese caso no se comparó') from o1_eq where not coalesce((r->>'posicion_vinculada')::boolean,false) order by who;

select * from finish();
rollback;
