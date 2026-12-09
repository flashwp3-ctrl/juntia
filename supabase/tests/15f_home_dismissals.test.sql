-- 007 · Recurrentes · pgTAP del descarte del módulo de Inicio (contracts/ci.md, `15f_home_dismissals`; T082; PR B1).
-- FR-050, FR-051; C-4; research R11; D4, D7; F141-7, F141-23. Escrita en rojo antes de la migración (T084).
-- Tres cuentas (Sara, Tomás y Ana, contracts/dataset.md); «hoy» es el día de Bogotá (R18), sin reloj de sustitución.
-- Termina en rollback.
--
-- Criterios literales que cubre:
--  - C-4 (29.14): «descarte individual hasta que otra instancia autorizada del contexto correspondiente pase a Por
--    confirmar. No puede revelar indirectamente programaciones privadas de la otra persona.»
--  - FR-051: «Un aviso nunca cuenta ni revela instancias privadas de la otra persona.»
--  - R11: la marca es el conjunto de entradas reconocidas; una entrada ajena o inventada se descarta sin error; el
--    módulo vuelve ante cualquier entrada nueva (retroactivas, omisión deshecha D7, reapertura D1); entered_at nunca es
--    una fecha futura; caso E de D-7, pasos 1 a 5.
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
create function pg_temp.mod(p_context text) returns jsonb language sql stable return public.home_pending_module(p_context);
grant execute on function pg_temp.rid(text),pg_temp.mod(text) to authenticated;
-- Lecturas de comprobación como dueño (authenticated no tiene usage sobre juntia_data, C3): vistas temporales de postgres.
create temp view v_rules as select id,owner_user_id,created_at from juntia_data.recurring_rules;
create temp view v_occ as select rule_id,position,unskipped_at from juntia_data.recurring_occurrences;
create temp view v_tx as select id,voided_at from juntia_data.transactions;
create temp view v_dismiss as select user_id,context,acknowledged from juntia_data.home_dismissals;
grant select on v_rules,v_occ,v_tx,v_dismiss to authenticated;

-- =====================================================================================================================
-- Tabla, RLS y permisos (data-model §8; contracts/db-api.md).
-- =====================================================================================================================
select has_table('juntia_data','home_dismissals','tabla · existe juntia_data.home_dismissals');
select col_is_pk('juntia_data','home_dismissals',array['user_id','context'],'tabla · clave primaria (user_id, context)');
select columns_are('juntia_data','home_dismissals',array['user_id','context','acknowledged','dismissed_at'],'tabla · exactamente las columnas de data-model §8');
select ok((select relrowsecurity from pg_class where oid='juntia_data.home_dismissals'::regclass),'tabla · RLS activa');
select throws_ok($$insert into juntia_data.home_dismissals(user_id,context) values('11111111-1111-4111-8111-111111111111','todos')$$,'23514',null,
 'tabla · el contexto solo es me o us');
select throws_ok($$insert into juntia_data.home_dismissals(user_id,context,acknowledged) values('11111111-1111-4111-8111-111111111111','me','{}')$$,'23514',null,
 'tabla · acknowledged es siempre un arreglo');
select ok(not has_table_privilege('authenticated','juntia_data.home_dismissals','INSERT') and not has_table_privilege('authenticated','juntia_data.home_dismissals','UPDATE')
 and not has_table_privilege('authenticated','juntia_data.home_dismissals','DELETE'),'permisos · authenticated no escribe la tabla directamente');
select ok(not has_table_privilege('juntia_writer','juntia_data.home_dismissals','DELETE'),'permisos · juntia_writer no borra descartes');
select ok(not has_table_privilege('anon','juntia_data.home_dismissals','SELECT'),'permisos · anon no la lee');
select ok((select prosecdef from pg_proc where oid='juntia_private.dismiss_home_pending(text,jsonb)'::regprocedure),'permisos · dismiss_home_pending es security definer');
select is((select proowner::regrole::text from pg_proc where oid='juntia_private.dismiss_home_pending(text,jsonb)'::regprocedure),'juntia_writer',
 'permisos · su dueña es juntia_writer');
