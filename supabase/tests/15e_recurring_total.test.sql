-- 007 · Recurrentes · pgTAP del total de gastos por confirmar (contracts/ci.md, `15e_recurring_total`; T013).
-- ADR-016 P1; ADR-017 §1, §4, §5 y `[V]` 1, 2, 5 y 6; FR-045–FR-047; F141-30. «Hoy» es el día de Bogotá (R18); los meses
-- siguientes se usan para que los estados sean deterministas. Termina en rollback.
begin;
select no_plan();
set local timezone to 'America/Bogota';

-- =====================================================================================================================
-- La dependencia en una sola dirección (ADR-016 P1; ADR-017 [V] 1; F141-30): solo los objetos de Recurrentes leen
-- recurring_*. Ninguna función ni vista de métricas, presupuestos, Balance, Análisis, Metas ni DEC-G04 depende de ellas.
-- =====================================================================================================================
create temp view recurrentes(o) as values
 ('juntia_private.change_recurring_frequency'),('juntia_private.confirm_contribution_occurrence'),('juntia_private.confirm_expense_occurrence'),
 ('juntia_private.confirm_income_occurrence'),('juntia_private.create_recurring_rule'),('juntia_private.delete_recurring_rule'),
 ('juntia_private.end_recurring_rule'),('juntia_private.link_occurrence'),('juntia_private.lock_goal_resume'),('juntia_private.lock_recurring_rule'),
 ('juntia_private.pause_recurring_rule'),('juntia_private.recurring_chain_walk'),('juntia_private.recurring_child_guard'),
 ('juntia_private.recurring_links_compatible'),('juntia_private.recurring_positions'),('juntia_private.recurring_rules_anchor'),
 ('juntia_private.recurring_rules_guard'),('juntia_private.recurring_rules_root_guard'),('juntia_private.recurring_versions_compatible'),
 ('juntia_private.resume_goal_contribution'),('juntia_private.resume_recurring_rule'),('juntia_private.skip_occurrence'),
 ('juntia_private.unskip_occurrence'),('juntia_private.update_recurring_rule'),
 -- 008: lo ejecutado clasifica como compromisos el gasto con vínculo ordinario vigente (ADR-021 §4.2). Es una lectura,
 -- no una escritura, y ninguna métrica, presupuesto, Balance, Análisis ni Meta pasa a depender de Recurrentes.
 ('juntia_private.distribution_executed'),
 -- 009 (ADR-022 §6; FR-052 a FR-056): el crédito se vincula a una recurrencia de gasto y su detalle muestra las cuotas
 -- registradas. Lee Recurrentes; nada de Recurrentes lee los créditos.
 ('juntia_private.create_credit'),('juntia_private.update_credit'),('juntia_private.credit_json'),('juntia_private.credits_recurring_context'),
 ('public.create_credit'),('public.update_credit'),('public.credit_detail'),
 ('public.home_pending_module'),
 -- 011 (ADR-024 §1 y §6; F188-01): la lectura de Flujo compone recurring_occurrences_between (por mes y, para C-15, por
 -- regla) y une a cada instancia su versión exacta, sin redefinir el contrato de la 007; su auxiliar da forma a las
 -- instancias. Lee Recurrentes; nada de Recurrentes lee Flujo.
 ('juntia_private.cash_flow_occurrence_json'),('public.cash_flow_month'),
 -- 012 (ADR-025): la marca y los ajustes comprueban que la recurrencia apuntada sea del contexto, y la lectura de la
 -- proyección compone recurring_occurrences_between sin redefinirla. Leen Recurrentes; nada de Recurrentes las lee.
 ('juntia_private.projection_adjustments_guard'),('juntia_private.projection_marks_guard'),('juntia_private.projection_set_asset_mark'),
 ('public.projection_inputs'),
 ('public.change_recurring_frequency'),('public.confirm_contribution_occurrence'),('public.confirm_expense_occurrence'),('public.confirm_income_occurrence'),
 ('public.create_recurring_rule'),('public.delete_recurring_rule'),('public.end_recurring_rule'),('public.link_occurrence'),('public.pause_recurring_rule'),
 ('public.recurring_end_preview'),('public.recurring_expense_total'),('public.recurring_link_search'),('public.recurring_link_suggestions'),
 ('public.recurring_occurrences_between'),('public.recurring_pending'),('public.recurring_pending_counts'),('public.recurring_rule_detail'),
 ('public.resume_recurring_rule'),('public.skip_occurrence'),('public.unskip_occurrence'),('public.update_recurring_rule');
