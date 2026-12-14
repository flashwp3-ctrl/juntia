-- T026b: el ciclo conserva ambas FK, comprobadas al finalizar la transacción.
begin;
select no_plan();
select is((select count(*) from pg_constraint where conrelid='juntia_data.transactions'::regclass and conname in ('transactions_moved_from_transaction_id_fkey','transactions_moved_to_transaction_id_fkey','transactions_restored_from_transaction_id_fkey') and contype='f' and condeferrable and condeferred),3::bigint,'tres FK de trazabilidad existen y son inicialmente diferidas');
select ok((select condeferrable and condeferred from pg_constraint where conrelid='juntia_data.group_invitations'::regclass and conname='group_invitations_replaced_by_fkey'),'el reemplazo de invitación también se puede cargar antes de su destino');
select tests.create_user('12121212-1212-4212-8212-121212121212','restore-fk@seed.test');
select throws_ok($test$do $body$ begin
 insert into juntia_data.transactions(id,type,created_by,owner_user_id,amount_minor,category_id,transaction_date,moved_to_transaction_id)
 values('12121212-aaaa-4212-8212-121212121212','expense','12121212-1212-4212-8212-121212121212','12121212-1212-4212-8212-121212121212',10000,'transport','2026-10-03','12121212-bbbb-4212-8212-121212121212');
 set constraints all immediate;
end $body$;$test$,'23503',null,'una FK huérfana sigue rechazándose al comprobar las restricciones');
select is((select count(*) from juntia_data.transactions where id='12121212-aaaa-4212-8212-121212121212'),0::bigint,'la transacción fallida no conserva el registro huérfano');
-- 006 · T041 (research R15; protocolo autorizado el 30 nov 2026, «autoriza»; AGENTS §17): la restauración conoce las dos
-- tablas de Planes y los dos triggers que suspende por nombre durante la carga existen, activos, con esos nombres.
select has_table('juntia_data','outings','la restauración carga outings');
select has_table('juntia_data','outing_transactions','la restauración carga outing_transactions');
select is((select count(*)::int from pg_trigger where tgrelid='juntia_data.outing_transactions'::regclass and not tgisinternal and tgenabled='O'
  and tgname in('outing_tags_compatible','outing_tags_closed_guard')),2,'los dos triggers que suspende la carga existen y están activos');
select ok(pg_get_constraintdef((select oid from pg_constraint where conrelid='juntia_data.outing_transactions'::regclass and confrelid='juntia_data.outings'::regclass and contype='f'))
  ~ 'ON DELETE CASCADE','la etiqueta referencia su plan: la carga pone los planes antes');
-- 007 · T021 (research R14; F141-5, F141-20): la restauración conoce las seis tablas de Recurrentes, sus triggers siguen
-- activos (la carga no suspende ninguno) y el indicador del ancla histórica no está activo fuera de la carga.
select has_table('juntia_data','goal_status_events','la restauración carga goal_status_events');
select has_table('juntia_data','recurring_rules','la restauración carga recurring_rules');
select has_table('juntia_data','recurring_rule_versions','la restauración carga recurring_rule_versions');
select has_table('juntia_data','recurring_rule_pauses','la restauración carga recurring_rule_pauses');
select has_table('juntia_data','recurring_occurrences','la restauración carga recurring_occurrences');
select has_table('juntia_data','recurring_occurrence_links','la restauración carga recurring_occurrence_links');
select is((select count(*)::int from pg_trigger where not tgisinternal and tgenabled<>'O' and tgrelid in('juntia_data.goal_status_events'::regclass,
  'juntia_data.recurring_rules'::regclass,'juntia_data.recurring_rule_versions'::regclass,'juntia_data.recurring_rule_pauses'::regclass,
  'juntia_data.recurring_occurrences'::regclass,'juntia_data.recurring_occurrence_links'::regclass)),0,'ningún trigger de las seis tablas está suspendido');
select is((select count(*)::int from pg_trigger where tgrelid='juntia_data.recurring_rules'::regclass and tgname='recurring_rules_anchor' and tgenabled='O'),1,
  'el trigger del ancla existe y está activo: solo el dueño con juntia.restore_load lo atraviesa');
select is(coalesce(current_setting('juntia.restore_load',true),''),'','el indicador de la carga no está activo fuera de ella');
select ok(pg_get_constraintdef((select oid from pg_constraint where conrelid='juntia_data.recurring_occurrences'::regclass and contype='f'
  and confrelid='juntia_data.recurring_rule_versions'::regclass)) ~ 'rule_version_no','la instancia referencia su versión: la carga pone las versiones antes');
-- 007 · PR B · T083 (research R14; data-model §8): la restauración conoce home_dismissals, que se carga tras profiles,
-- referencia a su persona y no tiene triggers que suspender.
select has_table('juntia_data','home_dismissals','la restauración carga home_dismissals');
select ok(pg_get_constraintdef((select oid from pg_constraint where conrelid='juntia_data.home_dismissals'::regclass and contype='f'))
  ~ 'REFERENCES auth.users','el descarte referencia a su persona: la carga pone auth.users y profiles antes');
select is((select count(*)::int from pg_trigger where not tgisinternal and tgrelid='juntia_data.home_dismissals'::regclass),0,'home_dismissals no tiene triggers que la carga deba suspender');
-- 007 · PR C · T109 (research R14; ADR-019 §10): la restauración conoce capture_presets, que se carga tras categories y
-- groups, referencia su categoría, su grupo y sus personas, y no tiene triggers que suspender. Sus eventos de auditoría
-- (entity_type capture_preset) los admite la restricción ampliada.
select has_table('juntia_data','capture_presets','la restauración carga capture_presets');
select is((select array_agg(confrelid::regclass::text order by confrelid::regclass::text) from (select distinct confrelid from pg_constraint
  where conrelid='juntia_data.capture_presets'::regclass and contype='f') f),array['auth.users','juntia_data.categories','juntia_data.groups'],
  'capture_presets referencia auth.users, categories y groups: la carga los pone antes');
