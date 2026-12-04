-- 007 · Recurrentes · migración 3 (PR A1; T028–T033). Auxiliares, lecturas, reanudación protegida y escrituras.
-- ADR-016 §2–§8, §11, §12, §14; ADR-017 §4; ADR-018 §3, §4, §6; contracts/db-api.md; research R3, R5–R8, R10, R12, R16,
-- R18–R20. No redefine ninguna función de MVP-1 ni de Planes (regla 7): las confirmaciones llaman a create_transaction,
-- create_shared_expense, create_expense_with_goal y contribute_to_goal tal como están.
--
-- Errores nuevos (research R7; T035 los traduce en src/lib/db/errors.ts):
--  JT401 recurrenceNotFound · JT402 occurrenceChanged · JT403 occurrenceAlreadyResolved · JT404 occurrenceNotEligible ·
--  JT405 linkNotAllowed · JT406 recurrenceNotEditable · JT407 recurrenceInvalid · JT408 frequencyChangeEmpty ·
--  JT409 occurrenceChainTooLong · JT410 skipNotReversible · JT411 occurrenceDateInFuture · JT412 confirmKeyCollision.
-- Se reutilizan JT202 goalNotOpen y JT011 versionConflict.
--
-- Decisión de construcción (R5; F141-2): una lectura de cuerpo SQL estándar no puede hacer `raise`. Para que una cadena de
-- más de 64 pasos haga fallar la lectura entera, sin truncar, el recorrido convierte su número de pasos al dominio
-- juntia_private.recurring_chain_steps, cuya restricción se llama "occurrenceChainTooLong": la lectura falla con 23514 y
-- ese nombre, que errors.ts traduce. Las escrituras recorren la cadena con recurring_chain_walk y dan JT409.

-- Permiso temporal para transferir la propiedad a juntia_writer (regla 11: se revoca al final de esta migración).
grant create on schema juntia_private to juntia_writer;

-- =====================================================================================================================
-- T028 · Auxiliares.
-- =====================================================================================================================
create domain juntia_private.recurring_chain_steps as integer constraint "occurrenceChainTooLong" check(value<=64);

-- El calendario puro (ADR-016 §2, §3; research R4). Gemela de positions() de src/domain/recurrences/calendar.ts: las dos
-- recorren tests/fixtures/recurrences/calendar-cases.json. p_days es la lista de días por versión, en orden de versión;
-- la posición k usa el último elemento con "from" <= k (day_from_position). Devuelve las posiciones desde p_from, dentro
-- de N (p_count) y de end_date, con fecha prevista <= p_to. No lee ninguna tabla ni el reloj.
create function juntia_private.recurring_positions(p_unit text,p_interval integer,p_origin date,p_days jsonb,p_end_date date,
 p_count integer,p_from integer,p_to date) returns table("position" integer,period_start date,planned_date date)
language sql immutable parallel safe security invoker set search_path=''
begin atomic
 select k.k,case when p_unit='once' then pl.planned else s.ps end,pl.planned
 from (select least(p_to,coalesce(p_end_date,p_to),'9999-12-31'::date) as lim,
   (extract(year from p_origin)::integer*12+extract(month from p_origin)::integer-1) as om) b
 cross join lateral generate_series(greatest(p_from,1),
  least(case when p_unit='once' then 1 else coalesce(p_count,2147483647) end,
   case p_unit
    when 'once' then 1
    when 'day' then greatest((b.lim-p_origin)/p_interval+1,0)
    when 'week' then greatest((b.lim-p_origin)/(7*p_interval)+1,0)
    when 'month' then greatest(((extract(year from b.lim)::integer*12+extract(month from b.lim)::integer-1)-b.om)/p_interval+1,0)
    when 'semimonth' then greatest(((extract(year from b.lim)::integer*12+extract(month from b.lim)::integer-1)*2+(extract(day from b.lim)>=16)::integer)
     -(b.om*2+(extract(day from p_origin)>=16)::integer)+1,0)
   end)) k(k)
 cross join lateral (select b.om*2+(extract(day from p_origin)>=16)::integer+k.k-1 as h) hs
 cross join lateral (select case p_unit
   when 'month' then (make_date((b.om+(k.k-1)*p_interval)/12,(b.om+(k.k-1)*p_interval)%12+1,1))
   when 'week' then p_origin+(k.k-1)*7*p_interval
   when 'day' then p_origin+(k.k-1)*p_interval
   when 'semimonth' then make_date((hs.h/2)/12,(hs.h/2)%12+1,case when hs.h%2=1 then 16 else 1 end)
   else p_origin end as ps) s
 cross join lateral (select extract(day from (make_date(extract(year from s.ps)::integer,extract(month from s.ps)::integer,1)+interval '1 month'-interval '1 day'))::integer as last_day) ld
 cross join lateral (select d.e from jsonb_array_elements(p_days) with ordinality d(e,o)
   order by ((d.e->>'from')::integer<=k.k) desc,case when (d.e->>'from')::integer<=k.k then d.o else -d.o end desc limit 1) dd
 cross join lateral (select case p_unit
   when 'month' then make_date(extract(year from s.ps)::integer,extract(month from s.ps)::integer,least((dd.e->>'ref_day')::integer,ld.last_day))
   when 'week' then s.ps+((dd.e->>'weekday')::integer-1)
   when 'day' then s.ps
   when 'semimonth' then case when extract(day from s.ps)>=16
    then make_date(extract(year from s.ps)::integer,extract(month from s.ps)::integer,least((dd.e->'semimonth_days'->>1)::integer,ld.last_day))
    else make_date(extract(year from s.ps)::integer,extract(month from s.ps)::integer,(dd.e->'semimonth_days'->>0)::integer) end
   else coalesce((dd.e->>'once_date')::date,s.ps) end as planned) pl
 where pl.planned<=b.lim
 order by k.k;
end;

-- «Hoy» en Bogotá (research R18): la expresión canónica, sin ningún valor de sustitución. Las lecturas no la llaman:
-- escriben la misma expresión en su cuerpo.
create function juntia_private.today_bogota() returns date language sql stable security invoker set search_path=''
return (clock_timestamp() at time zone 'America/Bogota')::date;

-- R16: la regla bloqueada, con la pareja antes si es compartida. Lo que no se ve da recurrenceNotFound.
create function juntia_private.lock_recurring_rule(p_rule_id uuid) returns juntia_data.recurring_rules
language plpgsql security invoker set search_path='' as $$
declare r juntia_data.recurring_rules; gid uuid;
begin
 select * into r from juntia_data.recurring_rules where id=p_rule_id;
 if not found then raise exception using errcode='JT401',message='recurrenceNotFound'; end if;
 if r.group_id is not null then
  gid:=juntia_private.lock_active_couple();
  if gid<>r.group_id then raise exception using errcode='JT401',message='recurrenceNotFound'; end if;
 end if;
 select * into r from juntia_data.recurring_rules where id=p_rule_id for update;
 if not found then raise exception using errcode='JT401',message='recurrenceNotFound'; end if;
 return r;
end $$;

-- ADR-016 §8: el recorrido de la cadena de un gasto privado, hacia delante (moved_to; o el privado restaurado desde el
-- nodo) o hacia atrás (moved_from o restored_from). Devuelve los nodos en orden. Más de 64 nodos: JT409, nunca truncado.
create function juntia_private.recurring_chain_walk(p_transaction_id uuid,p_backward boolean) returns uuid[]
language plpgsql stable security invoker set search_path='' as $$
declare nodes uuid[]:=array[p_transaction_id]; cur uuid:=p_transaction_id; nxt uuid;
begin
 loop
  nxt:=null;
  if p_backward then
   select coalesce(t.moved_from_transaction_id,t.restored_from_transaction_id) into nxt from juntia_data.transactions t where t.id=cur;
  else
   select coalesce(t.moved_to_transaction_id,(select x.id from juntia_data.transactions x where x.restored_from_transaction_id=t.id
    order by x.created_at,x.id limit 1)) into nxt from juntia_data.transactions t where t.id=cur;
  end if;
  exit when nxt is null;
  if cardinality(nodes)>=64 then raise exception using errcode='JT409',message='occurrenceChainTooLong'; end if;
  nodes:=nodes||nxt; cur:=nxt;
 end loop;
 return nodes;
end $$;

-- R6 (C2): antes de la interior, que no exista su fila de idempotencia; después, que esté completed y que la haya escrito
-- ESTA transacción (xmin = pg_current_xact_id()). Si no, confirmKeyCollision, que aborta todo sin efectos.
create function juntia_private.assert_fresh_inner_write(p_action text,p_key uuid,p_phase text) returns void
language plpgsql security invoker set search_path='' as $$
declare rec record;
begin
 select ir.status,ir.xmin::text as row_xmin into rec from juntia_data.idempotency_records ir
  where ir.actor_user_id=juntia_private.current_uid() and ir.action=p_action and ir.idempotency_key=p_key;
 if p_phase='before' then
  if found then raise exception using errcode='JT412',message='confirmKeyCollision'; end if;
 elsif not found or rec.status<>'completed' or rec.row_xmin<>(pg_current_xact_id()::xid)::text then
  raise exception using errcode='JT412',message='confirmKeyCollision';
 end if;
end $$;

revoke all on function juntia_private.recurring_positions(text,integer,date,jsonb,date,integer,integer,date),juntia_private.today_bogota(),
 juntia_private.lock_recurring_rule(uuid),juntia_private.recurring_chain_walk(uuid,boolean),juntia_private.assert_fresh_inner_write(text,uuid,text)
 from public,anon,authenticated;
grant execute on function juntia_private.recurring_positions(text,integer,date,jsonb,date,integer,integer,date) to authenticated,juntia_writer;
grant execute on function juntia_private.today_bogota(),juntia_private.lock_recurring_rule(uuid),juntia_private.recurring_chain_walk(uuid,boolean),
 juntia_private.assert_fresh_inner_write(text,uuid,text) to juntia_writer;

-- =====================================================================================================================
-- T029 · Lecturas. Cuerpo SQL estándar o vistas security_invoker, con filtros de contexto explícitos además de la RLS.
-- Ninguna llama a today_bogota(): escriben la expresión canónica. La precedencia de estados vive SOLO aquí, en
-- public.recurring_occurrences_between; las demás lecturas y las escrituras la llaman.
-- =====================================================================================================================
-- p_context: 'me' (privadas de quien llama), 'us' (compartidas de su pareja activa) o 'any' (las dos; para una regla).
-- p_position: una sola posición (las escrituras y las sugerencias la usan, con p_from nulo y p_to 'infinity').
create function public.recurring_occurrences_between(p_from date,p_to date,p_context text,p_rule_id uuid default null,p_position integer default null)
returns table(rule_id uuid,kind text,context text,"position" integer,planned_date date,version_no integer,state text,reopened boolean,
 occurrence_id uuid,occurrence_count integer,name text,amount_kind text,amount_minor text,amount_min_minor text,amount_max_minor text,
 income_type text,certainty text,category_id text,goal_id uuid,link_id uuid,link_mode text,linked_transaction_id uuid,linked_goal_entry_id uuid,
 effective_transaction_id uuid,effective_goal_entry_id uuid,effective_voided_at timestamptz,unskipped_at timestamptz,rule_created_at timestamptz)
