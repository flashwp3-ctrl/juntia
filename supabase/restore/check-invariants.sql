-- T026b. Ejecutar después de cargar, dentro de LA MISMA transacción de restore.
-- Solo lectura como dueño; no concede capacidades nuevas a la aplicación.
do $invariants$
begin
 if exists(
  select 1 from juntia_data.groups g
  cross join lateral (select count(*) total,count(*) filter(where status='active') active,
    count(*) filter(where user_id=g.owner_user_id and role='owner' and join_order=1 and status='active') owner_active,
    count(*) filter(where user_id=g.owner_user_id and role='owner' and join_order=1 and status='released') owner_released
    from juntia_data.group_members where group_id=g.id) m
  cross join lateral (select count(*) filter(where status='pending') pending,count(*) filter(where status='accepted') accepted
    from juntia_data.group_invitations where group_id=g.id) i
  where m.total>2
   or (g.status='provisional' and (m.total<>1 or m.active<>1 or m.owner_active<>1 or i.pending<>1 or i.accepted<>0))
   or (g.status='active' and (m.total<>2 or m.active<>2 or m.owner_active<>1 or i.pending<>0 or i.accepted<>1
     or not exists(select 1 from juntia_data.group_members member join juntia_data.group_invitations inv on inv.group_id=member.group_id and inv.accepted_by=member.user_id and inv.status='accepted'
       where member.group_id=g.id and member.role='member' and member.join_order=2 and member.status='active')))
   or (g.status='discarded' and (m.total<>1 or m.active<>0 or m.owner_released<>1 or i.pending<>0 or i.accepted<>0))
 ) then raise exception 'RESTORE_INVARIANTS: pareja/membresias/invitaciones'; end if;

 if exists(select 1 from juntia_data.group_members m left join juntia_data.groups g on g.id=m.group_id where g.id is null)
  or exists(select 1 from juntia_data.group_invitations i left join juntia_data.groups g on g.id=i.group_id where g.id is null or i.created_by<>g.owner_user_id)
 then raise exception 'RESTORE_INVARIANTS: raiz de membresia/invitacion'; end if;

 if exists(select 1 from juntia_data.transactions t
  cross join lateral (select count(*) n,coalesce(sum(amount_minor),0) total,count(*) filter(where amount_minor>0) positive from juntia_data.transaction_allocations where transaction_id=t.id) a
  where (t.group_id is null and a.n<>0) or (t.group_id is not null and (a.n<>2 or a.total<>t.amount_minor or a.positive=0
   or not exists(select 1 from juntia_data.groups g where g.id=t.group_id and g.status='active' and g.currency=t.currency)
   or not exists(select 1 from juntia_data.group_members m where m.group_id=t.group_id and m.user_id=t.payer_user_id and m.status='active')
   or exists(select 1 from unnest(array[t.created_by,t.updated_by,t.voided_by]) actors(user_id) where actors.user_id is not null and not exists(select 1 from juntia_data.group_members m where m.group_id=t.group_id and m.user_id=actors.user_id and m.status='active')))))
  or exists(select 1 from juntia_data.transaction_allocations a left join juntia_data.transactions t on t.id=a.transaction_id
    where t.id is null or t.group_id is null or not exists(select 1 from juntia_data.group_members m where m.group_id=t.group_id and m.user_id=a.user_id and m.status='active'))
 then raise exception 'RESTORE_INVARIANTS: partes/contexto/pagador'; end if;

 if exists(select 1 from juntia_data.settlements s where not exists(select 1 from juntia_data.groups g where g.id=s.group_id and g.status='active' and g.currency=s.currency)
   or (select count(*) from juntia_data.group_members m where m.group_id=s.group_id and m.status='active' and m.user_id in(s.from_user_id,s.to_user_id))<>2
   or exists(select 1 from unnest(array[s.created_by,s.voided_by]) actors(user_id) where actors.user_id is not null and not exists(select 1 from juntia_data.group_members m where m.group_id=s.group_id and m.user_id=actors.user_id and m.status='active')))
 then raise exception 'RESTORE_INVARIANTS: liquidacion'; end if;

 if exists(select 1 from juntia_data.transactions s left join juntia_data.transactions p on p.id=s.moved_from_transaction_id
   where s.moved_from_transaction_id is not null and (s.group_id is null or s.type<>'expense' or p.id is null or p.group_id is not null or p.type<>'expense' or p.status<>'voided' or p.owner_user_id<>s.created_by or p.moved_to_transaction_id is distinct from s.id))
  or exists(select 1 from juntia_data.transactions p left join juntia_data.transactions s on s.id=p.moved_to_transaction_id
   where p.moved_to_transaction_id is not null and (p.group_id is not null or p.status<>'voided' or s.id is null or s.group_id is null or s.moved_from_transaction_id is distinct from p.id or p.owner_user_id<>s.created_by))
  or exists(select 1 from juntia_data.transactions p left join juntia_data.transactions s on s.id=p.restored_from_transaction_id
   where p.restored_from_transaction_id is not null and (p.group_id is not null or s.id is null or s.group_id is null or s.status<>'voided' or s.moved_from_transaction_id is null or p.owner_user_id<>s.created_by))
 then raise exception 'RESTORE_INVARIANTS: vinculo privado/compartido huerfano'; end if;

 -- Un ciclo de dos enlaces moved_from/to es intencional; la ascendencia de
 -- restauraciones sí debe terminar, no volver a una versión privada ya visitada.
 if exists(with recursive ancestry as (
   select id root,id current_id,array[id] path,false cycle from juntia_data.transactions where restored_from_transaction_id is not null
   union all
   select a.root,previous.id,a.path||previous.id,previous.id=any(a.path)
   from ancestry a join juntia_data.transactions p on p.id=a.current_id
   join juntia_data.transactions s on s.id=p.restored_from_transaction_id
   join juntia_data.transactions previous on previous.id=s.moved_from_transaction_id where not a.cycle
  ) select 1 from ancestry where cycle)
 then raise exception 'RESTORE_INVARIANTS: ciclo de restauraciones'; end if;

 -- 006 · T041: equivalente estructural del trigger de compatibilidad suspendido durante la carga (el de plan cerrado
 -- protege la historia y no tiene equivalente sobre el snapshot). Admite gastos anulados (Q22) y, para un privado en un
 -- plan compartido, una integrante que fue de la pareja aunque hoy esté liberada.
 if exists(select 1 from juntia_data.outing_transactions ot join juntia_data.transactions t on t.id=ot.transaction_id
   join juntia_data.outings o on o.id=ot.outing_id
   where t.type<>'expense' or ot.private_owner_user_id is distinct from (case when t.group_id is null then t.owner_user_id end)
    or (o.group_id is null and (t.group_id is not null or t.owner_user_id<>o.owner_user_id))
    or (o.group_id is not null and t.group_id is not null and t.group_id<>o.group_id)
    or (o.group_id is not null and t.group_id is null and not exists(select 1 from juntia_data.group_members m where m.group_id=o.group_id and m.user_id=t.owner_user_id)))
 then raise exception 'RESTORE_INVARIANTS: outing-tag';end if;

 -- P0-3: equivalentes de los cuatro triggers suspendidos durante la carga.
 -- No se consulta una vista filtrada por auth.uid(): se valida el snapshot completo.
 if exists(select 1 from juntia_data.budgets b left join juntia_data.categories c on c.id=b.category_id and c.kind=b.category_kind
   where (b.owner_user_id is null)=(b.group_id is null) or b.category_kind<>'expense' or c.id is null)
  or exists(select 1 from juntia_data.savings_goals g where (g.owner_user_id is null)=(g.group_id is null))
  or exists(select 1 from juntia_data.budget_versions where limit_minor is not null and limit_minor<=0)
  or exists(select 1 from juntia_data.budgets group by coalesce(owner_user_id,group_id),category_id,currency having count(*)>1)
 then raise exception 'RESTORE_INVARIANTS: budget-scope-limit';end if;

 if exists(select 1 from juntia_data.goal_ledger_entries v left join juntia_data.goal_ledger_entries e on e.id=v.voids_entry_id
  where v.kind='void' and (e.id is null or e.kind='void' or e.goal_id<>v.goal_id))
 then raise exception 'RESTORE_INVARIANTS: goal-void';end if;

 if exists(select 1 from juntia_data.goal_ledger_entries e join juntia_data.savings_goals g on g.id=e.goal_id
  where (e.kind in('contribution','withdrawal') and (e.entry_date<(g.created_at at time zone 'America/Bogota')::date
   or e.entry_date>(now() at time zone 'America/Bogota')::date or e.member_user_id<>e.created_by
   or g.owner_user_id is not null and e.member_user_id<>g.owner_user_id
   or g.group_id is not null and not exists(select 1 from juntia_data.group_members m where m.group_id=g.group_id and m.user_id=e.member_user_id and m.status='active')))
  or (g.owner_user_id is not null and e.created_by<>g.owner_user_id)
  or (g.group_id is not null and not exists(select 1 from juntia_data.group_members m where m.group_id=g.group_id and m.user_id=e.created_by and m.status='active')))
 then raise exception 'RESTORE_INVARIANTS: goal-entry';end if;

 if exists(select 1 from juntia_data.goal_usage_allocations a left join juntia_data.goal_ledger_entries e on e.id=a.entry_id
  left join juntia_data.savings_goals g on g.id=e.goal_id
  where e.id is null or e.kind<>'usage' or a.entry_kind<>'usage' or a.member_user_id<>e.created_by
   or g.owner_user_id is not null and a.member_user_id<>g.owner_user_id
   or g.group_id is not null and not exists(select 1 from juntia_data.group_members m where m.group_id=g.group_id and m.user_id=a.member_user_id and m.status='active'))
  or exists(select 1 from juntia_data.goal_ledger_entries e where e.kind='usage' and e.amount_minor<>(select coalesce(sum(a.amount_minor),0) from juntia_data.goal_usage_allocations a where a.entry_id=e.id))
 then raise exception 'RESTORE_INVARIANTS: goal-allocation';end if;

 if exists(select 1 from juntia_data.goal_ledger_entries e join juntia_data.savings_goals g on g.id=e.goal_id left join juntia_data.transactions t on t.id=e.transaction_id
  where e.kind='usage' and (t.id is null or t.type<>'expense' or t.currency<>g.currency or t.owner_user_id is distinct from g.owner_user_id or t.group_id is distinct from g.group_id))
 then raise exception 'RESTORE_INVARIANTS: goal-context';end if;

 if exists(with live as (
  select e.* from juntia_data.goal_ledger_entries e where e.kind<>'void' and not exists(select 1 from juntia_data.goal_ledger_entries v where v.voids_entry_id=e.id)
 ) select 1 from live group by goal_id having sum(case when kind='contribution' then amount_minor::numeric else -amount_minor::numeric end)<0)
 then raise exception 'RESTORE_INVARIANTS: goal-balance';end if;
 if exists(with live as (
  select e.* from juntia_data.goal_ledger_entries e where e.kind<>'void' and not exists(select 1 from juntia_data.goal_ledger_entries v where v.voids_entry_id=e.id)
 ), movements as (
  select goal_id,member_user_id,case when kind='contribution' then amount_minor::numeric else -amount_minor::numeric end amount from live where kind in('contribution','withdrawal')
  union all select e.goal_id,a.member_user_id,-a.amount_minor::numeric from live e join juntia_data.goal_usage_allocations a on a.entry_id=e.id where e.kind='usage'
 )select 1 from movements group by goal_id,member_user_id having sum(amount)<0)
 then raise exception 'RESTORE_INVARIANTS: goal-member-balance';end if;

 if exists(select 1 from juntia_data.goal_ledger_entries e join juntia_data.transactions t on t.id=e.transaction_id where e.kind='usage'
  and not exists(select 1 from juntia_data.goal_ledger_entries v where v.voids_entry_id=e.id) and t.status<>'active')
 then raise exception 'RESTORE_INVARIANTS: goal-live-expense';end if;
 if exists(select 1 from juntia_data.goal_ledger_entries e join juntia_data.transactions t on t.id=e.transaction_id where e.kind='usage'
  and not exists(select 1 from juntia_data.goal_ledger_entries v where v.voids_entry_id=e.id)
  group by t.id,t.amount_minor having sum(e.amount_minor::numeric)>t.amount_minor)
 then raise exception 'RESTORE_INVARIANTS: goal-usage-amount';end if;

 -- Un archivo histórico puede contener aportes de una meta HOY archivada. Lo
 -- prohibido es actividad durante un intervalo archivado, no toda su historia.
 if exists(with archives as (
  select id goal_id,archived_at at from juntia_data.savings_goals where status='archived'
  union select entity_id,("after"->>'archived_at')::timestamptz from juntia_data.audit_events where entity_type='goal' and action='archive' and "after"->>'archived_at' is not null
 ), windows as (
  select a.*, (select min(v.created_at) from juntia_data.goal_ledger_entries v join juntia_data.goal_ledger_entries u on u.id=v.voids_entry_id where v.goal_id=a.goal_id and u.kind='usage' and v.created_at>=a.at) reopened from archives a
 )select 1 from windows w where exists(select 1 from juntia_data.goal_ledger_entries e where e.goal_id=w.goal_id and e.created_at>=w.at and (w.reopened is null or e.created_at<w.reopened))
  or exists(select 1 from juntia_data.goal_usage_confirmations c where c.goal_id=w.goal_id and (c.created_at>=w.at and (w.reopened is null or c.created_at<w.reopened)
   or c.resolved_at>=w.at and (w.reopened is null or c.resolved_at<w.reopened))))
  or exists(select 1 from juntia_data.savings_goals g join juntia_data.goal_ledger_entries e on e.goal_id=g.id where g.status='completed' and e.kind='contribution' and e.created_at>=g.completed_at)
  or exists(select 1 from juntia_data.savings_goals g where g.status='archived' and (
   (select coalesce(sum(case when e.kind='contribution' then e.amount_minor::numeric else -e.amount_minor::numeric end),0) from juntia_data.goal_ledger_entries e where e.goal_id=g.id and e.kind<>'void' and not exists(select 1 from juntia_data.goal_ledger_entries v where v.voids_entry_id=e.id))<>0
   or exists(select 1 from juntia_data.goal_usage_confirmations c where c.goal_id=g.id and c.status='pending')))
 then raise exception 'RESTORE_INVARIANTS: goal-archive';end if;

 if exists(with archives as (
  select id goal_id,archived_at at from juntia_data.savings_goals where status='archived'
  union select entity_id,("after"->>'archived_at')::timestamptz from juntia_data.audit_events where entity_type='goal' and action='archive' and "after"->>'archived_at' is not null
 ) select 1 from archives a join juntia_data.savings_goals g on g.id=a.goal_id left join lateral (
  select v.created_at,u.transaction_id from juntia_data.goal_ledger_entries v join juntia_data.goal_ledger_entries u on u.id=v.voids_entry_id where v.goal_id=a.goal_id and u.kind='usage' and v.created_at>=a.at order by v.created_at,v.id limit 1
 ) r on true where (r.created_at is null and not (g.status='archived' and g.archived_at=a.at)) or g.status='archived' and g.archived_at<=r.created_at or g.status='completed' and g.completed_at<=r.created_at
  or r.created_at is not null and not exists(select 1 from juntia_data.audit_events audit where audit.entity_type='goal' and audit.entity_id=a.goal_id and audit.action='reactivate' and audit."before"->>'status'='archived' and audit."after"->>'status'='active' and audit."after"->>'transaction_id'=r.transaction_id::text))
  or exists(select 1 from juntia_data.audit_events a where a.entity_type='goal' and a.action='reactivate' and (
   a."after"->>'returned_minor' is null or a."after"->>'returned_minor' !~ '^[0-9]+$'
   or (a."after"->>'returned_minor')::numeric is distinct from (
    select sum(u.amount_minor::numeric) from juntia_data.goal_ledger_entries v join juntia_data.goal_ledger_entries u on u.id=v.voids_entry_id where v.goal_id=a.entity_id and u.kind='usage' and u.transaction_id::text=a."after"->>'transaction_id')))
 then raise exception 'RESTORE_INVARIANTS: goal-reactivation';end if;

 if exists(select 1 from juntia_data.goal_usage_confirmations c join juntia_data.savings_goals g on g.id=c.goal_id left join juntia_data.transactions t on t.id=c.transaction_id
  where g.group_id is null or t.id is null or t.type<>'expense' or t.group_id is distinct from g.group_id or t.currency<>g.currency
   or c.requested_by<>t.created_by or c.requested_by=c.member_user_id
   or not exists(select 1 from juntia_data.group_members m where m.group_id=g.group_id and m.user_id=c.member_user_id and m.status='active')
   or not exists(select 1 from juntia_data.group_members m where m.group_id=g.group_id and m.user_id=c.requested_by and m.status='active')
   or c.status in('approved','rejected') and c.resolved_by is distinct from c.member_user_id
   or c.status='cancelled' and not exists(select 1 from juntia_data.group_members m where m.group_id=g.group_id and m.user_id=c.resolved_by and m.status='active')
   or c.status='pending' and (t.status<>'active' or g.status='archived')
   or c.status='approved' and not exists(select 1 from juntia_data.goal_ledger_entries e where e.id=c.usage_entry_id and e.kind='usage' and e.confirmation_id=c.id and e.goal_id=c.goal_id and e.transaction_id=c.transaction_id and e.created_by=c.member_user_id and e.amount_minor=c.amount_minor))
 then raise exception 'RESTORE_INVARIANTS: goal-request';end if;
 if exists(select 1 from (
  select transaction_id,goal_id from juntia_data.goal_ledger_entries where kind='usage'
  union all select transaction_id,goal_id from juntia_data.goal_usage_confirmations
 ) links group by transaction_id having count(distinct goal_id)>1)
 then raise exception 'RESTORE_INVARIANTS: goal-one-per-expense';end if;

 -- 007 (research R14; F141-5, F141-20): Recurrentes y la historia de estados de las metas. Corren también tras el borrado
 -- administrativo (delete-account.sql), sobre lo que queda.
 if exists(select 1 from juntia_data.recurring_occurrence_links where superseded_at is null group by occurrence_id having count(*)>1)
 then raise exception 'RESTORE_INVARIANTS: recurring-one-current-link-per-occurrence';end if;
 if exists(select 1 from juntia_data.recurring_occurrence_links where transaction_id is not null group by transaction_id having count(*)>1)
  or exists(select 1 from juntia_data.recurring_occurrence_links where goal_entry_id is not null group by goal_entry_id having count(*)>1)
 then raise exception 'RESTORE_INVARIANTS: recurring-one-link-per-movement';end if;
 -- La compatibilidad estática del trigger recurring_links_compatible, sobre todas las filas.
 if exists(select 1 from juntia_data.recurring_occurrence_links l join juntia_data.recurring_occurrences o on o.id=l.occurrence_id
  join juntia_data.recurring_rules r on r.id=o.rule_id left join juntia_data.transactions t on t.id=l.transaction_id
  left join juntia_data.goal_ledger_entries e on e.id=l.goal_entry_id
  where case when r.kind='goal_contribution' then e.id is null or e.kind<>'contribution' or e.goal_id<>r.goal_id or e.member_user_id is distinct from r.owner_user_id
   else t.id is null or t.type<>r.kind or t.currency<>'COP'
    or not ((r.group_id is null and t.group_id is null and t.owner_user_id=r.owner_user_id) or (r.group_id is not null and t.group_id=r.group_id)) end)
 then raise exception 'RESTORE_INVARIANTS: recurring-link-compatible';end if;
 if exists(select 1 from juntia_data.recurring_rule_pauses where ended_on is null group by rule_id having count(*)>1)
 then raise exception 'RESTORE_INVARIANTS: recurring-one-open-pause';end if;
 -- El ancla: ninguna regla de aporte sin ella, ninguna otra con ella, y nunca por encima de la versión de su meta.
 if exists(select 1 from juntia_data.recurring_rules r left join juntia_data.savings_goals g on g.id=r.goal_id
  where (r.kind='goal_contribution')<>(r.goal_ack_version is not null) or (r.kind='goal_contribution' and (g.id is null or r.goal_ack_version>g.version)))
 then raise exception 'RESTORE_INVARIANTS: recurring-anchor';end if;
 if exists(select 1 from juntia_data.goal_status_events e left join juntia_data.savings_goals g on g.id=e.goal_id where g.id is null or e.goal_version>g.version)
 then raise exception 'RESTORE_INVARIANTS: goal-status-events';end if;
 -- 007 · PR C (ADR-019 §2, §4 y §10): los Atajos. Uno de la pareja es de una pareja activa, y su pagador y las claves
 -- de su reparto son miembros activos de ella; ninguno pasa del tope (10 privados por persona, 10 de la pareja por pareja).
 if exists(select 1 from juntia_data.capture_presets p where p.group_id is not null and (
   not exists(select 1 from juntia_data.groups g where g.id=p.group_id and g.status='active')
   or (p.payer_user_id is not null and not exists(select 1 from juntia_data.group_members m where m.group_id=p.group_id and m.user_id=p.payer_user_id and m.status='active'))
   or (p.parts is not null and exists(select 1 from jsonb_object_keys(p.parts) k where not exists(select 1 from juntia_data.group_members m
     where m.group_id=p.group_id and m.user_id::text=k and m.status='active')))))
 then raise exception 'RESTORE_INVARIANTS: capture-preset-couple';end if;
 if exists(select 1 from juntia_data.capture_presets where owner_user_id is not null group by owner_user_id having count(*)>10)
  or exists(select 1 from juntia_data.capture_presets where group_id is not null group by group_id having count(*)>10)
 then raise exception 'RESTORE_INVARIANTS: capture-preset-limit';end if;
 -- El indicador de la carga (recurring-load-start.sql) ya no está activo: recurring-load-end.sql lo apaga antes.
 if coalesce(current_setting('juntia.restore_load',true),'')='on'
 then raise exception 'RESTORE_INVARIANTS: restore-load-flag';end if;

 -- 008 · T040 (ADR-021 §7.4; research R11; F-2, AGENTS §17): la distribución. Su indicador ya está apagado
 -- (distribution-load-end.sql lo apaga antes) y después los invariantes de la copia, sobre todas las filas.
 if coalesce(current_setting('juntia.distribution_restore_load',true),'')='on'
 then raise exception 'RESTORE_INVARIANTS: distribution-restore-flag';end if;
 -- Una raíz por contexto (Yo XOR Nosotros), con su version igual al mayor seq de sus revisiones.
 if exists(select 1 from juntia_data.distributions d where (d.owner_user_id is null)=(d.group_id is null)
   or d.version is distinct from (select max(r.seq) from juntia_data.distribution_revisions r where r.distribution_id=d.id))
  or exists(select 1 from juntia_data.distributions where owner_user_id is not null group by owner_user_id having count(*)>1)
  or exists(select 1 from juntia_data.distributions where group_id is not null group by group_id having count(*)>1)
 then raise exception 'RESTORE_INVARIANTS: distribution-root';end if;
 -- Por raíz, seq de 1 a la version sin huecos (con la anterior, el mayor es la version).
 if exists(select 1 from juntia_data.distributions d
   where (select count(distinct r.seq) from juntia_data.distribution_revisions r where r.distribution_id=d.id)<>d.version
    or exists(select 1 from juntia_data.distribution_revisions r where r.distribution_id=d.id and r.seq<1))
 then raise exception 'RESTORE_INVARIANTS: distribution-seq';end if;
 -- Por seq, part desde 1 sin huecos; dos revisiones solo en «Desde este mes»: la adjustment_cleared (part 1) y la
 -- standing (part 2) del mismo mes. Una adjustment_cleared de «Desde este mes» nunca va sola.
 if exists(select 1 from juntia_data.distribution_revisions r group by r.distribution_id,r.seq
   having not ((count(*)=1 and min(r.part)=1 and not bool_or(r.op='from_this_month' and r.kind='adjustment_cleared'))
    or (count(*)=2 and min(r.part)=1 and max(r.part)=2 and bool_and(r.op='from_this_month') and min(r.month)=max(r.month)
     and count(*) filter(where r.part=1 and r.kind='adjustment_cleared')=1 and count(*) filter(where r.part=2 and r.kind='standing')=1)))
 then raise exception 'RESTORE_INVARIANTS: distribution-part';end if;
 -- Los check de op, month y written_month (§2.6); written_month igual al mes de Bogotá de recorded_at, sin excepciones
 -- (R6), y no anterior al de created_at.
 if exists(select 1 from juntia_data.distribution_revisions r
   where r.op not in('create','from_this_month','only_this_month','future_adjustment','clear_adjustment','review_base')
    or extract(day from r.month)<>1 or extract(day from r.written_month)<>1
    or r.written_month<>juntia_private.month_bogota(r.recorded_at) or r.written_month<juntia_private.month_bogota(r.created_at))
 then raise exception 'RESTORE_INVARIANTS: distribution-written-month';end if;
 -- recorded_at estrictamente creciente con seq en cada raíz (R5), igual en las revisiones de una operación.
 if exists(select 1 from juntia_data.distribution_revisions r group by r.distribution_id,r.seq having min(r.recorded_at)<>max(r.recorded_at))
  or exists(select 1 from (select r.distribution_id,min(r.recorded_at) at,lag(min(r.recorded_at)) over(partition by r.distribution_id order by r.seq) prev
    from juntia_data.distribution_revisions r group by r.distribution_id,r.seq) o where o.at<=o.prev)
 then raise exception 'RESTORE_INVARIANTS: distribution-recorded-at';end if;
 -- La cifra de lo común: 1:1 con las revisiones de Yo (ninguna en Nosotros), de la dueña de la raíz, con su copia de
 -- kind, month, seq, part y recorded_at igual a la de su revisión; importe nulo si group_id es nulo; el mismo
 -- changes_figure en toda la operación.
 if exists(select 1 from juntia_data.distribution_revisions r join juntia_data.distributions d on d.id=r.distribution_id
   left join juntia_data.distribution_shared_figures f on f.revision_id=r.id
   where case when d.owner_user_id is null then f.revision_id is not null
    else f.revision_id is null or f.user_id<>d.owner_user_id
     or row(f.kind,f.month,f.seq,f.part,f.recorded_at) is distinct from row(r.kind,r.month,r.seq,r.part,r.recorded_at)
     or (f.group_id is null and f.amount_minor is not null) end)
  or exists(select 1 from juntia_data.distribution_shared_figures f join juntia_data.distribution_revisions r on r.id=f.revision_id
   group by r.distribution_id,r.seq having count(distinct f.changes_figure)>1)
 then raise exception 'RESTORE_INVARIANTS: distribution-shared-figure';end if;
 -- El contexto de las metas (ADR-021 §2.4): en Yo, solo metas privadas de la dueña de la raíz; en Nosotros, solo
 -- compartidas de esa pareja. Ninguna asignación ni marca en una adjustment_cleared.
 if exists(select 1 from (select revision_id,goal_id from juntia_data.distribution_allocations
    union all select revision_id,goal_id from juntia_data.distribution_provision_marks) x
   join juntia_data.distribution_revisions r on r.id=x.revision_id join juntia_data.distributions d on d.id=r.distribution_id
   left join juntia_data.savings_goals g on g.id=x.goal_id
   where r.kind='adjustment_cleared' or (x.goal_id is not null and (g.id is null
    or (d.owner_user_id is not null and g.owner_user_id is distinct from d.owner_user_id)
    or (d.group_id is not null and g.group_id is distinct from d.group_id))))
 then raise exception 'RESTORE_INVARIANTS: distribution-goal-context';end if;
 -- Los únicos de destinos y marcas.
 if exists(select 1 from juntia_data.distribution_allocations where destination<>'goal' group by revision_id,destination having count(*)>1)
  or exists(select 1 from juntia_data.distribution_allocations where destination='goal' group by revision_id,goal_id having count(*)>1)
  or exists(select 1 from juntia_data.distribution_provision_marks group by revision_id,goal_id having count(*)>1)
 then raise exception 'RESTORE_INVARIANTS: distribution-unique';end if;

 -- 009 · Créditos y deudas (ADR-022 §11; revisión del PR #180). El contexto: de una persona o de la pareja, nunca de los
 -- dos ni de ninguno; la de Nosotros, activa.
 if exists(select 1 from juntia_data.credits c where (c.owner_user_id is null)=(c.group_id is null)
   or (c.group_id is not null and not exists(select 1 from juntia_data.groups g where g.id=c.group_id and g.status='active')))
 then raise exception 'RESTORE_INVARIANTS: credit-context';end if;
 -- El estado y sus marcas: saldado con paid_at, archivado con archived_at, activo sin ninguna.
 if exists(select 1 from juntia_data.credits c where (c.status='paid')<>(c.paid_at is not null) or (c.status='archived')<>(c.archived_at is not null)
   or c.status not in ('active','paid','archived'))
 then raise exception 'RESTORE_INVARIANTS: credit-status';end if;
 -- La responsabilidad: solo en Nosotros, una fila por integrante activo, ninguna de nadie más, y suma 100.
 if exists(select 1 from juntia_data.credit_shares s join juntia_data.credits c on c.id=s.credit_id where c.group_id is null)
  or exists(select 1 from juntia_data.credits c where c.group_id is not null and (
    (select coalesce(sum(s.percent),0) from juntia_data.credit_shares s where s.credit_id=c.id)<>100
    or exists(select 1 from juntia_data.group_members m where m.group_id=c.group_id and m.status='active'
      and (select count(*) from juntia_data.credit_shares s where s.credit_id=c.id and s.user_id=m.user_id)<>1)
    or exists(select 1 from juntia_data.credit_shares s where s.credit_id=c.id and not exists(
      select 1 from juntia_data.group_members m where m.group_id=c.group_id and m.user_id=s.user_id and m.status='active'))))
 then raise exception 'RESTORE_INVARIANTS: credit-shares';end if;
 -- Quien escribe pertenece al contexto: en Yo, la dueña; en Nosotros, un integrante activo. Autores del crédito y de sus
 -- eventos, y quien anuló.
 if exists(select 1 from juntia_data.credits c
   cross join lateral (select unnest(array[c.created_by,c.updated_by]) as user_id
     union all select e.author_user_id from juntia_data.credit_events e where e.credit_id=c.id
     union all select e.voided_by from juntia_data.credit_events e where e.credit_id=c.id and e.voided_by is not null) a
   where case when c.owner_user_id is not null then a.user_id is distinct from c.owner_user_id
    else not exists(select 1 from juntia_data.group_members m where m.group_id=c.group_id and m.user_id=a.user_id and m.status='active') end)
 then raise exception 'RESTORE_INVARIANTS: credit-actors';end if;

 -- 010 · Cuentas, activos y patrimonio (ADR-023 §9; T016). Los guardias, los chequeos de la foto y del vínculo y el
 -- trigger diferido de la participación exceptúan al dueño de la tabla, que es quien carga: lo que comprueban se mira aquí.
 -- El contexto: de una persona o de la pareja, nunca de los dos ni de ninguno; la de Nosotros, activa.
 if exists(select 1 from juntia_data.net_worth_items i where (i.owner_user_id is null)=(i.group_id is null)
   or (i.group_id is not null and not exists(select 1 from juntia_data.groups g where g.id=i.group_id and g.status='active')))
 then raise exception 'RESTORE_INVARIANTS: net-worth-context';end if;
 -- La foto que confirma otra (R3): del mismo elemento, con el mismo importe y nunca a sí misma. La clave foránea diferible
 -- (order-restore-data.mjs) asegura que la confirmada exista al cerrar la carga. Revisión del PR #186: el trigger de la
 -- foto también exime al dueño, así que aquí van sus otras dos reglas: ninguna foto con fecha posterior al día de Bogotá en
 -- que se registró (FR-021), y ningún «sin cambio» de una foto que ya estaba anulada cuando se registró.
 if exists(select 1 from juntia_data.net_worth_snapshots s join juntia_data.net_worth_snapshots c on c.id=s.confirms_snapshot_id
   where c.item_id<>s.item_id or c.amount_minor<>s.amount_minor or c.id=s.id or c.voided_at<s.created_at)
  or exists(select 1 from juntia_data.net_worth_snapshots s where s.as_of_date>(s.created_at at time zone 'America/Bogota')::date)
 then raise exception 'RESTORE_INVARIANTS: net-worth-confirms';end if;
 -- La participación: solo en Nosotros, una fila por integrante activo, ninguna de nadie más, y suma 100.
 if exists(select 1 from juntia_data.net_worth_item_shares s join juntia_data.net_worth_items i on i.id=s.item_id where i.group_id is null)
  or exists(select 1 from juntia_data.net_worth_items i where i.group_id is not null and (
    (select coalesce(sum(s.percent),0) from juntia_data.net_worth_item_shares s where s.item_id=i.id)<>100
    or exists(select 1 from juntia_data.group_members m where m.group_id=i.group_id and m.status='active'
      and (select count(*) from juntia_data.net_worth_item_shares s where s.item_id=i.id and s.user_id=m.user_id)<>1)
    or exists(select 1 from juntia_data.net_worth_item_shares s where s.item_id=i.id and not exists(
      select 1 from juntia_data.group_members m where m.group_id=i.group_id and m.user_id=s.user_id and m.status='active'))))
 then raise exception 'RESTORE_INVARIANTS: net-worth-shares';end if;
 -- El vínculo bien–crédito (C-7): un bien (clase asset) del MISMO contexto que el crédito.
 if exists(select 1 from juntia_data.net_worth_credit_links l join juntia_data.net_worth_items i on i.id=l.item_id
   join juntia_data.credits c on c.id=l.credit_id
   where i.item_class<>'asset' or i.owner_user_id is distinct from c.owner_user_id or i.group_id is distinct from c.group_id)
 then raise exception 'RESTORE_INVARIANTS: net-worth-link';end if;
 -- Quien escribe pertenece al contexto: en Yo, la dueña; en Nosotros, un integrante activo. Autores del elemento, de sus
 -- fotos y de sus vínculos, y quien anuló.
 if exists(select 1 from juntia_data.net_worth_items i
   cross join lateral (select unnest(array[i.created_by,i.updated_by]) as user_id
     union all select s.author_user_id from juntia_data.net_worth_snapshots s where s.item_id=i.id
     union all select s.voided_by from juntia_data.net_worth_snapshots s where s.item_id=i.id and s.voided_by is not null
     union all select l.created_by from juntia_data.net_worth_credit_links l where l.item_id=i.id) a
   where case when i.owner_user_id is not null then a.user_id is distinct from i.owner_user_id
    else not exists(select 1 from juntia_data.group_members m where m.group_id=i.group_id and m.user_id=a.user_id and m.status='active') end)
 then raise exception 'RESTORE_INVARIANTS: net-worth-actors';end if;

 -- 011 · Flujo y liquidez (ADR-024 §6; T016). El guardián del vínculo y el del gasto esencial exceptúan al dueño de la
 -- tabla, que es quien carga: lo que comprueban se mira aquí. El vínculo meta–cuenta (C-9): con cuenta, una de clase
 -- account del MISMO contexto que la meta; quien lo creó y quien lo cambió pertenecen a ese contexto.
 if exists(select 1 from juntia_data.goal_account_links l join juntia_data.savings_goals g on g.id=l.goal_id
   left join juntia_data.net_worth_items i on i.id=l.item_id
   where (l.item_id is not null and (i.item_class<>'account' or i.owner_user_id is distinct from g.owner_user_id or i.group_id is distinct from g.group_id))
    or exists(select 1 from unnest(array[l.created_by,l.updated_by]) a(user_id) where case when g.owner_user_id is not null then a.user_id is distinct from g.owner_user_id
     else not exists(select 1 from juntia_data.group_members m where m.group_id=g.group_id and m.user_id=a.user_id and m.status='active') end))
 then raise exception 'RESTORE_INVARIANTS: cash-flow-link';end if;
 -- El gasto esencial (C-12): la de Nosotros, de una pareja activa y escrita por un integrante activo; ninguna con fecha
 -- posterior al día de Bogotá en que se registró. «De una persona o de la pareja» y «en Yo la escribe su dueña» son checks.
 if exists(select 1 from juntia_data.essential_expense_declarations d where d.group_id is not null and (
     not exists(select 1 from juntia_data.groups g where g.id=d.group_id and g.status='active')
     or not exists(select 1 from juntia_data.group_members m where m.group_id=d.group_id and m.user_id=d.author_user_id and m.status='active')))
  or exists(select 1 from juntia_data.essential_expense_declarations d where d.declared_on>(d.created_at at time zone 'America/Bogota')::date)
 then raise exception 'RESTORE_INVARIANTS: cash-flow-essential';end if;

 -- 012 · Proyecciones y escenarios (ADR-025; T016). Los guardianes exceptúan al dueño de la tabla, que es quien carga: lo
 -- que comprueban y puede mirarse después se mira aquí. Quien escribe pertenece al contexto (en Yo, la dueña; en
 -- Nosotros, un integrante activo); ningún supuesto con fecha posterior al día de Bogotá en que se registró; como mucho
 -- diez escenarios por contexto; ningún tipo de ajuste de Yo en un escenario de Nosotros, ni parte de cada uno en uno de Yo.
 if exists(select 1 from (
    select owner_user_id,group_id,author_user_id as user_id from juntia_data.projection_base_assumptions
    union all select m.owner_user_id,m.group_id,unnest(array[m.created_by,m.updated_by]) from juntia_data.projection_asset_payment_marks m
    union all select s.owner_user_id,s.group_id,unnest(array[s.created_by,s.updated_by]) from juntia_data.projection_scenarios s
    union all select s.owner_user_id,s.group_id,a.created_by from juntia_data.projection_adjustments a
     join juntia_data.projection_scenarios s on s.id=a.scenario_id) x
   where case when x.owner_user_id is not null then x.user_id is distinct from x.owner_user_id
    else not exists(select 1 from juntia_data.group_members m where m.group_id=x.group_id and m.user_id=x.user_id and m.status='active') end)
 then raise exception 'RESTORE_INVARIANTS: projection-actors';end if;
 if exists(select 1 from juntia_data.projection_base_assumptions d where d.declared_on>(d.created_at at time zone 'America/Bogota')::date)
  or exists(select 1 from juntia_data.projection_scenarios s group by s.owner_user_id,s.group_id having count(*)>10)
  or exists(select 1 from juntia_data.projection_adjustments a join juntia_data.projection_scenarios s on s.id=a.scenario_id
   where case when s.group_id is not null then a.kind in ('income_change','income_new','income_include_conditional','invest','base_override')
    else a.share_first_member_bp is not null end)
 then raise exception 'RESTORE_INVARIANTS: projection-content';end if;

end $invariants$;
