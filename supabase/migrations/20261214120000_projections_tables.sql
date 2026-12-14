-- 012 · Proyecciones y escenarios · migración 1 de 2 (PR A, T008). ADR-025; data-model.md; FR-060 a FR-069 y FR-082.
-- Cuatro tablas nuevas, pequeñas y controladas (ADR-013), con sus check, índices, triggers, RLS y políticas, y las
-- ampliaciones de auditoría e idempotencia. Solo guardan SUPUESTOS, nunca una cifra proyectada. Ninguna tabla existente
-- gana columnas y ninguna función existente se redefine. Las escrituras y la lectura van en la migración 2. Todos los
-- importes de las pruebas son ficticios.
--
-- Ajustes de nombre frente a data-model.md (los permite su encabezado): la pareja es group_id, como en las demás tablas
-- (data-model la llamaba couple_id), y projection_adjustments tiene clave (scenario_id, id): el id lo genera el cliente y
-- así uno repetido en otro contexto no revela nada.
-- Las referencias de una marca y de un ajuste (regla, crédito, meta, elemento) NO tienen clave foránea: borrar, terminar o
-- archivar lo apuntado nunca se bloquea por un supuesto; se validan solo al escribir (FR-066).

-- =====================================================================================================================
-- Tablas.
-- =====================================================================================================================
-- Los supuestos de la base de un contexto, con su historia. Solo inserción; rige la más reciente por declared_on, luego
-- created_at y luego id (como el gasto esencial de la 011).
create table juntia_data.projection_base_assumptions (
 id uuid primary key default gen_random_uuid(),
 owner_user_id uuid references auth.users(id),
 group_id uuid references juntia_data.groups(id),
 start_groups text[],
 other_expenses_kind text not null check(other_expenses_kind in ('none','fixed','range')),
 other_expenses_minor bigint check(other_expenses_minor>0 and other_expenses_minor%100=0 and other_expenses_minor<=99999999900),
 other_expenses_min_minor bigint check(other_expenses_min_minor>0 and other_expenses_min_minor%100=0 and other_expenses_min_minor<=99999999900),
 other_expenses_max_minor bigint check(other_expenses_max_minor>0 and other_expenses_max_minor%100=0 and other_expenses_max_minor<=99999999900),
 include_partner_share boolean,
 default_horizon_months smallint not null check(default_horizon_months between 1 and 60),
 declared_on date not null,
 author_user_id uuid not null references auth.users(id),
 created_at timestamptz not null default clock_timestamp(),
 constraint projection_assumptions_context_xor check((owner_user_id is null)<>(group_id is null)),
 constraint projection_assumptions_owner_is_author check(owner_user_id is null or owner_user_id=author_user_id),
 -- Nosotros no tiene saldo de partida, «otros gastos» ni «tu parte» (C-7).
 constraint projection_assumptions_by_context check(case when group_id is null
   then start_groups is not null and include_partner_share is not null
   else start_groups is null and include_partner_share is null and other_expenses_kind='none' end),
 -- Grupos de disponibilidad de la 010, al menos uno y sin repetidos.
 constraint projection_assumptions_start_groups check(start_groups is null or (
   array_ndims(start_groups)=1 and array_position(start_groups,null) is null and cardinality(start_groups) between 1 and 3
   and cardinality(start_groups)=coalesce(('on_demand'=any(start_groups))::int,0)+coalesce(('term'=any(start_groups))::int,0)
    +coalesce(('restricted'=any(start_groups))::int,0))),
 constraint projection_assumptions_other_expenses check(case other_expenses_kind
   when 'none' then num_nonnulls(other_expenses_minor,other_expenses_min_minor,other_expenses_max_minor)=0
   when 'fixed' then other_expenses_minor is not null and num_nonnulls(other_expenses_min_minor,other_expenses_max_minor)=0
   else other_expenses_minor is null and other_expenses_min_minor is not null and other_expenses_max_minor is not null
    and other_expenses_min_minor<other_expenses_max_minor end)
);
create index projection_assumptions_owner on juntia_data.projection_base_assumptions(owner_user_id,declared_on desc,created_at desc,id desc)
 where owner_user_id is not null;
