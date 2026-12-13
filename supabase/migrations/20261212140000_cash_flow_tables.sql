-- 011 · Flujo y liquidez · migración 1 de 2 (PR A, T008). ADR-024 §6; data-model.md («goal_account_links» y
-- «essential_expense_declarations»); Plan R1 a R3. Las dos tablas nuevas, pequeñas y controladas (ADR-013), con sus
-- check, índices, triggers, RLS y políticas, y las ampliaciones de auditoría e idempotencia. Ninguna tabla existente gana
-- columnas y ninguna función existente se redefine. Las escrituras y la lectura van en la migración 2. Todos los importes
-- de las pruebas son ficticios.
--
-- Ajustes de nombre frente a data-model.md (los permite su encabezado): ninguno en las columnas. La fecha no futura de una
-- declaración (FR-061) la comprueban el trigger de inserción y la función de escritura: un CHECK no puede leer el día de hoy.

-- =====================================================================================================================
-- Tablas (data-model.md).
-- =====================================================================================================================
-- C-9 · Una meta vinculada a la cuenta donde está su dinero. Una fila por meta, que nunca se borra (salvo el borrado de
-- cuenta): desvincular deja item_id en nulo y sube la versión.
create table juntia_data.goal_account_links (
 goal_id uuid primary key references juntia_data.savings_goals(id),
 item_id uuid references juntia_data.net_worth_items(id),
 version integer not null default 1 check(version>0),
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default clock_timestamp(),
 updated_by uuid not null references auth.users(id),
 updated_at timestamptz not null default clock_timestamp()
);
-- «Apartado para metas» de cada cuenta.
create index goal_account_links_item on juntia_data.goal_account_links(item_id) where item_id is not null;

-- C-10 · El gasto esencial mensual declarado de un contexto, con su historia. Solo inserción; rige la más reciente por
-- declared_on, luego created_at y luego id (mismo orden que compareDeclarations de src/domain/cash-flow/staleness.ts).
create table juntia_data.essential_expense_declarations (
 id uuid primary key default gen_random_uuid(),
 owner_user_id uuid references auth.users(id),
 group_id uuid references juntia_data.groups(id),
 amount_minor bigint not null check(amount_minor>0 and amount_minor%100=0 and amount_minor<=99999999900),
 declared_on date not null,
 author_user_id uuid not null references auth.users(id),
 created_at timestamptz not null default clock_timestamp(),
 constraint essential_expense_context_xor check((owner_user_id is null)<>(group_id is null)),
 -- En Yo, quien declara es la dueña; en Nosotros, cualquiera de los dos (FR-074).
 constraint essential_expense_owner_is_author check(owner_user_id is null or owner_user_id=author_user_id)
);
create index essential_expense_owner on juntia_data.essential_expense_declarations(owner_user_id,declared_on desc,created_at desc,id desc)
 where owner_user_id is not null;
create index essential_expense_group on juntia_data.essential_expense_declarations(group_id,declared_on desc,created_at desc,id desc)
 where group_id is not null;

-- =====================================================================================================================
-- RLS y privilegios (ADR-024 §6; ADR-013 §2). Ninguna escritura directa para authenticated: solo las funciones security
-- definer de juntia_writer, sin BYPASSRLS. El vínculo se ve si se ve su meta (y su cuenta, del mismo contexto por el
-- trigger 1); una declaración de Yo solo la lee su dueña; una de Nosotros, los integrantes activos de la pareja activa.
-- =====================================================================================================================
alter table juntia_data.goal_account_links enable row level security;
alter table juntia_data.essential_expense_declarations enable row level security;
revoke all on juntia_data.goal_account_links,juntia_data.essential_expense_declarations from public,anon,authenticated;
grant select on juntia_data.goal_account_links,juntia_data.essential_expense_declarations to authenticated;
grant select,insert on juntia_data.goal_account_links,juntia_data.essential_expense_declarations to juntia_writer;
grant update(item_id,version,updated_by,updated_at) on juntia_data.goal_account_links to juntia_writer;

create policy goal_account_links_read on juntia_data.goal_account_links for select to authenticated,juntia_writer
 using(exists(select 1 from juntia_data.savings_goals g where g.id=goal_id)
  and (item_id is null or exists(select 1 from juntia_data.net_worth_items i where i.id=item_id)));
create policy goal_account_links_insert on juntia_data.goal_account_links for insert to juntia_writer
 with check(created_by=(select auth.uid()) and updated_by=(select auth.uid())
  and exists(select 1 from juntia_data.savings_goals g where g.id=goal_id)
  and (item_id is null or exists(select 1 from juntia_data.net_worth_items i where i.id=item_id)));
create policy goal_account_links_update on juntia_data.goal_account_links for update to juntia_writer
 using(exists(select 1 from juntia_data.savings_goals g where g.id=goal_id))
 with check(updated_by=(select auth.uid()) and exists(select 1 from juntia_data.savings_goals g where g.id=goal_id)
  and (item_id is null or exists(select 1 from juntia_data.net_worth_items i where i.id=item_id)));

create policy essential_expense_read on juntia_data.essential_expense_declarations for select to authenticated,juntia_writer
 using(owner_user_id=(select auth.uid()) or (group_id is not null and juntia_private.is_couple_member(group_id)));
create policy essential_expense_insert on juntia_data.essential_expense_declarations for insert to juntia_writer
 with check(author_user_id=(select auth.uid())
  and ((group_id is null and owner_user_id=(select auth.uid())) or (owner_user_id is null and juntia_private.is_couple_member(group_id))));

