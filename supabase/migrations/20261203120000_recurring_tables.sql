-- 007 · Recurrentes y calendario · migración 1 (PR A1). ADR-016 §2–§7, §11, §12; ADR-017 §1; ADR-018 §1 y §3.2;
-- specs/007-recurrentes-calendario/data-model.md §1–§5 y §7; research R2, R14, R20.
--
-- T001 la dejó en borrador para las sondas C1–C3; T024–T026 la cierran, contrastada con ADR-016, ADR-017 y ADR-018 y con la
-- sección «tablas» de 15a_recurring_tables.test.sql (T005). Códigos de error JT4xx de research R7 (fijados en T035):
-- JT405 linkNotAllowed y JT407 recurrenceInvalid; además JT013 immutableField, JT222 appendOnly y 42501.
-- No toca ninguna función de MVP-1 ni de Planes (regla 7) ni añade columnas a tablas o vistas existentes (regla 8).

-- =====================================================================================================================
-- Tablas (data-model §1–§5).
-- =====================================================================================================================
create table juntia_data.recurring_rules (
 id uuid primary key default gen_random_uuid(),
 kind text not null check(kind in ('expense','income','goal_contribution')),
 owner_user_id uuid references auth.users(id),
 group_id uuid references juntia_data.groups(id),
 goal_id uuid references juntia_data.savings_goals(id),
 unit text not null check(unit in ('once','day','week','month','semimonth')),
 "interval" smallint not null check("interval">=1),
 origin_period_start date not null,
 start_date date not null,
 end_date date,
 occurrence_count integer check(occurrence_count>=1),
 lifecycle text not null default 'open' check(lifecycle in ('open','ended_manual','archived')),
 ended_on date,
 ended_by uuid references auth.users(id),
 archived_at timestamptz,
 goal_ack_version integer check(goal_ack_version>=1),
 version integer not null default 1 check(version>=1),
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default clock_timestamp(),
 updated_by uuid not null references auth.users(id),
 updated_at timestamptz not null default clock_timestamp(),
 check((owner_user_id is not null)<>(group_id is not null)),
 -- Un ingreso o un aporte programado nunca tiene group_id (28.9, Q12).
 check(group_id is null or kind='expense'),
 check((goal_id is not null)=(kind='goal_contribution')),
 check((goal_ack_version is not null)=(kind='goal_contribution')),
 check(end_date is null or occurrence_count is null),
 check(end_date is null or end_date>=start_date),
 check(unit<>'once' or (end_date is null and occurrence_count is null)),
 -- Quincenal y una sola fecha solo admiten intervalo 1 (§3.2).
 check(unit not in ('once','semimonth') or "interval"=1),
 check(lifecycle<>'open' or (ended_on is null and ended_by is null and archived_at is null)),
 check(lifecycle<>'ended_manual' or (ended_on is not null and ended_by is not null and archived_at is null)),
 check(lifecycle<>'archived' or archived_at is not null),
 check((ended_on is null)=(ended_by is null))
);
create index recurring_rules_owner on juntia_data.recurring_rules(owner_user_id,created_at desc,id desc) where owner_user_id is not null;
create index recurring_rules_group on juntia_data.recurring_rules(group_id,created_at desc,id desc) where group_id is not null;
create index recurring_rules_goal on juntia_data.recurring_rules(goal_id) where goal_id is not null;