create index projection_assumptions_group on juntia_data.projection_base_assumptions(group_id,declared_on desc,created_at desc,id desc)
 where group_id is not null;

-- C-10 · Una recurrencia de gasto marcada como pago de un bien, solo para la proyección. Una fila por regla, que no se
-- borra al quitar la marca: deja item_id en nulo y sube la versión.
create table juntia_data.projection_asset_payment_marks (
 id uuid primary key default gen_random_uuid(),
 rule_id uuid not null unique,
 item_id uuid,
 owner_user_id uuid references auth.users(id),
 group_id uuid references juntia_data.groups(id),
 version integer not null default 1 check(version>0),
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default clock_timestamp(),
 updated_by uuid not null references auth.users(id),
 updated_at timestamptz not null default clock_timestamp(),
 constraint projection_marks_context_xor check((owner_user_id is null)<>(group_id is null))
);
create index projection_marks_owner on juntia_data.projection_asset_payment_marks(owner_user_id) where owner_user_id is not null;
create index projection_marks_group on juntia_data.projection_asset_payment_marks(group_id) where group_id is not null;

-- C-13 · Un escenario guardado: nombre, horizonte y versión. Nunca resultados (FR-064).
create table juntia_data.projection_scenarios (
 id uuid primary key default gen_random_uuid(),
 owner_user_id uuid references auth.users(id),
 group_id uuid references juntia_data.groups(id),
 name text not null check(name=btrim(name) and char_length(name) between 1 and 60),
 horizon_months smallint not null check(horizon_months between 1 and 60),
 version integer not null default 1 check(version>0),
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default clock_timestamp(),
 updated_by uuid not null references auth.users(id),
 updated_at timestamptz not null default clock_timestamp(),
 constraint projection_scenarios_context_xor check((owner_user_id is null)<>(group_id is null))
);
create unique index projection_scenarios_owner_name on juntia_data.projection_scenarios(owner_user_id,name) where owner_user_id is not null;
create unique index projection_scenarios_group_name on juntia_data.projection_scenarios(group_id,name) where group_id is not null;

