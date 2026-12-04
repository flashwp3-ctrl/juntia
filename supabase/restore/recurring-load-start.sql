-- 007 · T042 (research R14; F141-5, F141-20, F142-5). El camino administrativo del ancla histórica: con este indicador,
-- y solo como dueño de la tabla, el trigger recurring_rules_anchor acepta el goal_ack_version respaldado aunque la meta ya
-- no esté activa (una meta lograda o archivada después de su último aporte confirmado). set_config(…, true) es local a la
-- transacción: el ordenador lo emite dentro del mismo psql -1 que carga los datos, antes de recurring_rules, y
-- recurring-load-end.sql lo apaga antes de check-invariants.sql. No suspende ningún trigger: los de las seis tablas solo
-- exigen compatibilidad estática, que las filas respaldadas ya cumplen.
do $restore_protocol$
begin
 if coalesce(current_setting('juntia.restore_load',true),'')='on'
  or (select count(*) from pg_trigger where tgrelid='juntia_data.recurring_rules'::regclass and not tgisinternal and tgenabled='O'
   and tgname='recurring_rules_anchor')<>1
 then raise exception 'RESTORE_PROTOCOL: propiedades iniciales inesperadas (Recurrentes)';end if;
end $restore_protocol$;
SELECT pg_catalog.set_config('juntia.restore_load','on',true);
