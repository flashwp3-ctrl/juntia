-- 006 · Planes · migración 1 (PR A; T021–T030). ADR-013, ADR-015 §1–§5; specs/006-planes/data-model.md §1–§3 y §5–§6;
-- contracts/db-api.md; research R1–R11. Sin portadas (P-1 d). No toca ninguna función de P0 ni su firma; las funciones
-- de Mover a Pareja se redefinen en la migración 2 (`…_outings_move_to_pair.sql`, T031).
--
-- Errores nuevos (serie JT libre siguiente a las de metas, texto en src/lib/copy/es.ts):
--   JT301 outingNotFound · JT302 outingClosed · JT303 invalidOutingName · JT304 invalidOutingDates
--   JT305 outingSelectionChanged (detail: ids afectados) · JT306 outingIncompatible · JT307 outingRelayDenied
-- y, sin código JT porque nunca llega a la app, 42501 cascadeAuditWithoutActor (data-model §2; research R11).

-- =====================================================================================================================
-- T021 · Tablas (data-model §1 y §2) y RLS.
-- =====================================================================================================================
create table juntia_data.outings (
 id uuid primary key default gen_random_uuid(),
 owner_user_id uuid references auth.users(id),
 group_id uuid references juntia_data.groups(id),
 name text not null check(name=btrim(name) and char_length(name) between 1 and 60),
 starts_on date,
 ends_on date,
 budget_minor bigint check(budget_minor>0 and budget_minor%100=0),
 outing_type text check(outing_type in ('trip','outing','event','other')),
 status text not null default 'active' check(status in ('active','closed')),
 version integer not null default 1 check(version>=1),
 created_by uuid not null references auth.users(id),
 updated_by uuid not null references auth.users(id),
 created_at timestamptz not null default clock_timestamp(),
 updated_at timestamptz not null default clock_timestamp(),
 check((owner_user_id is not null)<>(group_id is not null)),
 check(starts_on is null or ends_on is null or ends_on>=starts_on)
);
create index outings_owner on juntia_data.outings(owner_user_id,created_at desc,id desc) where owner_user_id is not null;
create index outings_group on juntia_data.outings(group_id,created_at desc,id desc) where group_id is not null;

create table juntia_data.outing_transactions (
 transaction_id uuid primary key references juntia_data.transactions(id),
 outing_id uuid not null references juntia_data.outings(id) on delete cascade,
 tagged_by uuid not null references auth.users(id),
 tagged_at timestamptz not null default clock_timestamp(),
 private_owner_user_id uuid references auth.users(id)
);
create index outing_transactions_outing on juntia_data.outing_transactions(outing_id,transaction_id);

alter table juntia_data.outings enable row level security;
alter table juntia_data.outing_transactions enable row level security;
revoke all on juntia_data.outings,juntia_data.outing_transactions from public,anon,authenticated;
grant select on juntia_data.outings,juntia_data.outing_transactions to authenticated;
grant select,insert,delete on juntia_data.outings to juntia_writer;
grant update(name,starts_on,ends_on,budget_minor,outing_type,status,version,updated_by,updated_at) on juntia_data.outings to juntia_writer;
grant select,insert,delete on juntia_data.outing_transactions to juntia_writer;

-- Plan: la dueña, o las integrantes de su pareja (ADR-013 §5.1). Escritura solo de juntia_writer, acotada igual.
create policy outings_read on juntia_data.outings for select to authenticated,juntia_writer
 using(owner_user_id=(select auth.uid()) or (group_id is not null and juntia_private.is_group_member(group_id)));
create policy outings_insert on juntia_data.outings for insert to juntia_writer
 with check(created_by=(select auth.uid()) and updated_by=(select auth.uid())
  and ((group_id is null and owner_user_id=(select auth.uid())) or (owner_user_id is null and juntia_private.is_couple_member(group_id))));
create policy outings_update on juntia_data.outings for update to juntia_writer
 using((group_id is null and owner_user_id=(select auth.uid())) or (group_id is not null and juntia_private.is_couple_member(group_id)))
 with check(updated_by=(select auth.uid())
  and ((group_id is null and owner_user_id=(select auth.uid())) or (group_id is not null and juntia_private.is_couple_member(group_id))));
create policy outings_delete on juntia_data.outings for delete to juntia_writer
 using((group_id is null and owner_user_id=(select auth.uid())) or (group_id is not null and juntia_private.is_couple_member(group_id)));

-- Etiqueta: visible solo si quien lee ve el gasto Y el plan (ADR-015 §2.4). Las subconsultas aplican la RLS de quien lee.
create policy outing_tags_read on juntia_data.outing_transactions for select to authenticated,juntia_writer
 using(exists(select 1 from juntia_data.transactions t where t.id=transaction_id)
  and exists(select 1 from juntia_data.outings o where o.id=outing_id));
create policy outing_tags_insert on juntia_data.outing_transactions for insert to juntia_writer
 with check(tagged_by=(select auth.uid())
  and exists(select 1 from juntia_data.transactions t where t.id=transaction_id)
  and exists(select 1 from juntia_data.outings o where o.id=outing_id));
create policy outing_tags_delete on juntia_data.outing_transactions for delete to juntia_writer
 using(exists(select 1 from juntia_data.transactions t where t.id=transaction_id)
  and exists(select 1 from juntia_data.outings o where o.id=outing_id));

-- =====================================================================================================================
-- T022 · Auditoría e idempotencia ampliadas (patrón de 20261107221547_budgets.sql; data-model §3).
-- =====================================================================================================================
alter table juntia_data.audit_events add column visible_to_user_id uuid references auth.users(id);
comment on column juntia_data.audit_events.visible_to_user_id is
 'Clasificación, no permiso ni filtro (ADR-015 §1 y §5; FR-005): la dueña de un gasto privado al que se refiere el evento.';
alter table juntia_data.audit_events drop constraint audit_events_entity_type_check,drop constraint audit_events_action_check;
alter table juntia_data.audit_events add constraint audit_events_entity_type_check check(entity_type in ('transaction','settlement','group','invitation','budget','goal','goal_entry','usage_request',
 'outing','outing_tag','cover_photo')),
 add constraint audit_events_action_check check(action in ('create','update','void','move','restore','accept','cancel','regenerate','complete','archive','approve','reject','remove_usage','reactivate',
 'close','reopen','delete','tag','untag'));
alter table juntia_data.idempotency_records drop constraint idempotency_records_action_check;
alter table juntia_data.idempotency_records add constraint idempotency_records_action_check check(action in (
 'create_transaction','update_transaction','void_transaction','create_shared_expense','update_shared_expense','void_shared_expense',
 'reclassify_to_shared','undo_reclassify_to_shared','register_settlement','void_settlement','create_invitation','regenerate_invitation','cancel_invitation','accept_invitation',
 'create_budget','update_budget','create_goal','update_goal','complete_goal','archive_goal','contribute_to_goal','withdraw_from_goal','void_goal_entry',
 'create_expense_with_goal','approve_usage_request','reject_usage_request','cancel_usage_request','remove_goal_usage',
 'create_outing','update_outing','close_outing','reopen_outing','delete_outing','tag_expenses','set_expense_outing','tag_expense',
 'create_transaction_in_outing','create_shared_expense_in_outing','create_expense_with_goal_in_outing'));

-- Permiso temporal para crear y transferir funciones a juntia_writer en juntia_private; se revoca al final (regla 9).
grant create on schema juntia_private to juntia_writer;