select is(array(select distinct n.nspname||'.'||p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname in ('public','juntia_private','juntia_data') and p.prokind='f' and pg_get_functiondef(p.oid)~*'recurring_|occurrence' order by 1),
 array(select o from recurrentes order by 1),'dependencia · pg_get_functiondef(): solo las funciones de Recurrentes (y las del crédito, 009, y la lectura de Flujo, 011) nombran recurring_* u occurrence');
select is(array(select schemaname||'.'||viewname from pg_views where schemaname in ('public','juntia_private','juntia_data') and definition~*'recurring_|occurrence' order by 1),
 array['public.occurrence_links','public.recurring_link_history','public.recurring_rules_overview'],'dependencia · pg_get_viewdef(): solo las tres vistas de Recurrentes');
select is(array(select distinct coalesce(n2.nspname||'.'||v.relname,n3.nspname||'.'||p.proname) from pg_depend d
  join pg_class t on t.oid=d.refobjid and d.refclassid='pg_class'::regclass and t.relnamespace='juntia_data'::regnamespace and t.relname~'^recurring_'
  left join pg_rewrite rw on d.classid='pg_rewrite'::regclass and rw.oid=d.objid left join pg_class v on v.oid=rw.ev_class left join pg_namespace n2 on n2.oid=v.relnamespace
  left join pg_proc p on d.classid='pg_proc'::regclass and p.oid=d.objid left join pg_namespace n3 on n3.oid=p.pronamespace
  -- T093: sin el esquema tests (solo pruebas; seed.sql), donde vive la referencia de antes de O1, tests.recurring_between_before.
  where d.classid in ('pg_rewrite'::regclass,'pg_proc'::regclass) and coalesce(n2.nspname,n3.nspname) is distinct from 'tests' order by 1),
 array(select o from recurrentes where o in ('juntia_private.distribution_executed','public.recurring_end_preview','public.recurring_link_search','public.recurring_link_suggestions','public.recurring_occurrences_between',
  'public.recurring_pending','public.recurring_rule_detail','public.credit_detail','public.cash_flow_month','public.projection_inputs')
  union all select unnest(array['public.occurrence_links','public.recurring_link_history','public.recurring_rules_overview']) order by 1),
 'dependencia · pg_depend: solo vistas y lecturas de Recurrentes (y el detalle del crédito, 009, y la lectura de Flujo, 011) dependen de las tablas recurring_*');
select is((select count(*) from pg_depend d join pg_proc f on d.refclassid='pg_proc'::regclass and f.oid=d.refobjid and f.proname~'^recurring_'
  left join pg_proc p on d.classid='pg_proc'::regclass and p.oid=d.objid
  left join pg_rewrite rw on d.classid='pg_rewrite'::regclass and rw.oid=d.objid left join pg_class v on v.oid=rw.ev_class
  where coalesce(p.proname,v.relname) is not null and coalesce(p.proname,v.relname)!~'^(recurring_|occurrence_|home_pending_module$)'
   -- 011: la única dependencia ajena admitida es la lectura de Flujo sobre la proyección de la 007; cualquier otra cuenta.
   and not (p.oid is not null and p.oid='public.cash_flow_month(text,date)'::regprocedure
    and f.oid='public.recurring_occurrences_between(date,date,text,uuid,integer)'::regprocedure)
   -- 012: y la de la proyección, sobre la misma función.
   and not (p.oid is not null and p.oid='public.projection_inputs(text,integer,uuid[])'::regprocedure
    and f.oid='public.recurring_occurrences_between(date,date,text,uuid,integer)'::regprocedure)),0::bigint,
 'dependencia · pg_depend: ninguna función ni vista ajena depende de una función recurring_* (el módulo de Inicio de B es de Recurrentes; y la lectura de Flujo, 011, solo de recurring_occurrences_between)');
-- Las métricas reales, por nombre, no nombran Recurrentes (F141-30).
create temp view metricas(v) as values ('me_month_summary'),('couple_month_summary'),('couple_balance'),('couple_expenses'),('couple_settlements'),
 ('metric_months'),('budget_months'),('budget_history'),('goals_overview'),('goals_totals'),('goal_entries'),('goal_member_balances'),('goal_activity'),
 ('expense_goal_funding'),('my_transactions'),('my_transaction_months'),('my_shared_parts');
