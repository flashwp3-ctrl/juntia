-- 009 · Créditos y deudas · pgTAP de privacidad (PR A, T006). ADR-022 §7; plan R6 y R7; FR-052, FR-070, FR-071.
-- Un crédito de Yo solo lo ve su dueño; uno de Nosotros, los integrantes activos de la pareja; uno ajeno da el mismo
-- error que uno inexistente; el vínculo con una recurrencia que no se ve da el mismo error que una de otro contexto;
-- ninguna lectura menciona el Yo del otro. Todo por las funciones reales, como cada persona. Todo ficticio. Rollback.
begin;
select no_plan();
set local timezone to 'America/Bogota';

select tests.create_user('a0090000-0000-4000-8000-0000000000f1','ana.privada@seed.test');
select tests.create_user('b0090000-0000-4000-8000-0000000000f2','bruno.privado@seed.test');
select tests.create_user('c0090000-0000-4000-8000-0000000000f3','carla.privada@seed.test');
select tests.seed_couple('90090000-0000-4000-8000-0000000000f0','a0090000-0000-4000-8000-0000000000f1','b0090000-0000-4000-8000-0000000000f2');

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
-- Las lecturas de cada persona, guardadas para afirmarlas después como dueño.
create temp table snap(name text primary key,s jsonb);
grant insert on snap to authenticated;
create temp view ana_me as select s from snap where name='ana_me';
create temp view ana_us as select s from snap where name='ana_us';
create temp view ana_detail as select s as d from snap where name='ana_detail';
create temp view bruno_me as select s from snap where name='bruno_me';
create temp view carla_us as select s from snap where name='carla_us';
create function pg_temp.mk(p_ctx text,p_name text,p_rule uuid default null) returns jsonb language sql
 return public.create_credit(gen_random_uuid()::text,p_ctx,p_name,null,'disbursement','2010-01-10','9500000000',108000,'8583006947708344','103835800',180,
  '2010-02-10',10,null,p_rule);
grant execute on function pg_temp.mk(text,text,uuid) to authenticated;

-- Montaje: cada persona crea lo suyo.
select tests.authenticate_as('b0090000-0000-4000-8000-0000000000f2');
insert into k select 'regla_bruno',public.create_recurring_rule(gen_random_uuid()::text,'expense','me',null,'month',1,((current_date-80)::text),'{"ref_day":10}',null,null,
 '{"name":"Cuota del carro de Bruno","amount_kind":"fixed","amount_minor":"90000000","category_id":"home"}');
insert into k select 'yo_bruno',pg_temp.mk('me','Carro de Bruno');
select tests.authenticate_as('a0090000-0000-4000-8000-0000000000f1');
insert into k select 'regla_ana',public.create_recurring_rule(gen_random_uuid()::text,'expense','me',null,'month',1,((current_date-80)::text),'{"ref_day":10}',null,null,
 '{"name":"Cuota de la hipoteca","amount_kind":"fixed","amount_minor":"103835800","category_id":"home"}');
insert into k select 'yo_ana',pg_temp.mk('me','Hipoteca de Ana',pg_temp.id('regla_ana'));
insert into k select 'nos',pg_temp.mk('us','Crédito de los dos');
select tests.authenticate_as('c0090000-0000-4000-8000-0000000000f3');
insert into k select 'yo_carla',pg_temp.mk('me','Libre inversión de Carla');
reset role;
select is((select count(*) from k where pg_temp.id(name) is not null),6::bigint,'montaje · dos reglas y cuatro créditos');

