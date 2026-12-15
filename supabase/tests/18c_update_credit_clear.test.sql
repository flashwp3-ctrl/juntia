-- 009 · Créditos y deudas · pgTAP de la corrección de update_credit (C1 del plan de uso real; docs/BACKLOG_MVP2.md).
-- Migración 20261215120000_update_credit_clear_signals.sql: el seguro y el vínculo con la recurrencia distinguen «no lo
-- toco» (el campo llega nulo: se conserva lo guardado) de «lo quito» (p_clear_insurance, p_clear_recurring_rule).
-- Los cuatro casos pedidos: omitir el campo lo conserva, la señal lo quita, un valor nuevo lo reemplaza y otro usuario no
-- puede; más la contradicción (valor y señal a la vez), la idempotencia con las señales en la huella, la auditoría y que
-- la firma vieja ya no existe. Ana y Bruno forman la pareja; Carla no tiene pareja. Todo ficticio. Termina en rollback.
begin;
select no_plan();
set local timezone to 'America/Bogota';

select tests.create_user('a0090000-0000-4000-8000-0000000000c1','ana.c1@seed.test');
select tests.create_user('b0090000-0000-4000-8000-0000000000c2','bruno.c1@seed.test');
select tests.create_user('c0090000-0000-4000-8000-0000000000c3','carla.c1@seed.test');
select tests.seed_couple('90090000-0000-4000-8000-0000000000c0','a0090000-0000-4000-8000-0000000000c1','b0090000-0000-4000-8000-0000000000c2');

create function pg_temp.err(q text) returns text language plpgsql as $$
declare st text; msg text; det text;
begin
 execute q; return 'ok';
exception when others then
 get stacked diagnostics st=returned_sqlstate,msg=message_text,det=pg_exception_detail;
 return st||'|'||msg||'|'||coalesce(det,'');
end $$;
create temp table k(name text primary key,v jsonb);
create function pg_temp.id(n text) returns uuid language sql stable return (select coalesce((v->>'credit_id'),(v->>'rule_id'))::uuid from k where name=n);
grant execute on function pg_temp.err(text),pg_temp.id(text) to authenticated;
grant select,insert on k to authenticated;
-- Editar el crédito `n` con las condiciones de S1 (sin cambios) y los argumentos del seguro y del vínculo en `extra`.
create function pg_temp.upd(p_key text,n text,p_ver integer,extra text default '') returns text language sql stable
 return format($q$select public.update_credit(%L,%L,%s,'Hipoteca',null,'disbursement','2010-01-10','9500000000',108000,'8583006947708344','103835800',180,
  '2010-02-10',10%s)$q$,p_key,pg_temp.id(n),p_ver,extra);
grant execute on function pg_temp.upd(text,text,integer,text) to authenticated;
-- Lo guardado del crédito `n`, leído como dueño.
create function pg_temp.state(n text) returns jsonb language sql stable
 return (select jsonb_build_object('insurance',c.insurance_minor,'rule',c.recurring_rule_id,'version',c.version) from juntia_data.credits c where c.id=pg_temp.id(n));
create function pg_temp.audits(n text) returns bigint language sql stable
 return (select count(*) from juntia_data.audit_events where entity_id=pg_temp.id(n));

-- =====================================================================================================================
-- La firma: una sola versión de cada función, la de 18 argumentos, con los mismos privilegios que la de origen.
-- =====================================================================================================================
select is((select count(*) from pg_proc where proname='update_credit' and pronamespace='public'::regnamespace),1::bigint,'firma · un solo public.update_credit');
select is((select count(*) from pg_proc where proname='update_credit' and pronamespace='juntia_private'::regnamespace),1::bigint,'firma · un solo juntia_private.update_credit');
select is(to_regprocedure('public.update_credit(text,uuid,integer,text,text,text,date,text,integer,text,text,integer,date,integer,text,uuid)'),null,
 'firma · la de 16 argumentos ya no existe');
select is((select jsonb_build_object('definer',p.prosecdef,'owner',pg_get_userbyid(p.proowner),'config',p.proconfig)
  from pg_proc p where p.oid='juntia_private.update_credit(text,uuid,integer,text,text,text,date,text,integer,text,text,integer,date,integer,text,uuid,boolean,boolean)'::regprocedure),
 jsonb_build_object('definer',true,'owner','juntia_writer','config',array['search_path=""']),'firma · la privada, definer de juntia_writer con search_path vacío');
