-- 007 · Recurrentes · pgTAP de las escrituras (contracts/ci.md, `15_recurring`).
-- Secciones: «reglas» (T008) e «instancias» (T009). Dataset ficticio de contracts/dataset.md; fechas relativas al día real
-- de la base (regla 12; research R18): la base no sustituye el reloj, así que los casos se construyen alrededor de hoy.
-- Todo corre en esta transacción, que termina en rollback.
begin;
select no_plan();
-- «Hoy» es el día de Bogotá (R18): current_date se evalúa en esa zona, también pasada la medianoche UTC.
set local timezone to 'America/Bogota';

select tests.create_user('11111111-1111-4111-8111-111111111111','sara@seed.test');
select tests.create_user('22222222-2222-4222-8222-222222222222','tomas@seed.test');
select tests.create_user('33333333-3333-4333-8333-333333333333','ana@seed.test');
select tests.seed_couple('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222');
create temp table k(name text primary key, v jsonb);
grant all on k to authenticated;
-- Lectura de una posición, con la precedencia única de recurring_occurrences_between.
create function pg_temp.occ(p_rule uuid,p_pos integer) returns jsonb language sql stable
 return (select to_jsonb(x) from public.recurring_occurrences_between(null,'infinity'::date,'any',p_rule,p_pos) x);
grant execute on function pg_temp.occ(uuid,integer) to authenticated;
create function pg_temp.rid(p_name text) returns uuid language sql stable return (select (v->>'rule_id')::uuid from k where name=p_name);
grant execute on function pg_temp.rid(text) to authenticated;
-- D-3 relativo: mensual con el día de hoy (hasta 28), desde hace tres meses → cuatro posiciones con fecha <= hoy.
create temp table d3 as select least(extract(day from current_date)::integer,28) as ref,
 (make_date(extract(year from current_date)::integer,extract(month from current_date)::integer,least(extract(day from current_date)::integer,28))
  - interval '3 months')::date as start;
grant select on d3 to authenticated;

-- =====================================================================================================================
-- Sección «reglas» (T008).
-- =====================================================================================================================
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
insert into k select 'd3',public.create_recurring_rule('15000000-0000-4000-8000-000000000001','expense','me',null,'month',1,(select start::text from d3),
 jsonb_build_object('ref_day',(select ref from d3)),null,null,'{"name":"Cuota","amount_kind":"fixed","amount_minor":"20000000","category_id":"home"}');
select is((select v->'past_pending_count' from k where name='d3'),'4'::jsonb,'reglas · create · D-3: cuatro posiciones con fecha <= hoy (C-8)');
select is((select v->'version' from k where name='d3'),'1'::jsonb,'reglas · create · devuelve la versión 1');
select is(public.create_recurring_rule('15000000-0000-4000-8000-000000000001','expense','me',null,'month',1,(select start::text from d3),
 jsonb_build_object('ref_day',(select ref from d3)),null,null,'{"name":"Cuota","amount_kind":"fixed","amount_minor":"20000000","category_id":"home"}'),
 (select v from k where name='d3'),'reglas · create · idempotencia: la misma clave devuelve lo mismo');
select is((select count(*) from public.recurring_rules_overview),1::bigint,'reglas · create · idempotencia: no escribe dos veces');
insert into k select 'diaria',public.create_recurring_rule(gen_random_uuid()::text,'expense','me',null,'day',1,((current_date-400)::text),null,null,null,
 '{"name":"Café","amount_kind":"fixed","amount_minor":"500000","category_id":"market"}');
select is((select v->'past_pending_count' from k where name='diaria'),'401'::jsonb,'reglas · create · D-3 diaria: 401 posiciones enumeradas');
select throws_ok($$select public.create_recurring_rule(gen_random_uuid()::text,'income','us',null,'month',1,current_date::text,'{"ref_day":1}',null,null,
 '{"name":"Salario","amount_kind":"fixed","amount_minor":"100000","income_type":"usual","certainty":"fixed"}')$$,'JT407','recurrenceInvalid',
 'reglas · create · un ingreso compartido no existe');
select throws_ok($$select public.create_recurring_rule(gen_random_uuid()::text,'expense','me',null,'month',1,current_date::text,'{"ref_day":1}',null,null,
 '{"name":"X","amount_kind":"fixed","amount_minor":"100000","category_id":"health","context":"us"}')$$,'JT407','recurrenceInvalid',
 'reglas · create · un campo de fuera en la versión');
-- Aporte: meta activa bajo bloqueo y ancla en el insert.
insert into k select 'moto',public.create_goal(gen_random_uuid()::text,'me','Moto','vehicle','500000000',null);
select is((public.update_goal(gen_random_uuid()::text,(select (v->>'id')::uuid from k where name='moto'),1,'Moto','vehicle','550000000',null))->>'version','2',
 'reglas · la meta pasa a la versión 2');
insert into k select 'aporte',public.create_recurring_rule(gen_random_uuid()::text,'goal_contribution','me',(select (v->>'id')::uuid from k where name='moto'),
 'month',1,((current_date+3)::text),'{"ref_day":10}',null,null,'{"name":"Ahorro moto","amount_kind":"fixed","amount_minor":"20000000","funding_mode":"reserved"}');
reset role;
select is((select goal_ack_version from juntia_data.recurring_rules where id=pg_temp.rid('aporte')),2,'reglas · create · aporte: el ancla nace en la versión de la meta');
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
insert into k select 'casa',public.create_goal(gen_random_uuid()::text,'me','Casa','home','900000000',null);
select is((public.complete_goal(gen_random_uuid()::text,(select (v->>'id')::uuid from k where name='casa'),1))->>'status','completed','reglas · la meta Casa queda lograda');
select throws_ok(format($$select public.create_recurring_rule(gen_random_uuid()::text,'goal_contribution','me',%L,'month',1,current_date::text,'{"ref_day":10}',null,null,
 '{"name":"Ahorro","amount_kind":"fixed","amount_minor":"100000","funding_mode":"reserved"}')$$,(select v->>'id' from k where name='casa')),'JT202','goalNotOpen',
 'reglas · create · aporte a una meta no activa: goalNotOpen');