language sql stable security invoker set search_path=''
begin atomic
 with recursive
 rules as materialized (
  select r.* from juntia_data.recurring_rules r
  where (p_rule_id is null or r.id=p_rule_id)
   and ((p_context in ('me','any') and r.owner_user_id=(select auth.uid()))
    or (p_context in ('us','any') and r.group_id is not null and juntia_private.is_couple_member(r.group_id)))),
 days as (
  select v.rule_id,jsonb_agg(jsonb_build_object('from',v.day_from_position,'ref_day',v.ref_day,'weekday',v.weekday,
   'semimonth_days',to_jsonb(v.semimonth_days),'once_date',v.once_date) order by v.version_no) as days
  from juntia_data.recurring_rule_versions v join rules r on r.id=v.rule_id group by v.rule_id),
 cal as (
  select r.id as rule_id,p."position",p.planned_date from rules r join days d on d.rule_id=r.id
  cross join lateral juntia_private.recurring_positions(r.unit,r."interval",r.origin_period_start,d.days,r.end_date,
   case when p_position is null then r.occurrence_count else least(coalesce(r.occurrence_count,p_position),p_position) end,coalesce(p_position,1),p_to) p),
 occ as (
  select o.* from juntia_data.recurring_occurrences o join rules r on r.id=o.rule_id where p_position is null or o."position"=p_position),
 pos as (
  select coalesce(c.rule_id,o.rule_id) as rule_id,coalesce(c."position",o."position") as "position",coalesce(o.planned_date,c.planned_date) as planned_date,
   o.id as occurrence_id,o.rule_version_no,o.skipped_at,o.cancelled_at,o.unskipped_at
  from cal c full join occ o on o.rule_id=c.rule_id and o."position"=c."position"),
 inrange as materialized (select * from pos where pos.planned_date>=coalesce(p_from,'-infinity'::date) and pos.planned_date<=p_to),
 links as (
  select l.* from juntia_data.recurring_occurrence_links l join inrange i on i.occurrence_id=l.occurrence_id where l.superseded_at is null),
 chain(link_id,tx_id,step) as (
  select l.id,l.transaction_id,1 from links l join juntia_data.transactions t on t.id=l.transaction_id where t.group_id is null and t.type='expense'
  union all
  select ch.link_id,nx.id,ch.step+1 from chain ch join juntia_data.transactions t on t.id=ch.tx_id
  cross join lateral (select coalesce(t.moved_to_transaction_id,(select x.id from juntia_data.transactions x where x.restored_from_transaction_id=t.id
   order by x.created_at,x.id limit 1)) as id) nx
  where nx.id is not null and ch.step<=64),
 -- Materializada: el dominio se evalúa en todas las filas, así que 65 nodos hacen fallar la lectura entera.
 chain_end as materialized (
  select distinct on (ch.link_id) ch.link_id,ch.tx_id from chain ch
  where ch.step::juntia_private.recurring_chain_steps>=1 order by ch.link_id,ch.step desc),
 eff as (
  select l.id as link_id,l.occurrence_id,l.mode,l.transaction_id,l.goal_entry_id,
   case when l.transaction_id is not null then coalesce(ce.tx_id,l.transaction_id) end as eff_tx
  from links l left join chain_end ce on ce.link_id=l.id),
 eff2 as (
  select e.*,
   case when e.eff_tx is not null then coalesce(t.status='active',false)
    else not exists(select 1 from juntia_data.goal_ledger_entries vd where vd.voids_entry_id=e.goal_entry_id) end as active,
   case when e.eff_tx is not null then t.voided_at
    else (select vd.created_at from juntia_data.goal_ledger_entries vd where vd.voids_entry_id=e.goal_entry_id) end as voided_at
  from eff e left join juntia_data.transactions t on t.id=e.eff_tx),
 -- Historial efectivo de pausas (ADR-018 §3.2): las filas y, en un aporte, la goal_inactive derivada que aún no tiene fila.
 pauses as (
  select p.rule_id,p.started_on,p.ended_on from juntia_data.recurring_rule_pauses p join rules r on r.id=p.rule_id
  union all
  select r.id,(ev.occurred_at at time zone 'America/Bogota')::date,null::date from rules r
  cross join lateral (select e.occurred_at from juntia_data.goal_status_events e where e.goal_id=r.goal_id and e.status in ('completed','archived')
   and e.goal_version>r.goal_ack_version order by e.goal_version limit 1) ev
  where r.kind='goal_contribution' and not exists(select 1 from juntia_data.recurring_rule_pauses mp where mp.rule_id=r.id and mp.ended_on is null))
 select i.rule_id,r.kind,case when r.group_id is null then 'me' else 'us' end,i."position",i.planned_date,v.version_no,
  -- ADR-016 §5: cancelada > omitida > confirmada > pendiente D1 > consumida > fuera del calendario > pendiente > prevista.
  case
   when i.cancelled_at is not null then 'cancelled'
   when i.skipped_at is not null then 'skipped'
   when e.link_id is not null and e.active then 'confirmed'
   when e.link_id is not null then 'pending'
   when exists(select 1 from pauses pa where pa.rule_id=i.rule_id and pa.started_on<i.planned_date and (pa.ended_on is null or i.planned_date<pa.ended_on)) then 'consumed'
   when r.lifecycle<>'open' or i."position">coalesce(r.occurrence_count,case when r.unit='once' then 1 end,2147483647)
    or i.planned_date>coalesce(r.end_date,'infinity'::date) then 'outside'
   when i.planned_date<=(clock_timestamp() at time zone 'America/Bogota')::date then 'pending'
   else 'forecast'
  end,
  i.cancelled_at is null and i.skipped_at is null and e.link_id is not null and not e.active,
  i.occurrence_id,r.occurrence_count,v.name,v.amount_kind,v.amount_minor::text,v.amount_min_minor::text,v.amount_max_minor::text,
  v.income_type,v.certainty,v.category_id,r.goal_id,e.link_id,e.mode,e.transaction_id,e.goal_entry_id,e.eff_tx,
  case when e.eff_tx is null then e.goal_entry_id end,case when e.link_id is not null and not e.active then e.voided_at end,i.unskipped_at,r.created_at
 from inrange i
 join rules r on r.id=i.rule_id
 join juntia_data.recurring_rule_versions v on v.rule_id=i.rule_id and v.version_no=coalesce(i.rule_version_no,
  (select max(v2.version_no) from juntia_data.recurring_rule_versions v2 where v2.rule_id=i.rule_id and v2.effective_from_position<=i."position"))
 left join eff2 e on e.occurrence_id=i.occurrence_id
 order by i.planned_date,i.rule_id,i."position";
end;

-- Las reglas visibles con su versión vigente, su estado derivado (ADR-016 §6.1), la siguiente prevista, «n de N» y la fecha
-- de su última instancia con hechos.
create view public.recurring_rules_overview with (security_invoker=true) as
select r.id,r.kind,case when r.group_id is null then 'me' else 'us' end as context,r.goal_id,r.unit,r."interval",r.start_date,r.end_date,
 r.occurrence_count,r.lifecycle,r.ended_on,r.archived_at,r.version,r.created_at,v.version_no as current_version_no,v.name,v.amount_kind,
 v.amount_minor::text as amount_minor,v.amount_min_minor::text as amount_min_minor,v.amount_max_minor::text as amount_max_minor,v.income_type,
 v.certainty,v.condition_text,v.category_id,v.payer_user_id,v.split_mode,v.split_percents,v.parts,v.responsible_user_id,v.funding_mode,
 v.ref_day,v.weekday,v.semimonth_days,v.once_date,
 case
  when r.lifecycle='archived' then 'archived'
  when r.lifecycle='ended_manual' then 'ended_manual'
  when (lp.d is not null and lp.d<=t.today) or (r.end_date is not null and t.today>r.end_date) then 'ended_auto'
  when exists(select 1 from juntia_data.recurring_rule_pauses p where p.rule_id=r.id and p.ended_on is null) or dp.started_on is not null then 'paused'
  else 'active'
 end as state,
 nx.planned_date as next_date,nx."position" as next_position,
 -- La fecha más lejana con hechos (omisión, vínculo, cancelación): la exportación extiende su rango hasta ella (R14).
 (select max(o.planned_date) from juntia_data.recurring_occurrences o where o.rule_id=r.id) as last_fact_date
from juntia_data.recurring_rules r
cross join lateral (select (clock_timestamp() at time zone 'America/Bogota')::date as today) t
cross join lateral (select * from juntia_data.recurring_rule_versions vv where vv.rule_id=r.id order by vv.version_no desc limit 1) v
left join lateral (select coalesce(
  (select o.planned_date from juntia_data.recurring_occurrences o where o.rule_id=r.id and o."position"=coalesce(r.occurrence_count,1)),
  (select p.planned_date from juntia_private.recurring_positions(r.unit,r."interval",r.origin_period_start,
    (select jsonb_agg(jsonb_build_object('from',x.day_from_position,'ref_day',x.ref_day,'weekday',x.weekday,'semimonth_days',to_jsonb(x.semimonth_days),
     'once_date',x.once_date) order by x.version_no) from juntia_data.recurring_rule_versions x where x.rule_id=r.id),
    null,coalesce(r.occurrence_count,1),coalesce(r.occurrence_count,1),'9999-12-31'::date) p)) as d
  where r.occurrence_count is not null or r.unit='once') lp on true
left join lateral (select (e.occurred_at at time zone 'America/Bogota')::date as started_on from juntia_data.goal_status_events e
  where r.kind='goal_contribution' and e.goal_id=r.goal_id and e.status in ('completed','archived') and e.goal_version>r.goal_ack_version
   and not exists(select 1 from juntia_data.recurring_rule_pauses mp where mp.rule_id=r.id and mp.ended_on is null)
  order by e.goal_version limit 1) dp on true
left join lateral (select x."position",x.planned_date from public.recurring_occurrences_between(t.today,
  t.today+case r.unit when 'day' then r."interval" when 'week' then 7*r."interval" when 'semimonth' then 16 when 'month' then 31*r."interval" else 36600 end+1,
  'any',r.id) x where x.state='forecast' order by x.planned_date,x."position" limit 1) nx on true
where r.owner_user_id=(select auth.uid()) or (r.group_id is not null and juntia_private.is_couple_member(r.group_id));

-- El detalle de una regla: la fila del resumen, sus versiones, su historial efectivo de pausas (con la derivada marcada) y
-- las posiciones ya consumidas por una pausa. Nulo si no se ve (el adaptador lo traduce a recurrenceNotFound).
create function public.recurring_rule_detail(p_rule_id uuid) returns jsonb language sql stable security invoker set search_path=''
begin atomic
 select jsonb_build_object(
  'rule',to_jsonb(o),
  'versions',(select jsonb_agg(to_jsonb(v)-'amount_minor'-'amount_min_minor'-'amount_max_minor'
    ||jsonb_build_object('amount_minor',v.amount_minor::text,'amount_min_minor',v.amount_min_minor::text,'amount_max_minor',v.amount_max_minor::text)
    order by v.version_no) from juntia_data.recurring_rule_versions v where v.rule_id=o.id),
  'pauses',coalesce((select jsonb_agg(p order by p->>'started_on') from (
    select jsonb_build_object('reason',pr.reason,'started_on',pr.started_on,'ended_on',pr.ended_on,'derived',false) as p
    from juntia_data.recurring_rule_pauses pr where pr.rule_id=o.id
    union all
    select jsonb_build_object('reason','goal_inactive','started_on',(e.occurred_at at time zone 'America/Bogota')::date,'ended_on',null,'derived',true)
    from juntia_data.recurring_rules r cross join lateral (select ev.occurred_at from juntia_data.goal_status_events ev where ev.goal_id=r.goal_id
     and ev.status in ('completed','archived') and ev.goal_version>r.goal_ack_version order by ev.goal_version limit 1) e
    where r.id=o.id and r.kind='goal_contribution' and not exists(select 1 from juntia_data.recurring_rule_pauses mp where mp.rule_id=r.id and mp.ended_on is null)
   ) ps),'[]'::jsonb),
  'consumed',(select coalesce(jsonb_agg(jsonb_build_object('position',x."position",'planned_date',x.planned_date) order by x."position"),'[]'::jsonb)
    from public.recurring_occurrences_between(null,(clock_timestamp() at time zone 'America/Bogota')::date,'any',o.id) x where x.state='consumed'))
 from public.recurring_rules_overview o where o.id=p_rule_id;
end;

-- «Por confirmar» (R10): instancias en estado pendiente, incluidas las reabiertas por D1 y las de reglas archivadas (P5).
-- Cursor (planned_date, rule_id, position); p_limit nulo = todas. recurring_pending_counts es count(*) de esta consulta.
create function public.recurring_pending(p_context text,p_after_date date default null,p_after_rule uuid default null,
 p_after_position integer default null,p_limit integer default 30)
returns table(rule_id uuid,kind text,context text,"position" integer,planned_date date,version_no integer,state text,reopened boolean,
 occurrence_id uuid,occurrence_count integer,name text,amount_kind text,amount_minor text,amount_min_minor text,amount_max_minor text,
 income_type text,certainty text,category_id text,goal_id uuid,link_id uuid,link_mode text,linked_transaction_id uuid,linked_goal_entry_id uuid,
 effective_transaction_id uuid,effective_goal_entry_id uuid,effective_voided_at timestamptz,unskipped_at timestamptz,rule_created_at timestamptz)
language sql stable security invoker set search_path=''
begin atomic
 select x.* from public.recurring_occurrences_between(null,
  greatest((clock_timestamp() at time zone 'America/Bogota')::date,(select max(o.planned_date) from juntia_data.recurring_occurrences o)),p_context) x
 where p_context in ('me','us') and x.state='pending'
  and (p_after_date is null or (x.planned_date,x.rule_id,x."position")>(p_after_date,p_after_rule,p_after_position))
 order by x.planned_date,x.rule_id,x."position"
 limit p_limit;
end;

create function public.recurring_pending_counts(p_context text) returns jsonb language sql stable security invoker set search_path=''
begin atomic
 select case
  when p_context='us' then jsonb_build_object('couple',(select count(*) from public.recurring_pending('us',null,null,null,null)))
  when p_context='me' then jsonb_build_object('own',(select count(*) from public.recurring_pending('me',null,null,null,null)),
   'couple',(select count(*) from public.recurring_pending('us',null,null,null,null)))
 end;
end;

-- ADR-017 §4 (research R12): solo gastos, previstas y pendientes (con las reabiertas), por la fecha resuelta en el mes de
-- p_month; Yo con los privados propios, Nosotros con los compartidos. Importes como texto.
create function public.recurring_expense_total(p_month date,p_context text) returns jsonb language sql stable security invoker set search_path=''
begin atomic
 select jsonb_build_object('included_count',count(*),
  'fixed_count',count(*) filter(where x.amount_kind='fixed'),
  'fixed_minor',coalesce(sum(x.amount_minor::numeric) filter(where x.amount_kind='fixed'),0)::text,
  'range_count',count(*) filter(where x.amount_kind='range'),
  'range_min_minor',coalesce(sum(x.amount_min_minor::numeric) filter(where x.amount_kind='range'),0)::text,
  'range_max_minor',coalesce(sum(x.amount_max_minor::numeric) filter(where x.amount_kind='range'),0)::text,
  'unknown_count',count(*) filter(where x.amount_kind='unknown'))
 from public.recurring_occurrences_between(make_date(extract(year from p_month)::integer,extract(month from p_month)::integer,1),
  (make_date(extract(year from p_month)::integer,extract(month from p_month)::integer,1)+interval '1 month'-interval '1 day')::date,p_context) x
 where p_context in ('me','us') and x.kind='expense' and x.state in ('forecast','pending');
