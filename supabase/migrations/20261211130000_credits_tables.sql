-- 009 · Créditos y deudas · migración 1 de 2 (PR A, T008). ADR-022 §2, §4, §6, §7 y §11; data-model.md; Plan R7 y R9.
-- Las tres tablas con sus check, únicos e índices; la verificación exacta de la tasa (§5) y el día de pago (§2), que usan
-- los check; los triggers (solo inserción y anulación de los eventos, contexto del vínculo con la recurrencia,
-- responsabilidad diferida); RLS y políticas; y las ampliaciones de auditoría e idempotencia. Ninguna tabla existente gana
-- columnas y ninguna función existente se redefine (data-model, «Lo que no cambia»). Las funciones de escritura, el
-- recálculo de la base (credit_validate) y las lecturas van en la migración 2. Todos los importes de las pruebas son ficticios.

-- =====================================================================================================================
-- Funciones inmutables que usan los check (ADR-022 §2 y §5). Sin execute para authenticated ni anon: solo juntia_writer,
-- que escribe las filas (un check evalúa sus funciones con el rol de quien inserta).
-- =====================================================================================================================
-- §5: la base NO calcula la raíz duodécima; verifica que rate_monthly_e18 es su truncación exacta a 18 decimales con dos
-- potencias exactas (numeric de escala 0, sin redondeo): (10^18 + i)^12 · 10^6 ≤ (10^6 + ea) · 10^216 < (10^18 + i + 1)^12 · 10^6.
create function juntia_private.credit_rate_is_exact(p_ea integer,p_i numeric) returns boolean
language plpgsql immutable parallel safe security invoker set search_path='' as $$
declare b numeric; lo numeric; hi numeric; k integer; target numeric;
begin
 if p_ea is null or p_i is null or p_ea<0 or p_ea>1000000 or p_i<0 or p_i<>trunc(p_i) then return false; end if;
 target:=(1000000+p_ea)::numeric*('1'||repeat('0',216))::numeric;
 b:=1000000000000000000::numeric+trunc(p_i); lo:=b;
 for k in 2..12 loop lo:=lo*b; end loop;
 b:=b+1; hi:=b;
 for k in 2..12 loop hi:=hi*b; end loop;
 return lo*1000000<=target and target<hi*1000000;
end $$;

-- §2: la cuota k vence el min(pay_day, último día del mes) del mes de la primera + (k − 1). Un 30 cae el 28 de febrero
-- y el 30 de marzo. Misma regla que dueDate de src/domain/credits/schedule.ts.
create function juntia_private.credit_due_date(p_first date,p_pay_day integer,p_k integer) returns date
language sql immutable parallel safe security invoker set search_path=''
return (select make_date(b.y,b.m,least(p_pay_day,extract(day from (make_date(b.y,b.m,1)+interval '1 month'-interval '1 day'))::integer))
 from (select a.m0/12 as y,a.m0%12+1 as m
  from (select extract(year from p_first)::integer*12+extract(month from p_first)::integer-1+(p_k-1) as m0) a) b);

revoke all on function juntia_private.credit_rate_is_exact(integer,numeric),juntia_private.credit_due_date(date,integer,integer) from public,anon,authenticated;
grant execute on function juntia_private.credit_rate_is_exact(integer,numeric),juntia_private.credit_due_date(date,integer,integer) to juntia_writer;