select is((select count(*) from pg_views w join metricas x on x.v=w.viewname where w.schemaname='public'),(select count(*) from metricas),
 'dependencia · las vistas de métricas, presupuestos, Balance, Análisis, Metas y DEC-G04 existen con esos nombres');
select is((select count(*) from pg_views w join metricas x on x.v=w.viewname where w.schemaname='public' and w.definition~*'recurring|occurrence|goal_status_events'),0::bigint,
 'dependencia · ninguna de ellas nombra Recurrentes ni la historia de estados');
-- El total no suma importes reales ni define su estado: lo toma de la proyección (ADR-017 §5).
select ok(pg_get_functiondef('public.recurring_expense_total(date,text)'::regprocedure)!~*'transactions|goal_ledger|my_transactions|goal_entries',
 'dependencia · el total no lee movimientos ni el ledger');
select ok(exists(select 1 from pg_depend d where d.classid='pg_proc'::regclass and d.objid='public.recurring_expense_total(date,text)'::regprocedure
  and d.refclassid='pg_proc'::regclass and d.refobjid='public.recurring_occurrences_between(date,date,text,uuid,integer)'::regprocedure),
 'dependencia · el total agrega la proyección autorizada de instancias');
select ok(pg_get_functiondef('public.recurring_expense_total(date,text)'::regprocedure)!~*'recurring_rule_versions|recurring_occurrence_links|recurring_rule_pauses',
 'dependencia · el total no elige versión, fecha ni estado por su cuenta');

-- =====================================================================================================================
-- La estructura y el filtro de ADR-017 §4 (P1 (a), P2 (a)).
-- =====================================================================================================================
select tests.create_user('11111111-1111-4111-8111-111111111111','sara@seed.test');
select tests.create_user('22222222-2222-4222-8222-222222222222','tomas@seed.test');
select tests.create_user('33333333-3333-4333-8333-333333333333','ana@seed.test');
select tests.seed_couple('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222');
create temp table k(name text primary key, v jsonb);
grant all on k to authenticated;
create temp table m as select date_trunc('month',current_date)::date as m0,(date_trunc('month',current_date)+interval '1 month')::date as m1,
 (date_trunc('month',current_date)+interval '2 months')::date as m2,(date_trunc('month',current_date)+interval '3 months')::date as m3;
grant select on m to authenticated;
create function pg_temp.rid(p_name text) returns uuid language sql stable return (select (v->>'rule_id')::uuid from k where name=p_name);
create function pg_temp.occ(p_rule uuid,p_pos integer) returns jsonb language sql stable
 return (select to_jsonb(x) from public.recurring_occurrences_between(null,'infinity'::date,'any',p_rule,p_pos) x);
create function pg_temp.rule(p_name text,p_kind text,p_context text,p_goal uuid,p_start date,p_ref integer,p_count integer,p_version jsonb) returns void language sql
 begin atomic insert into k select p_name,public.create_recurring_rule(gen_random_uuid()::text,p_kind,p_context,p_goal,'month',1,p_start::text,jsonb_build_object('ref_day',p_ref),
  null,p_count,jsonb_build_object('name',p_name)||p_version); end;
create function pg_temp.fixed(p_amount text,p_category text default 'home') returns jsonb language sql immutable
 return jsonb_build_object('amount_kind','fixed','amount_minor',p_amount,'category_id',p_category);
grant execute on function pg_temp.rid(text),pg_temp.occ(uuid,integer),pg_temp.rule(text,text,text,uuid,date,integer,integer,jsonb),pg_temp.fixed(text,text) to authenticated;

