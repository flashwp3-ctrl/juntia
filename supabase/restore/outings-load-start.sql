-- 006 · T041. Cambio del protocolo de restauración (AGENTS §17), autorizado por los fundadores el 30 nov 2026
-- («autoriza»; research R15). Mismo patrón que planning-load-*.sql: solo dentro de psql -1 / BEGIN, y el respaldo
-- original no cambia. Se suspenden por nombre los dos triggers de la etiqueta que rechazarían filas históricas legítimas:
-- la etiqueta de un gasto anulado (Q22) y la de un plan cerrado. Las etiquetas se cargan tal cual: no pasan por la
-- excepción del relevo ni crean eventos (el de la cascada solo actúa al borrar, y no se toca).
do $restore_protocol$
begin
 if (select count(*) from pg_trigger where tgrelid='juntia_data.outing_transactions'::regclass and not tgisinternal and tgenabled='O'
  and tgname in('outing_tags_compatible','outing_tags_closed_guard'))<>2
 then raise exception 'RESTORE_PROTOCOL: propiedades iniciales inesperadas (Planes)';end if;
end $restore_protocol$;
ALTER TABLE juntia_data.outing_transactions DISABLE TRIGGER outing_tags_compatible;
ALTER TABLE juntia_data.outing_transactions DISABLE TRIGGER outing_tags_closed_guard;
