-- 010 · Cuentas, activos y patrimonio · pgTAP de privacidad (PR A, T006). ADR-023 §6; data-model.md, «El vínculo no
-- revela nada»; Plan R4; FR-080 a FR-083; V3. Con tres cuentas (Ana y Bruno en pareja; Carla sola): un elemento de Yo no
-- lo lee la pareja ni un tercero, tampoco por recuentos, errores, vínculos ni las dos lecturas públicas; un elemento ajeno
-- da el mismo error que uno inexistente; vincular con el crédito privado del otro da el mismo error, código y texto que
-- con un crédito inexistente, sin escribir ni auditar (P9); un bien de Yo no se vincula con un crédito de Nosotros. Todo
-- por las funciones reales, como cada persona. Todo ficticio. Termina en rollback.
begin;
select no_plan();
set local timezone to 'America/Bogota';

select tests.create_user('a0100000-0000-4000-8000-0000000000b1','ana.privacidad@seed.test');
select tests.create_user('b0100000-0000-4000-8000-0000000000b2','bruno.privacidad@seed.test');
select tests.create_user('c0100000-0000-4000-8000-0000000000b3','carla.privacidad@seed.test');
select tests.seed_couple('90100000-0000-4000-8000-0000000000b0','a0100000-0000-4000-8000-0000000000b1','b0100000-0000-4000-8000-0000000000b2');

create function pg_temp.err(q text) returns text language plpgsql as $$
declare st text; msg text; det text;
begin
 execute q; return 'ok';
exception when others then
 get stacked diagnostics st=returned_sqlstate,msg=message_text,det=pg_exception_detail;
 return st||'|'||msg||'|'||coalesce(det,'');
end $$;
create temp table k(name text primary key,v jsonb);
create function pg_temp.id(n text) returns uuid language sql stable return (select coalesce(v->>'item_id',v->>'credit_id')::uuid from k where name=n);
create function pg_temp.snap_id(n text) returns uuid language sql stable return (select (v->>'snapshot_id')::uuid from k where name=n);
grant execute on function pg_temp.err(text),pg_temp.id(text),pg_temp.snap_id(text) to authenticated;
grant select,insert on k to authenticated;
-- Lo que lee cada persona, guardado para afirmarlo después como dueño.
create temp table rd(name text primary key,s jsonb);
grant insert on rd to authenticated;
create function pg_temp.rd(n text) returns jsonb language sql stable return (select s from rd where name=n);
-- Los recuentos que la RLS deja ver a quien lee.
create function pg_temp.counts() returns jsonb language sql stable
 return jsonb_build_object('items',(select count(*) from juntia_data.net_worth_items),'snapshots',(select count(*) from juntia_data.net_worth_snapshots),
  'shares',(select count(*) from juntia_data.net_worth_item_shares),'links',(select count(*) from juntia_data.net_worth_credit_links));
grant execute on function pg_temp.counts() to authenticated;
create function pg_temp.mk(p_ctx text,p_class text,p_type text,p_name text,p_amount text default null) returns jsonb language sql
 return public.create_net_worth_item(gen_random_uuid()::text,p_ctx,p_class,p_type,p_name,p_first_amount_minor=>p_amount,
  p_first_as_of_date=>case when p_amount is null then null else current_date-10 end);
create function pg_temp.credit(p_ctx text,p_name text) returns jsonb language sql
 return public.create_credit(gen_random_uuid()::text,p_ctx,p_name,null,'disbursement','2010-01-10','9500000000',108000,'8583006947708344','103835800',180,
  '2010-02-10',10,null,null);
