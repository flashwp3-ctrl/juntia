-- Solo metadatos de rol/propiedad; no credenciales ni filas de la aplicación.
-- 008 (research R11): también las cinco tablas de la distribución, cuyos tres triggers con excepción de restauración la
-- aceptan solo si current_user es el dueño de la tabla. 009 (ADR-022 §11): y las tres de Créditos y deudas, por lo mismo.
-- 010 (ADR-023 §9): y las cuatro de Patrimonio, cuyos guardias y chequeos exceptúan al dueño de la tabla. 011 (ADR-024 §6):
-- y las dos de Flujo, cuyos guardianes exceptúan al dueño de la tabla.
select json_build_object('current_user',current_user,'session_user',session_user,
 'superuser',(select rolsuper from pg_roles where rolname=current_user),
 'tables',(select json_agg(json_build_object('table',c.relname,'owner',pg_get_userbyid(c.relowner),
  'can_act_as_owner',pg_has_role(current_user,c.relowner,'USAGE')) order by c.relname)
 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='juntia_data'
 and c.relname in('budgets','budget_versions','savings_goals','goal_ledger_entries','goal_usage_allocations','goal_usage_confirmations',
  'distributions','distribution_revisions','distribution_allocations','distribution_provision_marks','distribution_shared_figures',
  'credits','credit_events','credit_shares',
  'net_worth_items','net_worth_snapshots','net_worth_item_shares','net_worth_credit_links',
  'goal_account_links','essential_expense_declarations',
  'projection_base_assumptions','projection_asset_payment_marks','projection_scenarios','projection_adjustments')));
