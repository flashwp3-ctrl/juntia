-- 010 · Cuentas, activos y patrimonio · migración 1 de 2 (PR A, T008). ADR-023 §1, §2, §4, §5, §6 y §9; data-model.md;
-- Plan R1 a R3 y R8. Las cuatro tablas con sus check, únicos e índices; los triggers (identidad del elemento, fotos de
-- solo inserción y anulación, la foto que confirma, participación diferida, vínculo bien–crédito de mismo contexto); RLS y
-- políticas; y las ampliaciones de auditoría e idempotencia. Ninguna tabla existente gana columnas y ninguna función
-- existente se redefine; nada toca las tablas de créditos (ADR-022 no cambia). Las funciones de escritura y las lecturas
-- van en la migración 2. Todos los importes de las pruebas son ficticios.
--
-- Ajustes de nombre frente a data-model.md (los permite su encabezado):
-- - «Un trigger comprueba que el tipo es de su clase» es un CHECK de la fila (net_worth_items_type_of_class): la regla
--   solo lee la fila y así la cumple igual una fila restaurada, como credits_first_due de la 009.
-- - La fecha no futura de una foto (FR-021) la comprueba el trigger de inserción y la función de escritura: un CHECK no
--   puede leer el día de hoy.

-- =====================================================================================================================
-- Tablas (data-model.md). Importes en minor: fotos hasta 99.999.999.999.900 (FR-012), mil veces el tope de un gasto.
-- =====================================================================================================================
create table juntia_data.net_worth_items (
 id uuid primary key default gen_random_uuid(),
 owner_user_id uuid references auth.users(id),
 group_id uuid references juntia_data.groups(id),
 item_class text not null check(item_class in ('account','asset','liability')),
 item_type text not null,
 name text not null check(name=btrim(name) and char_length(name) between 1 and 60),
 note text check(note is null or (note=btrim(note) and char_length(note) between 1 and 280)),
 legal_holder text check(legal_holder is null or (legal_holder=btrim(legal_holder) and char_length(legal_holder) between 1 and 120)),
 currency text not null default 'COP' check(currency='COP'),
 availability text check(availability in ('on_demand','term','restricted')),
 maturity_date date,
 final_price_minor bigint check(final_price_minor>0 and final_price_minor%100=0 and final_price_minor<=99999999999900),
 acquisition_minor bigint check(acquisition_minor>0 and acquisition_minor%100=0 and acquisition_minor<=99999999999900),
 status text not null default 'active' check(status in ('active','archived')),
 archived_at timestamptz,
 version integer not null default 1 check(version>=1),
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default clock_timestamp(),
 updated_by uuid not null references auth.users(id),
 updated_at timestamptz not null default clock_timestamp(),
 constraint net_worth_items_context_xor check((owner_user_id is null)<>(group_id is null)),
 constraint net_worth_items_status_marks check((status='archived')=(archived_at is not null)),
 -- Decisión 37.2: lista cerrada de tipos por clase. La misma que ITEM_TYPES de src/domain/net-worth/types.ts.
 constraint net_worth_items_type_of_class check(
  (item_class='account' and item_type in ('savings','checking','cash','cdt','investment_fund','stocks','voluntary_pension','other_account'))
  or (item_class='asset' and item_type in ('home','investment_property','off_plan','vehicle','other_asset'))
  or (item_class='liability' and item_type in ('credit_card','informal_debt','other_liability'))),
 -- C-12: la disponibilidad solo en cuentas; el vencimiento solo «con vencimiento».
 constraint net_worth_items_availability_account check(availability is null or item_class='account'),
 -- coalesce: con availability nula, la comparación es nula y un check nulo pasa (gate de f3c8d33, 19a prueba 44).
 constraint net_worth_items_maturity_term check(maturity_date is null or coalesce(availability='term',false)),
 -- C-8: el precio final solo en un inmueble sobre planos; el valor de compra solo en bienes. Informativos, nunca suman.
 constraint net_worth_items_final_price_off_plan check(final_price_minor is null or (item_class='asset' and item_type='off_plan')),
 constraint net_worth_items_acquisition_asset check(acquisition_minor is null or item_class='asset')
);
create index net_worth_items_owner on juntia_data.net_worth_items(owner_user_id,id);
create index net_worth_items_group on juntia_data.net_worth_items(group_id,id);