grant execute on function pg_temp.mk(text,text,text,text,text),pg_temp.credit(text,text) to authenticated;
-- Lo que hay escrito de un elemento: versión, fotos, vínculos y auditoría. Para «rechaza sin escribir ni auditar».
create function pg_temp.footprint(n text) returns jsonb language sql stable
 return jsonb_build_object('version',(select version from juntia_data.net_worth_items where id=pg_temp.id(n)),
  'snapshots',(select count(*) from juntia_data.net_worth_snapshots where item_id=pg_temp.id(n)),
  'voided',(select count(*) from juntia_data.net_worth_snapshots where item_id=pg_temp.id(n) and voided_at is not null),
  'links',(select count(*) from juntia_data.net_worth_credit_links where item_id=pg_temp.id(n)),
  'audit',(select count(*) from juntia_data.audit_events where entity_id=pg_temp.id(n) or ("after"->>'item_id')::uuid=pg_temp.id(n)),
  'all_audit',(select count(*) from juntia_data.audit_events where entity_type in ('net_worth_item','net_worth_snapshot')));

-- Montaje: cada persona crea lo suyo.
select tests.authenticate_as('b0100000-0000-4000-8000-0000000000b2');
insert into k select 'cuenta_bruno',pg_temp.mk('me','account','savings','Cuenta de Bruno','730000000');
insert into k select 'carro_bruno',pg_temp.mk('me','asset','vehicle','Carro de Bruno','4500000000');
insert into k select 'credito_bruno',pg_temp.credit('me','Crédito del carro de Bruno');
select tests.authenticate_as('a0100000-0000-4000-8000-0000000000b1');
insert into k select 'cuenta_ana',pg_temp.mk('me','account','savings','Ahorros de Ana','1250000000');
insert into k select 'casa_ana',pg_temp.mk('me','asset','home','Casa de Ana','38000000000');
insert into k select 'cuenta_nos',pg_temp.mk('us','account','checking','Cuenta de los dos','420000000');
insert into k select 'lote_nos',pg_temp.mk('us','asset','other_asset','Lote de los dos');
insert into k select 'hipoteca_ana',pg_temp.credit('me','Hipoteca de Ana');
insert into k select 'credito_nos',pg_temp.credit('us','Crédito de los dos');
select tests.authenticate_as('c0100000-0000-4000-8000-0000000000b3');
insert into k select 'cuenta_carla',pg_temp.mk('me','account','cash','Cuenta de Carla','90000000');
reset role;
select is((select count(*) from k where pg_temp.id(name) is not null),10::bigint,'montaje · siete elementos y tres créditos');
-- Bruno vincula su carro con su crédito; Ana, su casa con su hipoteca y el lote con el crédito de los dos.
select tests.authenticate_as('b0100000-0000-4000-8000-0000000000b2');
select is(pg_temp.err(format($q$select public.link_credit_to_item(gen_random_uuid()::text,%L,1,%L)$q$,pg_temp.id('carro_bruno'),pg_temp.id('credito_bruno'))),'ok',
 'montaje · Bruno vincula su carro con su crédito');
select tests.authenticate_as('a0100000-0000-4000-8000-0000000000b1');
select is(pg_temp.err(format($q$select public.link_credit_to_item(gen_random_uuid()::text,%L,1,%L)$q$,pg_temp.id('casa_ana'),pg_temp.id('hipoteca_ana'))),'ok',
 'montaje · Ana vincula su casa con su hipoteca');
select is(pg_temp.err(format($q$select public.link_credit_to_item(gen_random_uuid()::text,%L,1,%L)$q$,pg_temp.id('lote_nos'),pg_temp.id('credito_nos'))),'ok',
 'montaje · Ana vincula el lote de los dos con el crédito de los dos');
reset role;

-- =====================================================================================================================
-- Las dos lecturas públicas y los recuentos (V3).
-- =====================================================================================================================
select tests.authenticate_as('a0100000-0000-4000-8000-0000000000b1');
insert into rd values('ana_me',public.net_worth_screen('me')),('ana_us',public.net_worth_screen('us')),('ana_counts',pg_temp.counts()),
 ('ana_detail_nos',public.net_worth_item_detail(pg_temp.id('lote_nos')));