select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
-- El ejemplo de §4 en el mes en curso: Arriendo $800.000 confirmado, Internet $100.000 pendiente, Mercado $200.000 previsto.
select pg_temp.rule('Arriendo','expense','me',null,(select m0 from m),1,null,pg_temp.fixed('80000000'));
select pg_temp.rule('Internet','expense','me',null,(select m0 from m),1,null,pg_temp.fixed('10000000','services'));
select pg_temp.rule('Mercado','expense','me',null,(select m0 from m),28,null,pg_temp.fixed('20000000','market'));
select pg_temp.rule('Gimnasio','expense','me',null,(select m0 from m),1,null,pg_temp.fixed('15000000','health'));
select pg_temp.rule('Seguro','expense','me',null,(select m0 from m),1,2,pg_temp.fixed('3000000'));
select pg_temp.rule('Club','expense','me',null,(select m0 from m),1,null,pg_temp.fixed('4000000','entertainment'));
select pg_temp.rule('Clases','expense','me',null,(select m1 from m),28,null,pg_temp.fixed('7000000','other'));
select pg_temp.rule('Servicios','expense','me',null,(select m0 from m),10,null,'{"amount_kind":"range","amount_min_minor":"5000000","amount_max_minor":"9000000","category_id":"services"}');
select pg_temp.rule('Salario','income','me',null,(select m0 from m),1,null,'{"amount_kind":"fixed","amount_minor":"500000000","income_type":"usual","certainty":"fixed"}');
insert into k select 'Moto',public.create_goal(gen_random_uuid()::text,'me','Moto','vehicle','900000000',null);
select pg_temp.rule('Aporte','goal_contribution','me',(select (v->>'id')::uuid from k where name='Moto'),(select m0 from m),1,null,'{"amount_kind":"fixed","amount_minor":"2000000","funding_mode":"reserved"}');
-- Hechos: Arriendo confirmado; Gimnasio y Seguro omitidos; Club finalizado con su pendiente cancelada; Clases en pausa.
insert into k select 'c arriendo',public.confirm_expense_occurrence(gen_random_uuid()::text,pg_temp.rid('Arriendo'),1,(select m0 from m),1,(select m0 from m)::text,null);
insert into k select 's gimnasio',public.skip_occurrence(gen_random_uuid()::text,pg_temp.rid('Gimnasio'),1,(select m0 from m),1);
insert into k select 's seguro',public.skip_occurrence(gen_random_uuid()::text,pg_temp.rid('Seguro'),1,(select m0 from m),1);
insert into k select 'e club',public.end_recurring_rule(gen_random_uuid()::text,pg_temp.rid('Club'),1,public.recurring_end_preview(pg_temp.rid('Club'),'end')->'expected');
insert into k select 'p clases',public.pause_recurring_rule(gen_random_uuid()::text,pg_temp.rid('Clases'),1);
select is((pg_temp.occ(pg_temp.rid('Club'),1))->>'state','cancelled','filtro · la pendiente de Club quedó cancelada');
select is(public.recurring_expense_total((select m0 from m),'me'),
 '{"included_count":3,"fixed_count":2,"fixed_minor":"30000000","range_count":1,"range_min_minor":"5000000","range_max_minor":"9000000","unknown_count":0}'::jsonb,
 'filtro · mes en curso: el ejemplo de §4 da $300.000 en fijos (confirmada, omitidas, cancelada, ingreso y aporte fuera); Servicios, como rango aparte');
-- El mes siguiente, todo es previsto: la pausa consume Clases, Seguro queda fuera del calendario y Club ya terminó.
select is((pg_temp.occ(pg_temp.rid('Clases'),1))->>'state','consumed','filtro · la posición de Clases del mes siguiente está consumida por la pausa');
select is((select count(*) from public.recurring_occurrences_between((select m2 from m),(select m3 from m)-1,'me',pg_temp.rid('Seguro'))),0::bigint,
 'filtro · Seguro (N = 2) no tiene posiciones fuera de su calendario');
select is(public.recurring_expense_total((select m1 from m),'me'),
 '{"included_count":6,"fixed_count":5,"fixed_minor":"128000000","range_count":1,"range_min_minor":"5000000","range_max_minor":"9000000","unknown_count":0}'::jsonb,
 'estructura · mes siguiente: F = Arriendo + Internet + Mercado + Gimnasio + Seguro; rango aparte con Σmín y Σmáx');
select is(public.recurring_expense_total(((select m1 from m)+17),'me'),public.recurring_expense_total((select m1 from m),'me'),'estructura · cualquier día del mes nombra el mismo mes');
select is((select array_agg(key order by key) from jsonb_object_keys(public.recurring_expense_total((select m1 from m),'me')) key),
 array['fixed_count','fixed_minor','included_count','range_count','range_max_minor','range_min_minor','unknown_count'],'estructura · exactamente los campos de ADR-017 §4');
select is((select array_agg(jsonb_typeof(public.recurring_expense_total((select m1 from m),'me')->key) order by key) from unnest(array['fixed_minor','range_max_minor','range_min_minor']) key),
 array['string','string','string'],'estructura · los importes viajan como texto');
