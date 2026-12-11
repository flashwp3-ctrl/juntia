-- 008 · Distribución mensual · migración 1 de 2 (PR A, T011; research R2). ADR-021 §2, §3.5, §6.6 y §7.4;
-- data-model §1–§6; contracts/db-api.md, «`juntia_figures_reader`: el juego completo», pasos 1 a 5.
-- Las cinco tablas con sus check, únicos e índices; los triggers (solo inserción, actualización restringida de la raíz,
-- contexto, pareja activa al escribir, mes contra el reloj y la restricción diferida); month_bogota y el horizonte;
-- RLS y políticas; el rol de la proyección; y las tres restricciones ampliadas. No redefine ninguna función existente.
-- Las funciones (núcleos, escrituras, componentes, proyección y lecturas) van en la migración 2.

-- =====================================================================================================================
-- Funciones internas (ADR-021 §3.4, §3.5). Sin execute para authenticated ni anon; solo juntia_writer, que las usa en
-- los núcleos y en los triggers (un trigger exige execute a current_user sobre lo que llama).
-- =====================================================================================================================
-- El mes de Bogotá de un instante: la única definición, que usan las escrituras, los triggers y check-invariants.sql.
create function juntia_private.month_bogota(p_instant timestamptz) returns date
language sql immutable parallel safe security invoker set search_path=''
return date_trunc('month',p_instant at time zone 'America/Bogota')::date;

-- El horizonte: el mes en curso + 12 (34.5, 34.23). El 12 vive aquí y en DISTRIBUTION_HORIZON_MONTHS del dominio;
-- las lecturas usan el literal `interval '12 months'`, atado a esta función por las pruebas de 17b (M-3).
create function juntia_private.distribution_horizon_months() returns integer
language sql immutable parallel safe security invoker set search_path=''
return 12;

revoke all on function juntia_private.month_bogota(timestamptz),juntia_private.distribution_horizon_months() from public,anon,authenticated;
grant execute on function juntia_private.month_bogota(timestamptz),juntia_private.distribution_horizon_months() to juntia_writer;

-- =====================================================================================================================
-- Tablas (data-model §1–§5). Importes en minor, pesos enteros, de 0 a 99.999.999.900 (N-4).
-- =====================================================================================================================
-- §1 La raíz: una por contexto (Yo XOR Nosotros).
create table juntia_data.distributions (
 id uuid primary key default gen_random_uuid(),
 owner_user_id uuid references auth.users(id),
 group_id uuid references juntia_data.groups(id),
 version integer not null default 1 check(version>=1),
 created_by uuid not null references auth.users(id),
 updated_by uuid not null references auth.users(id),
 created_at timestamptz not null default clock_timestamp(),
 updated_at timestamptz not null default clock_timestamp(),
 constraint distributions_context_xor check((owner_user_id is null)<>(group_id is null)),
 constraint distributions_owner_key unique(owner_user_id),
 constraint distributions_group_key unique(group_id)
);

