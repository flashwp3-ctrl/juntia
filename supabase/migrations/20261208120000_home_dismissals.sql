-- 007 · Recurrentes · migración de B (PR B1; T084; D4). El descarte del módulo «Por confirmar» de Inicio (C-4; P-10).
-- data-model §8; contracts/db-api.md, «B y C»; research R3, R11, R14; F141-7, F141-23.
--
-- La marca es el CONJUNTO de entradas reconocidas (rule_id, position, entered_at), no una fecha (F141-7). Lo guarda
-- dismiss_home_pending como la intersección de lo que la persona vio con lo que el servidor ve en ese momento, y
-- home_pending_module muestra el módulo si alguna entrada actual no está en ese conjunto (R11).
--
-- No redefine ninguna función de MVP-1, de Planes ni de A1 (regla 7): solo llama a public.recurring_pending, que ya
-- tiene la precedencia de estados (ADR-016 §5) y devuelve las tres marcas de tiempo que R11 necesita
-- (effective_voided_at, unskipped_at y rule_created_at). La tabla queda fuera de la exportación financiera y dentro del
-- borrado de cuenta y del restaurador (R14; T085).

-- Permiso temporal para transferir la propiedad a juntia_writer (regla 11: se revoca al final de esta migración).
grant create on schema juntia_private to juntia_writer;

-- =====================================================================================================================
-- Tabla (data-model §8).
-- =====================================================================================================================
create table juntia_data.home_dismissals (
 user_id uuid not null references auth.users(id),
 context text not null check(context in ('me','us')),
 acknowledged jsonb not null default '[]'::jsonb check(jsonb_typeof(acknowledged)='array'),
 dismissed_at timestamptz not null default clock_timestamp(),
 primary key(user_id,context)
);
comment on table juntia_data.home_dismissals is
 'Descarte del módulo «Por confirmar» de Inicio, por persona y contexto (C-4; D4). No es un dato financiero: fuera de la exportación.';

alter table juntia_data.home_dismissals enable row level security;
revoke all on juntia_data.home_dismissals from public,anon,authenticated;
-- authenticated no tiene usage sobre juntia_data (C3): solo la lee a través de home_pending_module, de cuerpo SQL estándar.
grant select on juntia_data.home_dismissals to authenticated;
grant select,insert,update(acknowledged,dismissed_at) on juntia_data.home_dismissals to juntia_writer;
-- Solo su dueña la lee y la escribe; nadie la borra salvo el borrado administrativo de cuentas (dueño de la tabla).
create policy home_dismissals_read on juntia_data.home_dismissals for select to authenticated,juntia_writer
 using(user_id=(select auth.uid()));
create policy home_dismissals_insert on juntia_data.home_dismissals for insert to juntia_writer
 with check(user_id=(select auth.uid()));
create policy home_dismissals_update on juntia_data.home_dismissals for update to juntia_writer
 using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));

