-- 006 · T001 · Sonda de ADR-015 V1 (research R11; tasks T001; F125-4, F127-1, F127-20, F127-21).
-- Decide cómo se construye la auditoría de la cascada: si falla, el PR A se para (fundadores, 30 nov 2026: «Sí, las dos»).
-- Reproduce la frontera real con objetos desechables (esquema sonda_v1), dentro de esta transacción, que termina en
-- rollback: Tomás como authenticated con su JWT → envoltorio público security invoker → función security definer de
-- juntia_writer → delete del plan bajo la RLS del plan → cascada referencial → trigger security definer de juntia_writer
-- → inserción de auditoría bajo la RLS de la auditoría, con OLD, actor Tomás y visible_to_user_id = Sara.
-- La prueba definitiva con las tablas reales es T008 (14_outings.test.sql).
begin;
select no_plan();

-- 1. Montaje, como dueño. Personas y pareja hipotéticas (sin auth.users: las tablas desechables no tienen FK a Auth).
create schema sonda_v1;
create table sonda_v1.m(group_id uuid not null, user_id uuid not null, primary key(group_id, user_id));
create table sonda_v1.p(id uuid primary key, group_id uuid not null);
create table sonda_v1.c(
  transaction_id uuid primary key,
  outing_id uuid not null references sonda_v1.p(id) on delete cascade,
  tagged_by uuid not null,
  private_owner_user_id uuid
);
create table sonda_v1.a(
  id bigint generated always as identity primary key,
  actor_user_id uuid not null,
  entity_type text not null,
  entity_id uuid not null,
  action text not null,
  "after" jsonb,
  visible_to_user_id uuid
);
insert into sonda_v1.m values
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','11111111-1111-4111-8111-111111111111'),
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','22222222-2222-4222-8222-222222222222');
insert into sonda_v1.p values
 ('b1111111-bbbb-4bbb-8bbb-bbbbbbbbbbbb','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
 ('b2222222-bbbb-4bbb-8bbb-bbbbbbbbbbbb','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
-- Plan 1: una etiqueta compartida (de Tomás) y una privada de Sara. Plan 2: igual, para el negativo sin JWT.
insert into sonda_v1.c values
 ('c1111111-cccc-4ccc-8ccc-cccccccccccc','b1111111-bbbb-4bbb-8bbb-bbbbbbbbbbbb','22222222-2222-4222-8222-222222222222',null),
 ('c1111112-cccc-4ccc-8ccc-cccccccccccc','b1111111-bbbb-4bbb-8bbb-bbbbbbbbbbbb','11111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-111111111111'),
 ('c2222221-cccc-4ccc-8ccc-cccccccccccc','b2222222-bbbb-4bbb-8bbb-bbbbbbbbbbbb','22222222-2222-4222-8222-222222222222',null),
 ('c2222222-cccc-4ccc-8ccc-cccccccccccc','b2222222-bbbb-4bbb-8bbb-bbbbbbbbbbbb','11111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-111111111111');

-- Permisos con la forma de juntia_data: authenticated solo lee lo que la RLS deja; escribe solo juntia_writer.
alter table sonda_v1.m enable row level security;
alter table sonda_v1.p enable row level security;
alter table sonda_v1.c enable row level security;
alter table sonda_v1.a enable row level security;
revoke all on all tables in schema sonda_v1 from public, anon, authenticated;
grant usage on schema sonda_v1 to authenticated, juntia_writer;
grant select on sonda_v1.m, sonda_v1.p, sonda_v1.c to authenticated;
grant select on sonda_v1.m, sonda_v1.p, sonda_v1.c to juntia_writer;
grant delete on sonda_v1.p to juntia_writer;
grant insert on sonda_v1.a to juntia_writer;
create policy m_read on sonda_v1.m for select to authenticated, juntia_writer using (user_id = (select auth.uid()));
-- RLS del plan como la de outings: lectura de la integrante y, para juntia_writer, lectura y borrado acotados al ámbito.
create policy p_read on sonda_v1.p for select to authenticated, juntia_writer
 using (exists (select 1 from sonda_v1.m where m.group_id = p.group_id and m.user_id = (select auth.uid())));
create policy p_writer_delete on sonda_v1.p for delete to juntia_writer
 using (exists (select 1 from sonda_v1.m where m.group_id = p.group_id and m.user_id = (select auth.uid())));
-- RLS de la etiqueta como la de outing_transactions: la privada solo la ve su dueña; la compartida, las integrantes.
create policy c_read on sonda_v1.c for select to authenticated, juntia_writer using (
  private_owner_user_id = (select auth.uid())
  or (private_owner_user_id is null and exists (
    select 1 from sonda_v1.p join sonda_v1.m on m.group_id = p.group_id
    where p.id = c.outing_id and m.user_id = (select auth.uid())))
);
-- RLS de la auditoría como la de audit_events: sin lectura para authenticated; inserta solo juntia_writer, con su actor.
create policy a_writer_insert on sonda_v1.a for insert to juntia_writer with check (actor_user_id = (select auth.uid()));

-- Permiso temporal para transferir la propiedad (PostgreSQL exige CREATE en el esquema al nuevo dueño); se revoca abajo.
grant create on schema sonda_v1 to juntia_writer;

-- Función interna security definer de juntia_writer que borra el plan, y su envoltorio público security invoker.
create function sonda_v1.delete_plan_internal(p_plan uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  delete from sonda_v1.p where id = p_plan;
  get diagnostics n = row_count;
  return n;
end $$;
alter function sonda_v1.delete_plan_internal(uuid) owner to juntia_writer;
revoke all on function sonda_v1.delete_plan_internal(uuid) from public, anon, authenticated;
grant execute on function sonda_v1.delete_plan_internal(uuid) to authenticated;
create function sonda_v1.delete_plan(p_plan uuid) returns integer
language sql security invoker set search_path = '' return sonda_v1.delete_plan_internal(p_plan);
revoke all on function sonda_v1.delete_plan(uuid) from public, anon;
grant execute on function sonda_v1.delete_plan(uuid) to authenticated;

-- Trigger de auditoría de la cascada, security definer de juntia_writer: solo lee OLD; falla sin actor (current_uid()
-- nulo). Usa juntia_private.current_uid(), que es lo que permite ADR-013 §2.3 a un definer de juntia_writer.
create function sonda_v1.cascade_audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare uid uuid := juntia_private.current_uid();  -- ADR-013 §2.3: como las funciones reales, sin USAGE sobre auth
begin
  if exists (select 1 from sonda_v1.p where id = old.outing_id) or old.private_owner_user_id is null then
    return old;
  end if;
  if uid is null then
    raise exception using errcode = '42501', message = 'cascadeAuditWithoutActor';
  end if;
  insert into sonda_v1.a(actor_user_id, entity_type, entity_id, action, "after", visible_to_user_id)
  values (uid, 'outing_tag', old.transaction_id, 'untag',
          jsonb_build_object('outing_id', old.outing_id, 'transaction_id', old.transaction_id, 'tagged_by', old.tagged_by),
          old.private_owner_user_id);
  return old;
end $$;
alter function sonda_v1.cascade_audit() owner to juntia_writer;
revoke all on function sonda_v1.cascade_audit() from public, anon, authenticated;
create trigger c_cascade_audit after delete on sonda_v1.c for each row execute function sonda_v1.cascade_audit();

revoke create on schema sonda_v1 from juntia_writer;

select is((select proowner::regrole::text from pg_proc where oid = 'sonda_v1.delete_plan_internal(uuid)'::regprocedure),
  'juntia_writer', 'la función interna es propiedad de juntia_writer');
select is((select proowner::regrole::text from pg_proc where oid = 'sonda_v1.cascade_audit()'::regprocedure),
  'juntia_writer', 'el trigger de auditoría es propiedad de juntia_writer');
select ok(not has_schema_privilege('juntia_writer', 'sonda_v1', 'create'), 'no sobrevive el CREATE temporal');

-- 2. Antes del borrado, como Tomás (authenticated con su JWT).
select ok(has_table_privilege('authenticated', 'sonda_v1.c', 'select'),
  'authenticated tiene SELECT sobre la etiqueta: un rechazo viene de la RLS, no de los permisos');
set local "request.jwt.claims" = '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}';
set local role authenticated;
select is(auth.uid(), '22222222-2222-4222-8222-222222222222'::uuid, 'actúa Tomás');
select is((select count(*) from sonda_v1.c where transaction_id = 'c1111111-cccc-4ccc-8ccc-cccccccccccc'), 1::bigint,
  'control positivo: Tomás lee la etiqueta compartida que le corresponde');
select is((select count(*) from sonda_v1.c where transaction_id = 'c1111112-cccc-4ccc-8ccc-cccccccccccc'), 0::bigint,
  'Tomás no lee la etiqueta privada de Sara');
select throws_ok('select count(*) from sonda_v1.a', '42501', null, 'Tomás no puede leer la auditoría: sin SELECT, como audit_events');

-- 3. El borrado: Tomás por el envoltorio público → definer de juntia_writer → delete bajo la RLS del plan.
select is(sonda_v1.delete_plan('b1111111-bbbb-4bbb-8bbb-bbbbbbbbbbbb'), 1, 'Tomás elimina el plan 1 por la frontera real');
reset role;

-- 4. Qué se afirma, como dueño.
select is((select count(*) from sonda_v1.c where outing_id = 'b1111111-bbbb-4bbb-8bbb-bbbbbbbbbbbb'), 0::bigint,
  'la cascada borró físicamente las dos etiquetas, también la privada ajena');
select is((select count(*) from sonda_v1.a), 1::bigint, 'un solo evento: el de la etiqueta privada; la compartida no se audita aquí');
select is((select actor_user_id from sonda_v1.a), '22222222-2222-4222-8222-222222222222'::uuid, 'el actor es Tomás, el real');
select is((select visible_to_user_id from sonda_v1.a), '11111111-1111-4111-8111-111111111111'::uuid,
  'el evento queda clasificado para Sara');
select is((select "after" from sonda_v1.a),
  jsonb_build_object('outing_id','b1111111-bbbb-4bbb-8bbb-bbbbbbbbbbbb','transaction_id','c1111112-cccc-4ccc-8ccc-cccccccccccc',
                     'tagged_by','11111111-1111-4111-8111-111111111111'),
  'el trigger recibió OLD completo');
select is((select entity_id from sonda_v1.a), 'c1111112-cccc-4ccc-8ccc-cccccccccccc'::uuid, 'el entity_id es el gasto de la etiqueta');

-- Negativo sin JWT: se limpian los claims, auth.uid() es nulo antes de operar, y el trigger falla sin dejar evento.
set local "request.jwt.claims" = '{}';
select ok(auth.uid() is null, 'sin claims, auth.uid() es nulo');
select throws_ok($$delete from sonda_v1.p where id = 'b2222222-bbbb-4bbb-8bbb-bbbbbbbbbbbb'$$, '42501', 'cascadeAuditWithoutActor',
  'sin actor, la auditoría de la cascada falla');
select is((select count(*) from sonda_v1.c where outing_id = 'b2222222-bbbb-4bbb-8bbb-bbbbbbbbbbbb'), 2::bigint,
  'el borrado fallido no dejó nada a medias');
select is((select count(*) from sonda_v1.a), 1::bigint, 'y no añadió ningún evento');

select * from finish();
rollback;
