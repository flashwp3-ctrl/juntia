-- 009 · Créditos y deudas · migración 2 de 2 (PR A, T009). ADR-022 §3, §4, §5, §7 y §8; Plan R5 a R7.
-- Solo funciones nuevas (create function): no redefine ninguna existente.
-- Parte 1: el recálculo de la tabla en PL/pgSQL (credit_schedule y credit_validate), la AUTORIDAD de aceptar o rechazar
--          una escritura (F178-01). Misma aritmética que src/domain/credits/schedule.ts, versión 1; pgTAP corre S1 a S8
--          contra las dos con las mismas cifras (18_credits.test.sql).
-- Parte 2: las seis escrituras (juntia_private.credit_*, definer de juntia_writer) y sus envoltorios public (invoker).
--          Orden en cada una (ADR-022 §5): 1. idempotencia (begin_write), antes de cualquier validación; 2. bloqueo del
--          crédito y versión esperada; 3. eventos leídos en esa misma transacción; 4. credit_validate sobre la tabla
--          COMPLETA con el cambio aplicado; 5. escritura, versión, auditoría y cierre de la idempotencia (finish_write).
-- Parte 3: las dos lecturas (credits_screen y credit_detail), invoker con la RLS de quien llama; un crédito ajeno da el
--          mismo error que uno inexistente (R6; FR-071).
-- Importes: minor en las tablas y como texto en las fronteras (rate_monthly_e18 también: supera 2^53, ADR-022 §10).

grant create on schema juntia_private to juntia_writer;

-- =====================================================================================================================
-- Parte 1 · El cálculo (invoker, inmutable; execute para juntia_writer, que los llama desde las escrituras).
-- =====================================================================================================================
-- §3.5: cuota teórica exacta, C = P·i / (1 − (1+i)^−n) = P·i·A / (10^18·(A − B)) con A = (10^18 + i)^n y B = 10^(18n),
-- redondeada al peso (empates hacia arriba); con i = 0, ⌊P / n⌋. Enteros exactos (numeric de escala 0 y div()).
create function juntia_private.credit_theoretical(p_balance numeric,p_months integer,p_i numeric) returns numeric
language plpgsql immutable parallel safe security invoker set search_path='' as $$
declare e18 constant numeric:=1000000000000000000; a numeric:=1; b numeric; k integer; num numeric; den numeric;
begin
 if p_months is null or p_months<=0 or p_balance<=0 then return 0; end if;
 if p_i=0 then return div(p_balance,p_months); end if;
 for k in 1..p_months loop a:=a*(e18+p_i); end loop;
 b:=('1'||repeat('0',18*p_months))::numeric;
 num:=p_balance*p_i*a; den:=e18*(a-b);
 return div(2*num+den,2*den);
end $$;

-- La tabla (ADR-022 §3 y §4; R1 a R4). p_credit es to_jsonb de una fila de credits (o la candidata); p_events, un arreglo
-- de to_jsonb de credit_events (los anulados no cuentan). En PESOS: los minor de las filas se dividen entre 100, exactos.
-- Reglas: interés = redondeo al peso de saldo·i/10^18 (único redondeo); cuota_ci = cuota del banco − seguros; la tabla
-- termina en la primera cuota cuyo saldo + interés no pasa de cuota_ci o en la última del tramo, que paga el saldo y su
-- interés. TODO evento con la fecha de una cuota va DESPUÉS de ella; entre eventos del mismo día: el extracto, luego la
-- cuota del banco y los seguros, y al final el abono; dentro de una clase, por created_at e id (R4).
-- Devuelve {violation: null | código, rows: [...], final_balance, paid_by_event, installment_count, tramo_balance,
-- tramo_months, final_installment, final_insurance}. La primera violación detiene el cálculo.
create function juntia_private.credit_schedule(p_credit jsonb,p_events jsonb) returns jsonb
language plpgsql immutable security invoker set search_path='' as $$
declare
 e18 constant numeric:=1000000000000000000;
 i numeric:=(p_credit->>'rate_monthly_e18')::numeric;
 first_due date:=(p_credit->>'first_due_date')::date;
 pay_day integer:=(p_credit->>'pay_day')::integer;
 bal numeric:=div((p_credit->>'principal_minor')::numeric,100);
 total numeric:=div((p_credit->>'installment_minor')::numeric,100);
 ins numeric:=div(coalesce((p_credit->>'insurance_minor')::numeric,0),100);
 n_end integer:=(p_credit->>'term_months')::integer;
 k integer:=1; paid_by_event boolean:=false; n_inst integer:=0;
 tramo_bal numeric; tramo_n integer;
 ev jsonb[]; q integer:=1; nev integer; e jsonb; due date;
 interest numeric; ci numeric; principal numeric; payment numeric; amount numeric; remaining integer; before_bal numeric;
 proj_bal numeric; proj_int numeric; cap integer; m integer;
 out_rows jsonb[]:='{}';
