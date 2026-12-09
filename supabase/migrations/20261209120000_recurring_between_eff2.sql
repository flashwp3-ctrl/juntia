-- 007 · T093 · solución O1 (specs/007-recurrentes-calendario/t093-diagnostico.md, §6.1). Redefine SOLO
-- public.recurring_occurrences_between, una lectura de A1 (la 007): ninguna función de MVP-1 ni de Planes (regla 7).
--
-- Causa (diagnóstico de #163, §5.4): la CTE eff2 (estado y anulación del movimiento efectivo de cada vínculo) no estaba
-- materializada, así que el planificador la incrustaba como lado interior de un nested loop con loops = filas en rango
-- (estimaba 1 fila fuera y eran 1096). Cada vuelta volvía a recorrer toda juntia_data.transactions con su RLS
-- (is_couple_member por fila): 4,70 de 4,97 s en Yo con D-8.
--
-- Cambio: eff2 pasa a `as materialized`. Se calcula UNA vez por llamada, con una fila por vínculo vigente de las
-- instancias en rango, y después se une a inrange por occurrence_id. Nada más cambia: ni la firma, ni las columnas, ni
-- la precedencia de estados (ADR-016 §5), ni las cadenas, ni la RLS, ni los permisos. eff2 no llama a nada volátil, así
-- que materializarla no cambia el resultado; lo acreditan las pruebas de equivalencia canónica
-- (supabase/tests/15g_recurring_between_o1.test.sql y el bloque final de 15_recurring, 15b_recurring_privacy,
-- 15c_recurring_chain, 15e_recurring_total y 15f_home_dismissals) contra la definición anterior, con la RLS real.
--
-- `create or replace` conserva el dueño, los grants y las dependencias. Se revierte con la definición de
-- 20261203120200_recurring_functions.sql (la misma, sin `materialized` en eff2). Sin cambios de esquema ni de permisos.

create or replace function public.recurring_occurrences_between(p_from date,p_to date,p_context text,p_rule_id uuid default null,p_position integer default null)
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
 -- Materializada (T093, O1): una vez por llamada, no como lado interior de un nested loop por fila en rango.
 eff2 as materialized (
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