-- §2 Cada revisión, inmutable. Los check estáticos los cumple igual una fila restaurada (ADR-021 §2.6).
create table juntia_data.distribution_revisions (
 id uuid primary key default gen_random_uuid(),
 distribution_id uuid not null references juntia_data.distributions(id),
 seq integer not null check(seq>=1),
 part smallint not null check(part in (1,2)),
 op text not null check(op in ('create','from_this_month','only_this_month','future_adjustment','clear_adjustment','review_base')),
 kind text not null check(kind in ('standing','adjustment','adjustment_cleared')),
 written_month date not null check(extract(day from written_month)=1),
 recorded_at timestamptz not null,
 month date not null check(extract(day from month)=1),
 base_mode text not null check(base_mode in ('none','own','inherit')),
 base_minor bigint check(base_minor is null or (base_minor>=0 and base_minor%100=0 and base_minor<=99999999900)),
 base_written_on date,
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(),
 constraint distribution_revisions_seq_part_key unique(distribution_id,seq,part),
 -- La base, campo por campo (F173-1): con own, los dos presentes; con none o inherit, los dos nulos.
 constraint distribution_revisions_base_fields check(case when base_mode='own' then base_minor is not null and base_written_on is not null
  else base_minor is null and base_written_on is null end),
 -- La base por kind: standing → none u own; adjustment → none, own o inherit (el contexto lo cierra el trigger);
 -- adjustment_cleared → none.
 constraint distribution_revisions_base_kind check((kind='standing' and base_mode in ('none','own')) or kind='adjustment'
  or (kind='adjustment_cleared' and base_mode='none')),
 -- Operación, kind, part y mes (data-model §2; ADR-021 §3.3 y §3.5). part = 2 solo en from_this_month.
 constraint distribution_revisions_op_shape check(
  (op='create' and kind='standing' and part=1 and month=written_month)
  or (op='from_this_month' and ((kind='adjustment_cleared' and part=1) or (kind='standing' and part in (1,2))) and month=written_month)
  or (op='only_this_month' and kind='adjustment' and part=1 and month=written_month)
  or (op='future_adjustment' and kind='adjustment' and part=1 and month>written_month
   and month<=(written_month+make_interval(months=>juntia_private.distribution_horizon_months()))::date)
  or (op='clear_adjustment' and kind='adjustment_cleared' and part=1 and month>written_month
   and month<=(written_month+make_interval(months=>juntia_private.distribution_horizon_months()))::date)
  or (op='review_base' and part=1 and ((kind='standing' and month=written_month)
   or (kind='adjustment' and month>=written_month and month<=(written_month+make_interval(months=>juntia_private.distribution_horizon_months()))::date))))
);
-- La regla de §3.2: la última revisión de un kind con un mes dado, o la última vigente con mes ≤ m.
create index distribution_revisions_rule on juntia_data.distribution_revisions(distribution_id,kind,month,seq desc,part desc);

-- §3 Las asignaciones. Sin fila = «sin asignación»; fila con 0 = «$0 asignado» (C-3).
create table juntia_data.distribution_allocations (
 revision_id uuid not null references juntia_data.distribution_revisions(id),
 destination text not null check(destination in ('day_to_day','commitments','goal','other')),
 goal_id uuid references juntia_data.savings_goals(id),
 label text,
 amount_minor bigint not null check(amount_minor>=0 and amount_minor%100=0 and amount_minor<=99999999900),
 constraint distribution_allocations_goal_iff check((destination='goal')=(goal_id is not null)),
 constraint distribution_allocations_label_iff check((destination='other')=(label is not null)),
 -- R4: de 1 a 40 caracteres tras btrim, como el nombre de un Atajo.
 constraint distribution_allocations_label_shape check(label is null or (label=btrim(label) and char_length(label) between 1 and 40))
);
create unique index distribution_allocations_destination_key on juntia_data.distribution_allocations(revision_id,destination) where destination<>'goal';
create unique index distribution_allocations_goal_key on juntia_data.distribution_allocations(revision_id,goal_id) where destination='goal';
create index distribution_allocations_goal on juntia_data.distribution_allocations(goal_id) where goal_id is not null;

-- §4 Las marcas de provisión. Existen sin asignación (FR-032a); Metas no cambia (34.6).
create table juntia_data.distribution_provision_marks (
 revision_id uuid not null references juntia_data.distribution_revisions(id),
 goal_id uuid not null references juntia_data.savings_goals(id),
 constraint distribution_provision_marks_key unique(revision_id,goal_id)
);
create index distribution_provision_marks_goal on juntia_data.distribution_provision_marks(goal_id);

-- §5 La cifra de lo común: una fila por revisión de Yo, con la copia que resuelve la vigencia sin leer Yo (ADR-021 §2.3).
-- La clave foránea va a group_members, no a groups (ADR-021 §6.4; R14).
create table juntia_data.distribution_shared_figures (
 revision_id uuid not null references juntia_data.distribution_revisions(id),
 user_id uuid not null references auth.users(id),
 group_id uuid,
 kind text not null check(kind in ('standing','adjustment','adjustment_cleared')),
 month date not null check(extract(day from month)=1),
 seq integer not null check(seq>=1),
 part smallint not null check(part in (1,2)),
 recorded_at timestamptz not null,
 amount_minor bigint check(amount_minor is null or (amount_minor>=0 and amount_minor%100=0 and amount_minor<=99999999900)),
 changes_figure boolean not null,
 written_on date not null,
 created_at timestamptz not null default now(),
 constraint distribution_shared_figures_revision_key unique(revision_id),
 -- Sin pareja, sin importe (34.19).
 constraint distribution_shared_figures_amount_needs_group check(group_id is not null or amount_minor is null),
 constraint distribution_shared_figures_member_fkey foreign key(group_id,user_id) references juntia_data.group_members(group_id,user_id)
);
create index distribution_shared_figures_rule on juntia_data.distribution_shared_figures(user_id,kind,month,seq desc,part desc);
create index distribution_shared_figures_changes on juntia_data.distribution_shared_figures(user_id,recorded_at) where changes_figure;

