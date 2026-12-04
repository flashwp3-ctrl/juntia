-- 007 · Recurrentes · pgTAP de la historia de estados de la meta (contracts/ci.md, `15d_goal_status_events`; T012).
-- ADR-018 §3.1 y `[V]` 1, 2 y 4; research R18 y R20. Las transiciones salen de las funciones reales de Metas (MVP-1, sin
-- cambios); solo los instantes de medianoche se fijan como dueño de la tabla (ADR-018 §3.1, punto 3). «Hoy» es el día de
-- Bogotá; no hay reloj artificial (regla 12). Termina en rollback.
begin;
select no_plan();
set local timezone to 'America/Bogota';

select tests.create_user('11111111-1111-4111-8111-111111111111','sara@seed.test');
select tests.create_user('22222222-2222-4222-8222-222222222222','tomas@seed.test');
select tests.create_user('33333333-3333-4333-8333-333333333333','ana@seed.test');
select tests.seed_couple('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222');
create temp table k(name text primary key, v jsonb);
grant all on k to authenticated;
create function pg_temp.gid(p_name text) returns uuid language sql stable return (select (v->>'id')::uuid from k where name=p_name);
create function pg_temp.events(p_goal uuid) returns text language sql stable
 return (select coalesce(string_agg(e.goal_version||':'||e.status,',' order by e.goal_version),'') from juntia_data.goal_status_events e where e.goal_id=p_goal);
grant execute on function pg_temp.gid(text) to authenticated,juntia_writer;
grant select on k to juntia_writer;
-- Una meta lista para archivarse (saldo cero con un uso propio) y reactivarse al quitar el uso (goal_void_reactivate).
create function pg_temp.reactivable(p_name text,p_context text) returns void language plpgsql as $$
begin
 insert into k select p_name,public.create_goal(gen_random_uuid()::text,p_context,p_name,'travel','900000000',null);
 perform public.contribute_to_goal(gen_random_uuid()::text,pg_temp.gid(p_name),'100000',current_date::text,'reserved');
 insert into k select p_name||'_uso',public.create_expense_with_goal(gen_random_uuid()::text,p_context,'100000','home',current_date::text,null,
  case when p_context='us' then '11111111-1111-4111-8111-111111111111'::uuid end,case when p_context='us' then 'equal' end,null,
  case when p_context='us' then '{"11111111-1111-4111-8111-111111111111":"50000","22222222-2222-4222-8222-222222222222":"50000"}'::jsonb end,
  pg_temp.gid(p_name),'100000','0');
end $$;
create function pg_temp.reactivate(p_name text) returns jsonb language sql
 return public.remove_goal_usage(gen_random_uuid()::text,(select (v->>'id')::uuid from k where name=p_name||'_uso'),(select (v->>'version')::integer from k where name=p_name||'_uso'));
grant execute on function pg_temp.reactivable(text,text),pg_temp.reactivate(text) to authenticated;