-- C-8 y C-9 · Los ajustes de un escenario, en orden. Sin contexto propio: lo heredan de su escenario.
create table juntia_data.projection_adjustments (
 id uuid not null,
 scenario_id uuid not null references juntia_data.projection_scenarios(id) on delete cascade,
 position smallint not null check(position between 1 and 30),
 kind text not null check(kind in ('income_change','income_new','income_include_conditional','expense_once','expense_monthly',
  'credit_extra_payment','credit_hypothetical','goal_contribution','asset_value','invest','base_override')),
 label text check(label=btrim(label) and char_length(label) between 1 and 60),
 rule_id uuid,
 credit_id uuid,
 goal_id uuid,
 item_id uuid,
 -- El tope de una foto de la 010 es el de un valor de bien; los demás tipos tienen además el de las metas (abajo).
 amount_minor bigint check(amount_minor>=0 and amount_minor%100=0 and amount_minor<=99999999999900),
 amount_min_minor bigint check(amount_min_minor>0 and amount_min_minor%100=0 and amount_min_minor<=99999999900),
 amount_max_minor bigint check(amount_max_minor>0 and amount_max_minor%100=0 and amount_max_minor<=99999999900),
 other_expenses_kind text check(other_expenses_kind in ('none','fixed','range')),
 include_partner_share boolean,
 goal_target_minor bigint check(goal_target_minor>0 and goal_target_minor%100=0 and goal_target_minor<=99999999900),
 starts_on date not null check(starts_on between date '2000-01-01' and date '2200-12-31'),
 ends_on date check(ends_on<=date '2200-12-31'),
 installments smallint check(installments between 1 and 480),
 frequency text check(frequency in ('once','monthly')),
 credit_mode text check(credit_mode in ('term','payment')),
 rate_ea_millionths integer check(rate_ea_millionths between 0 and 1000000),
 share_first_member_bp integer check(share_first_member_bp between 0 and 10000),
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default clock_timestamp(),
 primary key(scenario_id,id),
 constraint projection_adjustments_dates check(ends_on is null or ends_on>=starts_on),
 constraint projection_adjustments_amount_cap check(kind='asset_value' or amount_minor is null or amount_minor<=99999999900),
 -- Cero solo para quitar: un ingreso registrado o un gasto mensual registrado.
 constraint projection_adjustments_zero check(amount_minor is null or amount_minor>0 or kind='income_change'
  or (kind='expense_monthly' and rule_id is not null)),
 constraint projection_adjustments_range check((amount_min_minor is null)=(amount_max_minor is null)
  and (amount_min_minor is null or amount_min_minor<amount_max_minor)),
 -- La matriz de columnas: cada tipo exige las suyas y deja nulas las demás.
 constraint projection_adjustments_matrix check(case kind
  when 'income_change' then rule_id is not null and amount_minor is not null
   and num_nonnulls(label,credit_id,goal_id,item_id,amount_min_minor,amount_max_minor,other_expenses_kind,include_partner_share,
    goal_target_minor,installments,frequency,credit_mode,rate_ea_millionths,share_first_member_bp)=0
  when 'income_new' then label is not null and frequency is not null
   and (amount_minor is null)<>(amount_min_minor is null)
   and (frequency='monthly' or num_nonnulls(ends_on,installments)=0)
   and num_nonnulls(rule_id,credit_id,goal_id,item_id,other_expenses_kind,include_partner_share,goal_target_minor,credit_mode,
    rate_ea_millionths,share_first_member_bp)=0
  when 'income_include_conditional' then rule_id is not null
   and num_nonnulls(label,credit_id,goal_id,item_id,amount_min_minor,amount_max_minor,other_expenses_kind,include_partner_share,
    goal_target_minor,installments,frequency,credit_mode,rate_ea_millionths,share_first_member_bp)=0
  when 'expense_once' then label is not null and amount_minor is not null and (installments is null or installments between 2 and 60)
   and num_nonnulls(rule_id,credit_id,goal_id,item_id,amount_min_minor,amount_max_minor,other_expenses_kind,include_partner_share,
    goal_target_minor,ends_on,frequency,credit_mode,rate_ea_millionths)=0
  when 'expense_monthly' then (rule_id is null)<>(label is null)
   and (amount_minor is null)<>(amount_min_minor is null)
   and (rule_id is null or num_nonnulls(share_first_member_bp,installments)=0)
   and num_nonnulls(credit_id,goal_id,item_id,other_expenses_kind,include_partner_share,goal_target_minor,frequency,credit_mode,
    rate_ea_millionths)=0
  when 'credit_extra_payment' then credit_id is not null and amount_minor is not null and frequency is not null and credit_mode is not null
   and num_nonnulls(label,rule_id,goal_id,item_id,amount_min_minor,amount_max_minor,other_expenses_kind,include_partner_share,
    goal_target_minor,ends_on,installments,rate_ea_millionths,share_first_member_bp)=0
  when 'credit_hypothetical' then label is not null and amount_minor is not null and rate_ea_millionths is not null and installments is not null
   and num_nonnulls(rule_id,credit_id,goal_id,item_id,amount_min_minor,amount_max_minor,other_expenses_kind,include_partner_share,
    goal_target_minor,ends_on,frequency,credit_mode)=0
  when 'goal_contribution' then amount_minor is not null and frequency is not null
   and case when goal_id is null then label is not null and goal_target_minor is not null else label is null and goal_target_minor is null end
   and (frequency='monthly' or num_nonnulls(ends_on,installments)=0)
   and num_nonnulls(rule_id,credit_id,item_id,amount_min_minor,amount_max_minor,other_expenses_kind,include_partner_share,credit_mode,
    rate_ea_millionths,share_first_member_bp)=0
  when 'asset_value' then amount_minor is not null and (item_id is null)<>(label is null)
   and num_nonnulls(rule_id,credit_id,goal_id,amount_min_minor,amount_max_minor,other_expenses_kind,include_partner_share,
    goal_target_minor,ends_on,installments,frequency,credit_mode,share_first_member_bp)=0
  when 'invest' then amount_minor is not null
   and num_nonnulls(label,rule_id,credit_id,goal_id,item_id,amount_min_minor,amount_max_minor,other_expenses_kind,include_partner_share,
    goal_target_minor,ends_on,installments,frequency,credit_mode,share_first_member_bp)=0
  when 'base_override' then num_nonnulls(other_expenses_kind,include_partner_share)>0
   and case coalesce(other_expenses_kind,'none')
    when 'none' then num_nonnulls(amount_minor,amount_min_minor,amount_max_minor)=0
    when 'fixed' then amount_minor is not null and amount_min_minor is null
    else amount_minor is null and amount_min_minor is not null end
   and num_nonnulls(label,rule_id,credit_id,goal_id,item_id,goal_target_minor,ends_on,installments,frequency,credit_mode,
    rate_ea_millionths,share_first_member_bp)=0
  else false end)
);
-- Como mucho un abono mensual por crédito y escenario (Plan R5).
create unique index projection_adjustments_monthly_prepayment on juntia_data.projection_adjustments(scenario_id,credit_id)
 where kind='credit_extra_payment' and frequency='monthly';