-- =====================================================================================================================
-- RLS y privilegios (ADR-021 §6.6; ADR-013 §2). Ninguna escritura directa para authenticated; las lecturas invoker
-- leen con estas políticas como defensa adicional, además de sus filtros explícitos.
-- =====================================================================================================================
alter table juntia_data.distributions enable row level security;
alter table juntia_data.distribution_revisions enable row level security;
alter table juntia_data.distribution_allocations enable row level security;
alter table juntia_data.distribution_provision_marks enable row level security;
alter table juntia_data.distribution_shared_figures enable row level security;
revoke all on juntia_data.distributions,juntia_data.distribution_revisions,juntia_data.distribution_allocations,
 juntia_data.distribution_provision_marks,juntia_data.distribution_shared_figures from public,anon,authenticated;
grant select on juntia_data.distributions,juntia_data.distribution_revisions,juntia_data.distribution_allocations,
 juntia_data.distribution_provision_marks,juntia_data.distribution_shared_figures to authenticated;
grant select,insert on juntia_data.distributions,juntia_data.distribution_revisions,juntia_data.distribution_allocations,
 juntia_data.distribution_provision_marks,juntia_data.distribution_shared_figures to juntia_writer;
-- La raíz solo cambia su versión y su última escritura (data-model §1).
grant update(version,updated_by,updated_at) on juntia_data.distributions to juntia_writer;

-- La raíz: la dueña en Yo; un integrante activo de una pareja activa en Nosotros.
-- Lectura (errata C1, revalidación 2 de F-1; veredicto de GPT sobre de3381e, D2 y D3). Cada política decide sobre su
-- propia fila y nunca nombra la raíz de Yo de quien llama: la raíz, por sus columnas, con un CASE (una raíz de Nosotros se
-- compara solo con la pareja activa de quien llama; una de Yo, solo con su dueño); las hijas, por una sonda escalar
-- correlacionada de la clave primaria de su raíz o de su revisión, que hereda la política de esa fila. Una subconsulta
-- escalar no se convierte en un hashed SubPlan sobre todas las raíces (revalidación 1) y no depende del orden de un or.
-- Equivale a la anterior: con distributions_context_xor, una raíz con group_id no tiene dueño, y is_couple_member(g) es
-- exactamente g = la pareja activa de quien llama (a lo sumo una, group_members_one_couple_per_person).
-- Escritura: sin cambios.
create policy distributions_read on juntia_data.distributions for select to authenticated,juntia_writer
 using(case when group_id is not null then group_id=(select gm.group_id from juntia_data.group_members gm where gm.user_id=(select auth.uid()) and gm.status='active' and juntia_private.is_couple_member(gm.group_id))
  else owner_user_id=(select auth.uid()) end);
create policy distributions_insert on juntia_data.distributions for insert to juntia_writer
 with check(created_by=(select auth.uid()) and updated_by=(select auth.uid())
  and ((group_id is null and owner_user_id=(select auth.uid())) or (owner_user_id is null and juntia_private.is_couple_member(group_id))));
create policy distributions_update on juntia_data.distributions for update to juntia_writer
 using(owner_user_id=(select auth.uid()) or (group_id is not null and juntia_private.is_couple_member(group_id)))
 with check(updated_by=(select auth.uid())
  and (owner_user_id=(select auth.uid()) or (group_id is not null and juntia_private.is_couple_member(group_id))));
-- Las hijas se leen si se lee su raíz (la subconsulta aplica la RLS de quien lee).
create policy distribution_revisions_read on juntia_data.distribution_revisions for select to authenticated,juntia_writer
 using(coalesce((select true from juntia_data.distributions d where d.id=distribution_id),false));
create policy distribution_revisions_insert on juntia_data.distribution_revisions for insert to juntia_writer
 with check(created_by=(select auth.uid()) and exists(select 1 from juntia_data.distributions d where d.id=distribution_id));
create policy distribution_allocations_read on juntia_data.distribution_allocations for select to authenticated,juntia_writer
 using(coalesce((select true from juntia_data.distribution_revisions r where r.id=revision_id),false));