-- =====================================================================================================================
-- T023 · Triggers de outing_transactions (data-model §2; research R6, R11; F125-3, F125-4, F125-17).
-- =====================================================================================================================
-- 1. Compatibilidad (ADR-015 §3; FR-012). Invoker: lee el gasto y el plan con la RLS de quien inserta, que ya los
--    tiene bloqueados (R9). Contrasta private_owner_user_id con el gasto.
create function juntia_private.outing_tags_compatible() returns trigger language plpgsql security invoker set search_path='' as $$
declare t juntia_data.transactions; o juntia_data.outings; ok boolean;
begin
 select * into t from juntia_data.transactions where id=new.transaction_id;
 if not found then raise exception using errcode='JT010',message='transactionNotFound'; end if;
 select * into o from juntia_data.outings where id=new.outing_id;
 if not found then raise exception using errcode='JT301',message='outingNotFound'; end if;
 if t.type<>'expense' or t.status<>'active' or new.private_owner_user_id is distinct from (case when t.group_id is null then t.owner_user_id end) then
  raise exception using errcode='JT306',message='outingIncompatible';
 end if;
 if o.group_id is null then
  ok:=t.group_id is null and t.owner_user_id=o.owner_user_id and t.currency='COP';
 else
  ok:=exists(select 1 from juntia_data.groups g where g.id=o.group_id and g.status='active' and g.currency=t.currency)
   and (t.group_id=o.group_id
    or (t.group_id is null and exists(select 1 from juntia_data.group_members m where m.group_id=o.group_id and m.user_id=t.owner_user_id and m.status='active')));
 end if;
 if not coalesce(ok,false) then raise exception using errcode='JT306',message='outingIncompatible'; end if;
 return new;
end $$;
create trigger outing_tags_compatible before insert on juntia_data.outing_transactions for each row execute function juntia_private.outing_tags_compatible();

-- 2. Bloqueo del plan cerrado (FR-043; research R6). Su única excepción es una inserción con current_user =
--    juntia_outing_relay (dueño de reclassify_to_shared y undo_reclassify_to_shared desde la migración 2), con la
--    relación recíproca, el mismo plan compartido que lleva el privado original y el sucesor activo. Sin variables de
--    sesión, marcas de tiempo ni XID. La compatibilidad la exige el trigger 1.
create function juntia_private.outing_tags_closed_guard() returns trigger language plpgsql security invoker set search_path='' as $$
declare st text; plan_group uuid; s juntia_data.transactions; relayed boolean:=false;
begin
 if tg_op='DELETE' then
  -- En la cascada de delete_outing el plan ya no existe: se deja pasar (solo se elimina un plan activo, Q21).
  select status into st from juntia_data.outings where id=old.outing_id;
  if st='closed' then raise exception using errcode='JT302',message='outingClosed'; end if;
  return old;
 end if;
 select status,group_id into st,plan_group from juntia_data.outings where id=new.outing_id;
 if st is distinct from 'closed' then return new; end if;
 if current_user<>'juntia_outing_relay' then raise exception using errcode='JT302',message='outingClosed'; end if;
 select * into s from juntia_data.transactions where id=new.transaction_id;
 -- F128-4: la excepción es solo para un plan COMPARTIDO, y de la pareja de la cadena.
 if found and s.status='active' and plan_group is not null then
  if s.moved_from_transaction_id is not null then
   -- Mover a Pareja: privado original ⇄ sucesor compartido, y el original lleva este mismo plan.
   relayed:=exists(select 1 from juntia_data.transactions p join juntia_data.outing_transactions ot on ot.transaction_id=p.id
    where s.group_id=plan_group and p.id=s.moved_from_transaction_id and p.moved_to_transaction_id=s.id and p.group_id is null
     and p.owner_user_id=s.created_by and ot.outing_id=new.outing_id);
  elsif s.restored_from_transaction_id is not null then
   -- Deshacer: restaurado → compartido anulado → privado original, que lleva este mismo plan (F125-5).
   relayed:=exists(select 1 from juntia_data.transactions x join juntia_data.transactions p on p.id=x.moved_from_transaction_id
    join juntia_data.outing_transactions ot on ot.transaction_id=p.id
    where s.group_id is null and x.id=s.restored_from_transaction_id and x.group_id=plan_group and p.moved_to_transaction_id=x.id
     and p.group_id is null and p.owner_user_id=s.owner_user_id and ot.outing_id=new.outing_id);
  end if;
 end if;
 if not relayed then raise exception using errcode='JT307',message='outingRelayDenied'; end if;
 return new;
end $$;
create trigger outing_tags_closed_guard before insert or delete on juntia_data.outing_transactions for each row execute function juntia_private.outing_tags_closed_guard();

-- 3. Sin update: nadie tiene el privilegio, y el trigger lo rechaza también para el dueño de la tabla.
create trigger outing_tags_no_update before update on juntia_data.outing_transactions for each row execute function juntia_private.planning_append_only();

-- 4. Auditoría de la cascada (research R11; F125-4, F125-17). Definer de juntia_writer: solo lee OLD y la existencia
--    del plan. Sin usuario en la petición falla: nunca escribe un actor nulo ni inventado. El borrado administrativo
--    de cuentas lo suspende por nombre (research R15).
create function juntia_private.outing_tags_cascade_audit() returns trigger language plpgsql security definer set search_path='' as $$
declare uid uuid;
begin
 if old.private_owner_user_id is null or exists(select 1 from juntia_data.outings where id=old.outing_id) then return old; end if;
 uid:=juntia_private.current_uid();
 if uid is null then raise exception using errcode='42501',message='cascadeAuditWithoutActor'; end if;
 insert into juntia_data.audit_events(actor_user_id,entity_type,entity_id,action,"after",visible_to_user_id)
  values(uid,'outing_tag',old.transaction_id,'untag',jsonb_build_object('outing_id',old.outing_id,'transaction_id',old.transaction_id),old.private_owner_user_id);
 return old;
end $$;
alter function juntia_private.outing_tags_cascade_audit() owner to juntia_writer;
create trigger outing_tags_cascade_audit after delete on juntia_data.outing_transactions for each row execute function juntia_private.outing_tags_cascade_audit();
revoke all on function juntia_private.outing_tags_compatible(),juntia_private.outing_tags_closed_guard(),juntia_private.outing_tags_cascade_audit()
 from public,anon,authenticated,juntia_writer;

-- =====================================================================================================================
-- T024 · Lecturas (contracts/db-api.md «Lecturas»; research R3, R11). Cada cifra compartida filtra con
-- t.group_id = o.group_id and t.status = 'active'; los privados propios salen de su propia rama.
-- =====================================================================================================================
create view public.outings_list with(security_invoker=true) as
 select o.id,case when o.group_id is null then 'me' else 'couple' end as scope,o.name,o.starts_on,o.ends_on,o.budget_minor::text as budget_minor,
  o.outing_type,o.status,o.version,
  (case when o.group_id is not null then
    (select coalesce(sum(t.amount_minor),0) from juntia_data.outing_transactions ot join juntia_data.transactions t on t.id=ot.transaction_id
     where ot.outing_id=o.id and t.group_id=o.group_id and t.status='active' and t.type='expense')
   else
    (select coalesce(sum(t.amount_minor),0) from juntia_data.outing_transactions ot join juntia_data.transactions t on t.id=ot.transaction_id
     where ot.outing_id=o.id and t.group_id is null and t.owner_user_id=o.owner_user_id and t.status='active' and t.type='expense')
   end)::text as total_minor,
  o.created_at
 from juntia_data.outings o;

