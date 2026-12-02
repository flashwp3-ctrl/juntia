-- 006 · T041 (AGENTS §17; autorizado el 30 nov 2026, «autoriza»). Reactivación dentro de la misma transacción: si algo
-- falla antes del COMMIT, psql -1 revierte también la suspensión. Después se comprueba que los dos triggers quedan
-- activos; check-invariants.sql valida a continuación lo que esos triggers habrían exigido (invariante outing-tag).
SET CONSTRAINTS ALL IMMEDIATE;
ALTER TABLE juntia_data.outing_transactions ENABLE TRIGGER outing_tags_compatible;
ALTER TABLE juntia_data.outing_transactions ENABLE TRIGGER outing_tags_closed_guard;
do $restore_protocol$
begin
 if (select count(*) from pg_trigger where tgrelid='juntia_data.outing_transactions'::regclass and not tgisinternal and tgenabled='O'
  and tgname in('outing_tags_compatible','outing_tags_closed_guard'))<>2
 then raise exception 'RESTORE_PROTOCOL: triggers de Planes no reactivados';end if;
end $restore_protocol$;
SET CONSTRAINTS ALL IMMEDIATE;