-- =====================================================================================================================
-- RLS y privilegios (ADR-013 §2). Ninguna escritura directa para authenticated: solo las funciones security definer de
-- juntia_writer, sin BYPASSRLS. Lo de Yo lo lee su dueña; lo de Nosotros, los integrantes activos de la pareja activa.
-- =====================================================================================================================
alter table juntia_data.projection_base_assumptions enable row level security;
alter table juntia_data.projection_asset_payment_marks enable row level security;
alter table juntia_data.projection_scenarios enable row level security;
alter table juntia_data.projection_adjustments enable row level security;
revoke all on juntia_data.projection_base_assumptions,juntia_data.projection_asset_payment_marks,juntia_data.projection_scenarios,
 juntia_data.projection_adjustments from public,anon,authenticated;
grant select on juntia_data.projection_base_assumptions,juntia_data.projection_asset_payment_marks,juntia_data.projection_scenarios,
 juntia_data.projection_adjustments to authenticated;
grant select,insert on juntia_data.projection_base_assumptions,juntia_data.projection_asset_payment_marks,juntia_data.projection_scenarios,
 juntia_data.projection_adjustments to juntia_writer;
grant update(item_id,version,updated_by,updated_at) on juntia_data.projection_asset_payment_marks to juntia_writer;
grant update(name,horizon_months,version,updated_by,updated_at) on juntia_data.projection_scenarios to juntia_writer;
grant update(position) on juntia_data.projection_adjustments to juntia_writer;
grant delete on juntia_data.projection_scenarios,juntia_data.projection_adjustments to juntia_writer;

create policy projection_assumptions_read on juntia_data.projection_base_assumptions for select to authenticated,juntia_writer
 using(owner_user_id=(select auth.uid()) or (group_id is not null and juntia_private.is_couple_member(group_id)));
create policy projection_assumptions_insert on juntia_data.projection_base_assumptions for insert to juntia_writer
 with check(author_user_id=(select auth.uid())
  and ((group_id is null and owner_user_id=(select auth.uid())) or (owner_user_id is null and juntia_private.is_couple_member(group_id))));

create policy projection_marks_read on juntia_data.projection_asset_payment_marks for select to authenticated,juntia_writer
 using(owner_user_id=(select auth.uid()) or (group_id is not null and juntia_private.is_couple_member(group_id)));
