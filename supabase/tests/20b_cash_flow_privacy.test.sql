-- 011 · Flujo y liquidez · pgTAP de privacidad (PR A, T006). ADR-024 §5 y §6; data-model.md; FR-070 a FR-074; V3. Con tres
-- cuentas (Ana y Bruno en pareja; Carla sola): ningún dato de Yo lo lee la pareja ni un tercero, tampoco por recuentos,
-- errores, vínculos, la versión exacta y la condición de una regla privada, ni cash_flow_month; un contexto ajeno y uno
-- inexistente dan el mismo error; vincular una meta de Yo con una cuenta de Nosotros, o al revés, se rechaza; una meta o
-- una cuenta ajena dan el mismo error que una inexistente, sin escribir ni auditar. La lectura de Nosotros es idéntica,
-- byte a byte, antes y después de que cada uno escriba lo suyo. Todo por las funciones reales. Todo ficticio. Rollback.
begin;
select no_plan();
set local timezone to 'America/Bogota';

select tests.create_user('a0110000-0000-4000-8000-0000000000b1','ana.flujopriv@seed.test');
select tests.create_user('b0110000-0000-4000-8000-0000000000b2','bruno.flujopriv@seed.test');
select tests.create_user('c0110000-0000-4000-8000-0000000000b3','carla.flujopriv@seed.test');
select tests.seed_couple('90110000-0000-4000-8000-0000000000b0','a0110000-0000-4000-8000-0000000000b1','b0110000-0000-4000-8000-0000000000b2');

create function pg_temp.err(q text) returns text language plpgsql as $$
declare st text; msg text; det text;
begin
 execute q; return 'ok';
exception when others then
 get stacked diagnostics st=returned_sqlstate,msg=message_text,det=pg_exception_detail;
 return st||'|'||msg||'|'||coalesce(det,'');
end $$;
create temp table k(name text primary key,v jsonb);
create function pg_temp.id(n text) returns uuid language sql stable
 return (select coalesce(v->>'id',v->>'item_id',v->>'rule_id',v->>'declaration_id')::uuid from k where name=n);
grant execute on function pg_temp.err(text),pg_temp.id(text) to authenticated;
grant select,insert on k to authenticated;
create temp table rd(name text primary key,s jsonb);
grant insert on rd to authenticated;
create function pg_temp.rd(n text) returns jsonb language sql stable return (select s from rd where name=n);
create function pg_temp.month() returns date language sql stable return date_trunc('month',(statement_timestamp() at time zone 'America/Bogota'))::date;
grant execute on function pg_temp.month() to authenticated;
create function pg_temp.counts() returns jsonb language sql stable
 return jsonb_build_object('links',(select count(*) from juntia_data.goal_account_links),
  'essential',(select count(*) from juntia_data.essential_expense_declarations));
grant execute on function pg_temp.counts() to authenticated;
create function pg_temp.goal(p_ctx text,p_name text,p_type text) returns jsonb language sql
 return public.create_goal(gen_random_uuid()::text,p_ctx,p_name,p_type,'1000000000',null);
create function pg_temp.acct(p_ctx text,p_name text) returns jsonb language sql
 return public.create_net_worth_item(gen_random_uuid()::text,p_ctx,'account','savings',p_name,p_first_amount_minor=>'500000000',p_first_as_of_date=>current_date-3);
grant execute on function pg_temp.goal(text,text,text),pg_temp.acct(text,text) to authenticated;
-- Lo que hay escrito de los vínculos y el gasto esencial: para «rechaza sin escribir ni auditar».
create function pg_temp.footprint() returns jsonb language sql stable
 return jsonb_build_object('links',(select jsonb_agg(jsonb_build_object('g',goal_id,'i',item_id,'v',version) order by goal_id) from juntia_data.goal_account_links),
  'essential',(select count(*) from juntia_data.essential_expense_declarations),
  'audit',(select count(*) from juntia_data.audit_events where entity_type in ('goal_account_link','essential_expense')),
  'keys',(select count(*) from juntia_data.idempotency_records where action in ('link_goal_to_account','unlink_goal_from_account','declare_essential_expense')));

