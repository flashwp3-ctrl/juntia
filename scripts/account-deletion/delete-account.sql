-- 005 · contracts/account-deletion.md §4, fase 1 (D2, opción a; F85-1). Borra los datos del alcance en UNA transacción:
--   psql -X -1 -v ON_ERROR_STOP=1 -v users='{…}' -v group_id=… -f delete-account.sql
-- como dueño de las tablas. Cualquier error revierte todo: el `update`, los `delete` y la suspensión de los triggers.
-- No usa `truncate`, así que los `*_no_truncate` no se tocan. Lo lanza `run.mjs`; nunca se ejecuta a mano.
--
-- Triggers suspendidos por nombre (contrato §1): los de solo inserción y el guardia de liquidaciones. El trigger de
-- restricción diferido `allocations_check_sum` NO se suspende: con el gasto borrado en la misma transacción, la función
-- no encuentra el movimiento y no comprueba nada. Lo demuestra el caso 1 de tests/integration/account-deletion.test.ts
-- (T042, N1).

-- 0. Bloqueos (gate del PR #87, run 44384613716: «deadlock detected» con escrituras concurrentes). Antes de leer nada, la
--    transacción toma TODAS las tablas que toca en un orden fijo y con un tope de espera: o los consigue todos, o falla
--    limpio por `lock_timeout` y revierte, sin haber cambiado nada. `run.mjs` lo informa como error recuperable y el
--    estado sigue en `locked`: `--resume` reintenta. Mientras dura la transacción, estas tablas no admiten otras lecturas
--    ni escrituras (segundos, en un procedimiento manual).
set local lock_timeout = :'lock_timeout';
lock table juntia_data.projection_adjustments, juntia_data.projection_scenarios, juntia_data.projection_asset_payment_marks,
  juntia_data.projection_base_assumptions, juntia_data.goal_account_links, juntia_data.essential_expense_declarations, juntia_data.net_worth_credit_links, juntia_data.net_worth_item_shares, juntia_data.net_worth_snapshots, juntia_data.net_worth_items,
  juntia_data.credit_shares, juntia_data.credit_events, juntia_data.credits, juntia_data.distribution_allocations, juntia_data.distribution_provision_marks, juntia_data.distribution_shared_figures,
  juntia_data.distribution_revisions, juntia_data.distributions, juntia_data.recurring_occurrence_links, juntia_data.recurring_occurrences, juntia_data.recurring_rule_pauses,
  juntia_data.recurring_rule_versions, juntia_data.recurring_rules, juntia_data.goal_status_events, juntia_data.goal_usage_confirmations, juntia_data.goal_usage_allocations, juntia_data.goal_ledger_entries,
  juntia_data.savings_goals, juntia_data.budget_versions, juntia_data.budgets, juntia_data.outing_transactions,
  juntia_data.outings, juntia_data.capture_presets, juntia_data.transaction_allocations,
  juntia_data.transactions, juntia_data.settlements, juntia_data.group_invitations, juntia_data.group_members,
  juntia_data.groups, juntia_data.home_dismissals, juntia_data.idempotency_records, juntia_data.audit_events, juntia_data.profiles,
  juntia_data.signup_allowlist in access exclusive mode;

-- 1. Alcance, cierre y recuento previo.
\ir scope.sql
select 'COUNTS_BEFORE '||counts::text from del_counts;

-- 2. Suspensión de los triggers que rechazan `update` o `delete`. 007 (ADR-016 C1; research R2): ninguno de las seis tablas
--    nuevas se suspende. Sus guardias dejan borrar al dueño de las tablas, que es quien corre este script, y la regla
--    raíz se borra después de sus hijas. 008 (ADR-021 §2.6 y `[V]` 6): tampoco ninguno de las cinco tablas de la
--    distribución; `distributions_guard` y los `distribution_*_insert_only` exceptúan al dueño de la tabla. 009 (ADR-022
--    §11): tampoco los de los créditos; `credits_guard`, `credit_events_guard` y `credit_shares_guard` exceptúan al dueño.
--    010 (ADR-023 §9; plan R8): tampoco los de Patrimonio; los cuatro guardias y el chequeo del vínculo exceptúan al dueño.
--    011 (ADR-024 §6; plan R9): tampoco los de Flujo; el guardián del vínculo y el del gasto esencial exceptúan al dueño.
--    012 (ADR-025): tampoco los de Proyecciones; sus tres guardianes exceptúan al dueño.
alter table juntia_data.audit_events disable trigger audit_events_append_only;
alter table juntia_data.budget_versions disable trigger budget_versions_append_only;
alter table juntia_data.goal_ledger_entries disable trigger goal_ledger_append_only;
alter table juntia_data.goal_usage_allocations disable trigger goal_allocations_append_only;
alter table juntia_data.settlements disable trigger settlements_guard;
-- 006 (research R15, punto 6): sin usuario en la petición, la auditoría de la cascada falla; y el bloqueo del plan
-- cerrado rechazaría borrar sus etiquetas.
alter table juntia_data.outing_transactions disable trigger outing_tags_cascade_audit;
alter table juntia_data.outing_transactions disable trigger outing_tags_closed_guard;

-- 3. Rompe el ciclo ledger ↔ solicitud (F85-1): `confirmation_id` admite NULL; `usage_entry_id` no, en una aprobada.
update juntia_data.goal_ledger_entries set confirmation_id=null
 where id in(select id from del_entries) and confirmation_id is not null;

-- 4. Borrado en orden de dependencias.
-- 012 (ADR-025): ajustes → escenarios → marcas y supuestos, antes que los grupos y las personas a los que apuntan.
delete from juntia_data.projection_adjustments where (scenario_id,id) in(select scenario_id,id from del_proj_adjustments);
delete from juntia_data.projection_scenarios where id in(select id from del_proj_scenarios);
delete from juntia_data.projection_asset_payment_marks where id in(select id from del_proj_marks);
delete from juntia_data.projection_base_assumptions where id in(select id from del_proj_assumptions);
-- 011 (ADR-024 §6; plan R9): los vínculos meta–cuenta y las declaraciones del gasto esencial, antes que las cuentas de
-- Patrimonio, las metas, los grupos y las personas a los que apuntan.
delete from juntia_data.goal_account_links where goal_id in(select goal_id from del_goal_links);
delete from juntia_data.essential_expense_declarations where id in(select id from del_essential);
-- 010 (ADR-023 §9; plan R8): vínculos → participación → fotos → elementos, antes que los créditos (el vínculo apunta al
-- crédito), los grupos y las personas. Las fotos del alcance salen en UNA sola sentencia: `confirms_snapshot_id` es
-- `on delete restrict`, y la restricción se comprueba al final de la sentencia, cuando la foto que confirma ya no
-- está; el cierre de scope.sql garantiza que ninguna foto de fuera confirma una de dentro. El trigger diferido de la
-- participación solo mira inserciones y cambios.
delete from juntia_data.net_worth_credit_links where credit_id in(select credit_id from del_nw_links);
delete from juntia_data.net_worth_item_shares where (item_id,user_id) in(select item_id,user_id from del_nw_shares);
delete from juntia_data.net_worth_snapshots where id in(select id from del_nw_snapshots);
delete from juntia_data.net_worth_items where id in(select id from del_nw_items);
-- 009 (ADR-022 §11): responsabilidad y eventos → créditos, antes de las reglas de Recurrentes (el vínculo), los grupos y
-- las personas a los que apuntan. El trigger diferido de la responsabilidad solo mira inserciones y cambios.
delete from juntia_data.credit_shares where (credit_id,user_id) in(select credit_id,user_id from del_credit_shares);
delete from juntia_data.credit_events where id in(select id from del_credit_events);
delete from juntia_data.credits where id in(select id from del_credits);
-- 008 (ADR-021 §7.3): asignaciones, marcas y cifras → revisiones → raíz, antes que las metas, los miembros (la cifra
-- apunta a group_members), los grupos y las personas a los que apuntan.
delete from juntia_data.distribution_allocations where revision_id in(select id from del_distribution_revisions);
delete from juntia_data.distribution_provision_marks where revision_id in(select id from del_distribution_revisions);
delete from juntia_data.distribution_shared_figures where revision_id in(select revision_id from del_distribution_figures);
delete from juntia_data.distribution_revisions where id in(select id from del_distribution_revisions);
delete from juntia_data.distributions where id in(select id from del_distributions);
-- 007: vínculos → instancias → pausas → versiones → reglas, antes de los movimientos, los asientos, las metas y los
-- grupos a los que apuntan; la historia de estados, antes que sus metas.
delete from juntia_data.recurring_occurrence_links where id in(select id from del_rec_links);
delete from juntia_data.recurring_occurrences where id in(select id from del_rec_occurrences);
delete from juntia_data.recurring_rule_pauses where id in(select id from del_rec_pauses);
delete from juntia_data.recurring_rule_versions where (rule_id,version_no) in(select rule_id,version_no from del_rec_versions);
delete from juntia_data.recurring_rules where id in(select id from del_rec_rules);
delete from juntia_data.goal_status_events where (goal_id,goal_version) in(select goal_id,goal_version from del_goal_events);
delete from juntia_data.goal_usage_confirmations where id in(select id from del_confirmations);
delete from juntia_data.goal_usage_allocations where entry_id in(select id from del_entries);
delete from juntia_data.goal_ledger_entries where id in(select id from del_entries) and kind='void';
delete from juntia_data.goal_ledger_entries where id in(select id from del_entries);
delete from juntia_data.savings_goals where id in(select id from del_goals);
delete from juntia_data.budget_versions where budget_id in(select id from del_budgets);
delete from juntia_data.budgets where id in(select id from del_budgets);
delete from juntia_data.outing_transactions where transaction_id in(select transaction_id from del_outing_tags);
delete from juntia_data.outings where id in(select id from del_outings);
-- 007 · PR C (ADR-019 §10): los Atajos, antes de los grupos y de las personas que referencian. Sin triggers; su
-- auditoría sale con la de las personas (actor o visible_to_user_id), y la de un actor externo ya detuvo el cierre.
delete from juntia_data.capture_presets where id in(select id from del_capture_presets);
delete from juntia_data.transaction_allocations where transaction_id in(select id from del_transactions);
delete from juntia_data.transactions where id in(select id from del_transactions);
delete from juntia_data.settlements where id in(select id from del_settlements);
delete from juntia_data.group_invitations where id in(select id from del_invitations);
delete from juntia_data.group_members where group_id in(select id from del_groups);
delete from juntia_data.groups where id in(select id from del_groups);
-- 007 · PR B (D4): el descarte del módulo de Inicio. Sin triggers; no depende de nada del alcance salvo de la persona.
delete from juntia_data.home_dismissals where (user_id,context) in(select user_id,context from del_home_dismissals);
delete from juntia_data.idempotency_records where actor_user_id in(select id from del_users);
-- F87-1: solo la auditoría de los actores del alcance. La de un actor externo sobre una entidad del alcance detiene el
-- procedimiento antes (cierre de scope.sql), así que aquí nunca se borra.
-- 006: también los eventos clasificados para las personas (visible_to_user_id); un actor externo ya detuvo el cierre.
delete from juntia_data.audit_events where actor_user_id in(select id from del_users) or id in(select id from del_audit_classified);
-- «Categorías propias»: el esquema no tiene categorías por persona (`categories` es el catálogo común), no hay nada que borrar.
delete from juntia_data.profiles where user_id in(select id from del_users);
delete from juntia_data.signup_allowlist where email in(select lower(email) from auth.users where id in(select id from del_users));

-- 5. Reactivación.
alter table juntia_data.audit_events enable trigger audit_events_append_only;
alter table juntia_data.budget_versions enable trigger budget_versions_append_only;
alter table juntia_data.goal_ledger_entries enable trigger goal_ledger_append_only;
alter table juntia_data.goal_usage_allocations enable trigger goal_allocations_append_only;
alter table juntia_data.settlements enable trigger settlements_guard;
alter table juntia_data.outing_transactions enable trigger outing_tags_cascade_audit;
alter table juntia_data.outing_transactions enable trigger outing_tags_closed_guard;

-- 6. Las claves y los triggers diferidos se comprueban aquí, dentro de la transacción, y no en el commit.
set constraints all immediate;

-- 7. Ninguna fila de `juntia_data` nombra a las personas.
do $leftovers$
declare hit text;
begin
 select coalesce(
  (select 'profiles' from juntia_data.profiles where user_id in(select id from del_users) limit 1),
  (select 'transactions' from juntia_data.transactions where created_by in(select id from del_users) or owner_user_id in(select id from del_users)
    or payer_user_id in(select id from del_users) or updated_by in(select id from del_users) or voided_by in(select id from del_users) limit 1),
  (select 'transaction_allocations' from juntia_data.transaction_allocations where user_id in(select id from del_users) limit 1),
  (select 'settlements' from juntia_data.settlements where from_user_id in(select id from del_users) or to_user_id in(select id from del_users)
    or created_by in(select id from del_users) or voided_by in(select id from del_users) limit 1),
  (select 'groups' from juntia_data.groups where owner_user_id in(select id from del_users) or id in(select id from del_groups) limit 1),
  (select 'group_members' from juntia_data.group_members where user_id in(select id from del_users) limit 1),
  (select 'group_invitations' from juntia_data.group_invitations where created_by in(select id from del_users) or accepted_by in(select id from del_users) limit 1),
  (select 'budgets' from juntia_data.budgets where owner_user_id in(select id from del_users) or created_by in(select id from del_users) or updated_by in(select id from del_users) limit 1),
  (select 'budget_versions' from juntia_data.budget_versions where changed_by in(select id from del_users) limit 1),
  (select 'savings_goals' from juntia_data.savings_goals where owner_user_id in(select id from del_users) or created_by in(select id from del_users) or updated_by in(select id from del_users) limit 1),
  (select 'goal_ledger_entries' from juntia_data.goal_ledger_entries where member_user_id in(select id from del_users) or created_by in(select id from del_users) limit 1),
  (select 'goal_usage_allocations' from juntia_data.goal_usage_allocations where member_user_id in(select id from del_users) limit 1),
  (select 'goal_usage_confirmations' from juntia_data.goal_usage_confirmations where requested_by in(select id from del_users) or member_user_id in(select id from del_users)
    or resolved_by in(select id from del_users) limit 1),
  (select 'idempotency_records' from juntia_data.idempotency_records where actor_user_id in(select id from del_users) limit 1),
  (select 'home_dismissals' from juntia_data.home_dismissals where user_id in(select id from del_users) limit 1),
  (select 'outings' from juntia_data.outings where owner_user_id in(select id from del_users) or created_by in(select id from del_users)
    or updated_by in(select id from del_users) or group_id in(select id from del_groups) limit 1),
  (select 'outing_transactions' from juntia_data.outing_transactions where tagged_by in(select id from del_users)
    or private_owner_user_id in(select id from del_users) limit 1),
  (select 'audit_events' from juntia_data.audit_events where actor_user_id in(select id from del_users) or visible_to_user_id in(select id from del_users) limit 1),
  (select 'recurring_rules' from juntia_data.recurring_rules where owner_user_id in(select id from del_users) or created_by in(select id from del_users)
    or updated_by in(select id from del_users) or ended_by in(select id from del_users) or group_id in(select id from del_groups) or goal_id in(select id from del_goals) limit 1),
  (select 'recurring_rule_versions' from juntia_data.recurring_rule_versions where created_by in(select id from del_users) or payer_user_id in(select id from del_users)
    or responsible_user_id in(select id from del_users) or parts ?| (select array_agg(id::text) from del_users) limit 1),
  (select 'recurring_rule_pauses' from juntia_data.recurring_rule_pauses where created_by in(select id from del_users) or ended_by in(select id from del_users) limit 1),
  (select 'recurring_occurrences' from juntia_data.recurring_occurrences where created_by in(select id from del_users) or skipped_by in(select id from del_users)
    or cancelled_by in(select id from del_users) or unskipped_by in(select id from del_users) limit 1),
  (select 'recurring_occurrence_links' from juntia_data.recurring_occurrence_links where created_by in(select id from del_users) limit 1),
  (select 'goal_status_events' from juntia_data.goal_status_events where goal_id in(select id from del_goals) limit 1),
  -- 007 · PR C (ADR-019 §10): las cinco referencias a personas y los grupos del alcance.
  (select 'capture_presets' from juntia_data.capture_presets where owner_user_id in(select id from del_users) or created_by in(select id from del_users)
    or updated_by in(select id from del_users) or payer_user_id in(select id from del_users) or parts ?| (select array_agg(id::text) from del_users)
    or group_id in(select id from del_groups) limit 1),
  -- 008 (ADR-021 §7.3): las cinco columnas de persona, y ninguna fila de un grupo, una raíz, una revisión o una meta del alcance.
  (select 'distributions' from juntia_data.distributions where owner_user_id in(select id from del_users) or created_by in(select id from del_users)
    or updated_by in(select id from del_users) or group_id in(select id from del_groups) or id in(select id from del_distributions) limit 1),
  (select 'distribution_revisions' from juntia_data.distribution_revisions where created_by in(select id from del_users)
    or distribution_id in(select id from del_distributions) or id in(select id from del_distribution_revisions) limit 1),
  (select 'distribution_allocations' from juntia_data.distribution_allocations where revision_id in(select id from del_distribution_revisions)
    or goal_id in(select id from del_goals) limit 1),
  (select 'distribution_provision_marks' from juntia_data.distribution_provision_marks where revision_id in(select id from del_distribution_revisions)
    or goal_id in(select id from del_goals) limit 1),
  (select 'distribution_shared_figures' from juntia_data.distribution_shared_figures where user_id in(select id from del_users)
    or group_id in(select id from del_groups) or revision_id in(select id from del_distribution_revisions) limit 1),
  -- 009 (ADR-022 §11): las cinco columnas de persona, y ningún crédito de un grupo del alcance.
  (select 'credits' from juntia_data.credits where owner_user_id in(select id from del_users) or created_by in(select id from del_users)
    or updated_by in(select id from del_users) or group_id in(select id from del_groups) or id in(select id from del_credits) limit 1),
  (select 'credit_events' from juntia_data.credit_events where author_user_id in(select id from del_users) or voided_by in(select id from del_users)
    or credit_id in(select id from del_credits) limit 1),
  (select 'credit_shares' from juntia_data.credit_shares where user_id in(select id from del_users) or credit_id in(select id from del_credits) limit 1),
  -- 010 (ADR-023 §9): las columnas de persona de las cuatro tablas, y ninguna fila de un grupo, un elemento o un crédito del alcance.
  (select 'net_worth_items' from juntia_data.net_worth_items where owner_user_id in(select id from del_users) or created_by in(select id from del_users)
    or updated_by in(select id from del_users) or group_id in(select id from del_groups) or id in(select id from del_nw_items) limit 1),
  (select 'net_worth_snapshots' from juntia_data.net_worth_snapshots where author_user_id in(select id from del_users) or voided_by in(select id from del_users)
    or item_id in(select id from del_nw_items) or id in(select id from del_nw_snapshots) limit 1),
  (select 'net_worth_item_shares' from juntia_data.net_worth_item_shares where user_id in(select id from del_users) or item_id in(select id from del_nw_items) limit 1),
  (select 'net_worth_credit_links' from juntia_data.net_worth_credit_links where created_by in(select id from del_users) or item_id in(select id from del_nw_items)
    or credit_id in(select id from del_credits) limit 1),
  -- 011 (ADR-024 §6): las columnas de persona de las dos tablas, y ninguna fila de una meta, una cuenta o un grupo del alcance.
  (select 'goal_account_links' from juntia_data.goal_account_links where created_by in(select id from del_users) or updated_by in(select id from del_users)
    or goal_id in(select id from del_goals) or item_id in(select id from del_nw_items) limit 1),
  (select 'essential_expense_declarations' from juntia_data.essential_expense_declarations where owner_user_id in(select id from del_users)
    or author_user_id in(select id from del_users) or group_id in(select id from del_groups) limit 1),
  -- 012 (ADR-025): las columnas de persona de las cuatro tablas, y ninguna fila de un grupo o un escenario del alcance.
  (select 'projection_base_assumptions' from juntia_data.projection_base_assumptions where owner_user_id in(select id from del_users)
    or author_user_id in(select id from del_users) or group_id in(select id from del_groups) limit 1),
  (select 'projection_asset_payment_marks' from juntia_data.projection_asset_payment_marks where owner_user_id in(select id from del_users)
    or created_by in(select id from del_users) or updated_by in(select id from del_users) or group_id in(select id from del_groups) limit 1),
  (select 'projection_scenarios' from juntia_data.projection_scenarios where owner_user_id in(select id from del_users)
    or created_by in(select id from del_users) or updated_by in(select id from del_users) or group_id in(select id from del_groups) limit 1),
  (select 'projection_adjustments' from juntia_data.projection_adjustments where created_by in(select id from del_users)
    or scenario_id in(select id from del_proj_scenarios) limit 1),
  (select 'signup_allowlist' from juntia_data.signup_allowlist where email in(select lower(email) from auth.users where id in(select id from del_users)) limit 1)
 ) into hit;
 if hit is not null then raise exception 'ACCOUNT_DELETION_LEFTOVER: %', hit; end if;
end $leftovers$;
select 'COUNTS_AFTER '||counts::text from del_counts;

-- 8. Invariantes sobre lo que queda (las mismas del ensayo de restauración).
\ir ../../supabase/restore/check-invariants.sql
