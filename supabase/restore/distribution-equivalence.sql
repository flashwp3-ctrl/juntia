-- 008 · T040 (ADR-021 §7.4; research R11). Solo del ensayo (scripts/restore-drill.sh), nunca de la carga: la
-- equivalencia funcional de la distribución. Para cada persona, contexto y mes del dataset, la huella de
-- distribution_screen y de todas las páginas de distribution_history, leídas como esa persona (set local role
-- authenticated y sus claims), incluida la proyección de la cifra que ve la otra persona. Se compara antes de copiar y
-- después de cada camino. Imprime una línea por persona y contexto: user_id|contexto|meses|md5. Termina en rollback.
-- Personas: las dueñas de Yo, las integrantes de las parejas con Nosotros y quienes tienen cifra. Contextos: me siempre;
-- us si la persona tiene hoy pareja activa. Meses: del primero de las revisiones al mes en curso + 12 (el horizonte).
begin;
do $equivalence$
declare
 persons uuid[]; months date[]; p uuid; ctx text; mth date; acc text; page jsonb; cursor_ text; result text[]:='{}';
 in_couple boolean;
begin
 select coalesce(array_agg(distinct x.u order by x.u),'{}') into persons from (
  select owner_user_id u from juntia_data.distributions where owner_user_id is not null
  union select m.user_id from juntia_data.distributions d join juntia_data.group_members m on m.group_id=d.group_id
  union select user_id from juntia_data.distribution_shared_figures) x;
 select array_agg(gs::date order by gs) into months from generate_series(
  (select least(min(r.month),min(r.written_month))::timestamp from juntia_data.distribution_revisions r),
  (date_trunc('month',juntia_private.distribution_today()::timestamp)+interval '12 months'),interval '1 month') gs;
 if months is null then perform set_config('juntia.distribution_equivalence','sin-distribucion',true); return; end if;
 foreach p in array persons loop
  select exists(select 1 from juntia_data.group_members m join juntia_data.groups g on g.id=m.group_id
   where m.user_id=p and m.status='active' and g.status='active') into in_couple;
  perform set_config('request.jwt.claims',json_build_object('sub',p,'role','authenticated')::text,true);
  foreach ctx in array case when in_couple then array['me','us'] else array['me'] end loop
   acc:='';
   set local role authenticated;
   foreach mth in array months loop
    acc:=acc||public.distribution_screen(ctx,mth)::text||E'\n';
   end loop;
   cursor_:=null;
   loop
    page:=public.distribution_history(ctx,cursor_,50);
    acc:=acc||page::text||E'\n';
    cursor_:=page->>'next_cursor';
    exit when cursor_ is null;
   end loop;
   reset role;
   result:=result||(p::text||'|'||ctx||'|'||cardinality(months)::text||'|'||md5(acc));
  end loop;
 end loop;
 perform set_config('juntia.distribution_equivalence',array_to_string(result,E'\n'),true);
end $equivalence$;
select current_setting('juntia.distribution_equivalence');
rollback;