-- =====================================================================================================================
-- Triggers. Todos security invoker, set search_path = '' y sin execute para nadie. La excepción del dueño de la tabla
-- (borrado administrativo de cuenta y carga de restauración) va en línea con el catálogo, como en la 008 a la 010.
-- =====================================================================================================================
-- 1. El vínculo meta–cuenta (C-9; FR-051): sin delete salvo el dueño de la tabla; meta, autoría y alta inmutables; la
--    versión nace en 1 y sube de 1 en 1; con cuenta, el elemento es de clase account y del MISMO contexto que la meta.
--    Lee la meta y el elemento con la RLS de quien escribe: uno ajeno da el mismo error que uno inexistente (JT901,
--    JT902), antes de revelar nada.
create function juntia_private.goal_account_links_guard() returns trigger language plpgsql security invoker set search_path='' as $$
declare g_owner uuid; g_group uuid; i_class text; i_owner uuid; i_group uuid;
begin
 if current_user=(select pg_catalog.pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid=tg_relid) then
  return case when tg_op='DELETE' then old else new end;
 end if;
 if tg_op='DELETE' then raise exception using errcode='JT222',message='appendOnly'; end if;
 if tg_op='INSERT' and new.version<>1 then raise exception using errcode='JT222',message='appendOnly'; end if;
 if tg_op='UPDATE' then
  if row(new.goal_id,new.created_by,new.created_at) is distinct from row(old.goal_id,old.created_by,old.created_at) then
   raise exception using errcode='JT013',message='immutableField';
  end if;
  if new.version<>old.version+1 then raise exception using errcode='JT222',message='appendOnly'; end if;
 end if;
 select g.owner_user_id,g.group_id into g_owner,g_group from juntia_data.savings_goals g where g.id=new.goal_id;
 if not found then raise exception using errcode='JT901',message='cashFlowGoalNotFound'; end if;
 if new.item_id is not null then
  select i.item_class,i.owner_user_id,i.group_id into i_class,i_owner,i_group from juntia_data.net_worth_items i where i.id=new.item_id;
  if not found then raise exception using errcode='JT902',message='cashFlowAccountNotFound'; end if;
  if i_class<>'account' or i_owner is distinct from g_owner or i_group is distinct from g_group then
   raise exception using errcode='JT906',message='cashFlowLinkNotAllowed';
  end if;
 end if;
 return new;
end $$;
create trigger goal_account_links_guard before insert or update or delete on juntia_data.goal_account_links
 for each row execute function juntia_private.goal_account_links_guard();

-- 2. El gasto esencial: solo inserción (data-model). Un update nunca; un delete solo el dueño de la tabla (borrado de
--    cuenta, scope.sql). Al insertar fuera del dueño de la tabla: fecha no futura en America/Bogota (FR-061).
create function juntia_private.essential_expense_guard() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if current_user=(select pg_catalog.pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid=tg_relid) then
  return case when tg_op='DELETE' then old else new end;
 end if;
 if tg_op<>'INSERT' then raise exception using errcode='JT222',message='appendOnly'; end if;
 if new.declared_on>(statement_timestamp() at time zone 'America/Bogota')::date then
  raise exception using errcode='JT904',message='cashFlowInvalid',detail='declaredOn';
 end if;
 return new;
end $$;
create trigger essential_expense_guard before insert or update or delete on juntia_data.essential_expense_declarations
 for each row execute function juntia_private.essential_expense_guard();

create trigger goal_account_links_no_truncate before truncate on juntia_data.goal_account_links
 for each statement execute function juntia_private.planning_append_only();
create trigger essential_expense_no_truncate before truncate on juntia_data.essential_expense_declarations
 for each statement execute function juntia_private.planning_append_only();

revoke all on function juntia_private.goal_account_links_guard(),juntia_private.essential_expense_guard()
 from public,anon,authenticated,juntia_writer;

-- =====================================================================================================================
-- Ampliaciones de tablas existentes: las listas de 20261212130000_net_worth_tables.sql, más lo nuevo, al final.
-- =====================================================================================================================
-- Auditoría: 'goal_account_link' (link, unlink, que ya existen) y 'essential_expense' (create, confirm, que ya existen).
alter table juntia_data.audit_events drop constraint audit_events_entity_type_check,drop constraint audit_events_action_check;
alter table juntia_data.audit_events add constraint audit_events_entity_type_check check(entity_type in ('transaction','settlement','group','invitation','budget','goal','goal_entry','usage_request',
 'outing','outing_tag','cover_photo','recurring_rule','recurring_occurrence','capture_preset',
 'distribution',
 'credit','credit_event',
 'net_worth_item','net_worth_snapshot',
 'goal_account_link','essential_expense')),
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
 'link_goal_to_account','unlink_goal_from_account','declare_essential_expense'));

-- DB-M3 de la pre-revisión del #191: cash_flow_month busca, para cada movimiento real del mes, el vínculo vigente con la
-- instancia de Recurrentes que lo creó (por transaction_id). La 007 solo indexó occurrence_id. Índice parcial nuevo sobre
-- una tabla de la 007: no cambia su contrato ni sus permisos (ADR-024 §10, nota del 13 de diciembre).
create index recurring_occurrence_links_transaction on juntia_data.recurring_occurrence_links(transaction_id) where superseded_at is null;