select is((select count(*)::int from pg_trigger where not tgisinternal and tgrelid='juntia_data.capture_presets'::regclass),0,
  'capture_presets no tiene triggers que la carga deba suspender');
select ok(pg_get_constraintdef((select oid from pg_constraint where conrelid='juntia_data.audit_events'::regclass and conname='audit_events_entity_type_check')) ~ 'capture_preset',
  'la auditoría de los atajos se restaura: audit_events admite capture_preset');
-- 008 · T039 (ADR-021 §7.4 y [V] 6; research R11; protocolo autorizado por F-2, «Sí, ya lo autoriza (Recomendado)»,
-- Alejandro, 10 dic 2026; AGENTS §17). La restauración conoce las cinco tablas; sus triggers existen con su nombre y
-- activos (ninguno se suspende); solo tres reconocen juntia.distribution_restore_load, y solo como dueño de la tabla.
-- Cada escenario corre en una subtransacción que se deshace (pg_temp.undo): ni sus filas ni sus eventos diferidos
-- quedan para los siguientes. Los archivos del protocolo, con su texto real, los prueba
-- tests/integration/restore-distribution.test.ts (pgTAP no lee archivos).
select has_table('juntia_data'::name,t::name,'la restauración carga '||t)
 from unnest(array['distributions','distribution_revisions','distribution_allocations','distribution_provision_marks','distribution_shared_figures']) t;
select is((select count(*)::int from pg_trigger t where not t.tgisinternal and t.tgenabled='O' and (t.tgrelid,t.tgname) in (
  ('juntia_data.distributions'::regclass,'distributions_guard'),('juntia_data.distributions'::regclass,'distributions_no_truncate'),
  ('juntia_data.distribution_revisions'::regclass,'distribution_revisions_insert_only'),('juntia_data.distribution_revisions'::regclass,'distribution_revisions_no_truncate'),
  ('juntia_data.distribution_revisions'::regclass,'distribution_revisions_month_guard'),('juntia_data.distribution_revisions'::regclass,'distribution_revisions_month_final'),
  ('juntia_data.distribution_revisions'::regclass,'distribution_revisions_context'),
  ('juntia_data.distribution_allocations'::regclass,'distribution_allocations_insert_only'),('juntia_data.distribution_allocations'::regclass,'distribution_allocations_no_truncate'),
  ('juntia_data.distribution_allocations'::regclass,'distribution_allocations_context'),
  ('juntia_data.distribution_provision_marks'::regclass,'distribution_provision_marks_insert_only'),('juntia_data.distribution_provision_marks'::regclass,'distribution_provision_marks_no_truncate'),
  ('juntia_data.distribution_provision_marks'::regclass,'distribution_provision_marks_context'),
  ('juntia_data.distribution_shared_figures'::regclass,'distribution_shared_figures_insert_only'),('juntia_data.distribution_shared_figures'::regclass,'distribution_shared_figures_no_truncate'),
  ('juntia_data.distribution_shared_figures'::regclass,'distribution_shared_figures_pair'))),16,
 'distribución · los dieciséis triggers que comprueba distribution-load-start.sql existen, activos, con su nombre');
select is((select count(*)::int from pg_trigger where not tgisinternal and tgrelid in('juntia_data.distributions'::regclass,'juntia_data.distribution_revisions'::regclass,
  'juntia_data.distribution_allocations'::regclass,'juntia_data.distribution_provision_marks'::regclass,'juntia_data.distribution_shared_figures'::regclass)),16,
 'distribución · no hay otros triggers en las cinco tablas, ni suspendidos');
select ok((select condeferrable and condeferred from pg_constraint where conrelid='juntia_data.distribution_revisions'::regclass
  and conname='distribution_revisions_month_final' and contype='t'),'distribución · la restricción que drena el final es deferrable initially deferred');
select is((select array_agg(p.proname::text order by p.proname::text) from pg_proc p where p.prosrc like '%distribution_restore_load%'),
 array['distribution_revisions_month_final','distribution_revisions_month_guard','distribution_shared_figures_pair'],
 'distribución · solo tres triggers reconocen el indicador: el reloj, su restricción diferida y la pareja activa al escribir');
select ok((select bool_and(pg_get_triggerdef(t.oid) ~ 'AFTER INSERT|BEFORE INSERT' and pg_get_triggerdef(t.oid) !~ 'UPDATE|DELETE') from pg_trigger t
  where t.tgname in('distribution_revisions_month_guard','distribution_revisions_month_final','distribution_shared_figures_pair')),
 'distribución · los tres solo corren en insert');
select is(coalesce(current_setting('juntia.distribution_restore_load',true),''),'','distribución · el indicador no está activo fuera de la carga');

select tests.create_user('a0081200-0000-4000-8000-00000000000a','ana.restore@seed.test');
select tests.create_user('b0081200-0000-4000-8000-00000000000b','bruno.restore@seed.test');
select tests.create_user('d0081200-0000-4000-8000-00000000000d','dora.restore@seed.test');
select tests.seed_couple('90081200-0000-4000-8000-000000000001','a0081200-0000-4000-8000-00000000000a','b0081200-0000-4000-8000-00000000000b');
-- Dora, sola en una pareja provisional: no hay pareja activa al escribir (M-7).
select tests.seed_couple('90081200-0000-4000-8000-000000000002','d0081200-0000-4000-8000-00000000000d');
insert into juntia_data.savings_goals(id,owner_user_id,name,goal_type,target_minor,created_by) values
 ('60081200-0000-4000-8000-0000000000a1','a0081200-0000-4000-8000-00000000000a','Fondo de Ana','emergency',100000000,'a0081200-0000-4000-8000-00000000000a');
insert into juntia_data.distributions(id,owner_user_id,created_by,updated_by) values
 ('d0081200-0000-4000-8000-0000000000a0','a0081200-0000-4000-8000-00000000000a','a0081200-0000-4000-8000-00000000000a','a0081200-0000-4000-8000-00000000000a'),
 ('d0081200-0000-4000-8000-0000000000d0','d0081200-0000-4000-8000-00000000000d','d0081200-0000-4000-8000-00000000000d','d0081200-0000-4000-8000-00000000000d');