select is(pg_temp.err(format('select public.net_worth_item_detail(%L)',pg_temp.id('cuenta_bruno'))),'JT801|netWorthItemNotFound|','detalle · el Yo de Bruno da el mismo error que uno inexistente');
select is(pg_temp.err(format('select public.net_worth_item_detail(%L)',gen_random_uuid())),'JT801|netWorthItemNotFound|','detalle · uno inexistente');
select is(pg_temp.err(format('select public.net_worth_item_detail(%L)',pg_temp.id('cuenta_carla'))),'JT801|netWorthItemNotFound|','detalle · el de una tercera persona');
select is(pg_temp.err('select public.net_worth_screen(''los dos'')'),'JT804|netWorthInvalid|context','lista · contexto desconocido');
select is(pg_temp.err('select public.net_worth_screen(null)'),'JT804|netWorthInvalid|context','lista · sin contexto');
reset role;
select is((select jsonb_agg(x->>'name' order by x->>'name') from jsonb_array_elements(pg_temp.rd('ana_me')->'items') x),'["Ahorros de Ana", "Casa de Ana"]'::jsonb,
 'lista me · solo el Yo de Ana');
select is((select jsonb_agg(x->>'name' order by x->>'name') from jsonb_array_elements(pg_temp.rd('ana_me')->'shared_items') x),'["Cuenta de los dos", "Lote de los dos"]'::jsonb,
 'lista me · los de Nosotros aparte (para «tu parte»), nunca sumados (FR-053)');
select is((select jsonb_agg(x->>'name' order by x->>'name') from jsonb_array_elements(pg_temp.rd('ana_us')->'items') x),'["Cuenta de los dos", "Lote de los dos"]'::jsonb,
 'lista us · solo los de Nosotros');
select is(pg_temp.rd('ana_us')->'shared_items','null'::jsonb,'lista us · sin sección aparte');
select ok(pg_temp.rd('ana_me')::text !~ '(Bruno|Carla)','lista me · nada del Yo de Bruno ni de Carla, ni siquiera un nombre');
select ok(pg_temp.rd('ana_us')::text !~ '(Bruno|Carla)','lista us · nada del Yo de Bruno ni de Carla');
select ok(position(pg_temp.id('credito_bruno')::text in pg_temp.rd('ana_me')::text)=0 and position(pg_temp.id('carro_bruno')::text in pg_temp.rd('ana_me')::text)=0,
 'lista me · ni el id del carro de Bruno ni el de su crédito (vínculos)');
select is(pg_temp.rd('ana_counts'),jsonb_build_object('items',4,'snapshots',3,'shares',4,'links',2),
 'recuentos · Ana ve sus dos, los dos de Nosotros, sus fotos y la participación; ningún recuento incluye lo de Bruno o Carla');
select is((select jsonb_agg(jsonb_build_object('person',y->>'person','percent',y->'percent','order',y->'join_order') order by y->'join_order')
  from jsonb_array_elements(pg_temp.rd('ana_me')->'shared_items') x, jsonb_array_elements(x->'shares') y where x->>'name'='Cuenta de los dos'),
 '[{"order":1,"person":"me","percent":50},{"order":2,"person":"partner","percent":50}]'::jsonb,'participación · desde quien lee, en orden de ingreso, 50/50 por omisión');
select is((select jsonb_agg(x->'shares') from jsonb_array_elements(pg_temp.rd('ana_me')->'items') x),'[null, null]'::jsonb,'participación · solo en Nosotros');
select is((select x->'snapshots'->0->>'amount_minor' from jsonb_array_elements(pg_temp.rd('ana_me')->'items') x where x->>'name'='Ahorros de Ana'),'1250000000',
 'lista · los importes salen como texto');
select is((select x->'snapshots'->0->>'author' from jsonb_array_elements(pg_temp.rd('ana_me')->'items') x where x->>'name'='Ahorros de Ana'),'me',
 'lista · el autor de la foto se dice desde quien lee, sin id');
select is(pg_temp.rd('ana_detail_nos')->'credit_ids',jsonb_build_array(pg_temp.id('credito_nos')),'detalle · el lote de los dos muestra su crédito de Nosotros');
select ok((select bool_and(not (x ? 'net_worth') and not (x ? 'total')) from (values (pg_temp.rd('ana_me')),(pg_temp.rd('ana_us'))) v(x)),
 'lista · la base no calcula el patrimonio (R6)');

