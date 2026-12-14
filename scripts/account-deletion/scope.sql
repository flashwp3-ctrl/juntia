-- 005 · contracts/account-deletion.md §3 y §4 (D2, opción a). Alcance del borrado manual y su cierre.
-- Lo incluyen `closure.sql` (comprobación previa, antes de la fase 0) y `delete-account.sql` (fase 1). Solo crea tablas
-- temporales `del_*` (se borran al terminar la transacción) y nunca escribe en `juntia_data`.
--
-- Variables de psql: `users` ('{uuid,uuid}' o '{uuid}') y `group_id` (un uuid o vacío).
-- Alcance: todo lo que nombra a las personas o a sus grupos, y lo que esas filas referencian o las referencian.
-- Cierre: si una fila FUERA del alcance apunta a una de DENTRO, o una de dentro depende de una de fuera que no se
-- borra, se detiene con `ACCOUNT_DELETION_CLOSURE: <tabla> <id>`, sin datos.

create temp table del_users on commit drop as select unnest(:'users'::uuid[]) as id;
create temp table del_groups on commit drop as
 select id from juntia_data.groups where owner_user_id in(select id from del_users)
 union select group_id from juntia_data.group_members where user_id in(select id from del_users)
 union select nullif(:'group_id','')::uuid where nullif(:'group_id','') is not null;
create temp table del_transactions on commit drop as
 select id from juntia_data.transactions
 where group_id in(select id from del_groups)
  or created_by in(select id from del_users) or owner_user_id in(select id from del_users) or payer_user_id in(select id from del_users)
  or updated_by in(select id from del_users) or voided_by in(select id from del_users);
create temp table del_settlements on commit drop as
 select id from juntia_data.settlements
 where group_id in(select id from del_groups) or from_user_id in(select id from del_users) or to_user_id in(select id from del_users)
  or created_by in(select id from del_users) or voided_by in(select id from del_users);
create temp table del_invitations on commit drop as
 select id from juntia_data.group_invitations
 where group_id in(select id from del_groups) or created_by in(select id from del_users) or accepted_by in(select id from del_users);
create temp table del_budgets on commit drop as
 select id from juntia_data.budgets
 where group_id in(select id from del_groups) or owner_user_id in(select id from del_users)
  or created_by in(select id from del_users) or updated_by in(select id from del_users);
create temp table del_goals on commit drop as
 select id from juntia_data.savings_goals
 where group_id in(select id from del_groups) or owner_user_id in(select id from del_users)
  or created_by in(select id from del_users) or updated_by in(select id from del_users);
create temp table del_entries on commit drop as
 select id from juntia_data.goal_ledger_entries
 where goal_id in(select id from del_goals) or transaction_id in(select id from del_transactions)
  or member_user_id in(select id from del_users) or created_by in(select id from del_users);
create temp table del_confirmations on commit drop as
 select id from juntia_data.goal_usage_confirmations
 where goal_id in(select id from del_goals) or transaction_id in(select id from del_transactions)
  or requested_by in(select id from del_users) or member_user_id in(select id from del_users) or resolved_by in(select id from del_users);
-- 006 (research R15, punto 2): los planes del alcance, sus etiquetas y los eventos clasificados para las personas.
create temp table del_outings on commit drop as
 select id from juntia_data.outings
 where group_id in(select id from del_groups) or owner_user_id in(select id from del_users)
  or created_by in(select id from del_users) or updated_by in(select id from del_users);
create temp table del_outing_tags on commit drop as
 select transaction_id from juntia_data.outing_transactions
 where outing_id in(select id from del_outings) or transaction_id in(select id from del_transactions)
  or tagged_by in(select id from del_users) or private_owner_user_id in(select id from del_users);
-- 007 (ADR-016 §13; research R14; F141-12): las cinco tablas de Recurrentes y la historia de estados de las metas. Las
-- columnas que nombran personas, incluidas las claves de `parts` (el reparto de una versión compartida).
create temp table del_rec_rules on commit drop as
 select id from juntia_data.recurring_rules
 where group_id in(select id from del_groups) or owner_user_id in(select id from del_users) or goal_id in(select id from del_goals)
  or created_by in(select id from del_users) or updated_by in(select id from del_users) or ended_by in(select id from del_users);
create temp table del_rec_versions on commit drop as
 select rule_id,version_no from juntia_data.recurring_rule_versions
 where rule_id in(select id from del_rec_rules) or created_by in(select id from del_users)
  or payer_user_id in(select id from del_users) or responsible_user_id in(select id from del_users)
  or parts ?| (select array_agg(id::text) from del_users);
create temp table del_rec_pauses on commit drop as
 select id from juntia_data.recurring_rule_pauses
 where rule_id in(select id from del_rec_rules) or created_by in(select id from del_users) or ended_by in(select id from del_users);
create temp table del_rec_occurrences on commit drop as
 select id from juntia_data.recurring_occurrences
 where rule_id in(select id from del_rec_rules) or created_by in(select id from del_users) or skipped_by in(select id from del_users)
  or cancelled_by in(select id from del_users) or unskipped_by in(select id from del_users);
create temp table del_rec_links on commit drop as
 select id from juntia_data.recurring_occurrence_links
 where occurrence_id in(select id from del_rec_occurrences) or transaction_id in(select id from del_transactions)
  or goal_entry_id in(select id from del_entries) or created_by in(select id from del_users);
-- goal_status_events no nombra a nadie: entra por su meta (goal_id).
create temp table del_goal_events on commit drop as
 select goal_id,goal_version from juntia_data.goal_status_events where goal_id in(select id from del_goals);