-- update_recurring_rule: nueva versión desde c + 1; versionConflict; N y fecha nunca por debajo de c.
select throws_ok($$select public.update_recurring_rule(gen_random_uuid()::text,pg_temp.rid('d3'),9,'{"amount_minor":"25000000"}')$$,'JT011','versionConflict',
 'reglas · update · versionConflict');
insert into k select 'd3_u',public.update_recurring_rule(gen_random_uuid()::text,pg_temp.rid('d3'),1,'{"amount_minor":"25000000"}');
select is((select v->>'cut' from k where name='d3_u'),'4','reglas · update · el corte c es la última posición con fecha <= hoy');
select is((pg_temp.occ(pg_temp.rid('d3'),4))->>'amount_minor','20000000','reglas · update · la posición c conserva la versión 1');
select is((pg_temp.occ(pg_temp.rid('d3'),5))->>'amount_minor','25000000','reglas · update · c + 1 toma la versión nueva');
select is((pg_temp.occ(pg_temp.rid('d3'),5))->>'version_no','2','reglas · update · c + 1 en la versión 2');
select throws_ok($$select public.update_recurring_rule(gen_random_uuid()::text,pg_temp.rid('d3'),2,'{"occurrence_count":3}')$$,'JT407','recurrenceInvalid',
 'reglas · update · N por debajo de c: rechazado');
select throws_ok(format($$select public.update_recurring_rule(gen_random_uuid()::text,pg_temp.rid('d3'),2,'{"end_date":"%s"}')$$,(select start+1 from d3)),'JT407',
 'recurrenceInvalid','reglas · update · fecha final por debajo de c: rechazado');
-- Regla del periodo en curso: mensual del día 28 que pasa al día 1.
insert into k select 'p28',public.create_recurring_rule(gen_random_uuid()::text,'expense','me',null,'month',1,((current_date-70)::text),'{"ref_day":28}',null,null,
 '{"name":"Seguro","amount_kind":"fixed","amount_minor":"300000","category_id":"health"}');
insert into k select 'p28_u',public.update_recurring_rule(gen_random_uuid()::text,pg_temp.rid('p28'),1,'{"day":{"ref_day":1}}');
reset role;
select is((select day_from_position-effective_from_position from juntia_data.recurring_rule_versions where rule_id=pg_temp.rid('p28') and version_no=2),
 case when extract(day from current_date)<28 then 1 else 0 end,
 'reglas · update · regla del periodo en curso: si c + 1 con el día nuevo ya pasó, el día rige desde c + 2');
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
-- Termina sola si ya se cumplió: N = c.
insert into k select 'n4',public.update_recurring_rule(gen_random_uuid()::text,pg_temp.rid('d3'),2,'{"occurrence_count":4}');
select is((select state from public.recurring_rules_overview where id=pg_temp.rid('d3')),'ended_auto','reglas · update · N = c: la regla termina sola');
select throws_ok($$select public.update_recurring_rule(gen_random_uuid()::text,pg_temp.rid('d3'),3,'{"name":"Otra"}')$$,'JT406','recurrenceNotEditable',
 'reglas · update · una regla terminada no se edita');

-- pause y resume.
select throws_ok($$select public.pause_recurring_rule(gen_random_uuid()::text,pg_temp.rid('p28'),1)$$,'JT011','versionConflict','reglas · pause · versionConflict');
select is((public.pause_recurring_rule(gen_random_uuid()::text,pg_temp.rid('p28'),2))->>'state','paused','reglas · pause · en pausa');
select throws_ok($$select public.pause_recurring_rule(gen_random_uuid()::text,pg_temp.rid('p28'),3)$$,'JT406','recurrenceNotEditable','reglas · pause · ya en pausa');
select is((public.resume_recurring_rule(gen_random_uuid()::text,pg_temp.rid('p28'),3))->>'state','active','reglas · resume · activa');
select throws_ok($$select public.resume_recurring_rule(gen_random_uuid()::text,pg_temp.rid('p28'),4)$$,'JT406','recurrenceNotEditable','reglas · resume · sin pausa');

-- end y delete con la lista de cancelaciones (ADR-016 P6).
insert into k select 'gym',public.create_recurring_rule(gen_random_uuid()::text,'expense','me',null,'month',1,((current_date-95)::text),'{"ref_day":5}',null,null,
 '{"name":"Gimnasio","amount_kind":"fixed","amount_minor":"12000000","category_id":"health"}');
insert into k select 'gym_c',public.confirm_expense_occurrence(gen_random_uuid()::text,pg_temp.rid('gym'),1,((pg_temp.occ(pg_temp.rid('gym'),1))->>'planned_date')::date,1,
 (pg_temp.occ(pg_temp.rid('gym'),1))->>'planned_date',null);
insert into k select 'gym_prev',public.recurring_end_preview(pg_temp.rid('gym'),'end');
select is((select jsonb_array_length(v->'expected') from k where name='gym_prev'),(select count(*)::integer from public.recurring_occurrences_between(null,current_date,'me',pg_temp.rid('gym')) x
 where x.state='pending'),'reglas · end · la vista previa lista las pendientes que se cancelan');