-- La revisión de Dora, del mes en curso, como dueño: su restricción diferida la acepta al final.
insert into juntia_data.distribution_revisions(id,distribution_id,seq,part,op,kind,written_month,recorded_at,month,base_mode,created_by)
 values('d0081200-0000-4000-8000-0000000000d1','d0081200-0000-4000-8000-0000000000d0',1,1,'create','standing',juntia_private.month_bogota(clock_timestamp()),clock_timestamp(),
  juntia_private.month_bogota(clock_timestamp()),'none','d0081200-0000-4000-8000-00000000000d');

-- Ejecuta un escenario y lo deshace: devuelve su resultado o el SQLSTATE con el que falló.
create function pg_temp.undo(q text) returns text language plpgsql as $$
declare r text;
begin
 begin
  execute q into r;
  raise exception using errcode='ZZ999',message=coalesce(r,'ok');
 exception
  when sqlstate 'ZZ999' then get stacked diagnostics r=message_text; return r;
  when others then get stacked diagnostics r=returned_sqlstate; return r;
 end;
end $$;
-- Una revisión vigente de Ana, histórica (dos meses antes del mes real), como el rol que corre el escenario.
create function pg_temp.historical() returns void language plpgsql as $$
declare pm date:=(juntia_private.month_bogota(clock_timestamp())-interval '2 months')::date;
begin
 insert into juntia_data.distribution_revisions(distribution_id,seq,part,op,kind,written_month,recorded_at,month,base_mode,created_by)
  values('d0081200-0000-4000-8000-0000000000a0',1,1,'create','standing',pm,clock_timestamp(),pm,'none','a0081200-0000-4000-8000-00000000000a');
end $$;

-- Como dueño (postgres) con el indicador: la carga histórica pasa si se drena antes de apagarlo.
create function pg_temp.s_owner_drained() returns text language plpgsql as $$
begin
 perform set_config('juntia.distribution_restore_load','on',true);
 perform pg_temp.historical();
 set constraints juntia_data.distribution_revisions_month_final immediate;
 set constraints juntia_data.distribution_revisions_month_final deferred;
 perform set_config('juntia.distribution_restore_load','off',true);
 set constraints all immediate;
 return 'ok';
end $$;
select is(pg_temp.undo('select pg_temp.s_owner_drained()'),'ok','distribución · dueño con indicador: la revisión histórica se carga y el drenado la cierra');
-- Control negativo 4 (primera mitad): con el indicador ya apagado, una revisión histórica más falla.
create function pg_temp.s_owner_flag_off() returns text language plpgsql as $$
begin
 perform pg_temp.historical();
 return 'ok';
end $$;
select is(pg_temp.undo('select pg_temp.s_owner_flag_off()'),'JT602','distribución · dueño sin indicador: la revisión histórica se rechaza (JT602)');
-- Control negativo 2: sin el drenado, el set constraints all immediate final rechaza la revisión histórica.
create function pg_temp.s_owner_undrained() returns text language plpgsql as $$
begin
 perform set_config('juntia.distribution_restore_load','on',true);
 perform pg_temp.historical();
 perform set_config('juntia.distribution_restore_load','off',true);
 set constraints all immediate;
 return 'ok';
end $$;
select is(pg_temp.undo('select pg_temp.s_owner_undrained()'),'JT602','distribución · sin el drenado, el cierre rechaza la revisión histórica: el drenado hace falta');
-- Control negativo 3: el drenado no adelanta una restricción diferida de otro módulo con una violación pendiente (la
-- FK diferida de trazabilidad de P0); la carga falla solo al final, por ella.
create function pg_temp.s_drain_keeps_other() returns text language plpgsql as $$
declare st text;
begin
 insert into juntia_data.transactions(id,type,created_by,owner_user_id,amount_minor,category_id,transaction_date,moved_to_transaction_id)
  values('d0081200-aaaa-4000-8000-000000000001','expense','a0081200-0000-4000-8000-00000000000a','a0081200-0000-4000-8000-00000000000a',10000,'transport','2026-10-03',
   'd0081200-bbbb-4000-8000-000000000001');
 perform set_config('juntia.distribution_restore_load','on',true);
 perform pg_temp.historical();
 begin
  set constraints juntia_data.distribution_revisions_month_final immediate;
 exception when others then get stacked diagnostics st=returned_sqlstate; return 'drain:'||st;
 end;
 set constraints juntia_data.distribution_revisions_month_final deferred;
 perform set_config('juntia.distribution_restore_load','off',true);
 set constraints all immediate;
 return 'final:ok';
end $$;
select is(pg_temp.undo('select pg_temp.s_drain_keeps_other()'),'23503',
 'distribución · el drenado no adelanta la FK diferida de otro módulo: la carga falla al final, por ella (23503)');
-- Control negativo 1: con los dos módulos, cada indicador solo abre lo suyo. El de Recurrentes no abre la distribución;
-- el de la distribución no abre el ancla de Recurrentes; con los dos encendidos, apagar uno deja el otro como estaba.
create function pg_temp.s_recurring_flag_only() returns text language plpgsql as $$
begin
 perform set_config('juntia.restore_load','on',true);
 perform pg_temp.historical();
 return 'ok';
end $$;
select is(pg_temp.undo('select pg_temp.s_recurring_flag_only()'),'JT602','dos módulos · juntia.restore_load no abre la excepción de la distribución');
create function pg_temp.s_distribution_flag_only() returns text language plpgsql as $$
begin
 perform set_config('juntia.distribution_restore_load','on',true);
 insert into juntia_data.recurring_rules(kind,owner_user_id,goal_id,goal_ack_version,unit,"interval",origin_period_start,start_date,created_by,updated_by)
  values('goal_contribution','a0081200-0000-4000-8000-00000000000a','60081200-0000-4000-8000-0000000000a1',99,'month',1,current_date,current_date,
   'a0081200-0000-4000-8000-00000000000a','a0081200-0000-4000-8000-00000000000a');
 return 'ok';