-- =====================================================================================================================
-- Montaje, primera parte: lo de Nosotros (Ana) y la lectura de Nosotros ANTES de lo privado de cada uno.
-- =====================================================================================================================
select tests.authenticate_as('a0110000-0000-4000-8000-0000000000b1');
insert into k select 'meta_nos',pg_temp.goal('us','Emergencias de los dos','emergency');
insert into k select 'cuenta_nos',pg_temp.acct('us','Cuenta de los dos');
insert into k select 'link_nos',public.link_goal_to_account(gen_random_uuid()::text,pg_temp.id('meta_nos'),pg_temp.id('cuenta_nos'),null);
insert into k select 'ess_nos',public.declare_essential_expense(gen_random_uuid()::text,'us','300000000',null,null);
insert into rd values('ana_us_antes',public.cash_flow_month('us',pg_temp.month()));
select tests.authenticate_as('b0110000-0000-4000-8000-0000000000b2');
insert into rd values('bruno_us_antes',public.cash_flow_month('us',pg_temp.month()));

-- Montaje, segunda parte: lo privado de cada uno.
select tests.authenticate_as('b0110000-0000-4000-8000-0000000000b2');
insert into k select 'meta_bruno',pg_temp.goal('me','Fondo secreto de Bruno','emergency');
insert into k select 'cuenta_bruno',pg_temp.acct('me','Ahorros secretos de Bruno');
insert into k select 'link_bruno',public.link_goal_to_account(gen_random_uuid()::text,pg_temp.id('meta_bruno'),pg_temp.id('cuenta_bruno'),null);
insert into k select 'ess_bruno',public.declare_essential_expense(gen_random_uuid()::text,'me','170000000',null,null);
insert into k select 'bono_bruno',public.create_recurring_rule(gen_random_uuid()::text,'income','me',null,'month',1,date_trunc('month',current_date)::date::text,'{"ref_day":28}',null,null,
 '{"name":"Bono secreto de Bruno","amount_kind":"unknown","income_type":"extraordinary","certainty":"conditional","condition_text":"si Bruno cierra el trato secreto"}');
insert into k select 'cuotas_bruno',public.create_recurring_rule(gen_random_uuid()::text,'expense','me',null,'month',1,date_trunc('month',current_date)::date::text,'{"ref_day":28}',null,6,
 '{"name":"Cuotas secretas de Bruno","amount_kind":"fixed","amount_minor":"35000000","category_id":"home"}');
select tests.authenticate_as('a0110000-0000-4000-8000-0000000000b1');
insert into k select 'meta_ana',pg_temp.goal('me','Fondo de Ana','emergency');
insert into k select 'meta_ana2',pg_temp.goal('me','Viaje de Ana','travel');
insert into k select 'cuenta_ana',pg_temp.acct('me','Ahorros de Ana');
insert into k select 'link_ana',public.link_goal_to_account(gen_random_uuid()::text,pg_temp.id('meta_ana'),pg_temp.id('cuenta_ana'),null);
insert into k select 'ess_ana',public.declare_essential_expense(gen_random_uuid()::text,'me','195000000',null,null);
insert into k select 'bono_ana',public.create_recurring_rule(gen_random_uuid()::text,'income','me',null,'month',1,date_trunc('month',current_date)::date::text,'{"ref_day":28}',null,null,
 '{"name":"Bono de Ana","amount_kind":"unknown","income_type":"extraordinary","certainty":"conditional","condition_text":"si Ana cumple la meta"}');
select tests.authenticate_as('c0110000-0000-4000-8000-0000000000b3');
insert into k select 'meta_carla',pg_temp.goal('me','Fondo de Carla','emergency');
insert into k select 'cuenta_carla',pg_temp.acct('me','Ahorros de Carla');
reset role;
select is((select count(*) from k where pg_temp.id(name) is not null),18::bigint,'montaje · metas, cuentas, vínculos, declaraciones y reglas creadas');

-- =====================================================================================================================
-- La lectura (V3): nada del Yo del otro, tampoco la condición de su regla, ni por recuentos.
-- =====================================================================================================================
select tests.authenticate_as('a0110000-0000-4000-8000-0000000000b1');
insert into rd values('ana_me',public.cash_flow_month('me',pg_temp.month())),('ana_us',public.cash_flow_month('us',pg_temp.month())),
 ('ana_counts',pg_temp.counts());
