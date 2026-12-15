-- 009 · Créditos y deudas · corrección de update_credit: «no lo toco» frente a «lo quito» (C1 del plan de uso real).
--
-- Defecto (migración 20261211130100_credits_functions.sql, ya aplicada en producción y que no se edita): update_credit
-- guarda insurance_minor = 0 cuando p_insurance_minor llega nulo y deja recurring_rule_id en nulo cuando
-- p_recurring_rule_id llega nulo. Como los dos parámetros tienen `default null` en el envoltorio public, omitirlos borra
-- el seguro inicial y el vínculo con la recurrencia sin que nadie lo haya pedido. Lo registró la revisión del gestor al
-- PR #181 (docs/BACKLOG_MVP2.md; specs/009-creditos-deudas/evidence.md §5); la mitigación de entonces fue solo de tipo
-- (CreditUpdateInput en src/lib/db/credits.ts obliga a mandar los dos campos).
--
-- Qué cambia, y nada más (lo nuevo va marcado con «C1»; el resto se copia literal de la migración de origen):
-- - Dos parámetros nuevos al final, con `default false` en el envoltorio public: p_clear_insurance y
--   p_clear_recurring_rule. Son la señal explícita de «lo quito».
-- - El seguro: con p_clear_insurance, 0; si no, el valor recibido reemplaza al guardado; si llega nulo, se conserva el
--   guardado (coalesce). Un "0" explícito sigue guardando 0.
-- - El vínculo: con p_clear_recurring_rule, nulo; si no, la regla recibida reemplaza a la guardada; si llega nula, se
--   conserva la guardada (coalesce). La regla conservada no se vuelve a validar: el trigger credits_recurring_context
--   solo actúa cuando recurring_rule_id cambia, igual que antes.
-- - Pedir a la vez un valor y su señal de quitar es contradictorio: JT704 creditInvalid, detalle `shape`, sin escribir.
--   Una señal nula vale como false.
-- - La huella de la idempotencia (begin_write) incluye las dos señales; la auditoría registra en "after" el seguro y el
--   vínculo que de verdad quedan guardados.
--
-- La firma cambia (16 → 18 argumentos), así que no basta `create or replace`: se borran las dos funciones viejas
-- (primero el envoltorio public, que depende de la privada por su cuerpo SQL estándar) y se crean las nuevas. Si la
-- vieja de public siguiera, una llamada de 16 argumentos sería ambigua con la nueva, que tiene defaults.
--
-- Qué se conserva: dueño (juntia_writer), `security definer` y `search_path=''` en la privada; `security invoker` en el
-- envoltorio; revoke de public, anon y authenticated, y execute solo para authenticated en las dos (el mismo inventario
-- que la migración de origen, ahora con la firma nueva); el orden de ADR-022 §5 (idempotencia, bloqueo y versión,
-- eventos, tabla completa, escritura); la privacidad Yo/Nosotros (credit_lock da JT701 a lo ajeno igual que a lo
-- inexistente; el vínculo nuevo pasa por credits_recurring_context); y la auditoría (visible_to_user_id = dueño). Un
-- llamador que ya mandaba los dos valores explícitos (la app, por CreditUpdateInput) obtiene el mismo resultado que antes,
-- salvo quitar el vínculo, que ahora pide p_clear_recurring_rule.

drop function public.update_credit(text,uuid,integer,text,text,text,date,text,integer,text,text,integer,date,integer,text,uuid);
drop function juntia_private.update_credit(text,uuid,integer,text,text,text,date,text,integer,text,text,integer,date,integer,text,uuid);

-- El dueño se transfiere a juntia_writer, que necesita `create` en el esquema mientras tanto (como en la migración de origen).
grant create on schema juntia_private to juntia_writer;