select is((select p.prosecdef from pg_proc p where p.oid='public.update_credit(text,uuid,integer,text,text,text,date,text,integer,text,text,integer,date,integer,text,uuid,boolean,boolean)'::regprocedure),
 false,'firma · el envoltorio public, invoker');
select ok(has_function_privilege('authenticated','public.update_credit(text,uuid,integer,text,text,text,date,text,integer,text,text,integer,date,integer,text,uuid,boolean,boolean)','execute')
 and not has_function_privilege('anon','public.update_credit(text,uuid,integer,text,text,text,date,text,integer,text,text,integer,date,integer,text,uuid,boolean,boolean)','execute'),
 'privilegios · authenticated ejecuta el envoltorio; anon no');

-- =====================================================================================================================
-- Montaje: Ana, en Yo, con seguro inicial de $85.000 y vinculado a su regla; una segunda regla para reemplazar.
-- =====================================================================================================================
select tests.authenticate_as('a0090000-0000-4000-8000-0000000000c1');
insert into k select 'regla_1',public.create_recurring_rule(gen_random_uuid()::text,'expense','me',null,'month',1,((current_date-80)::text),'{"ref_day":10}',null,null,
 '{"name":"Cuota de la hipoteca","amount_kind":"fixed","amount_minor":"103835800","category_id":"home"}');
insert into k select 'regla_2',public.create_recurring_rule(gen_random_uuid()::text,'expense','me',null,'month',1,((current_date-80)::text),'{"ref_day":10}',null,null,
 '{"name":"Cuota nueva de la hipoteca","amount_kind":"fixed","amount_minor":"103835800","category_id":"home"}');
insert into k select 'yo',public.create_credit(gen_random_uuid()::text,'me','Hipoteca',null,'disbursement','2010-01-10','9500000000',108000,'8583006947708344',
 '103835800',180,'2010-02-10',10,'8500000',pg_temp.id('regla_1'));
insert into k select 'nos',public.create_credit(gen_random_uuid()::text,'us','Hipoteca',null,'disbursement','2010-01-10','9500000000',108000,'8583006947708344',
 '103835800',180,'2010-02-10',10,'8500000',null);
reset role;
select is(pg_temp.state('yo'),jsonb_build_object('insurance',8500000,'rule',pg_temp.id('regla_1'),'version',1),'montaje · seguro y vínculo guardados');

-- =====================================================================================================================
-- 1. Omitir el campo lo conserva (el defecto: antes guardaba 0 y quitaba el vínculo).
-- =====================================================================================================================
select tests.authenticate_as('a0090000-0000-4000-8000-0000000000c1');
select is(pg_temp.err(pg_temp.upd('33333333-0009-4000-8000-0000000000c1','yo',1)),'ok','omitir · los dos campos ausentes');
reset role;
select is(pg_temp.state('yo'),jsonb_build_object('insurance',8500000,'rule',pg_temp.id('regla_1'),'version',2),'omitir · se conservan el seguro y el vínculo');
select is((select "after"->'insurance_minor' from juntia_data.audit_events where entity_id=pg_temp.id('yo') and action='update' and ("after"->>'version')::int=2),
 '"8500000"'::jsonb,'omitir · la auditoría registra el seguro que queda, no un 0');
select is((select ("after"->>'recurring_rule_id')::uuid from juntia_data.audit_events where entity_id=pg_temp.id('yo') and action='update' and ("after"->>'version')::int=2),
 pg_temp.id('regla_1'),'omitir · la auditoría registra el vínculo que queda');
select tests.authenticate_as('a0090000-0000-4000-8000-0000000000c1');
select is(pg_temp.err(pg_temp.upd('33333333-0009-4000-8000-0000000000c2','yo',2,',null,null')),'ok','omitir · los dos nulos explícitos, sin señal');
select is(pg_temp.err(pg_temp.upd('33333333-0009-4000-8000-0000000000c3','yo',3,',null,null,null,null')),'ok','omitir · las señales nulas valen como false');
reset role;
select is(pg_temp.state('yo'),jsonb_build_object('insurance',8500000,'rule',pg_temp.id('regla_1'),'version',4),'omitir · nulos: se conservan');