select tests.authenticate_as('b0110000-0000-4000-8000-0000000000b2');
insert into rd values('bruno_me',public.cash_flow_month('me',pg_temp.month())),('bruno_us',public.cash_flow_month('us',pg_temp.month())),
 ('bruno_counts',pg_temp.counts());
select tests.authenticate_as('c0110000-0000-4000-8000-0000000000b3');
insert into rd values('carla_me',public.cash_flow_month('me',pg_temp.month())),('carla_counts',pg_temp.counts());
reset role;

select ok(pg_temp.rd('ana_me')::text !~ '(Bruno|Carla|secret)','lectura me · Ana no ve nada del Yo de Bruno ni de Carla, ni un nombre ni una condición');
select ok(pg_temp.rd('ana_us')::text !~ '(Bruno|Carla|secret)','lectura us · Ana no ve nada del Yo de Bruno ni de Carla');
select ok(pg_temp.rd('bruno_us')::text !~ '(de Ana|Ana cumple|Carla)','lectura us · Bruno no ve nada del Yo de Ana ni de Carla');
select ok(pg_temp.rd('bruno_me')::text !~ '(de Ana|Ana cumple|Carla)','lectura me · Bruno no ve nada del Yo de Ana');
select ok(pg_temp.rd('carla_me')::text !~ '(Ana|Bruno|de los dos)','lectura me · Carla no ve nada de la pareja');
select ok((select bool_and(position(pg_temp.id(n)::text in pg_temp.rd('ana_me')::text)=0 and position(pg_temp.id(n)::text in pg_temp.rd('ana_us')::text)=0)
  from unnest(array['meta_bruno','cuenta_bruno','ess_bruno','bono_bruno','cuotas_bruno','meta_carla','cuenta_carla']) n),
 'lectura · ningún id del Yo de Bruno o de Carla aparece en lo que lee Ana');
select ok((select bool_and(position(pg_temp.id(n)::text in pg_temp.rd('bruno_us')::text)=0)
  from unnest(array['meta_ana','meta_ana2','cuenta_ana','ess_ana','bono_ana']) n),'lectura us · ningún id del Yo de Ana en lo que lee Bruno');
select is(pg_temp.rd('ana_counts'),jsonb_build_object('links',2,'essential',2),'recuentos · Ana ve su vínculo y el de Nosotros, su declaración y la de Nosotros');
select is(pg_temp.rd('bruno_counts'),jsonb_build_object('links',2,'essential',2),'recuentos · Bruno, lo suyo y lo de Nosotros');
select is(pg_temp.rd('carla_counts'),jsonb_build_object('links',0,'essential',0),'recuentos · Carla, nada');
-- La condición de una regla privada sale de SU versión, y solo para su dueña.
select is((select jsonb_agg(x->>'condition_text') from jsonb_array_elements(pg_temp.rd('ana_me')->'versions') x where x->>'condition_text' is not null),
 '["si Ana cumple la meta"]'::jsonb,'versión exacta · Ana lee la condición de su ingreso condicional');
select is((select count(*) from jsonb_array_elements(pg_temp.rd('bruno_us')->'versions') x where x->>'condition_text' is not null),0::bigint,
 'versión exacta · en Nosotros no hay condición que leer');
-- Lo de Nosotros sí se ve, desde quien lee.
select is((select jsonb_agg(x->>'item_id') from jsonb_array_elements(pg_temp.rd('bruno_us')->'links') x),jsonb_build_array(pg_temp.id('cuenta_nos')::text),
 'lectura us · Bruno ve el vínculo de Nosotros');
select is(pg_temp.rd('bruno_us')->'essential'->0->>'amount_minor','300000000','lectura us · Bruno ve la declaración de Nosotros, como texto');
-- F191-01: el autor de la vigente de Nosotros (la declaró Ana) viaja desde quien lee; la meta, con su nombre y su estado.
select is(pg_temp.rd('ana_us')->'essential'->0->>'author','me','lectura us · Ana lee su declaración de Nosotros como «me»');
select is(pg_temp.rd('bruno_us')->'essential'->0->>'author','partner','lectura us · Bruno lee la de Ana como «partner», sin ids');
select is((select jsonb_agg(jsonb_build_array(x->>'name',x->>'status')) from jsonb_array_elements(pg_temp.rd('bruno_us')->'goals') x
  where x->>'id'=pg_temp.id('meta_nos')::text),'[["Emergencias de los dos","active"]]'::jsonb,'lectura us · la meta vinculada, con su nombre y su estado');