select throws_ok($$select public.end_recurring_rule(gen_random_uuid()::text,pg_temp.rid('gym'),1,(select (v->'expected')-0 from k where name='gym_prev'))$$,'JT402',
 'occurrenceChanged','reglas · end · lista con un elemento de menos: occurrenceChanged');
select throws_ok($$select public.end_recurring_rule(gen_random_uuid()::text,pg_temp.rid('gym'),1,
 (select v->'expected'||jsonb_build_array(jsonb_build_object('position',99,'planned_date','2026-01-01','version_no',1)) from k where name='gym_prev'))$$,'JT402',
 'occurrenceChanged','reglas · end · lista con un elemento de más: occurrenceChanged');
select throws_ok($$select public.end_recurring_rule(gen_random_uuid()::text,pg_temp.rid('gym'),9,(select v->'expected' from k where name='gym_prev'))$$,'JT011',
 'versionConflict','reglas · end · versionConflict');
insert into k select 'gym_end',public.end_recurring_rule('15000000-0000-4000-8000-000000000002',pg_temp.rid('gym'),1,(select v->'expected' from k where name='gym_prev'));
select is((select v->>'disposition' from k where name='gym_end'),'ended','reglas · end · con historia: terminada');
select is((select count(*) from public.recurring_occurrences_between(null,current_date,'me',pg_temp.rid('gym')) x where x.state='cancelled'),
 (select jsonb_array_length(v->'expected')::bigint from k where name='gym_prev'),'reglas · end · cancela exactamente la lista');
select is(public.end_recurring_rule('15000000-0000-4000-8000-000000000002',pg_temp.rid('gym'),1,(select v->'expected' from k where name='gym_prev')),
 (select v from k where name='gym_end'),'reglas · end · idempotencia');
-- delete sin historia borra; con historia archiva y cancela la lista.
insert into k select 'del1',public.create_recurring_rule(gen_random_uuid()::text,'expense','me',null,'month',1,((current_date+10)::text),'{"ref_day":3}',null,null,
 '{"name":"Revista","amount_kind":"fixed","amount_minor":"2000000","category_id":"entertainment"}');
select is((public.delete_recurring_rule(gen_random_uuid()::text,pg_temp.rid('del1'),1,'[]'))->>'disposition','deleted','reglas · delete · sin historia: borrada');
select is((select count(*) from public.recurring_rules_overview where id=pg_temp.rid('del1')),0::bigint,'reglas · delete · ya no existe');
insert into k select 'del2',public.create_recurring_rule(gen_random_uuid()::text,'expense','me',null,'month',1,((current_date-65)::text),'{"ref_day":2}',null,null,
 '{"name":"Lavandería","amount_kind":"fixed","amount_minor":"3000000","category_id":"home"}');
insert into k select 'del2_s',public.skip_occurrence(gen_random_uuid()::text,pg_temp.rid('del2'),1,((pg_temp.occ(pg_temp.rid('del2'),1))->>'planned_date')::date,1);
insert into k select 'del2_d',public.delete_recurring_rule(gen_random_uuid()::text,pg_temp.rid('del2'),1,public.recurring_end_preview(pg_temp.rid('del2'),'delete')->'expected');
select is((select v->>'disposition' from k where name='del2_d'),'archived','reglas · delete · con historia: archivada');
select is((select state from public.recurring_rules_overview where id=pg_temp.rid('del2')),'archived','reglas · delete · el estado derivado es archivada');
select is((pg_temp.occ(pg_temp.rid('del2'),1))->>'state','skipped','reglas · delete · la omitida sigue omitida');
select is((pg_temp.occ(pg_temp.rid('del2'),2))->>'state','cancelled','reglas · delete · la pendiente queda cancelada');

-- change_recurring_frequency (R19).
insert into k select 'cf0',public.create_recurring_rule(gen_random_uuid()::text,'expense','me',null,'month',1,((current_date+15)::text),'{"ref_day":20}',null,null,
 '{"name":"Clases","amount_kind":"fixed","amount_minor":"8000000","category_id":"other"}');
insert into k select 'cf0_c',public.change_recurring_frequency(gen_random_uuid()::text,pg_temp.rid('cf0'),1,'[]',jsonb_build_object('unit','week','interval',1,
 'start_date',(current_date+15)::text,'day','{"weekday":2}'::jsonb,'version','{"name":"Clases","amount_kind":"fixed","amount_minor":"2000000","category_id":"other"}'::jsonb));
select is((select v->>'disposition' from k where name='cf0_c'),'deleted','reglas · cambio de frecuencia · c = 0: la regla anterior se borra');
select ok((select (v->>'new_rule_id') is not null from k where name='cf0_c'),'reglas · cambio de frecuencia · c = 0: nace la sucesora');
-- N′ = 0 exige las tres posiciones (día 1) <= hoy: desde hace 100 días, la primera cae a lo sumo en hoy − 70 y la tercera
-- en hoy − 8, sea cual sea el día del mes (con hoy − 70, del día ~11 en adelante la tercera quedaba futura y N′ era 1).
insert into k select 'cfn',public.create_recurring_rule(gen_random_uuid()::text,'expense','me',null,'month',1,((current_date-100)::text),'{"ref_day":1}',null,3,
 '{"name":"Curso","amount_kind":"fixed","amount_minor":"5000000","category_id":"other"}');
select is((public.recurring_end_preview(pg_temp.rid('cfn'),'change',jsonb_build_object('unit','week','interval',1,'start_date',(current_date+3)::text,
 'day','{"weekday":2}'::jsonb,'version','{"name":"Curso","amount_kind":"fixed","amount_minor":"5000000","category_id":"other"}'::jsonb)))->>'n_prime','0',
 'reglas · cambio de frecuencia · montaje: las tres posiciones ya pasaron (N′ = 0)');