create table juntia_data.net_worth_snapshots (
 id uuid primary key default gen_random_uuid(),
 item_id uuid not null references juntia_data.net_worth_items(id) on delete restrict,
 as_of_date date not null,
 amount_minor bigint not null check(amount_minor>=0 and amount_minor%100=0 and amount_minor<=99999999999900),
 author_user_id uuid not null references auth.users(id),
 -- R3: solo en un «sin cambio» de «Revisar saldos»; la foto vigente que confirma, del mismo elemento y con el mismo
 -- importe (trigger 3). Diferible: la carga de restauración la comprueba al final (T016) y el borrado de cuenta borra las
 -- fotos de un elemento de una vez.
 confirms_snapshot_id uuid references juntia_data.net_worth_snapshots(id) on delete restrict deferrable initially immediate,
 voided_at timestamptz,
 voided_by uuid references auth.users(id),
 created_at timestamptz not null default clock_timestamp(),
 constraint net_worth_snapshots_void_pair check((voided_at is null)=(voided_by is null)),
 constraint net_worth_snapshots_not_self check(confirms_snapshot_id is null or confirms_snapshot_id<>id)
);
-- La foto vigente: fecha, registro e id, de mayor a menor (FR-021).
create index net_worth_snapshots_current on juntia_data.net_worth_snapshots(item_id,as_of_date desc,created_at desc,id desc);
create index net_worth_snapshots_confirms on juntia_data.net_worth_snapshots(confirms_snapshot_id) where confirms_snapshot_id is not null;

create table juntia_data.net_worth_item_shares (
 item_id uuid not null references juntia_data.net_worth_items(id),
 user_id uuid not null references auth.users(id),
 percent smallint not null check(percent between 0 and 100),
 primary key(item_id,user_id)
);

create table juntia_data.net_worth_credit_links (
 credit_id uuid primary key references juntia_data.credits(id),
 item_id uuid not null references juntia_data.net_worth_items(id),
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default clock_timestamp()
);
create index net_worth_credit_links_item on juntia_data.net_worth_credit_links(item_id,credit_id);

-- =====================================================================================================================
-- RLS y privilegios (ADR-023 §6; ADR-013 §2). Ninguna escritura directa para authenticated: solo las funciones security
-- definer de juntia_writer, sin BYPASSRLS. Un elemento de Yo solo lo lee su dueño; uno de Nosotros, los integrantes
-- activos de una pareja activa. Las hijas heredan la visibilidad de su elemento.
-- =====================================================================================================================
alter table juntia_data.net_worth_items enable row level security;
alter table juntia_data.net_worth_snapshots enable row level security;
alter table juntia_data.net_worth_item_shares enable row level security;
alter table juntia_data.net_worth_credit_links enable row level security;
revoke all on juntia_data.net_worth_items,juntia_data.net_worth_snapshots,juntia_data.net_worth_item_shares,juntia_data.net_worth_credit_links
 from public,anon,authenticated;
grant select on juntia_data.net_worth_items,juntia_data.net_worth_snapshots,juntia_data.net_worth_item_shares,juntia_data.net_worth_credit_links
 to authenticated;
grant select,insert on juntia_data.net_worth_items,juntia_data.net_worth_snapshots,juntia_data.net_worth_item_shares,juntia_data.net_worth_credit_links
 to juntia_writer;
grant update(item_type,name,note,legal_holder,availability,maturity_date,final_price_minor,acquisition_minor,status,archived_at,version,updated_by,updated_at)
 on juntia_data.net_worth_items to juntia_writer;
grant update(voided_at,voided_by) on juntia_data.net_worth_snapshots to juntia_writer;
grant update(percent) on juntia_data.net_worth_item_shares to juntia_writer;
-- Desvincular borra la fila (data-model; auditado): no es dinero.
grant delete on juntia_data.net_worth_credit_links to juntia_writer;

create policy net_worth_items_read on juntia_data.net_worth_items for select to authenticated,juntia_writer
 using(owner_user_id=(select auth.uid()) or juntia_private.is_couple_member(group_id));
create policy net_worth_items_insert on juntia_data.net_worth_items for insert to juntia_writer
 with check(created_by=(select auth.uid()) and updated_by=(select auth.uid())
  and ((group_id is null and owner_user_id=(select auth.uid())) or (owner_user_id is null and juntia_private.is_couple_member(group_id))));