create policy distribution_allocations_insert on juntia_data.distribution_allocations for insert to juntia_writer
 with check(exists(select 1 from juntia_data.distribution_revisions r where r.id=revision_id));
create policy distribution_provision_marks_read on juntia_data.distribution_provision_marks for select to authenticated,juntia_writer
 using(coalesce((select true from juntia_data.distribution_revisions r where r.id=revision_id),false));
create policy distribution_provision_marks_insert on juntia_data.distribution_provision_marks for insert to juntia_writer
 with check(exists(select 1 from juntia_data.distribution_revisions r where r.id=revision_id));
-- La cifra: solo su dueña la lee y la escribe (ADR-021 §2.3; FR-027). La pareja la ve solo por la proyección.
create policy distribution_shared_figures_owner_read on juntia_data.distribution_shared_figures for select to authenticated,juntia_writer
 using(user_id=(select auth.uid()));
create policy distribution_shared_figures_insert on juntia_data.distribution_shared_figures for insert to juntia_writer
 with check(user_id=(select auth.uid()));

-- =====================================================================================================================
-- Triggers (data-model §1–§5; ADR-021 §2.6, §3.5, §7.4). Todos security invoker, set search_path = '' y sin execute
-- para nadie (N-2). La comprobación del dueño va en línea con el catálogo, como en Recurrentes.
-- La excepción de restauración (R11): solo en insert, solo si current_user es el dueño de la tabla y solo con
-- juntia.distribution_restore_load encendido; la tienen el trigger del reloj, su restricción diferida y el de la pareja.
-- =====================================================================================================================
-- 1. La raíz: solo cambian version (de 1 en 1, o igual), updated_by y updated_at; sin delete salvo como dueño de la
--    tabla (borrado administrativo de cuenta).
create function juntia_private.distributions_guard() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if current_user=(select pg_catalog.pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid=tg_relid) then
  return case when tg_op='DELETE' then old else new end;
 end if;
 if tg_op='DELETE' then raise exception using errcode='JT222',message='appendOnly'; end if;
 if row(new.id,new.owner_user_id,new.group_id,new.created_by,new.created_at) is distinct from row(old.id,old.owner_user_id,old.group_id,old.created_by,old.created_at) then
  raise exception using errcode='JT013',message='immutableField';
 end if;
 if new.version not in (old.version,old.version+1) then raise exception using errcode='JT222',message='appendOnly'; end if;
 return new;
end $$;
create trigger distributions_guard before update or delete on juntia_data.distributions for each row execute function juntia_private.distributions_guard();

-- 2. Las cuatro hijas: solo inserción, salvo el dueño de la tabla en el borrado administrativo.
create function juntia_private.distribution_insert_only() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if current_user=(select pg_catalog.pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid=tg_relid) then
  return case when tg_op='DELETE' then old else new end;
 end if;
 raise exception using errcode='JT222',message='appendOnly';
end $$;
create trigger distribution_revisions_insert_only before update or delete on juntia_data.distribution_revisions for each row execute function juntia_private.distribution_insert_only();
create trigger distribution_allocations_insert_only before update or delete on juntia_data.distribution_allocations for each row execute function juntia_private.distribution_insert_only();
create trigger distribution_provision_marks_insert_only before update or delete on juntia_data.distribution_provision_marks for each row execute function juntia_private.distribution_insert_only();
create trigger distribution_shared_figures_insert_only before update or delete on juntia_data.distribution_shared_figures for each row execute function juntia_private.distribution_insert_only();
create trigger distributions_no_truncate before truncate on juntia_data.distributions for each statement execute function juntia_private.planning_append_only();
create trigger distribution_revisions_no_truncate before truncate on juntia_data.distribution_revisions for each statement execute function juntia_private.planning_append_only();
create trigger distribution_allocations_no_truncate before truncate on juntia_data.distribution_allocations for each statement execute function juntia_private.planning_append_only();
create trigger distribution_provision_marks_no_truncate before truncate on juntia_data.distribution_provision_marks for each statement execute function juntia_private.planning_append_only();
create trigger distribution_shared_figures_no_truncate before truncate on juntia_data.distribution_shared_figures for each statement execute function juntia_private.planning_append_only();

