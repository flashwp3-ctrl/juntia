-- T012 / FR-004: «ningún privilegio de escritura ni de alteración», incluidos
-- TRUNCATE, REFERENCES, TRIGGER, secuencias, usage y create (spec.md; ADR-013 [V] 7).
begin;
select no_plan();
-- 004 T015: exactamente el contrato invoker -> definer de writer sin BYPASSRLS.
select ok(p.prosecdef and p.proowner='juntia_writer'::regrole and p.proconfig=array['search_path=""']
 and not has_function_privilege('anon',p.oid,'EXECUTE') and has_function_privilege('authenticated',p.oid,'EXECUTE'),
 '004 definer controlado: '||p.proname)
from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='juntia_private' and p.proname in
 ('create_budget','update_budget','create_goal','update_goal','complete_goal','archive_goal','contribute_to_goal','withdraw_from_goal','void_goal_entry','create_expense_with_goal','approve_usage_request','reject_usage_request','cancel_usage_request','remove_goal_usage');
select ok(not has_function_privilege(r,p.oid,'EXECUTE'),'004 trigger interno sin EXECUTE '||r||'.'||p.proname)
 from pg_proc p join pg_namespace n on n.oid=p.pronamespace cross join unnest(array['anon','authenticated','juntia_writer']) r
 where n.nspname='juntia_private' and p.prorettype='trigger'::regtype and (p.proname like 'goal%' or p.proname like 'planning_%');
-- 004 T012 / FR-001: seis tablas controladas, RLS y SELECT sin escritura directa.
select ok(c.relrowsecurity and c.relowner<>'juntia_writer'::regrole,'004 RLS y dueño separado: '||c.relname)
from pg_class c where c.oid in (select to_regclass('juntia_data.'||t) from unnest(array['budgets','budget_versions','savings_goals','goal_ledger_entries','goal_usage_allocations','goal_usage_confirmations']) t);
select is(has_table_privilege(r,'juntia_data.'||t,p),r='authenticated' and p='SELECT','004 grant exacto '||r||' '||t||' '||p)
from unnest(array['anon','authenticated']) r cross join unnest(array['budgets','budget_versions','savings_goals','goal_ledger_entries','goal_usage_allocations','goal_usage_confirmations']) t
cross join unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) p;
-- 003 T009 / F49-6: nadie de la app hereda el rol de lectura amplia.
select is((select rolcanlogin or rolbypassrls or rolsuper from pg_roles where rolname='juntia_membership'),false,'membership sin privilegios globales');
select is(pg_has_role(r,'juntia_membership',p),false,'sin herencia membership '||r||' '||p)
from unnest(array['anon','authenticated','juntia_writer']) r cross join unnest(array['MEMBER','USAGE']) p;
select is(pg_has_role(r,'juntia_writer',p),false,'sin herencia writer '||r||' '||p)
from unnest(array['anon','authenticated']) r cross join unnest(array['MEMBER','USAGE']) p;
select is((select count(*) from pg_class where relowner='juntia_membership'::regrole and relkind in ('r','p')),0::bigint,'membership no posee tablas');
select is(has_table_privilege('juntia_membership',c.oid,p),p='SELECT' and c.relname in ('groups','group_members','group_invitations'),'membership privilegio exacto '||c.relname||' '||p)
from pg_class c join pg_namespace n on n.oid=c.relnamespace cross join unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) p where n.nspname='juntia_data' and c.relkind='r';
select is((select jsonb_agg(proname::text order by proname) from pg_proc where proowner='juntia_membership'::regrole and prorettype='boolean'::regtype),
 '["is_couple_member","is_group_member","is_invited_to","shares_couple_with"]'::jsonb,'membership: exactamente cuatro auxiliares booleanas');
select ok(prosecdef and proconfig=array['search_path=""'] and not has_function_privilege('anon',oid,'EXECUTE')
 and has_function_privilege('authenticated',oid,'EXECUTE') and has_function_privilege('juntia_writer',oid,'EXECUTE'),
 'auxiliar segura: '||proname) from pg_proc where proowner='juntia_membership'::regrole and prorettype='boolean'::regtype;
select ok(not has_function_privilege(r,p.oid,'EXECUTE'),'trigger interno sin EXECUTE: '||r||'.'||p.proname)
 from pg_proc p cross join unnest(array['anon','authenticated','juntia_writer']) r where p.proowner='juntia_membership'::regrole and p.prorettype='trigger'::regtype;