create view public.outing_expenses with(security_invoker=true) as
 select ot.outing_id,t.id,t.type,t.transaction_date,t.category_id,t.description,t.amount_minor::text as amount_minor,t.currency,
  case when t.group_id is null then 'me' else 'us' end as context,t.payer_user_id,
  (t.group_id is null and t.owner_user_id=(select auth.uid())) as is_own_private,t.version,t.created_at,t.updated_at
 from juntia_data.outing_transactions ot join juntia_data.transactions t on t.id=ot.transaction_id join juntia_data.outings o on o.id=ot.outing_id
 where t.status='active' and t.type='expense'
  and ((t.group_id is not null and t.group_id=o.group_id) or (t.group_id is null and t.owner_user_id=(select auth.uid())));

create view public.expense_outings with(security_invoker=true) as
 select ot.transaction_id,ot.outing_id,o.name as outing_name,o.status as outing_status,case when o.group_id is null then 'me' else 'couple' end as outing_scope
 from juntia_data.outing_transactions ot join juntia_data.outings o on o.id=ot.outing_id;

revoke all on public.outings_list,public.outing_expenses,public.expense_outings from public,anon,authenticated;
grant select on public.outings_list,public.outing_expenses,public.expense_outings to authenticated;

-- Detalle en una sola instantánea (R3): una sola sentencia, invoker; la RLS de quien lee es la segunda barrera.
-- Cuerpo SQL estándar, resuelto al crearse como las vistas: authenticated no tiene USAGE en juntia_data ([V7]).
-- Un plan que quien lee no ve devuelve null, igual que uno inexistente; el adaptador lo da como outingNotFound.
create function public.outing_detail(p_outing_id uuid) returns jsonb language sql stable security invoker set search_path=''
return (select jsonb_build_object(
  'outing',to_jsonb(o)||jsonb_build_object('budget_minor',o.budget_minor::text,'scope',case when o.group_id is null then 'me' else 'couple' end),
  'total_minor',(select coalesce(sum(t.amount_minor),0) from juntia_data.outing_transactions ot join juntia_data.transactions t on t.id=ot.transaction_id
    where ot.outing_id=o.id and t.status='active' and t.type='expense'
     and ((o.group_id is not null and t.group_id=o.group_id) or (o.group_id is null and t.group_id is null and t.owner_user_id=o.owner_user_id)))::text,
  'categories',coalesce((select jsonb_agg(jsonb_build_object('category_id',c.category_id,'amount_minor',c.amount::text) order by c.amount desc,c.category_id)
    from (select t.category_id,sum(t.amount_minor) as amount from juntia_data.outing_transactions ot join juntia_data.transactions t on t.id=ot.transaction_id
     where ot.outing_id=o.id and t.status='active' and t.type='expense'
      and ((o.group_id is not null and t.group_id=o.group_id) or (o.group_id is null and t.group_id is null and t.owner_user_id=o.owner_user_id))
     group by t.category_id) c),'[]'::jsonb),
  'payer_inputs',case when o.group_id is null then '[]'::jsonb else coalesce((select jsonb_agg(jsonb_build_object(
    'amount_minor',t.amount_minor::text,'category_id',t.category_id,'payer_user_id',t.payer_user_id,
    'allocations',coalesce((select jsonb_agg(jsonb_build_object('user_id',a.user_id,'amount_minor',a.amount_minor::text) order by a.user_id)
      from juntia_data.transaction_allocations a where a.transaction_id=t.id),'[]'::jsonb),
    'goal_usage',coalesce((select jsonb_agg(jsonb_build_object('goal_id',u.goal_id,'goal_name',g.name,'used_minor',u.used::text) order by u.goal_id)
      from (select e.goal_id,sum(e.amount_minor) as used from juntia_data.goal_ledger_entries e
            where e.transaction_id=t.id and e.kind='usage' and not exists(select 1 from juntia_data.goal_ledger_entries v where v.voids_entry_id=e.id)
            group by e.goal_id) u join juntia_data.savings_goals g on g.id=u.goal_id),'[]'::jsonb))
    order by t.transaction_date,t.created_at,t.id)
    from juntia_data.outing_transactions ot join juntia_data.transactions t on t.id=ot.transaction_id
    where ot.outing_id=o.id and t.status='active' and t.type='expense' and t.group_id=o.group_id),'[]'::jsonb) end,
  -- Privados propios: rama aparte por owner_user_id = auth.uid(); nunca entran en otra cifra (Q6, Q9). Sin ninguno, null.
  'own_private_minor',(select case when count(*)>0 then sum(t.amount_minor)::text end from juntia_data.outing_transactions ot join juntia_data.transactions t on t.id=ot.transaction_id
    where o.group_id is not null and ot.outing_id=o.id and t.status='active' and t.type='expense' and t.group_id is null and t.owner_user_id=(select auth.uid())),
  'own_private_count',(select case when count(*)>0 then count(*)::int end from juntia_data.outing_transactions ot join juntia_data.transactions t on t.id=ot.transaction_id
    where o.group_id is not null and ot.outing_id=o.id and t.status='active' and t.type='expense' and t.group_id is null and t.owner_user_id=(select auth.uid())),
  'members',case when o.group_id is null then '[]'::jsonb else coalesce((select jsonb_agg(jsonb_build_object('user_id',m.user_id,'join_order',m.join_order) order by m.join_order)
    from juntia_data.group_members m where m.group_id=o.group_id and m.status='active'),'[]'::jsonb) end)
 from juntia_data.outings o where o.id=p_outing_id);

-- Candidatos de «Añadir gastos»: compatibles, activos y SIN plan; primero los de las fechas del plan (Q13, Q15).
-- Un plan que quien lee no ve no da filas.
create function public.outing_candidates(p_outing_id uuid)
returns table(id uuid,transaction_date date,category_id text,description text,amount_minor text,context text,payer_user_id uuid,in_dates boolean,created_at timestamptz)
language sql stable security invoker set search_path=''
begin atomic
 select t.id,t.transaction_date,t.category_id,t.description,t.amount_minor::text,case when t.group_id is null then 'me' else 'us' end,t.payer_user_id,
  ((o.starts_on is not null or o.ends_on is not null) and (o.starts_on is null or t.transaction_date>=o.starts_on) and (o.ends_on is null or t.transaction_date<=o.ends_on)),
  t.created_at
 from juntia_data.outings o join juntia_data.transactions t on t.status='active' and t.type='expense'
  and ((o.group_id is null and t.group_id is null and t.owner_user_id=o.owner_user_id)
   or (o.group_id is not null and (t.group_id=o.group_id or (t.group_id is null and t.owner_user_id=(select auth.uid())))))
 where o.id=p_outing_id and not exists(select 1 from juntia_data.outing_transactions ot where ot.transaction_id=t.id)
 order by 8 desc,t.transaction_date desc,t.created_at desc,t.id desc;
end;

-- Confirmación de eliminar: los gastos activos del plan que QUIEN ELIMINA ve, incluidos sus privados (FR-005: nunca
-- se lee de audit_events). Un plan que quien lee no ve devuelve null.
create function public.outing_delete_preview(p_outing_id uuid) returns jsonb language sql stable security invoker set search_path=''
return (select jsonb_build_object('visible_count',(select count(*)::int from juntia_data.outing_transactions ot join juntia_data.transactions t on t.id=ot.transaction_id
  where ot.outing_id=o.id and t.status='active')) from juntia_data.outings o where o.id=p_outing_id);