-- =====================================================================================================================
-- Lectura: el módulo de Inicio (contracts/db-api.md: `{own, couple, entries, show}`).
-- =====================================================================================================================
-- Contextos (R11): en Yo, las privadas propias (own) y, en la línea aparte, las compartidas (couple); en Nosotros, solo
-- las compartidas (couple). Nunca nada privado de la otra persona: recurring_pending ya filtra por contexto.
--
-- entered_at (R11; F141-23): el último momento YA OCURRIDO en que la instancia entró en «Por confirmar»:
--  - base: si está reabierta (D1 o P6), la anulación de su movimiento efectivo; si no, el mayor entre el inicio de su
--    día previsto en Bogotá (ya llegó: está pendiente) y la creación de su regla (una regla con fechas pasadas);
--  - si se deshizo una omisión después de la base, unskipped_at (D7).
-- Todos los candidatos son momentos pasados, así que entered_at nunca es una fecha futura. Viaja en UTC con
-- microsegundos y un formato fijo, para que el conjunto guardado se compare igual con cualquier zona de la sesión.
create function public.home_pending_module(p_context text) returns jsonb language sql stable security invoker set search_path=''
begin atomic
 with pend as (
  select x.context,x.rule_id,x."position",
   greatest(case when x.reopened then coalesce(x.effective_voided_at,x.rule_created_at)
     else greatest((x.planned_date::timestamp at time zone 'America/Bogota'),x.rule_created_at) end,
    x.unskipped_at) as entered_at
  from public.recurring_pending(p_context,null,null,null,null) x
  where p_context in ('me','us')
  union all
  select x.context,x.rule_id,x."position",
   greatest(case when x.reopened then coalesce(x.effective_voided_at,x.rule_created_at)
     else greatest((x.planned_date::timestamp at time zone 'America/Bogota'),x.rule_created_at) end,
    x.unskipped_at)
  from public.recurring_pending('us',null,null,null,null) x
  where p_context='me'),
 ent as (
  select p.context,jsonb_build_object('rule_id',p.rule_id,'position',p."position",
   'entered_at',to_char(p.entered_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')) as e
  from pend p),
 ack as (
  select coalesce((select d.acknowledged from juntia_data.home_dismissals d
   where d.user_id=(select auth.uid()) and d.context=p_context),'[]'::jsonb) as a)
 select case when p_context in ('me','us') then
  jsonb_build_object(
   'couple',(select count(*) from ent where ent.context='us'),
   'entries',coalesce((select jsonb_agg(ent.e order by ent.e->>'rule_id',(ent.e->>'position')::integer) from ent),'[]'::jsonb),
   'show',exists(select 1 from ent,ack where not ack.a @> jsonb_build_array(ent.e)))
  ||case when p_context='me' then jsonb_build_object('own',(select count(*) from ent where ent.context='me')) else '{}'::jsonb end
 end;
end;

revoke all on function public.home_pending_module(text) from public,anon,authenticated;
grant execute on function public.home_pending_module(text) to authenticated,juntia_writer;

-- =====================================================================================================================
-- Escritura: descartar (security definer, dueño juntia_writer; envoltorio invoker en public).
-- =====================================================================================================================
-- Guarda la intersección de p_entries con las entradas que quien llama ve AHORA en ese contexto (R11). Una entrada
-- ajena, inventada, repetida o mal formada no coincide con ninguna visible y se descarta sin error y sin revelar nada.
-- Sin idempotencia: repetir la llamada da el mismo resultado (upsert). Devuelve el módulo ya actualizado.
create function juntia_private.dismiss_home_pending(p_context text,p_entries jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=juntia_private.current_uid(); v_seen jsonb; v_ack jsonb;
begin
 if v_uid is null then raise exception using errcode='JT001',message='notAuthenticated'; end if;
 if p_context is null or p_context not in ('me','us') then raise exception using errcode='22023',message='invalidContext'; end if;
 v_seen:=public.home_pending_module(p_context)->'entries';
 select coalesce(jsonb_agg(s.e order by s.e->>'rule_id',(s.e->>'position')::integer),'[]'::jsonb) into v_ack
  from jsonb_array_elements(v_seen) s(e)
  where jsonb_typeof(p_entries)='array' and p_entries @> jsonb_build_array(s.e);
 insert into juntia_data.home_dismissals(user_id,context,acknowledged,dismissed_at)
  values(v_uid,p_context,v_ack,clock_timestamp())
  on conflict(user_id,context) do update set acknowledged=excluded.acknowledged,dismissed_at=excluded.dismissed_at;
 return public.home_pending_module(p_context);
end $$;

alter function juntia_private.dismiss_home_pending(text,jsonb) owner to juntia_writer;
revoke all on function juntia_private.dismiss_home_pending(text,jsonb) from public,anon,authenticated;
grant execute on function juntia_private.dismiss_home_pending(text,jsonb) to authenticated;

create function public.dismiss_home_pending(p_context text,p_entries jsonb) returns jsonb
language sql security invoker set search_path='' return juntia_private.dismiss_home_pending(p_context,p_entries);
revoke all on function public.dismiss_home_pending(text,jsonb) from public,anon,authenticated;
grant execute on function public.dismiss_home_pending(text,jsonb) to authenticated;

-- Regla 11: el permiso temporal se revoca en la misma migración.
revoke create on schema juntia_private from juntia_writer;