create policy net_worth_items_update on juntia_data.net_worth_items for update to juntia_writer
 using(owner_user_id=(select auth.uid()) or juntia_private.is_couple_member(group_id))
 with check(updated_by=(select auth.uid()) and (owner_user_id=(select auth.uid()) or juntia_private.is_couple_member(group_id)));
create policy net_worth_snapshots_read on juntia_data.net_worth_snapshots for select to authenticated,juntia_writer
 using(exists(select 1 from juntia_data.net_worth_items i where i.id=item_id));
create policy net_worth_snapshots_insert on juntia_data.net_worth_snapshots for insert to juntia_writer
 with check(author_user_id=(select auth.uid()) and exists(select 1 from juntia_data.net_worth_items i where i.id=item_id));
create policy net_worth_snapshots_void on juntia_data.net_worth_snapshots for update to juntia_writer
 using(exists(select 1 from juntia_data.net_worth_items i where i.id=item_id))
 with check(voided_by=(select auth.uid()) and exists(select 1 from juntia_data.net_worth_items i where i.id=item_id));
create policy net_worth_item_shares_read on juntia_data.net_worth_item_shares for select to authenticated,juntia_writer
 using(exists(select 1 from juntia_data.net_worth_items i where i.id=item_id));
create policy net_worth_item_shares_insert on juntia_data.net_worth_item_shares for insert to juntia_writer
 with check(exists(select 1 from juntia_data.net_worth_items i where i.id=item_id));
create policy net_worth_item_shares_update on juntia_data.net_worth_item_shares for update to juntia_writer
 using(exists(select 1 from juntia_data.net_worth_items i where i.id=item_id))
 with check(exists(select 1 from juntia_data.net_worth_items i where i.id=item_id));
-- El vínculo se ve si se ven el bien Y el crédito (los dos son del mismo contexto: trigger 5).
create policy net_worth_credit_links_read on juntia_data.net_worth_credit_links for select to authenticated,juntia_writer
 using(exists(select 1 from juntia_data.net_worth_items i where i.id=item_id) and exists(select 1 from juntia_data.credits c where c.id=credit_id));
create policy net_worth_credit_links_insert on juntia_data.net_worth_credit_links for insert to juntia_writer
 with check(created_by=(select auth.uid()) and exists(select 1 from juntia_data.net_worth_items i where i.id=item_id)
  and exists(select 1 from juntia_data.credits c where c.id=credit_id));
create policy net_worth_credit_links_delete on juntia_data.net_worth_credit_links for delete to juntia_writer
 using(exists(select 1 from juntia_data.net_worth_items i where i.id=item_id) and exists(select 1 from juntia_data.credits c where c.id=credit_id));

-- =====================================================================================================================
-- Triggers. Todos security invoker, set search_path = '' y sin execute para nadie. La excepción del dueño de la tabla
-- (borrado administrativo de cuenta y carga de restauración) va en línea con el catálogo, como en la 008 y la 009.
-- =====================================================================================================================
-- 1. El elemento: identidad, clase y contexto inmutables (sin conversión de Yo a Nosotros, C-4); la versión sube de 1 en
--    1; sin delete salvo el dueño de la tabla (eliminar uno con fotos es archivarlo, FR-005).
create function juntia_private.net_worth_items_guard() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if current_user=(select pg_catalog.pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid=tg_relid) then
  return case when tg_op='DELETE' then old else new end;
 end if;
 if tg_op='DELETE' then raise exception using errcode='JT222',message='appendOnly'; end if;
 if row(new.id,new.owner_user_id,new.group_id,new.item_class,new.currency,new.created_by,new.created_at)
  is distinct from row(old.id,old.owner_user_id,old.group_id,old.item_class,old.currency,old.created_by,old.created_at) then
  raise exception using errcode='JT013',message='immutableField';
 end if;
 if new.version<>old.version+1 then raise exception using errcode='JT222',message='appendOnly'; end if;
 return new;
end $$;
create trigger net_worth_items_guard before update or delete on juntia_data.net_worth_items for each row execute function juntia_private.net_worth_items_guard();

