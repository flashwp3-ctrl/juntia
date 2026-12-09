-- T003: auxiliares propias, solo en el Supabase efímero del runner.
create schema if not exists tests;
create or replace function tests.create_user(p_id uuid, p_email text)
returns void language sql set search_path = '' as $$
  insert into auth.users (id, email, raw_user_meta_data)
  values (p_id, p_email, '{"display_name":"Persona de prueba"}'::jsonb);
$$;
create or replace function tests.authenticate_as(p_id uuid)
returns void language plpgsql set search_path = '' as $$
begin
  perform set_config('request.jwt.claims', jsonb_build_object('sub', p_id, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end;
$$;
grant usage on schema tests to authenticated;
grant execute on function tests.authenticate_as(uuid) to authenticated;

-- T013: solo correos sintéticos; se añaden con la migración que crea la tabla.
insert into juntia_data.signup_allowlist(email) values
  ('sara@seed.test'),('tomas@seed.test'),('signup@seed.test');

-- 003 T009: fixture SQL compartido; solo postgres, sin ampliar permisos de la app.
-- Sentencias dinámicas permiten escribir el arnés antes de la migración.
create or replace function tests.seed_couple(p_group uuid, p_owner uuid, p_member uuid default null)
returns void language plpgsql set search_path='' as $$
begin
  execute 'insert into juntia_data.groups(id,owner_user_id,status,activated_at) values($1,$2,$3,$4)'
    using p_group,p_owner,case when p_member is null then 'provisional' else 'active' end,case when p_member is null then null else now() end;
  execute 'insert into juntia_data.group_members(group_id,user_id,role,status,join_order) values($1,$2,''owner'',''active'',1)' using p_group,p_owner;
  if p_member is not null then
    execute 'insert into juntia_data.group_members(group_id,user_id,role,status,join_order) values($1,$2,''member'',''active'',2)' using p_group,p_member;
  end if;
  execute 'insert into juntia_data.group_invitations(group_id,email,token_hash,status,expires_at,created_by,inviter_display_name,accepted_by,accepted_at) values($1,$2,encode(sha256($1::text::bytea),''hex''),$3,now()+interval ''7 days'',$4,''Sara'',$5,$6)'
    using p_group,coalesce((select email from auth.users where id=p_member),'invitee@seed.test'),case when p_member is null then 'pending' else 'accepted' end,p_owner,p_member,case when p_member is null then null else now() end;
end $$;
revoke all on function tests.seed_couple(uuid,uuid,uuid) from public,anon,authenticated;

-- T093 (O1): la definición de public.recurring_occurrences_between de ANTES de O1 (20261203120200_recurring_functions.sql),
-- copiada sin cambios salvo el nombre. Es la referencia de la equivalencia canónica: security invoker, así que corre con
-- la RLS real de quien llama. 15g_recurring_between_o1 comprueba que su cuerpo es el de la migración nueva sin
-- `materialized` en eff2, para que la referencia no pueda desviarse.
create or replace function tests.recurring_between_before(p_from date,p_to date,p_context text,p_rule_id uuid default null,p_position integer default null)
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
-- Sin EXECUTE persistente para nadie (F40-2, inventario de 01_privileges): cada archivo pgTAP que la usa la concede a
-- authenticated dentro de su propia transacción, que se revierte. Así se llama como authenticated, con la RLS real.
revoke all on function tests.recurring_between_before(date,date,text,uuid,integer) from public, anon, authenticated;

-- T093 (O1): compara, con el rol y los claims de quien llama, la función nueva con la de antes. Las filas, en su orden,
-- deben ser idénticas columna a columna. Devuelve los casos, las filas comparadas y los casos distintos.
-- Las ventanas son acotadas: con p_to = 'infinity' y sin posición, la función genera instancias hasta 9999-12-30 (con los
-- datos de 15b, 669 750 filas: 41 s la nueva y 84 s la de antes, en juntia-dev). Ninguna lectura de la app lo hace; las
-- escrituras usan 'infinity' solo con regla y posición, y ese caso sí va aquí, como lo llaman. Siempre: los tres contextos
-- desde el principio hasta hoy + 400 días (todas las filas pasadas y futuras cercanas, con sus estados y cadenas), una regla
-- en esa ventana, una regla y posición con 'infinity' y, si hay alguna, una posición CON vínculo con 'infinity' (la última
-- fila suele ser una previsión sin vínculo y no pasa por eff2). `posicion_vinculada` dice si hubo una; si no, el caso no se
-- compara, sin aviso (un diag() rompe el lector del informe de db-sql). 15_recurring exige al menos una. Con p_windows, además, tres ventanas más en los tres contextos.
-- Medianoche: cada función calcula el estado con su propio clock_timestamp() (hora de Bogotá); si la medianoche cae entre
-- las dos llamadas de un caso, ese caso puede salir «distinto» sin que lo sea. Si pasa, se repite la prueba.
create or replace function tests.between_equivalence(p_windows boolean default false) returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 v_today date:=(clock_timestamp() at time zone 'America/Bogota')::date;
 v_bad text[]:='{}'; v_cases integer:=0; v_rows bigint:=0; v_new jsonb[]; v_old jsonb[]; v_linked boolean:=false;
 c record;
begin
 for c in
  select x.ctx,w.f,w.t,w.l,null::uuid as rule,null::integer as pos from unnest(array['me','us','any']) x(ctx)
   cross join (values (null::date,v_today+400,'historia',true),(null,v_today,'hasta hoy',false),(v_today-60,v_today,'60 días',false),
    (v_today,v_today+120,'futuro',false)) w(f,t,l,always)
   where w.always or p_windows
  union all
  (select 'any',null,v_today+400,'regla',b.rule_id,null from public.recurring_occurrences_between(null,v_today+400,'any') b
   order by b.planned_date,b.rule_id,b."position" limit 1)
  union all
  (select 'any',null,'infinity'::date,'posición',b.rule_id,b."position" from public.recurring_occurrences_between(null,v_today+400,'any') b
   order by b.planned_date desc,b.rule_id,b."position" desc limit 1)
  union all
  (select 'any',null,'infinity'::date,'posición vinculada',b.rule_id,b."position" from public.recurring_occurrences_between(null,v_today+400,'any') b
   where b.link_id is not null order by b.planned_date desc,b.rule_id,b."position" desc limit 1)
 loop
  v_new:=array(select to_jsonb(x) from public.recurring_occurrences_between(c.f,c.t,c.ctx,c.rule,c.pos) x);
  v_old:=array(select to_jsonb(x) from tests.recurring_between_before(c.f,c.t,c.ctx,c.rule,c.pos) x);
  v_cases:=v_cases+1; v_rows:=v_rows+coalesce(cardinality(v_new),0);
  if c.l='posición vinculada' then v_linked:=true; end if;
  if v_new is distinct from v_old then v_bad:=v_bad||(c.ctx||' · '||c.l||coalesce(' · '||c.rule::text,'')||coalesce(' · '||c.pos::text,'')); end if;
 end loop;
 return jsonb_build_object('casos',v_cases,'filas',v_rows,'distintos',to_jsonb(v_bad),'posicion_vinculada',v_linked);
end $$;
-- Igual que tests.recurring_between_before: sin EXECUTE persistente; la concede cada archivo pgTAP en su transacción.
revoke all on function tests.between_equivalence(boolean) from public, anon, authenticated;