begin
 tramo_bal:=bal; tramo_n:=n_end;
 select coalesce(array_agg(x order by (x->>'effective_date')::date,
   case x->>'kind' when 'statement' then 0 when 'prepayment' then 2 else 1 end,
   (x->>'created_at')::timestamptz,(x->>'id')::uuid),'{}')
  into ev from jsonb_array_elements(coalesce(p_events,'[]'::jsonb)) x where x->>'voided_at' is null;
 nev:=coalesce(array_length(ev,1),0);
 loop
  due:=case when bal>0 and k<=n_end then juntia_private.credit_due_date(first_due,pay_day,k) end;
  if due is not null and (q>nev or (ev[q]->>'effective_date')::date>=due) then
   interest:=div(2*bal*i+e18,2*e18);
   if ins>total then return jsonb_build_object('violation','insurance_exceeds_installment','n',k); end if;
   ci:=total-ins;
   -- FR-025 también en la última cuota del tramo (F180-01), antes de que absorba el saldo. Espejo de schedule.ts.
   if ci<=interest and bal+interest>ci then return jsonb_build_object('violation','installment_below_interest','n',k); end if;
   if k=n_end or bal+interest<=ci then
    principal:=bal; payment:=bal+interest;
   else
    principal:=ci-interest; payment:=ci;
   end if;
   bal:=bal-principal; paid_by_event:=false; n_inst:=n_inst+1;
   out_rows:=array_append(out_rows,jsonb_build_object('kind','installment','n',k,'due_date',due,'interest',interest,
    'principal',principal,'payment',payment,'insurance',ins,'balance_after',bal));
   k:=k+1;
   continue;
  end if;
  exit when q>nev;
  e:=ev[q]; q:=q+1;
  amount:=div((e->>'amount_minor')::numeric,100);
  if e->>'kind'='prepayment' then
   if amount<=0 or amount>bal then
    return jsonb_build_object('violation','prepayment_exceeds_balance','event_id',e->>'id','date',e->>'effective_date');
   end if;
   -- «cuota» (corrección de PR B): las cuotas que le quedan a la tabla VIGENTE antes del abono, proyectadas con la
   -- cuota_ci vigente y con tope en el tramo; no las del plazo original. Espejo de remainingInstallments (schedule.ts).
   if e->>'prepayment_mode'='installment' then
    cap:=n_end-(k-1); remaining:=cap; proj_bal:=bal; m:=1;
    while m<=cap loop
     proj_int:=div(2*proj_bal*i+e18,2*e18);
     if m=cap or proj_bal+proj_int<=total-ins then remaining:=m; exit; end if;
     exit when total-ins<=proj_int;
     proj_bal:=proj_bal-(total-ins-proj_int); m:=m+1;
    end loop;
   end if;
   bal:=bal-amount;
   if e->>'prepayment_mode'='installment' and bal>0 then
    total:=juntia_private.credit_theoretical(bal,remaining,i)+ins;
    tramo_bal:=bal; tramo_n:=remaining;
    n_end:=(k-1)+remaining; -- el tramo nuevo termina en su última cuota (corrección de PR B)
   end if;
   if bal=0 then paid_by_event:=true; end if;
   out_rows:=array_append(out_rows,jsonb_build_object('kind','prepayment','event_id',e->>'id','date',e->>'effective_date',
    'amount',amount,'mode',e->>'prepayment_mode','balance_after',bal));
  elsif e->>'kind'='installment' then
   total:=amount;
  elsif e->>'kind'='insurance' then
   ins:=amount;
  elsif e->>'kind'='statement' and (e->>'is_anchor')::boolean then
   before_bal:=bal; bal:=amount; remaining:=(e->>'remaining_months')::integer;
   -- F180-02: el tramo nuevo empieza en el primer vencimiento posterior al ancla, aunque la tabla ya hubiera terminado.
   while juntia_private.credit_due_date(first_due,pay_day,k)<=(e->>'effective_date')::date loop k:=k+1; end loop;
   n_end:=(k-1)+remaining; tramo_bal:=bal; tramo_n:=remaining; paid_by_event:=(bal=0);
   out_rows:=array_append(out_rows,jsonb_build_object('kind','anchor','event_id',e->>'id','date',e->>'effective_date',
    'amount',amount,'calculated_before',before_bal,'difference',amount-before_bal,'balance_after',bal));
  end if;
 end loop;
 return jsonb_build_object('violation',null,'rows',to_jsonb(out_rows),'final_balance',bal,'paid_by_event',(bal=0 and paid_by_event),
  'installment_count',n_inst,'tramo_balance',tramo_bal,'tramo_months',tramo_n,'final_installment',total,'final_insurance',ins);
end $$;

-- La validación de una escritura (ADR-022 §4 y §5; FR-025, FR-031, FR-034), sobre la tabla COMPLETA con el cambio
-- aplicado: la tasa es la truncación exacta, la primera cuota cae en su día, ningún evento antes del inicio, ningún abono
-- ni extracto con fecha posterior a p_today, ningún evento nuevo (p_new_event_date) anterior al último punto de partida,
-- y luego credit_schedule. Devuelve lo de credit_schedule, con violation no nula si algo falla.
create function juntia_private.credit_validate(p_credit jsonb,p_events jsonb,p_today date,p_new_event_date date) returns jsonb
language plpgsql immutable security invoker set search_path='' as $$
declare e jsonb; start_date date:=(p_credit->>'start_date')::date; last_anchor date; d date;
begin
 if not juntia_private.credit_rate_is_exact((p_credit->>'rate_ea_millionths')::integer,(p_credit->>'rate_monthly_e18')::numeric) then
  return jsonb_build_object('violation','rate_not_exact');
 end if;
 if (p_credit->>'first_due_date')::date<=start_date
  or (p_credit->>'first_due_date')::date<>juntia_private.credit_due_date((p_credit->>'first_due_date')::date,(p_credit->>'pay_day')::integer,1) then
  return jsonb_build_object('violation','first_due_mismatch');
 end if;
 last_anchor:=start_date;
 for e in select x from jsonb_array_elements(coalesce(p_events,'[]'::jsonb)) x where x->>'voided_at' is null loop
  d:=(e->>'effective_date')::date;
  if d<start_date then return jsonb_build_object('violation','before_anchor','event_id',e->>'id'); end if;
  if e->>'kind' in ('prepayment','statement') and d>p_today then return jsonb_build_object('violation','future_event','event_id',e->>'id'); end if;
  if e->>'kind'='statement' and (e->>'is_anchor')::boolean and d>last_anchor then last_anchor:=d; end if;
 end loop;
 if p_new_event_date is not null and p_new_event_date<last_anchor then return jsonb_build_object('violation','before_anchor'); end if;
 return juntia_private.credit_schedule(p_credit,p_events);
end $$;

-- Una violación, como el error de la escritura (contracts: src/lib/db/errors.ts, JT7xx).
create function juntia_private.credit_raise_violation(p_result jsonb) returns void
language plpgsql immutable security invoker set search_path='' as $$
begin
 case p_result->>'violation'
  when 'prepayment_exceeds_balance' then raise exception using errcode='JT705',message='creditPrepaymentExceedsBalance';
  when 'installment_below_interest' then raise exception using errcode='JT706',message='creditInstallmentBelowInterest';
  when 'insurance_exceeds_installment' then raise exception using errcode='JT707',message='creditInsuranceExceedsInstallment';
  when 'future_event' then raise exception using errcode='JT708',message='creditEventInFuture';
  when 'before_anchor' then raise exception using errcode='JT709',message='creditEventBeforeAnchor';
  else raise exception using errcode='JT704',message='creditInvalid',detail=coalesce(p_result->>'violation','');
 end case;
end $$;

-- Un importe de la frontera: texto de dígitos, múltiplo de 100, hasta 99.999.999.900. Si no, JT704.
create function juntia_private.credit_amount(p_value text,p_allow_zero boolean) returns bigint
language plpgsql immutable security invoker set search_path='' as $$
declare v bigint;
begin
 if p_value is null or p_value !~ '^[0-9]{1,11}$' then raise exception using errcode='JT704',message='creditInvalid',detail='amount'; end if;
 v:=p_value::bigint;
 if v%100<>0 or v>99999999900 or (v=0 and not p_allow_zero) then raise exception using errcode='JT704',message='creditInvalid',detail='amount'; end if;
 return v;
end $$;

revoke all on function juntia_private.credit_theoretical(numeric,integer,numeric),juntia_private.credit_schedule(jsonb,jsonb),
 juntia_private.credit_validate(jsonb,jsonb,date,date),juntia_private.credit_raise_violation(jsonb),juntia_private.credit_amount(text,boolean)
 from public,anon,authenticated;