create table juntia_data.recurring_rule_versions (
 rule_id uuid not null references juntia_data.recurring_rules(id) on delete cascade,
 version_no integer not null check(version_no>=1),
 effective_from_position integer not null check(effective_from_position>=1),
 day_from_position integer not null check(day_from_position>=1),
 name text not null check(name=btrim(name) and char_length(name) between 1 and 60),
 amount_kind text not null check(amount_kind in ('fixed','range','unknown')),
 amount_minor bigint check(amount_minor>0 and amount_minor%100=0 and amount_minor<=99999999900),
 amount_min_minor bigint check(amount_min_minor>0 and amount_min_minor%100=0 and amount_min_minor<=99999999900),
 amount_max_minor bigint check(amount_max_minor>0 and amount_max_minor%100=0 and amount_max_minor<=99999999900),
 income_type text check(income_type in ('usual','extraordinary')),
 certainty text check(certainty in ('fixed','estimated','conditional')),
 condition_text text check(condition_text=btrim(condition_text) and char_length(condition_text) between 1 and 140),
 category_id text,
 payer_user_id uuid references auth.users(id),
 split_mode text check(split_mode in ('equal','percent','amount')),
 split_percents smallint[],
 parts jsonb,
 responsible_user_id uuid references auth.users(id),
 funding_mode text check(funding_mode in ('reserved','transferred_declared')),
 ref_day smallint check(ref_day between 1 and 31),
 weekday smallint check(weekday between 1 and 7),
 semimonth_days smallint[] check(semimonth_days is null or (array_length(semimonth_days,1)=2 and semimonth_days[1] between 1 and 15
  and semimonth_days[2] between 16 and 31)),
 once_date date,
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default clock_timestamp(),
 primary key(rule_id,version_no),
 check(version_no<>1 or (effective_from_position=1 and day_from_position=1)),
 -- ADR-017 §1: fixed → solo amount_minor; range → mínimo < máximo; unknown → ninguno y solo en ingreso condicional.
 check(amount_kind<>'fixed' or (amount_minor is not null and amount_min_minor is null and amount_max_minor is null)),
 check(amount_kind<>'range' or (amount_minor is null and amount_min_minor is not null and amount_max_minor is not null
  and amount_min_minor<amount_max_minor)),
 check(amount_kind<>'unknown' or (amount_minor is null and amount_min_minor is null and amount_max_minor is null and certainty='conditional')),
 check((income_type is null)=(certainty is null)),
 check((condition_text is not null)=(certainty is not distinct from 'conditional')),
 -- ADR-018 §1: un aporte es solo fixed y lleva su modo de financiación.
 check(funding_mode is null or amount_kind='fixed')
);

create table juntia_data.recurring_rule_pauses (
 id uuid primary key default gen_random_uuid(),
 rule_id uuid not null references juntia_data.recurring_rules(id) on delete cascade,
 reason text not null check(reason in ('manual','goal_inactive')),
 started_on date not null,
 ended_on date,
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default clock_timestamp(),
 ended_by uuid references auth.users(id),
 check(ended_on is null or ended_on>=started_on),
 check((ended_on is null)=(ended_by is null))
);
create index recurring_rule_pauses_rule on juntia_data.recurring_rule_pauses(rule_id,started_on);
create unique index recurring_rule_pauses_one_open on juntia_data.recurring_rule_pauses(rule_id) where ended_on is null;

create table juntia_data.recurring_occurrences (
 id uuid primary key default gen_random_uuid(),
 rule_id uuid not null references juntia_data.recurring_rules(id) on delete cascade,
 position integer not null check(position>=1),
 planned_date date not null,
 rule_version_no integer not null,
 skipped_at timestamptz,
 skipped_by uuid references auth.users(id),
 cancelled_at timestamptz,
 cancelled_by uuid references auth.users(id),
 unskipped_at timestamptz,
 unskipped_by uuid references auth.users(id),
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default clock_timestamp(),
 unique(rule_id,position),
 foreign key(rule_id,rule_version_no) references juntia_data.recurring_rule_versions(rule_id,version_no),
 check((skipped_at is null)=(skipped_by is null)),
 check((cancelled_at is null)=(cancelled_by is null)),
 check((unskipped_at is null)=(unskipped_by is null))
);

