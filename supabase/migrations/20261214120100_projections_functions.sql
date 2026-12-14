-- 012 · Proyecciones y escenarios · migración 2 de 2 (PR A, T009). ADR-025; data-model.md, «Lecturas» y «Escrituras».
-- Solo funciones nuevas (create function): NO redefine ninguna de la 007 a la 011.
-- Parte 1: la base común (importes, fechas y ajustes de la frontera).
-- Parte 2: las cuatro escrituras (juntia_private.*, definer de juntia_writer, sin BYPASSRLS ni service_role) y sus
--          envoltorios public (invoker). Orden en cada una: 1. idempotencia (begin_write), antes de cualquier validación;
--          2. bloqueo y versión esperada o declaración vigente vista; 3. validación; 4. escritura; 5. auditoría y cierre
--          de la idempotencia (finish_write). Ninguna escribe en tablas de otras specs (FR-001, FR-090).
-- Parte 3: las lecturas projection_inputs y projection_export (invoker, con la RLS de quien llama). La primera compone en
--          UNA sola sentencia, con un único today, recurring_occurrences_between (una vez para el horizonte y, para lo que
--          queda después, por regla), credits_screen y net_worth_screen. La base NO calcula cifras proyectadas: las
--          calcula el dominio (src/domain/projections/).
-- Importes: minor en las tablas y como TEXTO en las fronteras; nunca `number` en el camino del dinero.
--
-- Errores (lista cerrada, src/lib/db/errors.ts): JT921 escenario no encontrado (también uno ajeno), JT922 conflicto de
-- versión (detail: la versión vigente; 0 si no hay fila), JT923 entrada no válida (detail: el campo o el id del ajuste),
-- JT924 la declaración vigente cambió (detail: su id; vacío si no hay), JT925 referencia no encontrada (también una ajena
-- o de otro contexto; detail: el id del ajuste), JT926 ya hay 10 escenarios, JT927 ya hay un escenario con ese nombre,
-- JT928 dos ajustes sobre lo mismo (detail: el id del ajuste), JT929 esa recurrencia o ese bien no admite la marca.

grant create on schema juntia_private to juntia_writer;

-- =====================================================================================================================
-- Parte 1 · Base común.
-- =====================================================================================================================
-- Un importe de la frontera: nulo o texto de dígitos. El signo, los múltiplos de 100 y los topes los ponen los check.
create function juntia_private.projection_minor(p_value text,p_field text) returns bigint
language plpgsql immutable security invoker set search_path='' as $$
begin
 if p_value is null then return null; end if;
 if p_value !~ '^[0-9]{1,14}$' then raise exception using errcode='JT923',message='projectionInvalid',detail=p_field; end if;
 return p_value::bigint;
end $$;

-- Una fecha de la frontera: solo 'YYYY-MM-DD' (ni «today» ni «infinity»).
create function juntia_private.projection_day(p_value text,p_field text) returns date
language plpgsql immutable security invoker set search_path='' as $$
begin
 if p_value is null then return null; end if;
 if p_value !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then raise exception using errcode='JT923',message='projectionInvalid',detail=p_field; end if;
 return p_value::date;
exception when datetime_field_overflow or invalid_datetime_format then
 raise exception using errcode='JT923',message='projectionInvalid',detail=p_field;
end $$;

-- Un ajuste de la frontera como fila, sin autoría. Un tipo de dato imposible es «entrada no válida» con el id del ajuste.
create function juntia_private.projection_adjustment_row(p_scenario uuid,e jsonb) returns juntia_data.projection_adjustments
language plpgsql stable security invoker set search_path='' as $$
declare a juntia_data.projection_adjustments; f text:=coalesce(e->>'id','adjustments');
begin
 a.scenario_id:=p_scenario;
 a.id:=(e->>'id')::uuid;
 a.position:=(e->>'position')::smallint;
 a.kind:=e->>'kind';
 a.label:=btrim(e->>'label');
 a.rule_id:=(e->>'rule_id')::uuid;
 a.credit_id:=(e->>'credit_id')::uuid;
 a.goal_id:=(e->>'goal_id')::uuid;
 a.item_id:=(e->>'item_id')::uuid;
 a.amount_minor:=juntia_private.projection_minor(e->>'amount_minor',f);
 a.amount_min_minor:=juntia_private.projection_minor(e->>'amount_min_minor',f);
 a.amount_max_minor:=juntia_private.projection_minor(e->>'amount_max_minor',f);
 a.other_expenses_kind:=e->>'other_expenses_kind';
 a.include_partner_share:=(e->>'include_partner_share')::boolean;
 a.goal_target_minor:=juntia_private.projection_minor(e->>'goal_target_minor',f);
 a.starts_on:=juntia_private.projection_day(e->>'starts_on',f);
 a.ends_on:=juntia_private.projection_day(e->>'ends_on',f);
 a.installments:=(e->>'installments')::smallint;
 a.frequency:=e->>'frequency';
 a.credit_mode:=e->>'credit_mode';
 a.rate_ea_millionths:=(e->>'rate_ea_millionths')::integer;
 a.share_first_member_bp:=(e->>'share_first_member_bp')::integer;
 return a;