select is(public.recurring_expense_total((select m1 from m),'any'),
 '{"included_count":0,"fixed_count":0,"fixed_minor":"0","range_count":0,"range_min_minor":"0","range_max_minor":"0","unknown_count":0}'::jsonb,
 'filtro · no hay «total del hogar»: un contexto que no es Yo ni Nosotros no suma nada');
-- Nosotros: solo las compartidas de la pareja, nunca las privadas de quien consulta (P2 (a)).
select tests.authenticate_as('22222222-2222-4222-8222-222222222222');
select pg_temp.rule('Plan de celular','expense','us',null,(select m1 from m),8,null,'{"amount_kind":"fixed","amount_minor":"6500000","category_id":"services",
 "payer_user_id":"22222222-2222-4222-8222-222222222222","split_mode":"equal","parts":{"11111111-1111-4111-8111-111111111111":"3250000","22222222-2222-4222-8222-222222222222":"3250000"}}');
insert into k select 'tomas yo',public.recurring_expense_total((select m1 from m),'me');
select is(public.recurring_expense_total((select m1 from m),'us'),
 '{"included_count":1,"fixed_count":1,"fixed_minor":"6500000","range_count":0,"range_min_minor":"0","range_max_minor":"0","unknown_count":0}'::jsonb,
 'filtro · Nosotros: solo la compartida');
select is((select v from k where name='tomas yo'),
 '{"included_count":0,"fixed_count":0,"fixed_minor":"0","range_count":0,"range_min_minor":"0","range_max_minor":"0","unknown_count":0}'::jsonb,
 'ausencia · Yo de Tomás: la estructura vacía, sin las privadas de Sara');
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
select is(public.recurring_expense_total((select m1 from m),'us'),
 '{"included_count":1,"fixed_count":1,"fixed_minor":"6500000","range_count":0,"range_min_minor":"0","range_max_minor":"0","unknown_count":0}'::jsonb,
 'filtro · Nosotros de Sara es el mismo, sin sus privadas');
select tests.authenticate_as('33333333-3333-4333-8333-333333333333');
select is(public.recurring_expense_total((select m1 from m),'me')::text||public.recurring_expense_total((select m1 from m),'us')::text,
 (select v::text||v::text from k where name='tomas yo'),'privacidad · una tercera cuenta no obtiene nada');

-- =====================================================================================================================
-- Importes como texto de ida y vuelta cerca del tope, también las sumas (ADR-017 [V] 6; ADR-013 §4), y los límites del mes.
-- =====================================================================================================================
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
insert into k select 'Tope diario',public.create_recurring_rule(gen_random_uuid()::text,'expense','me',null,'day',1,(select m2 from m)::text,null,null,
 (select (m3-m2) from m),'{"name":"Tope diario","amount_kind":"fixed","amount_minor":"99999999900","category_id":"home"}');
select pg_temp.rule('Tope rango','expense','me',null,(select m2 from m),15,null,'{"amount_kind":"range","amount_min_minor":"99999999800","amount_max_minor":"99999999900","category_id":"home"}');
select is((pg_temp.occ(pg_temp.rid('Tope diario'),1))->>'amount_minor','99999999900','texto · el importe en el tope vuelve igual');
select is(public.recurring_expense_total((select m2 from m),'me'),jsonb_build_object('included_count',(select m3-m2 from m)+6,'fixed_count',(select m3-m2 from m)+4,
  'fixed_minor',((select m3-m2 from m)*99999999900::numeric+125000000)::text,'range_count',2,'range_min_minor',(99999999800::numeric+5000000)::text,
  'range_max_minor',(99999999900::numeric+9000000)::text,'unknown_count',0),
 'texto · las sumas cerca del tope, exactas como texto (acumulador numeric)');
select is(public.recurring_expense_total((select m1 from m),'me')->>'included_count','6','límites · el día anterior al primero del mes no entra');
select is(public.recurring_expense_total((select m3 from m),'me')->>'fixed_minor','125000000','límites · el día siguiente al último no entra');

-- =====================================================================================================================
-- El contrato de ADR-017 §1 por SQL directo ([V] 5), los casos que 15a no recorre. Como dueño, sobre reglas sin versiones.
-- =====================================================================================================================
reset role;
insert into juntia_data.recurring_rules(id,kind,owner_user_id,goal_id,goal_ack_version,unit,"interval",origin_period_start,start_date,created_by,updated_by) values
 ('15e00001-0000-4000-8000-000000000001','income','11111111-1111-4111-8111-111111111111',null,null,'month',1,(select m0 from m),(select m0 from m),
  '11111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-111111111111'),
 ('15e00001-0000-4000-8000-000000000002','goal_contribution','11111111-1111-4111-8111-111111111111',(select (v->>'id')::uuid from k where name='Moto'),
  (select version from juntia_data.savings_goals where id=(select (v->>'id')::uuid from k where name='Moto')),'month',1,(select m0 from m),(select m0 from m),
  '11111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-111111111111');