-- 3. El mes contra el reloj al insertar (ADR-021 §3.5): ningún month anterior al mes de Bogotá de clock_timestamp().
create function juntia_private.distribution_revisions_month_guard() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if current_user=(select pg_catalog.pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid=tg_relid)
  and coalesce(current_setting('juntia.distribution_restore_load',true),'')='on' then return new; end if;
 if new.month<juntia_private.month_bogota(clock_timestamp()) then raise exception using errcode='JT602',message='distributionMonthChanged'; end if;
 return new;
end $$;
create trigger distribution_revisions_month_guard before insert on juntia_data.distribution_revisions for each row execute function juntia_private.distribution_revisions_month_guard();

-- 4. La comprobación final (R6, punto 4): al final de la transacción (o en el `set constraints all immediate` con el
--    que la escritura cierra la idempotencia), written_month no es anterior al mes real. Define el mes de la operación.
create function juntia_private.distribution_revisions_month_final() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if current_user=(select pg_catalog.pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid=tg_relid)
  and coalesce(current_setting('juntia.distribution_restore_load',true),'')='on' then return null; end if;
 if new.written_month<juntia_private.month_bogota(clock_timestamp()) then raise exception using errcode='JT602',message='distributionMonthChanged'; end if;
 return null;
end $$;
create constraint trigger distribution_revisions_month_final after insert on juntia_data.distribution_revisions
 deferrable initially deferred for each row execute function juntia_private.distribution_revisions_month_final();

-- 5. El contexto de la revisión (data-model §2): en Nosotros, base none en todo kind; en Yo, un adjustment es own o
--    inherit, nunca none (34.16). Lee la raíz sin for share.
create function juntia_private.distribution_revisions_context() returns trigger language plpgsql security invoker set search_path='' as $$
declare d juntia_data.distributions;
begin
 select * into d from juntia_data.distributions where id=new.distribution_id;
 if not found then raise exception using errcode='23514',message='distributionContextMismatch'; end if;
 if (d.group_id is not null and new.base_mode<>'none') or (d.owner_user_id is not null and new.kind='adjustment' and new.base_mode='none') then
  raise exception using errcode='23514',message='distributionContextMismatch';
 end if;
 return new;
end $$;
create trigger distribution_revisions_context before insert on juntia_data.distribution_revisions for each row execute function juntia_private.distribution_revisions_context();

-- 6. El contexto de las metas (ADR-021 §2.4, como ADR-015 §3): en Yo, solo metas privadas de la dueña de la raíz; en
--    Nosotros, solo compartidas de esa pareja. Ninguna asignación ni marca en una adjustment_cleared.
create function juntia_private.distribution_goal_context() returns trigger language plpgsql security invoker set search_path='' as $$
declare r_kind text; d juntia_data.distributions; g_owner uuid; g_group uuid;
begin
 select r.kind into r_kind from juntia_data.distribution_revisions r where r.id=new.revision_id;
 if not found or r_kind='adjustment_cleared' then raise exception using errcode='23514',message='distributionContextMismatch'; end if;
 if new.goal_id is null then return new; end if;
 select dd.* into d from juntia_data.distribution_revisions r join juntia_data.distributions dd on dd.id=r.distribution_id where r.id=new.revision_id;
 select g.owner_user_id,g.group_id into g_owner,g_group from juntia_data.savings_goals g where g.id=new.goal_id;
 if not found or (d.owner_user_id is not null and g_owner is distinct from d.owner_user_id)
  or (d.group_id is not null and g_group is distinct from d.group_id) then
  raise exception using errcode='23514',message='distributionContextMismatch';
 end if;
 return new;
end $$;
create trigger distribution_allocations_context before insert on juntia_data.distribution_allocations for each row execute function juntia_private.distribution_goal_context();
create trigger distribution_provision_marks_context before insert on juntia_data.distribution_provision_marks for each row execute function juntia_private.distribution_goal_context();