-- Bruno lee el de Nosotros, no el Yo de Ana; Carla no lee nada de la pareja.
select tests.authenticate_as('b0100000-0000-4000-8000-0000000000b2');
insert into rd values('bruno_me',public.net_worth_screen('me')),('bruno_counts',pg_temp.counts()),
 ('bruno_detail_nos',public.net_worth_item_detail(pg_temp.id('cuenta_nos')));
select is(pg_temp.err(format('select public.net_worth_item_detail(%L)',pg_temp.id('casa_ana'))),'JT801|netWorthItemNotFound|','detalle · Bruno no lee el Yo de Ana');
select tests.authenticate_as('c0100000-0000-4000-8000-0000000000b3');
insert into rd values('carla_me',public.net_worth_screen('me')),('carla_us',public.net_worth_screen('us')),('carla_counts',pg_temp.counts());
select is(pg_temp.err(format('select public.net_worth_item_detail(%L)',pg_temp.id('cuenta_nos'))),'JT801|netWorthItemNotFound|','detalle · Carla no lee el de la pareja');
select is(pg_temp.err(format('select public.net_worth_item_detail(%L)',pg_temp.id('cuenta_ana'))),'JT801|netWorthItemNotFound|','detalle · Carla no lee el Yo de Ana');
reset role;
select is((select jsonb_agg(x->>'name' order by x->>'name') from jsonb_array_elements(pg_temp.rd('bruno_me')->'items') x),'["Carro de Bruno", "Cuenta de Bruno"]'::jsonb,
 'lista me · Bruno ve los suyos');
select ok(pg_temp.rd('bruno_me')::text !~ '(Ahorros de Ana|Casa de Ana|Carla)','lista me · Bruno no ve el Yo de Ana ni el de Carla');
select ok(position(pg_temp.id('hipoteca_ana')::text in pg_temp.rd('bruno_me')::text)=0,'lista me · ni el id de la hipoteca de Ana (vínculos)');
select is(pg_temp.rd('bruno_counts'),jsonb_build_object('items',4,'snapshots',3,'shares',4,'links',2),'recuentos · Bruno, lo suyo y lo de Nosotros');
select is((select x->>'author' from jsonb_array_elements(pg_temp.rd('bruno_detail_nos')->'snapshots') x),'partner','detalle · la foto de Ana, para Bruno, es de «partner»');
select is((select jsonb_agg(x->>'name') from jsonb_array_elements(pg_temp.rd('carla_me')->'items') x),'["Cuenta de Carla"]'::jsonb,'lista me · Carla ve lo suyo');
select is(pg_temp.rd('carla_me')->'shared_items','[]'::jsonb,'lista me · Carla, sin pareja, no tiene nada de Nosotros');
select is(pg_temp.rd('carla_us')->'items','[]'::jsonb,'lista us · Carla, sin pareja, no ve nada');
select is(pg_temp.rd('carla_counts'),jsonb_build_object('items',1,'snapshots',1,'shares',0,'links',0),'recuentos · Carla, solo lo suyo');