select throws_ok($$select public.change_recurring_frequency(gen_random_uuid()::text,pg_temp.rid('cfn'),1,public.recurring_end_preview(pg_temp.rid('cfn'),'change',
 jsonb_build_object('unit','week','interval',1,'start_date',(current_date+3)::text,'day','{"weekday":2}'::jsonb,'version',
 '{"name":"Curso","amount_kind":"fixed","amount_minor":"5000000","category_id":"other"}'::jsonb))->'expected',
 jsonb_build_object('unit','week','interval',1,'start_date',(current_date+3)::text,'day','{"weekday":2}'::jsonb,'version',
 '{"name":"Curso","amount_kind":"fixed","amount_minor":"5000000","category_id":"other"}'::jsonb))$$,'JT408','frequencyChangeEmpty',
 'reglas · cambio de frecuencia · N′ = 0 sin permiso: frequencyChangeEmpty');
insert into k select 'cfn_c',public.change_recurring_frequency(gen_random_uuid()::text,pg_temp.rid('cfn'),1,public.recurring_end_preview(pg_temp.rid('cfn'),'change',
 jsonb_build_object('unit','week','interval',1,'start_date',(current_date+3)::text,'day','{"weekday":2}'::jsonb,'version',
 '{"name":"Curso","amount_kind":"fixed","amount_minor":"5000000","category_id":"other"}'::jsonb))->'expected',
 jsonb_build_object('unit','week','interval',1,'start_date',(current_date+3)::text,'day','{"weekday":2}'::jsonb,'version',
 '{"name":"Curso","amount_kind":"fixed","amount_minor":"5000000","category_id":"other"}'::jsonb),true);
select ok((select v->>'new_rule_id' is null from k where name='cfn_c'),'reglas · cambio de frecuencia · N′ = 0 con p_allow_no_successor: sin sucesora');
reset role;

-- Auditoría: recurring_rule / …, visible para la dueña en lo privado, sin poder editarse ni borrarse.
select is((select jsonb_agg(distinct action order by action) from juntia_data.audit_events where entity_type='recurring_rule'),
 '["archive","create","delete","end","pause","resume","update"]'::jsonb,'reglas · auditoría · las acciones de la regla');
select is((select count(*) from juntia_data.audit_events e join juntia_data.recurring_rules r on r.id=e.entity_id where e.entity_type='recurring_rule'
 and r.owner_user_id is not null and e.visible_to_user_id is distinct from r.owner_user_id),0::bigint,'reglas · auditoría · en lo privado, visible solo para la dueña');
-- pgTAP vive en extensions: juntia_writer necesita usage para llamar a sus funciones; se revoca enseguida.
grant usage on schema extensions to juntia_writer;
set local "request.jwt.claims" = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}';
set local role juntia_writer;
select throws_ok($$update juntia_data.audit_events set action=action where entity_type='recurring_rule'$$,'42501',null,'reglas · auditoría · no se edita');
select throws_ok($$delete from juntia_data.audit_events where entity_type='recurring_rule'$$,'42501',null,'reglas · auditoría · no se borra');
reset role;
revoke usage on schema extensions from juntia_writer;

-- =====================================================================================================================
-- Sección «instancias» (T009).
-- =====================================================================================================================
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
-- Arriendo (D-1): privado, mensual día 1, desde hace tres meses: pendientes en el pasado y previstas después.
insert into k select 'arr',public.create_recurring_rule(gen_random_uuid()::text,'expense','me',null,'month',1,((current_date-80)::text),'{"ref_day":1}',null,null,
 '{"name":"Arriendo","amount_kind":"fixed","amount_minor":"180000000","category_id":"home"}');
create temp table arr as select x.position,x.planned_date,x.version_no,x.state from public.recurring_occurrences_between(null,current_date+70,'me',pg_temp.rid('arr')) x;
select ok((select count(*) from arr where state='pending')>=2 and (select count(*) from arr where state='forecast')>=1,'instancias · montaje · pendientes y previstas');
-- Precondición (R7).
select throws_ok($$select public.confirm_expense_occurrence(gen_random_uuid()::text,pg_temp.rid('arr'),1,(select planned_date+1 from arr where position=1),1,
 current_date::text,null)$$,'JT402','occurrenceChanged','instancias · confirmar · fecha prevista distinta: occurrenceChanged');
select throws_ok($$select public.confirm_expense_occurrence(gen_random_uuid()::text,pg_temp.rid('arr'),1,(select planned_date from arr where position=1),2,
 current_date::text,null)$$,'JT402','occurrenceChanged','instancias · confirmar · versión distinta: occurrenceChanged');
-- Fecha efectiva futura: antes de la interior, sin escribir nada.
select throws_ok($$select public.confirm_expense_occurrence(gen_random_uuid()::text,pg_temp.rid('arr'),1,(select planned_date from arr where position=1),1,
 (current_date+1)::text,null)$$,'JT411','occurrenceDateInFuture','instancias · confirmar · fecha efectiva futura: occurrenceDateInFuture');
-- Lista blanca del borrador.
select throws_ok(format($$select public.confirm_expense_occurrence(gen_random_uuid()::text,pg_temp.rid('arr'),1,(select planned_date from arr where position=1),1,
 current_date::text,'{"amount_minor":"180000000","%s":"x"}')$$,f),'JT407','recurrenceInvalid','instancias · confirmar · borrador con '||f||': recurrenceInvalid')
 from unnest(array['context','type','planned_date','transaction_date','payer_user_id']) f;
-- Toque único.
insert into k select 'arr1',public.confirm_expense_occurrence('15000000-0000-4000-8000-000000000003',pg_temp.rid('arr'),1,(select planned_date from arr where position=1),1,
 (select planned_date::text from arr where position=1),null);
