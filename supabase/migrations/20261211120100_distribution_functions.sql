-- 008 · Distribución mensual · migración 2 de 2 (PR A, T012 y T013; research R2). ADR-021 §3, §4, §5 y §6;
-- contracts/db-api.md; research R5–R9, R12, R13. Solo funciones nuevas (create function): no redefine ninguna existente.
-- Parte 1 (T012): el instante de referencia, el día de las lecturas, la base interna de las escrituras, los tres
-- núcleos `…_at`, sus tres funciones privadas y los tres envoltorios public.
-- Parte 2 (T013): los dos componentes invoker, la proyección y las dos lecturas expuestas.

-- Permiso temporal para que juntia_writer sea dueño de los núcleos y las funciones privadas (precedente: Atajos); se
-- revoca al final de esta migración.
grant create on schema juntia_private to juntia_writer;

-- =====================================================================================================================
-- Parte 1 · El reloj (R5, R6; F173-4, F173-4a)
-- =====================================================================================================================
-- El instante de referencia, puro: recibe el reloj, no lo lee. Sin p_today, nunca prev + 1 µs: si el reloj no supera el
-- anterior, JT614 y no escribe nada (F173-5). Con p_today (solo núcleos, solo pruebas): greatest(reloj, prev + 1 µs,
-- inicio de p_today en Bogotá), ignorando nulos; nunca falla.
create function juntia_private.distribution_reference_instant(p_clock timestamptz,p_prev timestamptz,p_today date) returns timestamptz
language plpgsql immutable security invoker set search_path='' as $$
begin
 if p_today is null then
  if p_prev is null or p_clock>p_prev then return p_clock; end if;
  raise exception using errcode='JT614',message='distributionClockBehind';
 end if;
 return greatest(p_clock,p_prev+interval '1 microsecond',(p_today::timestamp at time zone 'America/Bogota'));
end $$;
revoke all on function juntia_private.distribution_reference_instant(timestamptz,timestamptz,date) from public,anon,authenticated;
grant execute on function juntia_private.distribution_reference_instant(timestamptz,timestamptz,date) to juntia_writer;

-- El día de las lecturas (contracts/db-api.md, «Matriz de rol efectivo»): statement_timestamp(), no clock_timestamp(),
-- para que todas las funciones anidadas de una misma llamada vean el mismo día (F173-4a). Sin parámetros: nadie elige
-- la fecha (ADR-021 §3.7). Dueño postgres; authenticated no puede reemplazarla.
create function juntia_private.distribution_today() returns date
language sql stable security invoker set search_path=''
return (statement_timestamp() at time zone 'America/Bogota')::date;
revoke all on function juntia_private.distribution_today() from public,anon;
grant execute on function juntia_private.distribution_today() to authenticated,juntia_writer,juntia_figures_reader;