end;

-- Vista previa de finalizar, eliminar o cambiar frecuencia (ADR-016 §3.4, §6.3, P3; research R7, R19). «expected» es la
-- lista exacta que la escritura recibe en p_expected_cancellations: con historia, las instancias sin resolver que se
-- cancelan (pendientes, reabiertas y, en un compromiso finito, las previstas); sin historia (eliminar o cambiar), las
-- pendientes calculadas que desaparecen. c es el corte de §3.4 y n_prime, N′ (solo con N).
create function public.recurring_end_preview(p_rule_id uuid,p_mode text,p_new_rule jsonb default null) returns jsonb
language sql stable security invoker set search_path=''
begin atomic
 with r as (select * from juntia_data.recurring_rules rr where rr.id=p_rule_id and p_mode in ('end','delete','change')),
 h as (select exists(select 1 from juntia_data.recurring_occurrences o where o.rule_id=p_rule_id) as has_history),
 t as (select (clock_timestamp() at time zone 'America/Bogota')::date as today),
 x as (select q.* from r cross join t cross join public.recurring_occurrences_between(null,
   case when r.occurrence_count is not null or r.end_date is not null or r.unit='once' then 'infinity'::date
    else greatest(t.today,(select max(o.planned_date) from juntia_data.recurring_occurrences o where o.rule_id=r.id)) end,'any',p_rule_id) q),
 c as (select coalesce(max(x."position") filter(where x.planned_date<=t.today),0) as c from x cross join t),
 lists as (select
   coalesce(jsonb_agg(jsonb_build_object('position',x."position",'planned_date',x.planned_date,'version_no',x.version_no) order by x."position")
    filter(where x.state='pending' or (x.state='forecast' and (r.occurrence_count is not null or r.end_date is not null or r.unit='once'))),'[]'::jsonb) as cancellations,
   coalesce(jsonb_agg(jsonb_build_object('position',x."position",'planned_date',x.planned_date,'version_no',x.version_no) order by x."position")
    filter(where x.state='pending'),'[]'::jsonb) as disappearing,
   count(*) filter(where x."position">(select c.c from c) and x.state in ('confirmed','skipped') or (x."position">(select c.c from c) and x.reopened)) as kept
  from r left join x on true)
 select jsonb_build_object('rule_id',r.id,'mode',p_mode,'has_history',h.has_history,
  'disposition',case when p_mode='end' then 'end' when h.has_history then case when p_mode='delete' then 'archive' else 'end' end else 'delete' end,
  'c',c.c,'n_prime',case when r.unit='once' then 1-c.c-l.kept when r.occurrence_count is not null then r.occurrence_count-c.c-l.kept end,
  'expected',case when p_mode<>'end' and not h.has_history then l.disappearing else l.cancellations end,
  'disappearing',case when h.has_history then '[]'::jsonb else l.disappearing end)
 from r cross join h cross join c cross join lists l;
end;

-- Búsqueda manual con el filtro duro de ADR-016 §7.4 (research R8): mismo tipo, mismo contexto, activo, fecha <= hoy, sin
-- vínculo ordinario previo y, en un gasto privado, que no sea el efectivo de otra instancia privada de quien llama
-- (cadena completa hacia atrás). Sin ventana; cursor (movement_date, id) descendente. Solo para una instancia elegible.
create function public.recurring_link_search(p_rule_id uuid,p_position integer,p_query text default null,p_after_date date default null,
 p_after_id uuid default null,p_limit integer default 30)
returns table(transaction_id uuid,goal_entry_id uuid,movement_date date,amount_minor text,category_id text,description text,created_at timestamptz,
 rule_id uuid,"position" integer,planned_date date,version_no integer)