end $$;
select is(pg_temp.undo('select pg_temp.s_distribution_flag_only()'),'JT407','dos módulos · juntia.distribution_restore_load no abre el ancla de Recurrentes');
create function pg_temp.s_both_flags() returns text language plpgsql as $$
begin
 perform set_config('juntia.restore_load','on',true);
 perform set_config('juntia.distribution_restore_load','on',true);
 perform pg_temp.historical();
 set constraints juntia_data.distribution_revisions_month_final immediate;
 set constraints juntia_data.distribution_revisions_month_final deferred;
 perform set_config('juntia.distribution_restore_load','off',true);
 set constraints all immediate;
 return current_setting('juntia.restore_load',true);
end $$;
select is(pg_temp.undo('select pg_temp.s_both_flags()'),'on','dos módulos · con los dos encendidos la carga termina, y apagar el de la distribución no toca el de Recurrentes');

-- La excepción es solo del dueño: juntia_writer (el rol de las escrituras) no la usa con el indicador encendido.
create function pg_temp.s_writer(p_case text) returns text language plpgsql as $$
declare m date:=juntia_private.month_bogota(clock_timestamp()); pm date:=(juntia_private.month_bogota(clock_timestamp())-interval '2 months')::date;
begin
 perform set_config('juntia.distribution_restore_load','on',true);
 if p_case='pair' then
  perform set_config('request.jwt.claims',jsonb_build_object('sub','d0081200-0000-4000-8000-00000000000d','role','authenticated')::text,true);
  set local role juntia_writer;
  insert into juntia_data.distribution_shared_figures(revision_id,user_id,group_id,kind,month,seq,part,recorded_at,amount_minor,changes_figure,written_on)
   select r.id,'d0081200-0000-4000-8000-00000000000d','90081200-0000-4000-8000-000000000002',r.kind,r.month,r.seq,r.part,r.recorded_at,100,false,current_date
   from juntia_data.distribution_revisions r where r.id='d0081200-0000-4000-8000-0000000000d1';
  return 'ok';
 end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub','a0081200-0000-4000-8000-00000000000a','role','authenticated')::text,true);
 set local role juntia_writer;
 if p_case='month' then
  insert into juntia_data.distribution_revisions(distribution_id,seq,part,op,kind,written_month,recorded_at,month,base_mode,created_by)
   values('d0081200-0000-4000-8000-0000000000a0',1,1,'create','standing',pm,clock_timestamp(),pm,'none','a0081200-0000-4000-8000-00000000000a');
 else
  -- Pasa el trigger del mes (month = M) y llega a la restricción diferida con written_month = M-2.
  insert into juntia_data.distribution_revisions(distribution_id,seq,part,op,kind,written_month,recorded_at,month,base_mode,created_by)
   values('d0081200-0000-4000-8000-0000000000a0',1,1,'future_adjustment','adjustment',pm,clock_timestamp(),m,'inherit','a0081200-0000-4000-8000-00000000000a');
  set constraints juntia_data.distribution_revisions_month_final immediate;
 end if;
 return 'ok';
end $$;
select is(pg_temp.undo('select pg_temp.s_writer(''month'')'),'JT602','solo el dueño · juntia_writer con el indicador: el trigger del mes rechaza la revisión histórica');
select is(pg_temp.undo('select pg_temp.s_writer(''deferred'')'),'JT602','solo el dueño · juntia_writer con el indicador: la restricción diferida rechaza el written_month pasado');
select is(pg_temp.undo('select pg_temp.s_writer(''pair'')'),'23514','solo el dueño · juntia_writer con el indicador: el trigger de la pareja rechaza una pareja no activa');

-- authenticated con el indicador encendido: ni directamente ni por las escrituras.
create function pg_temp.s_authenticated(p_case text) returns text language plpgsql as $$
declare m date:=juntia_private.month_bogota(clock_timestamp()); pm date:=(juntia_private.month_bogota(clock_timestamp())-interval '2 months')::date; r jsonb;
begin
 perform set_config('juntia.distribution_restore_load','on',true);
 -- Las escrituras, como Bruno (sin raíz de Yo todavía: la vigente la crea); lo directo, como Ana.
 perform set_config('request.jwt.claims',jsonb_build_object('sub',case when p_case like 'write%' then 'b0081200-0000-4000-8000-00000000000b'
  else 'a0081200-0000-4000-8000-00000000000a' end,'role','authenticated')::text,true);
 set local role authenticated;
 if p_case='revision' then
  insert into juntia_data.distribution_revisions(distribution_id,seq,part,op,kind,written_month,recorded_at,month,base_mode,created_by)
   values('d0081200-0000-4000-8000-0000000000a0',1,1,'create','standing',pm,clock_timestamp(),pm,'none','a0081200-0000-4000-8000-00000000000a');
 elsif p_case='figure' then
  insert into juntia_data.distribution_shared_figures(revision_id,user_id,group_id,kind,month,seq,part,recorded_at,amount_minor,changes_figure,written_on)
   values('d0081200-0000-4000-8000-0000000000d1','a0081200-0000-4000-8000-00000000000a',null,'standing',m,1,1,clock_timestamp(),null,false,current_date);
 elsif p_case='write-past' then
  r:=public.save_distribution_standing(gen_random_uuid()::text,'me',null,pm,'{"base":{"mode":"none"}}'::jsonb,false,null);
 else
  r:=public.save_distribution_standing(gen_random_uuid()::text,'me',null,m,'{"base":{"mode":"none"}}'::jsonb,false,null);
  reset role;
  return (select string_agg(x.month::text||'|'||x.written_month::text,',') from juntia_data.distribution_revisions x
   join juntia_data.distributions d on d.id=x.distribution_id where d.owner_user_id='b0081200-0000-4000-8000-00000000000b');
 end if;
 return 'ok';