-- =====================================================================================================================
-- Tablas (data-model.md). Importes en minor, pesos enteros, hasta 99.999.999.900.
-- =====================================================================================================================
create table juntia_data.credits (
 id uuid primary key default gen_random_uuid(),
 owner_user_id uuid references auth.users(id),
 group_id uuid references juntia_data.groups(id),
 name text not null check(name=btrim(name) and char_length(name) between 1 and 60),
 legal_holder text check(legal_holder is null or (legal_holder=btrim(legal_holder) and char_length(legal_holder) between 1 and 120)),
 currency text not null default 'COP' check(currency='COP'),
 start_kind text not null check(start_kind in ('disbursement','anchor')),
 start_date date not null,
 principal_minor bigint not null check(principal_minor>0 and principal_minor%100=0 and principal_minor<=99999999900),
 rate_ea_millionths integer not null check(rate_ea_millionths between 0 and 1000000),
 installment_minor bigint not null check(installment_minor>0 and installment_minor%100=0 and installment_minor<=99999999900),
 -- Seguros y cargos vigentes desde la cuota 1 (revisión del PR #180): parte de las condiciones, no un evento con la fecha
 -- de inicio, para que editar las fechas no deje la cuota 1 sin seguro. Los eventos insurance son solo los cambios.
 insurance_minor bigint not null default 0 check(insurance_minor>=0 and insurance_minor%100=0 and insurance_minor<=99999999900),
 term_months smallint not null check(term_months between 1 and 480),
 first_due_date date not null,
 pay_day smallint not null check(pay_day between 1 and 31),
 rate_monthly_e18 numeric(19,0) not null,
 algorithm_version smallint not null default 1 check(algorithm_version=1),
 status text not null default 'active' check(status in ('active','paid','archived')),
 paid_at timestamptz,
 archived_at timestamptz,
 -- on delete set null (revisión del PR #180): borrar una recurrencia vinculada sin historia desvincula el crédito.
 recurring_rule_id uuid references juntia_data.recurring_rules(id) on delete set null,
 version integer not null default 1 check(version>=1),
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default clock_timestamp(),
 updated_by uuid not null references auth.users(id),
 updated_at timestamptz not null default clock_timestamp(),
 constraint credits_context_xor check((owner_user_id is null)<>(group_id is null)),
 constraint credits_status_marks check((status='paid')=(paid_at is not null) and (status='archived')=(archived_at is not null)),
 -- §5: la tasa mensual es la truncación exacta de la anual; si no, se rechaza (también una fila restaurada).
 constraint credits_rate_exact check(juntia_private.credit_rate_is_exact(rate_ea_millionths,rate_monthly_e18)),
 -- §2: la primera cuota cae en el día de pago así calculado y después del inicio. Un check en lugar del trigger que
 -- nombra el data-model: la regla solo lee la fila y así la cumple igual una fila restaurada.
 constraint credits_first_due check(first_due_date>start_date and first_due_date=juntia_private.credit_due_date(first_due_date,pay_day,1))
);
create index credits_owner on juntia_data.credits(owner_user_id,id);
create index credits_group on juntia_data.credits(group_id,id);
-- Una recurrencia, a lo sumo un crédito (data-model).
create unique index credits_recurring_rule_key on juntia_data.credits(recurring_rule_id) where recurring_rule_id is not null;

create table juntia_data.credit_events (
 id uuid primary key default gen_random_uuid(),
 credit_id uuid not null references juntia_data.credits(id) on delete restrict,
 kind text not null check(kind in ('prepayment','installment','insurance','statement')),
 effective_date date not null,
 amount_minor bigint not null check(amount_minor>=0 and amount_minor%100=0 and amount_minor<=99999999900),
 prepayment_mode text check(prepayment_mode in ('term','installment')),
 is_anchor boolean,
 remaining_months smallint check(remaining_months between 1 and 480),
 author_user_id uuid not null references auth.users(id),
 voided_at timestamptz,
 voided_by uuid references auth.users(id),
 created_at timestamptz not null default clock_timestamp(),
 constraint credit_events_amount_positive check(kind not in ('prepayment','installment') or amount_minor>0),
 constraint credit_events_mode_iff check((kind='prepayment')=(prepayment_mode is not null)),
 constraint credit_events_anchor_iff check((kind='statement')=(is_anchor is not null)),
 constraint credit_events_remaining_iff check((kind='statement' and is_anchor is true)=(remaining_months is not null)),
 constraint credit_events_void_pair check((voided_at is null)=(voided_by is null))
);
create index credit_events_credit on juntia_data.credit_events(credit_id,effective_date,created_at,id);

create table juntia_data.credit_shares (
 credit_id uuid not null references juntia_data.credits(id),
 user_id uuid not null references auth.users(id),
 percent smallint not null check(percent between 0 and 100),
 primary key(credit_id,user_id)
);

-- =====================================================================================================================
-- RLS y privilegios (ADR-022 §7; ADR-013 §2). Ninguna escritura directa para authenticated: solo las funciones
-- security definer de juntia_writer, sin BYPASSRLS. Un crédito de Yo solo lo lee su dueño; uno de Nosotros, los
-- integrantes activos de una pareja activa. Las hijas heredan la visibilidad de su crédito.
-- =====================================================================================================================
alter table juntia_data.credits enable row level security;
alter table juntia_data.credit_events enable row level security;
alter table juntia_data.credit_shares enable row level security;
revoke all on juntia_data.credits,juntia_data.credit_events,juntia_data.credit_shares from public,anon,authenticated;
grant select on juntia_data.credits,juntia_data.credit_events,juntia_data.credit_shares to authenticated;
grant select,insert on juntia_data.credits,juntia_data.credit_events,juntia_data.credit_shares to juntia_writer;
grant update(name,legal_holder,start_kind,start_date,principal_minor,rate_ea_millionths,installment_minor,insurance_minor,term_months,first_due_date,pay_day,
 rate_monthly_e18,status,paid_at,archived_at,recurring_rule_id,version,updated_by,updated_at) on juntia_data.credits to juntia_writer;
grant update(voided_at,voided_by) on juntia_data.credit_events to juntia_writer;
grant update(percent) on juntia_data.credit_shares to juntia_writer;

create policy credits_read on juntia_data.credits for select to authenticated,juntia_writer
 using(owner_user_id=(select auth.uid()) or juntia_private.is_couple_member(group_id));
create policy credits_insert on juntia_data.credits for insert to juntia_writer
 with check(created_by=(select auth.uid()) and updated_by=(select auth.uid())
  and ((group_id is null and owner_user_id=(select auth.uid())) or (owner_user_id is null and juntia_private.is_couple_member(group_id))));
create policy credits_update on juntia_data.credits for update to juntia_writer
 using(owner_user_id=(select auth.uid()) or juntia_private.is_couple_member(group_id))
 with check(updated_by=(select auth.uid()) and (owner_user_id=(select auth.uid()) or juntia_private.is_couple_member(group_id)));
create policy credit_events_read on juntia_data.credit_events for select to authenticated,juntia_writer
 using(exists(select 1 from juntia_data.credits c where c.id=credit_id));
create policy credit_events_insert on juntia_data.credit_events for insert to juntia_writer
 with check(author_user_id=(select auth.uid()) and exists(select 1 from juntia_data.credits c where c.id=credit_id));
create policy credit_events_void on juntia_data.credit_events for update to juntia_writer
 using(exists(select 1 from juntia_data.credits c where c.id=credit_id))
 with check(voided_by=(select auth.uid()) and exists(select 1 from juntia_data.credits c where c.id=credit_id));
create policy credit_shares_read on juntia_data.credit_shares for select to authenticated,juntia_writer
 using(exists(select 1 from juntia_data.credits c where c.id=credit_id));
create policy credit_shares_insert on juntia_data.credit_shares for insert to juntia_writer
 with check(exists(select 1 from juntia_data.credits c where c.id=credit_id));
create policy credit_shares_update on juntia_data.credit_shares for update to juntia_writer
 using(exists(select 1 from juntia_data.credits c where c.id=credit_id))
 with check(exists(select 1 from juntia_data.credits c where c.id=credit_id));

-- =====================================================================================================================
-- Triggers. Todos security invoker, set search_path = '' y sin execute para nadie. La excepción del dueño de la tabla
-- (borrado administrativo de cuenta y carga de restauración) va en línea con el catálogo, como en la 008.
-- =====================================================================================================================
-- 1. El crédito: identidad y contexto inmutables (sin conversión de Yo a Nosotros, C-3); la versión sube de 1 en 1; sin
--    delete salvo el dueño de la tabla.
create function juntia_private.credits_guard() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if current_user=(select pg_catalog.pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid=tg_relid) then
  return case when tg_op='DELETE' then old else new end;
 end if;
 if tg_op='DELETE' then raise exception using errcode='JT222',message='appendOnly'; end if;
 if row(new.id,new.owner_user_id,new.group_id,new.currency,new.algorithm_version,new.created_by,new.created_at)
  is distinct from row(old.id,old.owner_user_id,old.group_id,old.currency,old.algorithm_version,old.created_by,old.created_at) then
  raise exception using errcode='JT013',message='immutableField';
 end if;
 if new.version<>old.version+1 then raise exception using errcode='JT222',message='appendOnly'; end if;
 return new;
end $$;
create trigger credits_guard before update or delete on juntia_data.credits for each row execute function juntia_private.credits_guard();

-- 2. Los eventos: solo inserción (ADR-022 §4). Un update solo pasa voided_at y voided_by de nulo a no nulo (anular,
--    ADR-007); un delete solo lo hace el dueño de la tabla (borrado de cuenta, scope.sql).
create function juntia_private.credit_events_guard() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if current_user=(select pg_catalog.pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid=tg_relid) then
  return case when tg_op='DELETE' then old else new end;
 end if;
 if tg_op='DELETE' or old.voided_at is not null or new.voided_at is null
  or row(new.id,new.credit_id,new.kind,new.effective_date,new.amount_minor,new.prepayment_mode,new.is_anchor,new.remaining_months,new.author_user_id,new.created_at)
   is distinct from row(old.id,old.credit_id,old.kind,old.effective_date,old.amount_minor,old.prepayment_mode,old.is_anchor,old.remaining_months,old.author_user_id,old.created_at) then
  raise exception using errcode='JT222',message='appendOnly';
 end if;
 return new;
end $$;
create trigger credit_events_guard before update or delete on juntia_data.credit_events for each row execute function juntia_private.credit_events_guard();

-- 3. La responsabilidad: solo cambia percent; sin delete salvo el dueño de la tabla.
create function juntia_private.credit_shares_guard() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if current_user=(select pg_catalog.pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid=tg_relid) then
  return case when tg_op='DELETE' then old else new end;
 end if;
 if tg_op='DELETE' or new.credit_id<>old.credit_id or new.user_id<>old.user_id then raise exception using errcode='JT222',message='appendOnly'; end if;
 return new;
end $$;
create trigger credit_shares_guard before update or delete on juntia_data.credit_shares for each row execute function juntia_private.credit_shares_guard();

create trigger credits_no_truncate before truncate on juntia_data.credits for each statement execute function juntia_private.planning_append_only();
create trigger credit_events_no_truncate before truncate on juntia_data.credit_events for each statement execute function juntia_private.planning_append_only();
create trigger credit_shares_no_truncate before truncate on juntia_data.credit_shares for each statement execute function juntia_private.planning_append_only();

-- 4. Pareja activa y moneda al crear uno de Nosotros (el mismo trigger que metas y presupuestos).
create trigger credits_check_group before insert on juntia_data.credits for each row execute function juntia_private.planning_check_group();

-- 5. El vínculo con la recurrencia (R7; ADR-022 §6; FR-052): una recurrencia de gasto del MISMO contexto. Lee la regla
--    con la RLS de quien escribe: una recurrencia que no ve (privada del otro) da el mismo error que una de otro contexto.
create function juntia_private.credits_recurring_context() returns trigger language plpgsql security invoker set search_path='' as $$
declare r_kind text; r_owner uuid; r_group uuid;
begin
 if new.recurring_rule_id is null then return new; end if;
 if tg_op='UPDATE' and new.recurring_rule_id is not distinct from old.recurring_rule_id then return new; end if;
 select r.kind,r.owner_user_id,r.group_id into r_kind,r_owner,r_group from juntia_data.recurring_rules r where r.id=new.recurring_rule_id;
 if not found or r_kind<>'expense' or r_owner is distinct from new.owner_user_id or r_group is distinct from new.group_id then
  raise exception using errcode='JT712',message='creditLinkNotAllowed';
 end if;
 return new;
end $$;
create trigger credits_recurring_context before insert or update of recurring_rule_id on juntia_data.credits
 for each row execute function juntia_private.credits_recurring_context();

-- 6. La responsabilidad acordada (FR-075; data-model): diferida. Al cerrar la escritura, por crédito de Nosotros, una fila
--    por integrante activo de su pareja y la suma es 100. El dueño de la tabla (restauración) queda fuera.
create function juntia_private.credit_shares_check() returns trigger language plpgsql security invoker set search_path='' as $$
declare g uuid; total integer; n integer; members integer; outsiders integer;
begin
 if current_user=(select pg_catalog.pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid=tg_relid) then return null; end if;
 select c.group_id into g from juntia_data.credits c where c.id=new.credit_id;
 if g is null then raise exception using errcode='JT713',message='creditSharesInvalid'; end if;
 select coalesce(sum(s.percent),0),count(*) into total,n from juntia_data.credit_shares s where s.credit_id=new.credit_id;
 select count(*) into members from juntia_data.group_members m where m.group_id=g and m.status='active';
 select count(*) into outsiders from juntia_data.credit_shares s where s.credit_id=new.credit_id
  and not exists(select 1 from juntia_data.group_members m where m.group_id=g and m.user_id=s.user_id and m.status='active');
 if total<>100 or n<>members or outsiders<>0 then raise exception using errcode='JT713',message='creditSharesInvalid'; end if;
 return null;
end $$;
create constraint trigger credit_shares_check after insert or update on juntia_data.credit_shares
 deferrable initially deferred for each row execute function juntia_private.credit_shares_check();

revoke all on function juntia_private.credits_guard(),juntia_private.credit_events_guard(),juntia_private.credit_shares_guard(),
 juntia_private.credits_recurring_context(),juntia_private.credit_shares_check() from public,anon,authenticated,juntia_writer;

-- =====================================================================================================================
-- Ampliaciones de tablas existentes: las listas de 20261211120000_distribution_tables.sql, más lo nuevo, al final.
-- =====================================================================================================================
alter table juntia_data.audit_events drop constraint audit_events_entity_type_check;
alter table juntia_data.audit_events add constraint audit_events_entity_type_check check(entity_type in ('transaction','settlement','group','invitation','budget','goal','goal_entry','usage_request',
 'outing','outing_tag','cover_photo','recurring_rule','recurring_occurrence','capture_preset',
 'distribution',
 'credit','credit_event'));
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
 'create_credit','update_credit','archive_credit','record_credit_event','void_credit_event','set_credit_shares'));