select is(pg_temp.rd('ana_me')->'essential'->0->>'amount_minor','195000000','lectura me · Ana ve su declaración');
select is(pg_temp.rd('carla_me')->'essential','[]'::jsonb,'lectura me · Carla no ha declarado');
select is(pg_temp.rd('ana_me')->'members','[{"person":"me","join_order":1},{"person":"partner","join_order":2}]'::jsonb,'integrantes · desde quien lee, sin ids');
select is(pg_temp.rd('carla_me')->'members','[]'::jsonb,'integrantes · Carla, sin pareja');
select ok(position('b0110000-0000-4000-8000-0000000000b2' in pg_temp.rd('ana_us')::text)=0 and position('a0110000-0000-4000-8000-0000000000b1' in pg_temp.rd('bruno_us')::text)=0,
 'lectura us · ningún id de persona: «me» y «partner»');
-- Igualdad byte a byte (F9): la lectura de Nosotros no cambia por lo privado de cada uno.
select is(pg_temp.rd('ana_us'),pg_temp.rd('ana_us_antes'),'F9 · la lectura de Nosotros de Ana es idéntica antes y después de lo privado de los dos');
select is(pg_temp.rd('bruno_us'),pg_temp.rd('bruno_us_antes'),'F9 · la de Bruno también');
select ok(not (pg_temp.rd('ana_me') ? 'total') and not (pg_temp.rd('ana_me') ? 'available') and not (pg_temp.rd('ana_me') ? 'coverage'),
 'lectura · la base no calcula cifras de flujo ni de disponibilidad (DEC-R17)');

-- Un contexto ajeno da el mismo error que uno inexistente (FR-070).
select tests.authenticate_as('c0110000-0000-4000-8000-0000000000b3');
insert into rd select 'carla_us_err',to_jsonb(pg_temp.err('select public.cash_flow_month(''us'',date_trunc(''month'',current_date)::date)'));
insert into rd select 'carla_x_err',to_jsonb(pg_temp.err('select public.cash_flow_month(''los dos'',date_trunc(''month'',current_date)::date)'));
reset role;
select is(pg_temp.rd('carla_us_err')#>>'{}','JT904|cashFlowInvalid|context','contexto · Nosotros sin pareja: JT904');
select is(pg_temp.rd('carla_us_err'),pg_temp.rd('carla_x_err'),'contexto · Nosotros sin pareja da el mismo error que un contexto inexistente');

-- =====================================================================================================================
-- Escrituras sobre lo ajeno: el mismo error, código y texto, que sobre lo inexistente; sin escribir ni auditar.
-- =====================================================================================================================
create temp table fp as select pg_temp.footprint() as f;
create temp table pair(d text,ajeno text,inexistente text);
create temp table carla_us(e text);
grant insert on pair to authenticated;
grant insert on carla_us to authenticated;
select tests.authenticate_as('a0110000-0000-4000-8000-0000000000b1');
insert into pair select 'vincular la meta de Bruno',
 pg_temp.err(format($q$select public.link_goal_to_account(gen_random_uuid()::text,%L,%L,null)$q$,pg_temp.id('meta_bruno'),pg_temp.id('cuenta_ana'))),
 pg_temp.err(format($q$select public.link_goal_to_account(gen_random_uuid()::text,%L,%L,null)$q$,gen_random_uuid(),pg_temp.id('cuenta_ana')));
insert into pair select 'vincular con la cuenta de Bruno',
 pg_temp.err(format($q$select public.link_goal_to_account(gen_random_uuid()::text,%L,%L,null)$q$,pg_temp.id('meta_ana2'),pg_temp.id('cuenta_bruno'))),
 pg_temp.err(format($q$select public.link_goal_to_account(gen_random_uuid()::text,%L,%L,null)$q$,pg_temp.id('meta_ana2'),gen_random_uuid()));
insert into pair select 'desvincular la meta de Bruno',
 pg_temp.err(format($q$select public.unlink_goal_from_account(gen_random_uuid()::text,%L,1)$q$,pg_temp.id('meta_bruno'))),
 pg_temp.err(format($q$select public.unlink_goal_from_account(gen_random_uuid()::text,%L,1)$q$,gen_random_uuid()));
select tests.authenticate_as('c0110000-0000-4000-8000-0000000000b3');
insert into pair select 'Carla desvincula la meta de la pareja',
 pg_temp.err(format($q$select public.unlink_goal_from_account(gen_random_uuid()::text,%L,1)$q$,pg_temp.id('meta_nos'))),
 pg_temp.err(format($q$select public.unlink_goal_from_account(gen_random_uuid()::text,%L,1)$q$,gen_random_uuid()));
insert into pair select 'Carla vincula su meta con la cuenta de la pareja',
 pg_temp.err(format($q$select public.link_goal_to_account(gen_random_uuid()::text,%L,%L,null)$q$,pg_temp.id('meta_carla'),pg_temp.id('cuenta_nos'))),
 pg_temp.err(format($q$select public.link_goal_to_account(gen_random_uuid()::text,%L,%L,null)$q$,pg_temp.id('meta_carla'),gen_random_uuid()));
-- DB-B5 del #191: declarar en Nosotros sin pareja no tiene un «inexistente» con el que compararse (comparar la llamada consigo
-- misma no probaba nada): se comprueba su código, y el footprint de abajo, que no escribe.
insert into carla_us select pg_temp.err($q$select public.declare_essential_expense(gen_random_uuid()::text,'us','100000',null,null)$q$);
reset role;
select is((select e from carla_us),'JT105|coupleNotActive|','escritura · Carla declara en Nosotros sin pareja: coupleNotActive');
select is(ajeno,inexistente,'escritura · '||d||': lo ajeno da el mismo error que lo inexistente') from pair order by d;
select is(ajeno,case when d like '%cuenta%' then 'JT902|cashFlowAccountNotFound|'
  else 'JT901|cashFlowGoalNotFound|' end,'escritura · '||d||': el código') from pair order by d;