create policy projection_marks_insert on juntia_data.projection_asset_payment_marks for insert to juntia_writer
 with check(created_by=(select auth.uid()) and updated_by=(select auth.uid())
  and ((group_id is null and owner_user_id=(select auth.uid())) or (owner_user_id is null and juntia_private.is_couple_member(group_id))));
create policy projection_marks_update on juntia_data.projection_asset_payment_marks for update to juntia_writer
 using(owner_user_id=(select auth.uid()) or (group_id is not null and juntia_private.is_couple_member(group_id)))
 with check(updated_by=(select auth.uid())
  and (owner_user_id=(select auth.uid()) or (group_id is not null and juntia_private.is_couple_member(group_id))));

create policy projection_scenarios_read on juntia_data.projection_scenarios for select to authenticated,juntia_writer
 using(owner_user_id=(select auth.uid()) or (group_id is not null and juntia_private.is_couple_member(group_id)));
create policy projection_scenarios_insert on juntia_data.projection_scenarios for insert to juntia_writer
 with check(created_by=(select auth.uid()) and updated_by=(select auth.uid())
  and ((group_id is null and owner_user_id=(select auth.uid())) or (owner_user_id is null and juntia_private.is_couple_member(group_id))));
create policy projection_scenarios_update on juntia_data.projection_scenarios for update to juntia_writer
 using(owner_user_id=(select auth.uid()) or (group_id is not null and juntia_private.is_couple_member(group_id)))
 with check(updated_by=(select auth.uid())
  and (owner_user_id=(select auth.uid()) or (group_id is not null and juntia_private.is_couple_member(group_id))));
create policy projection_scenarios_delete on juntia_data.projection_scenarios for delete to juntia_writer
 using(owner_user_id=(select auth.uid()) or (group_id is not null and juntia_private.is_couple_member(group_id)));

create policy projection_adjustments_read on juntia_data.projection_adjustments for select to authenticated,juntia_writer
 using(exists(select 1 from juntia_data.projection_scenarios s where s.id=scenario_id));
create policy projection_adjustments_insert on juntia_data.projection_adjustments for insert to juntia_writer
 with check(created_by=(select auth.uid()) and exists(select 1 from juntia_data.projection_scenarios s where s.id=scenario_id));
create policy projection_adjustments_update on juntia_data.projection_adjustments for update to juntia_writer
 using(exists(select 1 from juntia_data.projection_scenarios s where s.id=scenario_id))
 with check(exists(select 1 from juntia_data.projection_scenarios s where s.id=scenario_id));
create policy projection_adjustments_delete on juntia_data.projection_adjustments for delete to juntia_writer
 using(exists(select 1 from juntia_data.projection_scenarios s where s.id=scenario_id));

-- =====================================================================================================================
-- Triggers. Todos security invoker, set search_path = '' y sin execute para nadie. La excepción del dueño de la tabla
-- (borrado administrativo de cuenta y carga de restauración) va en línea con el catálogo, como en la 008 a la 011.
-- =====================================================================================================================
-- 1. Supuestos de la base: solo inserción y declared_on del servidor (hoy en America/Bogota).
create function juntia_private.projection_assumptions_guard() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if current_user=(select pg_catalog.pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid=tg_relid) then
  return case when tg_op='DELETE' then old else new end;
 end if;
 if tg_op<>'INSERT' then raise exception using errcode='JT222',message='appendOnly'; end if;
 new.declared_on:=(statement_timestamp() at time zone 'America/Bogota')::date;
 return new;
end $$;
create trigger projection_assumptions_guard before insert or update or delete on juntia_data.projection_base_assumptions
 for each row execute function juntia_private.projection_assumptions_guard();