create table juntia_data.recurring_occurrence_links (
 id uuid primary key default gen_random_uuid(),
 occurrence_id uuid not null references juntia_data.recurring_occurrences(id) on delete cascade,
 transaction_id uuid references juntia_data.transactions(id),
 goal_entry_id uuid references juntia_data.goal_ledger_entries(id),
 mode text not null check(mode in ('created','linked')),
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default clock_timestamp(),
 superseded_at timestamptz,
 check((transaction_id is not null)<>(goal_entry_id is not null)),
 -- Un vínculo ordinario por movimiento en toda su historia (ADR-016 §7.5).
 unique(transaction_id),
 unique(goal_entry_id)
);
create unique index recurring_occurrence_links_current on juntia_data.recurring_occurrence_links(occurrence_id) where superseded_at is null;

-- =====================================================================================================================
-- RLS y permisos (ADR-013 §2; ADR-016 §11 y §12). authenticated sigue sin usage sobre juntia_data (C3).
-- =====================================================================================================================
alter table juntia_data.recurring_rules enable row level security;
alter table juntia_data.recurring_rule_versions enable row level security;
alter table juntia_data.recurring_rule_pauses enable row level security;
alter table juntia_data.recurring_occurrences enable row level security;
alter table juntia_data.recurring_occurrence_links enable row level security;
revoke all on juntia_data.recurring_rules,juntia_data.recurring_rule_versions,juntia_data.recurring_rule_pauses,
 juntia_data.recurring_occurrences,juntia_data.recurring_occurrence_links from public,anon,authenticated;
grant select on juntia_data.recurring_rules,juntia_data.recurring_rule_versions,juntia_data.recurring_rule_pauses,
 juntia_data.recurring_occurrences,juntia_data.recurring_occurrence_links to authenticated;
grant select,insert on juntia_data.recurring_rules,juntia_data.recurring_rule_versions,juntia_data.recurring_rule_pauses,
 juntia_data.recurring_occurrences,juntia_data.recurring_occurrence_links to juntia_writer;
-- update por columnas (ADR-016 §12): nunca el contexto, la rejilla, el ancla (R20), planned_date ni rule_version_no.
grant update(end_date,occurrence_count,lifecycle,ended_on,ended_by,archived_at,version,updated_by,updated_at) on juntia_data.recurring_rules to juntia_writer;
grant update(ended_on,ended_by) on juntia_data.recurring_rule_pauses to juntia_writer;
grant update(skipped_at,skipped_by,cancelled_at,cancelled_by,unskipped_at,unskipped_by) on juntia_data.recurring_occurrences to juntia_writer;
grant update(superseded_at) on juntia_data.recurring_occurrence_links to juntia_writer;
-- delete solo sobre la raíz; ningún delete sobre las otras cuatro (ADR-016 §12).
grant delete on juntia_data.recurring_rules to juntia_writer;

-- La regla: la dueña, o la integrante activa de la pareja en lo compartido (is_couple_member, como las metas).
create policy recurring_rules_read on juntia_data.recurring_rules for select to authenticated,juntia_writer
 using(owner_user_id=(select auth.uid()) or (group_id is not null and juntia_private.is_couple_member(group_id)));
create policy recurring_rules_insert on juntia_data.recurring_rules for insert to juntia_writer
 with check(created_by=(select auth.uid()) and updated_by=(select auth.uid())
  and ((group_id is null and owner_user_id=(select auth.uid())) or (owner_user_id is null and juntia_private.is_couple_member(group_id))));
create policy recurring_rules_update on juntia_data.recurring_rules for update to juntia_writer
 using(owner_user_id=(select auth.uid()) or (group_id is not null and juntia_private.is_couple_member(group_id)))
 with check(updated_by=(select auth.uid())
  and (owner_user_id=(select auth.uid()) or (group_id is not null and juntia_private.is_couple_member(group_id))));
create policy recurring_rules_delete on juntia_data.recurring_rules for delete to juntia_writer
 using(owner_user_id=(select auth.uid()) or (group_id is not null and juntia_private.is_couple_member(group_id)));