grant execute on function juntia_private.credit_theoretical(numeric,integer,numeric),juntia_private.credit_schedule(jsonb,jsonb),
 juntia_private.credit_validate(jsonb,jsonb,date,date),juntia_private.credit_raise_violation(jsonb),juntia_private.credit_amount(text,boolean)
 to juntia_writer;

-- =====================================================================================================================
-- Parte 2 · Base común de las escrituras sobre un crédito existente (invoker, corre como juntia_writer).
-- =====================================================================================================================
-- Pasos 2 y 3: el crédito bloqueado con la RLS de quien llama (uno ajeno da JT701, igual que uno inexistente), la versión
-- esperada (JT702, con la actual en detail) y, con la fila ya bloqueada, sus eventos: versión y eventos son del mismo estado.
create function juntia_private.credit_lock(p_credit_id uuid,p_expected_version integer) returns juntia_data.credits
language plpgsql security invoker set search_path='' as $$
declare c juntia_data.credits;
begin
 select * into c from juntia_data.credits where id=p_credit_id for update;
 if not found then raise exception using errcode='JT701',message='creditNotFound'; end if;
 if p_expected_version is null or c.version<>p_expected_version then
  raise exception using errcode='JT702',message='creditVersionConflict',detail=c.version::text;
 end if;
 return c;
end $$;
create function juntia_private.credit_events_of(p_credit_id uuid) returns jsonb
language sql stable security invoker set search_path=''
return (select coalesce(jsonb_agg(to_jsonb(e) order by e.effective_date,e.created_at,e.id),'[]'::jsonb) from juntia_data.credit_events e where e.credit_id=p_credit_id);