revoke all on function public.outing_detail(uuid),public.outing_candidates(uuid),public.outing_delete_preview(uuid) from public,anon,authenticated;
grant execute on function public.outing_detail(uuid),public.outing_candidates(uuid),public.outing_delete_preview(uuid) to authenticated;

-- =====================================================================================================================
-- T025 · Base de las escrituras (research R1, R8, R9, R10; F127-4, F127-22).
-- =====================================================================================================================
create function juntia_private.outing_payload(o juntia_data.outings) returns jsonb language sql stable security invoker set search_path=''
return to_jsonb(o)||jsonb_build_object('budget_minor',o.budget_minor::text,'scope',case when o.group_id is null then 'me' else 'couple' end);

-- Ámbito del plan y después el plan por id (R9): advisory de la dueña o fila de la pareja (groups) → outings.
create function juntia_private.lock_outing(p_outing_id uuid) returns juntia_data.outings language plpgsql security invoker set search_path='' as $$
declare o juntia_data.outings; gid uuid;
begin
 select * into o from juntia_data.outings where id=p_outing_id;
 if not found then raise exception using errcode='JT301',message='outingNotFound'; end if;
 if o.group_id is null then
  perform pg_advisory_xact_lock(hashtextextended(juntia_private.current_uid()::text,0));
 else
  gid:=juntia_private.lock_active_couple();
  if gid<>o.group_id then raise exception using errcode='JT301',message='outingNotFound'; end if;
 end if;
 select * into o from juntia_data.outings where id=p_outing_id for update;
 if not found then raise exception using errcode='JT301',message='outingNotFound'; end if;
 return o;
end $$;

-- ¿Puede este gasto ir en este plan? La misma regla que el trigger de compatibilidad, para detectar la selección
-- obsoleta antes de escribir (FR-014). El trigger sigue siendo la defensa en la base.
create function juntia_private.outing_accepts(o juntia_data.outings,t juntia_data.transactions) returns boolean language sql stable security invoker set search_path=''
return t.type='expense' and t.status='active' and case
 when o.group_id is null then t.group_id is null and t.owner_user_id=o.owner_user_id
 else exists(select 1 from juntia_data.groups g where g.id=o.group_id and g.status='active' and g.currency=t.currency)
  and (t.group_id=o.group_id or (t.group_id is null and exists(select 1 from juntia_data.group_members m where m.group_id=o.group_id and m.user_id=t.owner_user_id and m.status='active')))
 end;

-- Inserción de la etiqueta y su evento. p_from_outing guarda el origen cuando es un cambio de plan.
create function juntia_private.insert_outing_tag(p_transaction juntia_data.transactions,p_outing_id uuid,p_from_outing uuid) returns void language plpgsql security invoker set search_path='' as $$
declare uid uuid:=juntia_private.current_uid(); owner_id uuid:=case when p_transaction.group_id is null then p_transaction.owner_user_id end; n integer;
begin
 insert into juntia_data.outing_transactions(transaction_id,outing_id,tagged_by,tagged_at,private_owner_user_id)
  values(p_transaction.id,p_outing_id,uid,clock_timestamp(),owner_id);
 get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 insert into juntia_data.audit_events(actor_user_id,entity_type,entity_id,action,"before","after",visible_to_user_id)
  values(uid,'outing_tag',p_transaction.id,'tag',case when p_from_outing is not null then jsonb_build_object('outing_id',p_from_outing) end,
   jsonb_build_object('outing_id',p_outing_id,'transaction_id',p_transaction.id),owner_id);
end $$;