-- 007 · PR B (D4; research R14): el descarte del módulo de Inicio, una fila por persona y contexto. Solo nombra a su dueña.
create temp table del_home_dismissals on commit drop as
 select user_id,context from juntia_data.home_dismissals where user_id in(select id from del_users);
-- 007 · PR C (ADR-019 §10): los Atajos del alcance. La tabla nombra personas en cinco sitios, y todos entran: la dueña,
-- la autora, la última editora, el pagador y las claves de `parts` (el reparto por importe de uno de la pareja). Más
-- los de los grupos del alcance. `split_percents` no nombra a nadie.
create temp table del_capture_presets on commit drop as
 select id from juntia_data.capture_presets
 where group_id in(select id from del_groups) or owner_user_id in(select id from del_users)
  or created_by in(select id from del_users) or updated_by in(select id from del_users) or payer_user_id in(select id from del_users)
  or parts ?| (select array_agg(id::text) from del_users);
-- 008 · PR A (ADR-021 §7.3; inventory §2): las cinco tablas de la Distribución mensual. Las raíces de una persona o un
-- grupo del alcance y las que nombran a una persona del alcance (`created_by`, `updated_by`); las revisiones de esas
-- raíces y las escritas por una persona del alcance; y, por sus revisiones, asignaciones, marcas y cifras de lo común
-- (estas, también por `user_id`).
create temp table del_distributions on commit drop as
 select id from juntia_data.distributions
 where owner_user_id in(select id from del_users) or group_id in(select id from del_groups)
  or created_by in(select id from del_users) or updated_by in(select id from del_users);
create temp table del_distribution_revisions on commit drop as
 select id from juntia_data.distribution_revisions
 where distribution_id in(select id from del_distributions) or created_by in(select id from del_users);
-- Las asignaciones y las marcas entran solo por su revisión (`revision_id` en del_distribution_revisions); no nombran a
-- nadie. Las cifras, por su revisión o por su dueña.
create temp table del_distribution_figures on commit drop as
 select revision_id from juntia_data.distribution_shared_figures
 where revision_id in(select id from del_distribution_revisions) or user_id in(select id from del_users);
-- 009 (ADR-022 §11; plan R9; FR-091): las tres tablas de Créditos y deudas. Los créditos de una persona o un grupo del
-- alcance y los que nombran a una persona del alcance (`created_by`, `updated_by`): uno de Nosotros sigue la regla de
-- las metas de Nosotros (ADR-003 sigue sin salida de la pareja: con pareja activa el alcance ya es la pareja completa).
-- Los eventos de esos créditos y los escritos o anulados por una persona del alcance; la responsabilidad, por su crédito
-- o por su persona.
create temp table del_credits on commit drop as
 select id from juntia_data.credits
 where owner_user_id in(select id from del_users) or group_id in(select id from del_groups)
  or created_by in(select id from del_users) or updated_by in(select id from del_users);
create temp table del_credit_events on commit drop as
 select id from juntia_data.credit_events
 where credit_id in(select id from del_credits) or author_user_id in(select id from del_users) or voided_by in(select id from del_users);
create temp table del_credit_shares on commit drop as
 select credit_id,user_id from juntia_data.credit_shares
 where credit_id in(select id from del_credits) or user_id in(select id from del_users);
-- 010 (ADR-023 §9; plan R8; FR-091): las cuatro tablas de Patrimonio. Los elementos de una persona o un grupo del
-- alcance y los que nombran a una persona del alcance (`created_by`, `updated_by`): uno de Nosotros sigue la regla de
-- las metas y los créditos de Nosotros (ADR-003 sigue sin salida de la pareja: con pareja activa el alcance ya es la
-- pareja completa). Las fotos de esos elementos y las escritas o anuladas por una persona del alcance; la participación,
-- por su elemento o por su persona; los vínculos bien–crédito, por su elemento, por su crédito o por quien los creó.
create temp table del_nw_items on commit drop as
 select id from juntia_data.net_worth_items
 where owner_user_id in(select id from del_users) or group_id in(select id from del_groups)
  or created_by in(select id from del_users) or updated_by in(select id from del_users);
create temp table del_nw_snapshots on commit drop as
 select id from juntia_data.net_worth_snapshots
 where item_id in(select id from del_nw_items) or author_user_id in(select id from del_users) or voided_by in(select id from del_users);
create temp table del_nw_shares on commit drop as
 select item_id,user_id from juntia_data.net_worth_item_shares
 where item_id in(select id from del_nw_items) or user_id in(select id from del_users);
create temp table del_nw_links on commit drop as
 select credit_id from juntia_data.net_worth_credit_links
 where item_id in(select id from del_nw_items) or credit_id in(select id from del_credits) or created_by in(select id from del_users);
-- 011 (ADR-024 §6; plan R9; FR-096): las dos tablas de Flujo y liquidez. Los vínculos meta–cuenta de una meta o una cuenta
-- del alcance y los que nombran a una persona del alcance (`created_by`, `updated_by`); las declaraciones del gasto
-- esencial de una persona o un grupo del alcance y las que escribió una persona del alcance. Uno de Nosotros sigue la
-- regla de las metas de Nosotros (ADR-003 sigue sin salida de la pareja: con pareja activa el alcance ya es la pareja).
create temp table del_goal_links on commit drop as
 select goal_id from juntia_data.goal_account_links
 where goal_id in(select id from del_goals) or item_id in(select id from del_nw_items)
  or created_by in(select id from del_users) or updated_by in(select id from del_users);