-- =====================================================================================================================
-- Un evento por cada cambio real de estado, en la misma transacción, con goal_version como cursor ([V] 1).
-- =====================================================================================================================
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
select pg_temp.reactivable('Fondo','me');
reset role;
select is(pg_temp.events(pg_temp.gid('Fondo')),'','historia · crear y aportar no dejan eventos');
insert into k values('t0',to_jsonb(clock_timestamp()));
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
select is((public.archive_goal(gen_random_uuid()::text,pg_temp.gid('Fondo'),1))->>'status','archived','historia · archivar con la función de Metas');
reset role;
insert into k values('t1',to_jsonb(clock_timestamp()));
select is(pg_temp.events(pg_temp.gid('Fondo')),'2:archived','historia · archivar deja un evento con la versión nueva');
select ok((select occurred_at between (select (v#>>'{}')::timestamptz from k where name='t0') and (select (v#>>'{}')::timestamptz from k where name='t1')
 from juntia_data.goal_status_events where goal_id=pg_temp.gid('Fondo') and goal_version=2),'historia · occurred_at entre dos lecturas de clock_timestamp()');
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
select lives_ok($$select pg_temp.reactivate('Fondo')$$,'historia · quitar el uso reactiva la meta archivada');
reset role;
select is(pg_temp.events(pg_temp.gid('Fondo')),'2:archived,3:active','historia · la reactivación de goal_void_reactivate deja su evento');
select is((select status||'/'||version from juntia_data.savings_goals where id=pg_temp.gid('Fondo')),'active/3','historia · el cursor es la versión de la meta');
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
select lives_ok(format($$select public.update_goal(gen_random_uuid()::text,%L,3,'Fondo editado','travel','900000000',null)$$,pg_temp.gid('Fondo')),'historia · editar sin cambiar estado');
select lives_ok(format($$select public.complete_goal(gen_random_uuid()::text,%L,4)$$,pg_temp.gid('Fondo')),'historia · lograr');
reset role;
select is(pg_temp.events(pg_temp.gid('Fondo')),'2:archived,3:active,5:completed','historia · editar no deja evento; lograr deja el suyo con la versión 5');
select is((select count(*) from (select goal_id,goal_version from juntia_data.goal_status_events group by 1,2 having count(*)>1) x),0::bigint,
 'historia · dos eventos de la misma meta nunca comparten goal_version');

-- =====================================================================================================================
-- Escritura protegida: nadie de la app inserta, cambia ni borra; el cursor no retrocede ni se salta ([V] 1; F110-9).
-- =====================================================================================================================
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
select throws_ok(format($$insert into juntia_data.goal_status_events(goal_id,goal_version,status) values(%L,9,'archived')$$,pg_temp.gid('Fondo')),'42501',null,
 'protegida · authenticated no inserta');
select throws_ok($$update juntia_data.goal_status_events set status='active'$$,'42501',null,'protegida · authenticated no actualiza');
select throws_ok($$delete from juntia_data.goal_status_events$$,'42501',null,'protegida · authenticated no borra');
reset role;
grant usage on schema extensions to juntia_writer;
set local role juntia_writer;
select throws_ok(format($$insert into juntia_data.goal_status_events(goal_id,goal_version,status) values(%L,9,'archived')$$,pg_temp.gid('Fondo')),'42501',null,
 'protegida · juntia_writer no inserta: no se fabrica una inactivación histórica');
select throws_ok($$update juntia_data.goal_status_events set status='active'$$,'42501',null,'protegida · juntia_writer no actualiza');
select throws_ok($$delete from juntia_data.goal_status_events$$,'42501',null,'protegida · juntia_writer no borra');
select throws_ok($$truncate juntia_data.goal_status_events$$,'42501',null,'protegida · juntia_writer no trunca');
reset role;
revoke usage on schema extensions from juntia_writer;
-- Las pruebas negativas del cursor, como dueño de savings_goals (ningún rol de la app escribe esa tabla sin sus funciones).
select throws_ok(format($$update juntia_data.savings_goals set version=version-1 where id=%L$$,pg_temp.gid('Fondo')),'JT214','goalTransitionNotAllowed',
 'cursor · una actualización que hace retroceder la versión se rechaza');
select throws_ok(format($$update juntia_data.savings_goals set status='archived',archived_at=clock_timestamp(),completed_at=null where id=%L$$,pg_temp.gid('Fondo')),
 'JT214','goalTransitionNotAllowed','cursor · un cambio de estado sin incremento se rechaza');
select is((select status||'/'||version from juntia_data.savings_goals where id=pg_temp.gid('Fondo')),'completed/5','cursor · la meta no cambió');
select is(pg_temp.events(pg_temp.gid('Fondo')),'2:archived,3:active,5:completed','cursor · y no quedó evento');
-- El dueño de la tabla sí cambia y borra (borrado de cuenta), dentro de una subtransacción que se deshace.
savepoint dueno;
select lives_ok(format($$delete from juntia_data.goal_status_events where goal_id=%L$$,pg_temp.gid('Fondo')),'protegida · el dueño de la tabla sí borra');
rollback to savepoint dueno;
select throws_ok($$truncate juntia_data.goal_status_events$$,null,null,'protegida · ni el dueño trunca');

-- =====================================================================================================================
-- La siembra: toda meta ya lograda o archivada tiene un evento de su estado, sin pasar de su versión.
-- =====================================================================================================================
select is((select count(*) from juntia_data.savings_goals g where g.status in ('completed','archived')
 and not exists(select 1 from juntia_data.goal_status_events e where e.goal_id=g.id and e.status=g.status and e.goal_version<=g.version)),0::bigint,
 'siembra · cada meta inactiva tiene el evento de su estado');
select is((select count(*) from juntia_data.goal_status_events e join juntia_data.savings_goals g on g.id=e.goal_id where e.goal_version>g.version),0::bigint,
 'siembra · ningún evento pasa de la versión de su meta');

-- =====================================================================================================================
-- La pausa derivada en los casos de medianoche ([V] 4): el día de inicio sale del instante en Bogotá; la pausa del mismo día
-- no consume posiciones. Una regla diaria de aporte desde hace cinco días; los instantes se fijan como dueño.
-- =====================================================================================================================
create temp table instantes(caso text primary key, instante timestamptz, inicio date);
insert into instantes values
 ('23:59:59.999 de ayer',(current_date::timestamp - interval '1 millisecond') at time zone 'America/Bogota',current_date-1),
 ('00:00:00.000 de hoy',current_date::timestamp at time zone 'America/Bogota',current_date),
 ('00:00:00.001 de hoy',(current_date::timestamp + interval '1 millisecond') at time zone 'America/Bogota',current_date),
 ('hace tres días',(current_date::timestamp - interval '3 days' + interval '12 hours') at time zone 'America/Bogota',current_date-3);
grant select on instantes to authenticated;
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
select pg_temp.reactivable('M '||caso,'me') from instantes;
insert into k select 'R '||caso,public.create_recurring_rule(gen_random_uuid()::text,'goal_contribution','me',pg_temp.gid('M '||caso),'day',1,(current_date-5)::text,null,null,null,
 '{"name":"Aporte diario","amount_kind":"fixed","amount_minor":"100000","funding_mode":"reserved"}') from instantes;
insert into k select 'A '||caso,public.archive_goal(gen_random_uuid()::text,pg_temp.gid('M '||caso),1) from instantes;
insert into k select 'V '||caso,pg_temp.reactivate('M '||caso) from instantes;
reset role;
update juntia_data.goal_status_events e set occurred_at=i.instante from instantes i where e.goal_id=pg_temp.gid('M '||i.caso) and e.status='archived';
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
select is((select o.state from public.recurring_rules_overview o where o.id=(select (v->>'rule_id')::uuid from k where name='R '||i.caso)),'paused',
 'medianoche · '||i.caso||': la reactivación no reanuda') from instantes i;
select is((public.resume_recurring_rule(gen_random_uuid()::text,(select (v->>'rule_id')::uuid from k where name='R '||i.caso),1))->>'state','active',
 'medianoche · '||i.caso||': la RPC pública reanuda') from instantes i;
reset role;
select is((select p.started_on::text||'/'||p.ended_on::text||'/'||p.reason from juntia_data.recurring_rule_pauses p where p.rule_id=(select (v->>'rule_id')::uuid from k where name='R '||i.caso)),
 i.inicio::text||'/'||current_date::text||'/goal_inactive','medianoche · '||i.caso||': la pausa cerrada empieza el día del instante en Bogotá') from instantes i;
select is((select r.goal_ack_version from juntia_data.recurring_rules r where r.id=(select (v->>'rule_id')::uuid from k where name='R '||i.caso)),3,
 'medianoche · '||i.caso||': el ancla avanza a la versión de la reactivación') from instantes i;
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
select is((select string_agg(x.state,',' order by x.planned_date) from public.recurring_occurrences_between(current_date-5,current_date,'me',(select (v->>'rule_id')::uuid from k where name='R '||i.caso)) x),
 case when i.caso='hace tres días' then 'pending,pending,pending,consumed,consumed,pending' else 'pending,pending,pending,pending,pending,pending' end,
 'medianoche · '||i.caso||': posiciones consumidas') from instantes i;
reset role;

-- =====================================================================================================================
-- Privacidad de Metas ([V] 2): Tomás solo ve los eventos de la meta compartida al lograrla, archivarla o reactivarla.
-- =====================================================================================================================
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
select pg_temp.reactivable('Viaje','us');
insert into k select 'aporte viaje',public.create_recurring_rule(gen_random_uuid()::text,'goal_contribution','me',pg_temp.gid('Viaje'),'month',1,current_date::text,'{"ref_day":28}',null,null,
 '{"name":"Aporte al viaje","amount_kind":"fixed","amount_minor":"100000","funding_mode":"reserved"}');
insert into k select 'A Viaje',public.archive_goal(gen_random_uuid()::text,pg_temp.gid('Viaje'),1);
insert into k select 'V Viaje',pg_temp.reactivate('Viaje');
insert into k select 'C Viaje',public.complete_goal(gen_random_uuid()::text,pg_temp.gid('Viaje'),3);
reset role;
grant usage on schema juntia_data to authenticated;
select tests.authenticate_as('22222222-2222-4222-8222-222222222222');
select is((select count(distinct goal_id) from juntia_data.goal_status_events),1::bigint,'privacidad · Tomás ve los eventos de una sola meta de Sara');
select is((select string_agg(goal_version||':'||status,',' order by goal_version) from juntia_data.goal_status_events),'2:archived,3:active,4:completed',
 'privacidad · y son los de la meta compartida');
select tests.authenticate_as('33333333-3333-4333-8333-333333333333');
select is((select count(*) from juntia_data.goal_status_events),0::bigint,'privacidad · Ana no ve ningún evento');
reset role;
revoke usage on schema juntia_data from authenticated;

select * from finish();
rollback;