-- 7. La cifra (data-model §5): una revisión de Yo de su dueña, con la copia igual a la revisión; y la pareja activa al
--    escribir (M-7: miembro activo de un grupo con groups.status = 'active'), o nula. La pareja tiene la excepción de
--    restauración (R11); la copia, no.
create function juntia_private.distribution_shared_figures_pair() returns trigger language plpgsql security invoker set search_path='' as $$
declare r juntia_data.distribution_revisions; d juntia_data.distributions;
begin
 select * into r from juntia_data.distribution_revisions where id=new.revision_id;
 if not found then raise exception using errcode='23514',message='distributionContextMismatch'; end if;
 select * into d from juntia_data.distributions where id=r.distribution_id;
 if not found or d.owner_user_id is null or d.owner_user_id<>new.user_id
  or row(new.kind,new.month,new.seq,new.part,new.recorded_at) is distinct from row(r.kind,r.month,r.seq,r.part,r.recorded_at) then
  raise exception using errcode='23514',message='distributionContextMismatch';
 end if;
 if new.group_id is null then return new; end if;
 if current_user=(select pg_catalog.pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid=tg_relid)
  and coalesce(current_setting('juntia.distribution_restore_load',true),'')='on' then return new; end if;
 if not exists(select 1 from juntia_data.group_members m join juntia_data.groups g on g.id=m.group_id
  where m.group_id=new.group_id and m.user_id=new.user_id and m.status='active' and g.status='active') then
  raise exception using errcode='23514',message='distributionContextMismatch';
 end if;
 return new;
end $$;
create trigger distribution_shared_figures_pair before insert on juntia_data.distribution_shared_figures for each row execute function juntia_private.distribution_shared_figures_pair();

revoke all on function juntia_private.distributions_guard(),juntia_private.distribution_insert_only(),
 juntia_private.distribution_revisions_month_guard(),juntia_private.distribution_revisions_month_final(),
 juntia_private.distribution_revisions_context(),juntia_private.distribution_goal_context(),
 juntia_private.distribution_shared_figures_pair() from public,anon,authenticated,juntia_writer;

-- =====================================================================================================================
-- El rol de la proyección (contracts/db-api.md, «`juntia_figures_reader`: el juego completo», pasos 1 a 5). El paso 6
-- (la función, con sus permisos temporales) va en la migración 2.
-- =====================================================================================================================
-- 1. El rol, si falta (los roles sobreviven a `db reset`).
do $$ begin
 if not exists(select 1 from pg_roles where rolname='juntia_figures_reader') then
  create role juntia_figures_reader nologin nobypassrls nosuperuser nocreatedb nocreaterole noreplication;
 end if;
end $$;
-- 2. usage sobre los dos esquemas, sin create.
grant usage on schema juntia_data,juntia_private to juntia_figures_reader;
-- 3. select solo de las columnas que lee la proyección; ningún otro select, y ninguno sobre group_members ni groups.
grant select(user_id,group_id,kind,month,seq,part,recorded_at,amount_minor,changes_figure) on juntia_data.distribution_shared_figures to juntia_figures_reader;
-- 4. La pertenencia a parejas por las funciones de P0, con concesiones aditivas (precedente: juntia_recurring_anchor).
--    Sin is_couple_member desde la opción 4 de la revalidación 2 de F-1: la proyección compara con active_couple_id (4b).
grant execute on function juntia_private.current_uid(),juntia_private.shares_couple_with(uuid) to juntia_figures_reader;
-- 4a. La otra integrante activa de la pareja activa de quien llama, o nulo (veredicto de GPT sobre bdbf092, A1; errata de
--     contracts/db-api.md, F173-2). Definer de juntia_membership, como shares_couple_with: el rol sigue sin select ni
--     política sobre group_members ni groups y no puede enumerar membresías; solo recibe un identificador, el de la
--     persona con la que quien llama comparte hoy una pareja activa. La proyección resuelve `people` con las
--     identidades conocidas (quien llama y esta) en lugar de recorrer distribution_shared_figures. Ninguna función de
--     P0 cambia.
--     Permiso temporal para la propiedad, como en couple_foundation.sql: create sobre juntia_private para juntia_membership,
--     revocado en la misma migración.
grant create on schema juntia_private to juntia_membership;
create function juntia_private.active_partner_id() returns uuid
language sql stable security definer set search_path='' as $$
 select b.user_id from juntia_data.group_members a
  join juntia_data.group_members b on b.group_id=a.group_id and b.user_id<>a.user_id
  join juntia_data.groups g on g.id=a.group_id
 where a.user_id=juntia_private.current_uid() and a.status='active' and b.status='active' and g.status='active'
 order by b.user_id limit 1 $$;