end $$;
select is(pg_temp.undo('select pg_temp.s_authenticated(''revision'')'),'42501','authenticated · con el indicador, insertar una revisión directamente: sin permiso');
select is(pg_temp.undo('select pg_temp.s_authenticated(''figure'')'),'42501','authenticated · con el indicador, insertar una cifra directamente: sin permiso');
select is(pg_temp.undo('select pg_temp.s_authenticated(''write-past'')'),'JT602','authenticated · con el indicador, la escritura no acepta un mes pasado');
select is(pg_temp.undo('select pg_temp.s_authenticated(''write-now'')'),
 (select m::text||'|'||m::text from (select juntia_private.month_bogota(clock_timestamp()) m) x),
 'authenticated · con el indicador, la escritura guarda solo en el mes real: el indicador no cambia nada');
-- 009 · T017 (ADR-022 §11; plan R9): la restauración conoce las tres tablas de Créditos y las carga SIN suspender ningún
-- trigger: los guardianes, la responsabilidad diferida y el vínculo eximen o aceptan al dueño de la tabla con filas
-- válidas; los check (tasa exacta, día de pago) se cumplen igual en una fila restaurada. Se deshace con pg_temp.undo.
select has_table('juntia_data'::name,t::name,'la restauración carga '||t) from unnest(array['credits','credit_events','credit_shares']) t;
select is((select count(*)::int from pg_trigger t where not t.tgisinternal and t.tgenabled='O' and (t.tgrelid,t.tgname) in (
  ('juntia_data.credits'::regclass,'credits_guard'),('juntia_data.credits'::regclass,'credits_no_truncate'),
  ('juntia_data.credits'::regclass,'credits_check_group'),('juntia_data.credits'::regclass,'credits_recurring_context'),
  ('juntia_data.credit_events'::regclass,'credit_events_guard'),('juntia_data.credit_events'::regclass,'credit_events_no_truncate'),
  ('juntia_data.credit_shares'::regclass,'credit_shares_guard'),('juntia_data.credit_shares'::regclass,'credit_shares_no_truncate'),
  ('juntia_data.credit_shares'::regclass,'credit_shares_check'))),9,'créditos · los nueve triggers existen, activos, con su nombre');
select is((select count(*)::int from pg_trigger where not tgisinternal and tgrelid in('juntia_data.credits'::regclass,'juntia_data.credit_events'::regclass,
  'juntia_data.credit_shares'::regclass)),9,'créditos · no hay otros triggers en las tres tablas, ni suspendidos');
select is((select array_agg(confrelid::regclass::text order by confrelid::regclass::text) from (select distinct confrelid from pg_constraint
  where conrelid='juntia_data.credits'::regclass and contype='f') f),array['auth.users','juntia_data.groups','juntia_data.recurring_rules'],
 'créditos · referencia auth.users, groups y recurring_rules: la carga los pone antes');
select ok(pg_get_constraintdef((select oid from pg_constraint where conrelid='juntia_data.audit_events'::regclass and conname='audit_events_entity_type_check')) ~ 'credit_event',
  'créditos · la auditoría se restaura: audit_events admite credit y credit_event');
create function pg_temp.s_credits_load() returns text language plpgsql as $$
begin
 insert into juntia_data.credits(id,group_id,name,start_kind,start_date,principal_minor,rate_ea_millionths,installment_minor,term_months,first_due_date,pay_day,
   rate_monthly_e18,status,paid_at,version,created_by,updated_by)
  values('c1091200-0000-4000-8000-000000000001','90081200-0000-4000-8000-000000000001','Crédito restaurado','disbursement','2010-01-10',9500000000,108000,
   103835800,180,'2010-02-10',10,8583006947708344,'paid',now(),3,'a0081200-0000-4000-8000-00000000000a','b0081200-0000-4000-8000-00000000000b');
 insert into juntia_data.credit_events(credit_id,kind,effective_date,amount_minor,prepayment_mode,author_user_id,voided_at,voided_by) values
  ('c1091200-0000-4000-8000-000000000001','prepayment','2012-08-11',400000000,'term','a0081200-0000-4000-8000-00000000000a',now(),'b0081200-0000-4000-8000-00000000000b'),
  ('c1091200-0000-4000-8000-000000000001','prepayment','2012-08-11',8740760900,'term','b0081200-0000-4000-8000-00000000000b',null,null);
 insert into juntia_data.credit_shares(credit_id,user_id,percent) values
  ('c1091200-0000-4000-8000-000000000001','a0081200-0000-4000-8000-00000000000a',70),('c1091200-0000-4000-8000-000000000001','b0081200-0000-4000-8000-00000000000b',30);
 set constraints all immediate;
 return 'ok';
end $$;
select is(pg_temp.undo('select pg_temp.s_credits_load()'),'ok','créditos · dueño: crédito pagado en versión 3, un evento anulado y la responsabilidad, sin suspender nada');
select is(pg_temp.undo($$insert into juntia_data.credits(group_id,name,start_kind,start_date,principal_minor,rate_ea_millionths,installment_minor,term_months,first_due_date,pay_day,
   rate_monthly_e18,created_by,updated_by) values('90081200-0000-4000-8000-000000000001','Tasa alterada','disbursement','2010-01-10',9500000000,108000,103835800,180,'2010-02-10',10,
   8583006947708345,'a0081200-0000-4000-8000-00000000000a','a0081200-0000-4000-8000-00000000000a') returning 'ok'$$),'23514',
 'créditos · una fila restaurada con la tasa alterada se rechaza (credits_rate_exact)');
-- 010 · T007 (ADR-023 §9; Plan R8): la restauración conoce las cuatro tablas de Patrimonio y las carga SIN suspender
-- ningún trigger: los guardianes, la foto nueva, la participación diferida y el vínculo eximen al dueño de la tabla con
-- filas válidas; los check (tipo de su clase, importes) se cumplen igual en una fila restaurada. La referencia de una foto
-- a la que confirma es deferrable: la carga pone la confirmada antes o difiere la FK al final (precisión del GO de GPT).
-- El ensayo con el texto real del protocolo va en tests/integration/restore-net-worth.test.ts (T016).
select has_table('juntia_data'::name,t::name,'la restauración carga '||t)
 from unnest(array['net_worth_items','net_worth_snapshots','net_worth_item_shares','net_worth_credit_links']) t;
