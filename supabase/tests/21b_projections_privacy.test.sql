-- 012 · Proyecciones y escenarios · pgTAP de privacidad (PR A, T006). ADR-025; data-model.md; V3. Con tres cuentas (Ana y
-- Bruno en pareja; Carla sola): ningún supuesto, marca, escenario ni ajuste de Yo lo lee la pareja ni un tercero, tampoco
-- por recuentos, errores ni projection_inputs; un contexto o un escenario ajeno y uno inexistente dan el mismo error; un
-- ajuste de Nosotros que apunte a algo de Yo se rechaza como un id inexistente; uno de Yo no cambia un gasto ni un bien de
-- Nosotros; la lectura de Nosotros es la misma antes y después de que cada uno escriba lo suyo; un ajuste cuyo elemento se
-- borró se lee igual, sin decir por qué. Todo por las funciones reales. Todo ficticio. Rollback.
begin;
select no_plan();
set local timezone to 'America/Bogota';

select tests.create_user('a0120000-0000-4000-8000-0000000000b1','ana.proypriv@seed.test');
select tests.create_user('b0120000-0000-4000-8000-0000000000b2','bruno.proypriv@seed.test');
select tests.create_user('c0120000-0000-4000-8000-0000000000b3','carla.proypriv@seed.test');
select tests.seed_couple('90120000-0000-4000-8000-0000000000b0','a0120000-0000-4000-8000-0000000000b1','b0120000-0000-4000-8000-0000000000b2');

create function pg_temp.err(q text) returns text language plpgsql as $$
declare st text; msg text; det text;
begin
 execute q; return 'ok';
exception when others then
 get stacked diagnostics st=returned_sqlstate,msg=message_text,det=pg_exception_detail;
 return st||'|'||msg;
end $$;
create temp table k(name text primary key,v jsonb);
create function pg_temp.id(n text) returns uuid language sql stable
 return (select coalesce(v->>'id',v->>'item_id',v->>'rule_id',v->>'scenario_id')::uuid from k where name=n);
create function pg_temp.day(n integer) returns date language sql stable return (statement_timestamp() at time zone 'America/Bogota')::date+n;
create function pg_temp.adj(p_kind text,p_extra jsonb default '{}') returns jsonb language sql
 return jsonb_build_object('id',gen_random_uuid(),'position',1,'kind',p_kind,'starts_on',pg_temp.day(10))||p_extra;
create function pg_temp.inputs(p_ctx text,p_ids uuid[] default null) returns jsonb language sql
 return public.projection_inputs(p_ctx,pg_temp.day(200),p_ids);
create function pg_temp.save(p_ctx text,p_name text,p_adjustments jsonb,p_id uuid default null,p_version integer default null) returns text language sql
 return pg_temp.err(format('select public.projection_save_scenario(gen_random_uuid()::text,%L,%L,12,%L::jsonb,%L,%L)',p_ctx,p_name,p_adjustments,p_id,p_version));
-- Los recuentos de las cuatro tablas, con la RLS de quien pregunta.
create function pg_temp.counts() returns text language sql stable return concat_ws('/',
 (select count(*) from juntia_data.projection_base_assumptions),(select count(*) from juntia_data.projection_asset_payment_marks),
 (select count(*) from juntia_data.projection_scenarios),(select count(*) from juntia_data.projection_adjustments));
create temp table rd(name text primary key,s jsonb);
grant execute on function pg_temp.err(text),pg_temp.id(text),pg_temp.day(integer),pg_temp.adj(text,jsonb),pg_temp.inputs(text,uuid[]),
 pg_temp.save(text,text,jsonb,uuid,integer),pg_temp.counts() to authenticated;
grant select,insert on k,rd to authenticated;

-- Montaje: Nosotros (un gasto, una meta y un bien) y, como Ana, lo suyo.
select tests.authenticate_as('a0120000-0000-4000-8000-0000000000b1');
insert into k select 'arriendo_nos',public.create_recurring_rule(gen_random_uuid()::text,'expense','us',null,'month',1,pg_temp.day(1)::text,
 jsonb_build_object('ref_day',extract(day from pg_temp.day(1))::int),null,null,
 '{"name":"Arriendo","amount_kind":"fixed","amount_minor":"200000000","category_id":"home","payer_user_id":"a0120000-0000-4000-8000-0000000000b1","split_mode":"equal","parts":{"a0120000-0000-4000-8000-0000000000b1":"100000000","b0120000-0000-4000-8000-0000000000b2":"100000000"}}');
insert into k select 'meta_nos',public.create_goal(gen_random_uuid()::text,'us','Casa','home','1000000000',null);
insert into k select 'casa_nos',public.create_net_worth_item(gen_random_uuid()::text,'us','asset','home','Casa de los dos');
reset role;
-- La lectura de Nosotros de cada uno, antes de que exista nada privado.
select tests.authenticate_as('a0120000-0000-4000-8000-0000000000b1');
insert into rd values('nos_ana_antes',pg_temp.inputs('us'));
reset role;
select tests.authenticate_as('b0120000-0000-4000-8000-0000000000b2');
insert into rd values('nos_bruno_antes',pg_temp.inputs('us'));
reset role;