-- =====================================================================================================================
-- 2. Un valor nuevo lo reemplaza.
-- =====================================================================================================================
select tests.authenticate_as('a0090000-0000-4000-8000-0000000000c1');
select is(pg_temp.err(pg_temp.upd('33333333-0009-4000-8000-0000000000c4','yo',4,format(',%L,%L','4000000',pg_temp.id('regla_2')))),'ok','reemplazar · seguro y regla nuevos');
reset role;
select is(pg_temp.state('yo'),jsonb_build_object('insurance',4000000,'rule',pg_temp.id('regla_2'),'version',5),'reemplazar · guardados');
select tests.authenticate_as('a0090000-0000-4000-8000-0000000000c1');
select is(pg_temp.err(pg_temp.upd('33333333-0009-4000-8000-0000000000c5','yo',5,',''0''')),'ok','reemplazar · un "0" explícito');
reset role;
select is(pg_temp.state('yo'),jsonb_build_object('insurance',0,'rule',pg_temp.id('regla_2'),'version',6),'reemplazar · "0" guarda 0 y conserva el vínculo');
select tests.authenticate_as('a0090000-0000-4000-8000-0000000000c1');
select is(pg_temp.err(pg_temp.upd('33333333-0009-4000-8000-0000000000c6','yo',6,',''8500000''')),'ok','reemplazar · vuelve el seguro');
reset role;

-- =====================================================================================================================
-- 3. La señal lo quita. Y pedir a la vez un valor y quitarlo es contradictorio: JT704 sin escribir.
-- =====================================================================================================================
create temp table fp as select pg_temp.state('yo') s,pg_temp.audits('yo') a;
select tests.authenticate_as('a0090000-0000-4000-8000-0000000000c1');
select is(pg_temp.err(pg_temp.upd('33333333-0009-4000-8000-0000000000c7','yo',7,',''4000000'',null,p_clear_insurance=>true')),'JT704|creditInvalid|shape',
 'contradicción · seguro y señal de quitarlo');
select is(pg_temp.err(pg_temp.upd('33333333-0009-4000-8000-0000000000c8','yo',7,format(',null,%L,p_clear_recurring_rule=>true',pg_temp.id('regla_1')))),
 'JT704|creditInvalid|shape','contradicción · regla y señal de quitarla');
reset role;
select is(jsonb_build_object('s',pg_temp.state('yo'),'a',pg_temp.audits('yo')),(select jsonb_build_object('s',s,'a',a) from fp),'contradicción · nada escrito');

select tests.authenticate_as('a0090000-0000-4000-8000-0000000000c1');
select is(pg_temp.err(pg_temp.upd('33333333-0009-4000-8000-0000000000c9','yo',7,',p_clear_insurance=>true')),'ok','quitar · solo el seguro');
reset role;
select is(pg_temp.state('yo'),jsonb_build_object('insurance',0,'rule',pg_temp.id('regla_2'),'version',8),'quitar · el seguro en 0; el vínculo se conserva');
select tests.authenticate_as('a0090000-0000-4000-8000-0000000000c1');
select is(pg_temp.err(pg_temp.upd('33333333-0009-4000-8000-0000000000ca','yo',8,',''8500000'',p_clear_recurring_rule=>true')),'ok','quitar · solo el vínculo');
reset role;
select is(pg_temp.state('yo'),jsonb_build_object('insurance',8500000,'rule',null,'version',9),'quitar · el vínculo nulo; el seguro, el recibido');
select tests.authenticate_as('a0090000-0000-4000-8000-0000000000c1');
select is(pg_temp.err(pg_temp.upd('33333333-0009-4000-8000-0000000000cb','yo',9,format(',null,%L',pg_temp.id('regla_1')))),'ok','quitar · se vuelve a vincular');
select is(pg_temp.err(pg_temp.upd('33333333-0009-4000-8000-0000000000cc','yo',10,',p_clear_insurance=>true,p_clear_recurring_rule=>true')),'ok','quitar · los dos a la vez');
reset role;
select is(pg_temp.state('yo'),jsonb_build_object('insurance',0,'rule',null,'version',11),'quitar · seguro en 0 y vínculo nulo');
select is((select "after"-'start_date'-'first_due_date'-'name'-'start_kind'-'principal_minor'-'rate_ea_millionths'-'installment_minor'-'term_months'-'pay_day'
  from juntia_data.audit_events where entity_id=pg_temp.id('yo') and action='update' and ("after"->>'version')::int=11),
 jsonb_build_object('version',11,'status','active','insurance_minor','0','recurring_rule_id',null),'quitar · la auditoría registra lo quitado');