select is((select count(*)::int from pg_trigger t where not t.tgisinternal and t.tgenabled='O' and (t.tgrelid,t.tgname) in (
  ('juntia_data.net_worth_items'::regclass,'net_worth_items_guard'),('juntia_data.net_worth_items'::regclass,'net_worth_items_no_truncate'),
  ('juntia_data.net_worth_items'::regclass,'net_worth_items_check_group'),
  ('juntia_data.net_worth_snapshots'::regclass,'net_worth_snapshots_guard'),('juntia_data.net_worth_snapshots'::regclass,'net_worth_snapshots_check'),
  ('juntia_data.net_worth_snapshots'::regclass,'net_worth_snapshots_no_truncate'),
  ('juntia_data.net_worth_item_shares'::regclass,'net_worth_item_shares_guard'),('juntia_data.net_worth_item_shares'::regclass,'net_worth_item_shares_no_truncate'),
  ('juntia_data.net_worth_item_shares'::regclass,'net_worth_item_shares_check'),
  ('juntia_data.net_worth_credit_links'::regclass,'net_worth_credit_links_check'),('juntia_data.net_worth_credit_links'::regclass,'net_worth_credit_links_no_truncate'))),11,
 'patrimonio · los once triggers existen, activos, con su nombre');
select is((select count(*)::int from pg_trigger where not tgisinternal and tgrelid in('juntia_data.net_worth_items'::regclass,'juntia_data.net_worth_snapshots'::regclass,
  'juntia_data.net_worth_item_shares'::regclass,'juntia_data.net_worth_credit_links'::regclass)),11,'patrimonio · no hay otros triggers en las cuatro tablas, ni suspendidos');
select is((select array_agg(distinct confrelid::regclass::text order by confrelid::regclass::text) from pg_constraint
  where conrelid=t.r and contype='f'),t.want,'patrimonio · '||t.r::text||' referencia '||array_to_string(t.want,', ')||': la carga los pone antes')
 from (values ('juntia_data.net_worth_items'::regclass,array['auth.users','juntia_data.groups']),
  ('juntia_data.net_worth_snapshots'::regclass,array['auth.users','juntia_data.net_worth_items','juntia_data.net_worth_snapshots']),
  ('juntia_data.net_worth_item_shares'::regclass,array['auth.users','juntia_data.net_worth_items']),
  ('juntia_data.net_worth_credit_links'::regclass,array['auth.users','juntia_data.credits','juntia_data.net_worth_items'])) t(r,want);
select ok((select condeferrable from pg_constraint where conrelid='juntia_data.net_worth_snapshots'::regclass and conname='net_worth_snapshots_confirms_snapshot_id_fkey'),
 'patrimonio · la referencia a la foto confirmada es deferrable');
select ok(pg_get_constraintdef((select oid from pg_constraint where conrelid='juntia_data.audit_events'::regclass and conname='audit_events_entity_type_check')) ~ 'net_worth_snapshot',
 'patrimonio · la auditoría se restaura: audit_events admite net_worth_item y net_worth_snapshot');
create function pg_temp.s_net_worth_load(p_order text) returns text language plpgsql as $$
begin
 insert into juntia_data.credits(id,owner_user_id,name,start_kind,start_date,principal_minor,rate_ea_millionths,installment_minor,term_months,first_due_date,pay_day,
   rate_monthly_e18,created_by,updated_by)
  values('c1101200-0000-4000-8000-000000000001','a0081200-0000-4000-8000-00000000000a','Hipoteca restaurada','disbursement','2010-01-10',9500000000,108000,
   103835800,180,'2010-02-10',10,8583006947708344,'a0081200-0000-4000-8000-00000000000a','a0081200-0000-4000-8000-00000000000a');
 insert into juntia_data.net_worth_items(id,owner_user_id,group_id,item_class,item_type,name,acquisition_minor,status,archived_at,version,created_by,updated_by) values
  ('e1101200-0000-4000-8000-000000000001','a0081200-0000-4000-8000-00000000000a',null,'asset','home','Casa restaurada',25000000000,'archived',now(),3,
   'a0081200-0000-4000-8000-00000000000a','a0081200-0000-4000-8000-00000000000a'),
  ('e1101200-0000-4000-8000-000000000002',null,'90081200-0000-4000-8000-000000000001','account','cdt','CDT de los dos',null,'active',null,2,
   'a0081200-0000-4000-8000-00000000000a','b0081200-0000-4000-8000-00000000000b');
 update juntia_data.net_worth_items set availability='term',maturity_date='2027-06-30' where id='e1101200-0000-4000-8000-000000000002';
 if p_order='deferred' then set constraints juntia_data.net_worth_snapshots_confirms_snapshot_id_fkey deferred; end if;
 if p_order in ('confirmer_first','deferred') then
  -- La que confirma, antes que la confirmada.
  insert into juntia_data.net_worth_snapshots(id,item_id,as_of_date,amount_minor,author_user_id,confirms_snapshot_id,created_at) values
   ('f1101200-0000-4000-8000-000000000002','e1101200-0000-4000-8000-000000000001','2025-02-01',38000000000,'b0081200-0000-4000-8000-00000000000b',
    'f1101200-0000-4000-8000-000000000001','2025-02-01 09:00:00-05');
 end if;
 insert into juntia_data.net_worth_snapshots(id,item_id,as_of_date,amount_minor,author_user_id,created_at,voided_at,voided_by) values
  ('f1101200-0000-4000-8000-000000000001','e1101200-0000-4000-8000-000000000001','2025-01-01',38000000000,'a0081200-0000-4000-8000-00000000000a',
   '2025-01-01 09:00:00-05',null,null),
  ('f1101200-0000-4000-8000-000000000003','e1101200-0000-4000-8000-000000000002','2025-01-01',500000000,'a0081200-0000-4000-8000-00000000000a',
   '2025-01-01 09:00:00-05','2025-01-02 09:00:00-05','b0081200-0000-4000-8000-00000000000b');
 if p_order='confirmed_first' then
  insert into juntia_data.net_worth_snapshots(id,item_id,as_of_date,amount_minor,author_user_id,confirms_snapshot_id,created_at) values
   ('f1101200-0000-4000-8000-000000000002','e1101200-0000-4000-8000-000000000001','2025-02-01',38000000000,'b0081200-0000-4000-8000-00000000000b',
    'f1101200-0000-4000-8000-000000000001','2025-02-01 09:00:00-05');
 end if;
 insert into juntia_data.net_worth_item_shares(item_id,user_id,percent) values
  ('e1101200-0000-4000-8000-000000000002','a0081200-0000-4000-8000-00000000000a',70),('e1101200-0000-4000-8000-000000000002','b0081200-0000-4000-8000-00000000000b',30);
 insert into juntia_data.net_worth_credit_links(credit_id,item_id,created_by) values
  ('c1101200-0000-4000-8000-000000000001','e1101200-0000-4000-8000-000000000001','a0081200-0000-4000-8000-00000000000a');
 set constraints all immediate;
 return 'ok';
