-- 007 · T042 (research R14; F142-5). Apaga el indicador de la carga dentro de la misma transacción, antes de
-- check-invariants.sql, que comprueba que ya no está activo.
SELECT pg_catalog.set_config('juntia.restore_load','off',true);
do $restore_protocol$
begin
 if coalesce(current_setting('juntia.restore_load',true),'')='on' then raise exception 'RESTORE_PROTOCOL: indicador de Recurrentes activo';end if;
end $restore_protocol$;