select is((select v->>'state' from k where name='arr1'),'confirmed','instancias · toque único · gasto fijo sin sugerencias: confirmada');
select is(public.confirm_expense_occurrence('15000000-0000-4000-8000-000000000003',pg_temp.rid('arr'),1,(select planned_date from arr where position=1),1,
 (select planned_date::text from arr where position=1),null),(select v from k where name='arr1'),'instancias · toque único · idempotencia');
select throws_ok($$select public.confirm_expense_occurrence(gen_random_uuid()::text,pg_temp.rid('arr'),1,(select planned_date from arr where position=1),1,
 current_date::text,null)$$,'JT403','occurrenceAlreadyResolved','instancias · confirmar · ya confirmada: occurrenceAlreadyResolved');
-- Una sugerencia compatible por resolver impide el toque único; con borrador, crear se acepta (F141-25).
insert into k select 'tx_arr',public.create_transaction(gen_random_uuid()::text,'expense','180000000','home',(select planned_date::text from arr where position=2),null);
select ok((select count(*) from public.recurring_link_suggestions(pg_temp.rid('arr'),2))>=1,'instancias · sugerencias · el gasto manual aparece como sugerencia');
select throws_ok($$select public.confirm_expense_occurrence(gen_random_uuid()::text,pg_temp.rid('arr'),2,(select planned_date from arr where position=2),1,
 (select planned_date::text from arr where position=2),null)$$,'JT404','occurrenceNotEligible','instancias · toque único · con una sugerencia por resolver: occurrenceNotEligible');
select is((public.confirm_expense_occurrence(gen_random_uuid()::text,pg_temp.rid('arr'),2,(select planned_date from arr where position=2),1,
 (select planned_date::text from arr where position=2),'{"amount_minor":"181000000"}'))->>'state','confirmed','instancias · con borrador se acepta aunque haya sugerencias');
-- Vincular: filtro duro de §7.4, sin decir por qué.
insert into k select 'tx_inc',public.create_transaction(gen_random_uuid()::text,'income','180000000','income',current_date::text,null);
select tests.authenticate_as('22222222-2222-4222-8222-222222222222');
insert into k select 'tx_tomas',public.create_transaction(gen_random_uuid()::text,'expense','180000000','home',current_date::text,null);
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
select throws_ok($$select public.link_occurrence(gen_random_uuid()::text,pg_temp.rid('arr'),3,(select planned_date from arr where position=3),1,
 (select (v->>'id')::uuid from k where name='tx_inc'),null)$$,'JT405','linkNotAllowed','instancias · vincular · otro tipo: linkNotAllowed');
select throws_ok($$select public.link_occurrence(gen_random_uuid()::text,pg_temp.rid('arr'),3,(select planned_date from arr where position=3),1,
 (select (v->>'id')::uuid from k where name='tx_tomas'),null)$$,'JT405','linkNotAllowed','instancias · vincular · un gasto de otra persona: linkNotAllowed (igual que uno inexistente)');
select throws_ok($$select public.link_occurrence(gen_random_uuid()::text,pg_temp.rid('arr'),3,(select planned_date from arr where position=3),1,
 gen_random_uuid(),null)$$,'JT405','linkNotAllowed','instancias · vincular · inexistente: linkNotAllowed');
select throws_ok($$select public.link_occurrence(gen_random_uuid()::text,pg_temp.rid('arr'),3,(select planned_date from arr where position=3),1,
 (select (v->'movement'->>'transaction_id')::uuid from k where name='arr1'),null)$$,'JT405','linkNotAllowed','instancias · vincular · un movimiento ya vinculado: linkNotAllowed');
insert into k select 'tx_arr3',public.create_transaction(gen_random_uuid()::text,'expense','180000000','home',current_date::text,null);
select is((public.link_occurrence(gen_random_uuid()::text,pg_temp.rid('arr'),3,(select planned_date from arr where position=3),1,
 (select (v->>'id')::uuid from k where name='tx_arr3'),null))->>'state','confirmed','instancias · vincular · gasto propio compatible: confirmada');
-- Reabierta (D1): anular el movimiento la reabre; confirmar de nuevo sustituye el vínculo vigente (superseded_at).
select is((public.void_transaction(gen_random_uuid()::text,(select (v->>'id')::uuid from k where name='tx_arr3'),1,'delete'))->>'status','voided','instancias · D1 · se anula el gasto');
select is((pg_temp.occ(pg_temp.rid('arr'),3))->>'state','pending','instancias · D1 · vuelve a por confirmar');
select is((pg_temp.occ(pg_temp.rid('arr'),3))->>'reopened','true','instancias · D1 · marcada como reabierta');
select is((public.confirm_expense_occurrence(gen_random_uuid()::text,pg_temp.rid('arr'),3,(select planned_date from arr where position=3),1,current_date::text,null))->>'state',
 'confirmed','instancias · D1 · se confirma otra vez');
reset role;
select is((select jsonb_agg(jsonb_build_array(l.mode,l.superseded_at is not null) order by l.created_at) from juntia_data.recurring_occurrence_links l
 join juntia_data.recurring_occurrences o on o.id=l.occurrence_id where o.rule_id=pg_temp.rid('arr') and o.position=3),'[["linked",true],["created",false]]'::jsonb,
 'instancias · D1 · el vínculo anterior se conserva con superseded_at y el nuevo es el vigente');
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
-- Omitir (también por adelantado) y deshacer.
select is((public.skip_occurrence(gen_random_uuid()::text,pg_temp.rid('arr'),(select max(position) from arr),(select max(planned_date) from arr),1))->>'state','skipped',
 'instancias · omitir · por adelantado');
