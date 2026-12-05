-- 007 · Recurrentes · reparación de A1 (F147-2): `split_percents` con valor JSON `null`.
--
-- Defecto (migración 3, 20261203120200_recurring_functions.sql, ya aplicada en producción y que no se edita):
-- create_recurring_rule y confirm_expense_occurrence extraen los porcentajes con jsonb_array_elements_text. Con la clave
-- ausente funciona; con un `null` de JSON falla con 22023 («cannot extract elements from a scalar») y la petición llega
-- al cliente como «unexpected», sin escribir nada. change_recurring_frequency llama a create_recurring_rule con
-- p_new_rule->'version' y hereda el defecto: se corrige al corregir la creación, sin redefinirla.
--
-- Qué cambia, y nada más (lo nuevo va marcado con «F147-2»; el resto se copia literal de la migración 3):
-- - create_recurring_rule: un `null` de JSON vale como la clave ausente (la versión nace sin porcentajes, que es lo
--   que la clave ausente ya hacía).
-- - confirm_expense_occurrence: en el borrador, la clave ausente sigue heredando los porcentajes de la versión y un
--   `null` de JSON deja el reparto sin porcentajes, igual que ya hace `parts` en la misma función. Heredar con `null`
--   no sería posible: un reparto a partes iguales o por importe exige porcentajes nulos (validate_shared_split, JT110),
--   así que un borrador que cambia de «porcentaje» a «partes iguales» necesita poder decir «sin porcentajes».
-- - Las dos rechazan antes de escribir, con JT407 recurrenceInvalid, un `split_percents` que no sea un arreglo ni
--   `null` (escalar, texto u objeto) o cuyos elementos no sean enteros de hasta tres cifras, en número o en texto. Antes,
--   en confirmar, esos formatos daban 22023 sin traducir; en crear ya daban JT407 por jsonb_populate_record. Los
--   porcentajes que no suman 100, que sobran o que faltan siguen siendo JT110 invalidSplit de validate_shared_split
--   (ADR-002), sin cambios.
-- - F149-1 (revisión de GPT, ronda 1): las tres extracciones usan array(… with ordinality … order by), no array_agg.
--   array_agg convierte `[]` en null, así que crear validaba como «sin porcentajes» una versión que jsonb_populate_record
--   guardaba con un arreglo vacío. Ahora `[]` llega como arreglo vacío y validate_shared_split lo rechaza con JT110 en
--   cualquier modo (en «porcentaje» por longitud; en «partes iguales» o «por importe», porque no admite porcentajes).
--   update_recurring_rule no se redefine: lee los porcentajes con jsonb_populate_record en una columna tipada y no
--   tiene el defecto 22023.
--
-- Qué se conserva: firmas, dueño (juntia_writer), `security definer`, `search_path=''`, grants y el inventario exacto de
-- `execute` (`create or replace` conserva el dueño y los permisos; ninguna firma cambia, así que 15a_recurring_tables no
-- cambia), la idempotencia (la huella de begin_write es la misma), los bloqueos de R16, la auditoría y la RLS. Las
-- comprobaciones nuevas no tienen bloque EXCEPTION (F141-27) y no leen el reloj. No redefine ninguna función de MVP-1 ni
-- de Planes (regla 7) ni las envolturas de public. No hace falta el permiso temporal de `create` en juntia_private: no
-- se transfiere la propiedad.