create temp table del_essential on commit drop as
 select id from juntia_data.essential_expense_declarations
 where owner_user_id in(select id from del_users) or group_id in(select id from del_groups) or author_user_id in(select id from del_users);
-- 012 (ADR-025; FR-090): las cuatro tablas de Proyecciones. Los supuestos, las marcas y los escenarios de una persona o un
-- grupo del alcance y los que nombran a una persona del alcance; las marcas cuya recurrencia o bien sean del alcance; los
-- ajustes de esos escenarios y los escritos por una persona del alcance. Uno de Nosotros sigue la regla de las metas de
-- Nosotros (ADR-003 sigue sin salida de la pareja). Las marcas y los ajustes apuntan sin clave foránea.
create temp table del_proj_assumptions on commit drop as
 select id from juntia_data.projection_base_assumptions
 where owner_user_id in(select id from del_users) or group_id in(select id from del_groups) or author_user_id in(select id from del_users);
create temp table del_proj_marks on commit drop as
 select id from juntia_data.projection_asset_payment_marks
 where owner_user_id in(select id from del_users) or group_id in(select id from del_groups)
  or rule_id in(select id from del_rec_rules) or item_id in(select id from del_nw_items)
  or created_by in(select id from del_users) or updated_by in(select id from del_users);
create temp table del_proj_scenarios on commit drop as
 select id from juntia_data.projection_scenarios
 where owner_user_id in(select id from del_users) or group_id in(select id from del_groups)
  or created_by in(select id from del_users) or updated_by in(select id from del_users);
create temp table del_proj_adjustments on commit drop as
 select scenario_id,id from juntia_data.projection_adjustments
 where scenario_id in(select id from del_proj_scenarios) or created_by in(select id from del_users);
create temp table del_audit_classified on commit drop as
 select id from juntia_data.audit_events where visible_to_user_id in(select id from del_users);
-- Entidades que una auditoría puede nombrar por `entity_id` (transaction, settlement, group, invitation, budget, goal,
-- goal_entry, usage_request, outing, outing_tag y, desde la 007, regla, pausa, instancia y vínculo de Recurrentes y,
-- desde el PR C, el atajo: F87-1 se mantiene para su auditoría; desde la 008, la raíz de la distribución; desde la 009,
-- el crédito y su evento; desde la 010, el elemento de Patrimonio y su foto; desde la 012, los supuestos de la base, la
-- marca y el escenario).
create temp table del_entities on commit drop as
 select id from del_transactions union select id from del_settlements union select id from del_groups
 union select id from del_invitations union select id from del_budgets union select id from del_goals
 union select id from del_entries union select id from del_confirmations
 union select id from del_outings union select transaction_id from del_outing_tags
 union select id from del_rec_rules union select id from del_rec_pauses union select id from del_rec_occurrences union select id from del_rec_links
 union select id from del_capture_presets
 union select id from del_distributions
 union select id from del_credits union select id from del_credit_events
 union select id from del_nw_items union select id from del_nw_snapshots
 union select id from del_essential
 union select id from del_proj_assumptions union select id from del_proj_marks union select id from del_proj_scenarios;