select throws_ok($$select public.skip_occurrence(gen_random_uuid()::text,pg_temp.rid('arr'),(select max(position) from arr),(select max(planned_date) from arr),1)$$,
 'JT404','occurrenceNotEligible','instancias · omitir · ya omitida');
select is((public.unskip_occurrence(gen_random_uuid()::text,pg_temp.rid('arr'),(select max(position) from arr),(select max(planned_date) from arr),1))->>'state','forecast',
 'instancias · deshacer · una prevista vuelve a prevista');
select throws_ok($$select public.unskip_occurrence(gen_random_uuid()::text,pg_temp.rid('arr'),(select max(position) from arr),(select max(planned_date) from arr),1)$$,
 'JT404','occurrenceNotEligible','instancias · deshacer · sin omisión');
reset role;
select ok((select unskipped_at is not null and unskipped_by='11111111-1111-4111-8111-111111111111' from juntia_data.recurring_occurrences
 where rule_id=pg_temp.rid('arr') and position=(select max(position) from arr)),'instancias · deshacer · escribe unskipped_at y unskipped_by (D7)');

-- P7 (a) con D-7: omitir (versión 1, $100.000), deshacer, editar al día 20 ($150.000) y confirmar → fecha y versión fijadas.
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
insert into k select 'd7',public.create_recurring_rule(gen_random_uuid()::text,'expense','me',null,'month',1,((current_date+5)::text),
 jsonb_build_object('ref_day',least(extract(day from current_date+5)::integer,28)),null,null,
 '{"name":"Suscripción","amount_kind":"fixed","amount_minor":"10000000","category_id":"entertainment"}');
create temp table d7 as select x.planned_date,x.version_no from public.recurring_occurrences_between(null,'infinity'::date,'any',pg_temp.rid('d7'),1) x;
select is((public.skip_occurrence(gen_random_uuid()::text,pg_temp.rid('d7'),1,(select planned_date from d7),1))->>'state','skipped','P7 (a) · omitir la posición 1');
select is((public.unskip_occurrence(gen_random_uuid()::text,pg_temp.rid('d7'),1,(select planned_date from d7),1))->>'state','forecast','P7 (a) · deshacer');
select is((public.update_recurring_rule(gen_random_uuid()::text,pg_temp.rid('d7'),1,'{"day":{"ref_day":20},"amount_minor":"15000000"}'))->>'version_no','2',
 'P7 (a) · editar al día 20 con $150.000');
select is((pg_temp.occ(pg_temp.rid('d7'),1))->>'planned_date',(select planned_date::text from d7),'P7 (a) · la posición 1 conserva su fecha fijada');
select is((pg_temp.occ(pg_temp.rid('d7'),1))->>'amount_minor','10000000','P7 (a) · y su versión 1 ($100.000)');
select is((public.confirm_expense_occurrence(gen_random_uuid()::text,pg_temp.rid('d7'),1,(select planned_date from d7),1,current_date::text,null))->>'state','confirmed',
 'P7 (a) · confirmar con la versión fijada');
reset role;
select is((select t.amount_minor::text||'/'||o.planned_date::text||'/'||o.rule_version_no from juntia_data.recurring_occurrences o
 join juntia_data.recurring_occurrence_links l on l.occurrence_id=o.id and l.superseded_at is null join juntia_data.transactions t on t.id=l.transaction_id
 where o.rule_id=pg_temp.rid('d7') and o.position=1),'10000000/'||(select planned_date::text from d7)||'/1','P7 (a) · el gasto es de $100.000 con la fecha y la versión fijadas');

-- §6.4 A–D y los cuatro casos de §5 (P8).
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
-- Regla semanal desde hace 6 semanas: posiciones 1..7 pasadas o de hoy.
insert into k select 'w',public.create_recurring_rule(gen_random_uuid()::text,'expense','me',null,'week',1,((current_date-42)::text),
 jsonb_build_object('weekday',extract(isodow from current_date)::integer),null,null,'{"name":"Mercado","amount_kind":"fixed","amount_minor":"5000000","category_id":"market"}');
create temp table w as select x.position,x.planned_date from public.recurring_occurrences_between(null,current_date+60,'me',pg_temp.rid('w')) x;
-- Caso: omitida por adelantado (posición 9, futura) y confirmada por adelantado (posición 8, futura).
select is((public.skip_occurrence(gen_random_uuid()::text,pg_temp.rid('w'),9,(select planned_date from w where position=9),1))->>'state','skipped','§5 · omitida por adelantado');
select is((public.confirm_expense_occurrence(gen_random_uuid()::text,pg_temp.rid('w'),8,(select planned_date from w where position=8),1,current_date::text,null))->>'state',
 'confirmed','§5 · confirmada por adelantado');