end $$;
select is(pg_temp.undo('select pg_temp.s_net_worth_load(''confirmed_first'')'),'ok',
 'patrimonio · dueño: bien archivado en versión 3, foto anulada, «sin cambio» después de su confirmada, participación 70/30 y vínculo, sin suspender nada');
select is(pg_temp.undo('select pg_temp.s_net_worth_load(''deferred'')'),'ok','patrimonio · dueño: la que confirma antes que la confirmada, con la FK diferida al final');
select is(pg_temp.undo('select pg_temp.s_net_worth_load(''confirmer_first'')'),'23503','patrimonio · sin diferir la FK, la que confirma no va antes que la confirmada');
select is(pg_temp.undo($$insert into juntia_data.net_worth_items(owner_user_id,item_class,item_type,name,created_by,updated_by)
  values('a0081200-0000-4000-8000-00000000000a','account','home','Tipo alterado','a0081200-0000-4000-8000-00000000000a','a0081200-0000-4000-8000-00000000000a') returning 'ok'$$),
 '23514','patrimonio · una fila restaurada con un tipo de otra clase se rechaza (net_worth_items_type_of_class)');
select is(pg_temp.undo($$insert into juntia_data.net_worth_items(owner_user_id,item_class,item_type,name,final_price_minor,created_by,updated_by)
  values('a0081200-0000-4000-8000-00000000000a','asset','home','Precio alterado',100,'a0081200-0000-4000-8000-00000000000a','a0081200-0000-4000-8000-00000000000a') returning 'ok'$$),
 '23514','patrimonio · una fila restaurada con precio final fuera de sobre planos se rechaza');
-- 011 · T007 (ADR-024 §6; Plan R9): la restauración conoce las dos tablas de Flujo y las carga SIN suspender ningún
-- trigger: el guardián del vínculo y el del gasto esencial eximen al dueño de la tabla, con filas válidas. Un vínculo
-- desvinculado (item_id nulo, versión 3) y una declaración con fecha anterior al reloj se restauran tal cual. El ensayo con
-- el texto real del protocolo va en tests/integration/restore-cash-flow.test.ts (T016).
select has_table('juntia_data'::name,t::name,'la restauración carga '||t) from unnest(array['goal_account_links','essential_expense_declarations']) t;
select is((select count(*)::int from pg_trigger t where not t.tgisinternal and t.tgenabled='O' and (t.tgrelid,t.tgname) in (
  ('juntia_data.goal_account_links'::regclass,'goal_account_links_guard'),('juntia_data.goal_account_links'::regclass,'goal_account_links_no_truncate'),
  ('juntia_data.essential_expense_declarations'::regclass,'essential_expense_guard'),
  ('juntia_data.essential_expense_declarations'::regclass,'essential_expense_no_truncate'))),4,'flujo · los cuatro triggers existen, activos, con su nombre');
select is((select count(*)::int from pg_trigger where not tgisinternal and tgrelid in('juntia_data.goal_account_links'::regclass,
  'juntia_data.essential_expense_declarations'::regclass)),4,'flujo · no hay otros triggers en las dos tablas, ni suspendidos');
select is((select array_agg(distinct confrelid::regclass::text order by confrelid::regclass::text) from pg_constraint
  where conrelid=t.r and contype='f'),t.want,'flujo · '||t.r::text||' referencia '||array_to_string(t.want,', ')||': la carga los pone antes')
 from (values ('juntia_data.goal_account_links'::regclass,array['auth.users','juntia_data.net_worth_items','juntia_data.savings_goals']),
  ('juntia_data.essential_expense_declarations'::regclass,array['auth.users','juntia_data.groups'])) t(r,want);
select ok(pg_get_constraintdef((select oid from pg_constraint where conrelid='juntia_data.audit_events'::regclass and conname='audit_events_entity_type_check'))
  ~ 'essential_expense','flujo · la auditoría se restaura: audit_events admite goal_account_link y essential_expense');
select is(pg_temp.undo($q$with i as (insert into juntia_data.net_worth_items(id,owner_user_id,item_class,item_type,name,created_by,updated_by)
   values('e1101200-0000-4000-8000-0000000000f1','a0081200-0000-4000-8000-00000000000a','account','savings','Ahorros restaurados',
    'a0081200-0000-4000-8000-00000000000a','a0081200-0000-4000-8000-00000000000a') returning id),
  l as (insert into juntia_data.goal_account_links(goal_id,item_id,version,created_by,created_at,updated_by,updated_at)
   values('60081200-0000-4000-8000-0000000000a1',null,3,'a0081200-0000-4000-8000-00000000000a','2025-01-01 09:00:00-05',
    'b0081200-0000-4000-8000-00000000000b','2025-02-01 09:00:00-05') returning 1),
  d as (insert into juntia_data.essential_expense_declarations(owner_user_id,group_id,amount_minor,declared_on,author_user_id,created_at) values
   ('a0081200-0000-4000-8000-00000000000a',null,195000000,'2025-01-01','a0081200-0000-4000-8000-00000000000a','2025-01-01 09:00:00-05'),
   (null,'90081200-0000-4000-8000-000000000001',300000000,'2025-01-02','b0081200-0000-4000-8000-00000000000b','2025-01-02 09:00:00-05') returning 1)
  select 'ok' from (select count(*) from l) a,(select count(*) from d) b,(select count(*) from i) c$q$),'ok',
 'flujo · dueño: un vínculo desvinculado en versión 3 y dos declaraciones, sin suspender nada');