-- Las hijas: se leen si se puede leer su regla (la subconsulta aplica la RLS de quien lee).
create policy recurring_versions_read on juntia_data.recurring_rule_versions for select to authenticated,juntia_writer
 using(exists(select 1 from juntia_data.recurring_rules r where r.id=rule_id));
create policy recurring_versions_insert on juntia_data.recurring_rule_versions for insert to juntia_writer
 with check(created_by=(select auth.uid()) and exists(select 1 from juntia_data.recurring_rules r where r.id=rule_id));
create policy recurring_pauses_read on juntia_data.recurring_rule_pauses for select to authenticated,juntia_writer
 using(exists(select 1 from juntia_data.recurring_rules r where r.id=rule_id));
create policy recurring_pauses_insert on juntia_data.recurring_rule_pauses for insert to juntia_writer
 with check(created_by=(select auth.uid()) and exists(select 1 from juntia_data.recurring_rules r where r.id=rule_id));
create policy recurring_pauses_update on juntia_data.recurring_rule_pauses for update to juntia_writer
 using(exists(select 1 from juntia_data.recurring_rules r where r.id=rule_id))
 with check(ended_by=(select auth.uid()) and exists(select 1 from juntia_data.recurring_rules r where r.id=rule_id));
create policy recurring_occurrences_read on juntia_data.recurring_occurrences for select to authenticated,juntia_writer
 using(exists(select 1 from juntia_data.recurring_rules r where r.id=rule_id));
create policy recurring_occurrences_insert on juntia_data.recurring_occurrences for insert to juntia_writer
 with check(created_by=(select auth.uid()) and exists(select 1 from juntia_data.recurring_rules r where r.id=rule_id));
create policy recurring_occurrences_update on juntia_data.recurring_occurrences for update to juntia_writer
 using(exists(select 1 from juntia_data.recurring_rules r where r.id=rule_id))
 with check(exists(select 1 from juntia_data.recurring_rules r where r.id=rule_id));
create policy recurring_links_read on juntia_data.recurring_occurrence_links for select to authenticated,juntia_writer
 using(exists(select 1 from juntia_data.recurring_occurrences o where o.id=occurrence_id));
create policy recurring_links_insert on juntia_data.recurring_occurrence_links for insert to juntia_writer
 with check(created_by=(select auth.uid()) and exists(select 1 from juntia_data.recurring_occurrences o where o.id=occurrence_id));
create policy recurring_links_update on juntia_data.recurring_occurrence_links for update to juntia_writer
 using(exists(select 1 from juntia_data.recurring_occurrences o where o.id=occurrence_id))
 with check(exists(select 1 from juntia_data.recurring_occurrences o where o.id=occurrence_id));

-- =====================================================================================================================
-- Triggers (data-model §1–§5; ADR-016 §11 y §12). Todos security invoker y sin execute para nadie.
-- La excepción del dueño: current_user es el dueño de la tabla, que solo ocurre en una cascada desde recurring_rules
-- (PostgreSQL ejecuta la acción referencial como dueño de la tabla que referencia) y en el borrado administrativo de
-- cuentas, que corre como dueño. Lo demuestra la sonda C1 (T001).
-- =====================================================================================================================
-- La comprobación del dueño va en línea, con el catálogo: dentro de un trigger, toda función que se llama exige execute a
-- current_user, y el rol del ancla solo tiene el de R20.

-- 1. La regla: inmutabilidad del contexto y de la rejilla; transición de lifecycle sin vuelta.
create function juntia_private.recurring_rules_guard() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if row(new.id,new.kind,new.owner_user_id,new.group_id,new.goal_id,new.unit,new."interval",new.origin_period_start,new.created_by,new.created_at)
  is distinct from row(old.id,old.kind,old.owner_user_id,old.group_id,old.goal_id,old.unit,old."interval",old.origin_period_start,old.created_by,old.created_at) then
  raise exception using errcode='JT013',message='immutableField';
 end if;
 if new.lifecycle is distinct from old.lifecycle and not (old.lifecycle='open' and new.lifecycle in ('ended_manual','archived')) then
  raise exception using errcode='JT222',message='appendOnly';
 end if;
 return new;