select tests.authenticate_as('a0120000-0000-4000-8000-0000000000b1');
insert into k select 'gym',public.create_recurring_rule(gen_random_uuid()::text,'expense','me',null,'month',1,pg_temp.day(1)::text,
 jsonb_build_object('ref_day',extract(day from pg_temp.day(1))::int),null,6,
 '{"name":"Gimnasio secreto","amount_kind":"fixed","amount_minor":"10000000","category_id":"home"}');
insert into k select 'meta',public.create_goal(gen_random_uuid()::text,'me','Sorpresa secreta','other','1000000000',null);
insert into k select 'casa',public.create_net_worth_item(gen_random_uuid()::text,'me','asset','home','Apartamento secreto');
select lives_ok($q$select public.projection_declare_base_assumptions(gen_random_uuid()::text,'me','fixed',24,null,array['on_demand','term'],true,'7770000')$q$,'Ana declara su base');
select lives_ok(format($q$select public.projection_set_asset_mark(gen_random_uuid()::text,%L,%L)$q$,pg_temp.id('gym'),pg_temp.id('casa')),'Ana marca');
insert into k select 'escenario',public.projection_save_scenario(gen_random_uuid()::text,'me','Plan secreto',12,jsonb_build_array(
 pg_temp.adj('expense_monthly',jsonb_build_object('rule_id',pg_temp.id('gym'),'amount_minor','0')),
 pg_temp.adj('invest','{"amount_minor":"100000000","position":2}')));
select is(pg_temp.counts(),'1/1/1/2','Ana ve lo suyo');
insert into rd values('yo_ana',pg_temp.inputs('me',array[pg_temp.id('escenario')]));
insert into rd values('export_ana',public.projection_export());
reset role;

-- =====================================================================================================================
-- La pareja y un tercero.
-- =====================================================================================================================
select tests.authenticate_as('b0120000-0000-4000-8000-0000000000b2');
insert into rd values('yo_bruno',pg_temp.inputs('me'));
insert into rd values('export_bruno',public.projection_export());
select is(pg_temp.counts(),'0/0/0/0','pareja · ningún recuento de Yo');
select ok((select s::text from rd where name='yo_bruno') !~ '(secret|7770000)','pareja · projection_inputs no trae nada de Ana');
select ok((select s from rd where name='export_bruno')='{"assumptions":[],"marks":[],"scenarios":[]}'::jsonb,'pareja · exportación vacía');
select is(pg_temp.err(format('select pg_temp.inputs(''me'',array[%L]::uuid[])',pg_temp.id('escenario'))),
 pg_temp.err(format('select pg_temp.inputs(''me'',array[%L]::uuid[])',gen_random_uuid())),'pareja · escenario ajeno como inexistente (lectura)');
select is(pg_temp.err(format('select pg_temp.inputs(''me'',array[%L]::uuid[])',pg_temp.id('escenario'))),'JT921|projectionScenarioNotFound','pareja · y es «no encontrado»');
select is(pg_temp.err(format('select pg_temp.inputs(''us'',array[%L]::uuid[])',pg_temp.id('escenario'))),'JT921|projectionScenarioNotFound','pareja · un escenario de Yo no se lee como de Nosotros');
select is(pg_temp.save('me','x','[]',pg_temp.id('escenario'),1),pg_temp.save('me','x','[]',gen_random_uuid(),1),'pareja · guardar sobre lo ajeno como sobre lo inexistente');
select is(pg_temp.err(format('select public.projection_delete_scenario(gen_random_uuid()::text,%L,1)',pg_temp.id('escenario'))),
 pg_temp.err(format('select public.projection_delete_scenario(gen_random_uuid()::text,%L,1)',gen_random_uuid())),'pareja · borrar lo ajeno como lo inexistente');
select is(pg_temp.err(format('select public.projection_set_asset_mark(gen_random_uuid()::text,%L,%L,1)',pg_temp.id('gym'),pg_temp.id('casa_nos'))),
 pg_temp.err(format('select public.projection_set_asset_mark(gen_random_uuid()::text,%L,%L,1)',gen_random_uuid(),pg_temp.id('casa_nos'))),'pareja · marcar lo ajeno como lo inexistente');