-- =====================================================================================================================
-- Lecturas (R6): la lista y el detalle.
-- =====================================================================================================================
select tests.authenticate_as('a0090000-0000-4000-8000-0000000000f1');
insert into snap values('ana_me',public.credits_screen('me')),('ana_us',public.credits_screen('us')),('ana_detail',public.credit_detail(pg_temp.id('yo_ana')));
select is(pg_temp.err(format('select public.credit_detail(%L)',pg_temp.id('yo_bruno'))),'JT701|creditNotFound|','detalle · el Yo de Bruno da el mismo error que uno inexistente');
select is(pg_temp.err(format('select public.credit_detail(%L)',gen_random_uuid())),'JT701|creditNotFound|','detalle · uno inexistente');
select is(pg_temp.err(format('select public.credit_detail(%L)',pg_temp.id('yo_carla'))),'JT701|creditNotFound|','detalle · el de otra persona fuera de la pareja');
select is(pg_temp.err('select public.credits_screen(''los dos'')'),'JT704|creditInvalid|context','lista · contexto desconocido');
reset role;
select is((select jsonb_agg(x->>'name' order by x->>'name') from ana_me, jsonb_array_elements(s->'credits') x),'["Hipoteca de Ana"]'::jsonb,'lista me · solo el Yo de Ana');
select is((select jsonb_agg(x->>'name') from ana_me, jsonb_array_elements(s->'shared_credits') x),'["Crédito de los dos"]'::jsonb,
 'lista me · los de Nosotros aparte y rotulados, nunca sumados (§7)');
select is((select jsonb_agg(x->>'name') from ana_us, jsonb_array_elements(s->'credits') x),'["Crédito de los dos"]'::jsonb,'lista us · solo los de Nosotros');
select is((select s->'shared_credits' from ana_us),'null'::jsonb,'lista us · sin sección aparte');
select ok((select s::text !~ '(Bruno|Carla)' from ana_me),'lista me · nada del Yo de Bruno ni de Carla, ni siquiera un recuento');
select ok((select s::text !~ '(Bruno|Carla)' from ana_us),'lista us · nada del Yo de Bruno ni de Carla');
select is((select x->'rate_monthly_e18' from ana_me, jsonb_array_elements(s->'credits') x),'"8583006947708344"'::jsonb,'lista · la tasa mensual sale como texto');
select is((select x->'principal_minor' from ana_me, jsonb_array_elements(s->'credits') x),'"9500000000"'::jsonb,'lista · los importes salen como texto');
select is((select jsonb_agg(jsonb_build_object('person',y->>'person','percent',y->'percent','order',y->'join_order') order by y->'join_order')
  from ana_me, jsonb_array_elements(s->'shared_credits') x, jsonb_array_elements(x->'shares') y),
 '[{"order":1,"person":"me","percent":50},{"order":2,"person":"partner","percent":50}]'::jsonb,'responsabilidad · desde quien lee, en orden de ingreso');
select is((select jsonb_build_object('name',d->'recurring'->>'name','paused',d->'recurring'->'paused','registered',d->'recurring'->'registered') from ana_detail),
 jsonb_build_object('name','Cuota de la hipoteca','paused',false,'registered','[]'::jsonb),'detalle · la recurrencia vinculada (FR-054)');

-- Bruno lee el de Nosotros, no el Yo de Ana; Carla no lee nada de la pareja.
select tests.authenticate_as('b0090000-0000-4000-8000-0000000000f2');
insert into snap values('bruno_me',public.credits_screen('me'));
select is(pg_temp.err(format('select public.credit_detail(%L)',pg_temp.id('nos'))),'ok','detalle · Bruno lee el de Nosotros');
select is(pg_temp.err(format('select public.credit_detail(%L)',pg_temp.id('yo_ana'))),'JT701|creditNotFound|','detalle · Bruno no lee el Yo de Ana');
select tests.authenticate_as('c0090000-0000-4000-8000-0000000000f3');
insert into snap values('carla_us',public.credits_screen('us'));
select is(pg_temp.err(format('select public.credit_detail(%L)',pg_temp.id('nos'))),'JT701|creditNotFound|','detalle · Carla no lee el de la pareja');
reset role;
select ok((select s::text !~ '(Hipoteca de Ana|Libre inversión)' from bruno_me),'lista me · Bruno no ve el Yo de Ana ni el de Carla');
select is((select jsonb_agg(x->>'name') from bruno_me, jsonb_array_elements(s->'credits') x),'["Carro de Bruno"]'::jsonb,'lista me · Bruno ve el suyo');
select is((select s->'credits' from carla_us),'[]'::jsonb,'lista us · Carla, sin pareja, no ve nada');