end $$;
create trigger recurring_rules_guard before update on juntia_data.recurring_rules for each row execute function juntia_private.recurring_rules_guard();

-- 2. Protección en la raíz (ADR-016 §12; F103-7): una regla con historia (§6.3: alguna fila en recurring_occurrences,
--    y por tanto en recurring_occurrence_links) no se borra salvo como dueño de la tabla. Se para antes de la cascada.
create function juntia_private.recurring_rules_root_guard() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if current_user=(select pg_catalog.pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid=tg_relid) then return old; end if;
 if exists(select 1 from juntia_data.recurring_occurrences o where o.rule_id=old.id) then
  raise exception using errcode='42501',message='recurrenceHasHistory';
 end if;
 return old;
end $$;
create trigger recurring_rules_root_guard before delete on juntia_data.recurring_rules for each row execute function juntia_private.recurring_rules_root_guard();

-- 3. El ancla (ADR-018 §3.2; research R20; F141-21, F141-28). Al crear va en el insert, igual a la versión de la meta
--    activa; después no retrocede, no supera la versión de la meta, no cambia con la meta no activa ni con una pausa
--    abierta. Excepción: la carga de restauración, como dueño y con juntia.restore_load (R14; F141-20). T025 lo cierra.
create function juntia_private.recurring_rules_anchor() returns trigger language plpgsql security invoker set search_path='' as $$
declare g_status text; g_version integer;
begin
 if new.goal_ack_version is null or (tg_op='UPDATE' and new.goal_ack_version is not distinct from old.goal_ack_version) then return new; end if;
 if tg_op='INSERT' and current_user=(select pg_catalog.pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid=tg_relid) and coalesce(current_setting('juntia.restore_load',true),'')='on' then return new; end if;
 -- Solo las columnas que R20 concede al rol del ancla.
 select g.status,g.version into g_status,g_version from juntia_data.savings_goals g where g.id=new.goal_id;
 if not found or new.kind<>'goal_contribution' or g_status<>'active' or new.goal_ack_version>g_version
  or (tg_op='INSERT' and new.goal_ack_version<>g_version)
  or (tg_op='UPDATE' and (new.goal_ack_version<old.goal_ack_version
   or exists(select 1 from juntia_data.recurring_rule_pauses p where p.rule_id=new.id and p.ended_on is null))) then
  raise exception using errcode='JT407',message='recurrenceInvalid';
 end if;
 return new;
end $$;
create trigger recurring_rules_anchor before insert or update on juntia_data.recurring_rules for each row execute function juntia_private.recurring_rules_anchor();