select ok(not (select prosecdef from pg_proc where oid='public.dismiss_home_pending(text,jsonb)'::regprocedure)
 and not (select prosecdef from pg_proc where oid='public.home_pending_module(text)'::regprocedure),'permisos · los dos envoltorios de public son invoker');
select ok(has_function_privilege('authenticated','public.home_pending_module(text)','EXECUTE')
 and has_function_privilege('authenticated','public.dismiss_home_pending(text,jsonb)','EXECUTE')
 and has_function_privilege('authenticated','juntia_private.dismiss_home_pending(text,jsonb)','EXECUTE'),'permisos · authenticated ejecuta la lectura y el descarte');
select ok(not has_function_privilege('anon','public.home_pending_module(text)','EXECUTE')
 and not has_function_privilege('anon','public.dismiss_home_pending(text,jsonb)','EXECUTE')
 and not has_function_privilege('anon','juntia_private.dismiss_home_pending(text,jsonb)','EXECUTE'),'permisos · anon no ejecuta ninguna');
-- La lectura es de cuerpo SQL estándar (C3): no necesita usage sobre juntia_data.
select is((select prosqlbody is not null from pg_proc where oid='public.home_pending_module(text)'::regprocedure),true,'C3 · home_pending_module tiene cuerpo SQL estándar');

-- =====================================================================================================================
-- Montaje: Tomás y la pareja primero (para comparar su módulo con y sin lo privado de Sara).
-- =====================================================================================================================
select tests.authenticate_as('22222222-2222-4222-8222-222222222222');
insert into k select 'gym_tomas',public.create_recurring_rule(gen_random_uuid()::text,'expense','me',null,'month',1,((current_date-80)::text),'{"ref_day":3}',null,null,
 '{"name":"Gimnasio de Tomás","amount_kind":"fixed","amount_minor":"9000000","category_id":"health"}');
insert into k select 'celular',public.create_recurring_rule(gen_random_uuid()::text,'expense','us',null,'month',1,((current_date-80)::text),'{"ref_day":8}',null,null,
 '{"name":"Plan de celular","amount_kind":"fixed","amount_minor":"6500000","category_id":"services","payer_user_id":"22222222-2222-4222-8222-222222222222","split_mode":"equal",
 "parts":{"11111111-1111-4111-8111-111111111111":"3250000","22222222-2222-4222-8222-222222222222":"3250000"}}');
select ok((pg_temp.mod('me')->>'own')::integer>0 and (pg_temp.mod('me')->>'couple')::integer>0,'montaje · Tomás tiene pendientes propias y de la pareja');
-- Tomás descarta los dos contextos antes de que Sara programe nada privado.
insert into k select 'tomas_me_before',public.dismiss_home_pending('me',pg_temp.mod('me')->'entries');
insert into k select 'tomas_us_before',public.dismiss_home_pending('us',pg_temp.mod('us')->'entries');
create temp table tomas_before as select pg_temp.mod('me') as me,pg_temp.mod('us') as us;
grant select on tomas_before to authenticated;
select is((select (me->>'show')::boolean or (us->>'show')::boolean from tomas_before),false,'descartar · Tomás descarta Yo y Nosotros: el módulo se oculta');

-- Ana, sin pareja: su módulo está vacío y no ve nada.
select tests.authenticate_as('33333333-3333-4333-8333-333333333333');
select is(pg_temp.mod('me'),'{"own":0,"couple":0,"entries":[],"show":false}'::jsonb,'Ana · sin pendientes: recuentos en cero, ninguna entrada y sin módulo');
select is(pg_temp.mod('us'),'{"couple":0,"entries":[],"show":false}'::jsonb,'Ana · en Nosotros, sin «own» y sin módulo');

-- Sara: privadas con fechas pasadas (entradas nuevas solo para ella).
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
insert into k select 'arriendo',public.create_recurring_rule(gen_random_uuid()::text,'expense','me',null,'month',1,((current_date-80)::text),'{"ref_day":5}',null,null,
 '{"name":"Arriendo","amount_kind":"fixed","amount_minor":"180000000","category_id":"home"}');