-- Cierre del alcance (§3). Cada fila nombra la tabla y el id de la primera fila que lo rompe; nunca sus datos.
do $closure$
declare hit text;
begin
 select coalesce(
  -- Fuera → dentro.
  (select 'transactions '||t.id from juntia_data.transactions t where t.id not in(select id from del_transactions)
    and (t.moved_from_transaction_id in(select id from del_transactions) or t.moved_to_transaction_id in(select id from del_transactions)
     or t.restored_from_transaction_id in(select id from del_transactions)) limit 1),
  (select 'transaction_allocations '||a.transaction_id from juntia_data.transaction_allocations a
    where a.transaction_id not in(select id from del_transactions) and a.user_id in(select id from del_users) limit 1),
  (select 'group_members '||m.group_id from juntia_data.group_members m
    where m.group_id in(select id from del_groups) and m.user_id not in(select id from del_users) limit 1),
  (select 'group_invitations '||i.id from juntia_data.group_invitations i
    where i.id not in(select id from del_invitations) and i.replaced_by in(select id from del_invitations) limit 1),
  (select 'goal_ledger_entries '||e.id from juntia_data.goal_ledger_entries e where e.id not in(select id from del_entries)
    and (e.voids_entry_id in(select id from del_entries) or e.confirmation_id in(select id from del_confirmations)) limit 1),
  (select 'goal_usage_confirmations '||c.id from juntia_data.goal_usage_confirmations c
    where c.id not in(select id from del_confirmations) and c.usage_entry_id in(select id from del_entries) limit 1),
  (select 'goal_usage_allocations '||a.entry_id from juntia_data.goal_usage_allocations a
    where a.entry_id not in(select id from del_entries) and a.member_user_id in(select id from del_users) limit 1),
  (select 'budget_versions '||v.id from juntia_data.budget_versions v
    where v.budget_id not in(select id from del_budgets) and v.changed_by in(select id from del_users) limit 1),
  -- 006 (research R15, punto 4): una etiqueta de fuera que apunta a un plan o a un gasto del alcance, y un plan de fuera
  -- con etiquetas del alcance.
  (select 'outing_transactions '||ot.transaction_id from juntia_data.outing_transactions ot where ot.transaction_id not in(select transaction_id from del_outing_tags)
    and (ot.outing_id in(select id from del_outings) or ot.transaction_id in(select id from del_transactions)) limit 1),
  (select 'outings '||o.id from juntia_data.outings o where o.id not in(select id from del_outings)
    and exists(select 1 from juntia_data.outing_transactions ot where ot.outing_id=o.id and ot.transaction_id in(select transaction_id from del_outing_tags)) limit 1),
  -- F87-1 (revisión del PR #87): nunca se borra la auditoría de un actor externo al alcance. Si un actor de fuera dejó
  -- auditoría sobre una entidad del alcance, el procedimiento se detiene y la nombra, sin borrar nada.
  (select 'audit_events '||a.id from juntia_data.audit_events a where a.actor_user_id not in(select id from del_users)
    and (a.entity_id in(select id from del_entities) or a.visible_to_user_id in(select id from del_users)) limit 1),
  -- Dentro → fuera: una fila del alcance que cuelga de otra que no se borra. Una columna que admite NULL lleva su guarda
  -- `is not null`: con el conjunto vacío, `NULL not in (...)` es verdadero y marcaría como colgante una referencia que
  -- no existe (B2 de la 007: un vínculo de gasto de alguien sin asientos de metas; un aporte de alguien sin movimientos).
  (select 'transactions '||t.id from juntia_data.transactions t where t.id in(select id from del_transactions)
    and t.group_id is not null and t.group_id not in(select id from del_groups) limit 1),
  (select 'goal_ledger_entries '||e.id from juntia_data.goal_ledger_entries e where e.id in(select id from del_entries)
    and (e.goal_id not in(select id from del_goals) or (e.transaction_id is not null and e.transaction_id not in(select id from del_transactions))
     or (e.voids_entry_id is not null and e.voids_entry_id not in(select id from del_entries))) limit 1),
  (select 'goal_usage_confirmations '||c.id from juntia_data.goal_usage_confirmations c where c.id in(select id from del_confirmations)
    and (c.goal_id not in(select id from del_goals) or c.transaction_id not in(select id from del_transactions)) limit 1),
  (select 'savings_goals '||g.id from juntia_data.savings_goals g where g.id in(select id from del_goals)
    and g.group_id is not null and g.group_id not in(select id from del_groups) limit 1),
  (select 'budgets '||b.id from juntia_data.budgets b where b.id in(select id from del_budgets)
    and b.group_id is not null and b.group_id not in(select id from del_groups) limit 1),
  (select 'settlements '||s.id from juntia_data.settlements s where s.id in(select id from del_settlements)
    and s.group_id not in(select id from del_groups) limit 1),
  (select 'group_invitations '||i.id from juntia_data.group_invitations i where i.id in(select id from del_invitations)
    and i.group_id not in(select id from del_groups) limit 1),
  (select 'outings '||o.id from juntia_data.outings o where o.id in(select id from del_outings)
    and o.group_id is not null and o.group_id not in(select id from del_groups) limit 1),
  (select 'outing_transactions '||ot.transaction_id from juntia_data.outing_transactions ot where ot.transaction_id in(select transaction_id from del_outing_tags)
    and (ot.transaction_id not in(select id from del_transactions) or ot.outing_id not in(select id from del_outings)) limit 1),
  -- 007 (research R14): una fila de Recurrentes del alcance que cuelga de otra que no se borra. Fuera → dentro no ocurre:
  -- el alcance ya recoge todo lo que apunta a una regla, una instancia, un movimiento o un asiento de dentro.
  (select 'recurring_rules '||r.id from juntia_data.recurring_rules r where r.id in(select id from del_rec_rules)
    and ((r.group_id is not null and r.group_id not in(select id from del_groups)) or (r.goal_id is not null and r.goal_id not in(select id from del_goals))) limit 1),
  (select 'recurring_rule_versions '||v.rule_id from juntia_data.recurring_rule_versions v where (v.rule_id,v.version_no) in(select rule_id,version_no from del_rec_versions)
    and v.rule_id not in(select id from del_rec_rules) limit 1),
  (select 'recurring_rule_pauses '||p.id from juntia_data.recurring_rule_pauses p where p.id in(select id from del_rec_pauses)
    and p.rule_id not in(select id from del_rec_rules) limit 1),
  (select 'recurring_occurrences '||o.id from juntia_data.recurring_occurrences o where o.id in(select id from del_rec_occurrences)
    and o.rule_id not in(select id from del_rec_rules) limit 1),
  (select 'recurring_occurrence_links '||l.id from juntia_data.recurring_occurrence_links l where l.id in(select id from del_rec_links)
    and (l.occurrence_id not in(select id from del_rec_occurrences) or (l.transaction_id is not null and l.transaction_id not in(select id from del_transactions))
     or (l.goal_entry_id is not null and l.goal_entry_id not in(select id from del_entries))) limit 1),
  -- 007 · PR C (ADR-019 §10): un atajo del alcance de un grupo de FUERA del alcance (el caso de recurring_rules y de
  -- outings). Un atajo de otra pareja que nombre a una persona del alcance como pagadora o en su reparto no se borra
  -- en silencio: se detiene. Con una pareja activa el alcance ya es la pareja completa; solo aparece con datos incoherentes.
  (select 'capture_presets '||p.id from juntia_data.capture_presets p where p.id in(select id from del_capture_presets)
    and p.group_id is not null and p.group_id not in(select id from del_groups) limit 1),
  -- 008 · PR A (ADR-021 §7.3; inventory §2): la distribución. Con una pareja activa el alcance ya es la pareja completa;
  -- estos casos solo aparecen con datos incoherentes. Dentro → fuera: una raíz del alcance de una persona o un grupo de
  -- fuera; una revisión del alcance de una raíz de fuera (la de Nosotros de otro grupo escrita por alguien del alcance);
  -- una asignación o una marca del alcance sobre una meta de fuera; una cifra del alcance con `group_id` de fuera o cuya
  -- revisión no se borra. Fuera → dentro: una asignación o una marca de fuera sobre una meta del alcance. Las de las
  -- hijas se nombran por su `revision_id`.
  (select 'distributions '||d.id from juntia_data.distributions d where d.id in(select id from del_distributions)
    and ((d.owner_user_id is not null and d.owner_user_id not in(select id from del_users))
     or (d.group_id is not null and d.group_id not in(select id from del_groups))) limit 1),
  (select 'distribution_revisions '||r.id from juntia_data.distribution_revisions r where r.id in(select id from del_distribution_revisions)
    and r.distribution_id not in(select id from del_distributions) limit 1),
  (select 'distribution_allocations '||a.revision_id from juntia_data.distribution_allocations a
    where a.goal_id is not null and ((a.revision_id in(select id from del_distribution_revisions) and a.goal_id not in(select id from del_goals))
     or (a.revision_id not in(select id from del_distribution_revisions) and a.goal_id in(select id from del_goals))) limit 1),
  (select 'distribution_provision_marks '||m.revision_id from juntia_data.distribution_provision_marks m
    where (m.revision_id in(select id from del_distribution_revisions) and m.goal_id not in(select id from del_goals))
     or (m.revision_id not in(select id from del_distribution_revisions) and m.goal_id in(select id from del_goals)) limit 1),
  (select 'distribution_shared_figures '||f.revision_id from juntia_data.distribution_shared_figures f where f.revision_id in(select revision_id from del_distribution_figures)
    and ((f.group_id is not null and f.group_id not in(select id from del_groups)) or f.revision_id not in(select id from del_distribution_revisions)) limit 1),
  -- 009 (ADR-022 §11): los créditos. Dentro → fuera: un crédito del alcance de una persona o un grupo de fuera, o
  -- vinculado a una recurrencia que no se borra; un evento o una responsabilidad del alcance de un crédito de fuera.
  -- Fuera → dentro: un crédito de fuera vinculado a una recurrencia del alcance. Con datos coherentes no aparecen.
  (select 'credits '||c.id from juntia_data.credits c where c.id in(select id from del_credits)
    and ((c.owner_user_id is not null and c.owner_user_id not in(select id from del_users))
     or (c.group_id is not null and c.group_id not in(select id from del_groups))
     or (c.recurring_rule_id is not null and c.recurring_rule_id not in(select id from del_rec_rules))) limit 1),
  (select 'credits '||c.id from juntia_data.credits c where c.id not in(select id from del_credits)
    and c.recurring_rule_id in(select id from del_rec_rules) limit 1),
  (select 'credit_events '||e.id from juntia_data.credit_events e where e.id in(select id from del_credit_events)
    and e.credit_id not in(select id from del_credits) limit 1),
  (select 'credit_shares '||s.credit_id from juntia_data.credit_shares s where (s.credit_id,s.user_id) in(select credit_id,user_id from del_credit_shares)
    and s.credit_id not in(select id from del_credits) limit 1),
  -- 010 (ADR-023 §9): Patrimonio. Dentro → fuera: un elemento del alcance de una persona o un grupo de fuera; una foto, una
  -- participación o un vínculo del alcance de un elemento de fuera; un vínculo del alcance de un crédito de fuera; una foto
  -- del alcance que confirma una de fuera (`confirms_snapshot_id`). Fuera → dentro: una foto de fuera que confirma una del
  -- alcance, o un vínculo de fuera de un elemento o un crédito del alcance. Con datos coherentes no aparecen: las fotos de
  -- un elemento entran todas juntas y una foto solo confirma otra del mismo elemento.
  (select 'net_worth_items '||i.id from juntia_data.net_worth_items i where i.id in(select id from del_nw_items)
    and ((i.owner_user_id is not null and i.owner_user_id not in(select id from del_users))
     or (i.group_id is not null and i.group_id not in(select id from del_groups))) limit 1),
  (select 'net_worth_snapshots '||s.id from juntia_data.net_worth_snapshots s where s.id in(select id from del_nw_snapshots)
    and (s.item_id not in(select id from del_nw_items)
     or (s.confirms_snapshot_id is not null and s.confirms_snapshot_id not in(select id from del_nw_snapshots))) limit 1),
  (select 'net_worth_snapshots '||s.id from juntia_data.net_worth_snapshots s where s.id not in(select id from del_nw_snapshots)
    and s.confirms_snapshot_id in(select id from del_nw_snapshots) limit 1),
  (select 'net_worth_item_shares '||s.item_id from juntia_data.net_worth_item_shares s where (s.item_id,s.user_id) in(select item_id,user_id from del_nw_shares)
    and s.item_id not in(select id from del_nw_items) limit 1),
  (select 'net_worth_credit_links '||l.credit_id from juntia_data.net_worth_credit_links l where l.credit_id in(select credit_id from del_nw_links)
    and (l.item_id not in(select id from del_nw_items) or l.credit_id not in(select id from del_credits)) limit 1),
  -- 011 (ADR-024 §6): Flujo. Dentro → fuera: un vínculo del alcance de una meta de fuera, o con una cuenta de fuera; una
  -- declaración del alcance de una persona o un grupo de fuera. Con datos coherentes no aparecen: la meta y la cuenta de un
  -- vínculo son del mismo contexto, y una declaración de Yo la escribe su dueña.
  (select 'goal_account_links '||l.goal_id from juntia_data.goal_account_links l where l.goal_id in(select goal_id from del_goal_links)
    and (l.goal_id not in(select id from del_goals) or (l.item_id is not null and l.item_id not in(select id from del_nw_items))) limit 1),
  (select 'essential_expense_declarations '||d.id from juntia_data.essential_expense_declarations d where d.id in(select id from del_essential)
    and ((d.owner_user_id is not null and d.owner_user_id not in(select id from del_users))
     or (d.group_id is not null and d.group_id not in(select id from del_groups))) limit 1),
  -- 012: Proyecciones. Dentro → fuera: un supuesto, una marca o un escenario del alcance de una persona o un grupo de
  -- fuera; un ajuste del alcance de un escenario de fuera. Con datos coherentes no aparecen.
  (select 'projection_base_assumptions '||x.id from juntia_data.projection_base_assumptions x where x.id in(select id from del_proj_assumptions)
    and ((x.owner_user_id is not null and x.owner_user_id not in(select id from del_users))
     or (x.group_id is not null and x.group_id not in(select id from del_groups))) limit 1),
  (select 'projection_asset_payment_marks '||x.id from juntia_data.projection_asset_payment_marks x where x.id in(select id from del_proj_marks)
    and ((x.owner_user_id is not null and x.owner_user_id not in(select id from del_users))
     or (x.group_id is not null and x.group_id not in(select id from del_groups))) limit 1),
  (select 'projection_scenarios '||x.id from juntia_data.projection_scenarios x where x.id in(select id from del_proj_scenarios)
    and ((x.owner_user_id is not null and x.owner_user_id not in(select id from del_users))
     or (x.group_id is not null and x.group_id not in(select id from del_groups))) limit 1),
  (select 'projection_adjustments '||x.id from juntia_data.projection_adjustments x where (x.scenario_id,x.id) in(select scenario_id,id from del_proj_adjustments)
    and x.scenario_id not in(select id from del_proj_scenarios) limit 1)
 ) into hit;
 if hit is not null then raise exception 'ACCOUNT_DELETION_CLOSURE: %', hit; end if;
end $closure$;

-- Recuento del alcance por tabla, en el orden del borrado. Solo números (evidencia: §3, «En la evidencia»).
create temp view del_counts as select jsonb_build_object(
 'projection_adjustments',(select count(*) from juntia_data.projection_adjustments where (scenario_id,id) in(select scenario_id,id from del_proj_adjustments)),
 'projection_scenarios',(select count(*) from juntia_data.projection_scenarios where id in(select id from del_proj_scenarios)),
 'projection_asset_payment_marks',(select count(*) from juntia_data.projection_asset_payment_marks where id in(select id from del_proj_marks)),
 'projection_base_assumptions',(select count(*) from juntia_data.projection_base_assumptions where id in(select id from del_proj_assumptions)),
 'goal_account_links',(select count(*) from juntia_data.goal_account_links where goal_id in(select goal_id from del_goal_links)),
 'essential_expense_declarations',(select count(*) from juntia_data.essential_expense_declarations where id in(select id from del_essential)),
 'net_worth_credit_links',(select count(*) from juntia_data.net_worth_credit_links where credit_id in(select credit_id from del_nw_links)),
 'net_worth_item_shares',(select count(*) from juntia_data.net_worth_item_shares where (item_id,user_id) in(select item_id,user_id from del_nw_shares)),
 'net_worth_snapshots',(select count(*) from juntia_data.net_worth_snapshots where id in(select id from del_nw_snapshots)),
 'net_worth_items',(select count(*) from juntia_data.net_worth_items where id in(select id from del_nw_items)),
 'credit_shares',(select count(*) from juntia_data.credit_shares where (credit_id,user_id) in(select credit_id,user_id from del_credit_shares)),
 'credit_events',(select count(*) from juntia_data.credit_events where id in(select id from del_credit_events)),
 'credits',(select count(*) from juntia_data.credits where id in(select id from del_credits)),
 'distribution_allocations',(select count(*) from juntia_data.distribution_allocations where revision_id in(select id from del_distribution_revisions)),
 'distribution_provision_marks',(select count(*) from juntia_data.distribution_provision_marks where revision_id in(select id from del_distribution_revisions)),
 'distribution_shared_figures',(select count(*) from juntia_data.distribution_shared_figures where revision_id in(select revision_id from del_distribution_figures)),
 'distribution_revisions',(select count(*) from juntia_data.distribution_revisions where id in(select id from del_distribution_revisions)),
 'distributions',(select count(*) from juntia_data.distributions where id in(select id from del_distributions)),
 'recurring_occurrence_links',(select count(*) from juntia_data.recurring_occurrence_links where id in(select id from del_rec_links)),
 'recurring_occurrences',(select count(*) from juntia_data.recurring_occurrences where id in(select id from del_rec_occurrences)),
 'recurring_rule_pauses',(select count(*) from juntia_data.recurring_rule_pauses where id in(select id from del_rec_pauses)),
 'recurring_rule_versions',(select count(*) from juntia_data.recurring_rule_versions where (rule_id,version_no) in(select rule_id,version_no from del_rec_versions)),
 'recurring_rules',(select count(*) from juntia_data.recurring_rules where id in(select id from del_rec_rules)),
 'goal_status_events',(select count(*) from juntia_data.goal_status_events where (goal_id,goal_version) in(select goal_id,goal_version from del_goal_events)),
 'outing_transactions',(select count(*) from juntia_data.outing_transactions where transaction_id in(select transaction_id from del_outing_tags)),
 'outings',(select count(*) from juntia_data.outings where id in(select id from del_outings)),
 'capture_presets',(select count(*) from juntia_data.capture_presets where id in(select id from del_capture_presets)),
 'goal_usage_confirmations',(select count(*) from juntia_data.goal_usage_confirmations where id in(select id from del_confirmations)),
 'goal_usage_allocations',(select count(*) from juntia_data.goal_usage_allocations where entry_id in(select id from del_entries)),
 'goal_ledger_entries',(select count(*) from juntia_data.goal_ledger_entries where id in(select id from del_entries)),
 'savings_goals',(select count(*) from juntia_data.savings_goals where id in(select id from del_goals)),
 'budget_versions',(select count(*) from juntia_data.budget_versions where budget_id in(select id from del_budgets)),
 'budgets',(select count(*) from juntia_data.budgets where id in(select id from del_budgets)),
 'transaction_allocations',(select count(*) from juntia_data.transaction_allocations where transaction_id in(select id from del_transactions)),
 'transactions',(select count(*) from juntia_data.transactions where id in(select id from del_transactions)),
 'settlements',(select count(*) from juntia_data.settlements where id in(select id from del_settlements)),
 'group_invitations',(select count(*) from juntia_data.group_invitations where id in(select id from del_invitations)),
 'group_members',(select count(*) from juntia_data.group_members where group_id in(select id from del_groups)),
 'groups',(select count(*) from juntia_data.groups where id in(select id from del_groups)),
 'home_dismissals',(select count(*) from juntia_data.home_dismissals where (user_id,context) in(select user_id,context from del_home_dismissals)),
 'idempotency_records',(select count(*) from juntia_data.idempotency_records where actor_user_id in(select id from del_users)),
 'audit_events',(select count(*) from juntia_data.audit_events where actor_user_id in(select id from del_users) or id in(select id from del_audit_classified)),
 'profiles',(select count(*) from juntia_data.profiles where user_id in(select id from del_users)),
 'signup_allowlist',(select count(*) from juntia_data.signup_allowlist where email in(select lower(email) from auth.users where id in(select id from del_users)))
) as counts;

-- F87-10 (revisión del PR #87): los IDENTIFICADORES del alcance por tabla, no solo sus recuentos. La clave de cada fila es
-- su clave primaria; en `signup_allowlist`, la huella del correo y nunca el correo. Solo identificadores, sin datos.
create temp view del_ids as select jsonb_build_object(
 'projection_adjustments',(select coalesce(jsonb_agg(scenario_id||':'||id order by scenario_id||':'||id),'[]') from juntia_data.projection_adjustments where (scenario_id,id) in(select scenario_id,id from del_proj_adjustments)),
 'projection_scenarios',(select coalesce(jsonb_agg(id::text order by id::text),'[]') from juntia_data.projection_scenarios where id in(select id from del_proj_scenarios)),
 'projection_asset_payment_marks',(select coalesce(jsonb_agg(id::text order by id::text),'[]') from juntia_data.projection_asset_payment_marks where id in(select id from del_proj_marks)),
 'projection_base_assumptions',(select coalesce(jsonb_agg(id::text order by id::text),'[]') from juntia_data.projection_base_assumptions where id in(select id from del_proj_assumptions)),
 'goal_account_links',(select coalesce(jsonb_agg(goal_id::text order by goal_id::text),'[]') from juntia_data.goal_account_links where goal_id in(select goal_id from del_goal_links)),
 'essential_expense_declarations',(select coalesce(jsonb_agg(id::text order by id::text),'[]') from juntia_data.essential_expense_declarations where id in(select id from del_essential)),
 'net_worth_credit_links',(select coalesce(jsonb_agg(credit_id::text order by credit_id::text),'[]') from juntia_data.net_worth_credit_links where credit_id in(select credit_id from del_nw_links)),
 'net_worth_item_shares',(select coalesce(jsonb_agg(item_id||':'||user_id order by item_id||':'||user_id),'[]') from juntia_data.net_worth_item_shares where (item_id,user_id) in(select item_id,user_id from del_nw_shares)),
 'net_worth_snapshots',(select coalesce(jsonb_agg(id::text order by id::text),'[]') from juntia_data.net_worth_snapshots where id in(select id from del_nw_snapshots)),
 'net_worth_items',(select coalesce(jsonb_agg(id::text order by id::text),'[]') from juntia_data.net_worth_items where id in(select id from del_nw_items)),
 'credit_shares',(select coalesce(jsonb_agg(credit_id||':'||user_id order by credit_id||':'||user_id),'[]') from juntia_data.credit_shares where (credit_id,user_id) in(select credit_id,user_id from del_credit_shares)),
 'credit_events',(select coalesce(jsonb_agg(id::text order by id::text),'[]') from juntia_data.credit_events where id in(select id from del_credit_events)),
 'credits',(select coalesce(jsonb_agg(id::text order by id::text),'[]') from juntia_data.credits where id in(select id from del_credits)),
 'distribution_allocations',(select coalesce(jsonb_agg(revision_id||':'||destination||':'||coalesce(goal_id::text,'') order by revision_id||':'||destination||':'||coalesce(goal_id::text,'')),'[]') from juntia_data.distribution_allocations where revision_id in(select id from del_distribution_revisions)),
 'distribution_provision_marks',(select coalesce(jsonb_agg(revision_id||':'||goal_id order by revision_id||':'||goal_id),'[]') from juntia_data.distribution_provision_marks where revision_id in(select id from del_distribution_revisions)),
 'distribution_shared_figures',(select coalesce(jsonb_agg(revision_id::text order by revision_id::text),'[]') from juntia_data.distribution_shared_figures where revision_id in(select revision_id from del_distribution_figures)),
 'distribution_revisions',(select coalesce(jsonb_agg(id::text order by id::text),'[]') from juntia_data.distribution_revisions where id in(select id from del_distribution_revisions)),
 'distributions',(select coalesce(jsonb_agg(id::text order by id::text),'[]') from juntia_data.distributions where id in(select id from del_distributions)),
 'recurring_occurrence_links',(select coalesce(jsonb_agg(id::text order by id::text),'[]') from juntia_data.recurring_occurrence_links where id in(select id from del_rec_links)),
 'recurring_occurrences',(select coalesce(jsonb_agg(id::text order by id::text),'[]') from juntia_data.recurring_occurrences where id in(select id from del_rec_occurrences)),
 'recurring_rule_pauses',(select coalesce(jsonb_agg(id::text order by id::text),'[]') from juntia_data.recurring_rule_pauses where id in(select id from del_rec_pauses)),
 'recurring_rule_versions',(select coalesce(jsonb_agg(rule_id||':'||version_no order by rule_id||':'||version_no),'[]') from juntia_data.recurring_rule_versions where (rule_id,version_no) in(select rule_id,version_no from del_rec_versions)),
 'recurring_rules',(select coalesce(jsonb_agg(id::text order by id::text),'[]') from juntia_data.recurring_rules where id in(select id from del_rec_rules)),
 'goal_status_events',(select coalesce(jsonb_agg(goal_id||':'||goal_version order by goal_id||':'||goal_version),'[]') from juntia_data.goal_status_events where (goal_id,goal_version) in(select goal_id,goal_version from del_goal_events)),
 'outing_transactions',(select coalesce(jsonb_agg(transaction_id||':'||outing_id order by transaction_id||':'||outing_id),'[]') from juntia_data.outing_transactions where transaction_id in(select transaction_id from del_outing_tags)),
 'outings',(select coalesce(jsonb_agg(id::text order by id::text),'[]') from juntia_data.outings where id in(select id from del_outings)),
 'capture_presets',(select coalesce(jsonb_agg(id::text order by id::text),'[]') from juntia_data.capture_presets where id in(select id from del_capture_presets)),
 'goal_usage_confirmations',(select coalesce(jsonb_agg(id::text order by id::text),'[]') from juntia_data.goal_usage_confirmations where id in(select id from del_confirmations)),
 'goal_usage_allocations',(select coalesce(jsonb_agg(entry_id||':'||member_user_id order by entry_id||':'||member_user_id),'[]') from juntia_data.goal_usage_allocations where entry_id in(select id from del_entries)),
 'goal_ledger_entries',(select coalesce(jsonb_agg(id::text order by id::text),'[]') from juntia_data.goal_ledger_entries where id in(select id from del_entries)),
 'savings_goals',(select coalesce(jsonb_agg(id::text order by id::text),'[]') from juntia_data.savings_goals where id in(select id from del_goals)),
 'budget_versions',(select coalesce(jsonb_agg(id::text order by id::text),'[]') from juntia_data.budget_versions where budget_id in(select id from del_budgets)),
 'budgets',(select coalesce(jsonb_agg(id::text order by id::text),'[]') from juntia_data.budgets where id in(select id from del_budgets)),
 'transaction_allocations',(select coalesce(jsonb_agg(transaction_id||':'||user_id order by transaction_id||':'||user_id),'[]') from juntia_data.transaction_allocations where transaction_id in(select id from del_transactions)),
 'transactions',(select coalesce(jsonb_agg(id::text order by id::text),'[]') from juntia_data.transactions where id in(select id from del_transactions)),
 'settlements',(select coalesce(jsonb_agg(id::text order by id::text),'[]') from juntia_data.settlements where id in(select id from del_settlements)),
 'group_invitations',(select coalesce(jsonb_agg(id::text order by id::text),'[]') from juntia_data.group_invitations where id in(select id from del_invitations)),
 'group_members',(select coalesce(jsonb_agg(group_id||':'||user_id order by group_id||':'||user_id),'[]') from juntia_data.group_members where group_id in(select id from del_groups)),
 'groups',(select coalesce(jsonb_agg(id::text order by id::text),'[]') from juntia_data.groups where id in(select id from del_groups)),
 'home_dismissals',(select coalesce(jsonb_agg(user_id||':'||context order by user_id||':'||context),'[]') from juntia_data.home_dismissals where (user_id,context) in(select user_id,context from del_home_dismissals)),
 'idempotency_records',(select coalesce(jsonb_agg(actor_user_id||':'||action||':'||idempotency_key order by actor_user_id||':'||action||':'||idempotency_key),'[]') from juntia_data.idempotency_records where actor_user_id in(select id from del_users)),
 'audit_events',(select coalesce(jsonb_agg(id::text order by id::text),'[]') from juntia_data.audit_events where actor_user_id in(select id from del_users) or id in(select id from del_audit_classified)),
 'profiles',(select coalesce(jsonb_agg(user_id::text order by user_id::text),'[]') from juntia_data.profiles where user_id in(select id from del_users)),
 'signup_allowlist',(select coalesce(jsonb_agg(md5(email) order by md5(email)),'[]') from juntia_data.signup_allowlist where email in(select lower(email) from auth.users where id in(select id from del_users)))
) as ids;
