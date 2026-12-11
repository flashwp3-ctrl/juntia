-- 008 · T040 (ADR-021 §7.4, F172-2b; research R11; autorizado por F-2, AGENTS §17). En este orden, dentro de la misma
-- transacción y al principio de los finales:
-- 1. Drena solo la restricción diferida del mes, por su nombre calificado (nunca ALL): corre sus eventos encolados
--    mientras la excepción sigue activa y no adelanta las diferidas de P0 ni de otros protocolos.
-- 2. La devuelve a diferida.
-- 3. Apaga el indicador y comprueba que quedó apagado. Después ya no hay inserciones en las cinco tablas, así que el
--    paso posterior que vuelve inmediatas todas las restricciones (planning-load-end.sql o el cierre de los dos caminos)
--    no encuentra eventos de esta restricción. check-invariants.sql corre a continuación y vuelve a comprobar el indicador.
SET CONSTRAINTS juntia_data.distribution_revisions_month_final IMMEDIATE;
SET CONSTRAINTS juntia_data.distribution_revisions_month_final DEFERRED;
SELECT pg_catalog.set_config('juntia.distribution_restore_load','off',true);
do $restore_protocol$
begin
 if coalesce(current_setting('juntia.distribution_restore_load',true),'')='on' then raise exception 'RESTORE_PROTOCOL: indicador de Distribución activo';end if;
end $restore_protocol$;