-- 2. La marca: sin delete salvo el dueño de la tabla; regla, contexto y alta inmutables; la versión nace en 1 y sube de 1
--    en 1. Con bien, la regla es de gasto, abierta a la lectura de quien escribe, de importe fijo en su versión vigente y
--    sin crédito vinculado, y el bien es un bien activo del MISMO contexto. Quitar la marca (item_id nulo) no revalida.
create function juntia_private.projection_marks_guard() returns trigger language plpgsql security invoker set search_path='' as $$
declare r_kind text; r_owner uuid; r_group uuid; r_amount text; i_class text; i_status text; i_owner uuid; i_group uuid;
begin
 if current_user=(select pg_catalog.pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid=tg_relid) then
  return case when tg_op='DELETE' then old else new end;
 end if;
 if tg_op='DELETE' then raise exception using errcode='JT222',message='appendOnly'; end if;
 if tg_op='INSERT' and new.version<>1 then raise exception using errcode='JT222',message='appendOnly'; end if;
 if tg_op='UPDATE' then
  if row(new.id,new.rule_id,new.owner_user_id,new.group_id,new.created_by,new.created_at)
   is distinct from row(old.id,old.rule_id,old.owner_user_id,old.group_id,old.created_by,old.created_at) then
   raise exception using errcode='JT013',message='immutableField';
  end if;
  if new.version<>old.version+1 then raise exception using errcode='JT222',message='appendOnly'; end if;
 end if;
 select r.kind,r.owner_user_id,r.group_id into r_kind,r_owner,r_group from juntia_data.recurring_rules r where r.id=new.rule_id;
 if not found or r_owner is distinct from new.owner_user_id or r_group is distinct from new.group_id then
  raise exception using errcode='JT925',message='projectionReferenceNotFound';
 end if;
 if new.item_id is not null then
  select v.amount_kind into r_amount from juntia_data.recurring_rule_versions v where v.rule_id=new.rule_id order by v.version_no desc limit 1;
  select i.item_class,i.status,i.owner_user_id,i.group_id into i_class,i_status,i_owner,i_group
   from juntia_data.net_worth_items i where i.id=new.item_id;
  if not found or i_owner is distinct from new.owner_user_id or i_group is distinct from new.group_id then
   raise exception using errcode='JT925',message='projectionReferenceNotFound';
  end if;
  if r_kind<>'expense' or r_amount is distinct from 'fixed' or i_class<>'asset' or i_status<>'active'
   or exists(select 1 from juntia_data.credits c where c.recurring_rule_id=new.rule_id) then
   raise exception using errcode='JT929',message='projectionMarkNotAllowed';
  end if;
 end if;
 return new;
end $$;
create trigger projection_marks_guard before insert or update or delete on juntia_data.projection_asset_payment_marks
 for each row execute function juntia_private.projection_marks_guard();

-- 3. El ajuste nuevo o cambiado (cambiarlo es borrarlo e insertarlo; el update solo mueve la posición y no revalida):
--    el tipo vale en el contexto de su escenario (FR-061), la fecha no es anterior a hoy (FR-069), lo apuntado es del
--    contexto que corresponde, visible para quien escribe y sigue elegible: recurrencia sin terminar (el mismo criterio
--    que el estado de recurring_rules_overview; en pausa vale), crédito activo, meta sin archivar y bien activo (FR-066:
--    el mismo error para lo ajeno y lo que dejó de ser elegible que para lo inexistente). Y no hay otro ajuste sobre lo
--    mismo (FR-061). Los que ya estaban y no cambiaron no se vuelven a insertar (E10e).
create function juntia_private.projection_adjustments_guard() returns trigger language plpgsql security invoker set search_path='' as $$
declare
 s_owner uuid; s_group uuid; v_us boolean; v_ok boolean; v_today date:=(statement_timestamp() at time zone 'America/Bogota')::date;