create or replace function juntia_private.create_recurring_rule(p_idempotency_key text,p_kind text,p_context text,p_goal_id uuid,p_unit text,
 p_interval integer,p_start_date text,p_day jsonb,p_end_date text,p_occurrence_count integer,p_version jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=juntia_private.current_uid(); a text:='create_recurring_rule'; saved jsonb; gid uuid; g juntia_data.savings_goals;
 r juntia_data.recurring_rules; v_start date; v_end date; v_origin date; v_probe_origin date; v_probe date; v_day jsonb; v_past integer;
 v_result jsonb; v_amount bigint;
begin
 saved:=juntia_private.begin_write(a,p_idempotency_key,jsonb_build_object('kind',p_kind,'context',p_context,'goal_id',p_goal_id,'unit',p_unit,
  'interval',p_interval,'start_date',p_start_date,'day',p_day,'end_date',p_end_date,'occurrence_count',p_occurrence_count,'version',p_version));
 if saved is not null then return saved; end if;
 if p_kind is null or p_kind not in ('expense','income','goal_contribution') or p_context is null or p_context not in ('me','us')
  or (p_context='us' and p_kind<>'expense') or (p_goal_id is null)<>(p_kind<>'goal_contribution')
  or p_unit is null or p_unit not in ('once','day','week','month','semimonth') or p_interval is null or p_interval<1
  or (p_unit in ('once','semimonth') and p_interval<>1) or p_version is null or jsonb_typeof(p_version)<>'object'
  or exists(select 1 from jsonb_object_keys(p_version) k where k not in ('name','amount_kind','amount_minor','amount_min_minor','amount_max_minor',
   'income_type','certainty','condition_text','category_id','payer_user_id','split_mode','split_percents','parts','responsible_user_id','funding_mode'))
  or (p_day is not null and jsonb_typeof(p_day)<>'object')
  -- F147-2: split_percents es un arreglo de enteros o null de JSON (que vale como la clave ausente).
  or jsonb_typeof(p_version->'split_percents') not in ('array','null')
  or exists(select 1 from jsonb_array_elements(case when jsonb_typeof(p_version->'split_percents')='array' then p_version->'split_percents' end) e
   where jsonb_typeof(e) not in ('number','string') or (e#>>'{}') !~ '^[0-9]{1,3}$')
  or (p_kind='expense' and not exists(select 1 from juntia_data.categories c where c.id=p_version->>'category_id' and c.kind='expense')) then
  raise exception using errcode='JT407',message='recurrenceInvalid';
 end if;
 begin
  if p_start_date !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or (p_end_date is not null and p_end_date !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$') then raise invalid_datetime_format; end if;
  v_start:=p_start_date::date; v_end:=p_end_date::date;
  v_day:=case p_unit
   when 'month' then jsonb_build_object('ref_day',(p_day->>'ref_day')::smallint)
   when 'week' then jsonb_build_object('weekday',(p_day->>'weekday')::smallint)
   when 'semimonth' then jsonb_build_object('semimonth_days',p_day->'semimonth_days')
   when 'once' then jsonb_build_object('once_date',v_start)
   else '{}'::jsonb end;
 exception when invalid_datetime_format or datetime_field_overflow or invalid_text_representation or numeric_value_out_of_range then
  raise exception using errcode='JT407',message='recurrenceInvalid';
 end;
 if v_start is null or (p_unit='month' and v_day->>'ref_day' is null) or (p_unit='week' and v_day->>'weekday' is null)
  or (p_unit='semimonth' and jsonb_typeof(v_day->'semimonth_days') is distinct from 'array') then
  raise exception using errcode='JT407',message='recurrenceInvalid';
 end if;
 -- R16: pareja → meta (aporte) → regla.
 if p_context='us' then gid:=juntia_private.lock_active_couple(); end if;
 if p_kind='goal_contribution' then
  g:=juntia_private.lock_planning_goal(p_goal_id);
  if g.status<>'active' then raise exception using errcode='JT202',message='goalNotOpen'; end if;
 end if;
 -- Origen (§3.1): el periodo de la primera fecha >= la inicial con el día elegido.
 if p_unit in ('day','once') then v_origin:=v_start;
 else
  v_probe_origin:=case p_unit
   when 'month' then make_date(extract(year from v_start)::integer,extract(month from v_start)::integer,1)
   when 'week' then v_start-(extract(isodow from v_start)::integer-1)
   else make_date(extract(year from v_start)::integer,extract(month from v_start)::integer,case when extract(day from v_start)>=16 then 16 else 1 end) end;
  begin
   select p.planned_date into v_probe from juntia_private.recurring_positions(p_unit,1,v_probe_origin,jsonb_build_array(v_day||'{"from":1}'::jsonb),
    null,1,1,'9999-12-31'::date) p;
  exception when others then raise exception using errcode='JT407',message='recurrenceInvalid';
  end;
  if v_probe is null then raise exception using errcode='JT407',message='recurrenceInvalid'; end if;
  v_origin:=case when v_probe>=v_start then v_probe_origin
   when p_unit='month' then (v_probe_origin+interval '1 month')::date
   when p_unit='week' then v_probe_origin+7
   when extract(day from v_start)>=16 then (make_date(extract(year from v_start)::integer,extract(month from v_start)::integer,1)+interval '1 month')::date
   else make_date(extract(year from v_start)::integer,extract(month from v_start)::integer,16) end;
 end if;
 begin
  insert into juntia_data.recurring_rules(kind,owner_user_id,group_id,goal_id,unit,"interval",origin_period_start,start_date,end_date,occurrence_count,
   goal_ack_version,created_by,updated_by)
  values(p_kind,case when gid is null then v_uid end,gid,p_goal_id,p_unit,p_interval,v_origin,v_start,v_end,p_occurrence_count,
   case when p_kind='goal_contribution' then g.version end,v_uid,v_uid) returning * into r;
  insert into juntia_data.recurring_rule_versions(rule_id,version_no,effective_from_position,day_from_position,name,amount_kind,amount_minor,
   amount_min_minor,amount_max_minor,income_type,certainty,condition_text,category_id,payer_user_id,split_mode,split_percents,parts,
   responsible_user_id,funding_mode,ref_day,weekday,semimonth_days,once_date,created_by)
  select r.id,1,1,1,btrim(x.name),x.amount_kind,x.amount_minor,x.amount_min_minor,x.amount_max_minor,x.income_type,x.certainty,btrim(x.condition_text),
   x.category_id,x.payer_user_id,x.split_mode,x.split_percents,x.parts,x.responsible_user_id,x.funding_mode,x.ref_day,x.weekday,x.semimonth_days,
   x.once_date,v_uid
  from jsonb_populate_record(null::juntia_data.recurring_rule_versions,p_version||v_day) x;
 exception when check_violation or not_null_violation or invalid_text_representation or numeric_value_out_of_range or datatype_mismatch
  or invalid_datetime_format or datetime_field_overflow or array_subscript_error or foreign_key_violation then
  raise exception using errcode='JT407',message='recurrenceInvalid';
 end;
 -- Gasto compartido: el pagador y el reparto, con las reglas de P0 (sobre el máximo si el importe es un rango).
 if gid is not null then
  v_amount:=coalesce((p_version->>'amount_minor')::bigint,(p_version->>'amount_max_minor')::bigint);
  if (p_version->>'amount_kind')='range' and p_version->>'split_mode'='amount' then raise exception using errcode='JT407',message='recurrenceInvalid'; end if;
  perform juntia_private.validate_shared_split(gid,v_amount,(p_version->>'payer_user_id')::uuid,p_version->>'split_mode',
   -- F147-2: solo un arreglo tiene elementos que extraer; la clave ausente y el null de JSON son null. F149-1: array() conserva
   -- [] como arreglo vacío (array_agg lo convertía en null) y el orden de los elementos; validate_shared_split lo rechaza.
   case when jsonb_typeof(p_version->'split_percents')='array'
    then array(select e.v::smallint from jsonb_array_elements_text(p_version->'split_percents') with ordinality e(v,o) order by e.o) end,
   nullif(p_version->'parts','null'::jsonb));
 end if;
 -- C-8 (R10): el recuento por count(*) sobre las posiciones enumeradas, con fecha <= hoy.
 select count(*)::integer into v_past from juntia_private.recurring_positions(r.unit,r."interval",r.origin_period_start,
  jsonb_build_array(v_day||'{"from":1}'::jsonb),r.end_date,r.occurrence_count,1,juntia_private.today_bogota()) p;
 v_result:=jsonb_build_object('rule_id',r.id,'version',r.version,'past_pending_count',v_past);
 insert into juntia_data.audit_events(actor_user_id,entity_type,entity_id,action,"after",visible_to_user_id)
  values(v_uid,'recurring_rule',r.id,'create',jsonb_build_object('rule_id',r.id,'kind',r.kind,'context',p_context,'version',r.version),
   case when gid is null then v_uid end);
 return juntia_private.finish_write(a,p_idempotency_key,v_result);
end $$;

create or replace function juntia_private.confirm_expense_occurrence(p_idempotency_key text,p_rule_id uuid,p_position integer,p_planned_date date,
 p_version_no integer,p_effective_date text,p_draft jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=juntia_private.current_uid(); a text:='confirm_expense_occurrence'; saved jsonb; r juntia_data.recurring_rules;
 v juntia_data.recurring_rule_versions; i record; v_date date; v_inner text; v_key uuid; v_res jsonb; v_occ uuid; v_tx uuid; v_ltx uuid; gid uuid;
 v_goal uuid; v_result jsonb;
begin
 -- 1.
 saved:=juntia_private.begin_write(a,p_idempotency_key,jsonb_build_object('rule_id',p_rule_id,'position',p_position,'planned_date',p_planned_date,
  'version_no',p_version_no,'effective_date',p_effective_date,'draft',p_draft));
 if saved is not null then return saved; end if;
 -- 2. La regla visible (RLS); el borrador con la lista blanca de su tipo (contracts/db-api.md).
 select * into r from juntia_data.recurring_rules where id=p_rule_id;
 if not found then raise exception using errcode='JT401',message='recurrenceNotFound'; end if;
 if r.kind<>'expense' or (p_draft is not null and jsonb_typeof(p_draft)<>'object')
  or (p_draft is not null and exists(select 1 from jsonb_object_keys(p_draft) k where k not in ('amount_minor','category_id','description','goal_id',
   'own_minor','requested_minor','payer_user_id','split_mode','split_percents','parts')
   or (r.group_id is null and k in ('payer_user_id','split_mode','split_percents','parts'))))
  -- F147-2: split_percents es un arreglo de enteros o null de JSON (sin porcentajes, como `parts`).
  or jsonb_typeof(p_draft->'split_percents') not in ('array','null')
  or exists(select 1 from jsonb_array_elements(case when jsonb_typeof(p_draft->'split_percents')='array' then p_draft->'split_percents' end) e
   where jsonb_typeof(e) not in ('number','string') or (e#>>'{}') !~ '^[0-9]{1,3}$')
  or (p_draft->>'goal_id' is not null and p_draft->>'goal_id' !~ '^[0-9a-fA-F-]{36}$') then
  raise exception using errcode='JT407',message='recurrenceInvalid';
 end if;
 v_goal:=(p_draft->>'goal_id')::uuid;
 -- 3. Pareja → meta (gasto con meta compartida) → regla → instancia.
 if r.group_id is not null then
  gid:=juntia_private.lock_active_couple();
  if gid<>r.group_id then raise exception using errcode='JT401',message='recurrenceNotFound'; end if;
  if v_goal is not null then perform juntia_private.lock_planning_goal(v_goal); end if;
 end if;
 r:=juntia_private.lock_recurring_rule(p_rule_id);
 perform 1 from juntia_data.recurring_occurrences o where o.rule_id=r.id and o."position"=p_position for update;
 -- 4. Cadena (JT409), precondición, elegibilidad y fecha.
 select l.transaction_id into v_ltx from juntia_data.recurring_occurrences o join juntia_data.recurring_occurrence_links l on l.occurrence_id=o.id
  and l.superseded_at is null join juntia_data.transactions t on t.id=l.transaction_id where o.rule_id=r.id and o."position"=p_position
  and t.group_id is null and t.type='expense';
 if v_ltx is not null then perform juntia_private.recurring_chain_walk(v_ltx,false); end if;
 select * into i from public.recurring_occurrences_between(null,'infinity'::date,'any',r.id,p_position) x;
 if not found or i.planned_date is distinct from p_planned_date or i.version_no is distinct from p_version_no then
  raise exception using errcode='JT402',message='occurrenceChanged';
 end if;
 if i.state='confirmed' then raise exception using errcode='JT403',message='occurrenceAlreadyResolved'; end if;
 if i.state not in ('forecast','pending') then raise exception using errcode='JT404',message='occurrenceNotEligible'; end if;
 if p_effective_date is null or p_effective_date !~ '^[0-9]{4}-(0[1-9]|1[0-2])-[0-9]{2}$' or substr(p_effective_date,9,2)::integer<1
  or substr(p_effective_date,9,2)::integer>extract(day from (make_date(substr(p_effective_date,1,4)::integer,substr(p_effective_date,6,2)::integer,1)
   +interval '1 month'-interval '1 day'))::integer then
  raise exception using errcode='JT006',message='invalidDate';
 end if;
 v_date:=p_effective_date::date;
 if v_date>juntia_private.today_bogota() then raise exception using errcode='JT411',message='occurrenceDateInFuture'; end if;
 select * into v from juntia_data.recurring_rule_versions vv where vv.rule_id=r.id and vv.version_no=i.version_no;
 -- Toque único (SC-004; F141-25): importe fijo y ninguna sugerencia compatible por resolver.
 if p_draft is null and (v.amount_kind<>'fixed' or exists(select 1 from public.recurring_link_suggestions(r.id,p_position))) then
  raise exception using errcode='JT404',message='occurrenceNotEligible';
 end if;
 v_inner:=case when v_goal is not null then 'create_expense_with_goal' when r.group_id is not null then 'create_shared_expense' else 'create_transaction' end;
 -- 5.
 v_key:=md5('juntia:recurring-confirm:v1|'||v_inner||'|'||p_idempotency_key::uuid::text)::uuid;
 perform juntia_private.assert_fresh_inner_write(v_inner,v_key,'before');
 -- 6.
 if v_inner='create_transaction' then
  v_res:=juntia_private.create_transaction(v_key::text,'expense',coalesce(p_draft->>'amount_minor',v.amount_minor::text),
   coalesce(p_draft->>'category_id',v.category_id),v_date::text,case when p_draft ? 'description' then p_draft->>'description' else v.name end);
 elsif v_inner='create_shared_expense' then
  v_res:=juntia_private.create_shared_expense(v_key::text,coalesce(p_draft->>'amount_minor',v.amount_minor::text),coalesce(p_draft->>'category_id',v.category_id),
   v_date::text,case when p_draft ? 'description' then p_draft->>'description' else v.name end,
   coalesce((p_draft->>'payer_user_id')::uuid,v.payer_user_id),coalesce(p_draft->>'split_mode',v.split_mode),
   -- F147-2: con la clave, un arreglo da sus porcentajes y el null de JSON da null; sin ella, los de la versión. F149-1: []
   -- sigue siendo un arreglo vacío, que validate_shared_split rechaza.
   case when p_draft ? 'split_percents' then case when jsonb_typeof(p_draft->'split_percents')='array'
    then array(select e.v::smallint from jsonb_array_elements_text(p_draft->'split_percents') with ordinality e(v,o) order by e.o) end else v.split_percents end,
   case when p_draft ? 'parts' then nullif(p_draft->'parts','null'::jsonb) else v.parts end);
 else
  v_res:=juntia_private.create_expense_with_goal(v_key::text,case when r.group_id is null then 'me' else 'us' end,
   coalesce(p_draft->>'amount_minor',v.amount_minor::text),coalesce(p_draft->>'category_id',v.category_id),v_date::text,
   case when p_draft ? 'description' then p_draft->>'description' else v.name end,
   case when r.group_id is null then null else coalesce((p_draft->>'payer_user_id')::uuid,v.payer_user_id) end,
   case when r.group_id is null then null else coalesce(p_draft->>'split_mode',v.split_mode) end,
   -- F147-2: ídem.
   case when r.group_id is null then null when p_draft ? 'split_percents' then case when jsonb_typeof(p_draft->'split_percents')='array'
    then array(select e.v::smallint from jsonb_array_elements_text(p_draft->'split_percents') with ordinality e(v,o) order by e.o) end
    else v.split_percents end,
   case when r.group_id is null then null when p_draft ? 'parts' then nullif(p_draft->'parts','null'::jsonb) else v.parts end,
   v_goal,p_draft->>'own_minor',p_draft->>'requested_minor');
 end if;
 -- 7.
 perform juntia_private.assert_fresh_inner_write(v_inner,v_key,'after');
 -- 8.
 v_tx:=(v_res->>'id')::uuid;
 insert into juntia_data.recurring_occurrences(rule_id,"position",planned_date,rule_version_no,created_by)
  values(r.id,p_position,i.planned_date,i.version_no,v_uid) on conflict(rule_id,"position") do nothing;
 select o.id into v_occ from juntia_data.recurring_occurrences o where o.rule_id=r.id and o."position"=p_position;
 update juntia_data.recurring_occurrence_links set superseded_at=clock_timestamp() where occurrence_id=v_occ and superseded_at is null;
 insert into juntia_data.recurring_occurrence_links(occurrence_id,transaction_id,mode,created_by) values(v_occ,v_tx,'created',v_uid);
 insert into juntia_data.audit_events(actor_user_id,entity_type,entity_id,action,"after",visible_to_user_id)
  values(v_uid,'recurring_occurrence',v_occ,'confirm',jsonb_build_object('rule_id',r.id,'position',p_position,'transaction_id',v_tx),
   case when r.group_id is null then r.owner_user_id end);
 v_result:=jsonb_build_object('rule_id',r.id,'position',p_position,'state','confirmed',
  'movement',jsonb_build_object('kind','transaction','transaction_id',v_tx,'version',(v_res->>'version')::integer));
 -- 9.
 return juntia_private.finish_write(a,p_idempotency_key,v_result);
end $$;