create temp table contrato(label text,rule uuid,payload jsonb,code text);
insert into contrato values
 ('ingreso fijo con rango','15e00001-0000-4000-8000-000000000001','{"amount_kind":"range","amount_min_minor":100,"amount_max_minor":200,"income_type":"usual","certainty":"fixed"}','JT407'),
 ('ingreso condicional sin condición','15e00001-0000-4000-8000-000000000001','{"amount_kind":"unknown","income_type":"usual","certainty":"conditional"}','23514'),
 ('condición en un ingreso no condicional','15e00001-0000-4000-8000-000000000001','{"amount_kind":"fixed","amount_minor":100,"income_type":"usual","certainty":"fixed","condition_text":"Si llega"}','23514'),
 ('ingreso sin certeza ni tipo','15e00001-0000-4000-8000-000000000001','{"amount_kind":"fixed","amount_minor":100}','JT407'),
 ('ingreso con tipo y sin certeza','15e00001-0000-4000-8000-000000000001','{"amount_kind":"fixed","amount_minor":100,"income_type":"usual"}','23514'),
 ('importe cero','15e00001-0000-4000-8000-000000000001','{"amount_kind":"fixed","amount_minor":0,"income_type":"usual","certainty":"fixed"}','23514'),
 ('importe negativo','15e00001-0000-4000-8000-000000000001','{"amount_kind":"fixed","amount_minor":-100,"income_type":"usual","certainty":"fixed"}','23514'),
 ('mínimo cero en un rango','15e00001-0000-4000-8000-000000000001','{"amount_kind":"range","amount_min_minor":0,"amount_max_minor":200,"income_type":"usual","certainty":"estimated"}','23514'),
 ('rango sin máximo','15e00001-0000-4000-8000-000000000001','{"amount_kind":"range","amount_min_minor":100,"income_type":"usual","certainty":"estimated"}','23514'),
 ('aporte con rango','15e00001-0000-4000-8000-000000000002','{"amount_kind":"range","amount_min_minor":100,"amount_max_minor":200,"funding_mode":"reserved"}','JT407'),
 ('aporte desconocido','15e00001-0000-4000-8000-000000000002','{"amount_kind":"unknown","funding_mode":"reserved"}','JT407'),
 ('aporte con categoría de gasto','15e00001-0000-4000-8000-000000000002','{"amount_kind":"fixed","amount_minor":100,"funding_mode":"reserved","category_id":"home"}','JT407'),
 ('aporte con tipo de ingreso','15e00001-0000-4000-8000-000000000002','{"amount_kind":"fixed","amount_minor":100,"funding_mode":"reserved","income_type":"usual","certainty":"fixed"}','JT407');
select throws_ok(format($$insert into juntia_data.recurring_rule_versions(rule_id,version_no,effective_from_position,day_from_position,name,amount_kind,amount_minor,
  amount_min_minor,amount_max_minor,income_type,certainty,condition_text,category_id,funding_mode,ref_day,created_by)
  select %L,1,1,1,'Versión',x.amount_kind,x.amount_minor,x.amount_min_minor,x.amount_max_minor,x.income_type,x.certainty,x.condition_text,x.category_id,x.funding_mode,1,
  '11111111-1111-4111-8111-111111111111' from jsonb_populate_record(null::juntia_data.recurring_rule_versions,%L) x$$,c.rule,c.payload),c.code,null,'contrato · se rechaza: '||c.label)
 from contrato c;
select lives_ok($$insert into juntia_data.recurring_rule_versions(rule_id,version_no,effective_from_position,day_from_position,name,amount_kind,income_type,certainty,condition_text,
  ref_day,created_by) values('15e00001-0000-4000-8000-000000000001',1,1,1,'Bono','unknown','extraordinary','conditional','Si se cumple la meta',1,'11111111-1111-4111-8111-111111111111')$$,
 'contrato · contraste: un ingreso condicional desconocido con su condición se admite');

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

select * from finish();
rollback;