alter function juntia_private.active_partner_id() owner to juntia_membership;
revoke all on function juntia_private.active_partner_id() from public,anon,authenticated,juntia_writer;
grant execute on function juntia_private.active_partner_id() to juntia_figures_reader;
-- 4b. La pareja activa de quien llama, o nulo (revalidación 2 de F-1, opción 4). Misma condición que
--     is_couple_member(g) (membresía activa de quien llama en un grupo activo); como hay a lo sumo una membresía activa
--     por persona (group_members_one_couple_per_person), is_couple_member(g) equivale a g = active_couple_id(). La
--     proyección la resuelve una vez por llamada en lugar de llamar a is_couple_member por cada fila de la cifra.
--     Definer de juntia_membership; execute solo para juntia_figures_reader. Ninguna función de P0 cambia.
create function juntia_private.active_couple_id() returns uuid
language sql stable security definer set search_path='' as $$
 select m.group_id from juntia_data.group_members m join juntia_data.groups g on g.id=m.group_id
 where m.user_id=juntia_private.current_uid() and m.status='active' and g.status='active'
 order by m.group_id limit 1 $$;
alter function juntia_private.active_couple_id() owner to juntia_membership;
revoke all on function juntia_private.active_couple_id() from public,anon,authenticated,juntia_writer;
grant execute on function juntia_private.active_couple_id() to juntia_figures_reader;
revoke create on schema juntia_private from juntia_membership;
-- 5. Su política: todas las filas propias y todas las de la persona con la que hoy comparte pareja activa; la cifra se
--    resuelve por persona sobre todas sus filas (ADR-021 §2.3) y solo sale lo proyectado.
-- Errata C1 (D1): las dos identidades se calculan una vez por sentencia; nada se llama por fila. Equivale a la anterior:
-- shares_couple_with(x) es verdadero exactamente para la otra integrante activa de la pareja activa de quien llama, que
-- es lo que devuelve active_partner_id(). El lector sigue sin acceso a group_members ni groups.
create policy distribution_shared_figures_reader_read on juntia_data.distribution_shared_figures for select to juntia_figures_reader
 using(user_id=(select juntia_private.current_uid()) or user_id=(select juntia_private.active_partner_id()));

-- =====================================================================================================================
-- Ampliaciones de tablas existentes (data-model §6). Las listas son las de la migración de Atajos
-- (20261210120000_capture_presets.sql) y, para la acción de auditoría, la de 20261203120000_recurring_tables.sql, más lo
-- nuevo, al final.
-- =====================================================================================================================
alter table juntia_data.audit_events drop constraint audit_events_entity_type_check,drop constraint audit_events_action_check;
alter table juntia_data.audit_events add constraint audit_events_entity_type_check check(entity_type in ('transaction','settlement','group','invitation','budget','goal','goal_entry','usage_request',
 'outing','outing_tag','cover_photo','recurring_rule','recurring_occurrence','capture_preset',
 'distribution')),
 add constraint audit_events_action_check check(action in ('create','update','void','move','restore','accept','cancel','regenerate','complete','archive','approve','reject','remove_usage','reactivate',
 'close','reopen','delete','tag','untag','pause','resume','end','confirm','link','skip','unskip',
 'adjust'));
alter table juntia_data.idempotency_records drop constraint idempotency_records_action_check;
alter table juntia_data.idempotency_records add constraint idempotency_records_action_check check(action in (
 'create_transaction','update_transaction','void_transaction','create_shared_expense','update_shared_expense','void_shared_expense',
 'reclassify_to_shared','undo_reclassify_to_shared','register_settlement','void_settlement','create_invitation','regenerate_invitation','cancel_invitation','accept_invitation',
 'create_budget','update_budget','create_goal','update_goal','complete_goal','archive_goal','contribute_to_goal','withdraw_from_goal','void_goal_entry',
 'create_expense_with_goal','approve_usage_request','reject_usage_request','cancel_usage_request','remove_goal_usage',
 'create_outing','update_outing','close_outing','reopen_outing','delete_outing','tag_expenses','set_expense_outing','tag_expense',
 'create_transaction_in_outing','create_shared_expense_in_outing','create_expense_with_goal_in_outing',
 'create_recurring_rule','update_recurring_rule','change_recurring_frequency','pause_recurring_rule','resume_recurring_rule','end_recurring_rule',
 'delete_recurring_rule','confirm_expense_occurrence','confirm_income_occurrence','confirm_contribution_occurrence','link_occurrence',
 'skip_occurrence','unskip_occurrence',
 'create_capture_preset','create_capture_preset_from_transaction',
 'save_distribution_standing','save_distribution_adjustment','clear_distribution_adjustment'));