-- 4. Las hijas: ningún update fuera de sus transiciones y ningún delete, salvo como dueño de la tabla.
create function juntia_private.recurring_child_guard() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if current_user=(select pg_catalog.pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid=tg_relid) then return case when tg_op='DELETE' then old else new end; end if;
 if tg_op='DELETE' or tg_table_name='recurring_rule_versions' then raise exception using errcode='JT222',message='appendOnly'; end if;
 if tg_table_name='recurring_rule_pauses' then
  -- Solo ended_on y ended_by, una vez.
  if old.ended_on is not null or new.ended_on is null
   or row(new.id,new.rule_id,new.reason,new.started_on,new.created_by,new.created_at) is distinct from row(old.id,old.rule_id,old.reason,old.started_on,old.created_by,old.created_at) then
   raise exception using errcode='JT222',message='appendOnly';
  end if;
 elsif tg_table_name='recurring_occurrence_links' then
  -- Solo superseded_at, una vez.
  if old.superseded_at is not null or new.superseded_at is null
   or row(new.id,new.occurrence_id,new.transaction_id,new.goal_entry_id,new.mode,new.created_by,new.created_at)
    is distinct from row(old.id,old.occurrence_id,old.transaction_id,old.goal_entry_id,old.mode,old.created_by,old.created_at) then
   raise exception using errcode='JT222',message='appendOnly';
  end if;
 elsif tg_table_name='recurring_occurrences' then
  -- ADR-016 §5 y §6.4: omitir (nulo → valor), deshacer la omisión (valor → nulo, con unskipped_* solo aquí, D7) y
  -- cancelar (nulo → valor, sin vuelta). planned_date y rule_version_no nunca cambian (P7 (a)).
  if row(new.id,new.rule_id,new.position,new.planned_date,new.rule_version_no,new.created_by,new.created_at)
    is distinct from row(old.id,old.rule_id,old.position,old.planned_date,old.rule_version_no,old.created_by,old.created_at)
   or (old.cancelled_at is not null and row(new.cancelled_at,new.cancelled_by) is distinct from row(old.cancelled_at,old.cancelled_by))
   or (new.cancelled_at is null and old.cancelled_at is not null) then
   raise exception using errcode='JT222',message='appendOnly';
  end if;
  if row(new.unskipped_at,new.unskipped_by) is distinct from row(old.unskipped_at,old.unskipped_by)
   and not (old.skipped_at is not null and new.skipped_at is null and new.unskipped_at is not null) then
   raise exception using errcode='JT222',message='appendOnly';
  end if;
  if old.skipped_at is not null and new.skipped_at is not null and row(new.skipped_at,new.skipped_by) is distinct from row(old.skipped_at,old.skipped_by) then
   raise exception using errcode='JT222',message='appendOnly';
  end if;
 end if;
 return new;
end $$;
create trigger recurring_versions_guard before update or delete on juntia_data.recurring_rule_versions for each row execute function juntia_private.recurring_child_guard();
create trigger recurring_pauses_guard before update or delete on juntia_data.recurring_rule_pauses for each row execute function juntia_private.recurring_child_guard();
create trigger recurring_occurrences_guard before update or delete on juntia_data.recurring_occurrences for each row execute function juntia_private.recurring_child_guard();
create trigger recurring_links_guard before update or delete on juntia_data.recurring_occurrence_links for each row execute function juntia_private.recurring_child_guard();
create trigger recurring_rules_no_truncate before truncate on juntia_data.recurring_rules for each statement execute function juntia_private.planning_append_only();
create trigger recurring_versions_no_truncate before truncate on juntia_data.recurring_rule_versions for each statement execute function juntia_private.planning_append_only();
create trigger recurring_pauses_no_truncate before truncate on juntia_data.recurring_rule_pauses for each statement execute function juntia_private.planning_append_only();
create trigger recurring_occurrences_no_truncate before truncate on juntia_data.recurring_occurrences for each statement execute function juntia_private.planning_append_only();
create trigger recurring_links_no_truncate before truncate on juntia_data.recurring_occurrence_links for each statement execute function juntia_private.planning_append_only();

-- 5. Compatibilidad de la versión con el kind de su regla (data-model §2).
create function juntia_private.recurring_versions_compatible() returns trigger language plpgsql security invoker set search_path='' as $$
declare r juntia_data.recurring_rules;
begin
 select * into r from juntia_data.recurring_rules where id=new.rule_id;
 if not found then raise exception using errcode='JT407',message='recurrenceInvalid'; end if;
 if (r.kind='income')<>(new.income_type is not null)
  -- ADR-017 §1: gasto fixed o range; ingreso fijo → fixed, estimado → range, condicional → cualquiera; aporte fixed.
  or (r.kind='expense' and new.amount_kind not in ('fixed','range'))
  or (r.kind='income' and new.certainty='fixed' and new.amount_kind<>'fixed')
  or (r.kind='income' and new.certainty='estimated' and new.amount_kind<>'range')
  or (r.group_id is null and (new.payer_user_id is not null or new.split_mode is not null or new.split_percents is not null or new.parts is not null))
  or (r.kind='goal_contribution')<>(new.funding_mode is not null)
  or (r.kind='goal_contribution' and new.amount_kind<>'fixed')
  or (r.kind='expense')<>(new.category_id is not null)
  or (r.kind='expense' and r.group_id is not null)<>(new.payer_user_id is not null and new.split_mode is not null)
  or (r.unit='week')<>(new.weekday is not null)
  or (r.unit='month')<>(new.ref_day is not null)
  or (r.unit='semimonth')<>(new.semimonth_days is not null)
  or (r.unit='once')<>(new.once_date is not null) then
  raise exception using errcode='JT407',message='recurrenceInvalid';
 end if;
 return new;