insert into k select 'salario',public.create_recurring_rule(gen_random_uuid()::text,'income','me',null,'semimonth',1,((current_date-40)::text),'{"semimonth_days":[15,30]}',null,null,
 '{"name":"Salario","amount_kind":"fixed","amount_minor":"400000000","income_type":"usual","certainty":"fixed"}');

-- =====================================================================================================================
-- Estructura del módulo (contracts/db-api.md) y entered_at (R11; F141-23).
-- =====================================================================================================================
select is((select array_agg(key order by key) from jsonb_object_keys(pg_temp.mod('me')) key),array['couple','entries','own','show'],'estructura · Yo: own, couple, entries y show');
select is((select array_agg(key order by key) from jsonb_object_keys(pg_temp.mod('us')) key),array['couple','entries','show'],'estructura · Nosotros: sin own');
select is((pg_temp.mod('me')->>'own')::integer,(public.recurring_pending_counts('me')->>'own')::integer,'estructura · own es el mismo recuento de «Por confirmar» en Yo');
select is((pg_temp.mod('me')->>'couple')::integer,(public.recurring_pending_counts('me')->>'couple')::integer,'estructura · couple es el de las compartidas');
select is(jsonb_array_length(pg_temp.mod('me')->'entries'),(pg_temp.mod('me')->>'own')::integer+(pg_temp.mod('me')->>'couple')::integer,
 'estructura · en Yo, una entrada por cada pendiente propia y compartida');
select is((select count(*) from jsonb_array_elements(pg_temp.mod('me')->'entries') e where (select array_agg(x order by x) from jsonb_object_keys(e) x)<>array['entered_at','position','rule_id']),
 0::bigint,'estructura · cada entrada es exactamente (rule_id, position, entered_at)');
select is((select count(*) from jsonb_array_elements(pg_temp.mod('me')->'entries') e where (e->>'entered_at')::timestamptz>clock_timestamp()),0::bigint,
 'entered_at · ninguna entrada tiene un momento futuro (F141-23)');
select is((select count(*) from jsonb_array_elements(pg_temp.mod('me')->'entries') e where e->>'entered_at' !~ '^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{6}Z$'),0::bigint,
 'entered_at · formato fijo en UTC, independiente de la zona de la sesión');
set local timezone to 'UTC';
create temp table mod_utc as select pg_temp.mod('me') as v;
set local timezone to 'America/Bogota';
select is(pg_temp.mod('me'),(select v from mod_utc),'entered_at · el módulo es idéntico con la sesión en UTC y en Bogotá');
-- Una regla creada hoy con fechas pasadas: su entrada es la creación de la regla, no el día previsto (R11, base).
select is((select count(*) from jsonb_array_elements(pg_temp.mod('me')->'entries') e where (e->>'rule_id')::uuid=pg_temp.rid('arriendo')
  and (e->>'entered_at')::timestamptz<>(select created_at from v_rules where id=pg_temp.rid('arriendo'))),0::bigint,
 'entered_at · retroactiva: el momento de entrada es la creación de la regla');
select ok((pg_temp.mod('me')->>'show')::boolean,'mostrar · sin descarte, el módulo se muestra');
select is(pg_temp.mod('us')->'entries',(select jsonb_agg(e order by e->>'rule_id',(e->>'position')::integer) from jsonb_array_elements(pg_temp.mod('me')->'entries') e
  where (e->>'rule_id')::uuid not in(select id from v_rules where owner_user_id='11111111-1111-4111-8111-111111111111')),
 'estructura · las entradas de Nosotros son exactamente las compartidas de Yo');

-- =====================================================================================================================
-- Descartar: intersección, sin errores, repetible (R11).
-- =====================================================================================================================
insert into k select 'sara_me_1',public.dismiss_home_pending('me',pg_temp.mod('me')->'entries');
select is(((select v from k where name='sara_me_1')->>'show')::boolean,false,'descartar · devuelve el módulo ya oculto');
select is((select acknowledged from v_dismiss where user_id='11111111-1111-4111-8111-111111111111' and context='me'),pg_temp.mod('me')->'entries',
 'descartar · guarda exactamente las entradas visibles');