select is(pg_temp.undo($q$insert into juntia_data.essential_expense_declarations(owner_user_id,amount_minor,declared_on,author_user_id)
  values('a0081200-0000-4000-8000-00000000000a',150,'2025-01-01','a0081200-0000-4000-8000-00000000000a') returning 'ok'$q$),'23514',
 'flujo · una declaración restaurada con un importe que no es de pesos enteros se rechaza');
select is(pg_temp.undo($q$insert into juntia_data.goal_account_links(goal_id,item_id,version,created_by,updated_by)
  values('60081200-0000-4000-8000-0000000000a1',null,0,'a0081200-0000-4000-8000-00000000000a','a0081200-0000-4000-8000-00000000000a') returning 'ok'$q$),'23514',
 'flujo · un vínculo restaurado con versión 0 se rechaza');
-- 012 · T007 (ADR-025; Plan R8): la restauración conoce las cuatro tablas de Proyecciones y las carga SIN suspender ningún
-- trigger: los tres guardianes eximen al dueño de la tabla. Unos supuestos con fecha anterior al reloj, una marca quitada
-- en versión 3 y un escenario con un ajuste cuya fecha ya pasó y cuya recurrencia ya no existe se restauran tal cual. El
-- ensayo con el texto real del protocolo va en tests/integration/restore-projections.test.ts (T016).
create temp table projection_tables(r regclass,want text[]);
insert into projection_tables values ('juntia_data.projection_base_assumptions',array['auth.users','juntia_data.groups']),
 ('juntia_data.projection_asset_payment_marks',array['auth.users','juntia_data.groups']),
 ('juntia_data.projection_scenarios',array['auth.users','juntia_data.groups']),
 ('juntia_data.projection_adjustments',array['auth.users','juntia_data.projection_scenarios']);
select is((select count(*)::int from pg_trigger t join projection_tables x on x.r=t.tgrelid where not t.tgisinternal and t.tgenabled='O'),8,
 'proyecciones · ocho triggers, todos activos: tres guardianes, el de las posiciones y cuatro que impiden truncar');
select is((select count(*)::int from pg_constraint where connamespace='juntia_data'::regnamespace and contype in ('p','u','x') and condeferrable),0,
 'ninguna unicidad diferible: el respaldo carga con ON CONFLICT DO NOTHING, que no las admite');
select is((select array_agg(distinct c.confrelid::regclass::text order by c.confrelid::regclass::text) from pg_constraint c
  where c.conrelid=t.r and c.contype='f'),t.want,'proyecciones · '||t.r::text||' referencia '||array_to_string(t.want,', ')||': la carga los pone antes')
 from projection_tables t;
select ok((select pg_get_constraintdef(oid) from pg_constraint where conrelid='juntia_data.audit_events'::regclass and conname='audit_events_entity_type_check')
  ~ 'projection_scenario','proyecciones · la auditoría se restaura: audit_events admite las tres entidades');
select is(pg_temp.undo($q$with a as (insert into juntia_data.projection_base_assumptions(owner_user_id,group_id,start_groups,other_expenses_kind,
    include_partner_share,default_horizon_months,declared_on,author_user_id) values
   ('a0081200-0000-4000-8000-00000000000a',null,array['on_demand'],'none',true,12,'2025-01-01','a0081200-0000-4000-8000-00000000000a'),
   (null,'90081200-0000-4000-8000-000000000001',null,'none',null,60,'2025-01-02','b0081200-0000-4000-8000-00000000000b') returning 1),
  m as (insert into juntia_data.projection_asset_payment_marks(rule_id,item_id,owner_user_id,version,created_by,updated_by)
   values('e1201200-0000-4000-8000-0000000000f1',null,'a0081200-0000-4000-8000-00000000000a',3,
    'a0081200-0000-4000-8000-00000000000a','a0081200-0000-4000-8000-00000000000a') returning 1),
  s as (insert into juntia_data.projection_scenarios(id,owner_user_id,name,horizon_months,version,created_by,updated_by)
   values('e1201200-0000-4000-8000-0000000000e1','a0081200-0000-4000-8000-00000000000a','Restaurado',12,4,
    'a0081200-0000-4000-8000-00000000000a','a0081200-0000-4000-8000-00000000000a') returning id),
  j as (insert into juntia_data.projection_adjustments(id,scenario_id,position,kind,rule_id,amount_minor,starts_on,created_by)
   select 'e1201200-0000-4000-8000-0000000000d1',s.id,1,'expense_monthly','e1201200-0000-4000-8000-0000000000f2',0,'2025-01-01',
    'a0081200-0000-4000-8000-00000000000a' from s returning 1)
  select 'ok' from (select count(*) from a) x,(select count(*) from m) y,(select count(*) from j) z$q$),'ok',
 'proyecciones · dueño: supuestos con fecha pasada, marca quitada y un ajuste vencido y sin su recurrencia, sin suspender nada');
select is(pg_temp.undo($q$insert into juntia_data.projection_scenarios(owner_user_id,name,horizon_months,created_by,updated_by)
  values('a0081200-0000-4000-8000-00000000000a','Fuera de rango',61,'a0081200-0000-4000-8000-00000000000a','a0081200-0000-4000-8000-00000000000a') returning 'ok'$q$),
 '23514','proyecciones · un escenario restaurado con un horizonte de 61 se rechaza');
select * from finish();
rollback;