end $$;
create trigger recurring_versions_compatible before insert on juntia_data.recurring_rule_versions for each row execute function juntia_private.recurring_versions_compatible();

-- 6. Compatibilidad estática del vínculo (ADR-016 §7.4 b y c; SC-007; P10): tipo, contexto, meta y aportante. Que el
--    movimiento esté activo y tenga fecha ≤ hoy lo comprueban las funciones, así que la restauración puede cargar
--    vínculos históricos a movimientos anulados (research R14).
create function juntia_private.recurring_links_compatible() returns trigger language plpgsql security invoker set search_path='' as $$
declare r juntia_data.recurring_rules; t juntia_data.transactions; e juntia_data.goal_ledger_entries; ok boolean;
begin
 select rr.* into r from juntia_data.recurring_occurrences o join juntia_data.recurring_rules rr on rr.id=o.rule_id where o.id=new.occurrence_id;
 if not found then raise exception using errcode='JT405',message='linkNotAllowed'; end if;
 if r.kind='goal_contribution' then
  select * into e from juntia_data.goal_ledger_entries where id=new.goal_entry_id;
  ok:=found and e.kind='contribution' and e.goal_id=r.goal_id and e.member_user_id=r.owner_user_id;
 else
  select * into t from juntia_data.transactions where id=new.transaction_id;
  ok:=found and t.type=r.kind and t.currency='COP'
   and ((r.group_id is null and t.group_id is null and t.owner_user_id=r.owner_user_id) or (r.group_id is not null and t.group_id=r.group_id));
 end if;
 if not coalesce(ok,false) then raise exception using errcode='JT405',message='linkNotAllowed'; end if;
 return new;
end $$;
create trigger recurring_links_compatible before insert on juntia_data.recurring_occurrence_links for each row execute function juntia_private.recurring_links_compatible();

revoke all on function juntia_private.recurring_rules_guard(),juntia_private.recurring_rules_root_guard(),juntia_private.recurring_rules_anchor(),
 juntia_private.recurring_child_guard(),juntia_private.recurring_versions_compatible(),juntia_private.recurring_links_compatible()
 from public,anon,authenticated,juntia_writer;

-- =====================================================================================================================
-- Ampliaciones de tablas existentes (data-model §7; T026): auditoría, idempotencia e índice de la cadena (§8).
-- =====================================================================================================================
alter table juntia_data.audit_events drop constraint audit_events_entity_type_check,drop constraint audit_events_action_check;
alter table juntia_data.audit_events add constraint audit_events_entity_type_check check(entity_type in ('transaction','settlement','group','invitation','budget','goal','goal_entry','usage_request',
 'outing','outing_tag','cover_photo','recurring_rule','recurring_occurrence')),
 add constraint audit_events_action_check check(action in ('create','update','void','move','restore','accept','cancel','regenerate','complete','archive','approve','reject','remove_usage','reactivate',
 'close','reopen','delete','tag','untag','pause','resume','end','confirm','link','skip','unskip'));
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
 'skip_occurrence','unskip_occurrence'));
create index transactions_restored_from on juntia_data.transactions(restored_from_transaction_id) where restored_from_transaction_id is not null;
