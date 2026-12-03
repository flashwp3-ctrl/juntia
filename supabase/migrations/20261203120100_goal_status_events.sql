-- 007 · Recurrentes · migración 2 (PR A1; T027). Historia de estados de la meta y su escritura protegida.
-- ADR-018 §3.1; data-model §6; research R2, R20; F141-8, F141-21, F142-2; regla 11. En el orden de T027: el rol existe
-- antes que la política que lo nombra, y los permisos temporales se revocan en esta misma migración.
-- No modifica ninguna función de MVP-1 ni de Planes: goals_guard_transition y goal_void_reactivate no se tocan. Ni la
-- función ni los triggers de esta migración leen o escriben recurrencias (ADR-016 §11.2).

-- 1. El rol: sin login, sin BYPASSRLS y sin heredar juntia_writer (R20; F141-21). Los roles sobreviven a `db reset`,
--    así que se crea si falta, como juntia_outing_relay. 15a comprueba el catálogo.
do $$ begin
 if not exists(select 1 from pg_roles where rolname='juntia_goal_history') then
  create role juntia_goal_history nologin nobypassrls nosuperuser nocreatedb nocreaterole noreplication;
 end if;
end $$;

-- 2. La tabla, de solo inserción. goal_version es el cursor: NEW.version de la meta, que toda transición incrementa.
create table juntia_data.goal_status_events (
 goal_id uuid not null references juntia_data.savings_goals(id),
 goal_version integer not null check(goal_version>=1),
 status text not null check(status in ('active','completed','archived')),
 occurred_at timestamptz not null default clock_timestamp(),
 primary key(goal_id,goal_version)
);

-- 3. RLS.
alter table juntia_data.goal_status_events enable row level security;

-- 4. Políticas. La única para el rol de la historia es la de inserción; el trigger ya decide qué fila se inserta.
--    Lectura con la RLS de la meta: la ve quien ve la meta (ADR-018 §3.1, punto 4).
create policy goal_status_events_insert on juntia_data.goal_status_events for insert to juntia_goal_history with check(true);
create policy goal_status_events_read on juntia_data.goal_status_events for select to authenticated,juntia_writer
 using(exists(select 1 from juntia_data.savings_goals g where g.id=goal_id));

-- 5. Permisos mínimos, todos explícitos. Ningún rol de la app tiene insert, update, delete ni truncate.
revoke all on juntia_data.goal_status_events from public,anon,authenticated,juntia_writer;
grant select on juntia_data.goal_status_events to authenticated,juntia_writer;
grant usage on schema juntia_data,juntia_private to juntia_goal_history;
grant insert on juntia_data.goal_status_events to juntia_goal_history;

-- 6. Sin cambios posteriores: update y delete, solo como dueño de la tabla (borrado de cuenta; ADR-018 §3.1, punto 3).
create function juntia_private.goal_status_events_guard() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if current_user=(select pg_catalog.pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid=tg_relid) then
  return case when tg_op='DELETE' then old else new end;
 end if;
 raise exception using errcode='JT222',message='appendOnly';
end $$;
revoke all on function juntia_private.goal_status_events_guard() from public,anon,authenticated,juntia_writer;
create trigger goal_status_events_guard before update or delete on juntia_data.goal_status_events for each row execute function juntia_private.goal_status_events_guard();
create trigger goal_status_events_no_truncate before truncate on juntia_data.goal_status_events for each statement execute function juntia_private.planning_append_only();

-- 7. Permisos temporales para transferir la propiedad (regla 11: se revocan en el paso 12).
grant create on schema juntia_private to juntia_goal_history;
grant juntia_goal_history to postgres;

-- 8. La función del trigger: security definer del rol de la historia, sin execute para nadie. Usa NEW y OLD, así que no
--    lee savings_goals. Inserta cuando el estado cambia de verdad, también en la reactivación de goal_void_reactivate.
create function juntia_private.record_goal_status_event() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.status is distinct from new.status then
  insert into juntia_data.goal_status_events(goal_id,goal_version,status,occurred_at) values(new.id,new.version,new.status,clock_timestamp());
 end if;
 return null;
end $$;
revoke all on function juntia_private.record_goal_status_event() from public,anon,authenticated,juntia_writer;
alter function juntia_private.record_goal_status_event() owner to juntia_goal_history;
-- 9. El trigger de la historia, en la misma transacción que la transición. Se crea antes de quitar el execute al dueño:
--    CREATE TRIGGER exige execute a quien lo crea (el migrador, miembro temporal del rol); al dispararse no se comprueba.
create trigger savings_goals_status_event after update of status on juntia_data.savings_goals for each row execute function juntia_private.record_goal_status_event();
revoke all on function juntia_private.record_goal_status_event() from juntia_goal_history;

-- 10. goals_guard_version, independiente de goals_guard_transition (que no se toca): la versión no retrocede nunca, y un
--     cambio de estado exige incrementarla (ADR-018 §3.1, contrato de integridad 1 y 2; F110-9).
create function juntia_private.goals_guard_version() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.version<old.version or (new.status is distinct from old.status and new.version<=old.version) then
  raise exception using errcode='JT214',message='goalTransitionNotAllowed';
 end if;
 return new;
end $$;
revoke all on function juntia_private.goals_guard_version() from public,anon,authenticated,juntia_writer;
create trigger goals_guard_version before update on juntia_data.savings_goals for each row execute function juntia_private.goals_guard_version();

-- 11. Siembra, como dueño de la tabla: un evento por cada meta ya lograda o archivada, con su fecha y su versión actual.
insert into juntia_data.goal_status_events(goal_id,goal_version,status,occurred_at)
select g.id,g.version,g.status,coalesce(g.completed_at,g.archived_at) from juntia_data.savings_goals g where g.status in ('completed','archived');

-- 12. Revocación en la misma migración: el rol queda sin miembros y sin create.
revoke juntia_goal_history from postgres;
revoke create on schema juntia_private from juntia_goal_history;