-- =====================================================================================================================
-- Escrituras sobre lo ajeno: el mismo error que lo inexistente, sin escribir.
-- =====================================================================================================================
select tests.authenticate_as('b0090000-0000-4000-8000-0000000000f2');
select is(pg_temp.err(format($q$select public.credit_record_event(gen_random_uuid()::text,%L,1,'prepayment','2012-03-11','100000','term')$q$,pg_temp.id('yo_ana'))),
 'JT701|creditNotFound|','escritura · Bruno no registra en el Yo de Ana');
select is(pg_temp.err(format($q$select public.archive_credit(gen_random_uuid()::text,%L,1)$q$,pg_temp.id('yo_ana'))),'JT701|creditNotFound|','escritura · ni lo archiva');
select is(pg_temp.err(format($q$select public.set_credit_shares(gen_random_uuid()::text,%L,1,'{}')$q$,pg_temp.id('yo_ana'))),'JT701|creditNotFound|','escritura · ni toca su responsabilidad');
-- Revisión del PR #180: las otras dos escrituras, igual. Editar con las condiciones de S1 y anular un evento (aunque no exista).
select is(pg_temp.err(format($q$select public.update_credit(gen_random_uuid()::text,%L,1,'Intruso',null,'disbursement','2010-01-10','9500000000',108000,
 '8583006947708344','103835800',180,'2010-02-10',10)$q$,pg_temp.id('yo_ana'))),'JT701|creditNotFound|','escritura · ni edita sus condiciones');
select is(pg_temp.err(format($q$select public.void_credit_event(gen_random_uuid()::text,%L,1,gen_random_uuid())$q$,pg_temp.id('yo_ana'))),'JT701|creditNotFound|','escritura · ni anula sus eventos');
select tests.authenticate_as('c0090000-0000-4000-8000-0000000000f3');
select is(pg_temp.err(format($q$select public.credit_record_event(gen_random_uuid()::text,%L,1,'insurance','2010-01-10','0')$q$,pg_temp.id('nos'))),
 'JT701|creditNotFound|','escritura · Carla no registra en el de la pareja');
-- El vínculo con una recurrencia (R7; FR-052): la privada del otro da el mismo error que una de otro contexto.
select tests.authenticate_as('a0090000-0000-4000-8000-0000000000f1');
select is(pg_temp.err(format('select pg_temp.mk(''me'',''Prueba'',%L)',pg_temp.id('regla_bruno'))),'JT712|creditLinkNotAllowed|','vínculo · la regla privada de Bruno no se ve');
select is(pg_temp.err(format('select pg_temp.mk(''us'',''Prueba'',%L)',pg_temp.id('regla_ana'))),'JT712|creditLinkNotAllowed|','vínculo · una de Yo no va en uno de Nosotros');
select is(pg_temp.err(format('select pg_temp.mk(''me'',''Prueba'',%L)',pg_temp.id('regla_ana'))),'JT712|creditLinkNotAllowed|','vínculo · una regla, un crédito');
reset role;
select is((select count(*) from juntia_data.credits where name='Prueba'),0::bigint,'escritura · ningún rechazo escribió');
select is((select count(*) from juntia_data.credit_events),0::bigint,'escritura · ningún evento ajeno');

-- La auditoría de un crédito de Yo la ve solo su dueño (visible_to_user_id).
select is((select jsonb_agg(distinct visible_to_user_id) from juntia_data.audit_events where entity_id=pg_temp.id('yo_ana')),
 '["a0090000-0000-4000-8000-0000000000f1"]'::jsonb,'auditoría · Yo de Ana, visible solo para Ana');
select is((select jsonb_agg(distinct visible_to_user_id) from juntia_data.audit_events where entity_id=pg_temp.id('nos')),'[null]'::jsonb,'auditoría · Nosotros, para los dos');

select * from finish();
rollback;