select is(has_schema_privilege('juntia_membership',s,'CREATE'),false,'membership sin CREATE en '||s) from unnest(array['public','juntia_data','juntia_private']) s;
select is(has_table_privilege(r,'juntia_data.'||t,p),false,'sin escritura directa '||r||'.'||t||' '||p)
from unnest(array['anon','authenticated']) r cross join unnest(array['groups','group_members','group_invitations']) t cross join unnest(array['INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) p;
select has_schema('juntia_data');
select has_schema('juntia_private');
select is((select count(*) from pg_extension where extname = 'pg_graphql'), 0::bigint, '[V7] pg_graphql ausente');
select is(has_schema_privilege(r, s, 'CREATE'), false, '[V7] sin CREATE ' || r || '.' || s)
from unnest(array['anon','authenticated']) r cross join unnest(array['public','juntia_data','juntia_private']) s;
select is(has_schema_privilege(r, s, 'USAGE'), s = 'public' or (r = 'authenticated' and s = 'juntia_private'), '[V7] USAGE exacto ' || r || '.' || s)
from unnest(array['anon','authenticated']) r cross join unnest(array['public','juntia_data','juntia_private']) s;
select is(has_table_privilege(r, 'juntia_data.' || t, p), false, '[V7] sin ' || p || ' ' || r || '.' || t)
from unnest(array['anon','authenticated']) r cross join unnest(array['profiles','categories','signup_allowlist','transactions','audit_events','idempotency_records']) t
cross join unnest(array['INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) p;
select is(has_any_column_privilege(r, 'juntia_data.' || t, p), false, '[V7] sin grant por columna ' || p || ' ' || r || '.' || t)
from unnest(array['anon','authenticated']) r cross join unnest(array['profiles','categories','signup_allowlist','transactions','audit_events','idempotency_records']) t
cross join unnest(array['INSERT','UPDATE','REFERENCES']) p;
select is(has_table_privilege(r, 'juntia_data.' || t, 'SELECT'), r = 'authenticated' and t in ('profiles','categories','transactions'), '[V7] SELECT exacto ' || r || '.' || t)
from unnest(array['anon','authenticated']) r cross join unnest(array['profiles','categories','signup_allowlist','transactions','audit_events','idempotency_records']) t;
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prosecdef), 0::bigint, '[V7] ningún definer en public');
select is((select jsonb_agg(p.proname::text order by p.proname) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and has_function_privilege('authenticated',p.oid,'EXECUTE')),
  '["accept_invitation", "approve_usage_request", "archive_credit", "archive_goal", "archive_net_worth_item", "cancel_invitation", "cancel_usage_request", "cash_flow_export", "cash_flow_month", "change_recurring_frequency", "clear_distribution_adjustment", "close_outing", "complete_first_entry", "complete_goal", "confirm_contribution_occurrence", "confirm_expense_occurrence", "confirm_income_occurrence", "contribute_to_goal", "create_budget", "create_capture_preset", "create_capture_preset_from_transaction", "create_credit", "create_expense_with_goal", "create_expense_with_goal_in_outing", "create_goal", "create_invitation", "create_net_worth_item", "create_outing", "create_recurring_rule", "create_shared_expense", "create_shared_expense_in_outing", "create_transaction", "create_transaction_in_outing", "credit_detail", "credit_record_event", "credits_screen", "declare_essential_expense", "delete_capture_preset", "delete_outing", "delete_recurring_rule", "dismiss_home_pending", "distribution_history", "distribution_screen", "end_recurring_rule", "ensure_profile", "home_pending_module", "link_credit_to_item", "link_goal_to_account", "link_occurrence", "net_worth_item_detail", "net_worth_screen", "outing_candidates", "outing_delete_preview", "outing_detail", "pause_recurring_rule", "preview_invitation", "projection_declare_base_assumptions", "projection_delete_scenario", "projection_export", "projection_inputs", "projection_save_scenario", "projection_set_asset_mark", "reclassify_to_shared", "record_net_worth_snapshots", "recurring_end_preview", "recurring_expense_total", "recurring_link_search", "recurring_link_suggestions", "recurring_occurrences_between", "recurring_pending", "recurring_pending_counts", "recurring_rule_detail", "regenerate_invitation", "register_settlement", "reject_usage_request", "remove_goal_usage", "reopen_outing", "resume_recurring_rule", "save_distribution_adjustment", "save_distribution_standing", "set_credit_shares", "set_expense_outing", "set_net_worth_item_shares", "set_theme", "skip_occurrence", "tag_expenses", "undo_reclassify_to_shared", "unlink_credit_from_item", "unlink_goal_from_account", "unskip_occurrence", "update_budget", "update_capture_preset", "update_credit", "update_display_name", "update_goal", "update_net_worth_item", "update_outing", "update_recurring_rule", "update_shared_expense", "update_transaction", "void_credit_event", "void_goal_entry", "void_net_worth_snapshot", "void_settlement", "void_shared_expense", "void_transaction", "withdraw_from_goal", "write_status"]'::jsonb, '[V7] lista exacta de entradas authenticated (006: diez escrituras y tres lecturas de Planes; 007: trece escrituras y ocho funciones de lectura de Recurrentes; PR B: el descarte y el módulo de Inicio; PR C: las cuatro escrituras de los Atajos; 008: tres escrituras y dos lecturas de la distribución; 009: seis escrituras y dos lecturas de Créditos; 010: ocho escrituras y dos lecturas de Patrimonio; 011: tres escrituras y dos lecturas de Flujo, cash_flow_month y cash_flow_export; 012: cuatro escrituras y dos lecturas de Proyecciones, projection_inputs y projection_export)');
select is((select jsonb_agg(p.proname::text order by p.proname) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='juntia_private' and has_function_privilege('authenticated',p.oid,'EXECUTE')),
  '["accept_invitation", "approve_usage_request", "archive_credit", "archive_goal", "archive_net_worth_item", "cancel_invitation", "cancel_usage_request", "cash_flow_occurrence_json", "cash_flow_read_raise", "change_recurring_frequency", "clear_distribution_adjustment", "close_outing", "complete_first_entry", "complete_goal", "confirm_contribution_occurrence", "confirm_expense_occurrence", "confirm_income_occurrence", "contribute_to_goal", "create_budget", "create_capture_preset", "create_capture_preset_from_transaction", "create_credit", "create_expense_with_goal", "create_expense_with_goal_in_outing", "create_goal", "create_invitation", "create_net_worth_item", "create_outing", "create_recurring_rule", "create_shared_expense", "create_shared_expense_in_outing", "create_transaction", "create_transaction_in_outing", "credit_event_json", "credit_json", "credit_read_raise", "credit_record_event", "credit_shares_json", "declare_essential_expense", "delete_capture_preset", "delete_outing", "delete_recurring_rule", "dismiss_home_pending", "distribution_effective", "distribution_executed", "distribution_figures", "distribution_raise", "distribution_today", "end_recurring_rule", "ensure_profile", "is_couple_member", "is_group_member", "is_invited_to", "link_credit_to_item", "link_goal_to_account", "link_occurrence", "net_worth_item_json", "net_worth_list_item_json", "net_worth_read_raise", "net_worth_shares_json", "net_worth_snapshot_json", "pause_recurring_rule", "preview_invitation", "projection_adjustment_json", "projection_declare_base_assumptions", "projection_delete_scenario", "projection_read_raise", "projection_save_scenario", "projection_set_asset_mark", "reclassify_to_shared", "record_net_worth_snapshots", "recurring_positions", "regenerate_invitation", "register_settlement", "reject_usage_request", "remove_goal_usage", "reopen_outing", "resume_recurring_rule", "save_distribution_adjustment", "save_distribution_standing", "set_credit_shares", "set_expense_outing", "set_net_worth_item_shares", "set_theme", "shares_couple_with", "skip_occurrence", "tag_expenses", "undo_reclassify_to_shared", "unlink_credit_from_item", "unlink_goal_from_account", "unskip_occurrence", "update_budget", "update_capture_preset", "update_credit", "update_display_name", "update_goal", "update_net_worth_item", "update_outing", "update_recurring_rule", "update_shared_expense", "update_transaction", "void_credit_event", "void_goal_entry", "void_net_worth_snapshot", "void_settlement", "void_shared_expense", "void_transaction", "withdraw_from_goal", "write_status"]'::jsonb, '[V7] implementaciones y cuatro auxiliares accesibles por SQL (007: trece escrituras y recurring_positions; PR B: dismiss_home_pending; PR C: las cuatro escrituras de los Atajos; 008: tres implementaciones, dos componentes, la proyección, distribution_today y distribution_raise; 009: seis implementaciones, tres auxiliares de lectura y el lanzador de errores de las lecturas de Créditos; 010: ocho implementaciones, cuatro auxiliares de lectura y su lanzador de errores; 011: tres implementaciones, la auxiliar de instancias y el lanzador de errores de las lecturas de Flujo; 012: cuatro implementaciones, la auxiliar de ajustes y el lanzador de errores de las lecturas de Proyecciones)');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','juntia_private') and has_function_privilege('anon',p.oid,'EXECUTE')), 0::bigint, '[V7] anon sin funciones');
select ok(not has_sequence_privilege(r,c.oid,p), '[V7] sin secuencias ' || r || '.' || c.relname || '.' || p)
from pg_class c join pg_namespace n on n.oid=c.relnamespace cross join unnest(array['anon','authenticated']) r cross join unnest(array['USAGE','SELECT','UPDATE']) p
where c.relkind='S' and n.nspname in ('public','juntia_data','juntia_private');
-- Las concesiones automáticas no vuelven a abrir objetos nuevos.
-- F40-2 / ADR-013 §5.4: inventario bloqueante de funciones de postgres en TODOS
-- los esquemas no del sistema; no se excluyen auth ni extensiones por esquema.
-- Única excepción del runner fuera de las siete entradas: el grant explícito
-- tests.authenticate_as(uuid), T003/seed.sql. Las implementaciones privadas son
-- de writer y por tanto no pertenecen al conjunto de funciones de postgres.
-- Enmienda del 6 de noviembre de 2026 (ADR-013 §5.4, decisión de los fundadores): se excluyen solo las funciones
-- que PERTENECEN a una extensión (dependencia deptype='e' en pg_depend), nunca por nombre ni por esquema. En el
-- Supabase alojado, pgcrypto, uuid-ossp y pg_stat_statements son de postgres; la API de datos no expone extensions.
create temporary view f40_uncontracted_execute as
select format('%I.%I(%s)',n.nspname,p.proname,pg_get_function_identity_arguments(p.oid)) as signature,
  exists(select 1 from aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a where a.grantee=0 and a.privilege_type='EXECUTE') as public_execute,
  has_function_privilege('anon',p.oid,'EXECUTE') as anon_execute,
  has_function_privilege('authenticated',p.oid,'EXECUTE') as authenticated_execute
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where p.proowner=(select oid from pg_roles where rolname='postgres') and n.nspname !~ '^pg_' and n.nspname<>'information_schema'
  and p.oid<>all(array[
    'public.complete_first_entry()'::regprocedure,'public.create_transaction(text,text,text,text,text,text)'::regprocedure,
    'public.ensure_profile()'::regprocedure,'public.set_theme(text)'::regprocedure,
    'public.update_display_name(text)'::regprocedure,'public.update_transaction(text,uuid,integer,text,text,text,text)'::regprocedure,
    'public.void_transaction(text,uuid,integer,text)'::regprocedure,'tests.authenticate_as(uuid)'::regprocedure,
    'public.create_invitation(text,text,text)'::regprocedure,
    'public.regenerate_invitation(text,uuid,integer,text)'::regprocedure,
    'public.cancel_invitation(text,uuid,integer)'::regprocedure,
    'public.preview_invitation(text)'::regprocedure,
    'public.accept_invitation(text,text)'::regprocedure,
    'public.create_shared_expense(text,text,text,text,text,uuid,text,smallint[],jsonb)'::regprocedure,
    'public.update_shared_expense(text,uuid,integer,text,text,text,text,uuid,text,smallint[],jsonb)'::regprocedure,
    'public.void_shared_expense(text,uuid,integer,text)'::regprocedure,
    'public.reclassify_to_shared(text,uuid,integer,text,smallint[],jsonb)'::regprocedure,
    'public.undo_reclassify_to_shared(text,uuid,integer)'::regprocedure,
    'public.register_settlement(text,text,text,text)'::regprocedure,
    'public.void_settlement(text,uuid,integer,text)'::regprocedure,
    'public.write_status(text,text)'::regprocedure,
    'public.create_budget(text,text,text,text)'::regprocedure,
    'public.update_budget(text,uuid,integer,text)'::regprocedure,
    'public.create_goal(text,text,text,text,text,text)'::regprocedure,
    'public.update_goal(text,uuid,integer,text,text,text,text)'::regprocedure,
    'public.complete_goal(text,uuid,integer)'::regprocedure,
    'public.archive_goal(text,uuid,integer)'::regprocedure,
    'public.contribute_to_goal(text,uuid,text,text,text)'::regprocedure,
    'public.withdraw_from_goal(text,uuid,text,text,text)'::regprocedure,
    'public.void_goal_entry(text,uuid,text)'::regprocedure,
    'public.create_expense_with_goal(text,text,text,text,text,text,uuid,text,smallint[],jsonb,uuid,text,text,text)'::regprocedure,
    'public.approve_usage_request(text,uuid,integer)'::regprocedure,
    'public.reject_usage_request(text,uuid,integer)'::regprocedure,
    'public.cancel_usage_request(text,uuid,integer)'::regprocedure,
    'public.remove_goal_usage(text,uuid,integer)'::regprocedure,
    -- 006 Planes (contracts/db-api.md): escrituras y lecturas de la app.
    'public.create_outing(text,text,text,text,text,text,text)'::regprocedure,
    'public.update_outing(text,uuid,integer,text,text,text,text,text)'::regprocedure,
    'public.close_outing(text,uuid,integer)'::regprocedure,
    'public.reopen_outing(text,uuid,integer)'::regprocedure,
    'public.delete_outing(text,uuid,integer)'::regprocedure,
    'public.tag_expenses(text,uuid,uuid[])'::regprocedure,
    'public.set_expense_outing(text,uuid,uuid)'::regprocedure,
    'public.create_transaction_in_outing(text,text,text,text,text,text,uuid)'::regprocedure,
    'public.create_shared_expense_in_outing(text,text,text,text,text,uuid,text,smallint[],jsonb,uuid)'::regprocedure,
    'public.create_expense_with_goal_in_outing(text,text,text,text,text,text,uuid,text,smallint[],jsonb,uuid,text,text,uuid,text)'::regprocedure,
    'public.outing_detail(uuid)'::regprocedure,
    'public.outing_candidates(uuid)'::regprocedure,
    'public.outing_delete_preview(uuid)'::regprocedure,
    -- 007 Recurrentes (contracts/db-api.md): trece escrituras, ocho funciones de lectura y el calendario puro, que
    -- authenticated ejecuta dentro de recurring_occurrences_between (ADR-016 §2; research R3).
    'public.create_recurring_rule(text,text,text,uuid,text,integer,text,jsonb,text,integer,jsonb)'::regprocedure,
    'public.update_recurring_rule(text,uuid,integer,jsonb)'::regprocedure,
    'public.change_recurring_frequency(text,uuid,integer,jsonb,jsonb,boolean)'::regprocedure,
    'public.pause_recurring_rule(text,uuid,integer)'::regprocedure,
    'public.resume_recurring_rule(text,uuid,integer)'::regprocedure,
    'public.end_recurring_rule(text,uuid,integer,jsonb)'::regprocedure,
    'public.delete_recurring_rule(text,uuid,integer,jsonb)'::regprocedure,
    'public.confirm_expense_occurrence(text,uuid,integer,date,integer,text,jsonb)'::regprocedure,
    'public.confirm_income_occurrence(text,uuid,integer,date,integer,text,jsonb,text)'::regprocedure,
    'public.confirm_contribution_occurrence(text,uuid,integer,date,integer,text,jsonb)'::regprocedure,
    'public.link_occurrence(text,uuid,integer,date,integer,uuid,uuid)'::regprocedure,
    'public.skip_occurrence(text,uuid,integer,date,integer)'::regprocedure,
    'public.unskip_occurrence(text,uuid,integer,date,integer)'::regprocedure,
    'public.recurring_occurrences_between(date,date,text,uuid,integer)'::regprocedure,
    'public.recurring_rule_detail(uuid)'::regprocedure,
    'public.recurring_pending(text,date,uuid,integer,integer)'::regprocedure,
    'public.recurring_pending_counts(text)'::regprocedure,
    'public.recurring_expense_total(date,text)'::regprocedure,
    'public.recurring_end_preview(uuid,text,jsonb)'::regprocedure,
    'public.recurring_link_search(uuid,integer,text,date,uuid,integer)'::regprocedure,
    'public.recurring_link_suggestions(uuid,integer)'::regprocedure,
    'juntia_private.recurring_positions(text,integer,date,jsonb,date,integer,integer,date)'::regprocedure,
    -- 007 · PR B (D4): el módulo de Inicio y el envoltorio del descarte.
    'public.home_pending_module(text)'::regprocedure,
    'public.dismiss_home_pending(text,jsonb)'::regprocedure,
    -- 007 · PR C (ADR-019 §8): las cuatro escrituras de los Atajos.
    'public.create_capture_preset(text,text,text,text,text,text,text,uuid,text,smallint[],jsonb)'::regprocedure,
    'public.create_capture_preset_from_transaction(text,uuid,text,text,text)'::regprocedure,
    'public.update_capture_preset(uuid,integer,text,text,text,text,uuid,text,smallint[],jsonb)'::regprocedure,
    'public.delete_capture_preset(uuid,integer)'::regprocedure,
    -- 008 Distribución mensual (contracts/db-api.md, «Matriz de rol efectivo»): tres envoltorios, dos lecturas, dos
    -- componentes invoker, el día de las lecturas y el lanzador de errores de las lecturas.
    'public.save_distribution_standing(text,text,integer,date,jsonb,boolean,date)'::regprocedure,
    'public.save_distribution_adjustment(text,text,integer,date,date,jsonb,boolean)'::regprocedure,
    'public.clear_distribution_adjustment(text,text,integer,date,date)'::regprocedure,
    'public.distribution_screen(text,date)'::regprocedure,
    'public.distribution_history(text,text,integer)'::regprocedure,
    'juntia_private.distribution_effective(text,date)'::regprocedure,
    'juntia_private.distribution_executed(text,date,uuid)'::regprocedure,
    'juntia_private.distribution_today()'::regprocedure,
    'juntia_private.distribution_raise(text,text,text)'::regprocedure,
    -- 009 Créditos y deudas (ADR-022 §5; plan R5, R6): seis envoltorios, dos lecturas y tres auxiliares invoker de lectura.
    'public.create_credit(text,text,text,text,text,date,text,integer,text,text,integer,date,integer,text,uuid)'::regprocedure,
    'public.update_credit(text,uuid,integer,text,text,text,date,text,integer,text,text,integer,date,integer,text,uuid,boolean,boolean)'::regprocedure,
    'public.archive_credit(text,uuid,integer)'::regprocedure,
    'public.credit_record_event(text,uuid,integer,text,date,text,text,boolean,integer)'::regprocedure,
    'public.void_credit_event(text,uuid,integer,uuid)'::regprocedure,
    'public.set_credit_shares(text,uuid,integer,jsonb)'::regprocedure,
    'public.credits_screen(text)'::regprocedure,
    'public.credit_detail(uuid)'::regprocedure,
    'juntia_private.credit_json(juntia_data.credits)'::regprocedure,
    'juntia_private.credit_event_json(juntia_data.credit_events)'::regprocedure,
    'juntia_private.credit_shares_json(uuid)'::regprocedure,
    'juntia_private.credit_read_raise(text,text,text)'::regprocedure,
    -- 010 Cuentas, activos y patrimonio (ADR-023 §4 y §6): ocho envoltorios, dos lecturas y cinco auxiliares invoker de lectura.
    'public.create_net_worth_item(text,text,text,text,text,text,text,text,date,text,text,text,date)'::regprocedure,
    'public.update_net_worth_item(text,uuid,integer,text,text,text,text,text,date,text,text)'::regprocedure,
    'public.archive_net_worth_item(text,uuid,integer)'::regprocedure,
    'public.set_net_worth_item_shares(text,uuid,integer,jsonb)'::regprocedure,
    'public.record_net_worth_snapshots(text,jsonb)'::regprocedure,
    'public.void_net_worth_snapshot(text,uuid)'::regprocedure,
    'public.link_credit_to_item(text,uuid,integer,uuid)'::regprocedure,
    'public.unlink_credit_from_item(text,uuid,integer,uuid)'::regprocedure,
    'public.net_worth_screen(text)'::regprocedure,
    'public.net_worth_item_detail(uuid)'::regprocedure,
    'juntia_private.net_worth_item_json(juntia_data.net_worth_items)'::regprocedure,
    'juntia_private.net_worth_snapshot_json(juntia_data.net_worth_snapshots)'::regprocedure,
    'juntia_private.net_worth_shares_json(uuid)'::regprocedure,
    'juntia_private.net_worth_list_item_json(juntia_data.net_worth_items)'::regprocedure,
    'juntia_private.net_worth_read_raise(text,text,text)'::regprocedure,
    -- 011 Flujo y liquidez (ADR-024 §6): tres envoltorios, la lectura del mes, la de la exportación y tres auxiliares
    -- invoker de lectura.
    'public.link_goal_to_account(text,uuid,uuid,integer)'::regprocedure,
    'public.cash_flow_export()'::regprocedure,
    'public.unlink_goal_from_account(text,uuid,integer)'::regprocedure,
    'public.declare_essential_expense(text,text,text,uuid,date)'::regprocedure,
    'public.cash_flow_month(text,date)'::regprocedure,
    'juntia_private.cash_flow_occurrence_json(uuid,text,text,integer,date,integer,text,integer,text,text,text,text,text,text,uuid)'::regprocedure,
    'juntia_private.cash_flow_read_raise(text,text,text)'::regprocedure,
    -- 012 Proyecciones y escenarios (ADR-025): cuatro envoltorios, la lectura de las entradas, la de la exportación y dos
    -- auxiliares invoker de lectura.
    'public.projection_declare_base_assumptions(text,text,text,integer,uuid,text[],boolean,text,text,text)'::regprocedure,
    'public.projection_set_asset_mark(text,uuid,uuid,integer)'::regprocedure,
    'public.projection_save_scenario(text,text,text,integer,jsonb,uuid,integer)'::regprocedure,
    'public.projection_delete_scenario(text,uuid,integer)'::regprocedure,
    'public.projection_inputs(text,integer,uuid[])'::regprocedure,
    'public.projection_export()'::regprocedure,
    'juntia_private.projection_declare_base_assumptions(text,text,uuid,text[],text,text,text,text,boolean,integer)'::regprocedure,
    'juntia_private.projection_set_asset_mark(text,uuid,uuid,integer)'::regprocedure,
    'juntia_private.projection_save_scenario(text,text,text,integer,jsonb,uuid,integer)'::regprocedure,
    'juntia_private.projection_delete_scenario(text,uuid,integer)'::regprocedure,
    'juntia_private.projection_adjustment_json(juntia_data.projection_adjustments)'::regprocedure,
    'juntia_private.projection_read_raise(text,text,text)'::regprocedure
  ]::oid[])
  and not exists(select 1 from pg_depend d where d.classid='pg_proc'::regclass and d.objid=p.oid and d.refclassid='pg_extension'::regclass and d.deptype='e')
  and (has_function_privilege('anon',p.oid,'EXECUTE') or has_function_privilege('authenticated',p.oid,'EXECUTE')
    or exists(select 1 from aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a where a.grantee=0 and a.privilege_type='EXECUTE'));
select is((select coalesce(jsonb_agg(to_jsonb(f) order by signature),'[]'::jsonb) from f40_uncontracted_execute f),'[]'::jsonb,
  '[F40-2] inventario de postgres fuera del contrato: firmas y EXECUTE PUBLIC/anon/authenticated');
create function tests.f40_global_probe() returns integer language sql return 1;
select is((select count(*) from f40_uncontracted_execute),0::bigint,'[F40-2] default global cerrado también fuera de esquemas Juntia');
grant execute on function tests.f40_global_probe() to public;
select is((select jsonb_agg(to_jsonb(f)) from f40_uncontracted_execute f),
  '[{"signature":"tests.f40_global_probe()","public_execute":true,"anon_execute":true,"authenticated_execute":true}]'::jsonb,'[F40-2] inventario detecta un grant PUBLIC fuera del contrato');
revoke execute on function tests.f40_global_probe() from public;
grant execute on function tests.f40_global_probe() to anon;
select is((select jsonb_agg(to_jsonb(f)) from f40_uncontracted_execute f),
  '[{"signature":"tests.f40_global_probe()","public_execute":false,"anon_execute":true,"authenticated_execute":false}]'::jsonb,'[F40-2] inventario detecta un grant anon fuera del contrato');
revoke execute on function tests.f40_global_probe() from anon;
grant execute on function tests.f40_global_probe() to authenticated;
select is((select jsonb_agg(to_jsonb(f)) from f40_uncontracted_execute f),
  '[{"signature":"tests.f40_global_probe()","public_execute":false,"anon_execute":false,"authenticated_execute":true}]'::jsonb,'[F40-2] inventario detecta un grant authenticated fuera del contrato');
revoke execute on function tests.f40_global_probe() from authenticated;
select is((select count(*) from f40_uncontracted_execute),0::bigint,'[F40-2] inventario vacío tras retirar las sondas');
-- La exclusión no es por esquema: una función de postgres en extensions que no pertenece a ninguna extensión sigue contando.
create function extensions.f40_schema_probe() returns integer language sql return 1;
grant execute on function extensions.f40_schema_probe() to anon;
select is((select jsonb_agg(f.signature) from f40_uncontracted_execute f),'["extensions.f40_schema_probe()"]'::jsonb,'[F40-2] una función suelta en extensions no queda excluida');
drop function extensions.f40_schema_probe();
create function public.ungranted_probe() returns integer language sql return 1;
create table juntia_data.ungranted_probe(id bigint generated always as identity);
select ok(not has_function_privilege(r,'public.ungranted_probe()','EXECUTE'), '[V7] default EXECUTE cerrado ' || r) from unnest(array['anon','authenticated']) r;
select ok(not has_table_privilege(r,'juntia_data.ungranted_probe',p), '[V7] defaults tabla cerrados ' || r || '.' || p) from unnest(array['anon','authenticated']) r cross join unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) p;
select ok(not has_sequence_privilege(r,'juntia_data.ungranted_probe_id_seq',p), '[V7] defaults secuencia cerrados ' || r || '.' || p) from unnest(array['anon','authenticated']) r cross join unnest(array['USAGE','SELECT','UPDATE']) p;
-- =====================================================================================================================
-- 008 · Distribución mensual (T005): la matriz de rol efectivo de contracts/db-api.md, fila por fila; los núcleos (I-3);
-- el juego completo de juntia_figures_reader (I-1); triggers invoker sin execute (N-2); tablas sin escritura directa;
-- lo que no nombra ninguna función de rol efectivo authenticated (F173-4a); y distribution_today (precisión de GPT).
-- =====================================================================================================================
create temp table dist_matrix(sig regprocedure,granted text[]);
insert into dist_matrix values
 ('public.save_distribution_standing(text,text,integer,date,jsonb,boolean,date)',array['authenticated']),
 ('public.save_distribution_adjustment(text,text,integer,date,date,jsonb,boolean)',array['authenticated']),
 ('public.clear_distribution_adjustment(text,text,integer,date,date)',array['authenticated']),
 ('juntia_private.save_distribution_standing(text,text,integer,date,jsonb,boolean,date)',array['authenticated','juntia_writer']),
 ('juntia_private.save_distribution_adjustment(text,text,integer,date,date,jsonb,boolean)',array['authenticated','juntia_writer']),
 ('juntia_private.clear_distribution_adjustment(text,text,integer,date,date)',array['authenticated','juntia_writer']),
 ('juntia_private.save_distribution_standing_at(date,text,text,integer,date,jsonb,boolean,date)',array['juntia_writer']),
 ('juntia_private.save_distribution_adjustment_at(date,text,text,integer,date,date,jsonb,boolean)',array['juntia_writer']),
 ('juntia_private.clear_distribution_adjustment_at(date,text,text,integer,date,date)',array['juntia_writer']),
 ('public.distribution_screen(text,date)',array['authenticated']),
 ('public.distribution_history(text,text,integer)',array['authenticated']),
 ('juntia_private.distribution_effective(text,date)',array['authenticated']),
 ('juntia_private.distribution_executed(text,date,uuid)',array['authenticated']),
 ('juntia_private.distribution_figures(date,date,jsonb,integer)',array['authenticated','juntia_figures_reader']),
 ('juntia_private.distribution_today()',array['authenticated','juntia_writer','juntia_figures_reader']),
 ('juntia_private.distribution_raise(text,text,text)',array['authenticated']),
 ('juntia_private.month_bogota(timestamptz)',array['juntia_writer']),
 ('juntia_private.distribution_horizon_months()',array['juntia_writer']),
 ('juntia_private.distribution_reference_instant(timestamptz,timestamptz,date)',array['juntia_writer']),
 ('juntia_private.distribution_amount(jsonb)',array['juntia_writer']),
 ('juntia_private.distribution_payload(text,text,jsonb)',array['juntia_writer']),
 ('juntia_private.distribution_revision_at(uuid,date)',array['juntia_writer']),
 ('juntia_private.distribution_write(date,text,text,text,integer,date,date,jsonb,boolean,date)',array['juntia_writer']);
-- El juntia_writer de los envoltorios y de las privadas lo da la pertenencia de dueño/ruta; se comprueba lo concedido.
select is(has_function_privilege(r,m.sig,'EXECUTE'),r=any(m.granted) or (r='juntia_writer' and m.sig::text like 'public.%'),
 '008 matriz: '||r||' sobre '||m.sig::text)
 from dist_matrix m cross join unnest(array['authenticated','anon','juntia_writer','juntia_membership','juntia_figures_reader']) r
 where not (r='juntia_writer' and m.sig::text like 'public.%');
select ok(has_function_privilege('postgres',m.sig,'EXECUTE'),'008 núcleo · postgres ejecuta '||m.sig::text)
 from dist_matrix m where m.sig::text like '%\_at(%';
select is((select pg_get_userbyid(proowner)::text from pg_proc where oid=m.sig),
 case when m.sig::text ~ '_(standing|adjustment)_at\(|^juntia_private\.(save_distribution_standing|save_distribution_adjustment|clear_distribution_adjustment)\(' then 'juntia_writer'
  when m.sig::text like 'juntia_private.distribution_figures(%' then 'juntia_figures_reader' else 'postgres' end,'008 dueño de '||m.sig::text)
 from dist_matrix m;
select is((select prosecdef from pg_proc where oid=m.sig),
 m.sig::text ~ '_(standing|adjustment)_at\(|^juntia_private\.(save_distribution_standing|save_distribution_adjustment|clear_distribution_adjustment|distribution_figures)\(','008 definer solo donde la matriz lo dice: '||m.sig::text)
 from dist_matrix m;
-- B1 del veredicto de GPT sobre bdbf092: las cinco lecturas llevan además enable_seqscan=off como atributo, y ninguna
-- otra función lo lleva. La sonda falla si falta en cualquiera de las cinco o si aparece otro ajuste.
select is((select proconfig from pg_proc where oid=m.sig),
 case when m.sig=any(array['public.distribution_screen(text,date)','public.distribution_history(text,text,integer)',
   'juntia_private.distribution_effective(text,date)','juntia_private.distribution_executed(text,date,uuid)',
   'juntia_private.distribution_figures(date,date,jsonb,integer)']::regprocedure[])
  then array['search_path=""','enable_seqscan=off'] else array['search_path=""'] end,'008 configuración exacta: '||m.sig::text)
 from dist_matrix m where m.sig::text not like 'juntia_private.month_bogota%' and m.sig::text not like 'juntia_private.distribution_horizon_months%';
select is((select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname in ('public','juntia_private') and 'enable_seqscan=off'=any(p.proconfig)),5::bigint,'008 enable_seqscan=off solo en las cinco lecturas');
select is((select jsonb_agg(p.provolatile order by p.oid::regprocedure::text) from pg_proc p where p.oid in (
  'public.distribution_screen(text,date)'::regprocedure,'public.distribution_history(text,text,integer)'::regprocedure,
  'juntia_private.distribution_effective(text,date)'::regprocedure,'juntia_private.distribution_executed(text,date,uuid)'::regprocedure,
  'juntia_private.distribution_figures(date,date,jsonb,integer)'::regprocedure)),'["s","s","s","s","s"]'::jsonb,'008 las cinco lecturas son stable');
-- A1: active_partner_id, definer de juntia_membership, stable, sin argumentos; execute solo para juntia_figures_reader.
select ok((select pg_get_userbyid(proowner)='juntia_membership' and prosecdef and provolatile='s' and pronargs=0
  and proconfig=array['search_path=""'] and prorettype='uuid'::regtype from pg_proc where oid='juntia_private.active_partner_id()'::regprocedure),
 '008 active_partner_id · dueño juntia_membership, definer, stable, sin argumentos, search_path vacío, uuid');
select is(has_function_privilege(r,'juntia_private.active_partner_id()','EXECUTE'),r='juntia_figures_reader','008 active_partner_id · execute de '||r)
 from unnest(array['anon','authenticated','juntia_writer','juntia_figures_reader']) r;
select ok(not has_function_privilege('public','juntia_private.active_partner_id()','EXECUTE'),'008 active_partner_id · sin execute para public');
-- Opción 4 (revalidación 2 de F-1): active_couple_id, igual que active_partner_id.
select ok((select pg_get_userbyid(proowner)='juntia_membership' and prosecdef and provolatile='s' and pronargs=0
  and proconfig=array['search_path=""'] and prorettype='uuid'::regtype from pg_proc where oid='juntia_private.active_couple_id()'::regprocedure),
 '008 active_couple_id · dueño juntia_membership, definer, stable, sin argumentos, search_path vacío, uuid');
select is(has_function_privilege(r,'juntia_private.active_couple_id()','EXECUTE'),r='juntia_figures_reader','008 active_couple_id · execute de '||r)
 from unnest(array['anon','authenticated','juntia_writer','juntia_figures_reader']) r;
select ok(not has_function_privilege('public','juntia_private.active_couple_id()','EXECUTE'),'008 active_couple_id · sin execute para public');
select ok(not has_function_privilege('juntia_figures_reader','juntia_private.is_couple_member(uuid)','EXECUTE'),'008 lector · ya no ejecuta is_couple_member');
select ok(pg_get_functiondef('juntia_private.distribution_figures(date,date,jsonb,integer)'::regprocedure) !~ 'is_couple_member',
 '008 distribution_figures · sin is_couple_member por fila (opción 4)');
-- Las auxiliares de cada fila, con execute para el rol efectivo (así una lectura con una auxiliar sin permiso falla aquí).
select ok(has_function_privilege(x.r,x.f::regprocedure,'EXECUTE'),'008 auxiliar · '||x.r||' ejecuta '||x.f)
 from (values ('juntia_writer','juntia_private.current_uid()'),('juntia_writer','juntia_private.today_bogota()'),
  ('juntia_writer','juntia_private.lock_active_couple()'),('juntia_writer','juntia_private.is_couple_member(uuid)'),
  ('juntia_writer','juntia_private.month_bogota(timestamptz)'),('juntia_writer','juntia_private.distribution_horizon_months()'),
  ('juntia_writer','juntia_private.distribution_reference_instant(timestamptz,timestamptz,date)'),
  ('authenticated','juntia_private.distribution_today()'),('authenticated','juntia_private.is_couple_member(uuid)'),
  ('authenticated','juntia_private.distribution_effective(text,date)'),('authenticated','juntia_private.distribution_executed(text,date,uuid)'),
  ('authenticated','juntia_private.distribution_figures(date,date,jsonb,integer)'),('authenticated','juntia_private.distribution_raise(text,text,text)'),
  ('juntia_figures_reader','juntia_private.current_uid()'),('juntia_figures_reader','juntia_private.active_couple_id()'),
  ('juntia_figures_reader','juntia_private.shares_couple_with(uuid)'),('juntia_figures_reader','juntia_private.distribution_today()'),
  ('juntia_figures_reader','juntia_private.active_partner_id()')) x(r,f);
select ok(has_schema_privilege('authenticated','juntia_private','USAGE'),'008 authenticated ya tenía usage sobre juntia_private (no se concede nuevo)');
-- Ninguna función de rol efectivo authenticated nombra lo que authenticated no puede ejecutar (F173-4a).
select ok(pg_get_functiondef(f) !~ '(current_uid|month_bogota|distribution_horizon_months|today_bogota|clock_timestamp)',
 '008 sin auxiliares prohibidas en '||f::text)
 from unnest(array['public.distribution_screen(text,date)','public.distribution_history(text,text,integer)',
  'juntia_private.distribution_effective(text,date)','juntia_private.distribution_executed(text,date,uuid)',
  'juntia_private.distribution_raise(text,text,text)','juntia_private.distribution_today()']::regprocedure[]) f;
-- distribution_raise: sin acceso a tablas, solo sus tres códigos.
select ok(pg_get_functiondef('juntia_private.distribution_raise(text,text,text)'::regprocedure) !~ '(juntia_data|from )','008 distribution_raise no lee tablas');
select throws_ok($$select juntia_private.distribution_raise('JT601','distributionVersionConflict',null)$$,'22023','distributionRaiseNotAllowed',
 '008 distribution_raise rechaza un código fuera de su lista');
select throws_ok($$select juntia_private.distribution_raise('JT611','otroMensaje',null)$$,'22023','distributionRaiseNotAllowed',
 '008 distribution_raise rechaza un mensaje que no es el de su código');
select throws_ok($$select juntia_private.distribution_raise('JT604','distributionBeyondHorizon','2027-12-01')$$,'JT604','distributionBeyondHorizon',
 '008 distribution_raise lanza su código');
-- Funciones de trigger: invoker y sin execute para nadie de la app (N-2).
select ok(not p.prosecdef and not has_function_privilege(r,p.oid,'EXECUTE'),'008 trigger invoker sin execute: '||r||'.'||p.proname)
 from pg_proc p join pg_namespace n on n.oid=p.pronamespace cross join unnest(array['anon','authenticated','juntia_writer','juntia_figures_reader']) r
 where n.nspname='juntia_private' and p.prorettype='trigger'::regtype and p.proname like 'distribution%';
-- Las cinco tablas: sin escritura directa para authenticated ni anon; authenticated sin usage sobre juntia_data.
select is(has_table_privilege(r,'juntia_data.'||t,p),r='authenticated' and p='SELECT','008 grant exacto '||r||' '||t||' '||p)
 from unnest(array['anon','authenticated']) r
 cross join unnest(array['distributions','distribution_revisions','distribution_allocations','distribution_provision_marks','distribution_shared_figures']) t
 cross join unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) p;