exception when invalid_text_representation or numeric_value_out_of_range then
 raise exception using errcode='JT923',message='projectionInvalid',detail=f;
end $$;

-- Un ajuste guardado, hacia fuera: importes como texto y sin autoría.
create function juntia_private.projection_adjustment_json(a juntia_data.projection_adjustments) returns jsonb
language sql immutable security invoker set search_path=''
return jsonb_build_object('id',a.id,'position',a.position,'kind',a.kind,'label',a.label,'rule_id',a.rule_id,'credit_id',a.credit_id,
 'goal_id',a.goal_id,'item_id',a.item_id,'amount_minor',a.amount_minor::text,'amount_min_minor',a.amount_min_minor::text,
 'amount_max_minor',a.amount_max_minor::text,'other_expenses_kind',a.other_expenses_kind,'include_partner_share',a.include_partner_share,
 'goal_target_minor',a.goal_target_minor::text,'starts_on',a.starts_on,'ends_on',a.ends_on,'installments',a.installments,
 'frequency',a.frequency,'credit_mode',a.credit_mode,'rate_ea_millionths',a.rate_ea_millionths,'share_first_member_bp',a.share_first_member_bp);

revoke all on function juntia_private.projection_minor(text,text),juntia_private.projection_day(text,text),
 juntia_private.projection_adjustment_row(uuid,jsonb),juntia_private.projection_adjustment_json(juntia_data.projection_adjustments)
 from public,anon,authenticated;
grant execute on function juntia_private.projection_minor(text,text),juntia_private.projection_day(text,text),
 juntia_private.projection_adjustment_row(uuid,jsonb) to juntia_writer;
grant execute on function juntia_private.projection_adjustment_json(juntia_data.projection_adjustments) to authenticated;

-- =====================================================================================================================
-- Parte 2 · Las cuatro escrituras.
-- =====================================================================================================================
-- Declarar los supuestos de la base (FR-012, FR-020, FR-068, FR-082): una fila nueva con la fecha del servidor. Exige la
-- declaración vigente que la persona vio (nula = «ninguna»). El bloqueo consultivo por contexto cubre el caso sin filas.
create function juntia_private.projection_declare_base_assumptions(p_idempotency_key text,p_context text,p_expected_current_id uuid,
 p_start_groups text[],p_other_expenses_kind text,p_other_expenses_minor text,p_other_expenses_min_minor text,
 p_other_expenses_max_minor text,p_include_partner_share boolean,p_default_horizon_months integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 v_uid uuid:=juntia_private.current_uid(); v_saved jsonb; v_gid uuid; v_current uuid; v_id uuid:=gen_random_uuid(); v_day date; n integer;
begin
 v_saved:=juntia_private.begin_write('projection_declare_base_assumptions',p_idempotency_key,jsonb_build_object('context',p_context,
  'expected_current_id',p_expected_current_id,'start_groups',to_jsonb(p_start_groups),'other_expenses_kind',p_other_expenses_kind,
  'other_expenses_minor',p_other_expenses_minor,'other_expenses_min_minor',p_other_expenses_min_minor,
  'other_expenses_max_minor',p_other_expenses_max_minor,'include_partner_share',p_include_partner_share,
  'default_horizon_months',p_default_horizon_months));
 if v_saved is not null then return v_saved||jsonb_build_object('status','completed'); end if;
 if p_context is null or p_context not in ('me','us') then raise exception using errcode='JT923',message='projectionInvalid',detail='context'; end if;
 if p_context='us' then v_gid:=juntia_private.lock_active_couple(); end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('juntia.projection_assumptions:'||coalesce(v_gid,v_uid)::text,0));
 select d.id into v_current from juntia_data.projection_base_assumptions d
  where (v_gid is null and d.owner_user_id=v_uid) or (v_gid is not null and d.group_id=v_gid)
  order by d.declared_on desc,d.created_at desc,d.id desc limit 1;
 if v_current is distinct from p_expected_current_id then
  raise exception using errcode='JT924',message='projectionAssumptionsConflict',detail=coalesce(v_current::text,'');
 end if;
 if p_default_horizon_months is null or p_default_horizon_months not between 1 and 60 then
  raise exception using errcode='JT923',message='projectionInvalid',detail='defaultHorizonMonths';
 end if;
 begin
  insert into juntia_data.projection_base_assumptions(id,owner_user_id,group_id,start_groups,other_expenses_kind,other_expenses_minor,
    other_expenses_min_minor,other_expenses_max_minor,include_partner_share,default_horizon_months,declared_on,author_user_id,created_at)
   values(v_id,case when v_gid is null then v_uid end,v_gid,p_start_groups,p_other_expenses_kind,
    juntia_private.projection_minor(p_other_expenses_minor,'otherExpenses'),
    juntia_private.projection_minor(p_other_expenses_min_minor,'otherExpenses'),
    juntia_private.projection_minor(p_other_expenses_max_minor,'otherExpenses'),
    p_include_partner_share,p_default_horizon_months,(statement_timestamp() at time zone 'America/Bogota')::date,v_uid,clock_timestamp())
   returning declared_on into v_day;
  get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 exception when check_violation or not_null_violation then
  raise exception using errcode='JT923',message='projectionInvalid',detail='assumptions';
 end;
 insert into juntia_data.audit_events(actor_user_id,entity_type,entity_id,action,"after",visible_to_user_id)
  values(v_uid,'projection_assumption',v_id,'create',jsonb_build_object('context',p_context,'declared_on',v_day,'previous_id',v_current),
   case when v_gid is null then v_uid end);
 get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 return juntia_private.finish_write('projection_declare_base_assumptions',p_idempotency_key,
  jsonb_build_object('status','ok','assumption_id',v_id,'context',p_context,'declared_on',v_day));