-- Paso 5: estado tras la validación (pagado por un evento o activo; archivado se conserva), versión y auditoría.
create function juntia_private.credit_finish(p_action text,p_key text,p_before juntia_data.credits,p_validated jsonb,
 p_entity_type text,p_entity_id uuid,p_audit_action text,p_after jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare v_uid uuid:=juntia_private.current_uid(); n integer; v_status text; v_result jsonb;
begin
 v_status:=case when p_before.status='archived' then 'archived' when (p_validated->>'paid_by_event')::boolean then 'paid' else 'active' end;
 update juntia_data.credits set version=p_before.version+1,updated_by=v_uid,updated_at=clock_timestamp(),status=v_status,
  paid_at=case when v_status='paid' then coalesce(p_before.paid_at,clock_timestamp()) end
  where id=p_before.id;
 get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 insert into juntia_data.audit_events(actor_user_id,entity_type,entity_id,action,"before","after",visible_to_user_id)
  values(v_uid,p_entity_type,p_entity_id,p_audit_action,
   jsonb_build_object('version',p_before.version,'status',p_before.status),
   p_after||jsonb_build_object('credit_id',p_before.id,'version',p_before.version+1,'status',v_status),
   p_before.owner_user_id);
 get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 v_result:=jsonb_build_object('status','ok','credit_id',p_before.id,'version',p_before.version+1,'credit_status',v_status)
  ||case when p_entity_type='credit_event' then jsonb_build_object('event_id',p_entity_id) else '{}'::jsonb end;
 return juntia_private.finish_write(p_action,p_key,v_result);
end $$;

revoke all on function juntia_private.credit_lock(uuid,integer),juntia_private.credit_events_of(uuid),
 juntia_private.credit_finish(text,text,juntia_data.credits,jsonb,text,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function juntia_private.credit_lock(uuid,integer),juntia_private.credit_events_of(uuid),
 juntia_private.credit_finish(text,text,juntia_data.credits,jsonb,text,uuid,text,jsonb) to juntia_writer;

-- =====================================================================================================================
-- Parte 2 · Las seis escrituras: definer de juntia_writer, execute para authenticated por su envoltorio public.
-- =====================================================================================================================
-- Crear (FR-010, FR-043; C-3). Desde el desembolso (start_kind 'disbursement': capital, plazo) o desde un punto de partida
-- ('anchor': saldo de hoy y cuotas restantes). La cuota del banco y el plazo llegan ya resueltos (el dominio deriva el
-- que falte; ADR-022 §3.6). Seguros opcionales: la columna insurance_minor, vigente desde la cuota 1 (revisión del PR
-- #180); los eventos 'insurance' son solo los cambios posteriores. En Nosotros, la pareja activa y la responsabilidad
-- 50/50 por omisión (FR-075). Vincular una recurrencia ya vinculada, también en paralelo (23505), da JT712.
create function juntia_private.create_credit(p_idempotency_key text,p_context text,p_name text,p_legal_holder text,p_start_kind text,
 p_start_date date,p_principal_minor text,p_rate_ea_millionths integer,p_rate_monthly_e18 text,p_installment_minor text,
 p_term_months integer,p_first_due_date date,p_pay_day integer,p_insurance_minor text,p_recurring_rule_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 v_uid uuid:=juntia_private.current_uid(); v_saved jsonb; v_gid uuid; v_id uuid:=gen_random_uuid(); v_now timestamptz:=clock_timestamp();
 v_credit jsonb; v_ins bigint; v_validated jsonb; n integer; v_member record;
 v_name text:=btrim(p_name); v_holder text:=nullif(btrim(coalesce(p_legal_holder,'')),''); v_status text;
begin
 -- 1. Idempotencia, antes de cualquier validación.
 v_saved:=juntia_private.begin_write('create_credit',p_idempotency_key,jsonb_build_object('context',p_context,'name',p_name,'legal_holder',p_legal_holder,
  'start_kind',p_start_kind,'start_date',p_start_date,'principal_minor',p_principal_minor,'rate_ea_millionths',p_rate_ea_millionths,
  'rate_monthly_e18',p_rate_monthly_e18,'installment_minor',p_installment_minor,'term_months',p_term_months,'first_due_date',p_first_due_date,
  'pay_day',p_pay_day,'insurance_minor',p_insurance_minor,'recurring_rule_id',p_recurring_rule_id));
 if v_saved is not null then return v_saved||jsonb_build_object('status','completed'); end if;
 -- Forma de la llamada.
 if p_context is null or p_context not in ('me','us') or v_name is null or char_length(v_name) not between 1 and 60
  or (v_holder is not null and char_length(v_holder)>120) or p_start_kind is null or p_start_kind not in ('disbursement','anchor')
  or p_start_date is null or p_first_due_date is null or p_rate_ea_millionths is null or p_rate_ea_millionths not between 0 and 1000000
  or p_term_months is null or p_term_months not between 1 and 480 or p_pay_day is null or p_pay_day not between 1 and 31
  or p_rate_monthly_e18 is null or p_rate_monthly_e18 !~ '^[0-9]{1,19}$' then
  raise exception using errcode='JT704',message='creditInvalid',detail='shape';
 end if;
 -- 2. En Nosotros, la pareja activa (JT105 sin ella).
 if p_context='us' then v_gid:=juntia_private.lock_active_couple(); end if;
 v_ins:=case when p_insurance_minor is null then 0 else juntia_private.credit_amount(p_insurance_minor,true) end;
 v_credit:=jsonb_build_object('id',v_id,'start_kind',p_start_kind,'start_date',p_start_date,'principal_minor',juntia_private.credit_amount(p_principal_minor,false),
  'rate_ea_millionths',p_rate_ea_millionths,'rate_monthly_e18',p_rate_monthly_e18,'installment_minor',juntia_private.credit_amount(p_installment_minor,false),
  'term_months',p_term_months,'first_due_date',p_first_due_date,'pay_day',p_pay_day,'insurance_minor',v_ins);
 -- 4. La tabla completa (FR-025: seguros mayores que la cuota, cuota_ci que no cubre el interés).
 v_validated:=juntia_private.credit_validate(v_credit,'[]'::jsonb,juntia_private.today_bogota(),null);
 if v_validated->>'violation' is not null then perform juntia_private.credit_raise_violation(v_validated); end if;
 if p_recurring_rule_id is not null and exists(select 1 from juntia_data.credits c where c.recurring_rule_id=p_recurring_rule_id) then
  raise exception using errcode='JT712',message='creditLinkNotAllowed';
 end if;
 -- 5. Escritura.
 v_status:=case when (v_validated->>'paid_by_event')::boolean then 'paid' else 'active' end;
 begin
  insert into juntia_data.credits(id,owner_user_id,group_id,name,legal_holder,start_kind,start_date,principal_minor,rate_ea_millionths,installment_minor,
   insurance_minor,term_months,first_due_date,pay_day,rate_monthly_e18,recurring_rule_id,status,paid_at,created_by,updated_by,created_at,updated_at)
   values(v_id,case when p_context='me' then v_uid end,v_gid,v_name,v_holder,p_start_kind,p_start_date,(v_credit->>'principal_minor')::bigint,
    p_rate_ea_millionths,(v_credit->>'installment_minor')::bigint,v_ins,p_term_months,p_first_due_date,p_pay_day,p_rate_monthly_e18::numeric,
    p_recurring_rule_id,v_status,case when v_status='paid' then v_now end,v_uid,v_uid,v_now,v_now);
  get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 exception when unique_violation then raise exception using errcode='JT712',message='creditLinkNotAllowed';
 end;
 if v_gid is not null then
  -- 50/50 por omisión (FR-075): una fila por integrante activo, en orden de ingreso.
  for v_member in select m.user_id from juntia_data.group_members m where m.group_id=v_gid and m.status='active' order by m.join_order loop
   insert into juntia_data.credit_shares(credit_id,user_id,percent) values(v_id,v_member.user_id,50);
  end loop;
 end if;
 insert into juntia_data.audit_events(actor_user_id,entity_type,entity_id,action,"after",visible_to_user_id)
  values(v_uid,'credit',v_id,'create',jsonb_build_object('version',1,'status',v_status,'context',p_context),case when p_context='me' then v_uid end);
 get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 return juntia_private.finish_write('create_credit',p_idempotency_key,
  jsonb_build_object('status','ok','credit_id',v_id,'version',1,'credit_status',v_status));
end $$;

-- Editar las condiciones (un error de digitación; ADR-022 §4): revisión auditada con version + 1 y la tabla completa
-- recalculada con los eventos existentes (FR-034). Incluye vincular o desvincular la recurrencia (R7).
create function juntia_private.update_credit(p_idempotency_key text,p_credit_id uuid,p_expected_version integer,p_name text,p_legal_holder text,
 p_start_kind text,p_start_date date,p_principal_minor text,p_rate_ea_millionths integer,p_rate_monthly_e18 text,p_installment_minor text,
 p_term_months integer,p_first_due_date date,p_pay_day integer,p_insurance_minor text,p_recurring_rule_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 v_ins bigint; v_saved jsonb; c juntia_data.credits; v_events jsonb; v_credit jsonb; v_validated jsonb; n integer; v_status text; v_uid uuid:=juntia_private.current_uid();
 v_name text:=btrim(p_name); v_holder text:=nullif(btrim(coalesce(p_legal_holder,'')),'');
begin
 v_saved:=juntia_private.begin_write('update_credit',p_idempotency_key,jsonb_build_object('credit_id',p_credit_id,'expected_version',p_expected_version,
  'name',p_name,'legal_holder',p_legal_holder,'start_kind',p_start_kind,'start_date',p_start_date,'principal_minor',p_principal_minor,
  'rate_ea_millionths',p_rate_ea_millionths,'rate_monthly_e18',p_rate_monthly_e18,'installment_minor',p_installment_minor,'term_months',p_term_months,
  'first_due_date',p_first_due_date,'pay_day',p_pay_day,'insurance_minor',p_insurance_minor,'recurring_rule_id',p_recurring_rule_id));
 if v_saved is not null then return v_saved||jsonb_build_object('status','completed'); end if;
 if v_name is null or char_length(v_name) not between 1 and 60 or (v_holder is not null and char_length(v_holder)>120)
  or p_start_kind is null or p_start_kind not in ('disbursement','anchor') or p_start_date is null or p_first_due_date is null
  or p_rate_ea_millionths is null or p_rate_ea_millionths not between 0 and 1000000 or p_term_months is null or p_term_months not between 1 and 480
  or p_pay_day is null or p_pay_day not between 1 and 31 or p_rate_monthly_e18 is null or p_rate_monthly_e18 !~ '^[0-9]{1,19}$' then
  raise exception using errcode='JT704',message='creditInvalid',detail='shape';
 end if;
 c:=juntia_private.credit_lock(p_credit_id,p_expected_version);
 if c.status='archived' then raise exception using errcode='JT703',message='creditArchived'; end if;
 v_events:=juntia_private.credit_events_of(c.id);
 v_ins:=case when p_insurance_minor is null then 0 else juntia_private.credit_amount(p_insurance_minor,true) end;
 v_credit:=to_jsonb(c)||jsonb_build_object('insurance_minor',v_ins,'start_kind',p_start_kind,'start_date',p_start_date,'principal_minor',juntia_private.credit_amount(p_principal_minor,false),
  'rate_ea_millionths',p_rate_ea_millionths,'rate_monthly_e18',p_rate_monthly_e18,'installment_minor',juntia_private.credit_amount(p_installment_minor,false),
  'term_months',p_term_months,'first_due_date',p_first_due_date,'pay_day',p_pay_day);
 v_validated:=juntia_private.credit_validate(v_credit,v_events,juntia_private.today_bogota(),null);
 if v_validated->>'violation' is not null then perform juntia_private.credit_raise_violation(v_validated); end if;
 if p_recurring_rule_id is not null and exists(select 1 from juntia_data.credits x where x.recurring_rule_id=p_recurring_rule_id and x.id<>c.id) then
  raise exception using errcode='JT712',message='creditLinkNotAllowed';
 end if;
 -- Una sola actualización (credits_guard exige version + 1 en cada una): condiciones, estado y versión.
 v_status:=case when (v_validated->>'paid_by_event')::boolean then 'paid' else 'active' end;
 begin
  update juntia_data.credits set name=v_name,legal_holder=v_holder,start_kind=p_start_kind,start_date=p_start_date,
   principal_minor=(v_credit->>'principal_minor')::bigint,rate_ea_millionths=p_rate_ea_millionths,rate_monthly_e18=p_rate_monthly_e18::numeric,
   installment_minor=(v_credit->>'installment_minor')::bigint,insurance_minor=v_ins,term_months=p_term_months,first_due_date=p_first_due_date,pay_day=p_pay_day,
   recurring_rule_id=p_recurring_rule_id,status=v_status,paid_at=case when v_status='paid' then coalesce(c.paid_at,clock_timestamp()) end,
   version=c.version+1,updated_by=v_uid,updated_at=clock_timestamp()
   where id=c.id;
  get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 exception when unique_violation then raise exception using errcode='JT712',message='creditLinkNotAllowed';
 end;
 insert into juntia_data.audit_events(actor_user_id,entity_type,entity_id,action,"before","after",visible_to_user_id)
  values(v_uid,'credit',c.id,'update',
   jsonb_build_object('version',c.version,'status',c.status,'name',c.name,'start_kind',c.start_kind,'start_date',c.start_date,
    'principal_minor',c.principal_minor::text,'rate_ea_millionths',c.rate_ea_millionths,'installment_minor',c.installment_minor::text,'insurance_minor',c.insurance_minor::text,
    'term_months',c.term_months,'first_due_date',c.first_due_date,'pay_day',c.pay_day,'recurring_rule_id',c.recurring_rule_id),
   jsonb_build_object('version',c.version+1,'status',v_status,'name',v_name,'start_kind',p_start_kind,'start_date',p_start_date,
    'principal_minor',v_credit->>'principal_minor','rate_ea_millionths',p_rate_ea_millionths,'installment_minor',v_credit->>'installment_minor','insurance_minor',v_ins::text,
    'term_months',p_term_months,'first_due_date',p_first_due_date,'pay_day',p_pay_day,'recurring_rule_id',p_recurring_rule_id),
   c.owner_user_id);
 get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 return juntia_private.finish_write('update_credit',p_idempotency_key,
  jsonb_build_object('status','ok','credit_id',c.id,'version',c.version+1,'credit_status',v_status));
end $$;

-- Archivar (FR-004): eliminar un crédito con eventos equivale a archivarlo. Un crédito archivado no admite escrituras.
create function juntia_private.archive_credit(p_idempotency_key text,p_credit_id uuid,p_expected_version integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_saved jsonb; c juntia_data.credits; n integer; v_uid uuid:=juntia_private.current_uid();
begin
 v_saved:=juntia_private.begin_write('archive_credit',p_idempotency_key,jsonb_build_object('credit_id',p_credit_id,'expected_version',p_expected_version));
 if v_saved is not null then return v_saved||jsonb_build_object('status','completed'); end if;
 c:=juntia_private.credit_lock(p_credit_id,p_expected_version);
 if c.status='archived' then raise exception using errcode='JT703',message='creditArchived'; end if;
 update juntia_data.credits set status='archived',archived_at=clock_timestamp(),paid_at=null,version=c.version+1,updated_by=v_uid,updated_at=clock_timestamp()
  where id=c.id;
 get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 insert into juntia_data.audit_events(actor_user_id,entity_type,entity_id,action,"before","after",visible_to_user_id)
  values(v_uid,'credit',c.id,'archive',jsonb_build_object('version',c.version,'status',c.status),jsonb_build_object('version',c.version+1,'status','archived'),c.owner_user_id);
 get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 return juntia_private.finish_write('archive_credit',p_idempotency_key,
  jsonb_build_object('status','ok','credit_id',c.id,'version',c.version+1,'credit_status','archived'));
end $$;

-- Registrar un evento (R5: UNA función para las cuatro clases): abono, cuota del banco, seguros o saldo del extracto.
create function juntia_private.credit_record_event(p_idempotency_key text,p_credit_id uuid,p_expected_version integer,p_kind text,
 p_effective_date date,p_amount_minor text,p_prepayment_mode text,p_is_anchor boolean,p_remaining_months integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 v_saved jsonb; c juntia_data.credits; v_events jsonb; v_new jsonb; v_validated jsonb; v_amount bigint; n integer;
 v_id uuid:=gen_random_uuid(); v_now timestamptz:=clock_timestamp(); v_uid uuid:=juntia_private.current_uid();
begin
 -- 1. Idempotencia: un reintento del abono que saldó el crédito recibe su resultado original (F178-02).
 v_saved:=juntia_private.begin_write('record_credit_event',p_idempotency_key,jsonb_build_object('credit_id',p_credit_id,'expected_version',p_expected_version,
  'kind',p_kind,'effective_date',p_effective_date,'amount_minor',p_amount_minor,'prepayment_mode',p_prepayment_mode,'is_anchor',p_is_anchor,
  'remaining_months',p_remaining_months));
 if v_saved is not null then return v_saved||jsonb_build_object('status','completed'); end if;
 -- Forma de la llamada: cada clase con sus campos y solo los suyos.
 if p_kind is null or p_kind not in ('prepayment','installment','insurance','statement') or p_effective_date is null
  or (p_kind='prepayment')<>(p_prepayment_mode is not null) or (p_prepayment_mode is not null and p_prepayment_mode not in ('term','installment'))
  or (p_kind='statement')<>(p_is_anchor is not null)
  or (p_kind='statement' and p_is_anchor is true)<>(p_remaining_months is not null)
  or (p_remaining_months is not null and p_remaining_months not between 1 and 480) then
  raise exception using errcode='JT704',message='creditInvalid',detail='shape';
 end if;
 v_amount:=juntia_private.credit_amount(p_amount_minor,p_kind in ('insurance','statement'));
 -- 2 y 3. Bloqueo, versión y eventos del mismo estado.
 c:=juntia_private.credit_lock(p_credit_id,p_expected_version);
 if c.status='archived' then raise exception using errcode='JT703',message='creditArchived'; end if;
 v_events:=juntia_private.credit_events_of(c.id);
 v_new:=jsonb_build_object('id',v_id,'credit_id',c.id,'kind',p_kind,'effective_date',p_effective_date,'amount_minor',v_amount,
  'prepayment_mode',p_prepayment_mode,'is_anchor',p_is_anchor,'remaining_months',p_remaining_months,'created_at',v_now,'voided_at',null);
 -- 4. La tabla completa con el evento aplicado.
 v_validated:=juntia_private.credit_validate(to_jsonb(c),v_events||jsonb_build_array(v_new),juntia_private.today_bogota(),p_effective_date);
 if v_validated->>'violation' is not null then perform juntia_private.credit_raise_violation(v_validated); end if;
 -- 5. Escritura.
 insert into juntia_data.credit_events(id,credit_id,kind,effective_date,amount_minor,prepayment_mode,is_anchor,remaining_months,author_user_id,created_at)
  values(v_id,c.id,p_kind,p_effective_date,v_amount,p_prepayment_mode,p_is_anchor,p_remaining_months,v_uid,v_now);
 get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 return juntia_private.credit_finish('record_credit_event',p_idempotency_key,c,v_validated,'credit_event',v_id,'create',
  jsonb_build_object('kind',p_kind,'effective_date',p_effective_date,'amount_minor',v_amount::text,'prepayment_mode',p_prepayment_mode,'is_anchor',p_is_anchor));
end $$;

-- Anular un evento (FR-032; ADR-007): se conserva con su auditoría y deja de contar; la tabla completa se recalcula sin él.
create function juntia_private.void_credit_event(p_idempotency_key text,p_credit_id uuid,p_expected_version integer,p_event_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_saved jsonb; c juntia_data.credits; ev juntia_data.credit_events; v_events jsonb; v_validated jsonb; n integer; v_uid uuid:=juntia_private.current_uid();
begin
 v_saved:=juntia_private.begin_write('void_credit_event',p_idempotency_key,jsonb_build_object('credit_id',p_credit_id,'expected_version',p_expected_version,'event_id',p_event_id));
 if v_saved is not null then return v_saved||jsonb_build_object('status','completed'); end if;
 c:=juntia_private.credit_lock(p_credit_id,p_expected_version);
 if c.status='archived' then raise exception using errcode='JT703',message='creditArchived'; end if;
 select * into ev from juntia_data.credit_events where id=p_event_id and credit_id=c.id;
 if not found then raise exception using errcode='JT710',message='creditEventNotFound'; end if;
 if ev.voided_at is not null then raise exception using errcode='JT711',message='creditEventAlreadyVoided'; end if;
 select coalesce(jsonb_agg(case when x->>'id'=p_event_id::text then x||jsonb_build_object('voided_at',clock_timestamp()) else x end),'[]'::jsonb)
  into v_events from jsonb_array_elements(juntia_private.credit_events_of(c.id)) x;
 v_validated:=juntia_private.credit_validate(to_jsonb(c),v_events,juntia_private.today_bogota(),null);
 if v_validated->>'violation' is not null then perform juntia_private.credit_raise_violation(v_validated); end if;
 update juntia_data.credit_events set voided_at=clock_timestamp(),voided_by=v_uid where id=ev.id and voided_at is null;
 get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 return juntia_private.credit_finish('void_credit_event',p_idempotency_key,c,v_validated,'credit_event',ev.id,'void',
  jsonb_build_object('kind',ev.kind,'effective_date',ev.effective_date,'amount_minor',ev.amount_minor::text));
end $$;

-- Fijar la responsabilidad acordada (FR-075, FR-076): porcentajes enteros por integrante activo que suman 100. Solo
-- Nosotros; informativa (nunca toca Balance). Carga: {"<user_id>": percent, ...}.
create function juntia_private.set_credit_shares(p_idempotency_key text,p_credit_id uuid,p_expected_version integer,p_shares jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_saved jsonb; c juntia_data.credits; k text; v jsonb; n integer;
begin
 v_saved:=juntia_private.begin_write('set_credit_shares',p_idempotency_key,jsonb_build_object('credit_id',p_credit_id,'expected_version',p_expected_version,'shares',p_shares));
 if v_saved is not null then return v_saved||jsonb_build_object('status','completed'); end if;
 if p_shares is null or jsonb_typeof(p_shares)<>'object' then raise exception using errcode='JT713',message='creditSharesInvalid'; end if;
 c:=juntia_private.credit_lock(p_credit_id,p_expected_version);
 if c.status='archived' then raise exception using errcode='JT703',message='creditArchived'; end if;
 if c.group_id is null then raise exception using errcode='JT713',message='creditSharesInvalid'; end if;
 for k,v in select * from jsonb_each(p_shares) loop
  if jsonb_typeof(v)<>'number' or (v#>>'{}') !~ '^[0-9]{1,3}$' then raise exception using errcode='JT713',message='creditSharesInvalid'; end if;
  update juntia_data.credit_shares set percent=(v#>>'{}')::smallint where credit_id=c.id and user_id::text=k;
  get diagnostics n=row_count; if n<>1 then raise exception using errcode='JT713',message='creditSharesInvalid'; end if;
 end loop;
 -- Aquí y no solo en el trigger diferido (que es el respaldo al cerrar la transacción): el error llega con la llamada.
 if (select count(*) from jsonb_object_keys(p_shares))<>(select count(*) from juntia_data.credit_shares s where s.credit_id=c.id)
  or (select sum(s.percent) from juntia_data.credit_shares s where s.credit_id=c.id)<>100 then
  raise exception using errcode='JT713',message='creditSharesInvalid';
 end if;
 -- La responsabilidad no cambia la tabla: el estado se conserva.
 return juntia_private.credit_finish('set_credit_shares',p_idempotency_key,c,jsonb_build_object('paid_by_event',c.status='paid'),
  'credit',c.id,'update',jsonb_build_object('shares',p_shares));
end $$;

alter function juntia_private.create_credit(text,text,text,text,text,date,text,integer,text,text,integer,date,integer,text,uuid) owner to juntia_writer;
alter function juntia_private.update_credit(text,uuid,integer,text,text,text,date,text,integer,text,text,integer,date,integer,text,uuid) owner to juntia_writer;
alter function juntia_private.archive_credit(text,uuid,integer) owner to juntia_writer;
alter function juntia_private.credit_record_event(text,uuid,integer,text,date,text,text,boolean,integer) owner to juntia_writer;
alter function juntia_private.void_credit_event(text,uuid,integer,uuid) owner to juntia_writer;
alter function juntia_private.set_credit_shares(text,uuid,integer,jsonb) owner to juntia_writer;
revoke all on function juntia_private.create_credit(text,text,text,text,text,date,text,integer,text,text,integer,date,integer,text,uuid),
 juntia_private.update_credit(text,uuid,integer,text,text,text,date,text,integer,text,text,integer,date,integer,text,uuid),
 juntia_private.archive_credit(text,uuid,integer),
 juntia_private.credit_record_event(text,uuid,integer,text,date,text,text,boolean,integer),
 juntia_private.void_credit_event(text,uuid,integer,uuid),
 juntia_private.set_credit_shares(text,uuid,integer,jsonb) from public,anon,authenticated;
grant execute on function juntia_private.create_credit(text,text,text,text,text,date,text,integer,text,text,integer,date,integer,text,uuid),
 juntia_private.update_credit(text,uuid,integer,text,text,text,date,text,integer,text,text,integer,date,integer,text,uuid),
 juntia_private.archive_credit(text,uuid,integer),
 juntia_private.credit_record_event(text,uuid,integer,text,date,text,text,boolean,integer),
 juntia_private.void_credit_event(text,uuid,integer,uuid),
 juntia_private.set_credit_shares(text,uuid,integer,jsonb) to authenticated;

-- Los envoltorios public (invoker). Son la API: todo lo que llega se trata como no validado (ADR-022 §5).
create function public.create_credit(p_idempotency_key text,p_context text,p_name text,p_legal_holder text,p_start_kind text,
 p_start_date date,p_principal_minor text,p_rate_ea_millionths integer,p_rate_monthly_e18 text,p_installment_minor text,
 p_term_months integer,p_first_due_date date,p_pay_day integer,p_insurance_minor text default null,p_recurring_rule_id uuid default null) returns jsonb
language sql security invoker set search_path=''
return juntia_private.create_credit(p_idempotency_key,p_context,p_name,p_legal_holder,p_start_kind,p_start_date,p_principal_minor,p_rate_ea_millionths,
 p_rate_monthly_e18,p_installment_minor,p_term_months,p_first_due_date,p_pay_day,p_insurance_minor,p_recurring_rule_id);
create function public.update_credit(p_idempotency_key text,p_credit_id uuid,p_expected_version integer,p_name text,p_legal_holder text,
 p_start_kind text,p_start_date date,p_principal_minor text,p_rate_ea_millionths integer,p_rate_monthly_e18 text,p_installment_minor text,
 p_term_months integer,p_first_due_date date,p_pay_day integer,p_insurance_minor text default null,p_recurring_rule_id uuid default null) returns jsonb
language sql security invoker set search_path=''
return juntia_private.update_credit(p_idempotency_key,p_credit_id,p_expected_version,p_name,p_legal_holder,p_start_kind,p_start_date,p_principal_minor,
 p_rate_ea_millionths,p_rate_monthly_e18,p_installment_minor,p_term_months,p_first_due_date,p_pay_day,p_insurance_minor,p_recurring_rule_id);
create function public.archive_credit(p_idempotency_key text,p_credit_id uuid,p_expected_version integer) returns jsonb
language sql security invoker set search_path=''
return juntia_private.archive_credit(p_idempotency_key,p_credit_id,p_expected_version);
create function public.credit_record_event(p_idempotency_key text,p_credit_id uuid,p_expected_version integer,p_kind text,p_effective_date date,
 p_amount_minor text,p_prepayment_mode text default null,p_is_anchor boolean default null,p_remaining_months integer default null) returns jsonb
language sql security invoker set search_path=''
return juntia_private.credit_record_event(p_idempotency_key,p_credit_id,p_expected_version,p_kind,p_effective_date,p_amount_minor,p_prepayment_mode,
 p_is_anchor,p_remaining_months);
create function public.void_credit_event(p_idempotency_key text,p_credit_id uuid,p_expected_version integer,p_event_id uuid) returns jsonb
language sql security invoker set search_path=''
return juntia_private.void_credit_event(p_idempotency_key,p_credit_id,p_expected_version,p_event_id);
create function public.set_credit_shares(p_idempotency_key text,p_credit_id uuid,p_expected_version integer,p_shares jsonb) returns jsonb
language sql security invoker set search_path=''
return juntia_private.set_credit_shares(p_idempotency_key,p_credit_id,p_expected_version,p_shares);
revoke all on function public.create_credit(text,text,text,text,text,date,text,integer,text,text,integer,date,integer,text,uuid),
 public.update_credit(text,uuid,integer,text,text,text,date,text,integer,text,text,integer,date,integer,text,uuid),
 public.archive_credit(text,uuid,integer),
 public.credit_record_event(text,uuid,integer,text,date,text,text,boolean,integer),
 public.void_credit_event(text,uuid,integer,uuid),
 public.set_credit_shares(text,uuid,integer,jsonb) from public,anon,authenticated;
grant execute on function public.create_credit(text,text,text,text,text,date,text,integer,text,text,integer,date,integer,text,uuid),
 public.update_credit(text,uuid,integer,text,text,text,date,text,integer,text,text,integer,date,integer,text,uuid),
 public.archive_credit(text,uuid,integer),
 public.credit_record_event(text,uuid,integer,text,date,text,text,boolean,integer),
 public.void_credit_event(text,uuid,integer,uuid),
 public.set_credit_shares(text,uuid,integer,jsonb) to authenticated;

revoke create on schema juntia_private from juntia_writer;

-- =====================================================================================================================
-- Parte 3 · Lecturas (R6). Invoker: leen con la RLS de quien llama. rate_monthly_e18 y los importes salen como TEXTO.
-- =====================================================================================================================
create function juntia_private.credit_json(c juntia_data.credits) returns jsonb
language sql stable security invoker set search_path=''
return jsonb_build_object('id',c.id,'context',case when c.group_id is null then 'me' else 'us' end,'name',c.name,'legal_holder',c.legal_holder,
 'start_kind',c.start_kind,'start_date',c.start_date,'principal_minor',c.principal_minor::text,'rate_ea_millionths',c.rate_ea_millionths,
 'rate_monthly_e18',c.rate_monthly_e18::text,'installment_minor',c.installment_minor::text,'insurance_minor',c.insurance_minor::text,'term_months',c.term_months,
 'first_due_date',c.first_due_date,'pay_day',c.pay_day,'algorithm_version',c.algorithm_version,'status',c.status,
 'recurring_rule_id',c.recurring_rule_id,'version',c.version,'created_at',c.created_at,'updated_at',c.updated_at);
create function juntia_private.credit_event_json(e juntia_data.credit_events) returns jsonb
language sql stable security invoker set search_path=''
return jsonb_build_object('id',e.id,'kind',e.kind,'effective_date',e.effective_date,'amount_minor',e.amount_minor::text,
 'prepayment_mode',e.prepayment_mode,'is_anchor',e.is_anchor,'remaining_months',e.remaining_months,
 'author',case when e.author_user_id=(select auth.uid()) then 'me' else 'partner' end,
 'created_at',e.created_at,'voided_at',e.voided_at);
create function juntia_private.credit_shares_json(p_credit_id uuid) returns jsonb
language sql stable security invoker set search_path=''
return (select coalesce(jsonb_agg(jsonb_build_object('person',case when s.user_id=(select auth.uid()) then 'me' else 'partner' end,
  'percent',s.percent,'join_order',m.join_order) order by m.join_order),'[]'::jsonb)
 from juntia_data.credit_shares s join juntia_data.credits c on c.id=s.credit_id
 left join juntia_data.group_members m on m.group_id=c.group_id and m.user_id=s.user_id
 where s.credit_id=p_credit_id);
revoke all on function juntia_private.credit_json(juntia_data.credits),juntia_private.credit_event_json(juntia_data.credit_events),
 juntia_private.credit_shares_json(uuid) from public,anon;
grant execute on function juntia_private.credit_json(juntia_data.credits),juntia_private.credit_event_json(juntia_data.credit_events),
 juntia_private.credit_shares_json(uuid) to authenticated;

-- Los errores de las lecturas (revisión del PR #180): las dos lecturas son SQL estándar (begin atomic) para que los
-- nombres de juntia_data se resuelvan al crearlas, como distribution_screen; authenticated no tiene usage sobre el
-- esquema. Este invoker solo lanza los tres errores de lectura, con una lista cerrada.
create function juntia_private.credit_read_raise(p_code text,p_message text,p_detail text) returns jsonb
language plpgsql volatile security invoker set search_path='' as $$
begin
 if not coalesce((p_code,p_message) in (('JT001','notAuthenticated'),('JT701','creditNotFound'),('JT704','creditInvalid')),false) then
  raise exception using errcode='22023',message='creditRaiseNotAllowed';
 end if;
 if p_detail is null then raise exception using errcode=p_code,message=p_message;
 else raise exception using errcode=p_code,message=p_message,detail=p_detail;
 end if;
end $$;
revoke all on function juntia_private.credit_read_raise(text,text,text) from public,anon,authenticated;
grant execute on function juntia_private.credit_read_raise(text,text,text) to authenticated;

-- La lista (R6): en me, los créditos propios y, aparte y rotulados, los de Nosotros con la parte acordada de quien llama
-- (nunca sumados, ADR-022 §7); en us, solo los de Nosotros. Cada crédito con sus eventos NO anulados, para que el dominio
-- calcule el saldo. Nada del Yo del otro: la RLS no lo deja ver y ningún recuento lo menciona.
create function public.credits_screen(p_context text) returns jsonb
language sql stable security invoker set search_path=''
begin atomic
 select juntia_private.credit_read_raise('JT001','notAuthenticated',null) where (select auth.uid()) is null;
 select juntia_private.credit_read_raise('JT704','creditInvalid','context') where p_context is null or p_context not in ('me','us');
 select jsonb_build_object('context',p_context,'today',(statement_timestamp() at time zone 'America/Bogota')::date,
  'credits',(select coalesce(jsonb_agg(juntia_private.credit_json(c)||jsonb_build_object(
     'events',(select coalesce(jsonb_agg(juntia_private.credit_event_json(e) order by e.effective_date,e.created_at,e.id),'[]'::jsonb)
       from juntia_data.credit_events e where e.credit_id=c.id and e.voided_at is null),
     'shares',case when c.group_id is null then null else juntia_private.credit_shares_json(c.id) end)
    order by c.status='archived',c.created_at,c.id),'[]'::jsonb)
   from juntia_data.credits c
   where (p_context='me' and c.owner_user_id=(select auth.uid())) or (p_context='us' and c.group_id is not null)),
  'shared_credits',case when p_context='me' then (select coalesce(jsonb_agg(juntia_private.credit_json(c)||jsonb_build_object(
     'events',(select coalesce(jsonb_agg(juntia_private.credit_event_json(e) order by e.effective_date,e.created_at,e.id),'[]'::jsonb)
       from juntia_data.credit_events e where e.credit_id=c.id and e.voided_at is null),
     'shares',juntia_private.credit_shares_json(c.id))
    order by c.status='archived',c.created_at,c.id),'[]'::jsonb)
   from juntia_data.credits c where c.group_id is not null) end);
end;

-- El detalle (R6): un crédito, sus eventos con los anulados (historial), su responsabilidad y su recurrencia vinculada con
-- las cuotas registradas en Juntia (instancias confirmadas con su gasto; FR-054, FR-056), solo si quien llama puede leer
-- la recurrencia. Un crédito ajeno o inexistente: el mismo JT701 (FR-071).
create function public.credit_detail(p_credit_id uuid) returns jsonb
language sql stable security invoker set search_path=''
begin atomic
 select juntia_private.credit_read_raise('JT001','notAuthenticated',null) where (select auth.uid()) is null;
 select juntia_private.credit_read_raise('JT701','creditNotFound',null)
  where not exists(select 1 from juntia_data.credits x where x.id=p_credit_id);
 select jsonb_build_object('today',(statement_timestamp() at time zone 'America/Bogota')::date,
  'credit',juntia_private.credit_json(c),
  'events',(select coalesce(jsonb_agg(juntia_private.credit_event_json(e) order by e.effective_date,e.created_at,e.id),'[]'::jsonb)
    from juntia_data.credit_events e where e.credit_id=c.id),
  'shares',case when c.group_id is null then null else juntia_private.credit_shares_json(c.id) end,
  'recurring',(select jsonb_build_object('id',r.id,'lifecycle',r.lifecycle,'end_date',r.end_date,
   'name',(select v.name from juntia_data.recurring_rule_versions v where v.rule_id=r.id order by v.version_no desc limit 1),
   'amount_kind',(select v.amount_kind from juntia_data.recurring_rule_versions v where v.rule_id=r.id order by v.version_no desc limit 1),
   'amount_minor',(select v.amount_minor::text from juntia_data.recurring_rule_versions v where v.rule_id=r.id order by v.version_no desc limit 1),
   'paused',exists(select 1 from juntia_data.recurring_rule_pauses p where p.rule_id=r.id and p.ended_on is null),
   'registered',(select coalesce(jsonb_agg(jsonb_build_object('position',o.position,'planned_date',o.planned_date,'transaction_id',t.id,
      'transaction_date',t.transaction_date,'amount_minor',t.amount_minor::text) order by o.position),'[]'::jsonb)
     from juntia_data.recurring_occurrences o
     join juntia_data.recurring_occurrence_links l on l.occurrence_id=o.id and l.superseded_at is null
     join juntia_data.transactions t on t.id=l.transaction_id and t.status='active'
     where o.rule_id=r.id))
   from juntia_data.recurring_rules r where r.id=c.recurring_rule_id))
 from juntia_data.credits c where c.id=p_credit_id;
end;
revoke all on function public.credits_screen(text),public.credit_detail(uuid) from public,anon;
grant execute on function public.credits_screen(text),public.credit_detail(uuid) to authenticated;