select ok(not has_schema_privilege('authenticated','juntia_data','USAGE'),'008 authenticated sin usage sobre juntia_data');
-- juntia_figures_reader: el juego completo (I-1).
select is((select row(rolcanlogin,rolbypassrls,rolsuper,rolcreatedb,rolcreaterole,rolreplication)::text from pg_roles where rolname='juntia_figures_reader'),
 '(f,f,f,f,f,f)','008 lector · nologin, sin BYPASSRLS ni privilegios globales');
-- Como juntia_outing_relay (14c; precisión R6 aprobada por el gestor el 30 nov 2026): PostgreSQL ≥ 16 da al creador no
-- superusuario (postgres) una membresía automática concedida por supabase_admin, que postgres no puede revocar. Se afirma
-- esa fila EXACTA y ninguna otra: el permiso temporal del paso 6 (grant … to postgres) ya no está.
select is((select jsonb_agg(jsonb_build_object('member',m.member::regrole::text,'grantor',m.grantor::regrole::text,'admin',m.admin_option,
  'inherit',m.inherit_option,'set',m.set_option)) from pg_auth_members m where m.roleid='juntia_figures_reader'::regrole),
  '[{"member":"postgres","grantor":"supabase_admin","admin":true,"inherit":false,"set":false}]'::jsonb,
  '008 lector · sin miembros salvo la fila automática de la plataforma (postgres, sin inherit ni set)');