-- =====================================================================================================================
-- Escrituras sobre lo ajeno: el mismo error, código y texto, que sobre lo inexistente; sin escribir ni auditar.
-- =====================================================================================================================
create temp table fp as select n,pg_temp.footprint(n) f from unnest(array['cuenta_bruno','carro_bruno','cuenta_nos','casa_ana']) n;
create temp table pair(d text,ajeno text,inexistente text);
grant insert on pair to authenticated;
select tests.authenticate_as('a0100000-0000-4000-8000-0000000000b1');
insert into pair select d,pg_temp.err(format(q,pg_temp.id('cuenta_bruno'))),pg_temp.err(format(q,gen_random_uuid())) from (values
 ('editar',$q$select public.update_net_worth_item(gen_random_uuid()::text,%L,1,'savings','Intrusa')$q$),
 ('archivar',$q$select public.archive_net_worth_item(gen_random_uuid()::text,%L,1)$q$),
 ('participación',$q$select public.set_net_worth_item_shares(gen_random_uuid()::text,%L,1,'{}')$q$),
 ('foto nueva',$q$select public.record_net_worth_snapshots(gen_random_uuid()::text,jsonb_build_array(jsonb_build_object('item_id',%L,'kind','new',
   'amount_minor','100','as_of_date',current_date::text)))$q$),
 ('vincular',$q$select public.link_credit_to_item(gen_random_uuid()::text,%L,1,'$q$||pg_temp.id('hipoteca_ana')||$q$')$q$),
 ('desvincular',$q$select public.unlink_credit_from_item(gen_random_uuid()::text,%L,1,'$q$||pg_temp.id('hipoteca_ana')||$q$')$q$)) x(d,q);
insert into pair select 'anular la foto',pg_temp.err(format($q$select public.void_net_worth_snapshot(gen_random_uuid()::text,%L)$q$,pg_temp.snap_id('cuenta_bruno'))),
 pg_temp.err(format($q$select public.void_net_worth_snapshot(gen_random_uuid()::text,%L)$q$,gen_random_uuid()));
-- «Sin cambio» sobre la foto vigente de Bruno: el elemento no se ve.
insert into pair select 'sin cambio',pg_temp.err(format($q$select public.record_net_worth_snapshots(gen_random_uuid()::text,jsonb_build_array(jsonb_build_object('item_id',%L,
  'kind','confirm','confirms_snapshot_id',%L)))$q$,pg_temp.id('cuenta_bruno'),pg_temp.snap_id('cuenta_bruno'))),
 pg_temp.err(format($q$select public.record_net_worth_snapshots(gen_random_uuid()::text,jsonb_build_array(jsonb_build_object('item_id',%L,
  'kind','confirm','confirms_snapshot_id',%L)))$q$,gen_random_uuid(),gen_random_uuid()));
select tests.authenticate_as('c0100000-0000-4000-8000-0000000000b3');
insert into pair select 'Carla '||d,pg_temp.err(format(q,pg_temp.id('cuenta_nos'))),pg_temp.err(format(q,gen_random_uuid())) from (values
 ('edita el de la pareja',$q$select public.update_net_worth_item(gen_random_uuid()::text,%L,1,'checking','Intrusa')$q$),
 ('registra en el de la pareja',$q$select public.record_net_worth_snapshots(gen_random_uuid()::text,jsonb_build_array(jsonb_build_object('item_id',%L,'kind','new',
   'amount_minor','100','as_of_date',current_date::text)))$q$)) x(d,q);
insert into pair select 'Carla anula la foto de la pareja',pg_temp.err(format($q$select public.void_net_worth_snapshot(gen_random_uuid()::text,%L)$q$,pg_temp.snap_id('cuenta_nos'))),
 pg_temp.err(format($q$select public.void_net_worth_snapshot(gen_random_uuid()::text,%L)$q$,gen_random_uuid()));
reset role;
select is(ajeno,inexistente,'escritura · '||d||': lo ajeno da el mismo error que lo inexistente') from pair order by d;
select is(ajeno,case when d like '%anula%' then 'JT806|netWorthSnapshotNotFound|' else 'JT801|netWorthItemNotFound|' end,'escritura · '||d||': el código')
 from pair order by d;
select is(f,pg_temp.footprint(n),'escritura · '||n||': nada escrito ni auditado') from fp order by n;

-- =====================================================================================================================
-- El vínculo no revela nada (P9; data-model): el crédito privado de Bruno y uno inexistente, el MISMO error.
-- =====================================================================================================================
create temp table lk as select pg_temp.footprint('casa_ana') as fp_before,
 (select count(*) from juntia_data.idempotency_records) as fp_keys;