-- Omisión deshecha sin hechos vigentes (posición 10, futura).
select is((public.skip_occurrence(gen_random_uuid()::text,pg_temp.rid('w'),10,(select planned_date from w where position=10),1))->>'state','skipped','§5 · omitir la 10');
select is((public.unskip_occurrence(gen_random_uuid()::text,pg_temp.rid('w'),10,(select planned_date from w where position=10),1))->>'state','forecast','§5 · deshacer la 10');
-- Pendiente por D1: la posición 7 (hoy) se confirma y se anula su gasto.
insert into k select 'w7',public.confirm_expense_occurrence(gen_random_uuid()::text,pg_temp.rid('w'),7,(select planned_date from w where position=7),1,current_date::text,null);
select is((public.void_transaction(gen_random_uuid()::text,(select (v->'movement'->>'transaction_id')::uuid from k where name='w7'),1,'delete'))->>'status','voided','§5 · anular la 7');
-- La pausa empieza hoy y cubre las fechas futuras.
select is((public.pause_recurring_rule(gen_random_uuid()::text,pg_temp.rid('w'),1))->>'state','paused','§5 · pausa desde hoy');
select is((pg_temp.occ(pg_temp.rid('w'),9))->>'state','skipped','§5 · omitida por adelantado: sigue omitida, no consumida');
select is((pg_temp.occ(pg_temp.rid('w'),8))->>'state','confirmed','§5 · confirmada por adelantado: sigue confirmada');
select is((pg_temp.occ(pg_temp.rid('w'),10))->>'state','consumed','§5 · omisión deshecha sin hechos vigentes: queda consumida');
select is((pg_temp.occ(pg_temp.rid('w'),7))->>'state','pending','§5 · pendiente por D1: sigue pendiente aunque la regla esté pausada');
select is((pg_temp.occ(pg_temp.rid('w'),11))->>'state','consumed','§5 · una prevista sin hechos dentro de la pausa: consumida');
-- La pendiente por D1 se resuelve con la regla en pausa (§6.6).
select is((public.skip_occurrence(gen_random_uuid()::text,pg_temp.rid('w'),7,(select planned_date from w where position=7),1))->>'state','skipped','§5 · la pendiente por D1 se omite en pausa');
-- §6.4 caso A, deshacer con la fecha en una pausa: no reversible.
select throws_ok($$select public.unskip_occurrence(gen_random_uuid()::text,pg_temp.rid('w'),9,(select planned_date from w where position=9),1)$$,'JT410','skipNotReversible',
 '§6.4 · deshacer una omisión cuya fecha cae en una pausa: skipNotReversible');
-- Caso A (dos pausas): reanudar y volver a pausar no cambia los hechos.
select is((public.resume_recurring_rule(gen_random_uuid()::text,pg_temp.rid('w'),2))->>'state','active','§6.4 A · reanudar');
select is((public.pause_recurring_rule(gen_random_uuid()::text,pg_temp.rid('w'),3))->>'state','paused','§6.4 A · segunda pausa');
select is((select jsonb_agg(x.state order by x.position) from public.recurring_occurrences_between(null,current_date+60,'me',pg_temp.rid('w')) x where x.position between 7 and 9),
 '["skipped","confirmed","skipped"]'::jsonb,'§6.4 A · con dos pausas, los hechos no cambian');
select is((public.resume_recurring_rule(gen_random_uuid()::text,pg_temp.rid('w'),4))->>'state','active','§6.4 A · reanudar otra vez');
-- Caso D: omisión de la última posición de una regla con N.
insert into k select 'n2',public.create_recurring_rule(gen_random_uuid()::text,'expense','me',null,'week',1,((current_date-7)::text),
 jsonb_build_object('weekday',extract(isodow from current_date)::integer),null,2,'{"name":"Taller","amount_kind":"fixed","amount_minor":"1000000","category_id":"other"}');
select is((public.skip_occurrence(gen_random_uuid()::text,pg_temp.rid('n2'),2,current_date,1))->>'state','skipped','§6.4 D · omitir la última posición');
select is((select state from public.recurring_rules_overview where id=pg_temp.rid('n2')),'ended_auto','§6.4 D · la regla termina sola');
select is((public.unskip_occurrence(gen_random_uuid()::text,pg_temp.rid('n2'),2,current_date,1))->>'state','pending','§6.4 D · deshacer devuelve la última a por confirmar');
-- Caso B: terminación automática durante una pausa: las posiciones sin hechos después del fin no existen.
select is((public.update_recurring_rule(gen_random_uuid()::text,pg_temp.rid('w'),5,jsonb_build_object('occurrence_count',9)))->>'version','6',
 '§6.4 B · N = 9 (la omitida es un hecho: N no baja de ella), durante la pausa');
select is((pg_temp.occ(pg_temp.rid('w'),10))->>'state','outside','§6.4 B · la omisión deshecha fuera del calendario no existe');
select is((pg_temp.occ(pg_temp.rid('w'),9))->>'state','skipped','§6.4 B · la omitida sigue omitida aunque quede fuera');
select is((pg_temp.occ(pg_temp.rid('w'),8))->>'state','confirmed','§6.4 B · la confirmada sigue confirmada');

-- Ingreso: toque único solo con certeza fija y el importe mostrado igual al de la versión.
-- La pendiente elegida no puede tener sugerencias (el toque único las rechaza, ADR-016 §7.2): tx_inc es un ingreso de hoy y
-- la ventana quincenal es ±7 días. Desde hace 40 días, la primera pendiente cae a lo sumo en hoy − 24 (los días 15 y 30
-- distan 16 como mucho), lejos de hoy. Con hoy − 20 caía a veces a 4–7 días de hoy (p. ej., el 6 de diciembre: el 30 de
-- noviembre) y la confirmación abortaba el archivo con occurrenceNotEligible.
insert into k select 'sal',public.create_recurring_rule(gen_random_uuid()::text,'income','me',null,'semimonth',1,((current_date-40)::text),'{"semimonth_days":[15,30]}',null,null,
 '{"name":"Salario","amount_kind":"fixed","amount_minor":"400000000","income_type":"usual","certainty":"fixed"}');
create temp table sal as select x.position,x.planned_date from public.recurring_occurrences_between(null,current_date,'me',pg_temp.rid('sal')) x where x.state='pending' order by x.planned_date limit 1;
select is((select count(*) from public.recurring_link_suggestions(pg_temp.rid('sal'),(select position from sal))),0::bigint,
 'instancias · ingreso · montaje: la pendiente elegida no tiene sugerencias');