select ok(not pg_has_role('postgres','juntia_figures_reader','USAGE') and not pg_has_role('postgres','juntia_figures_reader','SET'),
  '008 lector · postgres no hereda ni puede asumir el rol (permiso temporal revocado)');
select is(has_schema_privilege('juntia_figures_reader',s,p),p='USAGE','008 lector · '||p||' sobre '||s)
 from unnest(array['juntia_data','juntia_private']) s cross join unnest(array['USAGE','CREATE']) p;
select is(has_column_privilege('juntia_figures_reader','juntia_data.distribution_shared_figures',col,'SELECT'),
 col in ('user_id','group_id','kind','month','seq','part','recorded_at','amount_minor','changes_figure'),'008 lector · select de la columna '||col)
 from unnest(array['revision_id','user_id','group_id','kind','month','seq','part','recorded_at','amount_minor','changes_figure','written_on','created_at']) col;
select is((select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace cross join unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) p
 where n.nspname in ('public','juntia_data') and c.relkind in ('r','v','m') and has_table_privilege('juntia_figures_reader',c.oid,p)),0::bigint,
 '008 lector · ningún privilegio de tabla entera en public ni juntia_data');
select ok(not has_any_column_privilege('juntia_figures_reader','juntia_data.'||t,'SELECT'),'008 lector · nada de '||t)
 from unnest(array['group_members','groups','profiles','transactions','distributions','distribution_revisions','distribution_allocations','distribution_provision_marks']) t;