-- Editar las condiciones (un error de digitación; ADR-022 §4): revisión auditada con version + 1 y la tabla completa
-- recalculada con los eventos existentes (FR-034). Incluye vincular o desvincular la recurrencia (R7).
create function juntia_private.update_credit(p_idempotency_key text,p_credit_id uuid,p_expected_version integer,p_name text,p_legal_holder text,
 p_start_kind text,p_start_date date,p_principal_minor text,p_rate_ea_millionths integer,p_rate_monthly_e18 text,p_installment_minor text,
 p_term_months integer,p_first_due_date date,p_pay_day integer,p_insurance_minor text,p_recurring_rule_id uuid,
 p_clear_insurance boolean,p_clear_recurring_rule boolean) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 v_ins bigint; v_saved jsonb; c juntia_data.credits; v_events jsonb; v_credit jsonb; v_validated jsonb; n integer; v_status text; v_uid uuid:=juntia_private.current_uid();
 v_name text:=btrim(p_name); v_holder text:=nullif(btrim(coalesce(p_legal_holder,'')),'');
 -- C1: una señal nula vale como false.
 v_clear_ins boolean:=coalesce(p_clear_insurance,false); v_clear_rule boolean:=coalesce(p_clear_recurring_rule,false); v_rule uuid;
begin
 v_saved:=juntia_private.begin_write('update_credit',p_idempotency_key,jsonb_build_object('credit_id',p_credit_id,'expected_version',p_expected_version,
  'name',p_name,'legal_holder',p_legal_holder,'start_kind',p_start_kind,'start_date',p_start_date,'principal_minor',p_principal_minor,
  'rate_ea_millionths',p_rate_ea_millionths,'rate_monthly_e18',p_rate_monthly_e18,'installment_minor',p_installment_minor,'term_months',p_term_months,
  'first_due_date',p_first_due_date,'pay_day',p_pay_day,'insurance_minor',p_insurance_minor,'recurring_rule_id',p_recurring_rule_id,
  'clear_insurance',v_clear_ins,'clear_recurring_rule',v_clear_rule));
 if v_saved is not null then return v_saved||jsonb_build_object('status','completed'); end if;
 if v_name is null or char_length(v_name) not between 1 and 60 or (v_holder is not null and char_length(v_holder)>120)
  or p_start_kind is null or p_start_kind not in ('disbursement','anchor') or p_start_date is null or p_first_due_date is null
  or p_rate_ea_millionths is null or p_rate_ea_millionths not between 0 and 1000000 or p_term_months is null or p_term_months not between 1 and 480
  or p_pay_day is null or p_pay_day not between 1 and 31 or p_rate_monthly_e18 is null or p_rate_monthly_e18 !~ '^[0-9]{1,19}$'
  -- C1: un valor y la señal de quitarlo, a la vez, es contradictorio.
  or (v_clear_ins and p_insurance_minor is not null) or (v_clear_rule and p_recurring_rule_id is not null) then
  raise exception using errcode='JT704',message='creditInvalid',detail='shape';
 end if;
 c:=juntia_private.credit_lock(p_credit_id,p_expected_version);
 if c.status='archived' then raise exception using errcode='JT703',message='creditArchived'; end if;
 v_events:=juntia_private.credit_events_of(c.id);
 -- C1: quitar, reemplazar o conservar (coalesce con lo guardado, bajo el bloqueo).
 v_ins:=case when v_clear_ins then 0 when p_insurance_minor is null then c.insurance_minor
  else juntia_private.credit_amount(p_insurance_minor,true) end;
 v_rule:=case when v_clear_rule then null else coalesce(p_recurring_rule_id,c.recurring_rule_id) end;
 v_credit:=to_jsonb(c)||jsonb_build_object('insurance_minor',v_ins,'start_kind',p_start_kind,'start_date',p_start_date,'principal_minor',juntia_private.credit_amount(p_principal_minor,false),
  'rate_ea_millionths',p_rate_ea_millionths,'rate_monthly_e18',p_rate_monthly_e18,'installment_minor',juntia_private.credit_amount(p_installment_minor,false),
  'term_months',p_term_months,'first_due_date',p_first_due_date,'pay_day',p_pay_day);
 v_validated:=juntia_private.credit_validate(v_credit,v_events,juntia_private.today_bogota(),null);
 if v_validated->>'violation' is not null then perform juntia_private.credit_raise_violation(v_validated); end if;
 if v_rule is not null and exists(select 1 from juntia_data.credits x where x.recurring_rule_id=v_rule and x.id<>c.id) then
  raise exception using errcode='JT712',message='creditLinkNotAllowed';
 end if;
 -- Una sola actualización (credits_guard exige version + 1 en cada una): condiciones, estado y versión.
 v_status:=case when (v_validated->>'paid_by_event')::boolean then 'paid' else 'active' end;
 begin
  update juntia_data.credits set name=v_name,legal_holder=v_holder,start_kind=p_start_kind,start_date=p_start_date,
   principal_minor=(v_credit->>'principal_minor')::bigint,rate_ea_millionths=p_rate_ea_millionths,rate_monthly_e18=p_rate_monthly_e18::numeric,
   installment_minor=(v_credit->>'installment_minor')::bigint,insurance_minor=v_ins,term_months=p_term_months,first_due_date=p_first_due_date,pay_day=p_pay_day,
   recurring_rule_id=v_rule,status=v_status,paid_at=case when v_status='paid' then coalesce(c.paid_at,clock_timestamp()) end,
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
    'term_months',p_term_months,'first_due_date',p_first_due_date,'pay_day',p_pay_day,'recurring_rule_id',v_rule),
   c.owner_user_id);
 get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 return juntia_private.finish_write('update_credit',p_idempotency_key,
  jsonb_build_object('status','ok','credit_id',c.id,'version',c.version+1,'credit_status',v_status));