select is(pg_temp.save('me','x',jsonb_build_array(pg_temp.adj(x.kind,x.extra))),'JT925|projectionReferenceNotFound','pareja · '||x.why) from (values
 ('expense_monthly',jsonb_build_object('rule_id',pg_temp.id('gym'),'amount_minor','0'),'un ajuste suyo no apunta a una recurrencia de Ana'),
 ('goal_contribution',jsonb_build_object('goal_id',pg_temp.id('meta'),'amount_minor','100','frequency','once'),'ni a una meta de Ana'),
 ('asset_value',jsonb_build_object('item_id',pg_temp.id('casa'),'amount_minor','100'),'ni a un bien de Ana'),
 ('expense_monthly',jsonb_build_object('rule_id',pg_temp.id('arriendo_nos'),'amount_minor','0'),'uno de Yo no cambia un gasto de Nosotros'),
 ('asset_value',jsonb_build_object('item_id',pg_temp.id('casa_nos'),'amount_minor','100'),'uno de Yo no cambia un bien de Nosotros')) x(kind,extra,why);
-- Desde Nosotros, lo de Yo de cualquiera de los dos es como un id inexistente.
select is(pg_temp.save('us','x',jsonb_build_array(pg_temp.adj('expense_monthly',jsonb_build_object('rule_id',pg_temp.id('gym'),'amount_minor','0')))),
 pg_temp.save('us','x',jsonb_build_array(pg_temp.adj('expense_monthly',jsonb_build_object('rule_id',gen_random_uuid(),'amount_minor','0')))),
 'Nosotros · una recurrencia de Yo como un id inexistente');
select is(pg_temp.save('us','x',jsonb_build_array(pg_temp.adj('goal_contribution',jsonb_build_object('goal_id',pg_temp.id('meta'),'amount_minor','100','frequency','once')))),
 'JT925|projectionReferenceNotFound','Nosotros · una meta de Yo');
-- Bruno escribe lo suyo.
select lives_ok($q$select public.projection_declare_base_assumptions(gen_random_uuid()::text,'me','none',36,null,array['restricted'],false)$q$,'Bruno declara su base');
select is(pg_temp.save('me','Plan de Bruno',jsonb_build_array(pg_temp.adj('invest','{"amount_minor":"100"}'))),'ok','Bruno guarda su escenario');
select is(pg_temp.counts(),'1/0/1/1','Bruno ve solo lo suyo');
reset role;

select tests.authenticate_as('c0120000-0000-4000-8000-0000000000b3');
select is(pg_temp.counts(),'0/0/0/0','tercero · ningún recuento');
select is(pg_temp.err('select pg_temp.inputs(''us'')'),'JT923|projectionInvalid','tercero · sin pareja, el contexto no existe');
select is(pg_temp.err(format('select pg_temp.inputs(''me'',array[%L]::uuid[])',pg_temp.id('escenario'))),'JT921|projectionScenarioNotFound','tercero · escenario ajeno');
select is(pg_temp.err(format('select public.projection_delete_scenario(gen_random_uuid()::text,%L,1)',pg_temp.id('escenario'))),'JT921|projectionScenarioNotFound','tercero · borrar');
select ok(pg_temp.inputs('me')::text !~ '(secret|7770000|Arriendo|Casa de los dos)','tercero · nada de la pareja ni de Ana');
select is(pg_temp.save('me','x',jsonb_build_array(pg_temp.adj('goal_contribution',jsonb_build_object('goal_id',pg_temp.id('meta_nos'),'amount_minor','100','frequency','once')))),
 'JT925|projectionReferenceNotFound','tercero · ni a lo de una pareja que no es la suya');
reset role;

-- =====================================================================================================================
-- E9 · Nosotros es igual, byte a byte, antes y después de que cada uno escriba lo suyo.
-- =====================================================================================================================
select tests.authenticate_as('a0120000-0000-4000-8000-0000000000b1');
select is(pg_temp.inputs('us')::text,(select s::text from rd where name='nos_ana_antes'),'E9 · Nosotros para Ana, idéntico');
reset role;
select tests.authenticate_as('b0120000-0000-4000-8000-0000000000b2');
select is(pg_temp.inputs('us')::text,(select s::text from rd where name='nos_bruno_antes'),'E9 · Nosotros para Bruno, idéntico');
reset role;

-- =====================================================================================================================
-- «Sin efecto»: la lectura de un ajuste es la misma antes y después de borrar su elemento.
-- =====================================================================================================================
select tests.authenticate_as('a0120000-0000-4000-8000-0000000000b1');
select lives_ok(format($q$select public.delete_recurring_rule(gen_random_uuid()::text,%L,1,public.recurring_end_preview(%L,'delete',null)->'expected')$q$,
 pg_temp.id('gym'),pg_temp.id('gym')),'Ana borra la recurrencia');
select is(pg_temp.inputs('me',array[pg_temp.id('escenario')])->'selected',(select s->'selected' from rd where name='yo_ana'),'el ajuste se lee igual, sin marca alguna');
select ok(not jsonb_path_exists(pg_temp.inputs('me')->'occurrences','$[*] ? (@.rule_id == $id)',jsonb_build_object('id',pg_temp.id('gym'))),'y su recurrencia ya no está');

select * from finish();
rollback;