-- 2. Las fotos: solo inserción (ADR-023 §2). Un update solo pasa voided_at y voided_by de nulo a no nulo (anular,
--    ADR-007); un delete solo lo hace el dueño de la tabla (borrado de cuenta, scope.sql).
create function juntia_private.net_worth_snapshots_guard() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if current_user=(select pg_catalog.pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid=tg_relid) then
  return case when tg_op='DELETE' then old else new end;
 end if;
 if tg_op='DELETE' or old.voided_at is not null or new.voided_at is null
  or row(new.id,new.item_id,new.as_of_date,new.amount_minor,new.author_user_id,new.confirms_snapshot_id,new.created_at)
   is distinct from row(old.id,old.item_id,old.as_of_date,old.amount_minor,old.author_user_id,old.confirms_snapshot_id,old.created_at) then
  raise exception using errcode='JT222',message='appendOnly';
 end if;
 return new;
end $$;
create trigger net_worth_snapshots_guard before update or delete on juntia_data.net_worth_snapshots for each row execute function juntia_private.net_worth_snapshots_guard();

-- 3. Al insertar una foto (fuera del dueño de la tabla): fecha no futura en America/Bogota (FR-021) y, en un «sin
--    cambio», la foto confirmada es del mismo elemento, no está anulada y tiene el mismo importe (R3). Que siga siendo la
--    VIGENTE lo comprueba la función de escritura con las filas de los elementos bloqueadas (migración 2).
create function juntia_private.net_worth_snapshots_check() returns trigger language plpgsql security invoker set search_path='' as $$
declare c juntia_data.net_worth_snapshots;
begin
 if current_user=(select pg_catalog.pg_get_userbyid(x.relowner) from pg_catalog.pg_class x where x.oid=tg_relid) then return new; end if;
 if new.as_of_date>(statement_timestamp() at time zone 'America/Bogota')::date then
  raise exception using errcode='JT805',message='netWorthSnapshotInFuture';
 end if;
 if new.voided_at is not null then raise exception using errcode='JT222',message='appendOnly'; end if;
 if new.confirms_snapshot_id is not null then
  select * into c from juntia_data.net_worth_snapshots s where s.id=new.confirms_snapshot_id;
  if not found or c.item_id<>new.item_id or c.amount_minor<>new.amount_minor or c.voided_at is not null then
   raise exception using errcode='JT804',message='netWorthInvalid',detail='confirms';
  end if;
 end if;
 return new;
end $$;
create trigger net_worth_snapshots_check before insert on juntia_data.net_worth_snapshots for each row execute function juntia_private.net_worth_snapshots_check();

-- 4. La participación: solo cambia percent; sin delete salvo el dueño de la tabla.
create function juntia_private.net_worth_item_shares_guard() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if current_user=(select pg_catalog.pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid=tg_relid) then
  return case when tg_op='DELETE' then old else new end;
 end if;
 if tg_op='DELETE' or new.item_id<>old.item_id or new.user_id<>old.user_id then raise exception using errcode='JT222',message='appendOnly'; end if;
 return new;
end $$;
create trigger net_worth_item_shares_guard before update or delete on juntia_data.net_worth_item_shares for each row execute function juntia_private.net_worth_item_shares_guard();

-- 5. El vínculo bien–crédito (C-7; FR-081): sin update; el bien es de clase asset y del MISMO contexto que el crédito.
--    Lee el crédito con la RLS de quien escribe: uno que no ve (privado del otro) da el mismo error que uno inexistente
--    (JT811; data-model, «El vínculo no revela nada»). El delete (desvincular) lo permiten la política y el privilegio.
create function juntia_private.net_worth_credit_links_check() returns trigger language plpgsql security invoker set search_path='' as $$
declare i_class text; i_owner uuid; i_group uuid; c_owner uuid; c_group uuid;
begin
 if current_user=(select pg_catalog.pg_get_userbyid(x.relowner) from pg_catalog.pg_class x where x.oid=tg_relid) then
  return case when tg_op='DELETE' then old else new end;
 end if;
 if tg_op='UPDATE' then raise exception using errcode='JT222',message='appendOnly'; end if;
 if tg_op='DELETE' then return old; end if;
 select c.owner_user_id,c.group_id into c_owner,c_group from juntia_data.credits c where c.id=new.credit_id;
 if not found then raise exception using errcode='JT811',message='netWorthCreditNotFound'; end if;
 select i.item_class,i.owner_user_id,i.group_id into i_class,i_owner,i_group from juntia_data.net_worth_items i where i.id=new.item_id;
 if not found then raise exception using errcode='JT801',message='netWorthItemNotFound'; end if;
 if i_class<>'asset' or i_owner is distinct from c_owner or i_group is distinct from c_group then
  raise exception using errcode='JT809',message='netWorthLinkNotAllowed';
 end if;
 return new;