select is((select jsonb_agg(p.proname::text order by p.proname) from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname in ('public','juntia_private') and p.proowner<>'juntia_figures_reader'::regrole and has_function_privilege('juntia_figures_reader',p.oid,'EXECUTE')),
 '["active_couple_id","active_partner_id","current_uid","distribution_today","shares_couple_with"]'::jsonb,'008 lector · execute exactamente sobre sus cinco auxiliares (A1; opción 4 de la revalidación 2: active_couple_id en lugar de is_couple_member)');
select is((select jsonb_agg(format('%s.%s',n.nspname,p.proname)) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where p.proowner='juntia_figures_reader'::regrole),
 '["juntia_private.distribution_figures"]'::jsonb,'008 lector · dueño solo de distribution_figures');
select is((select count(*) from pg_class where relowner='juntia_figures_reader'::regrole),0::bigint,'008 lector · no posee tablas');
select is((select jsonb_agg(policyname::text order by policyname) from pg_policies where schemaname='juntia_data' and tablename='distribution_shared_figures' and cmd in ('SELECT','ALL')),
 '["distribution_shared_figures_owner_read","distribution_shared_figures_reader_read"]'::jsonb,'008 cifra · exactamente dos políticas de select');
select ok(not has_table_privilege('authenticated','juntia_data.group_members','INSERT'),'008 sin cambios de P0 en group_members');
-- distribution_today: dueño postgres; nadie de la app la puede reemplazar (precisión de la ronda 2 de GPT).
select is((select pg_get_userbyid(proowner)::text from pg_proc where oid='juntia_private.distribution_today()'::regprocedure),'postgres','008 today · dueño postgres');
select ok(not has_schema_privilege(r,'juntia_private','CREATE'),'008 today · '||r||' sin create sobre juntia_private')
 from unnest(array['authenticated','juntia_writer','juntia_figures_reader']) r;
