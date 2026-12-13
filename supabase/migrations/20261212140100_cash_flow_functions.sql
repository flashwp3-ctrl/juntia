-- 011 · Flujo y liquidez · migración 2 de 2 (PR A, T009). ADR-024 §5 y §6; data-model.md, «Lecturas» y «Escrituras»;
-- F188-01 y F188-03. Solo funciones nuevas (create function): NO redefine ninguna de la 007, la 009 ni la 010.
-- Parte 1: la base común (importe de la frontera, bloqueo de la meta).
-- Parte 2: las tres escrituras (juntia_private.*, definer de juntia_writer, sin BYPASSRLS ni service_role) y sus
--          envoltorios public (invoker). Orden en cada una: 1. idempotencia (begin_write), antes de cualquier validación;
--          2. bloqueo (la meta con FOR UPDATE; el contexto con pg_advisory_xact_lock) y versión esperada o declaración
--          vigente vista; 3. validación; 4. escritura; 5. auditoría y cierre de la idempotencia (finish_write).
--          Ninguna escribe en movimientos, metas (salvo el bloqueo de la fila), Recurrentes, presupuestos, distribución,
--          créditos ni patrimonio (FR-086).
-- Parte 3: las lecturas cash_flow_month y cash_flow_export (invoker, con la RLS de quien llama). Compone en UNA sola sentencia, con un único
--          today, recurring_occurrences_between (por mes y, para C-15, por regla), credits_screen y net_worth_screen, y une
--          a cada instancia los datos de su versión EXACTA por rule_id + version_no. La base NO calcula cifras de flujo:
--          las calcula el dominio (src/domain/cash-flow/).
-- Importes: minor en las tablas y como TEXTO en las fronteras; nunca `number` en el camino del dinero.
--
-- Errores (lista cerrada, src/lib/db/errors.ts): JT901 meta no encontrada (también una ajena), JT902 cuenta no encontrada
-- (también una ajena), JT903 conflicto de versión del vínculo (detail: la versión vigente; 0 si no hay fila), JT904
-- entrada no válida (detail: el campo), JT905 la declaración vigente cambió (detail: su id; vacío si no hay), JT906
-- vínculo no permitido (otro contexto, o un elemento que no es una cuenta activa).

grant create on schema juntia_private to juntia_writer;

-- =====================================================================================================================
-- Parte 1 · Base común (invoker; corre como juntia_writer desde las escrituras).
-- =====================================================================================================================
-- El importe del gasto esencial: texto de dígitos, mayor que cero, múltiplo de 100, hasta 99.999.999.900 (el tope de un
-- gasto). Si no, JT904.
create function juntia_private.cash_flow_amount(p_value text) returns bigint
language plpgsql immutable security invoker set search_path='' as $$
declare v bigint;
begin
 if p_value is null or p_value !~ '^[0-9]{1,11}$' then raise exception using errcode='JT904',message='cashFlowInvalid',detail='amount'; end if;
 v:=p_value::bigint;
 if v=0 or v%100<>0 or v>99999999900 then raise exception using errcode='JT904',message='cashFlowInvalid',detail='amount'; end if;
 return v;
end $$;

-- Paso 2 del vínculo: la meta bloqueada con la RLS de quien escribe (una ajena da JT901, igual que una inexistente) y,
-- después, la fila del vínculo, si existe. Así dos escrituras sobre la misma meta se serializan aunque todavía no haya
-- fila de vínculo (M5).
create function juntia_private.cash_flow_lock_goal(p_goal_id uuid) returns juntia_data.savings_goals
language plpgsql security invoker set search_path='' as $$
declare g juntia_data.savings_goals;
begin
 select * into g from juntia_data.savings_goals where id=p_goal_id for update;
 if not found then raise exception using errcode='JT901',message='cashFlowGoalNotFound'; end if;
 return g;
end $$;