select tests.authenticate_as('a0100000-0000-4000-8000-0000000000b1');
insert into rd select 'link_bruno',to_jsonb(pg_temp.err(format($q$select public.link_credit_to_item('33333333-0010-4000-8000-000000000001',%L,2,%L)$q$,
 pg_temp.id('casa_ana'),pg_temp.id('credito_bruno'))));
insert into rd select 'link_none',to_jsonb(pg_temp.err(format($q$select public.link_credit_to_item('33333333-0010-4000-8000-000000000002',%L,2,%L)$q$,
 pg_temp.id('casa_ana'),gen_random_uuid())));
insert into rd select 'link_us_credit',to_jsonb(pg_temp.err(format($q$select public.link_credit_to_item('33333333-0010-4000-8000-000000000003',%L,2,%L)$q$,
 pg_temp.id('casa_ana'),pg_temp.id('credito_nos'))));
insert into rd select 'link_me_credit_on_us',to_jsonb(pg_temp.err(format($q$select public.link_credit_to_item('33333333-0010-4000-8000-000000000004',%L,1,%L)$q$,
 pg_temp.id('cuenta_nos'),pg_temp.id('hipoteca_ana'))));
insert into rd select 'unlink_bruno',to_jsonb(pg_temp.err(format($q$select public.unlink_credit_from_item('33333333-0010-4000-8000-000000000005',%L,2,%L)$q$,
 pg_temp.id('casa_ana'),pg_temp.id('credito_bruno'))));
reset role;
select is(pg_temp.rd('link_bruno')#>>'{}','JT811|netWorthCreditNotFound|','vínculo · con el crédito privado de Bruno: JT811');
select is(pg_temp.rd('link_bruno'),pg_temp.rd('link_none'),'vínculo · el crédito privado de Bruno da el mismo código, texto y detalle que uno inexistente (P9)');
select is(pg_temp.rd('unlink_bruno')#>>'{}','JT811|netWorthCreditNotFound|','desvincular · el crédito de Bruno, igual que uno que no está vinculado');
select is(pg_temp.rd('link_us_credit')#>>'{}','JT809|netWorthLinkNotAllowed|','vínculo · un bien de Yo con un crédito de Nosotros se rechaza');
select is(pg_temp.rd('link_me_credit_on_us')#>>'{}','JT809|netWorthLinkNotAllowed|','vínculo · una cuenta de Nosotros con un crédito de Yo se rechaza');
select is(pg_temp.footprint('casa_ana'),(select fp_before from lk),'vínculo · ningún rechazo escribió ni auditó (versión, vínculos y auditoría iguales)');
select is((select count(*) from juntia_data.idempotency_records),(select fp_keys from lk),'vínculo · ni siquiera la clave queda guardada');
select is((select count(*) from juntia_data.net_worth_credit_links where credit_id=pg_temp.id('credito_bruno')),1::bigint,'vínculo · el de Bruno sigue con su carro');

-- La auditoría de un elemento de Yo la ve solo su dueño (visible_to_user_id); la de Nosotros, los dos.
select is((select jsonb_agg(distinct visible_to_user_id) from juntia_data.audit_events
  where entity_id=pg_temp.id('cuenta_ana') or ("after"->>'item_id')::uuid=pg_temp.id('cuenta_ana')),
 '["a0100000-0000-4000-8000-0000000000b1"]'::jsonb,'auditoría · el elemento y la foto de Yo de Ana, visibles solo para Ana');
select is((select jsonb_agg(distinct visible_to_user_id) from juntia_data.audit_events
  where entity_id=pg_temp.id('cuenta_nos') or ("after"->>'item_id')::uuid=pg_temp.id('cuenta_nos')),'[null]'::jsonb,'auditoría · Nosotros, para los dos');
select is((select jsonb_agg(distinct visible_to_user_id) from juntia_data.audit_events
  where entity_id=pg_temp.id('carro_bruno') and action='link'),'["b0100000-0000-4000-8000-0000000000b2"]'::jsonb,'auditoría · el vínculo de Bruno, solo para Bruno');

select * from finish();
rollback;