begin
 if current_user=(select pg_catalog.pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid=tg_relid) then
  return new;
 end if;
 if tg_op='UPDATE' then
  if (pg_catalog.to_jsonb(new)-'position') is distinct from (pg_catalog.to_jsonb(old)-'position') then
   raise exception using errcode='JT013',message='immutableField';
  end if;
  return new;
 end if;
 select s.owner_user_id,s.group_id into s_owner,s_group from juntia_data.projection_scenarios s where s.id=new.scenario_id;
 if not found then raise exception using errcode='JT921',message='projectionScenarioNotFound'; end if;
 v_us:=s_group is not null;
 -- El contexto: ingresos, «invertir» y los supuestos de la base son solo de Yo; la parte de cada uno, solo de Nosotros.
 if v_us and new.kind in ('income_change','income_new','income_include_conditional','invest','base_override') then
  raise exception using errcode='JT923',message='projectionInvalid',detail=new.id::text;
 end if;
 if not v_us and new.share_first_member_bp is not null then
  raise exception using errcode='JT923',message='projectionInvalid',detail=new.id::text;
 end if;
 if new.starts_on<v_today then raise exception using errcode='JT923',message='projectionInvalid',detail=new.id::text; end if;
 -- Las referencias. Desde Yo, a lo de Nosotros solo un abono y un aporte; desde Nosotros, nunca a lo de Yo.
 v_ok:=true;
 if new.rule_id is not null then
  v_ok:=exists(select 1 from juntia_data.recurring_rules r where r.id=new.rule_id
   and r.owner_user_id is not distinct from s_owner and r.group_id is not distinct from s_group
   and r.kind=case when new.kind='expense_monthly' then 'expense' else 'income' end
   and r.lifecycle='open' and (r.end_date is null or r.end_date>=v_today)
   -- Con número de veces o de una sola fecha, termina el día de su última instancia.
   and ((r.occurrence_count is null and r.unit<>'once') or coalesce(
     (select o.planned_date from juntia_data.recurring_occurrences o where o.rule_id=r.id and o."position"=coalesce(r.occurrence_count,1)),
     (select p.planned_date from juntia_private.recurring_positions(r.unit,r."interval",r.origin_period_start,
       (select jsonb_agg(jsonb_build_object('from',x.day_from_position,'ref_day',x.ref_day,'weekday',x.weekday,
         'semimonth_days',to_jsonb(x.semimonth_days),'once_date',x.once_date) order by x.version_no)
        from juntia_data.recurring_rule_versions x where x.rule_id=r.id),
       null,coalesce(r.occurrence_count,1),coalesce(r.occurrence_count,1),'9999-12-31'::date) p),
     'infinity'::date)>v_today));
 elsif new.credit_id is not null then
  v_ok:=exists(select 1 from juntia_data.credits c where c.id=new.credit_id and c.status='active'
   and ((c.owner_user_id is not distinct from s_owner and c.group_id is not distinct from s_group) or (not v_us and c.group_id is not null)));
 elsif new.goal_id is not null then
  v_ok:=exists(select 1 from juntia_data.savings_goals g where g.id=new.goal_id and g.status<>'archived'
   and ((g.owner_user_id is not distinct from s_owner and g.group_id is not distinct from s_group) or (not v_us and g.group_id is not null)));
 elsif new.item_id is not null then
  v_ok:=exists(select 1 from juntia_data.net_worth_items i where i.id=new.item_id and i.item_class='asset' and i.status='active'
   and i.owner_user_id is not distinct from s_owner and i.group_id is not distinct from s_group);
 end if;
 if not v_ok then raise exception using errcode='JT925',message='projectionReferenceNotFound',detail=new.id::text; end if;
 -- Dos ajustes sobre lo mismo: periodos que se cruzan sobre una recurrencia; la misma fecha sobre un supuesto de la base
 -- o sobre un bien; dos abonos mensuales al mismo crédito.
 if exists(select 1 from juntia_data.projection_adjustments o where o.scenario_id=new.scenario_id and o.id<>new.id and (
   (new.rule_id is not null and o.rule_id=new.rule_id
     and new.starts_on<=coalesce(o.ends_on,'infinity'::date) and o.starts_on<=coalesce(new.ends_on,'infinity'::date))
   or (new.kind='base_override' and o.kind='base_override' and o.starts_on=new.starts_on
     and ((new.other_expenses_kind is not null and o.other_expenses_kind is not null)
      or (new.include_partner_share is not null and o.include_partner_share is not null)))
   or (new.kind='asset_value' and o.kind='asset_value' and o.item_id=new.item_id and o.starts_on=new.starts_on)
   or (new.kind='credit_extra_payment' and o.kind='credit_extra_payment' and o.credit_id=new.credit_id
     and new.frequency='monthly' and o.frequency='monthly'))) then
  raise exception using errcode='JT928',message='projectionOverlap',detail=new.id::text;
 end if;
 return new;