-- La cuenta de un vínculo: visible (una ajena da JT902, igual que una inexistente), de clase account, activa y del mismo
-- contexto que la meta (si no, JT906). La fila de la cuenta queda con FOR KEY SHARE: no se puede vincular una cuenta mientras
-- otra transacción la archiva (DB-B2 de la pre-revisión del #191): archive_net_worth_item toma la fila con FOR UPDATE,
-- que choca con este FOR KEY SHARE.
create function juntia_private.cash_flow_check_account(p_goal juntia_data.savings_goals,p_item_id uuid) returns void
language plpgsql volatile security invoker set search_path='' as $$
declare i juntia_data.net_worth_items;
begin
 select * into i from juntia_data.net_worth_items x where x.id=p_item_id for key share;
 if not found then raise exception using errcode='JT902',message='cashFlowAccountNotFound'; end if;
 if i.item_class<>'account' or i.status<>'active' or i.owner_user_id is distinct from p_goal.owner_user_id or i.group_id is distinct from p_goal.group_id then
  raise exception using errcode='JT906',message='cashFlowLinkNotAllowed';
 end if;
end $$;

revoke all on function juntia_private.cash_flow_amount(text),juntia_private.cash_flow_lock_goal(uuid),
 juntia_private.cash_flow_check_account(juntia_data.savings_goals,uuid) from public,anon,authenticated;
grant execute on function juntia_private.cash_flow_amount(text),juntia_private.cash_flow_lock_goal(uuid),
 juntia_private.cash_flow_check_account(juntia_data.savings_goals,uuid) to juntia_writer;

-- =====================================================================================================================
-- Parte 2 · Las tres escrituras: definer de juntia_writer, execute para authenticated por su envoltorio public.
-- =====================================================================================================================
-- Vincular una meta con una cuenta, o cambiar su cuenta (C-9; FR-050, FR-051). Versión esperada nula = «no había
-- vínculo»: si no hay fila se inserta con versión 1; si ya hay una (con o sin cuenta), JT903 sin escribir. Con versión
-- esperada, debe ser la vigente; el cambio sube la versión. Visible en la auditoría; no es dinero.
create function juntia_private.link_goal_to_account(p_idempotency_key text,p_goal_id uuid,p_item_id uuid,p_expected_version integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 v_uid uuid:=juntia_private.current_uid(); v_saved jsonb; g juntia_data.savings_goals; l juntia_data.goal_account_links;
 v_version integer; n integer; v_now timestamptz:=clock_timestamp();
begin
 -- 1. Idempotencia, antes de cualquier validación.
 v_saved:=juntia_private.begin_write('link_goal_to_account',p_idempotency_key,
  jsonb_build_object('goal_id',p_goal_id,'item_id',p_item_id,'expected_version',p_expected_version));
 if v_saved is not null then return v_saved||jsonb_build_object('status','completed'); end if;
 -- 2. Bloqueo de la meta y versión esperada.
 g:=juntia_private.cash_flow_lock_goal(p_goal_id);
 select * into l from juntia_data.goal_account_links x where x.goal_id=g.id for update;
 if (p_expected_version is null and l.goal_id is not null)
  or (p_expected_version is not null and (l.goal_id is null or l.version<>p_expected_version)) then
  raise exception using errcode='JT903',message='cashFlowLinkConflict',detail=coalesce(l.version,0)::text;
 end if;
 -- 3. Validación.
 if p_item_id is null then raise exception using errcode='JT904',message='cashFlowInvalid',detail='item'; end if;
 perform juntia_private.cash_flow_check_account(g,p_item_id);
 -- 4. Escritura.
 if l.goal_id is null then
  v_version:=1;
  insert into juntia_data.goal_account_links(goal_id,item_id,version,created_by,created_at,updated_by,updated_at)
   values(g.id,p_item_id,1,v_uid,v_now,v_uid,v_now);
 else
  v_version:=l.version+1;
  update juntia_data.goal_account_links set item_id=p_item_id,version=v_version,updated_by=v_uid,updated_at=v_now where goal_id=g.id;
 end if;
 get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 -- 5. Auditoría.
 insert into juntia_data.audit_events(actor_user_id,entity_type,entity_id,action,"before","after",visible_to_user_id)
  values(v_uid,'goal_account_link',g.id,'link',
   case when l.goal_id is null then null else jsonb_build_object('item_id',l.item_id,'version',l.version) end,
   jsonb_build_object('item_id',p_item_id,'version',v_version),g.owner_user_id);
 get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 return juntia_private.finish_write('link_goal_to_account',p_idempotency_key,
  jsonb_build_object('status','ok','goal_id',g.id,'item_id',p_item_id,'version',v_version));
end $$;

-- Desvincular (C-9): deja item_id en nulo y sube la versión; NUNCA borra la fila, para que un vínculo nuevo hecho con la
-- versión vieja se rechace. Un vínculo inexistente, ya sin cuenta o con otra versión: JT903 sin escribir.
create function juntia_private.unlink_goal_from_account(p_idempotency_key text,p_goal_id uuid,p_expected_version integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=juntia_private.current_uid(); v_saved jsonb; g juntia_data.savings_goals; l juntia_data.goal_account_links; n integer;
begin
 v_saved:=juntia_private.begin_write('unlink_goal_from_account',p_idempotency_key,
  jsonb_build_object('goal_id',p_goal_id,'expected_version',p_expected_version));
 if v_saved is not null then return v_saved||jsonb_build_object('status','completed'); end if;
 g:=juntia_private.cash_flow_lock_goal(p_goal_id);
 select * into l from juntia_data.goal_account_links x where x.goal_id=g.id for update;
 if l.goal_id is null or p_expected_version is null or l.version<>p_expected_version or l.item_id is null then
  raise exception using errcode='JT903',message='cashFlowLinkConflict',detail=coalesce(l.version,0)::text;
 end if;
 update juntia_data.goal_account_links set item_id=null,version=l.version+1,updated_by=v_uid,updated_at=clock_timestamp() where goal_id=g.id;
 get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 insert into juntia_data.audit_events(actor_user_id,entity_type,entity_id,action,"before","after",visible_to_user_id)
  values(v_uid,'goal_account_link',g.id,'unlink',jsonb_build_object('item_id',l.item_id,'version',l.version),
   jsonb_build_object('item_id',null,'version',l.version+1),g.owner_user_id);
 get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 return juntia_private.finish_write('unlink_goal_from_account',p_idempotency_key,
  jsonb_build_object('status','ok','goal_id',g.id,'item_id',null,'version',l.version+1));
end $$;

-- Declarar el gasto esencial mensual (C-10; FR-061, FR-064, FR-074): una fila nueva, también «sin cambio» (mismo importe
-- y la fecha de hoy). Exige la declaración vigente que la persona vio (nula = «ninguna»); si ya no es la vigente, JT905
-- sin escribir, con la vigente nueva en detail. El bloqueo consultivo por contexto cubre también el caso sin filas.
create function juntia_private.declare_essential_expense(p_idempotency_key text,p_context text,p_amount_minor text,
 p_expected_current_id uuid,p_declared_on date) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 v_uid uuid:=juntia_private.current_uid(); v_saved jsonb; v_gid uuid; v_current uuid; v_current_day date; v_amount bigint; v_id uuid:=gen_random_uuid();
 v_today date:=(statement_timestamp() at time zone 'America/Bogota')::date; v_day date; n integer;
begin
 -- 1. Idempotencia, antes de cualquier validación.
 v_saved:=juntia_private.begin_write('declare_essential_expense',p_idempotency_key,jsonb_build_object('context',p_context,
  'amount_minor',p_amount_minor,'expected_current_id',p_expected_current_id,'declared_on',p_declared_on));
 if v_saved is not null then return v_saved||jsonb_build_object('status','completed'); end if;
 -- 2. Contexto, bloqueo y declaración vigente vista.
 if p_context is null or p_context not in ('me','us') then raise exception using errcode='JT904',message='cashFlowInvalid',detail='context'; end if;
 if p_context='us' then v_gid:=juntia_private.lock_active_couple(); end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('juntia.essential_expense:'||coalesce(v_gid,v_uid)::text,0));
 select d.id,d.declared_on into v_current,v_current_day from juntia_data.essential_expense_declarations d
  where (v_gid is null and d.owner_user_id=v_uid) or (v_gid is not null and d.group_id=v_gid)
  order by d.declared_on desc,d.created_at desc,d.id desc limit 1;
 if v_current is distinct from p_expected_current_id then
  raise exception using errcode='JT905',message='cashFlowEssentialConflict',detail=coalesce(v_current::text,'');
 end if;
 -- 3. Validación.
 v_amount:=juntia_private.cash_flow_amount(p_amount_minor);
 v_day:=coalesce(p_declared_on,v_today);
 -- Ni futura ni anterior a la vigente (DB-B3): la vigente es siempre la última por fecha.
 if v_day>v_today or v_day<v_current_day then raise exception using errcode='JT904',message='cashFlowInvalid',detail='declaredOn'; end if;
 -- 4. Escritura.
 insert into juntia_data.essential_expense_declarations(id,owner_user_id,group_id,amount_minor,declared_on,author_user_id,created_at)
  values(v_id,case when v_gid is null then v_uid end,v_gid,v_amount,v_day,v_uid,clock_timestamp());
 get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 -- 5. Auditoría: «confirm» si repite el importe de la vigente; si no, «create».
 insert into juntia_data.audit_events(actor_user_id,entity_type,entity_id,action,"after",visible_to_user_id)
  values(v_uid,'essential_expense',v_id,
   case when exists(select 1 from juntia_data.essential_expense_declarations d where d.id=v_current and d.amount_minor=v_amount) then 'confirm' else 'create' end,
   jsonb_build_object('context',p_context,'amount_minor',v_amount::text,'declared_on',v_day,'previous_id',v_current),
   case when v_gid is null then v_uid end);
 get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 return juntia_private.finish_write('declare_essential_expense',p_idempotency_key,
  jsonb_build_object('status','ok','declaration_id',v_id,'context',p_context,'amount_minor',v_amount::text,'declared_on',v_day));
end $$;

alter function juntia_private.link_goal_to_account(text,uuid,uuid,integer) owner to juntia_writer;
alter function juntia_private.unlink_goal_from_account(text,uuid,integer) owner to juntia_writer;
alter function juntia_private.declare_essential_expense(text,text,text,uuid,date) owner to juntia_writer;
revoke all on function juntia_private.link_goal_to_account(text,uuid,uuid,integer),
 juntia_private.unlink_goal_from_account(text,uuid,integer),
 juntia_private.declare_essential_expense(text,text,text,uuid,date) from public,anon,authenticated;
grant execute on function juntia_private.link_goal_to_account(text,uuid,uuid,integer),
 juntia_private.unlink_goal_from_account(text,uuid,integer),
 juntia_private.declare_essential_expense(text,text,text,uuid,date) to authenticated;

-- Los envoltorios public (invoker). Son la API: todo lo que llega se trata como no validado.
create function public.link_goal_to_account(p_idempotency_key text,p_goal_id uuid,p_item_id uuid,p_expected_version integer default null) returns jsonb
language sql security invoker set search_path=''
return juntia_private.link_goal_to_account(p_idempotency_key,p_goal_id,p_item_id,p_expected_version);
create function public.unlink_goal_from_account(p_idempotency_key text,p_goal_id uuid,p_expected_version integer) returns jsonb
language sql security invoker set search_path=''
return juntia_private.unlink_goal_from_account(p_idempotency_key,p_goal_id,p_expected_version);
create function public.declare_essential_expense(p_idempotency_key text,p_context text,p_amount_minor text,
 p_expected_current_id uuid default null,p_declared_on date default null) returns jsonb
language sql security invoker set search_path=''
return juntia_private.declare_essential_expense(p_idempotency_key,p_context,p_amount_minor,p_expected_current_id,p_declared_on);
revoke all on function public.link_goal_to_account(text,uuid,uuid,integer),
 public.unlink_goal_from_account(text,uuid,integer),
 public.declare_essential_expense(text,text,text,uuid,date) from public,anon,authenticated;
grant execute on function public.link_goal_to_account(text,uuid,uuid,integer),
 public.unlink_goal_from_account(text,uuid,integer),
 public.declare_essential_expense(text,text,text,uuid,date) to authenticated;

revoke create on schema juntia_private from juntia_writer;

-- =====================================================================================================================
-- Parte 3 · La lectura (data-model, «Lecturas»; F188-01). Invoker: lee con la RLS de quien llama.
-- =====================================================================================================================
-- Los errores de la lectura, con una lista cerrada (como net_worth_read_raise de la 010).
create function juntia_private.cash_flow_read_raise(p_code text,p_message text,p_detail text) returns jsonb
language plpgsql volatile security invoker set search_path='' as $$
begin
 if not coalesce((p_code,p_message) in (('JT001','notAuthenticated'),('JT904','cashFlowInvalid')),false) then
  raise exception using errcode='22023',message='cashFlowRaiseNotAllowed';
 end if;
 if p_detail is null then raise exception using errcode=p_code,message=p_message;
 else raise exception using errcode=p_code,message=p_message,detail=p_detail;
 end if;
end $$;
revoke all on function juntia_private.cash_flow_read_raise(text,text,text) from public,anon,authenticated;
grant execute on function juntia_private.cash_flow_read_raise(text,text,text) to authenticated;

-- Una instancia de la 007, tal como la devuelve recurring_occurrences_between, con los campos que usa el dominio.
create function juntia_private.cash_flow_occurrence_json(p_rule_id uuid,p_kind text,p_context text,p_position integer,p_planned date,
 p_version integer,p_state text,p_count integer,p_name text,p_amount_kind text,p_amount text,p_min text,p_max text,p_certainty text,p_goal uuid) returns jsonb
language sql immutable security invoker set search_path=''
return jsonb_build_object('rule_id',p_rule_id,'kind',p_kind,'context',p_context,'position',p_position,'planned_date',p_planned,
 'version_no',p_version,'state',p_state,'occurrence_count',p_count,'name',p_name,'amount_kind',p_amount_kind,'amount_minor',p_amount,
 'amount_min_minor',p_min,'amount_max_minor',p_max,'certainty',p_certainty,'goal_id',p_goal);
revoke all on function juntia_private.cash_flow_occurrence_json(uuid,text,text,integer,date,integer,text,integer,text,text,text,text,text,text,uuid)
 from public,anon;
grant execute on function juntia_private.cash_flow_occurrence_json(uuid,text,text,integer,date,integer,text,integer,text,text,text,text,text,text,uuid)
 to authenticated;

-- La lectura de un mes (FR-010 a FR-064). p_month: el primer día del mes. Un contexto que no es me ni us, o us sin pareja
-- activa, da el mismo error (FR-070). En una SOLA sentencia (la última del cuerpo): un único today, las instancias del
-- mes (en me, también las de Nosotros, para «tu parte»), los datos de la versión EXACTA de cada instancia y de cada
-- compromiso (rule_id + version_no, con la RLS de la regla), los créditos (credits_screen), las cuentas
-- (net_worth_screen), las metas con su ledger, los vínculos meta–cuenta, la declaración vigente del gasto esencial y los
-- movimientos reales del mes, con el vínculo de cada uno a la instancia que lo creó. Nada combinado con lo previsto.
-- Lo descriptivo que muestran los comps aprobados (decisión 42; F191-01 de la revisión del PR A) sale de las mismas tablas,
-- en la misma sentencia y con su RLS: el concepto, la categoría, quién pagó y el reparto de cada movimiento (también de los
-- de fecha futura); la frecuencia, el día y la categoría de cada versión; el nombre y el estado de cada meta, y el autor
-- de la declaración vigente (me/partner). Nada de eso es una cifra ni entra en un cálculo.
create function public.cash_flow_month(p_context text,p_month date) returns jsonb
language sql stable security invoker set search_path=''
begin atomic
 select juntia_private.cash_flow_read_raise('JT001','notAuthenticated',null) where (select auth.uid()) is null;
 select juntia_private.cash_flow_read_raise('JT904','cashFlowInvalid','context')
  where p_context is null or p_context not in ('me','us')
   or (p_context='us' and not exists(select 1 from juntia_data.group_members m join juntia_data.groups g on g.id=m.group_id
    where m.user_id=(select auth.uid()) and m.status='active' and g.status='active'));
 select juntia_private.cash_flow_read_raise('JT904','cashFlowInvalid','month')
  where p_month is null or p_month<>date_trunc('month',p_month)::date or p_month<'2000-01-01'::date
   or p_month>(date_trunc('month',(statement_timestamp() at time zone 'America/Bogota'))+interval '12 months')::date;
 with
 b as materialized (
  select (select auth.uid()) as uid,(statement_timestamp() at time zone 'America/Bogota')::date as today,p_month as m0,
   (p_month+interval '1 month'-interval '1 day')::date as m1),
 couple as materialized (
  select m.user_id,m.join_order,m.group_id from juntia_data.group_members m join juntia_data.groups g on g.id=m.group_id
  where m.status='active' and g.status='active' and juntia_private.is_couple_member(g.id)),
 occ as materialized (
  select o.* from public.recurring_occurrences_between(p_month,(p_month+interval '1 month'-interval '1 day')::date,
   case when p_context='me' then 'any' else 'us' end) o),
 com_rules as materialized (
  select r.id,r.kind,r.unit,r.end_date,r.occurrence_count,case when r.group_id is null then 'me' else 'us' end as context
  from juntia_data.recurring_rules r
  where r.kind='expense' and r.unit<>'once' and r.lifecycle='open' and (r.end_date is not null or r.occurrence_count is not null)
   and ((p_context='me' and r.owner_user_id=(select auth.uid())) or (p_context='us' and r.group_id is not null))
   and not exists(select 1 from juntia_data.credits c where c.recurring_rule_id=r.id)),
 -- Lo que falta de cada compromiso con fin (C-15; R4): sus instancias leídas POR REGLA (p_rule_id siempre, de com_rules), con
 -- p_to igual a la fecha final si la hay y, con número de cuotas, sin tope de fecha: la proyección se detiene en la posición
 -- N. Solo salen las instancias sin resolver (pending y forecast) y, además, la ÚLTIMA de la proyección aunque esté resuelta
 -- (FR-018: la última es la de la 007; Flujo no la calcula). El nombre sale de la versión de esa última instancia (DB-B4).
 com_occ as materialized (
  select o.* from com_rules r
  cross join lateral public.recurring_occurrences_between(null,coalesce(r.end_date,'infinity'::date),r.context,r.id) o),
 com_last as materialized (
  select distinct on (o.rule_id) o.rule_id,o."position",o.name from com_occ o order by o.rule_id,o."position" desc),
 com as materialized (
  select r.*,l.name,
   (select coalesce(jsonb_agg(juntia_private.cash_flow_occurrence_json(o.rule_id,o.kind,o.context,o."position",o.planned_date,o.version_no,
     o.state,o.occurrence_count,o.name,o.amount_kind,o.amount_minor,o.amount_min_minor,o.amount_max_minor,o.certainty,o.goal_id)
     order by o."position"),'[]'::jsonb)
    from com_occ o where o.rule_id=r.id and (o.state in ('pending','forecast') or o."position"=l."position")) as occurrences
  from com_rules r join com_last l on l.rule_id=r.id),
 vkeys as (
  select o.rule_id,o.version_no from occ o
  union
  select (e->>'rule_id')::uuid,(e->>'version_no')::integer from com c cross join lateral jsonb_array_elements(c.occurrences) e),
 goals as materialized (
  select g.* from juntia_data.savings_goals g
  where (p_context='me' and (g.owner_user_id=(select auth.uid()) or g.group_id is not null)) or (p_context='us' and g.group_id is not null))
 select jsonb_build_object(
  'context',p_context,
  'month',to_char(p_month,'YYYY-MM'),
  'today',b.today,
  'members',(select coalesce(jsonb_agg(jsonb_build_object('person',case when c.user_id=b.uid then 'me' else 'partner' end,'join_order',c.join_order)
    order by c.join_order),'[]'::jsonb) from couple c),
  'movements',(select coalesce(jsonb_agg(jsonb_build_object('id',t.id,'type',t.type,'context',case when t.group_id is null then 'me' else 'us' end,
     'date',t.transaction_date,'amount_minor',t.amount_minor::text,'description',t.description,'category_id',t.category_id,
     'payer',case when t.payer_user_id is null then null when t.payer_user_id=b.uid then 'me' else 'partner' end,
     'split_mode',t.split_mode,
     'split_percents',case when t.split_percents is null then null else
      (select jsonb_agg(jsonb_build_object('person',case when c.user_id=b.uid then 'me' else 'partner' end,'percent',t.split_percents[c.join_order])
        order by c.join_order) from couple c where c.group_id=t.group_id) end,
     'viewer_share_minor',case when t.group_id is null then null
      else (select a.amount_minor::text from juntia_data.transaction_allocations a where a.transaction_id=t.id and a.user_id=b.uid) end,
     'occurrence',(select jsonb_build_object('rule_id',o.rule_id,'position',o."position",'occurrence_count',r.occurrence_count)
      from juntia_data.recurring_occurrence_links l join juntia_data.recurring_occurrences o on o.id=l.occurrence_id
      join juntia_data.recurring_rules r on r.id=o.rule_id where l.transaction_id=t.id and l.superseded_at is null))
    order by t.transaction_date,t.created_at,t.id),'[]'::jsonb)
   from juntia_data.transactions t
   where t.status='active' and t.transaction_date between b.m0 and b.m1
    and ((p_context='me' and (t.owner_user_id=b.uid or (t.group_id is not null and t.type='expense')))
     or (p_context='us' and t.group_id is not null and t.type='expense'))),
  'occurrences',(select coalesce(jsonb_agg(juntia_private.cash_flow_occurrence_json(o.rule_id,o.kind,o.context,o."position",o.planned_date,
     o.version_no,o.state,o.occurrence_count,o.name,o.amount_kind,o.amount_minor,o.amount_min_minor,o.amount_max_minor,o.certainty,o.goal_id)
    order by o.planned_date,o.rule_id,o."position"),'[]'::jsonb) from occ o),
  'versions',(select coalesce(jsonb_agg(jsonb_build_object('rule_id',v.rule_id,'version_no',v.version_no,
     'payer',case when v.payer_user_id is null then null when v.payer_user_id=b.uid then 'me' else 'partner' end,
     'split_mode',v.split_mode,
     'split_percents',case when v.split_percents is null then null else
      (select jsonb_agg(jsonb_build_object('person',case when c.user_id=b.uid then 'me' else 'partner' end,'percent',v.split_percents[c.join_order])
        order by c.join_order) from couple c where c.group_id=r.group_id) end,
     'parts',case when v.parts is null then null else
      (select jsonb_object_agg(case when pk.key=b.uid::text then 'me' else 'partner' end,pk.value) from jsonb_each(v.parts) pk) end,
     'condition_text',v.condition_text,'category_id',v.category_id,'unit',r.unit,'interval',r."interval",
     'ref_day',v.ref_day,'weekday',v.weekday,'semimonth_days',to_jsonb(v.semimonth_days))
    order by v.rule_id,v.version_no),'[]'::jsonb)
   from vkeys k join juntia_data.recurring_rule_versions v on v.rule_id=k.rule_id and v.version_no=k.version_no
   join juntia_data.recurring_rules r on r.id=v.rule_id),
  'commitments',(select coalesce(jsonb_agg(jsonb_build_object('rule_id',c.id,'name',c.name,'kind',c.kind,'context',c.context,'unit',c.unit,
     'end_date',c.end_date,'occurrence_count',c.occurrence_count,'occurrences',c.occurrences) order by c.id),'[]'::jsonb) from com c),
  'credits',public.credits_screen(p_context),
  'net_worth',public.net_worth_screen(p_context),
  'goals',(select coalesce(jsonb_agg(jsonb_build_object('id',g.id,'context',case when g.group_id is null then 'me' else 'us' end,
     'name',g.name,'goal_type',g.goal_type,'status',g.status,
     'entries',(select coalesce(jsonb_agg(jsonb_build_object('id',e.id,'kind',e.kind,
        'member',case when e.member_user_id is null then null when e.member_user_id=b.uid then 'me' else 'partner' end,
        'amount_minor',e.amount_minor::text,'entry_date',e.entry_date,'voids_entry_id',e.voids_entry_id)
       order by e.created_at,e.id),'[]'::jsonb) from juntia_data.goal_ledger_entries e where e.goal_id=g.id))
    order by g.created_at,g.id),'[]'::jsonb) from goals g),
  'links',(select coalesce(jsonb_agg(jsonb_build_object('goal_id',l.goal_id,'item_id',l.item_id,'version',l.version) order by l.goal_id),'[]'::jsonb)
   from juntia_data.goal_account_links l join goals g on g.id=l.goal_id),
  'essential',(select coalesce(jsonb_agg(jsonb_build_object('id',d.id,'context',p_context,'amount_minor',d.amount_minor::text,
     'declared_on',d.declared_on,'author',case when d.author_user_id=b.uid then 'me' else 'partner' end,
     'created_at',to_char(d.created_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'))),'[]'::jsonb)
   from (select x.* from juntia_data.essential_expense_declarations x
    where (p_context='me' and x.owner_user_id=b.uid) or (p_context='us' and x.group_id is not null)
    order by x.declared_on desc,x.created_at desc,x.id desc limit 1) d))
 from b;
end;
revoke all on function public.cash_flow_month(text,date) from public,anon;
grant execute on function public.cash_flow_month(text,date) to authenticated;

-- La exportación (FR-096): los vínculos meta–cuenta y el historial completo de declaraciones del gasto esencial que la RLS
-- deja leer a quien exporta (lo propio y lo de Nosotros, nunca lo privado del otro). Personas como me/partner. Los ids y
-- la versión del vínculo solo sirven para enlazar en src/lib/db/export.ts y para la validación previa de las escrituras
-- de src/lib/db/cash-flow.ts (TS-M2 del #191: una lectura mínima); no salen al archivo.
create function public.cash_flow_export() returns jsonb
language sql stable security invoker set search_path=''
begin atomic
 select juntia_private.cash_flow_read_raise('JT001','notAuthenticated',null) where (select auth.uid()) is null;
 select jsonb_build_object(
  'links',(select coalesce(jsonb_agg(jsonb_build_object('goal_id',l.goal_id,'item_id',l.item_id,'version',l.version,
     'created_at',to_char(l.created_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
     'updated_at',to_char(l.updated_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')) order by l.created_at,l.goal_id),'[]'::jsonb)
   from juntia_data.goal_account_links l),
  'essential',(select coalesce(jsonb_agg(jsonb_build_object('id',d.id,'context',case when d.group_id is null then 'me' else 'us' end,
     'amount_minor',d.amount_minor::text,'declared_on',d.declared_on,
     'author',case when d.author_user_id=(select auth.uid()) then 'me' else 'partner' end,
     'created_at',to_char(d.created_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'))
    order by d.declared_on,d.created_at,d.id),'[]'::jsonb)
   from juntia_data.essential_expense_declarations d));
end;
revoke all on function public.cash_flow_export() from public,anon;
grant execute on function public.cash_flow_export() to authenticated;