set local role authenticated;
select throws_ok($$create or replace function juntia_private.distribution_today() returns date language sql return '2000-01-01'::date$$,'42501',null,
 '008 today · authenticated no la reemplaza');
reset role;
-- juntia_writer y juntia_figures_reader no tienen usage sobre el esquema de pgTAP: el intento se anota y se afirma después.
create temp table today_res(r text,st text);
grant insert on today_res to juntia_writer;
create function pg_temp.try_replace_today() returns text language plpgsql as $t$
begin
 execute $q$create or replace function juntia_private.distribution_today() returns date language sql return '2000-01-01'::date$q$;
 return 'ok';
exception when others then return sqlstate;
end $t$;
grant execute on function pg_temp.try_replace_today() to juntia_writer;
set local role juntia_writer;
insert into today_res values('juntia_writer',pg_temp.try_replace_today());
reset role;
-- juntia_figures_reader no se puede asumir (postgres no tiene SET sobre él, arriba): su parte la cubren «sin create sobre
-- juntia_private» y que el dueño es postgres; solo el dueño puede reemplazar una función.
select is(t.st,'42501','008 today · '||t.r||' no la reemplaza') from today_res t order by t.r;
-- El horizonte literal de las lecturas está atado a la constante (17b lo prueba con comportamiento).
select is(juntia_private.distribution_horizon_months(),12,'008 horizonte · la constante que repiten las lecturas como literal');
-- =====================================================================================================================
-- 009 · Créditos y deudas (T005): matriz de rol efectivo (ADR-022 §5; plan R5, R6). Las seis escrituras privadas son
-- definer de juntia_writer; el cálculo y la base común, invoker con execute solo para juntia_writer; las lecturas, invoker.
-- =====================================================================================================================
create temp table credit_matrix(sig regprocedure,granted text[],definer boolean);
insert into credit_matrix values
 ('public.create_credit(text,text,text,text,text,date,text,integer,text,text,integer,date,integer,text,uuid)',array['authenticated'],false),
 ('public.update_credit(text,uuid,integer,text,text,text,date,text,integer,text,text,integer,date,integer,text,uuid,boolean,boolean)',array['authenticated'],false),
 ('public.archive_credit(text,uuid,integer)',array['authenticated'],false),
 ('public.credit_record_event(text,uuid,integer,text,date,text,text,boolean,integer)',array['authenticated'],false),
 ('public.void_credit_event(text,uuid,integer,uuid)',array['authenticated'],false),
 ('public.set_credit_shares(text,uuid,integer,jsonb)',array['authenticated'],false),
 ('public.credits_screen(text)',array['authenticated'],false),
 ('public.credit_detail(uuid)',array['authenticated'],false),
 ('juntia_private.create_credit(text,text,text,text,text,date,text,integer,text,text,integer,date,integer,text,uuid)',array['authenticated','juntia_writer'],true),
 ('juntia_private.update_credit(text,uuid,integer,text,text,text,date,text,integer,text,text,integer,date,integer,text,uuid,boolean,boolean)',array['authenticated','juntia_writer'],true),
 ('juntia_private.archive_credit(text,uuid,integer)',array['authenticated','juntia_writer'],true),
 ('juntia_private.credit_record_event(text,uuid,integer,text,date,text,text,boolean,integer)',array['authenticated','juntia_writer'],true),
 ('juntia_private.void_credit_event(text,uuid,integer,uuid)',array['authenticated','juntia_writer'],true),
 ('juntia_private.set_credit_shares(text,uuid,integer,jsonb)',array['authenticated','juntia_writer'],true),
 ('juntia_private.credit_json(juntia_data.credits)',array['authenticated'],false),
 ('juntia_private.credit_event_json(juntia_data.credit_events)',array['authenticated'],false),
 ('juntia_private.credit_shares_json(uuid)',array['authenticated'],false),
 ('juntia_private.credit_read_raise(text,text,text)',array['authenticated'],false),
 ('juntia_private.credit_rate_is_exact(integer,numeric)',array['juntia_writer'],false),
 ('juntia_private.credit_due_date(date,integer,integer)',array['juntia_writer'],false),
 ('juntia_private.credit_theoretical(numeric,integer,numeric)',array['juntia_writer'],false),
 ('juntia_private.credit_schedule(jsonb,jsonb)',array['juntia_writer'],false),
 ('juntia_private.credit_validate(jsonb,jsonb,date,date)',array['juntia_writer'],false),
 ('juntia_private.credit_raise_violation(jsonb)',array['juntia_writer'],false),
 ('juntia_private.credit_amount(text,boolean)',array['juntia_writer'],false),
 ('juntia_private.credit_lock(uuid,integer)',array['juntia_writer'],false),
 ('juntia_private.credit_events_of(uuid)',array['juntia_writer'],false),
 ('juntia_private.credit_finish(text,text,juntia_data.credits,jsonb,text,uuid,text,jsonb)',array['juntia_writer'],false);
select is(has_function_privilege(r,m.sig,'EXECUTE'),r=any(m.granted),'009 matriz: '||r||' sobre '||m.sig::text)
 from credit_matrix m cross join unnest(array['authenticated','anon','juntia_writer','juntia_membership','juntia_figures_reader']) r
 where not (r='juntia_writer' and m.sig::text like 'public.%');
select is((select prosecdef from pg_proc where oid=m.sig),m.definer,'009 definer solo en las seis escrituras privadas: '||m.sig::text) from credit_matrix m;
select is((select pg_get_userbyid(proowner)::text from pg_proc where oid=m.sig),case when m.definer then 'juntia_writer' else 'postgres' end,'009 dueño de '||m.sig::text)
 from credit_matrix m;
select is((select proconfig from pg_proc where oid=m.sig),array['search_path=""'],'009 search_path vacío: '||m.sig::text) from credit_matrix m;
select is((select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','juntia_private')
  and (p.proname like 'credit%' or p.proname like '%\_credit%') and p.prorettype<>'trigger'::regtype and p.oid<>all(select sig from credit_matrix)
  -- 010: vincular y desvincular un bien con un crédito son de Patrimonio (su matriz, más abajo).
  and p.proname not in ('link_credit_to_item','unlink_credit_from_item')),0::bigint,
 '009 ninguna función de créditos fuera de la matriz');
select ok(not p.prosecdef and not has_function_privilege(r,p.oid,'EXECUTE'),'009 trigger invoker sin execute: '||r||'.'||p.proname)
 from pg_proc p join pg_namespace n on n.oid=p.pronamespace cross join unnest(array['anon','authenticated','juntia_writer','juntia_figures_reader']) r
 where n.nspname='juntia_private' and p.prorettype='trigger'::regtype and p.proname like 'credit%';
select is(has_table_privilege(r,'juntia_data.'||t,p),r='authenticated' and p='SELECT','009 grant exacto '||r||' '||t||' '||p)
 from unnest(array['anon','authenticated']) r cross join unnest(array['credits','credit_events','credit_shares']) t
 cross join unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) p;
select is(has_table_privilege('juntia_writer','juntia_data.'||t,p),p in ('SELECT','INSERT'),'009 writer sin delete ni truncate '||t||' '||p)
 from unnest(array['credits','credit_events','credit_shares']) t cross join unnest(array['SELECT','INSERT','DELETE','TRUNCATE','REFERENCES','TRIGGER']) p;
select ok(c.relrowsecurity,'009 RLS: '||c.relname) from pg_class c where c.oid in ('juntia_data.credits'::regclass,'juntia_data.credit_events'::regclass,'juntia_data.credit_shares'::regclass);
-- Ninguna lectura de rol efectivo authenticated nombra lo que authenticated no puede ejecutar (F173-4a).
select ok(pg_get_functiondef(m.sig) !~ '(current_uid|month_bogota|today_bogota|clock_timestamp)','009 sin auxiliares prohibidas en '||m.sig::text)
 from credit_matrix m where not m.definer and 'authenticated'=any(m.granted);
