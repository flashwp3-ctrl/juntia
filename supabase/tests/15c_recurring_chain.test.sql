-- 007 · Recurrentes · pgTAP de la cadena y la compatibilidad (contracts/ci.md, `15c_recurring_chain`; T011).
-- La cadena se construye con las funciones reales de MVP-1 (Mover a Pareja y su Deshacer), como cada persona: cada par
-- añade dos nodos. D-6 de contracts/dataset.md para la opción C; «hoy» es el día de Bogotá (R18). Termina en rollback.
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
create function pg_temp.occ(p_rule uuid,p_pos integer) returns jsonb language sql stable
 return (select to_jsonb(x) from public.recurring_occurrences_between(null,'infinity'::date,'any',p_rule,p_pos) x);
grant execute on function pg_temp.rid(text),pg_temp.occ(uuid,integer) to authenticated;
-- Mueve a Pareja el gasto privado vigente y lo deshace, n veces; devuelve el último privado restaurado.
create function pg_temp.bounce(p_tx uuid,p_n integer) returns uuid language plpgsql as $$
declare cur uuid:=p_tx; sh uuid; v integer;
begin
 for i in 1..p_n loop
  select t.version into v from public.my_transactions t where t.id=cur;
  sh:=(public.reclassify_to_shared(gen_random_uuid()::text,cur,v,'equal',null,(select jsonb_build_object('11111111-1111-4111-8111-111111111111',(t.amount_minor::bigint/2)::text,
   '22222222-2222-4222-8222-222222222222',(t.amount_minor::bigint/2)::text) from public.my_transactions t where t.id=cur))->'shared'->>'id')::uuid;
  cur:=(public.undo_reclassify_to_shared(gen_random_uuid()::text,sh,1)->>'restored_private_id')::uuid;
 end loop;
 return cur;
end $$;
grant execute on function pg_temp.bounce(uuid,integer) to authenticated;

-- =====================================================================================================================
-- La cadena de 65 pasos rechaza lectura y escritura sin truncar nunca (F141-2).
-- =====================================================================================================================
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
-- Mensual del día 1 desde el primero de este mes: su posición 1 cae en el mes en curso y con fecha <= hoy.
insert into k select 'larga',public.create_recurring_rule(gen_random_uuid()::text,'expense','me',null,'month',1,(date_trunc('month',current_date)::date)::text,
 '{"ref_day":1}',null,null,'{"name":"Arriendo","amount_kind":"fixed","amount_minor":"100000000","category_id":"home"}');
insert into k select 't1',public.create_transaction(gen_random_uuid()::text,'expense','100000000','home',(date_trunc('month',current_date)::date)::text,null);
select is((public.link_occurrence(gen_random_uuid()::text,pg_temp.rid('larga'),1,date_trunc('month',current_date)::date,1,(select (v->>'id')::uuid from k where name='t1'),null))->>'state',
 'confirmed','cadena · la posición 1 se vincula a T1');