end $$;
create trigger net_worth_credit_links_check before insert or update or delete on juntia_data.net_worth_credit_links
 for each row execute function juntia_private.net_worth_credit_links_check();

create trigger net_worth_items_no_truncate before truncate on juntia_data.net_worth_items for each statement execute function juntia_private.planning_append_only();
create trigger net_worth_snapshots_no_truncate before truncate on juntia_data.net_worth_snapshots for each statement execute function juntia_private.planning_append_only();
create trigger net_worth_item_shares_no_truncate before truncate on juntia_data.net_worth_item_shares for each statement execute function juntia_private.planning_append_only();
create trigger net_worth_credit_links_no_truncate before truncate on juntia_data.net_worth_credit_links for each statement execute function juntia_private.planning_append_only();

-- 6. Pareja activa y moneda al crear uno de Nosotros (el mismo trigger que metas, presupuestos y créditos).
create trigger net_worth_items_check_group before insert on juntia_data.net_worth_items for each row execute function juntia_private.planning_check_group();

-- 7. La participación (FR-051; data-model): diferida. Al cerrar la escritura, por elemento de Nosotros, una fila por
--    integrante activo de su pareja y la suma es 100. El dueño de la tabla (restauración) queda fuera.
create function juntia_private.net_worth_item_shares_check() returns trigger language plpgsql security invoker set search_path='' as $$
declare g uuid; total integer; n integer; members integer; outsiders integer;
begin
 if current_user=(select pg_catalog.pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid=tg_relid) then return null; end if;
 select i.group_id into g from juntia_data.net_worth_items i where i.id=new.item_id;
 if g is null then raise exception using errcode='JT810',message='netWorthSharesInvalid'; end if;
 select coalesce(sum(s.percent),0),count(*) into total,n from juntia_data.net_worth_item_shares s where s.item_id=new.item_id;
 select count(*) into members from juntia_data.group_members m where m.group_id=g and m.status='active';
 select count(*) into outsiders from juntia_data.net_worth_item_shares s where s.item_id=new.item_id
  and not exists(select 1 from juntia_data.group_members m where m.group_id=g and m.user_id=s.user_id and m.status='active');
 if total<>100 or n<>members or outsiders<>0 then raise exception using errcode='JT810',message='netWorthSharesInvalid'; end if;
 return null;
end $$;
create constraint trigger net_worth_item_shares_check after insert or update on juntia_data.net_worth_item_shares
 deferrable initially deferred for each row execute function juntia_private.net_worth_item_shares_check();

revoke all on function juntia_private.net_worth_items_guard(),juntia_private.net_worth_snapshots_guard(),juntia_private.net_worth_snapshots_check(),
 juntia_private.net_worth_item_shares_guard(),juntia_private.net_worth_credit_links_check(),juntia_private.net_worth_item_shares_check()
 from public,anon,authenticated,juntia_writer;

-- =====================================================================================================================
-- Ampliaciones de tablas existentes: las listas de 20261211130000_credits_tables.sql, más lo nuevo, al final.
-- =====================================================================================================================
-- Acciones de auditoría: las de 20261211120000_distribution_tables.sql (la 009 no las cambió), más 'unlink' (desvincular
-- un bien de un crédito, data-model). Vincular usa la 'link' que ya existe.
alter table juntia_data.audit_events drop constraint audit_events_entity_type_check,drop constraint audit_events_action_check;
alter table juntia_data.audit_events add constraint audit_events_entity_type_check check(entity_type in ('transaction','settlement','group','invitation','budget','goal','goal_entry','usage_request',
 'outing','outing_tag','cover_photo','recurring_rule','recurring_occurrence','capture_preset',
 'distribution',
 'credit','credit_event',
 'net_worth_item','net_worth_snapshot')),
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
 'void_net_worth_snapshot','link_credit_to_item','unlink_credit_from_item'));