-- =====================================================================================================================
-- 010 · Cuentas, activos y patrimonio (T007): matriz de rol efectivo (ADR-023 §4 y §6; data-model.md, «Escrituras» y
-- «Lecturas»). Las ocho escrituras privadas son definer de juntia_writer; la base común, invoker con execute solo para
-- juntia_writer; las lecturas y sus auxiliares, invoker con execute para authenticated.
-- =====================================================================================================================
create temp table net_worth_matrix(sig regprocedure,granted text[],definer boolean);
insert into net_worth_matrix values
 ('public.create_net_worth_item(text,text,text,text,text,text,text,text,date,text,text,text,date)',array['authenticated'],false),
 ('public.update_net_worth_item(text,uuid,integer,text,text,text,text,text,date,text,text)',array['authenticated'],false),
 ('public.archive_net_worth_item(text,uuid,integer)',array['authenticated'],false),
 ('public.set_net_worth_item_shares(text,uuid,integer,jsonb)',array['authenticated'],false),
 ('public.record_net_worth_snapshots(text,jsonb)',array['authenticated'],false),
 ('public.void_net_worth_snapshot(text,uuid)',array['authenticated'],false),
 ('public.link_credit_to_item(text,uuid,integer,uuid)',array['authenticated'],false),
 ('public.unlink_credit_from_item(text,uuid,integer,uuid)',array['authenticated'],false),
 ('public.net_worth_screen(text)',array['authenticated'],false),
 ('public.net_worth_item_detail(uuid)',array['authenticated'],false),
 ('juntia_private.create_net_worth_item(text,text,text,text,text,text,text,text,date,text,text,text,date)',array['authenticated','juntia_writer'],true),
 ('juntia_private.update_net_worth_item(text,uuid,integer,text,text,text,text,text,date,text,text)',array['authenticated','juntia_writer'],true),
 ('juntia_private.archive_net_worth_item(text,uuid,integer)',array['authenticated','juntia_writer'],true),
 ('juntia_private.set_net_worth_item_shares(text,uuid,integer,jsonb)',array['authenticated','juntia_writer'],true),
 ('juntia_private.record_net_worth_snapshots(text,jsonb)',array['authenticated','juntia_writer'],true),
 ('juntia_private.void_net_worth_snapshot(text,uuid)',array['authenticated','juntia_writer'],true),
 ('juntia_private.link_credit_to_item(text,uuid,integer,uuid)',array['authenticated','juntia_writer'],true),
 ('juntia_private.unlink_credit_from_item(text,uuid,integer,uuid)',array['authenticated','juntia_writer'],true),
 ('juntia_private.net_worth_item_json(juntia_data.net_worth_items)',array['authenticated'],false),
 ('juntia_private.net_worth_snapshot_json(juntia_data.net_worth_snapshots)',array['authenticated'],false),
 ('juntia_private.net_worth_shares_json(uuid)',array['authenticated'],false),
 ('juntia_private.net_worth_list_item_json(juntia_data.net_worth_items)',array['authenticated'],false),
 ('juntia_private.net_worth_read_raise(text,text,text)',array['authenticated'],false),
 ('juntia_private.net_worth_amount(text,boolean)',array['juntia_writer'],false),
 ('juntia_private.net_worth_check_fields(text,text,text,text,text,text,date,bigint,bigint)',array['juntia_writer'],false),
 ('juntia_private.net_worth_lock(uuid,integer)',array['juntia_writer'],false),
 ('juntia_private.net_worth_current_snapshot(uuid)',array['juntia_writer'],false),
 ('juntia_private.net_worth_finish(text,text,juntia_data.net_worth_items,text,jsonb,jsonb)',array['juntia_writer'],false);
select is(has_function_privilege(r,m.sig,'EXECUTE'),r=any(m.granted),'010 matriz: '||r||' sobre '||m.sig::text)
 from net_worth_matrix m cross join unnest(array['authenticated','anon','juntia_writer','juntia_membership','juntia_figures_reader']) r
 where not (r='juntia_writer' and m.sig::text like 'public.%');
select is((select prosecdef from pg_proc where oid=m.sig),m.definer,'010 definer solo en las ocho escrituras privadas: '||m.sig::text) from net_worth_matrix m;
select is((select pg_get_userbyid(proowner)::text from pg_proc where oid=m.sig),case when m.definer then 'juntia_writer' else 'postgres' end,'010 dueño de '||m.sig::text)
 from net_worth_matrix m;
select is((select proconfig from pg_proc where oid=m.sig),array['search_path=""'],'010 search_path vacío: '||m.sig::text) from net_worth_matrix m;
select is((select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','juntia_private')
  and p.proname ~ '(net_worth|credit_to_item|credit_from_item)' and p.prorettype<>'trigger'::regtype and p.oid<>all(select sig from net_worth_matrix)),0::bigint,
 '010 ninguna función de patrimonio fuera de la matriz');
select ok(not p.prosecdef and not has_function_privilege(r,p.oid,'EXECUTE'),'010 trigger invoker sin execute: '||r||'.'||p.proname)
 from pg_proc p join pg_namespace n on n.oid=p.pronamespace cross join unnest(array['anon','authenticated','juntia_writer','juntia_figures_reader']) r
 where n.nspname='juntia_private' and p.prorettype='trigger'::regtype and p.proname like 'net_worth%';
select is((select count(*)::int from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='juntia_private' and p.prorettype='trigger'::regtype
  and p.proname like 'net_worth%'),6,'010 seis funciones de trigger propias (identidad, fotos, foto nueva, participación, su suma y vínculo)');
select is(has_table_privilege(r,'juntia_data.'||t,p),r='authenticated' and p='SELECT','010 grant exacto '||r||' '||t||' '||p)
 from unnest(array['anon','authenticated']) r cross join unnest(array['net_worth_items','net_worth_snapshots','net_worth_item_shares','net_worth_credit_links']) t
 cross join unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) p;
select is(has_table_privilege('juntia_writer','juntia_data.'||t,p),p in ('SELECT','INSERT') or (t='net_worth_credit_links' and p='DELETE'),
 '010 writer: select e insert; delete solo del vínculo (desvincular) '||t||' '||p)
 from unnest(array['net_worth_items','net_worth_snapshots','net_worth_item_shares','net_worth_credit_links']) t
 cross join unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) p;
select is(has_column_privilege('juntia_writer','juntia_data.'||c.table_name,c.column_name,'UPDATE'),
 (c.table_name='net_worth_items' and c.column_name in ('item_type','name','note','legal_holder','availability','maturity_date','final_price_minor','acquisition_minor',
   'status','archived_at','version','updated_by','updated_at'))
 or (c.table_name='net_worth_snapshots' and c.column_name in ('voided_at','voided_by'))
 or (c.table_name='net_worth_item_shares' and c.column_name='percent'),
 '010 writer actualiza solo lo editable: '||c.table_name||'.'||c.column_name)
 from information_schema.columns c where c.table_schema='juntia_data' and c.table_name like 'net\_worth\_%';
select ok(c.relrowsecurity,'010 RLS: '||c.relname) from pg_class c where c.oid in ('juntia_data.net_worth_items'::regclass,'juntia_data.net_worth_snapshots'::regclass,
 'juntia_data.net_worth_item_shares'::regclass,'juntia_data.net_worth_credit_links'::regclass);
select is((select count(*)::int from pg_class c where c.relnamespace='juntia_data'::regnamespace and c.relkind='r' and c.relname like 'net\_worth\_%'),4,
 '010 cuatro tablas, ni una más');
-- Ninguna lectura de rol efectivo authenticated nombra lo que authenticated no puede ejecutar (F173-4a).
select ok(pg_get_functiondef(m.sig) !~ '(current_uid|month_bogota|today_bogota|clock_timestamp)','010 sin auxiliares prohibidas en '||m.sig::text)
 from net_worth_matrix m where not m.definer and 'authenticated'=any(m.granted);
-- =====================================================================================================================
-- 011 · Flujo y liquidez (T007): matriz de rol efectivo (ADR-024 §6; data-model.md, «Escrituras» y «Lecturas»). Las tres
-- escrituras privadas son definer de juntia_writer; la base común, invoker con execute solo para juntia_writer; la lectura
-- y sus auxiliares, invoker con execute para authenticated.
-- =====================================================================================================================
create temp table cash_flow_matrix(sig regprocedure,granted text[],definer boolean);
insert into cash_flow_matrix values
 ('public.link_goal_to_account(text,uuid,uuid,integer)',array['authenticated'],false),
 ('public.unlink_goal_from_account(text,uuid,integer)',array['authenticated'],false),
 ('public.declare_essential_expense(text,text,text,uuid,date)',array['authenticated'],false),
 ('public.cash_flow_month(text,date)',array['authenticated'],false),
 ('public.cash_flow_export()',array['authenticated'],false),
 ('juntia_private.link_goal_to_account(text,uuid,uuid,integer)',array['authenticated','juntia_writer'],true),
 ('juntia_private.unlink_goal_from_account(text,uuid,integer)',array['authenticated','juntia_writer'],true),
 ('juntia_private.declare_essential_expense(text,text,text,uuid,date)',array['authenticated','juntia_writer'],true),
 ('juntia_private.cash_flow_occurrence_json(uuid,text,text,integer,date,integer,text,integer,text,text,text,text,text,text,uuid)',array['authenticated'],false),
 ('juntia_private.cash_flow_read_raise(text,text,text)',array['authenticated'],false),
 ('juntia_private.cash_flow_amount(text)',array['juntia_writer'],false),
 ('juntia_private.cash_flow_lock_goal(uuid)',array['juntia_writer'],false),
 ('juntia_private.cash_flow_check_account(juntia_data.savings_goals,uuid)',array['juntia_writer'],false);