select throws_ok($$select public.confirm_income_occurrence(gen_random_uuid()::text,pg_temp.rid('sal'),(select position from sal),(select planned_date from sal),1,
 current_date::text,null,'390000000')$$,'JT402','occurrenceChanged','instancias · ingreso · toque único con otro importe mostrado: occurrenceChanged');
select is((public.confirm_income_occurrence(gen_random_uuid()::text,pg_temp.rid('sal'),(select position from sal),(select planned_date from sal),1,
 current_date::text,null,'400000000'))->>'state','confirmed','instancias · ingreso · toque único con certeza fija e importe igual');
insert into k select 'clases',public.create_recurring_rule(gen_random_uuid()::text,'income','me',null,'week',1,((current_date-10)::text),
 jsonb_build_object('weekday',extract(isodow from current_date-3)::integer),null,null,
 '{"name":"Clases particulares","amount_kind":"range","amount_min_minor":"10000000","amount_max_minor":"15000000","income_type":"usual","certainty":"estimated"}');
create temp table cl as select x.position,x.planned_date from public.recurring_occurrences_between(null,current_date,'me',pg_temp.rid('clases')) x where x.state='pending' order by x.planned_date limit 1;
select throws_ok($$select public.confirm_income_occurrence(gen_random_uuid()::text,pg_temp.rid('clases'),(select position from cl),(select planned_date from cl),1,
 current_date::text,null,null)$$,'JT404','occurrenceNotEligible','instancias · ingreso · estimado sin borrador: occurrenceNotEligible');
select is((public.confirm_income_occurrence(gen_random_uuid()::text,pg_temp.rid('clases'),(select position from cl),(select planned_date from cl),1,
 current_date::text,'{"amount_minor":"12000000"}',null))->>'state','confirmed','instancias · ingreso · estimado con borrador');

-- Aporte: solo la dueña; meta activa bajo bloqueo; vínculo histórico a una meta inactiva (ADR-018 §6).
insert into k select 'viaje',public.create_goal(gen_random_uuid()::text,'me','Viaje','travel','900000000',null);
-- La posición 1 es hoy, también los días 29 a 31 (ref_day sin tope en 28): si fuera futura, la pausa derivada de lograr la
-- meta hoy la consumiría y el vínculo histórico de abajo abortaría el archivo con occurrenceNotEligible.
insert into k select 'ap',public.create_recurring_rule(gen_random_uuid()::text,'goal_contribution','me',(select (v->>'id')::uuid from k where name='viaje'),'month',1,
 current_date::text,jsonb_build_object('ref_day',extract(day from current_date)::integer),null,null,
 '{"name":"Ahorro viaje","amount_kind":"fixed","amount_minor":"30000000","funding_mode":"reserved"}');
create temp table ap as select x.position,x.planned_date from public.recurring_occurrences_between(null,'infinity'::date,'any',pg_temp.rid('ap'),1) x;
select is((select planned_date from ap),current_date,'instancias · aporte · montaje: la posición 1 es hoy');
select throws_ok($$select public.confirm_contribution_occurrence(gen_random_uuid()::text,pg_temp.rid('ap'),1,(select planned_date from ap),1,current_date::text,
 '{"funding_mode":"reserved","goal_id":"x"}')$$,'JT407','recurrenceInvalid','instancias · aporte · la meta en el borrador: recurrenceInvalid');
select tests.authenticate_as('22222222-2222-4222-8222-222222222222');
select throws_ok($$select public.confirm_contribution_occurrence(gen_random_uuid()::text,pg_temp.rid('ap'),1,(select planned_date from ap),1,current_date::text,null)$$,
 'JT401','recurrenceNotFound','instancias · aporte · Tomás no lo ve: recurrenceNotFound');
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
insert into k select 'entry',public.contribute_to_goal(gen_random_uuid()::text,(select (v->>'id')::uuid from k where name='viaje'),'30000000',current_date::text,'reserved');
select is((public.complete_goal(gen_random_uuid()::text,(select (v->>'id')::uuid from k where name='viaje'),1))->>'status','completed','instancias · aporte · la meta se logra');
select throws_ok($$select public.confirm_contribution_occurrence(gen_random_uuid()::text,pg_temp.rid('ap'),1,(select planned_date from ap),1,current_date::text,null)$$,
 'JT202','goalNotOpen','instancias · aporte · meta no activa: goalNotOpen');
select is((public.link_occurrence(gen_random_uuid()::text,pg_temp.rid('ap'),1,(select planned_date from ap),1,null,
 (select (v->>'id')::uuid from k where name='entry')))->>'state','confirmed','instancias · aporte · vínculo histórico a una meta lograda (ADR-018 §6)');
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
insert into o1_eq select 'Sara',tests.between_equivalence(true);
select tests.authenticate_as('22222222-2222-4222-8222-222222222222');
insert into o1_eq select 'Tomás',tests.between_equivalence();
select tests.authenticate_as('33333333-3333-4333-8333-333333333333');
insert into o1_eq select 'Ana',tests.between_equivalence();
reset role;
select is(r->'distintos','[]'::jsonb,'O1 · equivalencia · '||who||': ningún caso distinto de la definición de antes') from o1_eq order by who;
select ok((select sum((r->>'filas')::bigint) from o1_eq)>0,'O1 · equivalencia · se compararon filas de verdad');
select diag('O1 · equivalencia · '||who||': sin ninguna posición con vínculo visible en la semilla de este archivo; ese caso no se comparó') from o1_eq where not coalesce((r->>'posicion_vinculada')::boolean,false) order by who;
select ok((select bool_or((r->>'posicion_vinculada')::boolean) from o1_eq),'O1 · equivalencia · se comparó al menos una posición con vínculo (pasa por eff2)');

select * from finish();
rollback;