end $$;

-- Marcar una recurrencia como pago de un bien, cambiar el bien o quitar la marca (item nulo) (C-10; FR-041). Bloquea la
-- regla, así dos escrituras sobre ella se serializan aunque todavía no haya fila. Versión esperada nula = «no había marca».
create function juntia_private.projection_set_asset_mark(p_idempotency_key text,p_rule_id uuid,p_item_id uuid,p_expected_version integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 v_uid uuid:=juntia_private.current_uid(); v_saved jsonb; r juntia_data.recurring_rules; m juntia_data.projection_asset_payment_marks;
 v_version integer; v_id uuid; n integer; v_now timestamptz:=clock_timestamp();
begin
 v_saved:=juntia_private.begin_write('projection_set_asset_mark',p_idempotency_key,
  jsonb_build_object('rule_id',p_rule_id,'item_id',p_item_id,'expected_version',p_expected_version));
 if v_saved is not null then return v_saved||jsonb_build_object('status','completed'); end if;
 select * into r from juntia_data.recurring_rules x where x.id=p_rule_id for update;
 if not found then raise exception using errcode='JT925',message='projectionReferenceNotFound'; end if;
 select * into m from juntia_data.projection_asset_payment_marks x where x.rule_id=r.id for update;
 if (p_expected_version is null and m.id is not null)
  or (p_expected_version is not null and (m.id is null or m.version<>p_expected_version)) then
  raise exception using errcode='JT922',message='projectionVersionConflict',detail=coalesce(m.version,0)::text;
 end if;
 if p_item_id is null and (m.id is null or m.item_id is null) then
  raise exception using errcode='JT923',message='projectionInvalid',detail='item';
 end if;
 -- El bien queda con FOR KEY SHARE: no se marca mientras otra transacción lo archiva.
 if p_item_id is not null then
  perform 1 from juntia_data.net_worth_items i where i.id=p_item_id for key share;
  if not found then raise exception using errcode='JT925',message='projectionReferenceNotFound'; end if;
 end if;
 if m.id is null then
  v_id:=gen_random_uuid(); v_version:=1;
  insert into juntia_data.projection_asset_payment_marks(id,rule_id,item_id,owner_user_id,group_id,version,created_by,created_at,updated_by,updated_at)
   values(v_id,r.id,p_item_id,r.owner_user_id,r.group_id,1,v_uid,v_now,v_uid,v_now);
 else
  v_id:=m.id; v_version:=m.version+1;
  update juntia_data.projection_asset_payment_marks set item_id=p_item_id,version=v_version,updated_by=v_uid,updated_at=v_now where id=m.id;
 end if;
 get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 insert into juntia_data.audit_events(actor_user_id,entity_type,entity_id,action,"before","after",visible_to_user_id)
  values(v_uid,'projection_asset_mark',v_id,case when p_item_id is null then 'unlink' else 'link' end,
   case when m.id is null then null else jsonb_build_object('item_id',m.item_id,'version',m.version) end,
   jsonb_build_object('rule_id',r.id,'item_id',p_item_id,'version',v_version),r.owner_user_id);
 get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 return juntia_private.finish_write('projection_set_asset_mark',p_idempotency_key,
  jsonb_build_object('status','ok','rule_id',r.id,'item_id',p_item_id,'version',v_version));
end $$;

-- Crear un escenario o reemplazarlo con su lista entera de ajustes (C-13; FR-060 a FR-069). Los ajustes que no vienen se
-- borran; los cambiados se borran y se vuelven a insertar (el trigger los valida); los iguales solo pueden cambiar de
-- posición y no se revalidan. Tope de 10 bajo el bloqueo consultivo del contexto.
create function juntia_private.projection_save_scenario(p_idempotency_key text,p_context text,p_name text,p_horizon_months integer,
 p_adjustments jsonb,p_scenario_id uuid,p_expected_version integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 v_uid uuid:=juntia_private.current_uid(); v_saved jsonb; v_gid uuid; s juntia_data.projection_scenarios; v_id uuid; v_version integer;
 v_name text:=btrim(p_name); n integer; v_now timestamptz:=clock_timestamp(); e jsonb; a juntia_data.projection_adjustments;
 v_rows jsonb:='[]'; v_ids uuid[]:='{}'; v_positions smallint[]:='{}';
begin
 v_saved:=juntia_private.begin_write('projection_save_scenario',p_idempotency_key,jsonb_build_object('context',p_context,'name',p_name,
  'horizon_months',p_horizon_months,'adjustments',p_adjustments,'scenario_id',p_scenario_id,'expected_version',p_expected_version));
 if v_saved is not null then return v_saved||jsonb_build_object('status','completed'); end if;
 -- 2. Contexto, bloqueo y versión.
 if p_context is null or p_context not in ('me','us') then raise exception using errcode='JT923',message='projectionInvalid',detail='context'; end if;
 if p_context='us' then v_gid:=juntia_private.lock_active_couple(); end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('juntia.projection_scenarios:'||coalesce(v_gid,v_uid)::text,0));
 if p_scenario_id is null then
  if p_expected_version is not null then raise exception using errcode='JT923',message='projectionInvalid',detail='expectedVersion'; end if;
  v_id:=gen_random_uuid(); v_version:=1;
 else
  select * into s from juntia_data.projection_scenarios x where x.id=p_scenario_id
   and ((v_gid is null and x.owner_user_id=v_uid) or (v_gid is not null and x.group_id=v_gid)) for update;
  if not found then raise exception using errcode='JT921',message='projectionScenarioNotFound'; end if;
  if s.version is distinct from p_expected_version then
   raise exception using errcode='JT922',message='projectionVersionConflict',detail=s.version::text;
  end if;
  v_id:=s.id; v_version:=s.version+1;
 end if;
 -- 3. Validación.
 if v_name is null or char_length(v_name) not between 1 and 60 then raise exception using errcode='JT923',message='projectionInvalid',detail='name'; end if;
 if p_horizon_months is null or p_horizon_months not between 1 and 60 then
  raise exception using errcode='JT923',message='projectionInvalid',detail='horizonMonths';
 end if;
 if p_scenario_id is null and (select count(*) from juntia_data.projection_scenarios x
   where (v_gid is null and x.owner_user_id=v_uid) or (v_gid is not null and x.group_id=v_gid))>=10 then
  raise exception using errcode='JT926',message='projectionScenarioLimit';
 end if;
 if p_adjustments is null or jsonb_typeof(p_adjustments)<>'array' or jsonb_array_length(p_adjustments)>30 then
  raise exception using errcode='JT923',message='projectionInvalid',detail='adjustments';
 end if;
 for e in select x.value from jsonb_array_elements(p_adjustments) x loop
  a:=juntia_private.projection_adjustment_row(v_id,e);
  if a.id is null or a.id=any(v_ids) or a.position is null or a.position=any(v_positions) then
   raise exception using errcode='JT923',message='projectionInvalid',detail='adjustments';
  end if;
  v_ids:=v_ids||a.id; v_positions:=v_positions||a.position;
  v_rows:=v_rows||jsonb_build_array(to_jsonb(a));
 end loop;
 -- 4. Escritura.
 begin
  if p_scenario_id is null then
   insert into juntia_data.projection_scenarios(id,owner_user_id,group_id,name,horizon_months,version,created_by,created_at,updated_by,updated_at)
    values(v_id,case when v_gid is null then v_uid end,v_gid,v_name,p_horizon_months,1,v_uid,v_now,v_uid,v_now);
  else
   update juntia_data.projection_scenarios set name=v_name,horizon_months=p_horizon_months,version=v_version,updated_by=v_uid,updated_at=v_now
    where id=v_id;
  end if;
  get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 exception when unique_violation then
  raise exception using errcode='JT927',message='projectionNameTaken';
 end;
 delete from juntia_data.projection_adjustments x where x.scenario_id=v_id and not exists(
  select 1 from jsonb_populate_recordset(null::juntia_data.projection_adjustments,v_rows) i where i.id=x.id
   and (to_jsonb(i)-'position'-'created_by'-'created_at')=(to_jsonb(x)-'position'-'created_by'-'created_at'));
 update juntia_data.projection_adjustments x set position=i.position
  from jsonb_populate_recordset(null::juntia_data.projection_adjustments,v_rows) i
  where x.scenario_id=v_id and i.id=x.id and i.position<>x.position;
 for a in select i.* from jsonb_populate_recordset(null::juntia_data.projection_adjustments,v_rows) i
   where not exists(select 1 from juntia_data.projection_adjustments x where x.scenario_id=v_id and x.id=i.id) order by i.position loop
  a.created_by:=v_uid; a.created_at:=v_now;
  begin
   insert into juntia_data.projection_adjustments values(a.*);
  exception when check_violation or not_null_violation or unique_violation then
   raise exception using errcode='JT923',message='projectionInvalid',detail=a.id::text;
  end;
 end loop;
 -- 5. Auditoría, sin el contenido.
 insert into juntia_data.audit_events(actor_user_id,entity_type,entity_id,action,"after",visible_to_user_id)
  values(v_uid,'projection_scenario',v_id,case when p_scenario_id is null then 'create' else 'update' end,
   jsonb_build_object('context',p_context,'version',v_version),case when v_gid is null then v_uid end);
 get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 return juntia_private.finish_write('projection_save_scenario',p_idempotency_key,
  jsonb_build_object('status','ok','scenario_id',v_id,'version',v_version));
end $$;

-- Borrar un escenario y sus ajustes (no son hechos financieros). Queda la auditoría, sin el contenido.
create function juntia_private.projection_delete_scenario(p_idempotency_key text,p_scenario_id uuid,p_expected_version integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=juntia_private.current_uid(); v_saved jsonb; s juntia_data.projection_scenarios; n integer;
begin
 v_saved:=juntia_private.begin_write('projection_delete_scenario',p_idempotency_key,
  jsonb_build_object('scenario_id',p_scenario_id,'expected_version',p_expected_version));
 if v_saved is not null then return v_saved||jsonb_build_object('status','completed'); end if;
 select * into s from juntia_data.projection_scenarios x where x.id=p_scenario_id for update;
 if not found then raise exception using errcode='JT921',message='projectionScenarioNotFound'; end if;
 if s.version is distinct from p_expected_version then
  raise exception using errcode='JT922',message='projectionVersionConflict',detail=s.version::text;
 end if;
 delete from juntia_data.projection_adjustments where scenario_id=s.id;
 delete from juntia_data.projection_scenarios where id=s.id;
 get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 insert into juntia_data.audit_events(actor_user_id,entity_type,entity_id,action,"before",visible_to_user_id)
  values(v_uid,'projection_scenario',s.id,'delete',
   jsonb_build_object('context',case when s.group_id is null then 'me' else 'us' end,'version',s.version),s.owner_user_id);
 get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 return juntia_private.finish_write('projection_delete_scenario',p_idempotency_key,
  jsonb_build_object('status','ok','scenario_id',s.id));
end $$;

alter function juntia_private.projection_declare_base_assumptions(text,text,uuid,text[],text,text,text,text,boolean,integer) owner to juntia_writer;
alter function juntia_private.projection_set_asset_mark(text,uuid,uuid,integer) owner to juntia_writer;
alter function juntia_private.projection_save_scenario(text,text,text,integer,jsonb,uuid,integer) owner to juntia_writer;
alter function juntia_private.projection_delete_scenario(text,uuid,integer) owner to juntia_writer;
revoke all on function juntia_private.projection_declare_base_assumptions(text,text,uuid,text[],text,text,text,text,boolean,integer),
 juntia_private.projection_set_asset_mark(text,uuid,uuid,integer),
 juntia_private.projection_save_scenario(text,text,text,integer,jsonb,uuid,integer),
 juntia_private.projection_delete_scenario(text,uuid,integer) from public,anon,authenticated;
grant execute on function juntia_private.projection_declare_base_assumptions(text,text,uuid,text[],text,text,text,text,boolean,integer),
 juntia_private.projection_set_asset_mark(text,uuid,uuid,integer),
 juntia_private.projection_save_scenario(text,text,text,integer,jsonb,uuid,integer),
 juntia_private.projection_delete_scenario(text,uuid,integer) to authenticated;

-- Los envoltorios public (invoker). Son la API: todo lo que llega se trata como no validado.
create function public.projection_declare_base_assumptions(p_idempotency_key text,p_context text,p_other_expenses_kind text,
 p_default_horizon_months integer,p_expected_current_id uuid default null,p_start_groups text[] default null,
 p_include_partner_share boolean default null,p_other_expenses_minor text default null,p_other_expenses_min_minor text default null,
 p_other_expenses_max_minor text default null) returns jsonb
language sql security invoker set search_path=''
return juntia_private.projection_declare_base_assumptions(p_idempotency_key,p_context,p_expected_current_id,p_start_groups,
 p_other_expenses_kind,p_other_expenses_minor,p_other_expenses_min_minor,p_other_expenses_max_minor,p_include_partner_share,
 p_default_horizon_months);
create function public.projection_set_asset_mark(p_idempotency_key text,p_rule_id uuid,p_item_id uuid default null,
 p_expected_version integer default null) returns jsonb
language sql security invoker set search_path=''
return juntia_private.projection_set_asset_mark(p_idempotency_key,p_rule_id,p_item_id,p_expected_version);
create function public.projection_save_scenario(p_idempotency_key text,p_context text,p_name text,p_horizon_months integer,
 p_adjustments jsonb,p_scenario_id uuid default null,p_expected_version integer default null) returns jsonb
language sql security invoker set search_path=''
return juntia_private.projection_save_scenario(p_idempotency_key,p_context,p_name,p_horizon_months,p_adjustments,p_scenario_id,p_expected_version);
create function public.projection_delete_scenario(p_idempotency_key text,p_scenario_id uuid,p_expected_version integer) returns jsonb
language sql security invoker set search_path=''
return juntia_private.projection_delete_scenario(p_idempotency_key,p_scenario_id,p_expected_version);
revoke all on function public.projection_declare_base_assumptions(text,text,text,integer,uuid,text[],boolean,text,text,text),
 public.projection_set_asset_mark(text,uuid,uuid,integer),
 public.projection_save_scenario(text,text,text,integer,jsonb,uuid,integer),
 public.projection_delete_scenario(text,uuid,integer) from public,anon,authenticated;
grant execute on function public.projection_declare_base_assumptions(text,text,text,integer,uuid,text[],boolean,text,text,text),
 public.projection_set_asset_mark(text,uuid,uuid,integer),
 public.projection_save_scenario(text,text,text,integer,jsonb,uuid,integer),
 public.projection_delete_scenario(text,uuid,integer) to authenticated;

revoke create on schema juntia_private from juntia_writer;

-- =====================================================================================================================
-- Parte 3 · Las lecturas (data-model, «Lecturas»). Invoker: leen con la RLS de quien llama.
-- =====================================================================================================================
create function juntia_private.projection_read_raise(p_code text,p_message text,p_detail text) returns jsonb
language plpgsql volatile security invoker set search_path='' as $$
begin
 if not coalesce((p_code,p_message) in (('JT001','notAuthenticated'),('JT921','projectionScenarioNotFound'),('JT923','projectionInvalid')),false) then
  raise exception using errcode='22023',message='projectionRaiseNotAllowed';
 end if;
 if p_detail is null then raise exception using errcode=p_code,message=p_message;
 else raise exception using errcode=p_code,message=p_message,detail=p_detail;
 end if;
end $$;
revoke all on function juntia_private.projection_read_raise(text,text,text) from public,anon,authenticated;
grant execute on function juntia_private.projection_read_raise(text,text,text) to authenticated;

-- Las entradas de la proyección de un contexto. El horizonte efectivo se resuelve aquí, en la misma instantánea (R4):
-- p_horizon_months (1 a 60) o, si es nulo, el de los supuestos vigentes (12 sin declaración), recortado al del escenario
-- elegido más corto. Las instancias llegan hasta el cierre de ese horizonte y ni un día más. p_scenario_ids: ninguno, uno o dos escenarios del contexto, con sus ajustes. Un contexto que no es me ni us,
-- o us sin pareja activa, da el mismo error; un escenario ajeno, el mismo que uno inexistente. En una SOLA sentencia (la
-- última): un único today; las instancias desde el día 1 del mes en curso (todas, con su estado; en me, también las de
-- Nosotros); la versión EXACTA de cada una; lo que queda de cada regla con fin, por regla; créditos, patrimonio, metas,
-- supuestos vigentes, marcas y escenarios. En us, nada privado entra: la respuesta es la misma con y sin lo de cada uno.
create function public.projection_inputs(p_context text,p_horizon_months integer default null,p_scenario_ids uuid[] default null)
returns jsonb
language sql stable security invoker set search_path=''
begin atomic
 select juntia_private.projection_read_raise('JT001','notAuthenticated',null) where (select auth.uid()) is null;
 select juntia_private.projection_read_raise('JT923','projectionInvalid','context')
  where p_context is null or p_context not in ('me','us')
   or (p_context='us' and not exists(select 1 from juntia_data.group_members m join juntia_data.groups g on g.id=m.group_id
    where m.user_id=(select auth.uid()) and m.status='active' and g.status='active'));
 select juntia_private.projection_read_raise('JT923','projectionInvalid','horizonMonths')
  where p_horizon_months is not null and p_horizon_months not between 1 and 60;
 select juntia_private.projection_read_raise('JT923','projectionInvalid','scenarios')
  where p_scenario_ids is not null and (cardinality(p_scenario_ids)>2 or array_position(p_scenario_ids,null) is not null);
 select juntia_private.projection_read_raise('JT921','projectionScenarioNotFound',null)
  where exists(select 1 from unnest(p_scenario_ids) q(id) where not exists(select 1 from juntia_data.projection_scenarios s
   where s.id=q.id and ((p_context='me' and s.owner_user_id=(select auth.uid())) or (p_context='us' and s.group_id is not null))));
 with
 b as materialized (
  select (select auth.uid()) as uid,(statement_timestamp() at time zone 'America/Bogota')::date as today),
 couple as materialized (
  select m.user_id,m.join_order,m.group_id from juntia_data.group_members m join juntia_data.groups g on g.id=m.group_id
  where m.status='active' and g.status='active' and juntia_private.is_couple_member(g.id)),
 current_assumption as materialized (
  select d.* from juntia_data.projection_base_assumptions d
  where (p_context='me' and d.owner_user_id=(select auth.uid())) or (p_context='us' and d.group_id is not null)
  order by d.declared_on desc,d.created_at desc,d.id desc limit 1),
 -- least ignora los nulos: sin escenarios elegidos manda lo pedido o lo declarado.
 horizon as materialized (
  select least(coalesce(p_horizon_months,(select d.default_horizon_months from current_assumption d),12),
   (select min(s.horizon_months) from juntia_data.projection_scenarios s where s.id=any(p_scenario_ids))) as months),
 occ as materialized (
  select o.* from horizon h
  cross join lateral public.recurring_occurrences_between(date_trunc('month',(statement_timestamp() at time zone 'America/Bogota'))::date,
   (date_trunc('month',(statement_timestamp() at time zone 'America/Bogota'))+make_interval(months=>h.months+1)-interval '1 day')::date,
   case when p_context='me' then 'any' else 'us' end) o),
 com_rules as materialized (
  select r.id,r.kind,r.unit,r.end_date,r.occurrence_count,case when r.group_id is null then 'me' else 'us' end as context
  from juntia_data.recurring_rules r
  where r.unit<>'once' and r.lifecycle='open' and (r.end_date is not null or r.occurrence_count is not null)
   and ((p_context='me' and r.owner_user_id=(select auth.uid())) or (p_context='us' and r.group_id is not null))
   and not exists(select 1 from juntia_data.credits c where c.recurring_rule_id=r.id)),
 com_occ as materialized (
  select o.* from com_rules r
  cross join lateral public.recurring_occurrences_between(null,coalesce(r.end_date,'infinity'::date),r.context,r.id) o
  where o.state in ('pending','forecast')),
 com as materialized (
  select r.*,l.name,
   (select jsonb_agg(juntia_private.cash_flow_occurrence_json(o.rule_id,o.kind,o.context,o."position",o.planned_date,o.version_no,
     o.state,o.occurrence_count,o.name,o.amount_kind,o.amount_minor,o.amount_min_minor,o.amount_max_minor,o.certainty,o.goal_id)
     order by o."position") from com_occ o where o.rule_id=r.id) as occurrences
  from com_rules r
  join (select distinct on (o.rule_id) o.rule_id,o.name from com_occ o order by o.rule_id,o."position" desc) l on l.rule_id=r.id),
 vkeys as (
  select o.rule_id,o.version_no from occ o
  union
  select o.rule_id,o.version_no from com_occ o),
 goals as materialized (
  select g.* from juntia_data.savings_goals g
  where g.status<>'archived'
   and ((p_context='me' and (g.owner_user_id=(select auth.uid()) or g.group_id is not null)) or (p_context='us' and g.group_id is not null)))
 select jsonb_build_object(
  'context',p_context,
  'today',b.today,
  'horizon_months',(select h.months from horizon h),
  'members',(select coalesce(jsonb_agg(jsonb_build_object('person',case when c.user_id=b.uid then 'me' else 'partner' end,'join_order',c.join_order)
    order by c.join_order),'[]'::jsonb) from couple c),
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
  'credit_links',(select coalesce(jsonb_agg(jsonb_build_object('credit_id',c.id,'rule_id',c.recurring_rule_id) order by c.id),'[]'::jsonb)
   from juntia_data.credits c where c.recurring_rule_id is not null and (p_context='me' or c.group_id is not null)),
  'net_worth',public.net_worth_screen(p_context),
  'goals',(select coalesce(jsonb_agg(jsonb_build_object('id',g.id,'context',case when g.group_id is null then 'me' else 'us' end,
     'name',g.name,'goal_type',g.goal_type,'status',g.status,'target_minor',g.target_minor::text,
     'entries',(select coalesce(jsonb_agg(jsonb_build_object('id',e.id,'kind',e.kind,
        'member',case when e.member_user_id is null then null when e.member_user_id=b.uid then 'me' else 'partner' end,
        'amount_minor',e.amount_minor::text,'entry_date',e.entry_date,'voids_entry_id',e.voids_entry_id)
       order by e.created_at,e.id),'[]'::jsonb) from juntia_data.goal_ledger_entries e where e.goal_id=g.id))
    order by g.created_at,g.id),'[]'::jsonb) from goals g),
  'assumptions',(select jsonb_build_object('id',d.id,'start_groups',to_jsonb(d.start_groups),'other_expenses_kind',d.other_expenses_kind,
     'other_expenses_minor',d.other_expenses_minor::text,'other_expenses_min_minor',d.other_expenses_min_minor::text,
     'other_expenses_max_minor',d.other_expenses_max_minor::text,'include_partner_share',d.include_partner_share,
     'default_horizon_months',d.default_horizon_months,'declared_on',d.declared_on,
     'author',case when d.author_user_id=b.uid then 'me' else 'partner' end)
   from current_assumption d),
  'marks',(select coalesce(jsonb_agg(jsonb_build_object('rule_id',m.rule_id,'item_id',m.item_id,'version',m.version,
     'context',case when m.group_id is null then 'me' else 'us' end) order by m.rule_id),'[]'::jsonb)
   from juntia_data.projection_asset_payment_marks m where p_context='me' or m.group_id is not null),
  'scenarios',(select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'name',s.name,'horizon_months',s.horizon_months,'version',s.version)
     order by s.created_at,s.id),'[]'::jsonb)
   from juntia_data.projection_scenarios s where (p_context='me' and s.owner_user_id=b.uid) or (p_context='us' and s.group_id is not null)),
  'selected',(select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'name',s.name,'horizon_months',s.horizon_months,'version',s.version,
     'adjustments',(select coalesce(jsonb_agg(juntia_private.projection_adjustment_json(x) order by x.position),'[]'::jsonb)
       from juntia_data.projection_adjustments x where x.scenario_id=s.id))
     order by array_position(p_scenario_ids,s.id)),'[]'::jsonb)
   from juntia_data.projection_scenarios s where s.id=any(p_scenario_ids)))
 from b;