-- 1 + 2·31 = 63 nodos: la lectura sigue y el efectivo es el último.
insert into k select 't63',to_jsonb(pg_temp.bounce((select (v->>'id')::uuid from k where name='t1'),31));
select is((pg_temp.occ(pg_temp.rid('larga'),1))->>'effective_transaction_id',(select v#>>'{}' from k where name='t63'),'cadena · 63 nodos: el efectivo es el último, sin truncar');
select is((pg_temp.occ(pg_temp.rid('larga'),1))->>'state','confirmed','cadena · 63 nodos: confirmada');
-- 64 nodos (un Mover más): todavía dentro del límite.
insert into k select 't64',(public.reclassify_to_shared(gen_random_uuid()::text,(select (v#>>'{}')::uuid from k where name='t63'),1,'equal',null,
 '{"11111111-1111-4111-8111-111111111111":"50000000","22222222-2222-4222-8222-222222222222":"50000000"}'))->'shared'->'id';
select is((pg_temp.occ(pg_temp.rid('larga'),1))->>'effective_transaction_id',(select v#>>'{}' from k where name='t64'),'cadena · 64 nodos: el efectivo es el 64');
-- 65 nodos (el Deshacer): la lectura y la escritura fallan con occurrenceChainTooLong.
insert into k select 't65',public.undo_reclassify_to_shared(gen_random_uuid()::text,(select (v#>>'{}')::uuid from k where name='t64'),1)->'restored_private_id';
select throws_ok($$select * from public.recurring_occurrences_between(null,current_date,'me')$$,'23514',
 'value for domain juntia_private.recurring_chain_steps violates check constraint "occurrenceChainTooLong"','cadena · 65 nodos: el calendario falla, no trunca');
select throws_ok($$select * from public.recurring_pending('me')$$,'23514',null,'cadena · 65 nodos: «Por confirmar» falla');
select throws_ok($$select public.recurring_pending_counts('me')$$,'23514',null,'cadena · 65 nodos: los recuentos fallan');
select throws_ok($$select public.recurring_expense_total(current_date,'me')$$,'23514',null,'cadena · 65 nodos: el total falla');
select lives_ok($$select * from public.recurring_rules_overview$$,'cadena · el resumen no recorre cadenas: su estado sale de la regla');
select throws_ok($$select public.skip_occurrence(gen_random_uuid()::text,pg_temp.rid('larga'),1,date_trunc('month',current_date)::date,1)$$,'23514',null,
 'cadena · 65 nodos: una escritura que lee el estado falla');
select throws_ok(format($$select public.link_occurrence(gen_random_uuid()::text,%L,1,%L,1,%L,null)$$,pg_temp.rid('larga'),date_trunc('month',current_date)::date,
 (select v#>>'{}' from k where name='t65')),'JT409','occurrenceChainTooLong','cadena · 65 nodos: vincular da occurrenceChainTooLong');
select throws_ok(format($$select public.confirm_expense_occurrence(gen_random_uuid()::text,%L,1,%L,1,current_date::text,'{"amount_minor":"100000000"}')$$,
 pg_temp.rid('larga'),date_trunc('month',current_date)::date),'JT409','occurrenceChainTooLong','cadena · 65 nodos: confirmar da occurrenceChainTooLong');
reset role;
-- Se borra la regla larga (como dueño, sin pasar por la app) para que el resto del archivo pueda leer.
delete from juntia_data.recurring_rules where id=pg_temp.rid('larga');

-- =====================================================================================================================
-- Opción C con D-6 (ADR-016 §9): tras el Deshacer, la privada sigue confirmada con T3 y la compartida vuelve a pendiente.
-- =====================================================================================================================
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
insert into k select 'priv',public.create_recurring_rule(gen_random_uuid()::text,'expense','me',null,'month',1,((current_date-40)::text),'{"ref_day":1}',null,null,
 '{"name":"Celular de Sara","amount_kind":"fixed","amount_minor":"6500000","category_id":"services"}');
insert into k select 'd6_t1',public.create_transaction(gen_random_uuid()::text,'expense','6500000','services',current_date::text,'Celular');
select is((public.link_occurrence(gen_random_uuid()::text,pg_temp.rid('priv'),1,((pg_temp.occ(pg_temp.rid('priv'),1))->>'planned_date')::date,1,
 (select (v->>'id')::uuid from k where name='d6_t1'),null))->>'state','confirmed','D-6 · 1. la privada se vincula a T1');
insert into k select 'd6_t2',(public.reclassify_to_shared(gen_random_uuid()::text,(select (v->>'id')::uuid from k where name='d6_t1'),1,'equal',null,
 '{"11111111-1111-4111-8111-111111111111":"3250000","22222222-2222-4222-8222-222222222222":"3250000"}'))->'shared';
select tests.authenticate_as('22222222-2222-4222-8222-222222222222');
insert into k select 'celular',public.create_recurring_rule(gen_random_uuid()::text,'expense','us',null,'month',1,((current_date-40)::text),'{"ref_day":8}',null,null,
 '{"name":"Plan de celular","amount_kind":"fixed","amount_minor":"6500000","category_id":"services","payer_user_id":"22222222-2222-4222-8222-222222222222","split_mode":"equal",
 "parts":{"11111111-1111-4111-8111-111111111111":"3250000","22222222-2222-4222-8222-222222222222":"3250000"}}');
insert into k select 'cel_pos',to_jsonb(x) from public.recurring_occurrences_between(null,current_date,'us',pg_temp.rid('celular')) x where x.state='pending' order by x.planned_date desc limit 1;
select is((public.link_occurrence(gen_random_uuid()::text,pg_temp.rid('celular'),(select (v->>'position')::integer from k where name='cel_pos'),
 (select (v->>'planned_date')::date from k where name='cel_pos'),1,(select (v->>'id')::uuid from k where name='d6_t2'),null))->>'state','confirmed',
 'D-6 · 3. Tomás vincula T2 a la compartida');
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
select is((pg_temp.occ(pg_temp.rid('priv'),1))->>'effective_transaction_id',(select v->>'id' from k where name='d6_t2'),'D-6 · 2. la privada sigue a T2 por la cadena');
insert into k select 'd6_t3',public.undo_reclassify_to_shared(gen_random_uuid()::text,(select (v->>'id')::uuid from k where name='d6_t2'),1);
select is((pg_temp.occ(pg_temp.rid('priv'),1))->>'state','confirmed','D-6 · 4. tras el Deshacer, la privada sigue confirmada');
select is((pg_temp.occ(pg_temp.rid('priv'),1))->>'effective_transaction_id',(select v->>'restored_private_id' from k where name='d6_t3'),'D-6 · 4. con T3 como efectivo');
select tests.authenticate_as('22222222-2222-4222-8222-222222222222');
select is((pg_temp.occ(pg_temp.rid('celular'),(select (v->>'position')::integer from k where name='cel_pos')))->>'state','pending','D-6 · 4. la compartida vuelve a por confirmar');
select is((pg_temp.occ(pg_temp.rid('celular'),(select (v->>'position')::integer from k where name='cel_pos')))->>'reopened','true','D-6 · 4. marcada como reabierta');
select is((pg_temp.occ(pg_temp.rid('celular'),(select (v->>'position')::integer from k where name='cel_pos')))->>'effective_transaction_id',(select v->>'id' from k where name='d6_t2'),
 'D-6 · 4. su efectivo es T2: la compartida no tiene cadena');
-- Ninguna lectura de Tomás inspecciona T3.
select is((select count(*) from public.recurring_occurrences_between(current_date-120,current_date+60,'any') x
  where (to_jsonb(x))::text like '%'||(select v->>'restored_private_id' from k where name='d6_t3')||'%'),0::bigint,'D-6 · ninguna fila del calendario de Tomás contiene T3');
select is((select count(*) from public.occurrence_links l where (to_jsonb(l))::text like '%'||(select v->>'restored_private_id' from k where name='d6_t3')||'%')
  +(select count(*) from public.recurring_link_history l where (to_jsonb(l))::text like '%'||(select v->>'restored_private_id' from k where name='d6_t3')||'%'),0::bigint,
 'D-6 · ningún enlace de Tomás contiene T3');
select is((select count(*) from public.recurring_pending('me',null,null,null,null) x where (to_jsonb(x))::text like '%'||(select v->>'restored_private_id' from k where name='d6_t3')||'%')
  +(select count(*) from public.recurring_pending('us',null,null,null,null) x where (to_jsonb(x))::text like '%'||(select v->>'restored_private_id' from k where name='d6_t3')||'%'),
 0::bigint,'D-6 · ninguna fila de «Por confirmar» de Tomás contiene T3');
-- 5. Se anula T3: la privada pasa a pendiente.
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
select is((public.void_transaction(gen_random_uuid()::text,(select (v->>'restored_private_id')::uuid from k where name='d6_t3'),1,'delete'))->>'status','voided','D-6 · 5. se anula T3');
select is((pg_temp.occ(pg_temp.rid('priv'),1))->>'state','pending','D-6 · 5. la privada vuelve a por confirmar');
-- Un movimiento anulado no es vinculable (la función; el trigger estático lo admite para la restauración).
select throws_ok(format($$select public.link_occurrence(gen_random_uuid()::text,%L,1,%L,1,%L,null)$$,pg_temp.rid('priv'),(pg_temp.occ(pg_temp.rid('priv'),1))->>'planned_date',
 (select v->>'restored_private_id' from k where name='d6_t3')),'JT405','linkNotAllowed','compatibilidad · un movimiento anulado: linkNotAllowed');
reset role;

-- =====================================================================================================================
-- Compatibilidad por SQL directo (ADR-016 P10; SC-007): cada fila «No» de la tabla, rechazada por el trigger.
-- =====================================================================================================================
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
insert into k select 'r_priv',public.create_recurring_rule(gen_random_uuid()::text,'expense','me',null,'month',1,((current_date-40)::text),'{"ref_day":2}',null,null,
 '{"name":"Privado","amount_kind":"fixed","amount_minor":"100000","category_id":"home"}');
insert into k select 'r_us',public.create_recurring_rule(gen_random_uuid()::text,'expense','us',null,'month',1,((current_date-40)::text),'{"ref_day":2}',null,null,
 '{"name":"Compartido","amount_kind":"fixed","amount_minor":"100000","category_id":"home","payer_user_id":"11111111-1111-4111-8111-111111111111","split_mode":"equal",
 "parts":{"11111111-1111-4111-8111-111111111111":"50000","22222222-2222-4222-8222-222222222222":"50000"}}');
insert into k select 'r_inc',public.create_recurring_rule(gen_random_uuid()::text,'income','me',null,'month',1,((current_date-40)::text),'{"ref_day":2}',null,null,
 '{"name":"Ingreso","amount_kind":"fixed","amount_minor":"100000","income_type":"usual","certainty":"fixed"}');
insert into k select 'g_m',public.create_goal(gen_random_uuid()::text,'us','Meta M','travel','900000000',null);
insert into k select 'g_o',public.create_goal(gen_random_uuid()::text,'us','Otra meta','home','900000000',null);
insert into k select 'r_ap',public.create_recurring_rule(gen_random_uuid()::text,'goal_contribution','me',(select (v->>'id')::uuid from k where name='g_m'),'month',1,
 ((current_date-40)::text),'{"ref_day":2}',null,null,'{"name":"Aporte","amount_kind":"fixed","amount_minor":"100000","funding_mode":"reserved"}');
insert into k select 'm_priv',public.create_transaction(gen_random_uuid()::text,'expense','100000','home',current_date::text,null);
insert into k select 'm_priv2',public.create_transaction(gen_random_uuid()::text,'expense','100000','home',current_date::text,null);
insert into k select 'm_inc',public.create_transaction(gen_random_uuid()::text,'income','100000','income',current_date::text,null);
insert into k select 'm_us',public.create_shared_expense(gen_random_uuid()::text,'100000','home',current_date::text,null,'11111111-1111-4111-8111-111111111111','equal',null,
 '{"11111111-1111-4111-8111-111111111111":"50000","22222222-2222-4222-8222-222222222222":"50000"}');
insert into k select 'e_m_sara',public.contribute_to_goal(gen_random_uuid()::text,(select (v->>'id')::uuid from k where name='g_m'),'100000',current_date::text,'reserved');
insert into k select 'e_o_sara',public.contribute_to_goal(gen_random_uuid()::text,(select (v->>'id')::uuid from k where name='g_o'),'100000',current_date::text,'reserved');
select tests.authenticate_as('22222222-2222-4222-8222-222222222222');
insert into k select 'e_m_tomas',public.contribute_to_goal(gen_random_uuid()::text,(select (v->>'id')::uuid from k where name='g_m'),'100000',current_date::text,'reserved');
insert into k select 'm_tomas',public.create_transaction(gen_random_uuid()::text,'expense','100000','home',current_date::text,null);
insert into k select 'm_tomas_inc',public.create_transaction(gen_random_uuid()::text,'income','100000','income',current_date::text,null);
reset role;
-- Una instancia por regla, insertada como dueño, y cada vínculo incompatible directamente.
insert into juntia_data.recurring_occurrences(rule_id,position,planned_date,rule_version_no,created_by)
 select pg_temp.rid(n),1,current_date-38,1,'11111111-1111-4111-8111-111111111111' from unnest(array['r_priv','r_us','r_inc','r_ap']) n;
insert into juntia_data.recurring_occurrences(rule_id,position,planned_date,rule_version_no,created_by)
 values(pg_temp.rid('r_priv'),2,current_date-7,1,'11111111-1111-4111-8111-111111111111');
create temp table incompatible(label text,rule text,tx text,entry text);
insert into incompatible values
 ('gasto privado de A con gasto compartido de su pareja','r_priv','m_us',null),
 ('gasto privado de A con gasto privado de B','r_priv','m_tomas',null),
 ('gasto compartido con gasto privado de A','r_us','m_priv',null),
 ('gasto compartido con gasto privado de B','r_us','m_tomas',null),
 ('gasto privado con ingreso','r_priv','m_inc',null),
 ('gasto compartido con ingreso','r_us','m_inc',null),
 ('ingreso de A con gasto de A','r_inc','m_priv',null),
 ('ingreso de A con ingreso de B','r_inc','m_tomas_inc',null),
 ('aporte de A a M con aporte de B a M','r_ap',null,'e_m_tomas'),
 ('aporte de A a M con aporte de A a otra meta','r_ap',null,'e_o_sara'),
 ('gasto con un aporte','r_priv',null,'e_m_sara');
select throws_ok(format($$insert into juntia_data.recurring_occurrence_links(occurrence_id,transaction_id,goal_entry_id,mode,created_by)
  values((select id from juntia_data.recurring_occurrences where rule_id=%L and position=1),%L,%L,'linked','11111111-1111-4111-8111-111111111111')$$,
  pg_temp.rid(i.rule),(select coalesce(v->>'id',v->'shared'->>'id') from k where name=i.tx),
  (select coalesce(v->'entry'->>'id',v->>'id') from k where name=i.entry)),'JT405','linkNotAllowed','compatibilidad · No: '||i.label)
 from incompatible i;
select is((select count(*) from juntia_data.recurring_occurrence_links l join juntia_data.recurring_occurrences o on o.id=l.occurrence_id
 where o.rule_id in(pg_temp.rid('r_priv'),pg_temp.rid('r_us'),pg_temp.rid('r_inc'),pg_temp.rid('r_ap'))),0::bigint,'compatibilidad · ningún vínculo incompatible quedó escrito');
-- Las filas «Sí», como contraste, por SQL directo.
select lives_ok(format($$insert into juntia_data.recurring_occurrence_links(occurrence_id,transaction_id,mode,created_by)
  values((select id from juntia_data.recurring_occurrences where rule_id=%L and position=1),%L,'linked','11111111-1111-4111-8111-111111111111')$$,
  pg_temp.rid('r_priv'),(select v->>'id' from k where name='m_priv')),'compatibilidad · Sí: gasto privado de A con gasto privado de A');
select lives_ok(format($$insert into juntia_data.recurring_occurrence_links(occurrence_id,transaction_id,mode,created_by)
  values((select id from juntia_data.recurring_occurrences where rule_id=%L and position=1),%L,'linked','11111111-1111-4111-8111-111111111111')$$,
  pg_temp.rid('r_us'),(select v->>'id' from k where name='m_us')),'compatibilidad · Sí: gasto compartido de G con gasto compartido de G');
-- Ya vinculado: el mismo movimiento no se vincula dos veces (unique), ni hay dos vínculos vigentes en una instancia.
select throws_ok(format($$insert into juntia_data.recurring_occurrence_links(occurrence_id,transaction_id,mode,created_by)
  values((select id from juntia_data.recurring_occurrences where rule_id=%L and position=2),%L,'linked','11111111-1111-4111-8111-111111111111')$$,
  pg_temp.rid('r_priv'),(select v->>'id' from k where name='m_priv')),'23505',null,'compatibilidad · un movimiento ya vinculado no se vincula otra vez') ;
select throws_ok(format($$insert into juntia_data.recurring_occurrence_links(occurrence_id,transaction_id,mode,created_by)
  values((select id from juntia_data.recurring_occurrences where rule_id=%L and position=1),%L,'linked','11111111-1111-4111-8111-111111111111')$$,
  pg_temp.rid('r_priv'),(select v->>'id' from k where name='m_priv2')),'23505',null,'sustitución · nunca dos vínculos vigentes en una instancia') ;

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