select is(pg_temp.footprint(),(select f from fp),'escritura · ningún rechazo escribió, auditó ni guardó su clave');

-- Mismo contexto (FR-051): una meta de Yo con una cuenta de Nosotros, y al revés, se rechaza sin escribir.
select tests.authenticate_as('a0110000-0000-4000-8000-0000000000b1');
insert into rd select 'yo_con_nos',to_jsonb(pg_temp.err(format($q$select public.link_goal_to_account(gen_random_uuid()::text,%L,%L,null)$q$,
 pg_temp.id('meta_ana2'),pg_temp.id('cuenta_nos'))));
insert into rd select 'nos_con_yo',to_jsonb(pg_temp.err(format($q$select public.link_goal_to_account(gen_random_uuid()::text,%L,%L,1)$q$,
 pg_temp.id('meta_nos'),pg_temp.id('cuenta_ana'))));
reset role;
select is(pg_temp.rd('yo_con_nos')#>>'{}','JT906|cashFlowLinkNotAllowed|','contexto · meta de Yo con cuenta de Nosotros: rechazada');
select is(pg_temp.rd('nos_con_yo')#>>'{}','JT906|cashFlowLinkNotAllowed|','contexto · meta de Nosotros con cuenta de Yo: rechazada');
select is(pg_temp.footprint(),(select f from fp),'contexto · los rechazos no escribieron ni auditaron');

-- La auditoría de lo de Yo la ve solo su dueña; la de Nosotros, los dos (visible_to_user_id nulo).
select is((select jsonb_agg(distinct visible_to_user_id) from juntia_data.audit_events where entity_type='goal_account_link' and entity_id=pg_temp.id('meta_ana')),
 '["a0110000-0000-4000-8000-0000000000b1"]'::jsonb,'auditoría · el vínculo de Yo de Ana, solo para Ana');
select is((select jsonb_agg(distinct visible_to_user_id) from juntia_data.audit_events where entity_type='essential_expense' and entity_id=pg_temp.id('ess_bruno')),
 '["b0110000-0000-4000-8000-0000000000b2"]'::jsonb,'auditoría · la declaración de Yo de Bruno, solo para Bruno');
select is((select jsonb_agg(distinct visible_to_user_id) from juntia_data.audit_events where entity_type in ('goal_account_link','essential_expense')
  and entity_id in (pg_temp.id('meta_nos'),pg_temp.id('ess_nos'))),'[null]'::jsonb,'auditoría · Nosotros, para los dos');

select * from finish();
rollback;