end;
revoke all on function public.projection_inputs(text,integer,uuid[]) from public,anon;
grant execute on function public.projection_inputs(text,integer,uuid[]) to authenticated;

-- La exportación (FR-084): la historia de supuestos, las marcas y los escenarios con sus ajustes que la RLS deja leer a
-- quien exporta (lo propio y lo de Nosotros, nunca lo privado del otro). Ninguna cifra calculada.
create function public.projection_export() returns jsonb
language sql stable security invoker set search_path=''
begin atomic
 select juntia_private.projection_read_raise('JT001','notAuthenticated',null) where (select auth.uid()) is null;
 select jsonb_build_object(
  'assumptions',(select coalesce(jsonb_agg(jsonb_build_object('id',d.id,'context',case when d.group_id is null then 'me' else 'us' end,
     'start_groups',to_jsonb(d.start_groups),'other_expenses_kind',d.other_expenses_kind,'other_expenses_minor',d.other_expenses_minor::text,
     'other_expenses_min_minor',d.other_expenses_min_minor::text,'other_expenses_max_minor',d.other_expenses_max_minor::text,
     'include_partner_share',d.include_partner_share,'default_horizon_months',d.default_horizon_months,'declared_on',d.declared_on,
     'author',case when d.author_user_id=(select auth.uid()) then 'me' else 'partner' end)
    order by d.declared_on,d.created_at,d.id),'[]'::jsonb) from juntia_data.projection_base_assumptions d),
  'marks',(select coalesce(jsonb_agg(jsonb_build_object('rule_id',m.rule_id,'item_id',m.item_id,'version',m.version,
     'context',case when m.group_id is null then 'me' else 'us' end) order by m.created_at,m.id),'[]'::jsonb)
   from juntia_data.projection_asset_payment_marks m),
  'scenarios',(select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'context',case when s.group_id is null then 'me' else 'us' end,
     'name',s.name,'horizon_months',s.horizon_months,'version',s.version,
     'adjustments',(select coalesce(jsonb_agg(juntia_private.projection_adjustment_json(x) order by x.position),'[]'::jsonb)
       from juntia_data.projection_adjustments x where x.scenario_id=s.id))
    order by s.created_at,s.id),'[]'::jsonb) from juntia_data.projection_scenarios s));
end;
revoke all on function public.projection_export() from public,anon;
grant execute on function public.projection_export() to authenticated;
