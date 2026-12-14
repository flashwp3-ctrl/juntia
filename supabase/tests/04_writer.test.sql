-- ADR-013 [V] 1: «RLS se aplica a juntia_writer» y la implementación llamada por
-- SQL directo como authenticated conserva autorización e identidad (T012).
begin;
select no_plan();
select is((select rolcanlogin or rolbypassrls or rolsuper from pg_roles where rolname='juntia_writer'), false, '[V1] writer sin LOGIN, BYPASSRLS ni superusuario');
select is((select pg_get_userbyid(relowner) from pg_class where oid='juntia_data.profiles'::regclass), 'postgres', '[V1] writer no es dueño de profiles');
select ok((select relrowsecurity from pg_class where oid='juntia_data.profiles'::regclass), '[V1] profiles con RLS');
select is((select jsonb_agg(p.proname::text order by p.proname) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='juntia_private' and p.prosecdef and p.proowner='juntia_writer'::regrole),
  '["accept_invitation", "approve_usage_request", "archive_credit", "archive_goal", "archive_net_worth_item", "cancel_invitation", "cancel_usage_request", "change_recurring_frequency", "clear_distribution_adjustment", "clear_distribution_adjustment_at", "close_outing", "complete_first_entry", "complete_goal", "confirm_contribution_occurrence", "confirm_expense_occurrence", "confirm_income_occurrence", "contribute_to_goal", "create_budget", "create_capture_preset", "create_capture_preset_from_transaction", "create_credit", "create_expense_with_goal", "create_expense_with_goal_in_outing", "create_goal", "create_invitation", "create_net_worth_item", "create_outing", "create_recurring_rule", "create_shared_expense", "create_shared_expense_in_outing", "create_transaction", "create_transaction_in_outing", "credit_record_event", "declare_essential_expense", "delete_capture_preset", "delete_outing", "delete_recurring_rule", "dismiss_home_pending", "end_recurring_rule", "ensure_profile", "link_credit_to_item", "link_goal_to_account", "link_occurrence", "lock_goal_resume", "outing_tags_cascade_audit", "pause_recurring_rule", "preview_invitation", "projection_declare_base_assumptions", "projection_delete_scenario", "projection_save_scenario", "projection_set_asset_mark", "record_net_worth_snapshots", "regenerate_invitation", "register_settlement", "reject_usage_request", "remove_goal_usage", "reopen_outing", "resume_recurring_rule", "save_distribution_adjustment", "save_distribution_adjustment_at", "save_distribution_standing", "save_distribution_standing_at", "set_credit_shares", "set_expense_outing", "set_net_worth_item_shares", "set_theme", "skip_occurrence", "tag_expense_internal", "tag_expenses", "unlink_credit_from_item", "unlink_goal_from_account", "unskip_occurrence", "update_budget", "update_capture_preset", "update_credit", "update_display_name", "update_goal", "update_net_worth_item", "update_outing", "update_recurring_rule", "update_shared_expense", "update_transaction", "void_credit_event", "void_goal_entry", "void_net_worth_snapshot", "void_settlement", "void_shared_expense", "void_transaction", "withdraw_from_goal", "write_status"]'::jsonb, '[V1] noventa implementaciones propiedad de writer (012: las cuatro escrituras de Proyecciones; 011: las tres escrituras de Flujo; 010: las ocho escrituras de Patrimonio; 009: las seis escrituras de Créditos; 008: las tres escrituras de la distribución y sus tres núcleos; 006: diez de Planes, la función interna de etiquetar y el trigger de la cascada; Mover a Pareja y su Deshacer pasan a juntia_outing_relay; 007: trece escrituras de Recurrentes y lock_goal_resume; PR B: dismiss_home_pending; PR C: las cuatro escrituras de los Atajos)');
select tests.create_user('11111111-1111-4111-8111-111111111111','sara@seed.test');
select tests.create_user('22222222-2222-4222-8222-222222222222','tomas@seed.test');
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated","email":"sara@seed.test","user_metadata":{"display_name":" Sara "}}';
select is(juntia_private.ensure_profile()->>'display_name', 'Sara', '[V1] implementación directa crea a quien llama');
select is(public.ensure_profile()->>'display_name', 'Sara', '[V1] entrada pública idempotente');
reset role;
select is((select user_id from juntia_data.profiles), '11111111-1111-4111-8111-111111111111'::uuid, '[V1] la fila corresponde al sub');
-- Sonda desechable que conserva el mecanismo real definer de writer, como el preflight R1.
grant create on schema tests to juntia_writer;
create function tests.foreign_profile() returns void language plpgsql security definer set search_path='' as $$
begin insert into juntia_data.profiles(user_id,display_name) values ('22222222-2222-4222-8222-222222222222','Intrusión'); end; $$;
alter function tests.foreign_profile() owner to juntia_writer;
grant execute on function tests.foreign_profile() to authenticated;
revoke create on schema tests from juntia_writer;
set local role authenticated;
select throws_ok('select tests.foreign_profile()', '42501', 'new row violates row-level security policy for table "profiles"', '[V1] definer de writer no puede crear a otra persona');
set local "request.jwt.claims" = '{}';
select throws_ok('select juntia_private.ensure_profile()', 'JT001', 'notAuthenticated', '[V1] sin identidad se rechaza');
reset role;
set local role juntia_writer;
select set_config('tests.current_uid', coalesce(juntia_private.current_uid()::text,'null'), true);
reset role;
select is(current_setting('tests.current_uid'), 'null', '[V1] current_uid null sin claims');
-- T017 / [V1] definitiva: RLS y bloqueo sobre las tres tablas controladas.
select ok(relrowsecurity and relowner<>'juntia_writer'::regrole,'[V1] RLS y dueño separado: '||relname)
from pg_class where oid in ('juntia_data.transactions'::regclass,'juntia_data.audit_events'::regclass,'juntia_data.idempotency_records'::regclass);
insert into juntia_data.transactions(id,type,created_by,owner_user_id,amount_minor,category_id,transaction_date)
values('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','expense','11111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-111111111111',4500000,'transport','2026-10-03');
grant usage on schema extensions to juntia_writer;
set local role juntia_writer;
set local "request.jwt.claims" = '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}';
select is((with locked as (select id from juntia_data.transactions where id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' for update) select count(*) from locked),0::bigint,'[V1] no bloquea gasto ajeno');
select throws_ok($$insert into juntia_data.transactions(type,created_by,owner_user_id,amount_minor,category_id,transaction_date) values('expense','11111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-111111111111',100,'transport','2026-10-03')$$,'42501',null,'[V1] no inserta movimiento ajeno');
select throws_ok($$insert into juntia_data.audit_events(id,actor_user_id,entity_type,entity_id,action) values(gen_random_uuid(),'11111111-1111-4111-8111-111111111111','transaction','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','create')$$,'42501',null,'[V1] no atribuye auditoría ajena');
select throws_ok($$insert into juntia_data.idempotency_records(actor_user_id,action,idempotency_key,request_fingerprint) values('11111111-1111-4111-8111-111111111111','create_transaction',gen_random_uuid(),'fp')$$,'42501',null,'[V1] no inserta clave ajena');
set local "request.jwt.claims" = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}';
select is((with locked as (select id from juntia_data.transactions where id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' for update) select count(*) from locked),1::bigint,'[V1] bloquea gasto propio');
reset role;
select * from finish();
rollback;