select is(has_function_privilege(r,m.sig,'EXECUTE'),r=any(m.granted),'011 matriz: '||r||' sobre '||m.sig::text)
 from cash_flow_matrix m cross join unnest(array['authenticated','anon','juntia_writer','juntia_membership','juntia_figures_reader']) r
 where not (r='juntia_writer' and m.sig::text like 'public.%');
select is((select prosecdef from pg_proc where oid=m.sig),m.definer,'011 definer solo en las tres escrituras privadas: '||m.sig::text) from cash_flow_matrix m;
select is((select pg_get_userbyid(proowner)::text from pg_proc where oid=m.sig),case when m.definer then 'juntia_writer' else 'postgres' end,'011 dueño de '||m.sig::text)
 from cash_flow_matrix m;
select is((select proconfig from pg_proc where oid=m.sig),array['search_path=""'],'011 search_path vacío: '||m.sig::text) from cash_flow_matrix m;
select is((select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','juntia_private')
  and p.proname ~ '(cash_flow|goal_to_account|goal_from_account|essential_expense)' and p.prorettype<>'trigger'::regtype and p.oid<>all(select sig from cash_flow_matrix)),0::bigint,
 '011 ninguna función de flujo fuera de la matriz');
select ok(not p.prosecdef and not has_function_privilege(r,p.oid,'EXECUTE'),'011 trigger invoker sin execute: '||r||'.'||p.proname)
 from pg_proc p join pg_namespace n on n.oid=p.pronamespace cross join unnest(array['anon','authenticated','juntia_writer','juntia_figures_reader']) r
 where n.nspname='juntia_private' and p.prorettype='trigger'::regtype and p.proname in ('goal_account_links_guard','essential_expense_guard');
select is(has_table_privilege(r,'juntia_data.'||t,p),r='authenticated' and p='SELECT','011 grant exacto '||r||' '||t||' '||p)
 from unnest(array['anon','authenticated']) r cross join unnest(array['goal_account_links','essential_expense_declarations']) t
 cross join unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) p;
select is(has_table_privilege('juntia_writer','juntia_data.'||t,p),p in ('SELECT','INSERT'),'011 writer: select e insert, sin delete '||t||' '||p)
 from unnest(array['goal_account_links','essential_expense_declarations']) t
 cross join unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) p;
select is(has_column_privilege('juntia_writer','juntia_data.'||c.table_name,c.column_name,'UPDATE'),
 c.table_name='goal_account_links' and c.column_name in ('item_id','version','updated_by','updated_at'),
 '011 writer actualiza solo el vínculo (cuenta, versión, autoría): '||c.table_name||'.'||c.column_name)
 from information_schema.columns c where c.table_schema='juntia_data' and c.table_name in ('goal_account_links','essential_expense_declarations');
select ok(c.relrowsecurity,'011 RLS: '||c.relname) from pg_class c where c.oid in ('juntia_data.goal_account_links'::regclass,'juntia_data.essential_expense_declarations'::regclass);
select ok(pg_get_functiondef(m.sig) !~ '(current_uid|month_bogota|today_bogota|clock_timestamp)','011 sin auxiliares prohibidas en '||m.sig::text)
 from cash_flow_matrix m where not m.definer and 'authenticated'=any(m.granted);
-- =====================================================================================================================
-- 012 · Proyecciones y escenarios (T007): matriz de rol efectivo (ADR-025; data-model.md, «Escrituras» y «Lecturas»).
-- Las cuatro escrituras privadas son definer de juntia_writer; las auxiliares de la frontera, invoker solo para
-- juntia_writer; las lecturas y sus auxiliares, invoker con execute para authenticated.
-- =====================================================================================================================
create temp table projection_matrix(sig regprocedure,granted text[],definer boolean);
insert into projection_matrix values
 ('public.projection_declare_base_assumptions(text,text,text,integer,uuid,text[],boolean,text,text,text)',array['authenticated'],false),
 ('public.projection_set_asset_mark(text,uuid,uuid,integer)',array['authenticated'],false),
 ('public.projection_save_scenario(text,text,text,integer,jsonb,uuid,integer)',array['authenticated'],false),
 ('public.projection_delete_scenario(text,uuid,integer)',array['authenticated'],false),
 ('public.projection_inputs(text,integer,uuid[])',array['authenticated'],false),
 ('public.projection_export()',array['authenticated'],false),
 ('juntia_private.projection_declare_base_assumptions(text,text,uuid,text[],text,text,text,text,boolean,integer)',array['authenticated','juntia_writer'],true),
 ('juntia_private.projection_set_asset_mark(text,uuid,uuid,integer)',array['authenticated','juntia_writer'],true),
 ('juntia_private.projection_save_scenario(text,text,text,integer,jsonb,uuid,integer)',array['authenticated','juntia_writer'],true),
 ('juntia_private.projection_delete_scenario(text,uuid,integer)',array['authenticated','juntia_writer'],true),
 ('juntia_private.projection_adjustment_json(juntia_data.projection_adjustments)',array['authenticated'],false),
 ('juntia_private.projection_read_raise(text,text,text)',array['authenticated'],false),
 ('juntia_private.projection_minor(text,text)',array['juntia_writer'],false),
 ('juntia_private.projection_day(text,text)',array['juntia_writer'],false),
 ('juntia_private.projection_adjustment_row(uuid,jsonb)',array['juntia_writer'],false);
select is(has_function_privilege(r,m.sig,'EXECUTE'),r=any(m.granted),'012 matriz: '||r||' sobre '||m.sig::text)
 from projection_matrix m cross join unnest(array['authenticated','anon','juntia_writer','juntia_membership','juntia_figures_reader']) r
 where not (r='juntia_writer' and m.sig::text like 'public.%');
select is((select prosecdef from pg_proc where oid=m.sig),m.definer,'012 definer solo en las cuatro escrituras privadas: '||m.sig::text) from projection_matrix m;
select is((select pg_get_userbyid(proowner)::text from pg_proc where oid=m.sig),case when m.definer then 'juntia_writer' else 'postgres' end,'012 dueño de '||m.sig::text)
 from projection_matrix m;
select is((select proconfig from pg_proc where oid=m.sig),array['search_path=""'],'012 search_path vacío: '||m.sig::text) from projection_matrix m;
select is((select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','juntia_private')
  and p.proname like 'projection\_%' and p.prorettype<>'trigger'::regtype and p.oid<>all(select sig from projection_matrix)),0::bigint,
 '012 ninguna función de proyecciones fuera de la matriz');
select ok(not p.prosecdef and not has_function_privilege(r,p.oid,'EXECUTE'),'012 trigger invoker sin execute: '||r||'.'||p.proname)
 from pg_proc p join pg_namespace n on n.oid=p.pronamespace cross join unnest(array['anon','authenticated','juntia_writer','juntia_figures_reader']) r
 where n.nspname='juntia_private' and p.prorettype='trigger'::regtype and p.proname in ('projection_assumptions_guard','projection_marks_guard','projection_adjustments_guard',
  'projection_adjustments_positions');
create temp table projection_tables(t text);
insert into projection_tables values ('projection_base_assumptions'),('projection_asset_payment_marks'),('projection_scenarios'),('projection_adjustments');
select is(has_table_privilege(r,'juntia_data.'||t,p),r='authenticated' and p='SELECT','012 grant exacto '||r||' '||t||' '||p)
 from unnest(array['anon','authenticated']) r cross join projection_tables
 cross join unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) p;
select is(has_table_privilege('juntia_writer','juntia_data.'||t,p),p in ('SELECT','INSERT') or (p='DELETE' and t in ('projection_scenarios','projection_adjustments')),
 '012 writer: select e insert; delete solo en el escenario y sus ajustes '||t||' '||p)
 from projection_tables cross join unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) p;
select is(has_column_privilege('juntia_writer','juntia_data.'||c.table_name,c.column_name,'UPDATE'),
 (c.table_name='projection_asset_payment_marks' and c.column_name in ('item_id','version','updated_by','updated_at'))
  or (c.table_name='projection_scenarios' and c.column_name in ('name','horizon_months','version','updated_by','updated_at'))
  or (c.table_name='projection_adjustments' and c.column_name='position'),
 '012 writer actualiza solo lo que cambia: '||c.table_name||'.'||c.column_name)
 from information_schema.columns c where c.table_schema='juntia_data' and c.table_name in (select t from projection_tables);
select ok(c.relrowsecurity,'012 RLS: '||c.relname) from pg_class c join pg_namespace n on n.oid=c.relnamespace
 where n.nspname='juntia_data' and c.relname in (select t from projection_tables);
select is((select count(*)::int from pg_class c where c.relnamespace='juntia_data'::regnamespace and c.relkind='r' and c.relname like 'projection\_%'),4,
 '012 cuatro tablas, ni una más');
select ok(pg_get_functiondef(m.sig) !~ '(current_uid|month_bogota|today_bogota|clock_timestamp)','012 sin auxiliares prohibidas en '||m.sig::text)
 from projection_matrix m where not m.definer and 'authenticated'=any(m.granted);
select * from finish();
rollback;