select ok(not (pg_temp.mod('me')->>'show')::boolean,'descartar · el módulo de Yo queda oculto');
select ok((pg_temp.mod('us')->>'show')::boolean,'descartar · por contexto: Nosotros sigue visible hasta que se descarte allí');
insert into k select 'sara_me_2',public.dismiss_home_pending('me',pg_temp.mod('me')->'entries');
select is((select v from k where name='sara_me_2'),(select v from k where name='sara_me_1'),'descartar · repetir da el mismo resultado (sin idempotencia)');
-- Entradas inventadas, mal formadas o de otra persona: se descartan sin error y no cambian nada.
create temp table fake as select jsonb_build_array(jsonb_build_object('rule_id',gen_random_uuid(),'position',1,'entered_at','2026-01-01T00:00:00.000000Z'),
 'basura'::text,42,jsonb_build_object('rule_id',pg_temp.rid('arriendo'),'position',1,'entered_at','2000-01-01T00:00:00.000000Z')) as v;
grant select on fake to authenticated;
select lives_ok($$select public.dismiss_home_pending('me',(select v from fake)||(pg_temp.mod('me')->'entries'))$$,'inventadas · no dan error');
select is((select acknowledged from v_dismiss where user_id='11111111-1111-4111-8111-111111111111' and context='me'),pg_temp.mod('me')->'entries',
 'inventadas · solo se guarda la intersección con lo visible (una entrada con otro entered_at no cuenta)');