end $$;
create trigger projection_adjustments_guard before insert or update on juntia_data.projection_adjustments
 for each row execute function juntia_private.projection_adjustments_guard();

-- La posición es única por escenario y se comprueba al cerrar la escritura, para poder intercambiar posiciones. No es una
-- restricción unique diferible: el respaldo carga con ON CONFLICT DO NOTHING, que PostgreSQL no admite contra ellas
-- (55000). Sin excepción para el dueño: es integridad pura y la copia la cumple.
create function juntia_private.projection_adjustments_positions() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if exists(select 1 from juntia_data.projection_adjustments a where a.scenario_id=new.scenario_id
   group by a.position having count(*)>1) then
  raise exception using errcode='23505',message='projectionPosition';
 end if;
 return null;
end $$;
create constraint trigger projection_adjustments_positions after insert or update on juntia_data.projection_adjustments
 deferrable initially deferred for each row execute function juntia_private.projection_adjustments_positions();

create trigger projection_assumptions_no_truncate before truncate on juntia_data.projection_base_assumptions
 for each statement execute function juntia_private.planning_append_only();
create trigger projection_marks_no_truncate before truncate on juntia_data.projection_asset_payment_marks
 for each statement execute function juntia_private.planning_append_only();
create trigger projection_scenarios_no_truncate before truncate on juntia_data.projection_scenarios
 for each statement execute function juntia_private.planning_append_only();
create trigger projection_adjustments_no_truncate before truncate on juntia_data.projection_adjustments
 for each statement execute function juntia_private.planning_append_only();

revoke all on function juntia_private.projection_assumptions_guard(),juntia_private.projection_marks_guard(),
 juntia_private.projection_adjustments_guard(),juntia_private.projection_adjustments_positions()
 from public,anon,authenticated,juntia_writer;

-- =====================================================================================================================
-- Ampliaciones de tablas existentes: las listas de 20261212140000_cash_flow_tables.sql, más lo nuevo, al final.
-- =====================================================================================================================
-- Auditoría: los supuestos de la base (create), la marca (link, unlink) y el escenario (create, update, delete).
alter table juntia_data.audit_events drop constraint audit_events_entity_type_check,drop constraint audit_events_action_check;
alter table juntia_data.audit_events add constraint audit_events_entity_type_check check(entity_type in ('transaction','settlement','group','invitation','budget','goal','goal_entry','usage_request',
 'outing','outing_tag','cover_photo','recurring_rule','recurring_occurrence','capture_preset',
 'distribution',
 'credit','credit_event',
 'net_worth_item','net_worth_snapshot',
 'goal_account_link','essential_expense',
 'projection_assumption','projection_asset_mark','projection_scenario')),
 add constraint audit_events_action_check check(action in ('create','update','void','move','restore','accept','cancel','regenerate','complete','archive','approve','reject','remove_usage','reactivate',
 'close','reopen','delete','tag','untag','pause','resume','end','confirm','link','skip','unskip',
 'adjust',
 'unlink'));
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
 'save_distribution_standing','save_distribution_adjustment','clear_distribution_adjustment',
 'create_credit','update_credit','archive_credit','record_credit_event','void_credit_event','set_credit_shares',
 'create_net_worth_item','update_net_worth_item','archive_net_worth_item','set_net_worth_item_shares','record_net_worth_snapshots',
 'void_net_worth_snapshot','link_credit_to_item','unlink_credit_from_item',
 'link_goal_to_account','unlink_goal_from_account','declare_essential_expense',
 'projection_declare_base_assumptions','projection_set_asset_mark','projection_save_scenario','projection_delete_scenario'));
