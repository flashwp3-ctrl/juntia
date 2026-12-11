-- 008 · T040 (ADR-021 §7.4; research R11). Cambio del protocolo de restauración autorizado por F-2: «Sí, ya lo autoriza
-- (Recomendado)», Alejandro, 10 de diciembre de 2026 (AGENTS §17). El camino administrativo de las revisiones
-- históricas, con el mismo patrón que el ancla de Recurrentes (recurring-load-start.sql), pero con su propio indicador,
-- juntia.distribution_restore_load: nunca el de Recurrentes, que recurring-load-start.sql exige apagado al empezar
-- (con los dos módulos en la misma carga, compartirlo haría fallar el segundo inicio). Solo tres triggers lo reconocen,
-- solo en insert y solo si current_user es el dueño de la tabla: el del mes contra el reloj, su restricción diferida y
-- el de la pareja activa al escribir. No suspende ningún trigger. set_config(…, true) es local a la transacción: el
-- ordenador lo emite dentro del mismo psql -1 que carga los datos, al final de los inicios, y distribution-load-end.sql
-- lo apaga al principio de los finales, antes de check-invariants.sql.
do $restore_protocol$
begin
 if coalesce(current_setting('juntia.distribution_restore_load',true),'')='on'
  or (select count(*) from pg_trigger t where not t.tgisinternal and t.tgenabled='O' and (t.tgrelid,t.tgname) in (
   ('juntia_data.distributions'::regclass,'distributions_guard'),('juntia_data.distributions'::regclass,'distributions_no_truncate'),
   ('juntia_data.distribution_revisions'::regclass,'distribution_revisions_insert_only'),('juntia_data.distribution_revisions'::regclass,'distribution_revisions_no_truncate'),
   ('juntia_data.distribution_revisions'::regclass,'distribution_revisions_month_guard'),('juntia_data.distribution_revisions'::regclass,'distribution_revisions_month_final'),
   ('juntia_data.distribution_revisions'::regclass,'distribution_revisions_context'),
   ('juntia_data.distribution_allocations'::regclass,'distribution_allocations_insert_only'),('juntia_data.distribution_allocations'::regclass,'distribution_allocations_no_truncate'),
   ('juntia_data.distribution_allocations'::regclass,'distribution_allocations_context'),
   ('juntia_data.distribution_provision_marks'::regclass,'distribution_provision_marks_insert_only'),('juntia_data.distribution_provision_marks'::regclass,'distribution_provision_marks_no_truncate'),
   ('juntia_data.distribution_provision_marks'::regclass,'distribution_provision_marks_context'),
   ('juntia_data.distribution_shared_figures'::regclass,'distribution_shared_figures_insert_only'),('juntia_data.distribution_shared_figures'::regclass,'distribution_shared_figures_no_truncate'),
   ('juntia_data.distribution_shared_figures'::regclass,'distribution_shared_figures_pair')))<>16
  or not exists(select 1 from pg_constraint where conrelid='juntia_data.distribution_revisions'::regclass and conname='distribution_revisions_month_final'
   and contype='t' and condeferrable and condeferred)
 then raise exception 'RESTORE_PROTOCOL: propiedades iniciales inesperadas (Distribución)';end if;
end $restore_protocol$;
SELECT pg_catalog.set_config('juntia.distribution_restore_load','on',true);