-- La función interna de etiquetar (T025), sin envoltorio público. La usan las funciones de etiquetas, el alta con
-- plan (T030) y el Deshacer de D2 (T031). Rechaza un plan cerrado: no es una vía alternativa al relevo (R6).
create function juntia_private.tag_expense_internal(p_idempotency_key text,p_transaction_id uuid,p_outing_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare saved jsonb; o juntia_data.outings; t juntia_data.transactions; current_plan uuid; result jsonb;
begin
 if p_idempotency_key is not null then
  saved:=juntia_private.begin_write('tag_expense',p_idempotency_key,jsonb_build_object('transaction_id',p_transaction_id,'outing_id',p_outing_id));
  if saved is not null then return saved; end if;
 end if;
 -- F128-2: FOR UPDATE en el gasto serializa toda mutación de su etiqueta, sea cual sea el ámbito del plan (R9: el
 -- gasto va después del ámbito y antes del plan).
 select * into t from juntia_data.transactions where id=p_transaction_id for update;
 if not found then raise exception using errcode='JT010',message='transactionNotFound'; end if;
 select * into o from juntia_data.outings where id=p_outing_id for update;
 if not found then raise exception using errcode='JT301',message='outingNotFound'; end if;
 if o.status<>'active' then raise exception using errcode='JT302',message='outingClosed'; end if;
 select outing_id into current_plan from juntia_data.outing_transactions where transaction_id=t.id;
 if current_plan=o.id then
  -- F128-1: una asociación existente solo cuenta como hecha si el gasto sigue activo y compatible.
  if not juntia_private.outing_accepts(o,t) then raise exception using errcode='JT305',message='outingSelectionChanged',detail=jsonb_build_array(t.id)::text; end if;
  result:=jsonb_build_object('transaction_id',t.id,'outing_id',o.id,'changed',false);
 elsif current_plan is not null then
  raise exception using errcode='JT305',message='outingSelectionChanged',detail=jsonb_build_array(t.id)::text;
 else
  if not juntia_private.outing_accepts(o,t) then raise exception using errcode='JT306',message='outingIncompatible'; end if;
  perform juntia_private.insert_outing_tag(t,o.id,null);
  result:=jsonb_build_object('transaction_id',t.id,'outing_id',o.id,'changed',true);
 end if;
 if p_idempotency_key is not null then return juntia_private.finish_write('tag_expense',p_idempotency_key,result); end if;
 return result;
end $$;
alter function juntia_private.tag_expense_internal(text,uuid,uuid) owner to juntia_writer;

revoke all on function juntia_private.outing_payload(juntia_data.outings),juntia_private.lock_outing(uuid),
 juntia_private.outing_accepts(juntia_data.outings,juntia_data.transactions),juntia_private.insert_outing_tag(juntia_data.transactions,uuid,uuid),
 juntia_private.tag_expense_internal(text,uuid,uuid) from public,anon,authenticated;
grant execute on function juntia_private.outing_payload(juntia_data.outings),juntia_private.lock_outing(uuid),
 juntia_private.outing_accepts(juntia_data.outings,juntia_data.transactions),juntia_private.insert_outing_tag(juntia_data.transactions,uuid,uuid),
 juntia_private.tag_expense_internal(text,uuid,uuid) to juntia_writer;

-- =====================================================================================================================
-- T026 · Crear y editar (FR-001–FR-004, FR-042).
-- =====================================================================================================================
create function juntia_private.outing_write(p_action text,p_key text,p_scope text,p_outing uuid,p_version integer,p_name text,
 p_starts_on text,p_ends_on text,p_budget text,p_outing_type text) returns jsonb language plpgsql security invoker set search_path='' as $$
declare uid uuid:=juntia_private.current_uid(); o juntia_data.outings; gid uuid; saved jsonb; result jsonb; before_value jsonb;
 v_starts date; v_ends date; v_budget bigint; n integer;
begin
 if uid is null then raise exception using errcode='JT001',message='notAuthenticated'; end if;
 if p_name is null or char_length(btrim(p_name)) not between 1 and 60 then raise exception using errcode='JT303',message='invalidOutingName'; end if;
 begin
  if p_starts_on is not null then if p_starts_on !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then raise invalid_datetime_format; end if; v_starts:=p_starts_on::date; end if;
  if p_ends_on is not null then if p_ends_on !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then raise invalid_datetime_format; end if; v_ends:=p_ends_on::date; end if;
 exception when invalid_datetime_format or datetime_field_overflow then raise exception using errcode='JT304',message='invalidOutingDates'; end;
 if v_starts is not null and v_ends is not null and v_ends<v_starts then raise exception using errcode='JT304',message='invalidOutingDates'; end if;
 if p_budget is not null then
  v_budget:=juntia_private.parse_amount_minor(p_budget);
  if v_budget<=0 or v_budget%100<>0 then raise exception using errcode='JT002',message='invalidAmount'; end if;
 end if;
 if p_outing_type is not null and p_outing_type not in ('trip','outing','event','other') then raise exception using errcode='JT004',message='invalidType'; end if;
 saved:=juntia_private.begin_write(p_action,p_key,jsonb_build_object('scope',p_scope,'outing_id',p_outing,'expected_version',p_version,'name',btrim(p_name),
  'starts_on',v_starts,'ends_on',v_ends,'budget_minor',v_budget::text,'outing_type',p_outing_type));
 if saved is not null then return saved; end if;
 if p_action='create_outing' then
  if p_scope is null or p_scope not in ('me','couple') then raise exception using errcode='JT004',message='invalidType'; end if;
  if p_scope='couple' then gid:=juntia_private.lock_active_couple(); else perform pg_advisory_xact_lock(hashtextextended(uid::text,0)); end if;
  insert into juntia_data.outings(owner_user_id,group_id,name,starts_on,ends_on,budget_minor,outing_type,created_by,updated_by)
   values(case when gid is null then uid end,gid,btrim(p_name),v_starts,v_ends,v_budget,p_outing_type,uid,uid) returning * into o;
 else
  o:=juntia_private.lock_outing(p_outing);
  if o.status<>'active' then raise exception using errcode='JT302',message='outingClosed'; end if;
  if o.version is distinct from p_version then raise exception using errcode='JT011',message='versionConflict'; end if;
  before_value:=juntia_private.outing_payload(o);
  update juntia_data.outings set name=btrim(p_name),starts_on=v_starts,ends_on=v_ends,budget_minor=v_budget,outing_type=p_outing_type,
   version=version+1,updated_by=uid,updated_at=clock_timestamp() where id=o.id returning * into o;
 end if;
 get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 result:=juntia_private.outing_payload(o);
 insert into juntia_data.audit_events(actor_user_id,entity_type,entity_id,action,"before","after")
  values(uid,'outing',o.id,case when p_action='create_outing' then 'create' else 'update' end,before_value,result);
 return juntia_private.finish_write(p_action,p_key,result);
end $$;

-- =====================================================================================================================
-- T028 · Cerrar y reabrir, idempotentes por estado (FR-042, FR-043; research R10).
-- =====================================================================================================================
create function juntia_private.outing_status_write(p_action text,p_key text,p_outing uuid,p_version integer) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare uid uuid:=juntia_private.current_uid(); o juntia_data.outings; saved jsonb; result jsonb; before_value jsonb; target text; n integer;
begin
 saved:=juntia_private.begin_write(p_action,p_key,jsonb_build_object('outing_id',p_outing,'expected_version',p_version));
 if saved is not null then return saved; end if;
 target:=case when p_action='close_outing' then 'closed' else 'active' end;
 o:=juntia_private.lock_outing(p_outing);
 if o.status=target then return juntia_private.finish_write(p_action,p_key,juntia_private.outing_payload(o)); end if;
 if o.version is distinct from p_version then raise exception using errcode='JT011',message='versionConflict'; end if;
 before_value:=juntia_private.outing_payload(o);
 update juntia_data.outings set status=target,version=version+1,updated_by=uid,updated_at=clock_timestamp() where id=o.id returning * into o;
 get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 result:=juntia_private.outing_payload(o);
 insert into juntia_data.audit_events(actor_user_id,entity_type,entity_id,action,"before","after")
  values(uid,'outing',o.id,case when target='closed' then 'close' else 'reopen' end,before_value,result);
 return juntia_private.finish_write(p_action,p_key,result);
end $$;

-- =====================================================================================================================
-- T029 · Eliminar, solo activo (FR-044; research R11). Cuenta solo los compartidos; la cascada y
-- outing_tags_cascade_audit auditan cada etiqueta privada con su dueña.
-- =====================================================================================================================
create function juntia_private.delete_outing_write(p_key text,p_outing uuid,p_version integer) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare uid uuid:=juntia_private.current_uid(); o juntia_data.outings; saved jsonb; result jsonb; shared_count integer; n integer;
begin
 saved:=juntia_private.begin_write('delete_outing',p_key,jsonb_build_object('outing_id',p_outing,'expected_version',p_version));
 if saved is not null then return saved; end if;
 o:=juntia_private.lock_outing(p_outing);
 if o.status<>'active' then raise exception using errcode='JT302',message='outingClosed'; end if;
 if o.version is distinct from p_version then raise exception using errcode='JT011',message='versionConflict'; end if;
 select count(*)::int into shared_count from juntia_data.outing_transactions where outing_id=o.id and private_owner_user_id is null;
 insert into juntia_data.audit_events(actor_user_id,entity_type,entity_id,action,"before","after")
  values(uid,'outing',o.id,'delete',juntia_private.outing_payload(o),jsonb_build_object('shared_count',shared_count));
 delete from juntia_data.outings where id=o.id;
 get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 result:=jsonb_build_object('deleted',o.id);
 return juntia_private.finish_write('delete_outing',p_key,result);
end $$;

-- =====================================================================================================================
-- T027 · Etiquetas (FR-012–FR-014; Q15; research R9, R10).
-- =====================================================================================================================
create function juntia_private.tag_expenses_write(p_key text,p_outing uuid,p_ids uuid[]) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare uid uuid:=juntia_private.current_uid(); o juntia_data.outings; t juntia_data.transactions; saved jsonb; result jsonb;
 affected uuid[]:='{}'; tx_id uuid; current_plan uuid; tagged integer:=0; gid uuid;
begin
 saved:=juntia_private.begin_write('tag_expenses',p_key,jsonb_build_object('outing_id',p_outing,'transaction_ids',p_ids));
 if saved is not null then return saved; end if;
 if p_ids is null or cardinality(p_ids) not between 1 and 200 or array_position(p_ids,null) is not null
  or (select count(distinct x) from unnest(p_ids) x)<>cardinality(p_ids) then
  raise exception using errcode='JT004',message='invalidType';
 end if;
 -- Ámbito → gastos por id (FOR UPDATE, F128-2: serializa la etiqueta de cada gasto entre ámbitos) → plan por id (R9).
 select * into o from juntia_data.outings where id=p_outing;
 if not found then raise exception using errcode='JT301',message='outingNotFound'; end if;
 if o.group_id is null then perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
 else gid:=juntia_private.lock_active_couple(); if gid<>o.group_id then raise exception using errcode='JT301',message='outingNotFound'; end if; end if;
 perform 1 from juntia_data.transactions where id=any(p_ids) order by id for update;
 select * into o from juntia_data.outings where id=p_outing for update;
 if not found then raise exception using errcode='JT301',message='outingNotFound'; end if;
 if o.status<>'active' then raise exception using errcode='JT302',message='outingClosed'; end if;
 -- Selección obsoleta (FR-014; R10): bajo los bloqueos, gasto por gasto; no se aplica ninguno. F128-1: también un gasto
 -- que ya está en este plan tiene que existir, verse, estar activo y ser compatible para contar como hecho.
 foreach tx_id in array p_ids loop
  select * into t from juntia_data.transactions where id=tx_id;
  if not found then affected:=affected||tx_id; continue; end if;
  select outing_id into current_plan from juntia_data.outing_transactions where transaction_id=tx_id;
  if (current_plan is not null and current_plan<>o.id) or not juntia_private.outing_accepts(o,t) then affected:=affected||tx_id; end if;
 end loop;
 if cardinality(affected)>0 then raise exception using errcode='JT305',message='outingSelectionChanged',detail=to_jsonb(affected)::text; end if;
 foreach tx_id in array p_ids loop
  if (juntia_private.tag_expense_internal(null,tx_id,o.id)->>'changed')::boolean then tagged:=tagged+1; end if;
 end loop;
 result:=jsonb_build_object('outing_id',o.id,'tagged',tagged);
 return juntia_private.finish_write('tag_expenses',p_key,result);
end $$;

create function juntia_private.set_expense_outing_write(p_key text,p_transaction uuid,p_outing uuid) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare uid uuid:=juntia_private.current_uid(); t juntia_data.transactions; o juntia_data.outings; target juntia_data.outings; saved jsonb; result jsonb;
 current_plan uuid; plan_ids uuid[]; gid uuid; n integer;
begin
 saved:=juntia_private.begin_write('set_expense_outing',p_key,jsonb_build_object('transaction_id',p_transaction,'outing_id',p_outing));
 if saved is not null then return saved; end if;
 select * into t from juntia_data.transactions where id=p_transaction;
 if not found then raise exception using errcode='JT010',message='transactionNotFound'; end if;
 if t.status<>'active' then raise exception using errcode='JT012',message='transactionVoided'; end if;
 -- Ámbito (R9; F128-2): no depende de la asociación leída antes de bloquear, que puede cambiar mientras se espera.
 -- Un gasto privado toma el advisory de su dueña y, si tiene pareja activa, también la fila de la pareja (en ese
 -- orden, como todas las escrituras): así cubre cualquier plan, privado o compartido, al que pueda ir o del que pueda
 -- salir. Un gasto compartido toma la pareja.
 if t.group_id is null then
  perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
  select g.id into gid from juntia_data.groups g join juntia_data.group_members m on m.group_id=g.id
   where m.user_id=uid and m.status='active' and g.status='active' for update of g;
 else
  gid:=juntia_private.lock_active_couple();
  if t.group_id<>gid then raise exception using errcode='JT010',message='transactionNotFound'; end if;
 end if;
 -- Gasto por id (FOR UPDATE: serializa su etiqueta entre sesiones y ámbitos) → planes por id, nunca en el orden de la
 -- petición. Todo lo que decide la operación se vuelve a leer aquí, bajo los bloqueos.
 select * into t from juntia_data.transactions where id=p_transaction for update;
 if not found then raise exception using errcode='JT010',message='transactionNotFound'; end if;
 if t.status<>'active' then raise exception using errcode='JT012',message='transactionVoided'; end if;
 select outing_id into current_plan from juntia_data.outing_transactions where transaction_id=t.id;
 plan_ids:=array(select x from unnest(array[current_plan,p_outing]) x where x is not null order by x);
 perform 1 from juntia_data.outings where id=any(plan_ids) order by id for update;
 if current_plan is not null then
  select * into o from juntia_data.outings where id=current_plan;
  if found and o.status<>'active' then raise exception using errcode='JT302',message='outingClosed'; end if;
  -- El plan de origen tiene que estar dentro del ámbito bloqueado.
  if found and o.group_id is not null and o.group_id is distinct from gid then raise exception using errcode='JT105',message='coupleNotActive'; end if;
 end if;
 if p_outing is not null then
  select * into target from juntia_data.outings where id=p_outing;
  if not found then raise exception using errcode='JT301',message='outingNotFound'; end if;
  if target.status<>'active' then raise exception using errcode='JT302',message='outingClosed'; end if;
  if target.group_id is not null and target.group_id is distinct from gid then raise exception using errcode='JT105',message='coupleNotActive'; end if;
 end if;
 result:=jsonb_build_object('transaction_id',t.id,'outing_id',p_outing);
 if current_plan is not distinct from p_outing then return juntia_private.finish_write('set_expense_outing',p_key,result); end if;
 if p_outing is not null and not juntia_private.outing_accepts(target,t) then raise exception using errcode='JT306',message='outingIncompatible'; end if;
 if current_plan is not null then
  delete from juntia_data.outing_transactions where transaction_id=t.id;
  get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
  if p_outing is null then
   insert into juntia_data.audit_events(actor_user_id,entity_type,entity_id,action,"before","after",visible_to_user_id)
    values(uid,'outing_tag',t.id,'untag',jsonb_build_object('outing_id',current_plan),jsonb_build_object('outing_id',null,'transaction_id',t.id),
     case when t.group_id is null then t.owner_user_id end);
  end if;
 end if;
 if p_outing is not null then perform juntia_private.insert_outing_tag(t,p_outing,current_plan); end if;
 return juntia_private.finish_write('set_expense_outing',p_key,result);
end $$;

revoke all on function juntia_private.outing_write(text,text,text,uuid,integer,text,text,text,text,text),
 juntia_private.outing_status_write(text,text,uuid,integer),juntia_private.delete_outing_write(text,uuid,integer),
 juntia_private.tag_expenses_write(text,uuid,uuid[]),juntia_private.set_expense_outing_write(text,uuid,uuid) from public,anon,authenticated;
grant execute on function juntia_private.outing_write(text,text,text,uuid,integer,text,text,text,text,text),
 juntia_private.outing_status_write(text,text,uuid,integer),juntia_private.delete_outing_write(text,uuid,integer),
 juntia_private.tag_expenses_write(text,uuid,uuid[]),juntia_private.set_expense_outing_write(text,uuid,uuid) to juntia_writer;

-- Puntos de entrada: definer de juntia_writer en juntia_private y envoltorio invoker en public (ADR-013).
create function juntia_private.create_outing(p_idempotency_key text,p_scope text,p_name text,p_starts_on text,p_ends_on text,p_budget text,p_outing_type text)
returns jsonb language sql security definer set search_path=''
return juntia_private.outing_write('create_outing',p_idempotency_key,p_scope,null,null,p_name,p_starts_on,p_ends_on,p_budget,p_outing_type);
create function juntia_private.update_outing(p_idempotency_key text,p_outing_id uuid,p_expected_version integer,p_name text,p_starts_on text,p_ends_on text,p_budget text,p_outing_type text)
returns jsonb language sql security definer set search_path=''
return juntia_private.outing_write('update_outing',p_idempotency_key,null,p_outing_id,p_expected_version,p_name,p_starts_on,p_ends_on,p_budget,p_outing_type);
create function juntia_private.close_outing(p_idempotency_key text,p_outing_id uuid,p_expected_version integer)
returns jsonb language sql security definer set search_path='' return juntia_private.outing_status_write('close_outing',p_idempotency_key,p_outing_id,p_expected_version);
create function juntia_private.reopen_outing(p_idempotency_key text,p_outing_id uuid,p_expected_version integer)
returns jsonb language sql security definer set search_path='' return juntia_private.outing_status_write('reopen_outing',p_idempotency_key,p_outing_id,p_expected_version);
create function juntia_private.delete_outing(p_idempotency_key text,p_outing_id uuid,p_expected_version integer)
returns jsonb language sql security definer set search_path='' return juntia_private.delete_outing_write(p_idempotency_key,p_outing_id,p_expected_version);
create function juntia_private.tag_expenses(p_idempotency_key text,p_outing_id uuid,p_transaction_ids uuid[])
returns jsonb language sql security definer set search_path='' return juntia_private.tag_expenses_write(p_idempotency_key,p_outing_id,p_transaction_ids);
create function juntia_private.set_expense_outing(p_idempotency_key text,p_transaction_id uuid,p_outing_id uuid)
returns jsonb language sql security definer set search_path='' return juntia_private.set_expense_outing_write(p_idempotency_key,p_transaction_id,p_outing_id);

-- =====================================================================================================================
-- T030 · Alta con plan (research R8; F125-1). Primero el begin_write de la acción compuesta, con un fingerprint de todos
-- los parámetros (incluido p_outing_id); después la función de P0 sin cambiar su firma, con su clave derivada; la
-- etiqueta con la función interna y la suya; y el finish_write con el resultado completo. Todo en una transacción.
-- =====================================================================================================================
create function juntia_private.derived_key(p_key text,p_action text,p_part text) returns text language sql immutable security invoker set search_path=''
return md5(p_key||':'||p_action||':'||p_part)::uuid::text;
revoke all on function juntia_private.derived_key(text,text,text) from public,anon,authenticated;
grant execute on function juntia_private.derived_key(text,text,text) to juntia_writer;

-- F128-11 (revisión del PR #128): antes de llamar a la función de P0, (1) el ámbito del plan (advisory de la dueña o fila
-- de la pareja), para que el orden de R9 no dependa de si el gasto es nuevo, y (2) la clave derivada no puede tener ya un
-- registro de P0: una llamada ordinaria previa con esa clave haría que P0 devolviera un gasto existente. Se rechaza con
-- idempotencyKeyReused, determinista; la repetición legítima de la operación compuesta ya volvió antes con lo guardado.
create function juntia_private.start_in_outing(p_outing_id uuid,p_p0_action text,p_derived text) returns void
language plpgsql security invoker set search_path='' as $$
declare uid uuid:=juntia_private.current_uid(); o juntia_data.outings; gid uuid;
begin
 select * into o from juntia_data.outings where id=p_outing_id;
 if not found then raise exception using errcode='JT301',message='outingNotFound'; end if;
 if o.group_id is null then perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
 else gid:=juntia_private.lock_active_couple(); if gid<>o.group_id then raise exception using errcode='JT301',message='outingNotFound'; end if; end if;
 if exists(select 1 from juntia_data.idempotency_records where actor_user_id=uid and action=p_p0_action and idempotency_key=p_derived::uuid) then
  raise exception using errcode='JT008',message='idempotencyKeyReused';
 end if;
end $$;
-- Después de P0: su registro con la clave derivada tiene que ser de ESTA transacción (created_at = now(), el instante de
-- inicio de la transacción); si no, el gasto no es nuevo y se rechaza igual. Luego el gasto (FOR UPDATE) y el plan por
-- id, en el orden de R9: ámbito → gasto → plan.
create function juntia_private.finish_in_outing(p_action text,p_key text,p_expense jsonb,p_outing_id uuid,p_p0_action text) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare uid uuid:=juntia_private.current_uid(); o juntia_data.outings;
begin
 if not exists(select 1 from juntia_data.idempotency_records where actor_user_id=uid and action=p_p0_action
   and idempotency_key=juntia_private.derived_key(p_key,p_action,'expense')::uuid and created_at=now()) then
  raise exception using errcode='JT008',message='idempotencyKeyReused';
 end if;
 perform 1 from juntia_data.transactions where id=(p_expense->>'id')::uuid for update;
 o:=juntia_private.lock_outing(p_outing_id);
 perform juntia_private.tag_expense_internal(juntia_private.derived_key(p_key,p_action,'tag'),(p_expense->>'id')::uuid,o.id);
 return juntia_private.finish_write(p_action,p_key,p_expense||jsonb_build_object('outing',jsonb_build_object('id',o.id,'name',o.name)));
end $$;
revoke all on function juntia_private.start_in_outing(uuid,text,text),juntia_private.finish_in_outing(text,text,jsonb,uuid,text) from public,anon,authenticated;
grant execute on function juntia_private.start_in_outing(uuid,text,text),juntia_private.finish_in_outing(text,text,jsonb,uuid,text) to juntia_writer;

create function juntia_private.create_transaction_in_outing(p_idempotency_key text,p_type text,p_amount_minor text,p_category_id text,p_transaction_date text,
 p_description text,p_outing_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare saved jsonb; expense jsonb; a text:='create_transaction_in_outing';
begin
 saved:=juntia_private.begin_write(a,p_idempotency_key,jsonb_build_object('type',p_type,'amount_minor',p_amount_minor,'category_id',p_category_id,
  'transaction_date',p_transaction_date,'description',p_description,'outing_id',p_outing_id));
 if saved is not null then return saved; end if;
 perform juntia_private.start_in_outing(p_outing_id,'create_transaction',juntia_private.derived_key(p_idempotency_key,a,'expense'));
 expense:=juntia_private.create_transaction(juntia_private.derived_key(p_idempotency_key,a,'expense'),p_type,p_amount_minor,p_category_id,p_transaction_date,p_description);
 return juntia_private.finish_in_outing(a,p_idempotency_key,expense,p_outing_id,'create_transaction');
end $$;

create function juntia_private.create_shared_expense_in_outing(p_idempotency_key text,p_amount_minor text,p_category_id text,p_transaction_date text,
 p_description text,p_payer_user_id uuid,p_split_mode text,p_split_percents smallint[],p_parts jsonb,p_outing_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare saved jsonb; expense jsonb; a text:='create_shared_expense_in_outing';
begin
 saved:=juntia_private.begin_write(a,p_idempotency_key,jsonb_build_object('amount_minor',p_amount_minor,'category_id',p_category_id,
  'transaction_date',p_transaction_date,'description',p_description,'payer_user_id',p_payer_user_id,'split_mode',p_split_mode,
  'split_percents',p_split_percents,'parts',p_parts,'outing_id',p_outing_id));
 if saved is not null then return saved; end if;
 perform juntia_private.start_in_outing(p_outing_id,'create_shared_expense',juntia_private.derived_key(p_idempotency_key,a,'expense'));
 expense:=juntia_private.create_shared_expense(juntia_private.derived_key(p_idempotency_key,a,'expense'),p_amount_minor,p_category_id,p_transaction_date,
  p_description,p_payer_user_id,p_split_mode,p_split_percents,p_parts);
 return juntia_private.finish_in_outing(a,p_idempotency_key,expense,p_outing_id,'create_shared_expense');
end $$;

create function juntia_private.create_expense_with_goal_in_outing(p_idempotency_key text,p_context text,p_amount_minor text,p_category_id text,
 p_transaction_date text,p_description text,p_payer_user_id uuid,p_split_mode text,p_split_percents smallint[],p_parts jsonb,p_goal_id uuid,
 p_own_minor text,p_requested_minor text,p_outing_id uuid,p_type text default 'expense') returns jsonb
language plpgsql security definer set search_path='' as $$
declare saved jsonb; expense jsonb; a text:='create_expense_with_goal_in_outing';
begin
 saved:=juntia_private.begin_write(a,p_idempotency_key,jsonb_build_object('context',p_context,'type',p_type,'amount_minor',p_amount_minor,
  'category_id',p_category_id,'transaction_date',p_transaction_date,'description',p_description,'payer_user_id',p_payer_user_id,
  'split_mode',p_split_mode,'split_percents',p_split_percents,'parts',p_parts,'goal_id',p_goal_id,'own_minor',p_own_minor,
  'requested_minor',p_requested_minor,'outing_id',p_outing_id));
 if saved is not null then return saved; end if;
 perform juntia_private.start_in_outing(p_outing_id,'create_expense_with_goal',juntia_private.derived_key(p_idempotency_key,a,'expense'));
 expense:=juntia_private.create_expense_with_goal(juntia_private.derived_key(p_idempotency_key,a,'expense'),p_context,p_amount_minor,p_category_id,
  p_transaction_date,p_description,p_payer_user_id,p_split_mode,p_split_percents,p_parts,p_goal_id,p_own_minor,p_requested_minor,p_type);
 return juntia_private.finish_in_outing(a,p_idempotency_key,expense,p_outing_id,'create_expense_with_goal');
end $$;

-- Dueño, permisos y envoltorios públicos de todas las escrituras de Planes.
do $$
declare s text;
begin
 foreach s in array array[
  'create_outing(text,text,text,text,text,text,text)','update_outing(text,uuid,integer,text,text,text,text,text)',
  'close_outing(text,uuid,integer)','reopen_outing(text,uuid,integer)','delete_outing(text,uuid,integer)',
  'tag_expenses(text,uuid,uuid[])','set_expense_outing(text,uuid,uuid)',
  'create_transaction_in_outing(text,text,text,text,text,text,uuid)',
  'create_shared_expense_in_outing(text,text,text,text,text,uuid,text,smallint[],jsonb,uuid)',
  'create_expense_with_goal_in_outing(text,text,text,text,text,text,uuid,text,smallint[],jsonb,uuid,text,text,uuid,text)'] loop
  execute format('alter function juntia_private.%s owner to juntia_writer',s);
  execute format('revoke all on function juntia_private.%s from public,anon,authenticated',s);
  execute format('grant execute on function juntia_private.%s to authenticated',s);
 end loop;
end $$;

create function public.create_outing(p_idempotency_key text,p_scope text,p_name text,p_starts_on text,p_ends_on text,p_budget text,p_outing_type text)
returns jsonb language sql security invoker set search_path='' return juntia_private.create_outing(p_idempotency_key,p_scope,p_name,p_starts_on,p_ends_on,p_budget,p_outing_type);
create function public.update_outing(p_idempotency_key text,p_outing_id uuid,p_expected_version integer,p_name text,p_starts_on text,p_ends_on text,p_budget text,p_outing_type text)
returns jsonb language sql security invoker set search_path='' return juntia_private.update_outing(p_idempotency_key,p_outing_id,p_expected_version,p_name,p_starts_on,p_ends_on,p_budget,p_outing_type);
create function public.close_outing(p_idempotency_key text,p_outing_id uuid,p_expected_version integer)
returns jsonb language sql security invoker set search_path='' return juntia_private.close_outing(p_idempotency_key,p_outing_id,p_expected_version);
create function public.reopen_outing(p_idempotency_key text,p_outing_id uuid,p_expected_version integer)
returns jsonb language sql security invoker set search_path='' return juntia_private.reopen_outing(p_idempotency_key,p_outing_id,p_expected_version);
create function public.delete_outing(p_idempotency_key text,p_outing_id uuid,p_expected_version integer)
returns jsonb language sql security invoker set search_path='' return juntia_private.delete_outing(p_idempotency_key,p_outing_id,p_expected_version);
create function public.tag_expenses(p_idempotency_key text,p_outing_id uuid,p_transaction_ids uuid[])
returns jsonb language sql security invoker set search_path='' return juntia_private.tag_expenses(p_idempotency_key,p_outing_id,p_transaction_ids);
create function public.set_expense_outing(p_idempotency_key text,p_transaction_id uuid,p_outing_id uuid)
returns jsonb language sql security invoker set search_path='' return juntia_private.set_expense_outing(p_idempotency_key,p_transaction_id,p_outing_id);
create function public.create_transaction_in_outing(p_idempotency_key text,p_type text,p_amount_minor text,p_category_id text,p_transaction_date text,
 p_description text,p_outing_id uuid) returns jsonb language sql security invoker set search_path=''
return juntia_private.create_transaction_in_outing(p_idempotency_key,p_type,p_amount_minor,p_category_id,p_transaction_date,p_description,p_outing_id);
create function public.create_shared_expense_in_outing(p_idempotency_key text,p_amount_minor text,p_category_id text,p_transaction_date text,
 p_description text,p_payer_user_id uuid,p_split_mode text,p_split_percents smallint[],p_parts jsonb,p_outing_id uuid) returns jsonb language sql security invoker set search_path=''
return juntia_private.create_shared_expense_in_outing(p_idempotency_key,p_amount_minor,p_category_id,p_transaction_date,p_description,p_payer_user_id,p_split_mode,p_split_percents,p_parts,p_outing_id);
create function public.create_expense_with_goal_in_outing(p_idempotency_key text,p_context text,p_amount_minor text,p_category_id text,
 p_transaction_date text,p_description text,p_payer_user_id uuid,p_split_mode text,p_split_percents smallint[],p_parts jsonb,p_goal_id uuid,
 p_own_minor text,p_requested_minor text,p_outing_id uuid,p_type text default 'expense') returns jsonb language sql security invoker set search_path=''
return juntia_private.create_expense_with_goal_in_outing(p_idempotency_key,p_context,p_amount_minor,p_category_id,p_transaction_date,p_description,
 p_payer_user_id,p_split_mode,p_split_percents,p_parts,p_goal_id,p_own_minor,p_requested_minor,p_outing_id,p_type);

do $$
declare s text;
begin
 foreach s in array array[
  'create_outing(text,text,text,text,text,text,text)','update_outing(text,uuid,integer,text,text,text,text,text)',
  'close_outing(text,uuid,integer)','reopen_outing(text,uuid,integer)','delete_outing(text,uuid,integer)',
  'tag_expenses(text,uuid,uuid[])','set_expense_outing(text,uuid,uuid)',
  'create_transaction_in_outing(text,text,text,text,text,text,uuid)',
  'create_shared_expense_in_outing(text,text,text,text,text,uuid,text,smallint[],jsonb,uuid)',
  'create_expense_with_goal_in_outing(text,text,text,text,text,text,uuid,text,smallint[],jsonb,uuid,text,text,uuid,text)'] loop
  execute format('revoke all on function public.%s from public,anon,authenticated',s);
  execute format('grant execute on function public.%s to authenticated',s);
 end loop;
end $$;

revoke create on schema juntia_private from juntia_writer;
