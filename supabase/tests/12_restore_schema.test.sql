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
select * from finish();
rollback;