select is((select count(*) from juntia_data.audit_events where entity_id=pg_temp.id('yo') and action='update'),10::bigint,'auditoría · una por edición aceptada');
select is((select jsonb_agg(distinct visible_to_user_id) from juntia_data.audit_events where entity_id=pg_temp.id('yo')),
 '["a0090000-0000-4000-8000-0000000000c1"]'::jsonb,'auditoría · Yo de Ana, visible solo para Ana');

-- Idempotencia: la misma clave devuelve lo guardado; la misma clave con otra señal es otra carga (JT008).
select tests.authenticate_as('a0090000-0000-4000-8000-0000000000c1');
select is(pg_temp.err(pg_temp.upd('33333333-0009-4000-8000-0000000000cc','yo',10,',p_clear_insurance=>true,p_clear_recurring_rule=>true')),'ok',
 'idempotencia · la misma clave y la misma carga');
select is(split_part(pg_temp.err(pg_temp.upd('33333333-0009-4000-8000-0000000000cc','yo',10,',p_clear_insurance=>true')),'|',1),'JT008',
 'idempotencia · la misma clave sin la señal del vínculo es otra carga');
reset role;
select is(pg_temp.state('yo'),jsonb_build_object('insurance',0,'rule',null,'version',11),'idempotencia · nada escrito de nuevo');

-- =====================================================================================================================
-- 4. Otro usuario no puede: ni quitar ni reemplazar en lo ajeno; el mismo error que lo inexistente, sin escribir.
-- =====================================================================================================================
select tests.authenticate_as('a0090000-0000-4000-8000-0000000000c1');
select is(pg_temp.err(pg_temp.upd('33333333-0009-4000-8000-0000000000d1','yo',11,format(',''8500000'',%L',pg_temp.id('regla_1')))),'ok','montaje · Ana deja seguro y vínculo');
reset role;
create temp table fp2 as select pg_temp.state('yo') s,pg_temp.audits('yo') a,pg_temp.state('nos') ns,pg_temp.audits('nos') na;
select tests.authenticate_as('b0090000-0000-4000-8000-0000000000c2');
select is(pg_temp.err(pg_temp.upd('33333333-0009-4000-8000-0000000000d2','yo',12,',p_clear_insurance=>true,p_clear_recurring_rule=>true')),'JT701|creditNotFound|',
 'otro usuario · Bruno no quita el seguro ni el vínculo del Yo de Ana');
select is(pg_temp.err(pg_temp.upd('33333333-0009-4000-8000-0000000000d3','yo',12,',''100''')),'JT701|creditNotFound|','otro usuario · ni los reemplaza');
select is(pg_temp.err(pg_temp.upd('33333333-0009-4000-8000-0000000000d4','yo',12)),'JT701|creditNotFound|','otro usuario · ni edita omitiéndolos');
select tests.authenticate_as('c0090000-0000-4000-8000-0000000000c3');
select is(pg_temp.err(pg_temp.upd('33333333-0009-4000-8000-0000000000d5','nos',1,',p_clear_insurance=>true')),'JT701|creditNotFound|',
 'otro usuario · Carla no quita el seguro del de la pareja');
select is(pg_temp.err(pg_temp.upd('33333333-0009-4000-8000-0000000000d6','yo',12,',p_clear_recurring_rule=>true')),'JT701|creditNotFound|',
 'otro usuario · ni el vínculo del Yo de Ana');
reset role;
select is(jsonb_build_object('s',pg_temp.state('yo'),'a',pg_temp.audits('yo'),'ns',pg_temp.state('nos'),'na',pg_temp.audits('nos')),
 (select jsonb_build_object('s',s,'a',a,'ns',ns,'na',na) from fp2),'otro usuario · nada escrito');

-- En Nosotros, el integrante de la pareja sí puede (la privacidad no cambia): Bruno quita el seguro del crédito compartido
-- omitiendo el vínculo, que sigue nulo.
select tests.authenticate_as('b0090000-0000-4000-8000-0000000000c2');
select is(pg_temp.err(pg_temp.upd('33333333-0009-4000-8000-0000000000d7','nos',1,',p_clear_insurance=>true')),'ok','Nosotros · Bruno quita el seguro del compartido');
reset role;
select is(pg_temp.state('nos'),jsonb_build_object('insurance',0,'rule',null,'version',2),'Nosotros · seguro en 0, sin vínculo');
select is((select visible_to_user_id from juntia_data.audit_events where entity_id=pg_temp.id('nos') and action='update'),null,'auditoría · Nosotros, visible para los dos');

select * from finish();
rollback;