-- =====================================================================================================================
-- Parte 1 · Base interna de las escrituras (invoker; execute solo para juntia_writer, que las llama desde los núcleos).
-- =====================================================================================================================
-- Un importe de la carga: texto de dígitos, pesos enteros, de 0 a 99.999.999.900 (FR-016; N-4). Si no, JT611.
create function juntia_private.distribution_amount(p_value jsonb) returns bigint
language plpgsql immutable security invoker set search_path='' as $$
declare v bigint;
begin
 if p_value is null or jsonb_typeof(p_value)<>'string' or (p_value#>>'{}') !~ '^[0-9]{1,11}$' then
  raise exception using errcode='JT611',message='distributionInvalidPayload';
 end if;
 v:=(p_value#>>'{}')::bigint;
 if v%100<>0 or v>99999999900 then raise exception using errcode='JT611',message='distributionInvalidPayload'; end if;
 return v;
end $$;

-- La carga normalizada (contracts/db-api.md, «La carga»). Reemplaza, no fusiona: lo que no viene no rige. Devuelve
-- {base_mode, base_minor, allocations: [{destination, goal_id, label, amount_minor}], marks: [goal_id], shared}.
-- La base por contexto (F173-1): en us, siempre none (o ausente); en me, none u own en una vigente y own o inherit en
-- un ajuste; amount_minor si y solo si own. Duplicados, destinos desconocidos, label fuera de 1–40 tras btrim e
-- importes inválidos → JT611. La existencia y el contexto de las metas se validan después (JT610).
create function juntia_private.distribution_payload(p_context text,p_kind text,p_payload jsonb) returns jsonb
language plpgsql immutable security invoker set search_path='' as $$
declare v_base jsonb; v_mode text; v_base_minor bigint; v_list jsonb; e jsonb; v_dest text; v_goal text; v_label text; v_key text;
 v_keys text[]:='{}'; v_allocs jsonb:='[]'; v_marks jsonb:='[]'; v_shared bigint;
 uuid_re constant text:='^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$';
begin
 if p_payload is null or jsonb_typeof(p_payload)<>'object'
  or exists(select 1 from jsonb_object_keys(p_payload) k where k not in ('base','allocations','provision_goal_ids','shared_figure_minor')) then
  raise exception using errcode='JT611',message='distributionInvalidPayload';
 end if;
 -- La base.
 v_base:=p_payload->'base';
 if v_base is null or v_base='null'::jsonb then
  if p_context<>'us' then raise exception using errcode='JT611',message='distributionInvalidPayload'; end if;
  v_mode:='none';
 else
  if jsonb_typeof(v_base)<>'object' or jsonb_typeof(v_base->'mode') is distinct from 'string'
   or exists(select 1 from jsonb_object_keys(v_base) k where k not in ('mode','amount_minor')) then
   raise exception using errcode='JT611',message='distributionInvalidPayload';
  end if;
  v_mode:=v_base->>'mode';
  if (p_context='us' and v_mode<>'none')
   or (p_context='me' and p_kind='standing' and v_mode not in ('none','own'))
   or (p_context='me' and p_kind='adjustment' and v_mode not in ('own','inherit')) then
   raise exception using errcode='JT611',message='distributionInvalidPayload';
  end if;
  if v_mode='own' then v_base_minor:=juntia_private.distribution_amount(v_base->'amount_minor');
  elsif v_base ? 'amount_minor' then raise exception using errcode='JT611',message='distributionInvalidPayload';
  end if;
 end if;
 -- Las asignaciones: una por destino y una por meta.
 v_list:=p_payload->'allocations';
 if v_list is not null and v_list<>'null'::jsonb then
  if jsonb_typeof(v_list)<>'array' then raise exception using errcode='JT611',message='distributionInvalidPayload'; end if;
  for e in select x from jsonb_array_elements(v_list) x loop
   if jsonb_typeof(e)<>'object' or jsonb_typeof(e->'destination') is distinct from 'string'
    or exists(select 1 from jsonb_object_keys(e) k where k not in ('destination','goal_id','label','amount_minor')) then
    raise exception using errcode='JT611',message='distributionInvalidPayload';
   end if;
   v_dest:=e->>'destination'; v_goal:=null; v_label:=null;
   if v_dest not in ('day_to_day','commitments','goal','other') or (v_dest<>'goal' and e ? 'goal_id') or (v_dest<>'other' and e ? 'label') then
    raise exception using errcode='JT611',message='distributionInvalidPayload';
   end if;
   if v_dest='goal' then
    if jsonb_typeof(e->'goal_id') is distinct from 'string' or (e->>'goal_id') !~ uuid_re then
     raise exception using errcode='JT611',message='distributionInvalidPayload';
    end if;
    v_goal:=lower(e->>'goal_id'); v_key:='goal:'||v_goal;
   else
    v_key:=v_dest;
   end if;
   if v_dest='other' then
    if jsonb_typeof(e->'label') is distinct from 'string' then raise exception using errcode='JT611',message='distributionInvalidPayload'; end if;
    v_label:=btrim(e->>'label');
    if char_length(v_label) not between 1 and 40 then raise exception using errcode='JT611',message='distributionInvalidPayload'; end if;
   end if;
   if v_key=any(v_keys) then raise exception using errcode='JT611',message='distributionInvalidPayload'; end if;
   v_keys:=v_keys||v_key;
   v_allocs:=v_allocs||jsonb_build_array(jsonb_build_object('destination',v_dest,'goal_id',v_goal,'label',v_label,
    'amount_minor',juntia_private.distribution_amount(e->'amount_minor')));
  end loop;
 end if;
 -- Las marcas de provisión, sin repetir.
 v_list:=p_payload->'provision_goal_ids';
 if v_list is not null and v_list<>'null'::jsonb then
  if jsonb_typeof(v_list)<>'array' then raise exception using errcode='JT611',message='distributionInvalidPayload'; end if;
  v_keys:='{}';
  for e in select x from jsonb_array_elements(v_list) x loop
   if jsonb_typeof(e)<>'string' or (e#>>'{}') !~ uuid_re or lower(e#>>'{}')=any(v_keys) then
    raise exception using errcode='JT611',message='distributionInvalidPayload';
   end if;
   v_keys:=v_keys||lower(e#>>'{}');
   v_marks:=v_marks||to_jsonb(lower(e#>>'{}'));
  end loop;
 end if;
 -- La cifra de lo común: solo en me (FR-030); null = no declarada.
 if p_payload ? 'shared_figure_minor' and p_payload->'shared_figure_minor'<>'null'::jsonb then
  if p_context<>'me' then raise exception using errcode='JT611',message='distributionInvalidPayload'; end if;
  v_shared:=juntia_private.distribution_amount(p_payload->'shared_figure_minor');
 end if;
 return jsonb_build_object('base_mode',v_mode,'base_minor',v_base_minor,'allocations',v_allocs,'marks',v_marks,'shared',v_shared);
end $$;

-- La revisión que rige un mes (ADR-021 §3.2): la última (seq, part) con ese mes entre los ajustes y ajustes retirados,
-- si es un ajuste; si no, la última vigente con mes ≤ m; si no, ninguna. Función pura de las revisiones.
create function juntia_private.distribution_revision_at(p_distribution uuid,p_month date) returns uuid
language sql stable security invoker set search_path=''
begin atomic
 select coalesce(
  (select case when a.kind='adjustment' then a.id end from (select r.id,r.kind from juntia_data.distribution_revisions r
    where r.distribution_id=p_distribution and r.month=p_month and r.kind in ('adjustment','adjustment_cleared')
    order by r.seq desc,r.part desc limit 1) a),
  (select s.id from juntia_data.distribution_revisions s where s.distribution_id=p_distribution and s.kind='standing' and s.month<=p_month
    order by s.seq desc,s.part desc limit 1));
end;

revoke all on function juntia_private.distribution_amount(jsonb),juntia_private.distribution_payload(text,text,jsonb),
 juntia_private.distribution_revision_at(uuid,date) from public,anon,authenticated;
grant execute on function juntia_private.distribution_amount(jsonb),juntia_private.distribution_payload(text,text,jsonb),
 juntia_private.distribution_revision_at(uuid,date) to juntia_writer;

-- =====================================================================================================================
-- Parte 1 · La escritura común a los tres núcleos (invoker, corre como juntia_writer). En el orden de contracts/db-api.md,
-- «Reglas comunes»: 1. idempotencia; 2. en us, la pareja; 3. la raíz; 4. ref, día y mes (R5, R6); 5. validaciones
-- contra el mes de referencia; 6. metas; 7. changes_figure (R8); 8. inserciones; 9. versión, auditoría y cierre de la
-- idempotencia con `set constraints all immediate` (dentro de finish_write). Sin bloques exception.
-- =====================================================================================================================
create function juntia_private.distribution_write(p_today date,p_action text,p_key text,p_context text,p_expected_version integer,
 p_seen_month date,p_month date,p_payload jsonb,p_review_base boolean,p_review_month date) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare
 v_uid uuid:=juntia_private.current_uid(); v_saved jsonb; v_review boolean:=coalesce(p_review_base,false);
 v_gid uuid; v_couple uuid; v_root juntia_data.distributions; v_created boolean:=false; n integer;
 v_prev timestamptz; v_ref timestamptz; v_day date; v_wm date; v_last date; v_target date; v_op text; v_kind text;
 v_rule uuid; v_rule_row juntia_data.distribution_revisions; v_std juntia_data.distribution_revisions; v_src uuid;
 v_load jsonb; v_base_minor bigint; v_base_on date; v_prev_base juntia_data.distribution_revisions;
 v_seq integer; v_rev_ids uuid[]:='{}'; v_rev uuid; v_shared bigint; v_fig_group uuid; v_changes boolean:=false;
 v_new_figs jsonb:='[]'; e jsonb; g juntia_data.savings_goals; v_kept boolean; v_result jsonb; v_audit_action text; v_parts integer:=1;
begin
 -- 1. Idempotencia (ADR-021 §6.3): la elección, el mes visto, la versión vista, la marca y el mes objetivo.
 v_saved:=juntia_private.begin_write(p_action,p_key,jsonb_build_object('context',p_context,'expected_version',p_expected_version,
  'seen_month',p_seen_month,'month',p_month,'payload',p_payload,'review_base',v_review,'review_month',p_review_month));
 if v_saved is not null then return v_saved||jsonb_build_object('status','completed'); end if;
 -- Forma de la llamada, sin leer nada.
 if p_context is null or p_context not in ('me','us') or p_seen_month is null or extract(day from p_seen_month)<>1
  or (p_action='save_distribution_standing' and (p_month is not null or (v_review and (p_payload is not null or p_review_month is null
   or extract(day from p_review_month)<>1)) or (not v_review and (p_payload is null or p_review_month is not null))))
  or (p_action='save_distribution_adjustment' and (p_month is null or extract(day from p_month)<>1 or p_review_month is not null
   or (v_review and p_payload is not null) or (not v_review and p_payload is null)))
  or (p_action='clear_distribution_adjustment' and (p_month is null or extract(day from p_month)<>1 or p_payload is not null or v_review or p_review_month is not null)) then
  raise exception using errcode='JT611',message='distributionInvalidPayload';
 end if;
 if p_payload is not null then
  v_load:=juntia_private.distribution_payload(p_context,case when p_action='save_distribution_standing' then 'standing' else 'adjustment' end,p_payload);
 end if;

 -- 2. En us, la pareja activa antes que nada (ADR-013 §3; lock_active_couple lanza JT105 sin pareja).
 if p_context='us' then v_gid:=juntia_private.lock_active_couple(); end if;

 -- 3. La raíz, bloqueada. Solo una vigente sin versión crea; en Yo, insert … on conflict do nothing y después for update.
 if p_action='save_distribution_standing' and p_expected_version is null and not v_review then
  insert into juntia_data.distributions(owner_user_id,group_id,created_by,updated_by)
   values(case when p_context='me' then v_uid end,v_gid,v_uid,v_uid) on conflict do nothing;
  get diagnostics n=row_count; v_created:=(n=1);
 end if;
 if p_context='me' then
  select * into v_root from juntia_data.distributions where owner_user_id=v_uid for update;
 else
  select * into v_root from juntia_data.distributions where group_id=v_gid for update;
 end if;
 if not found then
  if p_action='save_distribution_standing' then
   raise exception using errcode='JT601',message='distributionVersionConflict',detail='';
  end if;
  raise exception using errcode='JT606',message='distributionMissing';
 end if;
 if not v_created and (p_expected_version is null or v_root.version<>p_expected_version) then
  raise exception using errcode='JT601',message='distributionVersionConflict',detail=v_root.version::text;
 end if;

 -- 4. El instante de referencia, una sola vez y con la raíz bloqueada (R5), y el día y el mes de referencia (R6).
 if not v_created then
  select r.recorded_at into v_prev from juntia_data.distribution_revisions r where r.distribution_id=v_root.id and r.seq=v_root.version limit 1;
 end if;
 if p_today is not null and (p_today<juntia_private.today_bogota()
  or (v_prev is not null and ((v_prev+interval '1 microsecond') at time zone 'America/Bogota')::date>p_today)) then
  raise exception using errcode='JT612',message='distributionSimulatedDayInPast';
 end if;
 v_ref:=juntia_private.distribution_reference_instant(clock_timestamp(),v_prev,p_today);
 v_day:=(v_ref at time zone 'America/Bogota')::date;
 v_wm:=juntia_private.month_bogota(v_ref);
 v_last:=(v_wm+make_interval(months=>juntia_private.distribution_horizon_months()))::date;

 -- 5. Validaciones contra el mes de referencia (ADR-021 §3.3–§3.6; R12).
 if p_seen_month<>v_wm then raise exception using errcode='JT602',message='distributionMonthChanged'; end if;
 v_target:=coalesce(p_month,p_review_month,v_wm);
 if v_target<v_wm then raise exception using errcode='JT603',message='distributionPastMonth'; end if;
 if v_target>v_last then raise exception using errcode='JT604',message='distributionBeyondHorizon',detail=v_last::text; end if;
 select * into v_std from juntia_data.distribution_revisions s where s.distribution_id=v_root.id and s.kind='standing' order by s.seq desc,s.part desc limit 1;

 if p_action='save_distribution_standing' then
  v_kind:='standing';
  if v_created then
   v_op:='create';
  elsif v_review then
   -- R12: rige la base de la vigente en el mes objetivo (directa o heredada por un ajuste inherit) y la vigente tiene base.
   v_rule:=juntia_private.distribution_revision_at(v_root.id,v_target);
   select * into v_rule_row from juntia_data.distribution_revisions where id=v_rule;
   if v_std.base_mode is distinct from 'own' or (v_rule_row.kind='adjustment' and v_rule_row.base_mode<>'inherit') then
    raise exception using errcode='JT613',message='distributionReviewScopeMismatch';
   end if;
   v_op:='review_base'; v_src:=v_std.id;
  else
   v_op:='from_this_month';
   -- Si un ajuste rige el mes en curso, primero se retira (part 1) y la vigente va en part 2 (ADR-021 §3.3).
   select * into v_rule_row from juntia_data.distribution_revisions where id=juntia_private.distribution_revision_at(v_root.id,v_wm);
   if v_rule_row.kind='adjustment' then v_parts:=2; end if;
  end if;
 elsif p_action='save_distribution_adjustment' then
  v_kind:='adjustment';
  if v_review then
   -- R12: rige la base propia de un ajuste de ese mes.
   select * into v_rule_row from juntia_data.distribution_revisions where id=juntia_private.distribution_revision_at(v_root.id,v_target);
   if v_rule_row.kind is distinct from 'adjustment' or v_rule_row.month<>v_target or v_rule_row.base_mode<>'own' then
    raise exception using errcode='JT613',message='distributionReviewScopeMismatch';
   end if;
   v_op:='review_base'; v_src:=v_rule_row.id;
  else
   v_op:=case when v_target=v_wm then 'only_this_month' else 'future_adjustment' end;
  end if;
 else
  v_kind:='adjustment_cleared';
  -- «Quitar ajuste» solo en un mes futuro con un ajuste que rige (34.15).
  if v_target=v_wm then raise exception using errcode='JT611',message='distributionInvalidPayload'; end if;
  select * into v_rule_row from juntia_data.distribution_revisions where id=juntia_private.distribution_revision_at(v_root.id,v_target);
  if v_rule_row.kind is distinct from 'adjustment' then raise exception using errcode='JT607',message='distributionNoAdjustmentToClear'; end if;
  v_op:='clear_adjustment';
 end if;

 -- Revisar la base copia el contenido de la revisión que rige el alcance, con la fecha de hoy (ADR-021 §3.6).
 if v_src is not null then
  select jsonb_build_object('base_mode',r.base_mode,'base_minor',r.base_minor,
   'allocations',coalesce((select jsonb_agg(jsonb_build_object('destination',a.destination,'goal_id',a.goal_id,'label',a.label,'amount_minor',a.amount_minor))
     from juntia_data.distribution_allocations a where a.revision_id=r.id),'[]'),
   'marks',coalesce((select jsonb_agg(to_jsonb(m.goal_id)) from juntia_data.distribution_provision_marks m where m.revision_id=r.id),'[]'),
   'shared',(select f.amount_minor from juntia_data.distribution_shared_figures f where f.revision_id=r.id))
   into v_load from juntia_data.distribution_revisions r where r.id=v_src;
 end if;

 -- La base y su fecha: se conserva si el importe no cambia (ADR-021 §3.6); al revisar, la fecha es la de hoy.
 if v_kind<>'adjustment_cleared' and v_load->>'base_mode'='own' then
  v_base_minor:=(v_load->>'base_minor')::bigint; v_base_on:=v_day;
  if v_op<>'review_base' then
   if v_kind='standing' then
    v_prev_base:=v_std;
   else
    select * into v_prev_base from juntia_data.distribution_revisions where id=juntia_private.distribution_revision_at(v_root.id,v_target);
    if v_prev_base.base_mode='inherit' then v_prev_base:=v_std; end if;
   end if;
   if v_prev_base.base_mode='own' and v_prev_base.base_minor=v_base_minor then v_base_on:=v_prev_base.base_written_on; end if;
  end if;
 end if;

 -- 6. Las metas (ADR-021 §2.4; 34.18; D-A): existencia y contexto con el mismo JT610 (N-5); una asignación o marca
 --    nueva sobre una meta no activa → JT609; una marca nueva sobre una meta sin fecha → JT611 provisionNeedsDate.
 --    «Nueva» = no estaba en la revisión que regía ese alcance antes de la operación. Revisar la base no cambia nada.
 if v_kind<>'adjustment_cleared' and v_op<>'review_base' then
  v_rule:=case when v_created then null else juntia_private.distribution_revision_at(v_root.id,v_target) end;
  for e in select x from jsonb_array_elements(v_load->'allocations') x where x->>'destination'='goal'
   union all select jsonb_build_object('mark',x) from jsonb_array_elements(v_load->'marks') x loop
   select * into g from juntia_data.savings_goals where id=coalesce(e->>'goal_id',e->>'mark')::uuid;
   if not found or (p_context='me' and g.owner_user_id is distinct from v_uid) or (p_context='us' and g.group_id is distinct from v_gid) then
    raise exception using errcode='JT610',message='distributionGoalOutOfContext';
   end if;
   if e ? 'mark' then
    v_kept:=v_rule is not null and exists(select 1 from juntia_data.distribution_provision_marks m where m.revision_id=v_rule and m.goal_id=g.id);
   else
    v_kept:=v_rule is not null and exists(select 1 from juntia_data.distribution_allocations a where a.revision_id=v_rule and a.destination='goal' and a.goal_id=g.id);
   end if;
   if not v_kept and g.status<>'active' then raise exception using errcode='JT609',message='distributionGoalInactive'; end if;
   if not v_kept and e ? 'mark' and g.target_month is null then
    raise exception using errcode='JT611',message='distributionInvalidPayload',detail='provisionNeedsDate';
   end if;
  end loop;
 end if;

 -- La cifra de lo común (solo Yo): la pareja activa al escribir (M-7: g.status = 'active'); con un importe y sin
 -- pareja, JT608 (34.19). Sin pareja, la fila va con group_id e importe nulos.
 if p_context='me' then
  select m.group_id into v_couple from juntia_data.group_members m join juntia_data.groups gg on gg.id=m.group_id
   where m.user_id=v_uid and m.status='active' and gg.status='active';
  v_shared:=case when v_kind='adjustment_cleared' then null else (v_load->>'shared')::bigint end;
  if v_shared is not null and v_couple is null then
   if v_op='review_base' then v_shared:=null;
   else raise exception using errcode='JT608',message='distributionSharedFigureWithoutCouple';
   end if;
  end if;
  v_fig_group:=v_couple;
 end if;

 v_seq:=case when v_created then 1 else v_root.version+1 end;

 -- 7. changes_figure (ADR-021 §2.3; R8): la proyección completa de esta persona para su pareja activa, antes y después
 --    de la operación entera, mes a mes desde el mes de referencia hasta M*, que vale para todo lo que sigue.
 --    changes_figure = la lista de tramos no está vacía. El bloque entre las anclas @twin es el mismo algoritmo que el
 --    de distribution_figures, verificado por equivalencia en 17d (desviación 2: dos copias en línea, sin ampliar el
 --    juego exacto de juntia_figures_reader).
 if p_context='me' then
  if v_parts=2 then
   v_new_figs:=jsonb_build_array(jsonb_build_object('kind','adjustment_cleared','month',v_wm,'seq',v_seq,'part',1,'group_id',v_fig_group,'amount_minor',null),
    jsonb_build_object('kind','standing','month',v_wm,'seq',v_seq,'part',2,'group_id',v_fig_group,'amount_minor',v_shared));
  else
   v_new_figs:=jsonb_build_array(jsonb_build_object('kind',v_kind,'month',case when v_kind='standing' then v_wm else v_target end,'seq',v_seq,'part',1,'group_id',v_fig_group,'amount_minor',v_shared));
  end if;
  if v_couple is not null then
   with prm as (select v_wm as wm),
   r_before as (
    select f.kind,f.month,f.seq,f.part,(f.group_id=v_couple) as in_couple,f.amount_minor from juntia_data.distribution_shared_figures f where f.user_id=v_uid),
   r_after as (
    select * from r_before
    union all select x.kind,x.month,x.seq,x.part,(x.group_id=v_couple),x.amount_minor
     from jsonb_to_recordset(v_new_figs) x(kind text,month date,seq integer,part smallint,group_id uuid,amount_minor bigint)),
   -- @twin: distribution_spans
   ms as (
    select gs::date as m from prm,generate_series(prm.wm::timestamp,(greatest(prm.wm,(select max(a.month) from r_after a))+interval '1 month')::timestamp,interval '1 month') gs),
   vals as (
    select ms.m,
     case when ab.kind='adjustment' then case when ab.in_couple then ab.amount_minor end
      else case when sb.in_couple then sb.amount_minor end end as bv,
     case when aa.kind='adjustment' then case when aa.in_couple then aa.amount_minor end
      else case when sa.in_couple then sa.amount_minor end end as av
    from ms
    left join lateral (select b.kind,b.in_couple,b.amount_minor from r_before b where b.month=ms.m and b.kind in ('adjustment','adjustment_cleared') order by b.seq desc,b.part desc limit 1) ab on true
    left join lateral (select b.in_couple,b.amount_minor from r_before b where b.kind='standing' and b.month<=ms.m order by b.seq desc,b.part desc limit 1) sb on true
    left join lateral (select a.kind,a.in_couple,a.amount_minor from r_after a where a.month=ms.m and a.kind in ('adjustment','adjustment_cleared') order by a.seq desc,a.part desc limit 1) aa on true
    left join lateral (select a.in_couple,a.amount_minor from r_after a where a.kind='standing' and a.month<=ms.m order by a.seq desc,a.part desc limit 1) sa on true),
   chg as (
    select v.m,v.bv,v.av,(extract(year from v.m)*12+extract(month from v.m))::integer-row_number() over(partition by v.bv,v.av order by v.m) as isl
    from vals v where v.bv is distinct from v.av),
   spans as (
    select coalesce(jsonb_agg(jsonb_build_object('from',to_char(x.f,'YYYY-MM'),'to',case when x.t=(select max(ms.m) from ms) then null else to_char(x.t,'YYYY-MM') end,
     'before_minor',x.bv::text,'after_minor',x.av::text) order by x.f),'[]'::jsonb) as segments
    from (select min(c.m) as f,max(c.m) as t,c.bv,c.av from chg c group by c.isl,c.bv,c.av) x)
   -- @twin-end
   select jsonb_array_length(spans.segments)>0 into v_changes from spans;
  end if;
 end if;

 -- 8. Las inserciones.
 for i in 1..v_parts loop
  insert into juntia_data.distribution_revisions(distribution_id,seq,part,op,kind,written_month,recorded_at,month,base_mode,base_minor,base_written_on,created_by)
   values(v_root.id,v_seq,i,v_op,
    case when v_parts=2 and i=1 then 'adjustment_cleared' else v_kind end,
    v_wm,v_ref,case when v_kind='standing' then v_wm else v_target end, -- una vigente lleva siempre su mes de escritura (op_shape), también al revisarla desde un mes futuro (R12)
    case when (v_parts=2 and i=1) or v_kind='adjustment_cleared' then 'none' else v_load->>'base_mode' end,
    case when (v_parts=2 and i=1) or v_kind='adjustment_cleared' then null else v_base_minor end,
    case when (v_parts=2 and i=1) or v_kind='adjustment_cleared' then null else v_base_on end,
    v_uid) returning id into v_rev;
  get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
  v_rev_ids:=v_rev_ids||v_rev;
  if not ((v_parts=2 and i=1) or v_kind='adjustment_cleared') then
   insert into juntia_data.distribution_allocations(revision_id,destination,goal_id,label,amount_minor)
    select v_rev,x->>'destination',(x->>'goal_id')::uuid,x->>'label',(x->>'amount_minor')::bigint from jsonb_array_elements(v_load->'allocations') x;
   insert into juntia_data.distribution_provision_marks(revision_id,goal_id)
    select v_rev,(x#>>'{}')::uuid from jsonb_array_elements(v_load->'marks') x;
  end if;
  if p_context='me' then
   insert into juntia_data.distribution_shared_figures(revision_id,user_id,group_id,kind,month,seq,part,recorded_at,amount_minor,changes_figure,written_on)
    select v_rev,v_uid,v_fig_group,x->>'kind',(x->>'month')::date,v_seq,i,v_ref,(x->>'amount_minor')::bigint,v_changes,v_day
    from jsonb_array_elements(v_new_figs) x where (x->>'part')::integer=i;
   get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
  end if;
 end loop;

 -- 9. La versión (una sola vez por operación, F172-3), la auditoría (un evento por operación, §6.5) y el cierre.
 update juntia_data.distributions set version=v_seq,updated_by=v_uid,updated_at=v_ref where id=v_root.id;
 get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 v_audit_action:=case when v_op='create' then 'create' when v_op='from_this_month' or (v_op='review_base' and v_kind='standing') then 'update' else 'adjust' end;
 insert into juntia_data.audit_events(actor_user_id,entity_type,entity_id,action,"after",visible_to_user_id)
  values(v_uid,'distribution',v_root.id,v_audit_action,
   jsonb_build_object('revision_ids',to_jsonb(v_rev_ids),'op',v_op,'month',v_target,'version',v_seq),
   case when p_context='me' then v_uid end);
 get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 v_result:=jsonb_build_object('status','ok','version',v_seq,'revision_ids',to_jsonb(v_rev_ids),'recorded_at',v_ref);
 return juntia_private.finish_write(p_action,p_key,v_result);
end $$;
revoke all on function juntia_private.distribution_write(date,text,text,text,integer,date,date,jsonb,boolean,date) from public,anon,authenticated;
grant execute on function juntia_private.distribution_write(date,text,text,text,integer,date,date,jsonb,boolean,date) to juntia_writer;

-- =====================================================================================================================
-- Parte 1 · Los tres núcleos `…_at` (I-3; research R6, punto 7): definer de juntia_writer; execute solo para postgres
-- y juntia_writer. Las pruebas los llaman por conexión directa con `set local role juntia_writer` y los claims.
-- =====================================================================================================================
create function juntia_private.save_distribution_standing_at(p_today date,p_idempotency_key text,p_context text,p_expected_version integer,
 p_seen_month date,p_payload jsonb,p_review_base boolean,p_review_month date) returns jsonb
language sql security definer set search_path=''
return juntia_private.distribution_write(p_today,'save_distribution_standing',p_idempotency_key,p_context,p_expected_version,p_seen_month,null,
 p_payload,p_review_base,p_review_month);
create function juntia_private.save_distribution_adjustment_at(p_today date,p_idempotency_key text,p_context text,p_expected_version integer,
 p_seen_month date,p_month date,p_payload jsonb,p_review_base boolean) returns jsonb
language sql security definer set search_path=''
return juntia_private.distribution_write(p_today,'save_distribution_adjustment',p_idempotency_key,p_context,p_expected_version,p_seen_month,p_month,
 p_payload,p_review_base,null);
create function juntia_private.clear_distribution_adjustment_at(p_today date,p_idempotency_key text,p_context text,p_expected_version integer,
 p_seen_month date,p_month date) returns jsonb
language sql security definer set search_path=''
return juntia_private.distribution_write(p_today,'clear_distribution_adjustment',p_idempotency_key,p_context,p_expected_version,p_seen_month,p_month,
 null,false,null);
alter function juntia_private.save_distribution_standing_at(date,text,text,integer,date,jsonb,boolean,date) owner to juntia_writer;
alter function juntia_private.save_distribution_adjustment_at(date,text,text,integer,date,date,jsonb,boolean) owner to juntia_writer;
alter function juntia_private.clear_distribution_adjustment_at(date,text,text,integer,date,date) owner to juntia_writer;
revoke all on function juntia_private.save_distribution_standing_at(date,text,text,integer,date,jsonb,boolean,date),
 juntia_private.save_distribution_adjustment_at(date,text,text,integer,date,date,jsonb,boolean),
 juntia_private.clear_distribution_adjustment_at(date,text,text,integer,date,date)
 from public,anon,authenticated,juntia_writer,juntia_figures_reader;
grant execute on function juntia_private.save_distribution_standing_at(date,text,text,integer,date,jsonb,boolean,date),
 juntia_private.save_distribution_adjustment_at(date,text,text,integer,date,date,jsonb,boolean),
 juntia_private.clear_distribution_adjustment_at(date,text,text,integer,date,date)
 to postgres,juntia_writer;

-- Las tres funciones privadas: definer de juntia_writer, llaman a su núcleo con p_today nulo (nadie elige la fecha).
create function juntia_private.save_distribution_standing(p_idempotency_key text,p_context text,p_expected_version integer,
 p_seen_month date,p_payload jsonb,p_review_base boolean,p_review_month date) returns jsonb
language sql security definer set search_path=''
return juntia_private.save_distribution_standing_at(null,p_idempotency_key,p_context,p_expected_version,p_seen_month,p_payload,p_review_base,p_review_month);
create function juntia_private.save_distribution_adjustment(p_idempotency_key text,p_context text,p_expected_version integer,
 p_seen_month date,p_month date,p_payload jsonb,p_review_base boolean) returns jsonb
language sql security definer set search_path=''
return juntia_private.save_distribution_adjustment_at(null,p_idempotency_key,p_context,p_expected_version,p_seen_month,p_month,p_payload,p_review_base);
create function juntia_private.clear_distribution_adjustment(p_idempotency_key text,p_context text,p_expected_version integer,
 p_seen_month date,p_month date) returns jsonb
language sql security definer set search_path=''
return juntia_private.clear_distribution_adjustment_at(null,p_idempotency_key,p_context,p_expected_version,p_seen_month,p_month);
alter function juntia_private.save_distribution_standing(text,text,integer,date,jsonb,boolean,date) owner to juntia_writer;
alter function juntia_private.save_distribution_adjustment(text,text,integer,date,date,jsonb,boolean) owner to juntia_writer;
alter function juntia_private.clear_distribution_adjustment(text,text,integer,date,date) owner to juntia_writer;
revoke all on function juntia_private.save_distribution_standing(text,text,integer,date,jsonb,boolean,date),
 juntia_private.save_distribution_adjustment(text,text,integer,date,date,jsonb,boolean),
 juntia_private.clear_distribution_adjustment(text,text,integer,date,date) from public,anon,authenticated;
grant execute on function juntia_private.save_distribution_standing(text,text,integer,date,jsonb,boolean,date),
 juntia_private.save_distribution_adjustment(text,text,integer,date,date,jsonb,boolean),
 juntia_private.clear_distribution_adjustment(text,text,integer,date,date) to authenticated;

-- Los tres envoltorios public (invoker), con las firmas de contracts/db-api.md.
create function public.save_distribution_standing(p_idempotency_key text,p_context text,p_expected_version integer,p_seen_month date,
 p_payload jsonb,p_review_base boolean default false,p_review_month date default null) returns jsonb
language sql security invoker set search_path=''
return juntia_private.save_distribution_standing(p_idempotency_key,p_context,p_expected_version,p_seen_month,p_payload,p_review_base,p_review_month);
create function public.save_distribution_adjustment(p_idempotency_key text,p_context text,p_expected_version integer,p_seen_month date,
 p_month date,p_payload jsonb,p_review_base boolean default false) returns jsonb
language sql security invoker set search_path=''
return juntia_private.save_distribution_adjustment(p_idempotency_key,p_context,p_expected_version,p_seen_month,p_month,p_payload,p_review_base);
create function public.clear_distribution_adjustment(p_idempotency_key text,p_context text,p_expected_version integer,p_seen_month date,
 p_month date) returns jsonb
language sql security invoker set search_path=''
return juntia_private.clear_distribution_adjustment(p_idempotency_key,p_context,p_expected_version,p_seen_month,p_month);
revoke all on function public.save_distribution_standing(text,text,integer,date,jsonb,boolean,date),
 public.save_distribution_adjustment(text,text,integer,date,date,jsonb,boolean),
 public.clear_distribution_adjustment(text,text,integer,date,date) from public,anon,authenticated;
grant execute on function public.save_distribution_standing(text,text,integer,date,jsonb,boolean,date),
 public.save_distribution_adjustment(text,text,integer,date,date,jsonb,boolean),
 public.clear_distribution_adjustment(text,text,integer,date,date) to authenticated;

revoke create on schema juntia_private from juntia_writer;

-- =====================================================================================================================
-- Parte 2 (T013) · Los errores de las lecturas invoker. Un cuerpo SQL estándar no puede lanzar un error propio; esta
-- función lo lanza por ellas (desviación de contrato resuelta por el gestor, punto 1). Sin acceso a tablas; solo los
-- códigos de las lecturas, cada uno con su mensaje; cualquier otro, 22023. execute solo para authenticated.
-- =====================================================================================================================
create function juntia_private.distribution_raise(p_code text,p_message text,p_detail text) returns jsonb
language plpgsql volatile security invoker set search_path='' as $$
begin
 if not coalesce((p_code,p_message) in (('JT604','distributionBeyondHorizon'),('JT605','distributionNotFound'),('JT611','distributionInvalidPayload')),false) then
  raise exception using errcode='22023',message='distributionRaiseNotAllowed';
 end if;
 if p_detail is null then raise exception using errcode=p_code,message=p_message;
 else raise exception using errcode=p_code,message=p_message,detail=p_detail;
 end if;
end $$;
revoke all on function juntia_private.distribution_raise(text,text,text) from public,anon,authenticated;
grant execute on function juntia_private.distribution_raise(text,text,text) to authenticated;

-- =====================================================================================================================
-- Parte 2 · Componente 1: lo que rige un mes (ADR-021 §4.7; R9, puntos 1–4 y 7). Invoker, SQL estándar, como
-- authenticated: la persona de auth.uid(), el día de distribution_today(), el horizonte como literal (F173-2).
-- Devuelve {version, revision_id, rule: {kind, month, base: {state, amount_minor, written_on}}, allocations,
-- provision_goal_ids, shared_figure_minor}: lo guardado en la forma de la carga (F173-6).
-- =====================================================================================================================
create function juntia_private.distribution_effective(p_context text,p_month date) returns jsonb
language sql stable security invoker set search_path='' set enable_seqscan=off
begin atomic
 select juntia_private.distribution_raise('JT611','distributionInvalidPayload',null)
  where p_context is null or p_context not in ('me','us') or p_month is null or extract(day from p_month)<>1;
 select juntia_private.distribution_raise('JT604','distributionBeyondHorizon',
   ((date_trunc('month',juntia_private.distribution_today()::timestamp)+interval '12 months')::date)::text)
  where p_month>(date_trunc('month',juntia_private.distribution_today()::timestamp)+interval '12 months')::date;
 select juntia_private.distribution_raise('JT605','distributionNotFound',null)
  where (select auth.uid()) is null or (p_context='us' and not exists(select 1 from juntia_data.group_members gm
   where gm.user_id=(select auth.uid()) and gm.status='active' and juntia_private.is_couple_member(gm.group_id)));
 -- La raíz por ramas, cada una por su índice único (owner_user_id o group_id), para que una lectura de Nosotros no
 -- recorra raíces de Yo (B1 del veredicto de GPT sobre bdbf092; enable_seqscan=off es el atributo de las cinco lecturas).
 with root as (
  select d.id,d.version from juntia_data.distributions d
  where p_context='me' and d.owner_user_id=(select auth.uid())
  union all
  select d.id,d.version from juntia_data.distributions d
  where p_context='us' and d.group_id=(select gm.group_id from juntia_data.group_members gm
    where gm.user_id=(select auth.uid()) and gm.status='active' and juntia_private.is_couple_member(gm.group_id))),
 std as (
  select s.base_mode,s.base_minor,s.base_written_on from root,juntia_data.distribution_revisions s
  where s.distribution_id=root.id and s.kind='standing' and s.month<=p_month order by s.seq desc,s.part desc limit 1),
 -- La revisión que rige: primero su id, con las sondas del índice, y después una sonda de la clave primaria (falla 1 de la
 -- revalidación 1: r.id=coalesce(…) correlacionado con root se planificaba como recorrido completo de la clave primaria).
 -- El offset 0 impide que la lateral se aplane (revalidación 2: aplanada, el coalesce volvía a la condición y, como con
 -- la RLS no es a prueba de fugas, quedaba como filtro de un recorrido completo de distribution_revisions_pkey).
 rv as (
  select r.id,r.kind,r.month,r.base_mode,r.base_minor,r.base_written_on
  from root cross join lateral (select coalesce(
   (select a.id from (select x.id,x.kind from juntia_data.distribution_revisions x where x.distribution_id=root.id and x.month=p_month
     and x.kind in ('adjustment','adjustment_cleared') order by x.seq desc,x.part desc limit 1) a where a.kind='adjustment'),
   (select s.id from juntia_data.distribution_revisions s where s.distribution_id=root.id and s.kind='standing' and s.month<=p_month
     order by s.seq desc,s.part desc limit 1)) as id offset 0) k
  join juntia_data.distribution_revisions r on r.id=k.id)
 select jsonb_build_object(
  'version',(select root.version from root),
  'revision_id',(select rv.id from rv),
  'rule',(select jsonb_build_object('kind',rv.kind,'month',rv.month,'base',
    case when rv.base_mode='own' then jsonb_build_object('state','own','amount_minor',rv.base_minor::text,'written_on',rv.base_written_on)
     when rv.base_mode='inherit' and (select std.base_mode from std)='own'
      then jsonb_build_object('state','inherited','amount_minor',(select std.base_minor::text from std),'written_on',(select std.base_written_on from std))
     else jsonb_build_object('state','none','amount_minor',null,'written_on',null) end) from rv),
  'allocations',coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('destination',a.destination,'goal_id',a.goal_id,'label',a.label,
     'amount_minor',a.amount_minor::text)) order by array_position(array['day_to_day','commitments','goal','other'],a.destination),a.goal_id,a.label)
    -- Las asignaciones de la revisión por los dos índices parciales existentes (no hay uno completo por revision_id).
    from rv,lateral (select x.destination,x.goal_id,x.label,x.amount_minor from juntia_data.distribution_allocations x where x.revision_id=rv.id and x.destination<>'goal'
     union all select x.destination,x.goal_id,x.label,x.amount_minor from juntia_data.distribution_allocations x where x.revision_id=rv.id and x.destination='goal') a),'[]'::jsonb),
  'provision_goal_ids',coalesce((select jsonb_agg(k.goal_id order by k.goal_id) from rv join juntia_data.distribution_provision_marks k on k.revision_id=rv.id),'[]'::jsonb),
  'shared_figure_minor',case when p_context='me' then (select f.amount_minor::text from rv join juntia_data.distribution_shared_figures f on f.revision_id=rv.id) end);
end;
revoke all on function juntia_private.distribution_effective(text,date) from public,anon;
grant execute on function juntia_private.distribution_effective(text,date) to authenticated;

-- =====================================================================================================================
-- Parte 2 · Componente 2: lo ejecutado por destino y por meta, y «Pagado con meta» por destino (ADR-021 §4.1–§4.6;
-- R13; F173-6). Una sola sentencia que replica los hechos de metric_months y goal_activity (gastos active, partes,
-- aportes, retiros y usos no anulados; el vínculo ordinario vigente a una regla del mismo contexto, §4.5) y reparte
-- cada uno por la tabla de §4.2 (Yo) o §4.3 (Nosotros). La revisión que recibe tiene que ser de la raíz de quien llama
-- en ese contexto (R9, punto 5); nula clasifica sin marcas ni «Lo de Nosotros». Un mes futuro devuelve nulo (FR-056).
-- =====================================================================================================================
create function juntia_private.distribution_executed(p_context text,p_month date,p_revision_id uuid) returns jsonb
language sql stable security invoker set search_path='' set enable_seqscan=off
begin atomic
 select juntia_private.distribution_raise('JT611','distributionInvalidPayload',null)
  where p_context is null or p_context not in ('me','us') or p_month is null or extract(day from p_month)<>1;
 select juntia_private.distribution_raise('JT605','distributionNotFound',null)
  where (select auth.uid()) is null
   or (p_context='us' and not exists(select 1 from juntia_data.group_members gm
    where gm.user_id=(select auth.uid()) and gm.status='active' and juntia_private.is_couple_member(gm.group_id)))
   or (p_revision_id is not null and not exists(select 1 from juntia_data.distribution_revisions r join juntia_data.distributions d on d.id=r.distribution_id
    where r.id=p_revision_id and ((p_context='me' and d.owner_user_id=(select auth.uid())) or (p_context='us' and juntia_private.is_couple_member(d.group_id)))));
 with prm as (
  select (select auth.uid()) as uid,p_month as m,(p_month+interval '1 month')::date as m_next,
   p_month<=date_trunc('month',juntia_private.distribution_today()::timestamp)::date as readable,
   case when p_context='us' then (select gm.group_id from juntia_data.group_members gm
    where gm.user_id=(select auth.uid()) and gm.status='active' and juntia_private.is_couple_member(gm.group_id)) end as gid,
   (p_context='me' and exists(select 1 from juntia_data.distribution_shared_figures f where f.revision_id=p_revision_id and f.amount_minor is not null)) as s),
 marks as (
  select k.goal_id from juntia_data.distribution_provision_marks k where k.revision_id=p_revision_id),
 -- Hechos sobre un gasto: el gasto (o la parte propia) con su importe, y cada uso aplicado con su importe en negativo y
 -- como «Pagado con meta» (en Yo, el uso de los fondos propios; en Nosotros, todo el uso de metas compartidas).
 tx_facts as (
  select t.id,t.group_id,t.owner_user_id,t.amount_minor::numeric as amount,0::numeric as paid
  from prm,juntia_data.transactions t
  where prm.readable and p_context='me' and t.type='expense' and t.status='active' and t.owner_user_id=prm.uid
   and t.transaction_date>=prm.m and t.transaction_date<prm.m_next
  union all
  select t.id,t.group_id,t.owner_user_id,a.amount_minor::numeric,0
  from prm,juntia_data.transactions t join juntia_data.transaction_allocations a on a.transaction_id=t.id
  where prm.readable and p_context='me' and t.type='expense' and t.status='active' and t.group_id is not null and a.user_id=prm.uid
   and t.transaction_date>=prm.m and t.transaction_date<prm.m_next
  union all
  select t.id,t.group_id,t.owner_user_id,t.amount_minor::numeric,0
  from prm,juntia_data.transactions t
  where prm.readable and p_context='us' and t.type='expense' and t.status='active' and t.group_id=prm.gid
   and t.transaction_date>=prm.m and t.transaction_date<prm.m_next
  union all
  select t.id,t.group_id,t.owner_user_id,-ua.amount_minor::numeric,ua.amount_minor::numeric
  from prm,juntia_data.goal_ledger_entries e join juntia_data.goal_usage_allocations ua on ua.entry_id=e.id
   join juntia_data.transactions t on t.id=e.transaction_id
  where prm.readable and p_context='me' and e.kind='usage' and ua.member_user_id=prm.uid
   and t.transaction_date>=prm.m and t.transaction_date<prm.m_next
   and not exists(select 1 from juntia_data.goal_ledger_entries v where v.voids_entry_id=e.id)
  union all
  select t.id,t.group_id,t.owner_user_id,-e.amount_minor::numeric,e.amount_minor::numeric
  from prm,juntia_data.goal_ledger_entries e join juntia_data.savings_goals g on g.id=e.goal_id
   join juntia_data.transactions t on t.id=e.transaction_id
  where prm.readable and p_context='us' and e.kind='usage' and g.group_id=prm.gid
   and t.transaction_date>=prm.m and t.transaction_date<prm.m_next
   and not exists(select 1 from juntia_data.goal_ledger_entries v where v.voids_entry_id=e.id)),
 -- Aportes y retiros no anulados del mes: en Yo, los propios; en Nosotros, los de las metas compartidas de la pareja.
 goal_facts as (
  select e.goal_id,g.group_id as goal_group,case when e.kind='contribution' then e.amount_minor else -e.amount_minor end::numeric as amount
  from prm,juntia_data.goal_ledger_entries e join juntia_data.savings_goals g on g.id=e.goal_id
  where prm.readable and e.kind in ('contribution','withdrawal') and e.entry_date>=prm.m and e.entry_date<prm.m_next
   and ((p_context='me' and e.member_user_id=prm.uid) or (p_context='us' and g.group_id=prm.gid))
   and not exists(select 1 from juntia_data.goal_ledger_entries v where v.voids_entry_id=e.id)),
 facts as (
  select case when x.group_id is not null and prm.s then 'shared'
    when exists(select 1 from juntia_data.recurring_occurrence_links l join juntia_data.recurring_occurrences o on o.id=l.occurrence_id
      join juntia_data.recurring_rules r on r.id=o.rule_id
      where l.transaction_id=x.id and l.superseded_at is null
       and ((x.group_id is null and r.group_id is null and r.owner_user_id=x.owner_user_id) or (x.group_id is not null and r.group_id=x.group_id)))
     then 'commitments'
    else 'day_to_day' end as shown_as,null::uuid as goal_id,x.amount,x.paid
  from prm,tx_facts x
  union all
  select case when p_context='me' and f.goal_group is not null then case when prm.s then 'shared' else 'goals' end
    when f.goal_id in (select marks.goal_id from marks) then 'provisions' else 'goals' end,
   case when p_context='me' and f.goal_group is not null and prm.s then null else f.goal_id end,f.amount,0
  from prm,goal_facts f),
 agg as (
  select f.shown_as,f.goal_id,sum(f.amount) as executed,sum(f.paid) as paid from facts f group by f.shown_as,f.goal_id)
 select case when not (select prm.readable from prm) then null else
  coalesce((select jsonb_agg(jsonb_build_object('shown_as',a.shown_as,'goal_id',a.goal_id,'executed_minor',a.executed::text,
    'paid_with_goal_minor',case when a.paid<>0 then a.paid::text end)
   order by array_position(array['day_to_day','commitments','provisions','goals','shared','other'],a.shown_as),a.goal_id) from agg a),'[]'::jsonb) end;
end;
revoke all on function juntia_private.distribution_executed(text,date,uuid) from public,anon;
grant execute on function juntia_private.distribution_executed(text,date,uuid) to authenticated;

-- =====================================================================================================================
-- Parte 2 · La proyección (ADR-021 §2.3 y §4.7; R7–R9; F173-2; I-1): la única puerta a distribution_shared_figures.
-- Definer de juntia_figures_reader, que solo tiene el juego completo de contracts/db-api.md. Nunca enumera la pareja:
-- recibe de active_partner_id() solo la identidad de la otra integrante activa (A1); resuelve por persona, sobre
-- todas sus filas visibles, y solo devuelve los pares (user_id, mes) cuya fila que rige es
-- de la pareja activa de quien llama y tiene importe. Con p_bounds y p_limit, los cambios de cifra anteriores a cada
-- límite (R7), con sus tramos (R8). La validación va antes de leer ninguna fila (precisión p_bounds; desviación 3: la
-- lista vacía y el user_id repetido son JT611). Un user_id que no puede ver se ignora.
-- =====================================================================================================================
grant create on schema juntia_private to juntia_figures_reader;
grant juntia_figures_reader to postgres;
create function juntia_private.distribution_figures(p_from date,p_to date,p_bounds jsonb default null,p_limit integer default null) returns jsonb
language plpgsql stable security definer set search_path='' set enable_seqscan=off as $$
declare
 v_uid uuid:=juntia_private.current_uid();
 v_cur date:=date_trunc('month',juntia_private.distribution_today()::timestamp)::date;
 v_last date; v_bound jsonb; v_user uuid; v_ch record; v_segments jsonb; v_months jsonb; v_changes jsonb:='[]'::jsonb;
 v_partner uuid; v_couple uuid;
begin
 v_last:=(v_cur+interval '12 months')::date;
 if p_from is null or p_to is null or extract(day from p_from)<>1 or extract(day from p_to)<>1 or p_from>p_to then
  raise exception using errcode='JT611',message='distributionInvalidPayload';
 end if;
 if p_to>v_last then raise exception using errcode='JT604',message='distributionBeyondHorizon',detail=v_last::text; end if;
 if (extract(year from p_to)*12+extract(month from p_to))-(extract(year from p_from)*12+extract(month from p_from))>24 then
  raise exception using errcode='JT611',message='distributionInvalidPayload';
 end if;
 if (p_bounds is null)<>(p_limit is null) or p_limit<1 or p_limit>50 then
  raise exception using errcode='JT611',message='distributionInvalidPayload';
 end if;
 if p_bounds is not null then
  if jsonb_typeof(p_bounds)<>'array' then raise exception using errcode='JT611',message='distributionInvalidPayload'; end if;
  if jsonb_array_length(p_bounds)<1 or jsonb_array_length(p_bounds)>2 then raise exception using errcode='JT611',message='distributionInvalidPayload'; end if;
  for v_bound in select x.value from jsonb_array_elements(p_bounds) x loop
   if jsonb_typeof(v_bound)<>'object' then raise exception using errcode='JT611',message='distributionInvalidPayload'; end if;
   if (select array_agg(k order by k) from jsonb_object_keys(v_bound) k) is distinct from array['before_rank','before_us','own_rank','user_id']
    or jsonb_typeof(v_bound->'user_id')<>'string'
    or (v_bound->>'user_id') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    or jsonb_typeof(v_bound->'before_us')<>'number' or (v_bound->>'before_us') !~ '^[0-9]{1,19}$'
    or jsonb_typeof(v_bound->'before_rank')<>'number' or (v_bound->>'before_rank') !~ '^[0-2]$'
    or jsonb_typeof(v_bound->'own_rank')<>'number' or (v_bound->>'own_rank') !~ '^[0-2]$' then
    raise exception using errcode='JT611',message='distributionInvalidPayload';
   end if;
   if (v_bound->>'before_us')::numeric>9223372036854775807 then raise exception using errcode='JT611',message='distributionInvalidPayload'; end if;
  end loop;
  if (select count(distinct lower(x.value->>'user_id')) from jsonb_array_elements(p_bounds) x)<>jsonb_array_length(p_bounds) then
   raise exception using errcode='JT611',message='distributionInvalidPayload';
  end if;
 end if;
 if v_uid is null then raise exception using errcode='JT605',message='distributionNotFound'; end if;
 -- La pareja activa, una sola vez por llamada (A1): la usa people.
 v_partner:=juntia_private.active_partner_id();
 -- La pareja activa, una sola vez por llamada (opción 4 de la revalidación 2 de F-1): las filas de la cifra se comparan
 -- con ella en lugar de comprobar la pertenencia fila por fila (equivale: a lo sumo una membresía activa por persona).
 v_couple:=juntia_private.active_couple_id();

 -- La cifra por persona y mes (§2.3, con la regla de §3.2), solo de la pareja activa de quien llama y con importe.
 -- Estructura (R10, punto 1; T018): las personas son quien llama y su pareja activa, con una sonda cada una; la fila que rige cada mes sale de sondas del índice
 -- (user_id, kind, month, seq desc, part desc) que leen una fila cada una, nunca de todas las filas de la persona: el ajuste
 -- (o su retirada) más reciente del mes, con una sonda por clase porque el índice no ordena entre clases; y la vigente, con
 -- una sonda hacia atrás que da el último mes con vigente hasta m y otra que da, en ese mes, la de mayor seq.
 -- people: quien llama y su pareja activa (active_partner_id, evaluada una vez por llamada), cada una solo si tiene alguna
 -- fila, con una sonda de una fila del índice. Nunca recorre distribution_shared_figures (falla 1 de T018; A1 del
 -- veredicto de GPT sobre bdbf092).
 with known as (
  select v_uid as user_id where v_uid is not null
  union all
  select v_partner where v_partner is not null),
 people as (
  select k.user_id from known k
  where exists(select 1 from juntia_data.distribution_shared_figures f where f.user_id=k.user_id limit 1)),
 cal as (select gs::date as m from generate_series(p_from::timestamp,p_to::timestamp,interval '1 month') gs),
 res as (
  select p.user_id,cal.m,
   case when ad.kind='adjustment' then ad.group_id else st.group_id end as gid,
   case when ad.kind='adjustment' then ad.amount_minor else st.amount_minor end as amount
  from people p cross join cal
  left join lateral (
   select x.kind,x.group_id,x.amount_minor from (
    (select r.kind,r.seq,r.part,r.group_id,r.amount_minor from juntia_data.distribution_shared_figures r
     where r.user_id=p.user_id and r.kind='adjustment' and r.month=cal.m order by r.seq desc,r.part desc limit 1)
    union all
    (select r.kind,r.seq,r.part,r.group_id,r.amount_minor from juntia_data.distribution_shared_figures r
     where r.user_id=p.user_id and r.kind='adjustment_cleared' and r.month=cal.m order by r.seq desc,r.part desc limit 1)) x
   order by x.seq desc,x.part desc limit 1) ad on true
  left join lateral (
   select r.group_id,r.amount_minor
   from (select coalesce((select s.month from juntia_data.distribution_shared_figures s where s.user_id=p.user_id and s.kind='standing' and s.month<=cal.m
     order by s.month desc limit 1),'-infinity'::date) as m offset 0) km,
    lateral (select r.group_id,r.amount_minor from juntia_data.distribution_shared_figures r
     where r.user_id=p.user_id and r.kind='standing' and r.month=km.m
     order by r.seq desc,r.part desc limit 1) r) st on true)
 select coalesce(jsonb_agg(jsonb_build_object('user_id',res.user_id,'month',res.m,'amount_minor',res.amount::text) order by res.user_id,res.m),'[]'::jsonb)
 into v_months from res where res.amount is not null and res.gid is not null and res.gid=v_couple;

 -- Los cambios de cifra anteriores a cada límite (R7), una entrada por operación, con sus tramos (R8).
 if p_bounds is not null then
  for v_bound in select x.value from jsonb_array_elements(p_bounds) x loop
   v_user:=(v_bound->>'user_id')::uuid;
   continue when not (v_user=v_uid or juntia_private.shares_couple_with(v_user));
   for v_ch in
    select c.seq,c.recorded_at from (
     select f.seq,max(f.recorded_at) as recorded_at from juntia_data.distribution_shared_figures f
     -- Solo los cambios hechos en la pareja activa de quien llama: changes_figure se calcula contra la pareja activa al
     -- escribir (§2.3), y todas las filas de una operación llevan su group_id. Los de una pareja anterior no son de este
     -- historial y darían una entrada sin tramos (R8.8) con la fecha de algo ajeno a esta pareja.
     where f.user_id=v_user and f.changes_figure and f.group_id=v_couple group by f.seq) c
    where (extract(epoch from c.recorded_at)*1000000)::bigint<(v_bound->>'before_us')::numeric
     or ((extract(epoch from c.recorded_at)*1000000)::bigint=(v_bound->>'before_us')::numeric
      and (v_bound->>'own_rank')::integer>(v_bound->>'before_rank')::integer)
    order by c.recorded_at desc limit p_limit
   loop
    with prm as (select date_trunc('month',(v_ch.recorded_at at time zone 'America/Bogota'))::date as wm),
    -- R8, punto 8, y la estructura de T018: no todas las filas con seq < k, sino solo las que pueden regir algún mes de wm
    -- a wm + 13 (el último ajuste de cada clase en cada mes y la última vigente), con sondas de una fila del índice. Una
    -- vigente lleva el mes en que se escribió, así que la última antes de k está en wm o en el último mes anterior con
    -- vigente; ningún ajuste anterior o igual a k pasa de wm + 12. El gemelo elige entre ellas lo mismo que entre todas.
    -- Errata de la revalidación 2 de F-1: el mes de la última vigente se resuelve en su propia lateral (offset 0, para que
    -- no se aplane) y la sonda lo compara como columna. Con la RLS, un coalesce en la condición no es a prueba de fugas,
    -- así que quedaba como filtro detrás de las políticas y la sonda recorría todas las vigentes anteriores a k.
    -- Las dos sondas del mes (la vigente en wm y el último mes anterior con vigente) se evalúan siempre, en columnas de su
    -- propia lateral, y solo después se elige con coalesce: con coalesce directo, la segunda solo corría si la primera no
    -- encontraba nada, así que el número de sondas dependía de las vigentes privadas del mes (criterio revisado de T018,
    -- D7.2: las sondas las fijan los meses, las personas y los cambios, no las operaciones privadas).
    -- Revalidación 4 de F-1: sin vigente que rija el mes, la clave de la sonda final era nula, y el btree descarta una
    -- búsqueda con clave nula sin bajar por el índice (no cuenta idx_scan), así que el contador dependía de las vigentes
    -- privadas. Con el centinela '-infinity' (month es date) la sonda baja siempre y, como ningún month es -infinity, no
    -- encuentra filas, igual que con la clave nula. Lo mismo en la vigente de cada mes de la parte de meses (km).
    r_before as (
     select y.kind,y.month,y.seq,y.part,coalesce(y.group_id=v_couple,false) as in_couple,y.amount_minor from (
      select a.* from prm,generate_series(prm.wm::timestamp,(prm.wm+interval '13 months')::timestamp,interval '1 month') gm(m),
       lateral (select r.kind,r.month,r.seq,r.part,r.group_id,r.amount_minor from juntia_data.distribution_shared_figures r
        where r.user_id=v_user and r.kind='adjustment' and r.month=gm.m::date and r.seq<v_ch.seq order by r.seq desc,r.part desc limit 1) a
      union all
      select a.* from prm,generate_series(prm.wm::timestamp,(prm.wm+interval '13 months')::timestamp,interval '1 month') gm(m),
       lateral (select r.kind,r.month,r.seq,r.part,r.group_id,r.amount_minor from juntia_data.distribution_shared_figures r
        where r.user_id=v_user and r.kind='adjustment_cleared' and r.month=gm.m::date and r.seq<v_ch.seq order by r.seq desc,r.part desc limit 1) a
      union all
      select v.* from prm,
       lateral (select
          (select prm.wm where exists(select 1 from juntia_data.distribution_shared_figures s where s.user_id=v_user and s.kind='standing' and s.month=prm.wm and s.seq<v_ch.seq)) as here,
          (select s.month from juntia_data.distribution_shared_figures s where s.user_id=v_user and s.kind='standing' and s.month<prm.wm order by s.month desc limit 1) as earlier
         offset 0) k0,
       lateral (select coalesce(k0.here,k0.earlier,'-infinity'::date) as m offset 0) k,
       lateral (select r.kind,r.month,r.seq,r.part,r.group_id,r.amount_minor from juntia_data.distribution_shared_figures r
        where r.user_id=v_user and r.kind='standing' and r.month=k.m and r.seq<v_ch.seq
        order by r.seq desc,r.part desc limit 1) v) y),
    r_after as (
     select y.kind,y.month,y.seq,y.part,coalesce(y.group_id=v_couple,false) as in_couple,y.amount_minor from (
      select a.* from prm,generate_series(prm.wm::timestamp,(prm.wm+interval '13 months')::timestamp,interval '1 month') gm(m),
       lateral (select r.kind,r.month,r.seq,r.part,r.group_id,r.amount_minor from juntia_data.distribution_shared_figures r
        where r.user_id=v_user and r.kind='adjustment' and r.month=gm.m::date and r.seq<=v_ch.seq order by r.seq desc,r.part desc limit 1) a
      union all
      select a.* from prm,generate_series(prm.wm::timestamp,(prm.wm+interval '13 months')::timestamp,interval '1 month') gm(m),
       lateral (select r.kind,r.month,r.seq,r.part,r.group_id,r.amount_minor from juntia_data.distribution_shared_figures r
        where r.user_id=v_user and r.kind='adjustment_cleared' and r.month=gm.m::date and r.seq<=v_ch.seq order by r.seq desc,r.part desc limit 1) a
      union all
      select v.* from prm,
       lateral (select
          (select prm.wm where exists(select 1 from juntia_data.distribution_shared_figures s where s.user_id=v_user and s.kind='standing' and s.month=prm.wm and s.seq<=v_ch.seq)) as here,
          (select s.month from juntia_data.distribution_shared_figures s where s.user_id=v_user and s.kind='standing' and s.month<prm.wm order by s.month desc limit 1) as earlier
         offset 0) k0,
       lateral (select coalesce(k0.here,k0.earlier,'-infinity'::date) as m offset 0) k,
       lateral (select r.kind,r.month,r.seq,r.part,r.group_id,r.amount_minor from juntia_data.distribution_shared_figures r
        where r.user_id=v_user and r.kind='standing' and r.month=k.m and r.seq<=v_ch.seq
        order by r.seq desc,r.part desc limit 1) v) y),
   -- @twin: distribution_spans
   ms as (
    select gs::date as m from prm,generate_series(prm.wm::timestamp,(greatest(prm.wm,(select max(a.month) from r_after a))+interval '1 month')::timestamp,interval '1 month') gs),
   vals as (
    select ms.m,
     case when ab.kind='adjustment' then case when ab.in_couple then ab.amount_minor end
      else case when sb.in_couple then sb.amount_minor end end as bv,
     case when aa.kind='adjustment' then case when aa.in_couple then aa.amount_minor end
      else case when sa.in_couple then sa.amount_minor end end as av
    from ms
    left join lateral (select b.kind,b.in_couple,b.amount_minor from r_before b where b.month=ms.m and b.kind in ('adjustment','adjustment_cleared') order by b.seq desc,b.part desc limit 1) ab on true
    left join lateral (select b.in_couple,b.amount_minor from r_before b where b.kind='standing' and b.month<=ms.m order by b.seq desc,b.part desc limit 1) sb on true
    left join lateral (select a.kind,a.in_couple,a.amount_minor from r_after a where a.month=ms.m and a.kind in ('adjustment','adjustment_cleared') order by a.seq desc,a.part desc limit 1) aa on true
    left join lateral (select a.in_couple,a.amount_minor from r_after a where a.kind='standing' and a.month<=ms.m order by a.seq desc,a.part desc limit 1) sa on true),
   chg as (
    select v.m,v.bv,v.av,(extract(year from v.m)*12+extract(month from v.m))::integer-row_number() over(partition by v.bv,v.av order by v.m) as isl
    from vals v where v.bv is distinct from v.av),
   spans as (
    select coalesce(jsonb_agg(jsonb_build_object('from',to_char(x.f,'YYYY-MM'),'to',case when x.t=(select max(ms.m) from ms) then null else to_char(x.t,'YYYY-MM') end,
     'before_minor',x.bv::text,'after_minor',x.av::text) order by x.f),'[]'::jsonb) as segments
    from (select min(c.m) as f,max(c.m) as t,c.bv,c.av from chg c group by c.isl,c.bv,c.av) x)
   -- @twin-end
    select spans.segments into v_segments from spans;
    v_changes:=v_changes||jsonb_build_array(jsonb_build_object('user_id',v_user,'recorded_at',v_ch.recorded_at,'segments',v_segments));
   end loop;
  end loop;
 end if;
 return jsonb_build_object('months',v_months,'changes',v_changes);
end $$;
alter function juntia_private.distribution_figures(date,date,jsonb,integer) owner to juntia_figures_reader;
revoke all on function juntia_private.distribution_figures(date,date,jsonb,integer) from public,anon;
grant execute on function juntia_private.distribution_figures(date,date,jsonb,integer) to authenticated;
revoke juntia_figures_reader from postgres;
revoke create on schema juntia_private from juntia_figures_reader;

-- =====================================================================================================================
-- Parte 2 · Lectura expuesta 1: la pantalla de un contexto y un mes (ADR-021 §4.7; contracts/db-api.md). Una sola
-- llamada, una sola instantánea: compone los dos componentes con la MISMA revisión efectiva y, en us, la proyección.
-- Lo guardado (allocations, provision_goal_ids, shared_figure_minor) y lo que se muestra (destinations), sin cálculos
-- financieros en el cliente (F173-6). executed_minor: "0" calculado en una fila que la revisión muestra, en un mes
-- pasado o en curso, sin hechos; nulo en un mes futuro y en other (desviación 4). La membresía y el rango de los dos
-- integrantes los lee esta capa invoker con las políticas de P0; la proyección no los enumera (F173-2).
-- La marca de la costura de pruebas (N-3) es un literal, no un comentario: el cuerpo SQL estándar no guarda comentarios
-- y pg_get_functiondef solo devuelve lo que se guardó.
-- =====================================================================================================================
create function public.distribution_screen(p_context text,p_month date) returns jsonb
language sql stable security invoker set search_path='' set enable_seqscan=off
begin atomic
 select juntia_private.distribution_raise('JT611','distributionInvalidPayload',null)
  where p_context is null or p_context not in ('me','us') or p_month is null or extract(day from p_month)<>1;
 select juntia_private.distribution_raise('JT604','distributionBeyondHorizon',
   ((date_trunc('month',juntia_private.distribution_today()::timestamp)+interval '12 months')::date)::text)
  where p_month>(date_trunc('month',juntia_private.distribution_today()::timestamp)+interval '12 months')::date;
 select juntia_private.distribution_raise('JT605','distributionNotFound',null)
  where (select auth.uid()) is null or (p_context='us' and not exists(select 1 from juntia_data.group_members gm
   where gm.user_id=(select auth.uid()) and gm.status='active' and juntia_private.is_couple_member(gm.group_id)));
 with cur as (
  select juntia_private.distribution_today() as today,date_trunc('month',juntia_private.distribution_today()::timestamp)::date as m),
 eff as (
  select juntia_private.distribution_effective(p_context,p_month) as j),
 seam as (
  select '-- @test-seam: between-components'::text as anchor),
 exe as (
  select juntia_private.distribution_executed(p_context,p_month,(select (eff.j->>'revision_id')::uuid from eff)) as j),
 fig as (
  select case when p_context='us' then juntia_private.distribution_figures(p_month,p_month) end as j),
 asg as (
  select case when a.value->>'destination'='goal' then case when (eff.j->'provision_goal_ids') ? (a.value->>'goal_id') then 'provisions' else 'goals' end
    else a.value->>'destination' end as shown_as,
   (a.value->>'goal_id')::uuid as goal_id,a.value->>'label' as label,a.value->>'amount_minor' as assigned
  from eff,jsonb_array_elements(eff.j->'allocations') a
  union all
  select 'provisions',(k.value#>>'{}')::uuid,null,null
  from eff,jsonb_array_elements(eff.j->'provision_goal_ids') k
  where not exists(select 1 from jsonb_array_elements(eff.j->'allocations') a where a.value->>'goal_id'=k.value#>>'{}')
  union all
  select 'shared',null,null,eff.j->>'shared_figure_minor'
  from eff where p_context='me' and eff.j->>'shared_figure_minor' is not null),
 ex as (
  select x.value->>'shown_as' as shown_as,(x.value->>'goal_id')::uuid as goal_id,x.value->>'executed_minor' as executed,
   x.value->>'paid_with_goal_minor' as paid
  from exe,jsonb_array_elements(coalesce(exe.j,'[]'::jsonb)) x),
 dest as (
  select coalesce(s.shown_as,e.shown_as) as shown_as,coalesce(s.goal_id,e.goal_id) as goal_id,s.label,s.assigned,
   case when p_month>(select cur.m from cur) or coalesce(s.shown_as,e.shown_as)='other' then null else coalesce(e.executed,'0') end as executed,
   case when p_month>(select cur.m from cur) then null else e.paid end as paid
  from asg s full join ex e on e.shown_as=s.shown_as
   and coalesce(e.goal_id,'00000000-0000-0000-0000-000000000000'::uuid)=coalesce(s.goal_id,'00000000-0000-0000-0000-000000000000'::uuid)),
 gids as (
  select dest.goal_id from dest where dest.goal_id is not null
  union select (a.value->>'goal_id')::uuid from eff,jsonb_array_elements(eff.j->'allocations') a where a.value ? 'goal_id'
  union select (k.value#>>'{}')::uuid from eff,jsonb_array_elements(eff.j->'provision_goal_ids') k),
 mem as (
  select m.user_id,row_number() over(order by m.user_id)::integer as rank
  from juntia_data.group_members gm join juntia_data.group_members m on m.group_id=gm.group_id and m.status='active'
  where p_context='us' and gm.user_id=(select auth.uid()) and gm.status='active' and juntia_private.is_couple_member(gm.group_id))
 select jsonb_build_object(
  'context',p_context,'month',p_month,'today',(select cur.today from cur),'current_month',(select cur.m from cur),
  'horizon_last_month',((select cur.m from cur)+interval '12 months')::date,
  'version',eff.j->'version','effective_revision_id',eff.j->'revision_id','rule',eff.j->'rule',
  'allocations',eff.j->'allocations','provision_goal_ids',eff.j->'provision_goal_ids',
  'shared_figure_minor',case when p_context='me' then eff.j->'shared_figure_minor' end,
  'goals',coalesce((select jsonb_agg(jsonb_build_object('id',g.id,'name',g.name,'active',g.status='active','has_target_month',g.target_month is not null)
    order by g.name collate "C",g.created_at,g.id) from gids join juntia_data.savings_goals g on g.id=gids.goal_id),'[]'::jsonb),
  'destinations',coalesce((select jsonb_agg(jsonb_build_object('shown_as',d.shown_as,'goal_id',d.goal_id,'label',d.label,'assigned_minor',d.assigned,
    'executed_minor',d.executed,'paid_with_goal_minor',d.paid)
    order by array_position(array['day_to_day','commitments','provisions','goals','shared','other'],d.shown_as),d.goal_id) from dest d),'[]'::jsonb),
  'figures',case when p_context='us' then coalesce((select jsonb_agg(jsonb_build_object(
    'person',case when mem.user_id=(select auth.uid()) then 'me' else 'partner' end,'rank',mem.rank,'name',p.display_name,
    'amount_minor',(select x.value->>'amount_minor' from fig,jsonb_array_elements(fig.j->'months') x
     where (x.value->>'user_id')::uuid=mem.user_id and (x.value->>'month')::date=p_month)) order by mem.rank)
    from mem left join juntia_data.profiles p on p.user_id=mem.user_id),'[]'::jsonb) end)
 from eff,seam,fig;
end;
revoke all on function public.distribution_screen(text,date) from public,anon;
grant execute on function public.distribution_screen(text,date) to authenticated;

-- =====================================================================================================================
-- Parte 2 · Lectura expuesta 2: el historial, por páginas (ADR-021 §4.7; R7, R8, R15). En me, una fuente (rango 0):
-- las operaciones de Yo de quien llama, con su versión. En us, tres: la raíz de Nosotros (rango 0) y los cambios de
-- cifra de cada integrante (rangos 1 y 2 por user_id ascendente), por la proyección y sin versión. Cursor de R7 con una
-- clave por fuente; la validación entera va antes de leer ninguna fila (JT611). next_cursor es nulo cuando la página
-- trae menos entradas que p_limit; newest, solo en la primera página. Nunca seq, part, op crudo, identificadores de
-- revisión ni la versión de Yo en Nosotros; choice con el vocabulario de R15 (M-5).
-- =====================================================================================================================
create function public.distribution_history(p_context text,p_cursor text default null,p_limit integer default 20) returns jsonb
language sql stable security invoker set search_path='' set enable_seqscan=off
begin atomic
 select juntia_private.distribution_raise('JT611','distributionInvalidPayload',null)
  where p_context is null or p_context not in ('me','us') or p_limit is null or p_limit<1 or p_limit>50
   or not case
    when p_cursor is null then true
    when length(p_cursor)>512 or p_cursor !~ '^[A-Za-z0-9_-]+$' or length(p_cursor)%4=1 then false
    else (select case
      when encode(b.raw,'hex') !~ '^(0[1-9a-f]|[1-7][0-9a-f])*$' then false
      when not pg_input_is_valid(convert_from(b.raw,'UTF8'),'jsonb') then false
      else (select case
        when jsonb_typeof(q.j)<>'object' then false
        when (select array_agg(o.key order by o.key) from jsonb_each(q.j) o) is distinct from array['k','v'] then false
        when jsonb_typeof(q.j->'v')<>'number' or (q.j->>'v')<>'1' then false
        when jsonb_typeof(q.j->'k')<>'array' then false
        when jsonb_array_length(q.j->'k')<>case when p_context='us' then 3 else 1 end then false
        else not exists(select 1 from jsonb_array_elements(q.j->'k') e where case
         when jsonb_typeof(e.value)<>'array' then true
         when jsonb_array_length(e.value)<>2 then true
         when jsonb_typeof(e.value->0)<>'number' or (e.value->>0) !~ '^[0-9]{1,19}$' then true
         when (e.value->>0)::numeric>9223372036854775807 then true
         when jsonb_typeof(e.value->1)<>'number' or (e.value->>1) !~ '^[0-2]$' then true
         when (e.value->>1)::integer>case when p_context='us' then 2 else 0 end then true
         else false end)
        end from (select convert_from(b.raw,'UTF8')::jsonb as j) q)
      end from (select decode(translate(p_cursor,'-_','+/')||repeat('=',(4-length(p_cursor)%4)%4),'base64') as raw) b)
    end;
 select juntia_private.distribution_raise('JT605','distributionNotFound',null)
  where (select auth.uid()) is null or (p_context='us' and not exists(select 1 from juntia_data.group_members gm
   where gm.user_id=(select auth.uid()) and gm.status='active' and juntia_private.is_couple_member(gm.group_id)));
 with cfg as (
  select (select auth.uid()) as uid,
   (select gm.group_id from juntia_data.group_members gm
    where gm.user_id=(select auth.uid()) and gm.status='active' and juntia_private.is_couple_member(gm.group_id)) as gid,
   date_trunc('month',juntia_private.distribution_today()::timestamp)::date as cur,
   case when p_cursor is not null then
    convert_from(decode(translate(p_cursor,'-_','+/')||repeat('=',(4-length(p_cursor)%4)%4),'base64'),'UTF8')::jsonb->'k' end as k),
 keys as (
  select (x.i-1)::integer as src,(x.e->>0)::numeric as r_us,(x.e->>1)::integer as rk
  from cfg,jsonb_array_elements(cfg.k) with ordinality x(e,i)),
 root as (
  select d.id from cfg,juntia_data.distributions d where p_context='me' and d.owner_user_id=cfg.uid
  union all
  select d.id from cfg,juntia_data.distributions d where p_context='us' and d.group_id=cfg.gid),
 ops as (
  select r.seq,min(r.recorded_at) as recorded_at,(extract(epoch from min(r.recorded_at))*1000000)::bigint as r_us,
   (array_agg(r.op))[1] as op,(array_agg(r.created_by))[1] as created_by,(array_agg(r.month order by r.part desc))[1] as month
  from root join juntia_data.distribution_revisions r on r.distribution_id=root.id group by r.seq),
 ops_page as (
  select o.* from ops o left join keys k on k.src=0
  where k.src is null or o.r_us<k.r_us
  order by o.recorded_at desc limit p_limit),
 mem as (
  select m.user_id,row_number() over(order by m.user_id)::integer as rank
  from cfg join juntia_data.group_members m on m.group_id=cfg.gid and m.status='active' where p_context='us'),
 bounds as (
  select jsonb_agg(jsonb_build_object('user_id',mem.user_id,'before_us',coalesce(k.r_us,9223372036854775807),'before_rank',coalesce(k.rk,0),
   'own_rank',mem.rank)) as b
  from mem left join keys k on k.src=mem.rank),
 fig as (
  select case when p_context='us' and (select bounds.b from bounds) is not null
   then juntia_private.distribution_figures((select cfg.cur from cfg),(select cfg.cur from cfg),(select bounds.b from bounds),p_limit) end as j),
 chg as (
  select (x.value->>'user_id')::uuid as user_id,(x.value->>'recorded_at')::timestamptz as recorded_at,x.value->'segments' as segments
  from fig,jsonb_array_elements(coalesce(fig.j->'changes','[]'::jsonb)) x),
 entries as (
  select o.recorded_at,o.r_us,0 as rank,'operation' as kind,case when p_context='us' then 'us' else 'me' end as source,
   case when o.created_by=cfg.uid then 'me' else 'partner' end as author,o.seq,o.op,o.month,null::jsonb as segments
  from ops_page o,cfg
  union all
  select c.recorded_at,(extract(epoch from c.recorded_at)*1000000)::bigint,mem.rank,'figure_change',
   case when c.user_id=cfg.uid then 'me' else 'partner' end,case when c.user_id=cfg.uid then 'me' else 'partner' end,
   null,null,null,c.segments
  from chg c join mem on mem.user_id=c.user_id,cfg),
 page as (
  select e.* from entries e order by e.r_us desc,e.rank asc limit p_limit),
 srcs as (
  select 0 as src union all select mem.rank from mem),
 oldest as (
  select p.r_us,p.rank from page p order by p.r_us asc,p.rank desc limit 1),
 nextk as (
  select coalesce(jsonb_agg(coalesce(
    (select jsonb_build_array(p.r_us,p.rank) from page p where p.rank=s.src order by p.r_us asc limit 1),
    (select jsonb_build_array(o.r_us,o.rank) from oldest o)) order by s.src),'[]'::jsonb) as k from srcs s),
 newest as (
  select coalesce(jsonb_agg(case when s.src=0 then (select jsonb_build_array(max(o.r_us),0) from ops o having count(*)>0)
    else (select jsonb_build_array(max((extract(epoch from c.recorded_at)*1000000)::bigint),s.src) from chg c join mem on mem.user_id=c.user_id
     where mem.rank=s.src having count(*)>0) end order by s.src),'[]'::jsonb) as k from srcs s)
 select jsonb_build_object(
  'entries',coalesce((select jsonb_agg(jsonb_build_object('source',p.source,'recorded_at',p.recorded_at,'author',p.author,'kind',p.kind,
    'operation',case when p.kind='operation' then jsonb_build_object(
     'choice',case p.op when 'create' then 'first_distribution' when 'from_this_month' then 'from_now_on' when 'only_this_month' then 'this_month_only'
      when 'future_adjustment' then 'one_future_month' when 'clear_adjustment' then 'adjustment_removed' when 'review_base' then 'base_reviewed' end,
     'month',p.month,'version_before',case when p.seq>1 then p.seq-1 end,'version_after',p.seq,
     'revisions',(select jsonb_agg(jsonb_build_object(
       'revision_ref',r.part,
       'revision_effect',case when r.kind='adjustment_cleared' and r.op='from_this_month' then 'month_adjustment_removed' else 'distribution_set' end,
       'month',r.month,
       'base',case when p_context='me' then jsonb_build_object('mode',r.base_mode,'amount_minor',r.base_minor::text,'written_on',r.base_written_on) end,
       'allocations',coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('destination',a.destination,'goal_id',a.goal_id,'label',a.label,
         'amount_minor',a.amount_minor::text)) order by array_position(array['day_to_day','commitments','goal','other'],a.destination),a.goal_id,a.label)
        from (select x.destination,x.goal_id,x.label,x.amount_minor from juntia_data.distribution_allocations x where x.revision_id=r.id and x.destination<>'goal'
         union all select x.destination,x.goal_id,x.label,x.amount_minor from juntia_data.distribution_allocations x where x.revision_id=r.id and x.destination='goal') a),'[]'::jsonb),
       'provision_goal_ids',coalesce((select jsonb_agg(k.goal_id order by k.goal_id) from juntia_data.distribution_provision_marks k where k.revision_id=r.id),'[]'::jsonb),
       'shared_figure_minor',case when p_context='me' then (select f.amount_minor::text from juntia_data.distribution_shared_figures f where f.revision_id=r.id) end)
       -- En us, sin las claves de Yo (contracts/db-api.md: nada de la base ni de la cifra propia en Nosotros).
       - case when p_context='me' then array[]::text[] else array['base','shared_figure_minor'] end
      order by r.part)
      from root join juntia_data.distribution_revisions r on r.distribution_id=root.id and r.seq=p.seq)) end,
    'segments',p.segments) order by p.r_us desc,p.rank asc) from page p),'[]'::jsonb),
  'next_cursor',case when (select count(*) from page)=p_limit then
    rtrim(translate(replace(encode(convert_to(jsonb_build_object('v',1,'k',(select nextk.k from nextk))::text,'UTF8'),'base64'),chr(10),''),'+/','-_'),'=') end,
  'newest',case when p_cursor is null then
    rtrim(translate(replace(encode(convert_to(jsonb_build_object('v',1,'k',(select newest.k from newest))::text,'UTF8'),'base64'),chr(10),''),'+/','-_'),'=') end);
end;
revoke all on function public.distribution_history(text,text,integer) from public,anon;
grant execute on function public.distribution_history(text,text,integer) to authenticated;