end $$;

alter function juntia_private.update_credit(text,uuid,integer,text,text,text,date,text,integer,text,text,integer,date,integer,text,uuid,boolean,boolean) owner to juntia_writer;
revoke all on function juntia_private.update_credit(text,uuid,integer,text,text,text,date,text,integer,text,text,integer,date,integer,text,uuid,boolean,boolean)
 from public,anon,authenticated;
grant execute on function juntia_private.update_credit(text,uuid,integer,text,text,text,date,text,integer,text,text,integer,date,integer,text,uuid,boolean,boolean)
 to authenticated;

-- El envoltorio public (invoker). Es la API: todo lo que llega se trata como no validado (ADR-022 §5).
create function public.update_credit(p_idempotency_key text,p_credit_id uuid,p_expected_version integer,p_name text,p_legal_holder text,
 p_start_kind text,p_start_date date,p_principal_minor text,p_rate_ea_millionths integer,p_rate_monthly_e18 text,p_installment_minor text,
 p_term_months integer,p_first_due_date date,p_pay_day integer,p_insurance_minor text default null,p_recurring_rule_id uuid default null,
 p_clear_insurance boolean default false,p_clear_recurring_rule boolean default false) returns jsonb
language sql security invoker set search_path=''
return juntia_private.update_credit(p_idempotency_key,p_credit_id,p_expected_version,p_name,p_legal_holder,p_start_kind,p_start_date,p_principal_minor,
 p_rate_ea_millionths,p_rate_monthly_e18,p_installment_minor,p_term_months,p_first_due_date,p_pay_day,p_insurance_minor,p_recurring_rule_id,
 p_clear_insurance,p_clear_recurring_rule);
revoke all on function public.update_credit(text,uuid,integer,text,text,text,date,text,integer,text,text,integer,date,integer,text,uuid,boolean,boolean)
 from public,anon,authenticated;
grant execute on function public.update_credit(text,uuid,integer,text,text,text,date,text,integer,text,text,integer,date,integer,text,uuid,boolean,boolean)
 to authenticated;

revoke create on schema juntia_private from juntia_writer;