language sql stable security invoker set search_path=''
begin atomic
 with recursive
 inst as materialized (select x.*,r.group_id,r.owner_user_id from public.recurring_occurrences_between(null,'infinity'::date,'any',p_rule_id,p_position) x
  join juntia_data.recurring_rules r on r.id=x.rule_id where x.state in ('forecast','pending')),
 cand as (
  select t.id as tid,null::uuid as eid,t.transaction_date as d,t.amount_minor as a,t.category_id as cat,t.description as ds,t.created_at as ca,
   (t.group_id is null and t.type='expense') as private_expense
  from inst i join juntia_data.transactions t on t.type=i.kind and t.status='active' and t.currency='COP'
   and ((i.context='me' and t.group_id is null and t.owner_user_id=(select auth.uid())) or (i.context='us' and t.group_id=i.group_id))
  where i.kind in ('expense','income') and t.transaction_date<=(clock_timestamp() at time zone 'America/Bogota')::date
   and not exists(select 1 from juntia_data.recurring_occurrence_links l where l.transaction_id=t.id)
   and (p_query is null or t.description ilike '%'||replace(replace(replace(p_query,'\','\\'),'%','\%'),'_','\_')||'%')
  union all
  select null::uuid,e.id,e.entry_date,e.amount_minor,null::text,null::text,e.created_at,false
  from inst i join juntia_data.goal_ledger_entries e on e.goal_id=i.goal_id and e.kind='contribution' and e.member_user_id=(select auth.uid())
  where i.kind='goal_contribution' and p_query is null and e.entry_date<=(clock_timestamp() at time zone 'America/Bogota')::date
   and not exists(select 1 from juntia_data.goal_ledger_entries vd where vd.voids_entry_id=e.id)
   and not exists(select 1 from juntia_data.recurring_occurrence_links l where l.goal_entry_id=e.id)),
 anc(tid,node,step) as (
  select c.tid,c.tid,1 from cand c where c.private_expense
  union all
  select a.tid,coalesce(t.moved_from_transaction_id,t.restored_from_transaction_id),a.step+1 from anc a join juntia_data.transactions t on t.id=a.node
  where coalesce(t.moved_from_transaction_id,t.restored_from_transaction_id) is not null and a.step<=64),
 anc_ok as materialized (select * from anc where anc.step::juntia_private.recurring_chain_steps>=1),
 blocked as (
  select distinct a.tid from anc_ok a join juntia_data.recurring_occurrence_links l on l.transaction_id=a.node and l.superseded_at is null
  join juntia_data.recurring_occurrences o on o.id=l.occurrence_id join juntia_data.recurring_rules rr on rr.id=o.rule_id
  where rr.group_id is null and rr.owner_user_id=(select auth.uid()))
 select c.tid,c.eid,c.d,c.a::text,c.cat,c.ds,c.ca,i.rule_id,i."position",i.planned_date,i.version_no
 from cand c cross join inst i
 where (c.tid is null or c.tid not in (select b.tid from blocked b))
  and (p_after_date is null or (c.d,coalesce(c.tid,c.eid))<(p_after_date,p_after_id))
 order by c.d desc,coalesce(c.tid,c.eid) desc
 limit p_limit;
end;

-- Sugerencias (ADR-016 §7.6; research R8): los candidatos de la búsqueda en la ventana d ± w (w = la mitad del intervalo
-- en días, entre 3 y 15; 15 en una sola fecha), hasta tres, por importe, categoría, distancia, created_at e id.
create function public.recurring_link_suggestions(p_rule_id uuid,p_position integer)
returns table(transaction_id uuid,goal_entry_id uuid,movement_date date,amount_minor text,category_id text,description text,created_at timestamptz,
 rule_id uuid,"position" integer,planned_date date,version_no integer)
language sql stable security invoker set search_path=''
begin atomic
 with i as (
  select x.planned_date,x.amount_kind,x.amount_minor::bigint as am,x.amount_min_minor::bigint as amin,x.amount_max_minor::bigint as amax,x.category_id as cat,
   case when r.unit='once' then 15 else least(15,greatest(3,(case r.unit when 'day' then r."interval" when 'week' then 7*r."interval"
    when 'semimonth' then 15 else 30*r."interval" end)/2)) end as w
  from public.recurring_occurrences_between(null,'infinity'::date,'any',p_rule_id,p_position) x join juntia_data.recurring_rules r on r.id=x.rule_id
  where x.state in ('forecast','pending'))
 select s.* from public.recurring_link_search(p_rule_id,p_position,null,null,null,null) s cross join i
 where s.movement_date between i.planned_date-i.w and i.planned_date+i.w
 order by case when (i.amount_kind='fixed' and s.amount_minor::bigint=i.am) or (i.amount_kind='range' and s.amount_minor::bigint between i.amin and i.amax) then 0 else 1 end,
  case when i.cat is not null and s.category_id=i.cat then 0 else 1 end,
  abs(s.movement_date-i.planned_date),s.created_at desc,coalesce(s.transaction_id,s.goal_entry_id)
 limit 3;
end;

-- Enlaces vigentes de quien consulta (FR-019): la capa de servidor los une a Actividad.
create view public.occurrence_links with (security_invoker=true) as
select l.transaction_id,l.goal_entry_id,o.rule_id,o."position",o.planned_date,o.rule_version_no as version_no,l.mode,l.created_at,
 (select v.name from juntia_data.recurring_rule_versions v where v.rule_id=o.rule_id and v.version_no=o.rule_version_no) as rule_name,
 case when r.group_id is null then 'me' else 'us' end as context
from juntia_data.recurring_occurrence_links l
join juntia_data.recurring_occurrences o on o.id=l.occurrence_id
join juntia_data.recurring_rules r on r.id=o.rule_id
where l.superseded_at is null and (r.owner_user_id=(select auth.uid()) or (r.group_id is not null and juntia_private.is_couple_member(r.group_id)));

-- La colección histórica de la exportación (ADR-016 §13): todos los vínculos, también los sustituidos. Con lo necesario
-- para entender el vínculo cuyo movimiento ya no está activo: tipo, fecha efectiva, importe como texto y si sigue activo.
-- Solo el movimiento vinculado, nunca sus sucesores de la cadena, y con la RLS de quien lee (left join: lo que no ve, nulo).
create view public.recurring_link_history with (security_invoker=true) as
select l.id as link_id,o.rule_id,o."position",o.planned_date,o.rule_version_no as version_no,l.transaction_id,l.goal_entry_id,l.mode,
 l.created_at,l.superseded_at,case when r.group_id is null then 'me' else 'us' end as context,
 coalesce(t.type,case when e.id is not null then 'goal_contribution' end) as movement_type,
 coalesce(t.transaction_date,e.entry_date) as movement_date,
 coalesce(t.amount_minor,e.amount_minor)::text as movement_amount_minor,
 case when t.id is not null then t.status='active'
  when e.id is not null then not exists(select 1 from juntia_data.goal_ledger_entries vd where vd.voids_entry_id=e.id) end as movement_active
from juntia_data.recurring_occurrence_links l
join juntia_data.recurring_occurrences o on o.id=l.occurrence_id
join juntia_data.recurring_rules r on r.id=o.rule_id
left join juntia_data.transactions t on t.id=l.transaction_id
left join juntia_data.goal_ledger_entries e on e.id=l.goal_entry_id
where r.owner_user_id=(select auth.uid()) or (r.group_id is not null and juntia_private.is_couple_member(r.group_id));

revoke all on public.recurring_rules_overview,public.occurrence_links,public.recurring_link_history from public,anon,authenticated;
grant select on public.recurring_rules_overview,public.occurrence_links,public.recurring_link_history to authenticated,juntia_writer;
revoke all on function public.recurring_occurrences_between(date,date,text,uuid,integer),public.recurring_rule_detail(uuid),
 public.recurring_pending(text,date,uuid,integer,integer),public.recurring_pending_counts(text),public.recurring_expense_total(date,text),
 public.recurring_end_preview(uuid,text,jsonb),public.recurring_link_search(uuid,integer,text,date,uuid,integer),
 public.recurring_link_suggestions(uuid,integer) from public,anon,authenticated;
grant execute on function public.recurring_occurrences_between(date,date,text,uuid,integer),public.recurring_rule_detail(uuid),
 public.recurring_pending(text,date,uuid,integer,integer),public.recurring_pending_counts(text),public.recurring_expense_total(date,text),
 public.recurring_end_preview(uuid,text,jsonb),public.recurring_link_search(uuid,integer,text,date,uuid,integer),
 public.recurring_link_suggestions(uuid,integer) to authenticated,juntia_writer;

-- =====================================================================================================================
-- T030 · Reanudación protegida de un aporte (research R20; F141-21, F141-28). En el orden de T027: el rol, sus permisos y
-- sus políticas; después los permisos temporales, las funciones y la revocación.
-- =====================================================================================================================
do $$ begin
 if not exists(select 1 from pg_roles where rolname='juntia_recurring_anchor') then
  create role juntia_recurring_anchor nologin nobypassrls nosuperuser nocreatedb nocreaterole noreplication;
 end if;
end $$;
grant usage on schema juntia_data,juntia_private to juntia_recurring_anchor;
grant select(id,group_id,owner_user_id,status,version) on juntia_data.savings_goals to juntia_recurring_anchor;
grant select(goal_id,goal_version,status,occurred_at) on juntia_data.goal_status_events to juntia_recurring_anchor;
grant select on juntia_data.recurring_rules to juntia_recurring_anchor;
grant update(goal_ack_version) on juntia_data.recurring_rules to juntia_recurring_anchor;
grant select,insert on juntia_data.recurring_rule_pauses to juntia_recurring_anchor;
grant update(ended_on,ended_by) on juntia_data.recurring_rule_pauses to juntia_recurring_anchor;
-- Políticas propias, con el alcance de quien llama: un aporte programado siempre es privado (28.9), así que sus filas son
-- las reglas de quien llama y lo que cuelga de ellas.
create policy recurring_rules_anchor_read on juntia_data.recurring_rules for select to juntia_recurring_anchor
 using(owner_user_id=juntia_private.current_uid());
create policy recurring_rules_anchor_update on juntia_data.recurring_rules for update to juntia_recurring_anchor
 using(owner_user_id=juntia_private.current_uid() and kind='goal_contribution') with check(owner_user_id=juntia_private.current_uid() and kind='goal_contribution');
create policy recurring_pauses_anchor_read on juntia_data.recurring_rule_pauses for select to juntia_recurring_anchor
 using(exists(select 1 from juntia_data.recurring_rules r where r.id=rule_id));
create policy recurring_pauses_anchor_insert on juntia_data.recurring_rule_pauses for insert to juntia_recurring_anchor
 with check(created_by=juntia_private.current_uid() and exists(select 1 from juntia_data.recurring_rules r where r.id=rule_id));
create policy recurring_pauses_anchor_update on juntia_data.recurring_rule_pauses for update to juntia_recurring_anchor
 using(exists(select 1 from juntia_data.recurring_rules r where r.id=rule_id))
 with check(ended_by=juntia_private.current_uid() and exists(select 1 from juntia_data.recurring_rules r where r.id=rule_id));
create policy savings_goals_anchor_read on juntia_data.savings_goals for select to juntia_recurring_anchor
 using(exists(select 1 from juntia_data.recurring_rules r where r.goal_id=savings_goals.id));
create policy goal_status_events_anchor_read on juntia_data.goal_status_events for select to juntia_recurring_anchor
 using(exists(select 1 from juntia_data.recurring_rules r where r.goal_id=goal_status_events.goal_id));
grant execute on function juntia_private.current_uid(),juntia_private.today_bogota() to juntia_recurring_anchor;

-- Permisos temporales para transferir la propiedad (se revocan al final de esta sección).
grant create on schema juntia_private to juntia_recurring_anchor;
grant juntia_recurring_anchor to postgres;

-- Solo bloquea, en el orden de ADR-018 §3.1 y R16 (pareja si la meta es compartida → meta → regla → instancias y pausas por
-- posición), y devuelve el estado y la versión de la meta leídos después de su bloqueo. No escribe nada.
create function juntia_private.lock_goal_resume(p_rule_id uuid) returns table(goal_status text,goal_version integer)
language plpgsql security definer set search_path='' as $$
declare r juntia_data.recurring_rules; g juntia_data.savings_goals;
begin
 select * into r from juntia_data.recurring_rules where id=p_rule_id;
 if not found or r.kind<>'goal_contribution' then raise exception using errcode='JT401',message='recurrenceNotFound'; end if;
 g:=juntia_private.lock_planning_goal(r.goal_id);
 r:=juntia_private.lock_recurring_rule(p_rule_id);
 perform 1 from juntia_data.recurring_occurrences o where o.rule_id=r.id order by o."position" for update;
 perform 1 from juntia_data.recurring_rule_pauses p where p.rule_id=r.id order by p.started_on,p.id for update;
 return query select g.status,g.version;
end $$;
alter function juntia_private.lock_goal_resume(uuid) owner to juntia_writer;
revoke all on function juntia_private.lock_goal_resume(uuid) from public,anon,authenticated;
grant execute on function juntia_private.lock_goal_resume(uuid) to juntia_recurring_anchor;

-- La operación completa de ADR-018 §3.1, punto 4: bloqueos por la vía protegida, meta activa y algo que reanudar, cierre de
-- la pausa (o materialización y cierre de la derivada) y, después, el ancla en la versión leída. Sin parámetro de versión.
create function juntia_private.resume_goal_contribution(p_rule_id uuid) returns void
language plpgsql security definer set search_path='' as $$
declare st record; r juntia_data.recurring_rules; v_today date; v_uid uuid:=juntia_private.current_uid(); v_pause uuid; v_start date;
begin
 select * into st from juntia_private.lock_goal_resume(p_rule_id);
 v_today:=juntia_private.today_bogota();
 select * into r from juntia_data.recurring_rules where id=p_rule_id;
 if not found or r.kind<>'goal_contribution' then raise exception using errcode='JT401',message='recurrenceNotFound'; end if;
 if st.goal_status<>'active' then raise exception using errcode='JT202',message='goalNotOpen'; end if;
 select p.id into v_pause from juntia_data.recurring_rule_pauses p where p.rule_id=r.id and p.ended_on is null;
 if found then
  update juntia_data.recurring_rule_pauses set ended_on=v_today,ended_by=v_uid where id=v_pause;
 else
  select (e.occurred_at at time zone 'America/Bogota')::date into v_start from juntia_data.goal_status_events e
   where e.goal_id=r.goal_id and e.status in ('completed','archived') and e.goal_version>r.goal_ack_version order by e.goal_version limit 1;
  if not found then raise exception using errcode='JT406',message='recurrenceNotEditable'; end if;
  insert into juntia_data.recurring_rule_pauses(rule_id,reason,started_on,ended_on,created_by,ended_by)
   values(r.id,'goal_inactive',v_start,v_today,v_uid,v_uid);
 end if;
 update juntia_data.recurring_rules set goal_ack_version=st.goal_version where id=r.id;
end $$;
alter function juntia_private.resume_goal_contribution(uuid) owner to juntia_recurring_anchor;
revoke all on function juntia_private.resume_goal_contribution(uuid) from public,anon,authenticated,juntia_recurring_anchor;
grant execute on function juntia_private.resume_goal_contribution(uuid) to juntia_writer;

revoke juntia_recurring_anchor from postgres;
revoke create on schema juntia_private from juntia_recurring_anchor;

-- =====================================================================================================================
-- T031 · Escrituras de la regla. Definer de juntia_writer con envoltorio invoker en public (patrón de P0). Cada una con
-- begin_write/finish_write, los bloqueos de R16 y su auditoría (privada: visible_to_user_id = la dueña).
-- =====================================================================================================================
create function juntia_private.create_recurring_rule(p_idempotency_key text,p_kind text,p_context text,p_goal_id uuid,p_unit text,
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
   (select array_agg(e::smallint) from jsonb_array_elements_text(p_version->'split_percents') e),nullif(p_version->'parts','null'::jsonb));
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

-- Edición (ADR-016 §3.4, §4, §6.1): versión nueva desde c + 1 con la regla del periodo en curso; N y fecha final con sus
-- límites; la fecha de una regla 'once' solo sin hechos y > hoy.
create function juntia_private.update_recurring_rule(p_idempotency_key text,p_rule_id uuid,p_expected_version integer,p_changes jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=juntia_private.current_uid(); a text:='update_recurring_rule'; saved jsonb; r juntia_data.recurring_rules;
 r_before juntia_data.recurring_rules; v_prev juntia_data.recurring_rule_versions; v_new juntia_data.recurring_rule_versions; v_state text;
 v_today date; v_c integer; v_c_date date; v_min_pos integer; v_min_date date; v_day jsonb; v_days jsonb; v_planned date;
 v_data jsonb; v_new_count integer; v_new_end date; v_version_changed boolean; v_day_changed boolean;
begin
 saved:=juntia_private.begin_write(a,p_idempotency_key,jsonb_build_object('rule_id',p_rule_id,'expected_version',p_expected_version,'changes',p_changes));
 if saved is not null then return saved; end if;
 if p_changes is null or jsonb_typeof(p_changes)<>'object' or exists(select 1 from jsonb_object_keys(p_changes) k where k not in ('name','amount_kind',
   'amount_minor','amount_min_minor','amount_max_minor','income_type','certainty','condition_text','category_id','payer_user_id','split_mode',
   'split_percents','parts','responsible_user_id','funding_mode','day','occurrence_count','end_date','once_date')) then
  raise exception using errcode='JT407',message='recurrenceInvalid';
 end if;
 -- R16 (F143-1): en un aporte, la meta antes que la regla. «Hoy» se lee después de los bloqueos y rige toda la edición
 -- (F143-3): una espera que cruza la medianoche corta con el día de después de la espera.
 select * into r from juntia_data.recurring_rules where id=p_rule_id;
 if not found then raise exception using errcode='JT401',message='recurrenceNotFound'; end if;
 if r.kind='goal_contribution' then perform juntia_private.lock_planning_goal(r.goal_id); end if;
 r:=juntia_private.lock_recurring_rule(p_rule_id);
 perform 1 from juntia_data.recurring_occurrences o where o.rule_id=r.id order by o."position" for update;
 v_today:=juntia_private.today_bogota();
 if r.version is distinct from p_expected_version then raise exception using errcode='JT011',message='versionConflict'; end if;
 select o.state into v_state from public.recurring_rules_overview o where o.id=r.id;
 if v_state is null or v_state not in ('active','paused') then raise exception using errcode='JT406',message='recurrenceNotEditable'; end if;
 r_before:=r;
 select * into v_prev from juntia_data.recurring_rule_versions v where v.rule_id=r.id order by v.version_no desc limit 1;
 -- Corte (§3.4): la última posición con fecha <= hoy.
 select coalesce(max(x."position"),0) into v_c from public.recurring_occurrences_between(null,v_today,'any',r.id) x;
 select x.planned_date into v_c_date from public.recurring_occurrences_between(null,v_today,'any',r.id) x where x."position"=v_c;
 v_data:=p_changes-'day'-'occurrence_count'-'end_date'-'once_date';
 v_day_changed:=p_changes ? 'day' or p_changes ? 'once_date';
 v_version_changed:=v_data<>'{}'::jsonb or v_day_changed;
 if p_changes ? 'once_date' then
  if r.unit<>'once' or p_changes ? 'day' then raise exception using errcode='JT407',message='recurrenceInvalid'; end if;
  if exists(select 1 from juntia_data.recurring_occurrences o where o.rule_id=r.id) then raise exception using errcode='JT406',message='recurrenceNotEditable'; end if;
  if (p_changes->>'once_date') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or (p_changes->>'once_date')::date<=v_today then
   raise exception using errcode='JT407',message='recurrenceInvalid';
  end if;
  v_day:=jsonb_build_object('once_date',(p_changes->>'once_date')::date);
 elsif p_changes ? 'day' then
  if jsonb_typeof(p_changes->'day')<>'object' or r.unit in ('day','once') then raise exception using errcode='JT407',message='recurrenceInvalid'; end if;
  v_day:=case r.unit
   when 'month' then jsonb_build_object('ref_day',(p_changes->'day'->>'ref_day')::smallint)
   when 'week' then jsonb_build_object('weekday',(p_changes->'day'->>'weekday')::smallint)
   else jsonb_build_object('semimonth_days',p_changes->'day'->'semimonth_days') end;
 end if;
 if v_version_changed then
  begin
   v_new:=jsonb_populate_record(v_prev,v_data||coalesce(v_day,'{}'::jsonb));
  exception when invalid_text_representation or numeric_value_out_of_range or datatype_mismatch or invalid_datetime_format then
   raise exception using errcode='JT407',message='recurrenceInvalid';
  end;
  v_new.version_no:=v_prev.version_no+1;
  v_new.effective_from_position:=v_c+1;
  v_new.created_by:=v_uid;
  if v_day_changed then
   -- Regla del periodo en curso: si c + 1 con el día nuevo cae <= hoy, conserva su fecha y el día rige desde c + 2.
   select jsonb_agg(jsonb_build_object('from',v.day_from_position,'ref_day',v.ref_day,'weekday',v.weekday,'semimonth_days',to_jsonb(v.semimonth_days),
    'once_date',v.once_date) order by v.version_no) into v_days from juntia_data.recurring_rule_versions v where v.rule_id=r.id;
   v_days:=v_days||jsonb_build_array(jsonb_build_object('from',v_c+1,'ref_day',v_new.ref_day,'weekday',v_new.weekday,
    'semimonth_days',to_jsonb(v_new.semimonth_days),'once_date',v_new.once_date));
   select p.planned_date into v_planned from juntia_private.recurring_positions(r.unit,r."interval",r.origin_period_start,v_days,null,v_c+1,v_c+1,
    '9999-12-31'::date) p;
   v_new.day_from_position:=case when r.unit<>'once' and v_planned<=v_today then v_c+2 else v_c+1 end;
  end if;
 end if;
 -- N y fecha final (§6.1): nunca por debajo de c ni de una posición con hechos distintos de la cancelación.
 v_new_count:=case when p_changes ? 'occurrence_count' then (p_changes->>'occurrence_count')::integer else r.occurrence_count end;
 v_new_end:=case when p_changes ? 'end_date' then (p_changes->>'end_date')::date else r.end_date end;
 if (p_changes ? 'occurrence_count' or p_changes ? 'end_date') then
  if r.unit='once' then raise exception using errcode='JT407',message='recurrenceInvalid'; end if;
  select greatest(v_c,coalesce(max(o."position"),0)),greatest(v_c_date,max(o.planned_date)) into v_min_pos,v_min_date
   from juntia_data.recurring_occurrences o where o.rule_id=r.id and o.cancelled_at is null
    and (o.skipped_at is not null or exists(select 1 from juntia_data.recurring_occurrence_links l where l.occurrence_id=o.id and l.superseded_at is null));
  if (v_new_count is not null and v_new_count<coalesce(v_min_pos,0)) or (v_new_end is not null and v_new_end<coalesce(v_min_date,'-infinity'::date)) then
   raise exception using errcode='JT407',message='recurrenceInvalid';
  end if;
 end if;
 begin
  if v_version_changed then
   insert into juntia_data.recurring_rule_versions(rule_id,version_no,effective_from_position,day_from_position,name,amount_kind,amount_minor,
    amount_min_minor,amount_max_minor,income_type,certainty,condition_text,category_id,payer_user_id,split_mode,split_percents,parts,
    responsible_user_id,funding_mode,ref_day,weekday,semimonth_days,once_date,created_by)
   values(r.id,v_new.version_no,v_new.effective_from_position,v_new.day_from_position,btrim(v_new.name),v_new.amount_kind,v_new.amount_minor,
    v_new.amount_min_minor,v_new.amount_max_minor,v_new.income_type,v_new.certainty,btrim(v_new.condition_text),v_new.category_id,v_new.payer_user_id,
    v_new.split_mode,v_new.split_percents,v_new.parts,v_new.responsible_user_id,v_new.funding_mode,v_new.ref_day,v_new.weekday,v_new.semimonth_days,
    v_new.once_date,v_uid);
  end if;
  update juntia_data.recurring_rules set end_date=v_new_end,occurrence_count=v_new_count,version=version+1,updated_by=v_uid,updated_at=clock_timestamp()
   where id=r.id returning * into r;
 exception when check_violation or not_null_violation then raise exception using errcode='JT407',message='recurrenceInvalid';
 end;
 if v_version_changed and r.kind='expense' and not exists(select 1 from juntia_data.categories c where c.id=v_new.category_id and c.kind='expense') then
  raise exception using errcode='JT407',message='recurrenceInvalid';
 end if;
 if v_version_changed and r.group_id is not null then
  if v_new.amount_kind='range' and v_new.split_mode='amount' then raise exception using errcode='JT407',message='recurrenceInvalid'; end if;
  perform juntia_private.validate_shared_split(r.group_id,coalesce(v_new.amount_minor,v_new.amount_max_minor),v_new.payer_user_id,v_new.split_mode,
   v_new.split_percents,v_new.parts);
 end if;
 insert into juntia_data.audit_events(actor_user_id,entity_type,entity_id,action,"before","after",visible_to_user_id)
  values(v_uid,'recurring_rule',r.id,'update',jsonb_build_object('version',r_before.version,'end_date',r_before.end_date,'occurrence_count',r_before.occurrence_count),
   jsonb_build_object('version',r.version,'end_date',r.end_date,'occurrence_count',r.occurrence_count,'cut',v_c,
    'version_no',case when v_version_changed then v_new.version_no end),case when r.group_id is null then r.owner_user_id end);
 return juntia_private.finish_write(a,p_idempotency_key,jsonb_build_object('rule_id',r.id,'version',r.version,'cut',v_c,
  'version_no',case when v_version_changed then v_new.version_no else v_prev.version_no end));
end $$;

-- Pausar (ADR-016 §6.2): una pausa manual abierta. En un aporte, la meta primero (ADR-018 §4): con la pausa derivada ya
-- abierta, pausar no está disponible.
create function juntia_private.pause_recurring_rule(p_idempotency_key text,p_rule_id uuid,p_expected_version integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=juntia_private.current_uid(); a text:='pause_recurring_rule'; saved jsonb; r juntia_data.recurring_rules; v_state text;
begin
 saved:=juntia_private.begin_write(a,p_idempotency_key,jsonb_build_object('rule_id',p_rule_id,'expected_version',p_expected_version));
 if saved is not null then return saved; end if;
 select * into r from juntia_data.recurring_rules where id=p_rule_id;
 if not found then raise exception using errcode='JT401',message='recurrenceNotFound'; end if;
 if r.kind='goal_contribution' then perform juntia_private.lock_planning_goal(r.goal_id); end if;
 r:=juntia_private.lock_recurring_rule(p_rule_id);
 if r.version is distinct from p_expected_version then raise exception using errcode='JT011',message='versionConflict'; end if;
 select o.state into v_state from public.recurring_rules_overview o where o.id=r.id;
 if v_state is distinct from 'active' then raise exception using errcode='JT406',message='recurrenceNotEditable'; end if;
 insert into juntia_data.recurring_rule_pauses(rule_id,reason,started_on,created_by) values(r.id,'manual',juntia_private.today_bogota(),v_uid);
 update juntia_data.recurring_rules set version=version+1,updated_by=v_uid,updated_at=clock_timestamp() where id=r.id returning * into r;
 insert into juntia_data.audit_events(actor_user_id,entity_type,entity_id,action,"after",visible_to_user_id)
  values(v_uid,'recurring_rule',r.id,'pause',jsonb_build_object('version',r.version),case when r.group_id is null then r.owner_user_id end);
 return juntia_private.finish_write(a,p_idempotency_key,jsonb_build_object('rule_id',r.id,'version',r.version,'state','paused'));
end $$;

-- Reanudar: cierra la pausa abierta; en un aporte, siempre por resume_goal_contribution (R20), que exige la meta activa
-- bajo su bloqueo, materializa la derivada y avanza el ancla.
create function juntia_private.resume_recurring_rule(p_idempotency_key text,p_rule_id uuid,p_expected_version integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=juntia_private.current_uid(); a text:='resume_recurring_rule'; saved jsonb; r juntia_data.recurring_rules; v_state text; v_pause uuid;
begin
 saved:=juntia_private.begin_write(a,p_idempotency_key,jsonb_build_object('rule_id',p_rule_id,'expected_version',p_expected_version));
 if saved is not null then return saved; end if;
 select * into r from juntia_data.recurring_rules where id=p_rule_id;
 if not found then raise exception using errcode='JT401',message='recurrenceNotFound'; end if;
 if r.kind='goal_contribution' then perform juntia_private.lock_planning_goal(r.goal_id); end if;
 r:=juntia_private.lock_recurring_rule(p_rule_id);
 if r.version is distinct from p_expected_version then raise exception using errcode='JT011',message='versionConflict'; end if;
 select o.state into v_state from public.recurring_rules_overview o where o.id=r.id;
 if v_state is distinct from 'paused' then raise exception using errcode='JT406',message='recurrenceNotEditable'; end if;
 if r.kind='goal_contribution' then
  perform juntia_private.resume_goal_contribution(r.id);
 else
  select p.id into v_pause from juntia_data.recurring_rule_pauses p where p.rule_id=r.id and p.ended_on is null for update;
  if not found then raise exception using errcode='JT406',message='recurrenceNotEditable'; end if;
  update juntia_data.recurring_rule_pauses set ended_on=juntia_private.today_bogota(),ended_by=v_uid where id=v_pause;
 end if;
 update juntia_data.recurring_rules set version=version+1,updated_by=v_uid,updated_at=clock_timestamp() where id=r.id returning * into r;
 insert into juntia_data.audit_events(actor_user_id,entity_type,entity_id,action,"after",visible_to_user_id)
  values(v_uid,'recurring_rule',r.id,'resume',jsonb_build_object('version',r.version,'goal_ack_version',r.goal_ack_version),
   case when r.group_id is null then r.owner_user_id end);
 return juntia_private.finish_write(a,p_idempotency_key,jsonb_build_object('rule_id',r.id,'version',r.version,'state','active'));
end $$;

-- Finalizar a mano (ADR-016 §6.3, P3): lifecycle = ended_manual y la cancelación de la lista exacta de la vista previa.
create function juntia_private.end_recurring_rule(p_idempotency_key text,p_rule_id uuid,p_expected_version integer,p_expected_cancellations jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=juntia_private.current_uid(); a text:='end_recurring_rule'; saved jsonb; r juntia_data.recurring_rules; v_list jsonb; v_n integer;
begin
 saved:=juntia_private.begin_write(a,p_idempotency_key,jsonb_build_object('rule_id',p_rule_id,'expected_version',p_expected_version,
  'expected_cancellations',p_expected_cancellations));
 if saved is not null then return saved; end if;
 select * into r from juntia_data.recurring_rules where id=p_rule_id;
 if not found then raise exception using errcode='JT401',message='recurrenceNotFound'; end if;
 if r.kind='goal_contribution' then perform juntia_private.lock_planning_goal(r.goal_id); end if;
 r:=juntia_private.lock_recurring_rule(p_rule_id);
 perform 1 from juntia_data.recurring_occurrences o where o.rule_id=r.id order by o."position" for update;
 if r.version is distinct from p_expected_version then raise exception using errcode='JT011',message='versionConflict'; end if;
 if r.lifecycle<>'open' then raise exception using errcode='JT406',message='recurrenceNotEditable'; end if;
 v_list:=public.recurring_end_preview(r.id,'end',null)->'expected';
 if jsonb_typeof(p_expected_cancellations) is distinct from 'array' or v_list is distinct from (select coalesce(jsonb_agg(jsonb_build_object(
   'position',(e->>'position')::integer,'planned_date',(e->>'planned_date')::date,'version_no',(e->>'version_no')::integer) order by (e->>'position')::integer),'[]'::jsonb)
   from jsonb_array_elements(case when jsonb_typeof(p_expected_cancellations)='array' then p_expected_cancellations else '[]'::jsonb end) e) then
  raise exception using errcode='JT402',message='occurrenceChanged';
 end if;
 insert into juntia_data.recurring_occurrences(rule_id,"position",planned_date,rule_version_no,created_by,cancelled_at,cancelled_by)
 select r.id,(e->>'position')::integer,(e->>'planned_date')::date,(e->>'version_no')::integer,v_uid,clock_timestamp(),v_uid from jsonb_array_elements(v_list) e
 on conflict(rule_id,"position") do update set cancelled_at=excluded.cancelled_at,cancelled_by=excluded.cancelled_by;
 v_n:=jsonb_array_length(v_list);
 update juntia_data.recurring_rules set lifecycle='ended_manual',ended_on=juntia_private.today_bogota(),ended_by=v_uid,version=version+1,
  updated_by=v_uid,updated_at=clock_timestamp() where id=r.id returning * into r;
 insert into juntia_data.audit_events(actor_user_id,entity_type,entity_id,action,"after",visible_to_user_id)
  values(v_uid,'recurring_rule',r.id,'end',jsonb_build_object('version',r.version,'cancelled_count',v_n),case when r.group_id is null then r.owner_user_id end);
 return juntia_private.finish_write(a,p_idempotency_key,jsonb_build_object('rule_id',r.id,'version',r.version,'disposition','ended','cancelled_count',v_n));
end $$;

-- Eliminar (ADR-016 §6.3; FR-076): sin historia, borra la regla (cascada); con historia, la archiva y cancela la lista.
create function juntia_private.delete_recurring_rule(p_idempotency_key text,p_rule_id uuid,p_expected_version integer,p_expected_cancellations jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=juntia_private.current_uid(); a text:='delete_recurring_rule'; saved jsonb; r juntia_data.recurring_rules; v_preview jsonb; v_n integer; v_result jsonb;
begin
 saved:=juntia_private.begin_write(a,p_idempotency_key,jsonb_build_object('rule_id',p_rule_id,'expected_version',p_expected_version,
  'expected_cancellations',p_expected_cancellations));
 if saved is not null then return saved; end if;
 select * into r from juntia_data.recurring_rules where id=p_rule_id;
 if not found then raise exception using errcode='JT401',message='recurrenceNotFound'; end if;
 if r.kind='goal_contribution' then perform juntia_private.lock_planning_goal(r.goal_id); end if;
 r:=juntia_private.lock_recurring_rule(p_rule_id);
 perform 1 from juntia_data.recurring_occurrences o where o.rule_id=r.id order by o."position" for update;
 if r.version is distinct from p_expected_version then raise exception using errcode='JT011',message='versionConflict'; end if;
 v_preview:=public.recurring_end_preview(r.id,'delete',null);
 if jsonb_typeof(p_expected_cancellations) is distinct from 'array' or v_preview->'expected' is distinct from (select coalesce(jsonb_agg(jsonb_build_object(
   'position',(e->>'position')::integer,'planned_date',(e->>'planned_date')::date,'version_no',(e->>'version_no')::integer) order by (e->>'position')::integer),'[]'::jsonb)
   from jsonb_array_elements(case when jsonb_typeof(p_expected_cancellations)='array' then p_expected_cancellations else '[]'::jsonb end) e) then
  raise exception using errcode='JT402',message='occurrenceChanged';
 end if;
 if not (v_preview->>'has_history')::boolean then
  insert into juntia_data.audit_events(actor_user_id,entity_type,entity_id,action,"before",visible_to_user_id)
   values(v_uid,'recurring_rule',r.id,'delete',jsonb_build_object('version',r.version,'kind',r.kind),case when r.group_id is null then r.owner_user_id end);
  delete from juntia_data.recurring_rules where id=r.id;
  v_result:=jsonb_build_object('rule_id',r.id,'disposition','deleted');
 else
  if r.lifecycle<>'open' then raise exception using errcode='JT406',message='recurrenceNotEditable'; end if;
  insert into juntia_data.recurring_occurrences(rule_id,"position",planned_date,rule_version_no,created_by,cancelled_at,cancelled_by)
  select r.id,(e->>'position')::integer,(e->>'planned_date')::date,(e->>'version_no')::integer,v_uid,clock_timestamp(),v_uid
  from jsonb_array_elements(v_preview->'expected') e
  on conflict(rule_id,"position") do update set cancelled_at=excluded.cancelled_at,cancelled_by=excluded.cancelled_by;
  v_n:=jsonb_array_length(v_preview->'expected');
  update juntia_data.recurring_rules set lifecycle='archived',archived_at=clock_timestamp(),version=version+1,updated_by=v_uid,updated_at=clock_timestamp()
   where id=r.id returning * into r;
  insert into juntia_data.audit_events(actor_user_id,entity_type,entity_id,action,"after",visible_to_user_id)
   values(v_uid,'recurring_rule',r.id,'archive',jsonb_build_object('version',r.version,'cancelled_count',v_n),case when r.group_id is null then r.owner_user_id end);
  v_result:=jsonb_build_object('rule_id',r.id,'disposition','archived','version',r.version,'cancelled_count',v_n);
 end if;
 return juntia_private.finish_write(a,p_idempotency_key,v_result);
end $$;

-- Cambiar frecuencia (ADR-016 §3.4; research R19): atómica e idempotente. Bloquea pareja → meta → regla, finaliza (con
-- historia) o elimina (sin historia) la anterior con su lista y crea la nueva con N′, las dos con claves derivadas de la
-- exterior. N′ <= 0 sin p_allow_no_successor: frequencyChangeEmpty; con él, finaliza sin regla nueva.
create function juntia_private.change_recurring_frequency(p_idempotency_key text,p_rule_id uuid,p_expected_version integer,
 p_expected_cancellations jsonb,p_new_rule jsonb,p_allow_no_successor boolean) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=juntia_private.current_uid(); a text:='change_recurring_frequency'; saved jsonb; r juntia_data.recurring_rules; v_preview jsonb;
 v_count integer; v_old jsonb; v_new jsonb; v_result jsonb; v_create boolean; v_finite boolean; v_today date; v_c integer;
 v_n_prime integer; v_explicit integer;
begin
 saved:=juntia_private.begin_write(a,p_idempotency_key,jsonb_build_object('rule_id',p_rule_id,'expected_version',p_expected_version,
  'expected_cancellations',p_expected_cancellations,'new_rule',p_new_rule,'allow_no_successor',p_allow_no_successor));
 if saved is not null then return saved; end if;
 if p_new_rule is null or jsonb_typeof(p_new_rule)<>'object' or exists(select 1 from jsonb_object_keys(p_new_rule) k
   where k not in ('unit','interval','start_date','day','end_date','occurrence_count','version')) then
  raise exception using errcode='JT407',message='recurrenceInvalid';
 end if;
 select * into r from juntia_data.recurring_rules where id=p_rule_id;
 if not found then raise exception using errcode='JT401',message='recurrenceNotFound'; end if;
 if r.kind='goal_contribution' then perform juntia_private.lock_planning_goal(r.goal_id); end if;
 r:=juntia_private.lock_recurring_rule(p_rule_id);
 perform 1 from juntia_data.recurring_occurrences o where o.rule_id=r.id order by o."position" for update;
 if r.version is distinct from p_expected_version then raise exception using errcode='JT011',message='versionConflict'; end if;
 if r.lifecycle<>'open' then raise exception using errcode='JT406',message='recurrenceNotEditable'; end if;
 -- F143-2: el corte de la anterior se revalida bajo los bloqueos, con «hoy» leído después de ellos. Si la vista previa
 -- (que lee su propio reloj) ve otro corte porque la medianoche cayó entre las dos lecturas, la lista ya no es la de hoy.
 v_today:=juntia_private.today_bogota();
 select coalesce(max(x."position"),0) into v_c from public.recurring_occurrences_between(null,v_today,'any',r.id) x;
 v_preview:=public.recurring_end_preview(r.id,'change',p_new_rule);
 if (v_preview->>'c')::integer is distinct from v_c then raise exception using errcode='JT402',message='occurrenceChanged'; end if;
 -- Un compromiso con N (o una sola fecha) pasa N′ a la nueva, salvo que la persona amplíe N de forma explícita.
 -- F143-11 A: N′ (v_n_prime) lo calcula el servidor y el cliente no lo sustituye; el N pedido (v_explicit) es aparte, y un
 -- `occurrence_count` nulo vale como ausente. Un N pedido <= 0 es inválido en cualquier unidad, y cualquier N pedido lo es
 -- en una sola fecha: así ni un N vacío ni «Finalizar sin nueva» eluden lo que sigue con N′ > 0.
 v_finite:=r.occurrence_count is not null or r.unit='once';
 v_n_prime:=case when v_finite then (v_preview->>'n_prime')::integer end;
 -- Un N pedido que no es un entero válido (2.5, "abc", fuera de rango) es inválido: el bloque solo envuelve la conversión.
 begin
  v_explicit:=case when coalesce(jsonb_typeof(p_new_rule->'occurrence_count'),'null')<>'null' then (p_new_rule->>'occurrence_count')::integer end;
 exception when invalid_text_representation or numeric_value_out_of_range then
  raise exception using errcode='JT407',message='recurrenceInvalid';
 end;
 if v_explicit is not null and (v_explicit<=0 or p_new_rule->>'unit'='once') then
  raise exception using errcode='JT407',message='recurrenceInvalid';
 end if;
 -- F143-12: la sucesora nace con N′ o, con un N pedido, con la ampliación explícita de §3.4. Reducir el compromiso es
 -- del flujo Editar (§6.1), con su vista previa y la protección de los hechos: un N pedido menor que N′ es inválido.
 if v_finite and v_explicit is not null and v_explicit<v_n_prime then
  raise exception using errcode='JT407',message='recurrenceInvalid';
 end if;
 if p_new_rule->>'unit'='once' then
  -- Una sola fecha es una obligación y no lleva N (M1). Con N′ = 1 nace sin N; con N′ >= 2 no cabe y se rechaza antes de
  -- tocar nada (decisión de los fundadores, 4 de diciembre de 2026: «Ocultar y rechazar»; la pantalla no lo ofrece).
  if v_n_prime>=2 then raise exception using errcode='JT407',message='recurrenceInvalid'; end if;
  v_count:=null;
  v_create:=not v_finite or v_n_prime>=1;
 else
  v_count:=case when v_finite then coalesce(v_explicit,v_n_prime) else v_explicit end;
  v_create:=not (v_finite and coalesce(v_count,0)<=0);
 end if;
 -- Sin sucesora solo con N′ <= 0 y la confirmación expresa (R19); con N′ > 0 siempre se crea, o se rechaza arriba.
 if not v_create and not coalesce(p_allow_no_successor,false) then raise exception using errcode='JT408',message='frequencyChangeEmpty'; end if;
 if (v_preview->>'has_history')::boolean then
  v_old:=juntia_private.end_recurring_rule(juntia_private.derived_key(p_idempotency_key,a,'end'),r.id,p_expected_version,p_expected_cancellations);
 else
  v_old:=juntia_private.delete_recurring_rule(juntia_private.derived_key(p_idempotency_key,a,'delete'),r.id,p_expected_version,p_expected_cancellations);
 end if;
 if v_create then
  v_new:=juntia_private.create_recurring_rule(juntia_private.derived_key(p_idempotency_key,a,'create'),r.kind,
   case when r.group_id is null then 'me' else 'us' end,r.goal_id,p_new_rule->>'unit',(p_new_rule->>'interval')::integer,p_new_rule->>'start_date',
   p_new_rule->'day',case when v_count is null then p_new_rule->>'end_date' end,v_count,p_new_rule->'version');
  -- §3.4 y R19 (F143-2). Con c > 0 la anterior ya tuvo posiciones <= hoy: la nueva no puede tener ninguna (primera fecha
  -- > E), o duplicaría obligaciones retroactivas. Con c = 0 la anterior se elimina sin historia y la nueva es una
  -- creación normal, con su aviso de C-8 si su fecha inicial es pasada. Todo lo anterior se revierte con la excepción.
  if v_c>0 and exists(select 1 from public.recurring_occurrences_between(null,v_today,'any',(v_new->>'rule_id')::uuid) x) then
   raise exception using errcode='JT407',message='recurrenceInvalid';
  end if;
 end if;
 v_result:=jsonb_build_object('rule_id',r.id,'disposition',v_old->>'disposition','new_rule_id',v_new->'rule_id',
  'past_pending_count',v_new->'past_pending_count');
 -- La relación entre las dos reglas solo queda en la auditoría (§3.4).
 insert into juntia_data.audit_events(actor_user_id,entity_type,entity_id,action,"after",visible_to_user_id)
  values(v_uid,'recurring_rule',r.id,'update',jsonb_build_object('change_frequency',true,'new_rule_id',v_new->'rule_id'),
   case when r.group_id is null then r.owner_user_id end);
 return juntia_private.finish_write(a,p_idempotency_key,v_result);
end $$;

-- =====================================================================================================================
-- T032 · Confirmar, en el orden de nueve pasos de research R6 (F141-34): 1 idempotencia exterior; 2 autorización; 3
-- bloqueos (R16); 4 elegibilidad y precondición, con la fecha efectiva <= hoy; 5 comprobación previa; 6 interior de MVP-1
-- con la clave derivada; 7 comprobación posterior (xmin); 8 hecho (operación única de §5), sustitución del vínculo y
-- auditoría; 9 finish_write. Sin ningún bloque de excepción en estas funciones (F141-27). La fecha se valida sin capturar.
-- =====================================================================================================================
create function juntia_private.confirm_expense_occurrence(p_idempotency_key text,p_rule_id uuid,p_position integer,p_planned_date date,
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
   case when p_draft ? 'split_percents' then (select array_agg(e::smallint) from jsonb_array_elements_text(p_draft->'split_percents') e) else v.split_percents end,
   case when p_draft ? 'parts' then nullif(p_draft->'parts','null'::jsonb) else v.parts end);
 else
  v_res:=juntia_private.create_expense_with_goal(v_key::text,case when r.group_id is null then 'me' else 'us' end,
   coalesce(p_draft->>'amount_minor',v.amount_minor::text),coalesce(p_draft->>'category_id',v.category_id),v_date::text,
   case when p_draft ? 'description' then p_draft->>'description' else v.name end,
   case when r.group_id is null then null else coalesce((p_draft->>'payer_user_id')::uuid,v.payer_user_id) end,
   case when r.group_id is null then null else coalesce(p_draft->>'split_mode',v.split_mode) end,
   case when r.group_id is null then null when p_draft ? 'split_percents' then (select array_agg(e::smallint) from jsonb_array_elements_text(p_draft->'split_percents') e)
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

create function juntia_private.confirm_income_occurrence(p_idempotency_key text,p_rule_id uuid,p_position integer,p_planned_date date,
 p_version_no integer,p_effective_date text,p_draft jsonb,p_shown_amount_minor text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=juntia_private.current_uid(); a text:='confirm_income_occurrence'; saved jsonb; r juntia_data.recurring_rules;
 v juntia_data.recurring_rule_versions; i record; v_date date; v_key uuid; v_res jsonb; v_occ uuid; v_tx uuid; v_result jsonb; v_shown bigint;
begin
 -- 1. El importe mostrado viaja como texto (spec 002 FR-008 y su T023; ADR-013 §4.3) y se lee con el parser de MVP-1 antes de
 -- la clave, como create_transaction: uno inválido es JT002 invalidAmount, sin escrituras. La huella guarda el importe normalizado
 -- (ADR-013 §3.1), así que «0800000000» y «800000000» son la misma petición. Sin importe mostrado queda nulo y el toque único
 -- lo rechaza como antes (JT402).
 if v_uid is null then raise exception using errcode='JT001',message='notAuthenticated'; end if;
 if p_shown_amount_minor is not null then v_shown:=juntia_private.parse_amount_minor(p_shown_amount_minor); end if;
 saved:=juntia_private.begin_write(a,p_idempotency_key,jsonb_build_object('rule_id',p_rule_id,'position',p_position,'planned_date',p_planned_date,
  'version_no',p_version_no,'effective_date',p_effective_date,'draft',p_draft,'shown_amount_minor',v_shown::text));
 if saved is not null then return saved; end if;
 -- 2. Con borrador, el importe es obligatorio.
 select * into r from juntia_data.recurring_rules where id=p_rule_id;
 if not found then raise exception using errcode='JT401',message='recurrenceNotFound'; end if;
 if r.kind<>'income' or (p_draft is not null and jsonb_typeof(p_draft)<>'object')
  or (p_draft is not null and exists(select 1 from jsonb_object_keys(p_draft) k where k not in ('amount_minor','description')))
  or (p_draft is not null and p_draft->>'amount_minor' is null) then
  raise exception using errcode='JT407',message='recurrenceInvalid';
 end if;
 -- 3.
 r:=juntia_private.lock_recurring_rule(p_rule_id);
 perform 1 from juntia_data.recurring_occurrences o where o.rule_id=r.id and o."position"=p_position for update;
 -- 4.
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
 -- Toque único (ADR-016 §7.2): importe fijo y certeza fija; el importe mostrado, igual al de la versión; sin sugerencias.
 if p_draft is null then
  if v.amount_kind<>'fixed' or v.certainty is distinct from 'fixed' then raise exception using errcode='JT404',message='occurrenceNotEligible'; end if;
  if v_shown is distinct from v.amount_minor then raise exception using errcode='JT402',message='occurrenceChanged'; end if;
  if exists(select 1 from public.recurring_link_suggestions(r.id,p_position)) then raise exception using errcode='JT404',message='occurrenceNotEligible'; end if;
 end if;
 -- 5.
 v_key:=md5('juntia:recurring-confirm:v1|create_transaction|'||p_idempotency_key::uuid::text)::uuid;
 perform juntia_private.assert_fresh_inner_write('create_transaction',v_key,'before');
 -- 6.
 v_res:=juntia_private.create_transaction(v_key::text,'income',coalesce(p_draft->>'amount_minor',v.amount_minor::text),'income',v_date::text,
  case when p_draft ? 'description' then p_draft->>'description' else v.name end);
 -- 7.
 perform juntia_private.assert_fresh_inner_write('create_transaction',v_key,'after');
 -- 8.
 v_tx:=(v_res->>'id')::uuid;
 insert into juntia_data.recurring_occurrences(rule_id,"position",planned_date,rule_version_no,created_by)
  values(r.id,p_position,i.planned_date,i.version_no,v_uid) on conflict(rule_id,"position") do nothing;
 select o.id into v_occ from juntia_data.recurring_occurrences o where o.rule_id=r.id and o."position"=p_position;
 update juntia_data.recurring_occurrence_links set superseded_at=clock_timestamp() where occurrence_id=v_occ and superseded_at is null;
 insert into juntia_data.recurring_occurrence_links(occurrence_id,transaction_id,mode,created_by) values(v_occ,v_tx,'created',v_uid);
 insert into juntia_data.audit_events(actor_user_id,entity_type,entity_id,action,"after",visible_to_user_id)
  values(v_uid,'recurring_occurrence',v_occ,'confirm',jsonb_build_object('rule_id',r.id,'position',p_position,'transaction_id',v_tx),r.owner_user_id);
 v_result:=jsonb_build_object('rule_id',r.id,'position',p_position,'state','confirmed',
  'movement',jsonb_build_object('kind','transaction','transaction_id',v_tx,'version',(v_res->>'version')::integer));
 -- 9.
 return juntia_private.finish_write(a,p_idempotency_key,v_result);
end $$;

create function juntia_private.confirm_contribution_occurrence(p_idempotency_key text,p_rule_id uuid,p_position integer,p_planned_date date,
 p_version_no integer,p_effective_date text,p_draft jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=juntia_private.current_uid(); a text:='confirm_contribution_occurrence'; saved jsonb; r juntia_data.recurring_rules;
 g juntia_data.savings_goals; v juntia_data.recurring_rule_versions; i record; v_date date; v_key uuid; v_res jsonb; v_occ uuid; v_entry uuid; v_result jsonb;
begin
 -- 1.
 saved:=juntia_private.begin_write(a,p_idempotency_key,jsonb_build_object('rule_id',p_rule_id,'position',p_position,'planned_date',p_planned_date,
  'version_no',p_version_no,'effective_date',p_effective_date,'draft',p_draft));
 if saved is not null then return saved; end if;
 -- 2. Solo la dueña ve su aporte programado; el único campo del borrador es funding_mode.
 select * into r from juntia_data.recurring_rules where id=p_rule_id;
 if not found then raise exception using errcode='JT401',message='recurrenceNotFound'; end if;
 if r.kind<>'goal_contribution' or (p_draft is not null and jsonb_typeof(p_draft)<>'object')
  or (p_draft is not null and exists(select 1 from jsonb_object_keys(p_draft) k where k<>'funding_mode')) then
  raise exception using errcode='JT407',message='recurrenceInvalid';
 end if;
 -- 3. Pareja (si la meta es compartida) → meta → regla → instancia (ADR-018 §4); la meta activa bajo su bloqueo.
 g:=juntia_private.lock_planning_goal(r.goal_id);
 if g.status<>'active' then raise exception using errcode='JT202',message='goalNotOpen'; end if;
 r:=juntia_private.lock_recurring_rule(p_rule_id);
 perform 1 from juntia_data.recurring_occurrences o where o.rule_id=r.id and o."position"=p_position for update;
 -- 4.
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
 if p_draft is null and exists(select 1 from public.recurring_link_suggestions(r.id,p_position)) then
  raise exception using errcode='JT404',message='occurrenceNotEligible';
 end if;
 -- 5.
 v_key:=md5('juntia:recurring-confirm:v1|contribute_to_goal|'||p_idempotency_key::uuid::text)::uuid;
 perform juntia_private.assert_fresh_inner_write('contribute_to_goal',v_key,'before');
 -- 6.
 v_res:=juntia_private.contribute_to_goal(v_key::text,r.goal_id,v.amount_minor::text,v_date::text,coalesce(p_draft->>'funding_mode',v.funding_mode));
 -- 7.
 perform juntia_private.assert_fresh_inner_write('contribute_to_goal',v_key,'after');
 -- 8.
 v_entry:=(v_res->>'id')::uuid;
 insert into juntia_data.recurring_occurrences(rule_id,"position",planned_date,rule_version_no,created_by)
  values(r.id,p_position,i.planned_date,i.version_no,v_uid) on conflict(rule_id,"position") do nothing;
 select o.id into v_occ from juntia_data.recurring_occurrences o where o.rule_id=r.id and o."position"=p_position;
 update juntia_data.recurring_occurrence_links set superseded_at=clock_timestamp() where occurrence_id=v_occ and superseded_at is null;
 insert into juntia_data.recurring_occurrence_links(occurrence_id,goal_entry_id,mode,created_by) values(v_occ,v_entry,'created',v_uid);
 insert into juntia_data.audit_events(actor_user_id,entity_type,entity_id,action,"after",visible_to_user_id)
  values(v_uid,'recurring_occurrence',v_occ,'confirm',jsonb_build_object('rule_id',r.id,'position',p_position,'goal_entry_id',v_entry),r.owner_user_id);
 v_result:=jsonb_build_object('rule_id',r.id,'position',p_position,'state','confirmed','movement',jsonb_build_object('kind','goal_entry','entry_id',v_entry));
 -- 9.
 return juntia_private.finish_write(a,p_idempotency_key,v_result);
end $$;

-- =====================================================================================================================
-- T033 · Vincular, omitir y deshacer la omisión.
-- =====================================================================================================================
-- Vínculo ordinario (ADR-016 §7.4, §7.5; ADR-018 §6): filtro duro, cadena hacia atrás solo para un gasto privado (leída
-- sin bloqueo, bloqueada por id y releída: si cambió, 40001 reintentable) y sustitución atómica del vigente. Todo rechazo
-- da linkNotAllowed, sin decir por qué.
create function juntia_private.link_occurrence(p_idempotency_key text,p_rule_id uuid,p_position integer,p_planned_date date,p_version_no integer,
 p_transaction_id uuid,p_goal_entry_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=juntia_private.current_uid(); a text:='link_occurrence'; saved jsonb; r juntia_data.recurring_rules; i record;
 v_today date; t juntia_data.transactions; e juntia_data.goal_ledger_entries; v_chain uuid[]; v_occ uuid; v_ltx uuid; v_result jsonb;
begin
 saved:=juntia_private.begin_write(a,p_idempotency_key,jsonb_build_object('rule_id',p_rule_id,'position',p_position,'planned_date',p_planned_date,
  'version_no',p_version_no,'transaction_id',p_transaction_id,'goal_entry_id',p_goal_entry_id));
 if saved is not null then return saved; end if;
 select * into r from juntia_data.recurring_rules where id=p_rule_id;
 if not found then raise exception using errcode='JT401',message='recurrenceNotFound'; end if;
 if (p_transaction_id is null)=(p_goal_entry_id is null) or (r.kind='goal_contribution')<>(p_goal_entry_id is not null) then
  raise exception using errcode='JT405',message='linkNotAllowed';
 end if;
 if r.kind='goal_contribution' then perform juntia_private.lock_planning_goal(r.goal_id); end if;
 r:=juntia_private.lock_recurring_rule(p_rule_id);
 perform 1 from juntia_data.recurring_occurrences o where o.rule_id=r.id and o."position"=p_position for update;
 select l.transaction_id into v_ltx from juntia_data.recurring_occurrences o join juntia_data.recurring_occurrence_links l on l.occurrence_id=o.id
  and l.superseded_at is null join juntia_data.transactions tt on tt.id=l.transaction_id where o.rule_id=r.id and o."position"=p_position
  and tt.group_id is null and tt.type='expense';
 if v_ltx is not null then perform juntia_private.recurring_chain_walk(v_ltx,false); end if;
 select * into i from public.recurring_occurrences_between(null,'infinity'::date,'any',r.id,p_position) x;
 if not found or i.planned_date is distinct from p_planned_date or i.version_no is distinct from p_version_no then
  raise exception using errcode='JT402',message='occurrenceChanged';
 end if;
 if i.state='confirmed' then raise exception using errcode='JT403',message='occurrenceAlreadyResolved'; end if;
 if i.state not in ('forecast','pending') then raise exception using errcode='JT404',message='occurrenceNotEligible'; end if;
 v_today:=juntia_private.today_bogota();
 if r.kind='goal_contribution' then
  -- Un aporte histórico a una meta lograda o archivada se acepta (ADR-018 §6): no se mira el estado de la meta.
  select * into e from juntia_data.goal_ledger_entries where id=p_goal_entry_id;
  if not found or e.kind<>'contribution' or e.goal_id<>r.goal_id or e.member_user_id is distinct from r.owner_user_id or e.entry_date>v_today
   or exists(select 1 from juntia_data.goal_ledger_entries vd where vd.voids_entry_id=e.id)
   or exists(select 1 from juntia_data.recurring_occurrence_links l where l.goal_entry_id=e.id) then
   raise exception using errcode='JT405',message='linkNotAllowed';
  end if;
 else
  select * into t from juntia_data.transactions where id=p_transaction_id;
  if not found then raise exception using errcode='JT405',message='linkNotAllowed'; end if;
  v_chain:=case when t.group_id is null and t.type='expense' then juntia_private.recurring_chain_walk(t.id,true) else array[t.id] end;
  perform 1 from juntia_data.transactions x where x.id=any(v_chain) order by x.id for update;
  if v_chain is distinct from (case when t.group_id is null and t.type='expense' then juntia_private.recurring_chain_walk(t.id,true) else array[t.id] end) then
   raise exception using errcode='40001',message='chainChanged';
  end if;
  select * into t from juntia_data.transactions where id=p_transaction_id;
  if t.type<>r.kind or t.status<>'active' or t.currency<>'COP' or t.transaction_date>v_today
   or not ((r.group_id is null and t.group_id is null and t.owner_user_id=r.owner_user_id) or (r.group_id is not null and t.group_id=r.group_id))
   or exists(select 1 from juntia_data.recurring_occurrence_links l where l.transaction_id=t.id)
   or (t.group_id is null and t.type='expense' and exists(select 1 from juntia_data.recurring_occurrence_links l
    join juntia_data.recurring_occurrences o on o.id=l.occurrence_id join juntia_data.recurring_rules rr on rr.id=o.rule_id
    where l.transaction_id=any(v_chain) and l.superseded_at is null and rr.group_id is null and rr.owner_user_id=v_uid)) then
   raise exception using errcode='JT405',message='linkNotAllowed';
  end if;
 end if;
 insert into juntia_data.recurring_occurrences(rule_id,"position",planned_date,rule_version_no,created_by)
  values(r.id,p_position,i.planned_date,i.version_no,v_uid) on conflict(rule_id,"position") do nothing;
 select o.id into v_occ from juntia_data.recurring_occurrences o where o.rule_id=r.id and o."position"=p_position;
 update juntia_data.recurring_occurrence_links set superseded_at=clock_timestamp() where occurrence_id=v_occ and superseded_at is null;
 insert into juntia_data.recurring_occurrence_links(occurrence_id,transaction_id,goal_entry_id,mode,created_by)
  values(v_occ,p_transaction_id,p_goal_entry_id,'linked',v_uid);
 insert into juntia_data.audit_events(actor_user_id,entity_type,entity_id,action,"after",visible_to_user_id)
  values(v_uid,'recurring_occurrence',v_occ,'link',jsonb_build_object('rule_id',r.id,'position',p_position,'transaction_id',p_transaction_id,
   'goal_entry_id',p_goal_entry_id),case when r.group_id is null then r.owner_user_id end);
 v_result:=jsonb_build_object('rule_id',r.id,'position',p_position,'state','confirmed','movement',case when p_goal_entry_id is not null
  then jsonb_build_object('kind','goal_entry','entry_id',p_goal_entry_id) else jsonb_build_object('kind','transaction','transaction_id',p_transaction_id) end);
 return juntia_private.finish_write(a,p_idempotency_key,v_result);
end $$;

-- Omitir (ADR-016 §5, D3): también por adelantado; una instancia prevista o pendiente (incluida una reabierta).
create function juntia_private.skip_occurrence(p_idempotency_key text,p_rule_id uuid,p_position integer,p_planned_date date,p_version_no integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=juntia_private.current_uid(); a text:='skip_occurrence'; saved jsonb; r juntia_data.recurring_rules; i record; v_occ uuid;
begin
 saved:=juntia_private.begin_write(a,p_idempotency_key,jsonb_build_object('rule_id',p_rule_id,'position',p_position,'planned_date',p_planned_date,
  'version_no',p_version_no));
 if saved is not null then return saved; end if;
 -- R16 (F143-1): pareja → meta → regla → instancia. La elegibilidad se evalúa solo bajo esos bloqueos: si otra
 -- transacción logra o archiva la meta, Omitir espera y después ve la pausa derivada.
 select * into r from juntia_data.recurring_rules where id=p_rule_id;
 if not found then raise exception using errcode='JT401',message='recurrenceNotFound'; end if;
 if r.kind='goal_contribution' then perform juntia_private.lock_planning_goal(r.goal_id); end if;
 r:=juntia_private.lock_recurring_rule(p_rule_id);
 perform 1 from juntia_data.recurring_occurrences o where o.rule_id=r.id and o."position"=p_position for update;
 select * into i from public.recurring_occurrences_between(null,'infinity'::date,'any',r.id,p_position) x;
 if not found or i.planned_date is distinct from p_planned_date or i.version_no is distinct from p_version_no then
  raise exception using errcode='JT402',message='occurrenceChanged';
 end if;
 if i.state not in ('forecast','pending') then raise exception using errcode='JT404',message='occurrenceNotEligible'; end if;
 insert into juntia_data.recurring_occurrences(rule_id,"position",planned_date,rule_version_no,created_by,skipped_at,skipped_by)
  values(r.id,p_position,i.planned_date,i.version_no,v_uid,clock_timestamp(),v_uid)
  on conflict(rule_id,"position") do update set skipped_at=excluded.skipped_at,skipped_by=excluded.skipped_by returning id into v_occ;
 insert into juntia_data.audit_events(actor_user_id,entity_type,entity_id,action,"after",visible_to_user_id)
  values(v_uid,'recurring_occurrence',v_occ,'skip',jsonb_build_object('rule_id',r.id,'position',p_position),case when r.group_id is null then r.owner_user_id end);
 return juntia_private.finish_write(a,p_idempotency_key,jsonb_build_object('rule_id',r.id,'position',p_position,'state','skipped'));
end $$;

-- Deshacer la omisión (ADR-016 §6.4, D7): no disponible con la regla finalizada a mano o archivada, ni si la fecha fijada
-- cae en cualquier pausa del historial efectivo (también la goal_inactive derivada). Escribe unskipped_at y unskipped_by.
create function juntia_private.unskip_occurrence(p_idempotency_key text,p_rule_id uuid,p_position integer,p_planned_date date,p_version_no integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=juntia_private.current_uid(); a text:='unskip_occurrence'; saved jsonb; r juntia_data.recurring_rules; i record; v_occ uuid;
begin
 saved:=juntia_private.begin_write(a,p_idempotency_key,jsonb_build_object('rule_id',p_rule_id,'position',p_position,'planned_date',p_planned_date,
  'version_no',p_version_no));
 if saved is not null then return saved; end if;
 select * into r from juntia_data.recurring_rules where id=p_rule_id;
 if not found then raise exception using errcode='JT401',message='recurrenceNotFound'; end if;
 if r.kind='goal_contribution' then perform juntia_private.lock_planning_goal(r.goal_id); end if;
 r:=juntia_private.lock_recurring_rule(p_rule_id);
 perform 1 from juntia_data.recurring_occurrences o where o.rule_id=r.id and o."position"=p_position for update;
 select * into i from public.recurring_occurrences_between(null,'infinity'::date,'any',r.id,p_position) x;
 if not found or i.planned_date is distinct from p_planned_date or i.version_no is distinct from p_version_no then
  raise exception using errcode='JT402',message='occurrenceChanged';
 end if;
 if i.state<>'skipped' then raise exception using errcode='JT404',message='occurrenceNotEligible'; end if;
 if r.lifecycle<>'open'
  or exists(select 1 from juntia_data.recurring_rule_pauses p where p.rule_id=r.id and p.started_on<i.planned_date and (p.ended_on is null or i.planned_date<p.ended_on))
  or (r.kind='goal_contribution' and not exists(select 1 from juntia_data.recurring_rule_pauses mp where mp.rule_id=r.id and mp.ended_on is null)
   and exists(select 1 from (select (e.occurred_at at time zone 'America/Bogota')::date as started_on from juntia_data.goal_status_events e
    where e.goal_id=r.goal_id and e.status in ('completed','archived') and e.goal_version>r.goal_ack_version order by e.goal_version limit 1) dp
    where dp.started_on<i.planned_date)) then
  raise exception using errcode='JT410',message='skipNotReversible';
 end if;
 update juntia_data.recurring_occurrences set skipped_at=null,skipped_by=null,unskipped_at=clock_timestamp(),unskipped_by=v_uid
  where rule_id=r.id and "position"=p_position returning id into v_occ;
 insert into juntia_data.audit_events(actor_user_id,entity_type,entity_id,action,"after",visible_to_user_id)
  values(v_uid,'recurring_occurrence',v_occ,'unskip',jsonb_build_object('rule_id',r.id,'position',p_position),case when r.group_id is null then r.owner_user_id end);
 return juntia_private.finish_write(a,p_idempotency_key,jsonb_build_object('rule_id',r.id,'position',p_position,
  'state',(select x.state from public.recurring_occurrences_between(null,'infinity'::date,'any',r.id,p_position) x)));
end $$;

-- =====================================================================================================================
-- Dueño, permisos y envoltorios públicos de las trece escrituras (patrón de P0; ADR-013).
-- =====================================================================================================================
do $$
declare s text;
begin
 foreach s in array array[
  'create_recurring_rule(text,text,text,uuid,text,integer,text,jsonb,text,integer,jsonb)',
  'update_recurring_rule(text,uuid,integer,jsonb)',
  'change_recurring_frequency(text,uuid,integer,jsonb,jsonb,boolean)',
  'pause_recurring_rule(text,uuid,integer)','resume_recurring_rule(text,uuid,integer)',
  'end_recurring_rule(text,uuid,integer,jsonb)','delete_recurring_rule(text,uuid,integer,jsonb)',
  'confirm_expense_occurrence(text,uuid,integer,date,integer,text,jsonb)',
  'confirm_income_occurrence(text,uuid,integer,date,integer,text,jsonb,text)',
  'confirm_contribution_occurrence(text,uuid,integer,date,integer,text,jsonb)',
  'link_occurrence(text,uuid,integer,date,integer,uuid,uuid)',
  'skip_occurrence(text,uuid,integer,date,integer)','unskip_occurrence(text,uuid,integer,date,integer)'] loop
  execute format('alter function juntia_private.%s owner to juntia_writer',s);
  execute format('revoke all on function juntia_private.%s from public,anon,authenticated',s);
  execute format('grant execute on function juntia_private.%s to authenticated',s);
 end loop;
end $$;

create function public.create_recurring_rule(p_idempotency_key text,p_kind text,p_context text,p_goal_id uuid,p_unit text,p_interval integer,
 p_start_date text,p_day jsonb,p_end_date text,p_occurrence_count integer,p_version jsonb) returns jsonb language sql security invoker set search_path=''
return juntia_private.create_recurring_rule(p_idempotency_key,p_kind,p_context,p_goal_id,p_unit,p_interval,p_start_date,p_day,p_end_date,p_occurrence_count,p_version);
create function public.update_recurring_rule(p_idempotency_key text,p_rule_id uuid,p_expected_version integer,p_changes jsonb) returns jsonb
language sql security invoker set search_path='' return juntia_private.update_recurring_rule(p_idempotency_key,p_rule_id,p_expected_version,p_changes);
create function public.change_recurring_frequency(p_idempotency_key text,p_rule_id uuid,p_expected_version integer,p_expected_cancellations jsonb,
 p_new_rule jsonb,p_allow_no_successor boolean default false) returns jsonb language sql security invoker set search_path=''
return juntia_private.change_recurring_frequency(p_idempotency_key,p_rule_id,p_expected_version,p_expected_cancellations,p_new_rule,p_allow_no_successor);
create function public.pause_recurring_rule(p_idempotency_key text,p_rule_id uuid,p_expected_version integer) returns jsonb
language sql security invoker set search_path='' return juntia_private.pause_recurring_rule(p_idempotency_key,p_rule_id,p_expected_version);
create function public.resume_recurring_rule(p_idempotency_key text,p_rule_id uuid,p_expected_version integer) returns jsonb
language sql security invoker set search_path='' return juntia_private.resume_recurring_rule(p_idempotency_key,p_rule_id,p_expected_version);
create function public.end_recurring_rule(p_idempotency_key text,p_rule_id uuid,p_expected_version integer,p_expected_cancellations jsonb) returns jsonb
language sql security invoker set search_path='' return juntia_private.end_recurring_rule(p_idempotency_key,p_rule_id,p_expected_version,p_expected_cancellations);
create function public.delete_recurring_rule(p_idempotency_key text,p_rule_id uuid,p_expected_version integer,p_expected_cancellations jsonb) returns jsonb
language sql security invoker set search_path='' return juntia_private.delete_recurring_rule(p_idempotency_key,p_rule_id,p_expected_version,p_expected_cancellations);
create function public.confirm_expense_occurrence(p_idempotency_key text,p_rule_id uuid,p_position integer,p_planned_date date,p_version_no integer,
 p_effective_date text,p_draft jsonb default null) returns jsonb language sql security invoker set search_path=''
return juntia_private.confirm_expense_occurrence(p_idempotency_key,p_rule_id,p_position,p_planned_date,p_version_no,p_effective_date,p_draft);
create function public.confirm_income_occurrence(p_idempotency_key text,p_rule_id uuid,p_position integer,p_planned_date date,p_version_no integer,
 p_effective_date text,p_draft jsonb default null,p_shown_amount_minor text default null) returns jsonb language sql security invoker set search_path=''
return juntia_private.confirm_income_occurrence(p_idempotency_key,p_rule_id,p_position,p_planned_date,p_version_no,p_effective_date,p_draft,p_shown_amount_minor);
create function public.confirm_contribution_occurrence(p_idempotency_key text,p_rule_id uuid,p_position integer,p_planned_date date,p_version_no integer,
 p_effective_date text,p_draft jsonb default null) returns jsonb language sql security invoker set search_path=''
return juntia_private.confirm_contribution_occurrence(p_idempotency_key,p_rule_id,p_position,p_planned_date,p_version_no,p_effective_date,p_draft);
create function public.link_occurrence(p_idempotency_key text,p_rule_id uuid,p_position integer,p_planned_date date,p_version_no integer,
 p_transaction_id uuid default null,p_goal_entry_id uuid default null) returns jsonb language sql security invoker set search_path=''
return juntia_private.link_occurrence(p_idempotency_key,p_rule_id,p_position,p_planned_date,p_version_no,p_transaction_id,p_goal_entry_id);
create function public.skip_occurrence(p_idempotency_key text,p_rule_id uuid,p_position integer,p_planned_date date,p_version_no integer) returns jsonb
language sql security invoker set search_path='' return juntia_private.skip_occurrence(p_idempotency_key,p_rule_id,p_position,p_planned_date,p_version_no);
create function public.unskip_occurrence(p_idempotency_key text,p_rule_id uuid,p_position integer,p_planned_date date,p_version_no integer) returns jsonb
language sql security invoker set search_path='' return juntia_private.unskip_occurrence(p_idempotency_key,p_rule_id,p_position,p_planned_date,p_version_no);

do $$
declare s text;
begin
 foreach s in array array[
  'create_recurring_rule(text,text,text,uuid,text,integer,text,jsonb,text,integer,jsonb)',
  'update_recurring_rule(text,uuid,integer,jsonb)',
  'change_recurring_frequency(text,uuid,integer,jsonb,jsonb,boolean)',
  'pause_recurring_rule(text,uuid,integer)','resume_recurring_rule(text,uuid,integer)',
  'end_recurring_rule(text,uuid,integer,jsonb)','delete_recurring_rule(text,uuid,integer,jsonb)',
  'confirm_expense_occurrence(text,uuid,integer,date,integer,text,jsonb)',
  'confirm_income_occurrence(text,uuid,integer,date,integer,text,jsonb,text)',
  'confirm_contribution_occurrence(text,uuid,integer,date,integer,text,jsonb)',
  'link_occurrence(text,uuid,integer,date,integer,uuid,uuid)',
  'skip_occurrence(text,uuid,integer,date,integer)','unskip_occurrence(text,uuid,integer,date,integer)'] loop
  execute format('revoke all on function public.%s from public,anon,authenticated',s);
  execute format('grant execute on function public.%s to authenticated',s);
 end loop;
end $$;

-- Regla 11: el permiso temporal se revoca en la misma migración.
revoke create on schema juntia_private from juntia_writer;