-- F160-1 (#160): sin tope de longitud. Un conjunto de más de 5000 entradas no se rechaza por su tamaño; se guarda la intersección.
create temp table big as select (select jsonb_agg(jsonb_build_object('rule_id',gen_random_uuid(),'position',1+(i%12),'entered_at','2026-01-01T00:00:00.000000Z'))
 from generate_series(1,6000) i)||(pg_temp.mod('me')->'entries') as v;
grant select on big to authenticated;
select ok(jsonb_array_length((select v from big))>5000,'sin tope · el conjunto enviado tiene más de 5000 entradas');
select lives_ok($$select public.dismiss_home_pending('me',(select v from big))$$,'sin tope · más de 5000 entradas no dan error');
select is((select acknowledged from v_dismiss where user_id='11111111-1111-4111-8111-111111111111' and context='me'),pg_temp.mod('me')->'entries',
 'sin tope · se guarda la intersección con lo visible, no se rechaza por la longitud');
select lives_ok($$select public.dismiss_home_pending('me','"no es un arreglo"'::jsonb)$$,'inventadas · un valor que no es arreglo no da error');
select is((select acknowledged from v_dismiss where user_id='11111111-1111-4111-8111-111111111111' and context='me'),'[]'::jsonb,
 'inventadas · y no reconoce nada: el conjunto queda vacío');
select ok((pg_temp.mod('me')->>'show')::boolean,'inventadas · con el conjunto vacío, el módulo vuelve');
select throws_ok($$select public.dismiss_home_pending('todos','[]')$$,'22023',null,'contexto · uno desconocido se rechaza');
select is(public.home_pending_module('todos'),null,'contexto · la lectura no devuelve nada para un contexto desconocido');
select lives_ok($$select public.dismiss_home_pending('me',pg_temp.mod('me')->'entries')$$,'descartar · de nuevo, todo lo visible');
select lives_ok($$select public.dismiss_home_pending('us',pg_temp.mod('us')->'entries')$$,'descartar · y Nosotros');

-- =====================================================================================================================
-- Reaparece ante cualquier entrada nueva (C-4; R11).
-- =====================================================================================================================
-- F141-7: una regla nueva con fechas ANTERIORES al descarte también es una entrada nueva.
insert into k select 'agosto',public.create_recurring_rule(gen_random_uuid()::text,'expense','me',null,'month',1,((current_date-120)::text),'{"ref_day":1}',null,null,
 '{"name":"Seguro","amount_kind":"fixed","amount_minor":"3000000","category_id":"other"}');
select ok((pg_temp.mod('me')->>'show')::boolean,'retroactiva · una regla con fechas pasadas hace reaparecer el módulo (F141-7)');
select ok(not (pg_temp.mod('us')->>'show')::boolean,'retroactiva · una privada no toca el módulo de Nosotros');
select lives_ok($$select public.dismiss_home_pending('me',pg_temp.mod('me')->'entries')$$,'retroactiva · se descarta otra vez');
-- D7: omitir una pendiente y deshacer la omisión la hace entrar de nuevo.
create temp table arr as select x.position,x.planned_date,x.version_no from public.recurring_pending('me',null,null,null,null) x where x.rule_id=pg_temp.rid('arriendo')
 order by x.planned_date limit 1;
grant select on arr to authenticated;
select is((public.skip_occurrence(gen_random_uuid()::text,pg_temp.rid('arriendo'),(select position from arr),(select planned_date from arr),(select version_no from arr)))->>'state',
 'skipped','D7 · se omite una pendiente');
select ok(not (pg_temp.mod('me')->>'show')::boolean,'D7 · omitir no hace aparecer el módulo (sale una entrada, no entra ninguna)');
select lives_ok($$select public.dismiss_home_pending('me',pg_temp.mod('me')->'entries')$$,'D7 · se descarta sin la omitida');
select is((public.unskip_occurrence(gen_random_uuid()::text,pg_temp.rid('arriendo'),(select position from arr),(select planned_date from arr),(select version_no from arr)))->>'state',
 'pending','D7 · se deshace la omisión');
select ok((pg_temp.mod('me')->>'show')::boolean,'D7 · deshacer una omisión hace reaparecer el módulo («Sí, que reaparezca»)');
select is((select (e->>'entered_at')::timestamptz from jsonb_array_elements(pg_temp.mod('me')->'entries') e
  where (e->>'rule_id')::uuid=pg_temp.rid('arriendo') and (e->>'position')::integer=(select position from arr)),
 (select date_trunc('microseconds',unskipped_at) from v_occ where rule_id=pg_temp.rid('arriendo') and position=(select position from arr)),
 'D7 · su entered_at es unskipped_at');
select lives_ok($$select public.dismiss_home_pending('me',pg_temp.mod('me')->'entries')$$,'D7 · se descarta otra vez');

-- =====================================================================================================================
-- Caso E de D-7 (F141-23), pasos 1 a 5.
-- =====================================================================================================================
insert into k select 'futura',public.create_recurring_rule(gen_random_uuid()::text,'expense','me',null,'month',1,((current_date+5)::text),
 jsonb_build_object('ref_day',least(extract(day from current_date+5)::integer,28)),null,null,
 '{"name":"Curso de inglés","amount_kind":"fixed","amount_minor":"25000000","category_id":"other"}');
create temp table fut as select x.position,x.planned_date,x.version_no from public.recurring_occurrences_between(null,'infinity'::date,'any',pg_temp.rid('futura'),1) x;
grant select on fut to authenticated;
select ok((select planned_date>current_date from fut),'caso E · la instancia tiene fecha futura');
select ok(not (pg_temp.mod('me')->>'show')::boolean,'caso E · una prevista futura no es una entrada');
-- 1. Se confirma antes de tiempo (fecha efectiva de hoy, FR-012b).
insert into k select 'e1',public.confirm_expense_occurrence(gen_random_uuid()::text,pg_temp.rid('futura'),1,(select planned_date from fut),1,current_date::text,null);
select is((select v->>'state' from k where name='e1'),'confirmed','caso E · 1. confirmada antes de su fecha');
-- 2. Se anula su movimiento: D1 la reabre, con entered_at igual a la anulación.
select is((public.void_transaction(gen_random_uuid()::text,(select (v->'movement'->>'transaction_id')::uuid from k where name='e1'),1,'delete'))->>'status','voided',
 'caso E · 2. se anula el gasto');
select ok((pg_temp.mod('me')->>'show')::boolean,'caso E · 2. la reapertura por D1 hace reaparecer el módulo');
select is((select (e->>'entered_at')::timestamptz from jsonb_array_elements(pg_temp.mod('me')->'entries') e where (e->>'rule_id')::uuid=pg_temp.rid('futura')),
 (select date_trunc('microseconds',voided_at) from v_tx where id=(select (v->'movement'->>'transaction_id')::uuid from k where name='e1')),
 'caso E · 2. entered_at es la anulación, no la fecha prevista futura');
-- 3. Sara descarta.
select lives_ok($$select public.dismiss_home_pending('me',pg_temp.mod('me')->'entries')$$,'caso E · 3. se descarta');
-- 4. Omite y deshace antes de la fecha: entered_at pasa a unskipped_at y el módulo reaparece.
select is((public.skip_occurrence(gen_random_uuid()::text,pg_temp.rid('futura'),1,(select planned_date from fut),1))->>'state','skipped','caso E · 4. omitir');
select is((public.unskip_occurrence(gen_random_uuid()::text,pg_temp.rid('futura'),1,(select planned_date from fut),1))->>'state','pending','caso E · 4. deshacer: sigue pendiente por D1');
select ok((pg_temp.mod('me')->>'show')::boolean,'caso E · 4. el módulo reaparece');
select is((select (e->>'entered_at')::timestamptz from jsonb_array_elements(pg_temp.mod('me')->'entries') e where (e->>'rule_id')::uuid=pg_temp.rid('futura')),
 (select date_trunc('microseconds',unskipped_at) from v_occ where rule_id=pg_temp.rid('futura') and position=1),
 'caso E · 4. entered_at es unskipped_at, nunca la fecha prevista futura');
select ok((select (e->>'entered_at')::timestamptz<=clock_timestamp() from jsonb_array_elements(pg_temp.mod('me')->'entries') e where (e->>'rule_id')::uuid=pg_temp.rid('futura')),
 'caso E · 4. entered_at no es futuro');
-- 5. Cuando llega la fecha, la instancia sigue reabierta por D1 y su base no cambia: sin reloj de sustitución (R18), se
-- comprueba que entered_at no depende de la fecha prevista mientras está reabierta (lo que haría reaparecer el módulo).
select lives_ok($$select public.dismiss_home_pending('me',pg_temp.mod('me')->'entries')$$,'caso E · 5. se descarta');
select ok(pg_get_functiondef('public.home_pending_module(text)'::regprocedure) ~* 'when\s+x\.reopened\s+then\s+coalesce\(x\.effective_voided_at',
 'caso E · 5. con la instancia reabierta, la base es la anulación y no el día previsto: al llegar la fecha, la entrada no cambia');
select ok(not (pg_temp.mod('me')->>'show')::boolean,'caso E · 5. el módulo sigue oculto');

-- =====================================================================================================================
-- Privacidad con tres cuentas (FR-051; C-4; R11; F142-14).
-- =====================================================================================================================
-- Tomás: su módulo, en Yo y en Nosotros, es idéntico con y sin las programaciones privadas de Sara y sus descartes.
select tests.authenticate_as('22222222-2222-4222-8222-222222222222');
select is(pg_temp.mod('me'),(select me from tomas_before),'privacidad · Tomás, Yo: idéntico con y sin lo privado de Sara');
select is(pg_temp.mod('us'),(select us from tomas_before),'privacidad · Tomás, Nosotros: idéntico con y sin lo privado de Sara');
-- Tomás intenta reconocer entradas privadas de Sara: se descartan sin error y su conjunto no cambia.
create temp table sara_private_entries as select jsonb_build_array(jsonb_build_object('rule_id',pg_temp.rid('arriendo'),'position',1,
 'entered_at',to_char((select created_at from v_rules where id=pg_temp.rid('arriendo')) at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'))) as v;
grant select on sara_private_entries to authenticated;
select is(public.dismiss_home_pending('me',(select v from sara_private_entries)||(pg_temp.mod('me')->'entries')),(select me from tomas_before),
 'privacidad · Tomás no puede reconocer una entrada privada de Sara: el resultado es el mismo');
select ok(not exists(select 1 from jsonb_array_elements(public.dismiss_home_pending('me',(select v from sara_private_entries))->'entries') e
  where (e->>'rule_id')::uuid in(select id from v_rules where owner_user_id='11111111-1111-4111-8111-111111111111')),
 'privacidad · ninguna entrada devuelta a Tomás es privada de Sara');
select lives_ok($$select public.dismiss_home_pending('me',pg_temp.mod('me')->'entries')$$,'privacidad · Tomás vuelve a descartar');
select is(pg_temp.mod('me'),(select me from tomas_before),'privacidad · y su módulo vuelve a ser el mismo');
-- authenticated no lee la tabla directamente (sin usage sobre juntia_data, C3).
select throws_ok($$select count(*) from juntia_data.home_dismissals$$,'42501',null,'privacidad · authenticated no lee juntia_data.home_dismissals directamente');
-- La RLS, como juntia_writer con la identidad de Tomás: solo sus dos filas.
reset role;
select set_config('request.jwt.claims','{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}',true);
set local role juntia_writer;
-- Como en 02 y 04: bajo el rol solo se lee y se guarda con set_config; las aserciones van después de reset role (#160: is() con
-- arreglos no se resolvía como juntia_writer).
select set_config('tests.rls_seen',coalesce((select string_agg(context::text,',' order by context) from juntia_data.home_dismissals),''),true);
with u as (update juntia_data.home_dismissals set acknowledged='[]' where user_id='11111111-1111-4111-8111-111111111111' returning 1)
select set_config('tests.rls_updated',(select count(*) from u)::text,true);
reset role;
select is(current_setting('tests.rls_seen'),'me,us','RLS · Tomás solo ve sus dos descartes');
select is(current_setting('tests.rls_updated'),'0','RLS · el escritor, con la identidad de Tomás, no alcanza el descarte de Sara');
select is((select count(*) from juntia_data.home_dismissals where user_id='11111111-1111-4111-8111-111111111111' and acknowledged<>'[]'),2::bigint,
 'RLS · los descartes de Sara no cambiaron');
-- Ana, tercera cuenta: nada de la pareja ni de Sara.
select tests.authenticate_as('33333333-3333-4333-8333-333333333333');
select is(pg_temp.mod('me'),'{"own":0,"couple":0,"entries":[],"show":false}'::jsonb,'privacidad · Ana sigue sin ver nada');
select is(public.dismiss_home_pending('me',(select v from sara_private_entries)),'{"own":0,"couple":0,"entries":[],"show":false}'::jsonb,
 'privacidad · Ana no reconoce entradas de Sara, sin error');
reset role;
select is((select acknowledged from v_dismiss where user_id='33333333-3333-4333-8333-333333333333' and context='me'),'[]'::jsonb,
 'privacidad · el descarte de Ana queda vacío');

-- =====================================================================================================================
-- Compartidas: una entrada nueva de la pareja hace reaparecer el módulo de las dos personas (Yo, en la línea aparte, y
-- Nosotros), y nada más.
-- =====================================================================================================================
select tests.authenticate_as('22222222-2222-4222-8222-222222222222');
insert into k select 'agua',public.create_recurring_rule(gen_random_uuid()::text,'expense','us',null,'month',1,((current_date-40)::text),'{"ref_day":1}',null,null,
 '{"name":"Agua","amount_kind":"fixed","amount_minor":"4000000","category_id":"services","payer_user_id":"22222222-2222-4222-8222-222222222222","split_mode":"equal",
 "parts":{"11111111-1111-4111-8111-111111111111":"2000000","22222222-2222-4222-8222-222222222222":"2000000"}}');
select ok((pg_temp.mod('us')->>'show')::boolean and (pg_temp.mod('me')->>'show')::boolean,'compartida · Tomás: reaparece en Nosotros y en Yo');
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
select ok((pg_temp.mod('us')->>'show')::boolean and (pg_temp.mod('me')->>'show')::boolean,'compartida · Sara: también, en los dos contextos');
select tests.authenticate_as('33333333-3333-4333-8333-333333333333');
select is((pg_temp.mod('me')->>'show')::boolean,false,'compartida · Ana: nada');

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
