-- 010 · Cuentas, activos y patrimonio · pgTAP de las escrituras (PR A, T007). ADR-023 §2 a §5; data-model.md,
-- «Escrituras»; Plan R2 y R3; FR-010 a FR-012, FR-020 a FR-025, FR-030 a FR-036, FR-050 a FR-052, FR-090.
-- Versión esperada en las que cambian el elemento y ninguna en las fotos (R2); idempotencia resuelta antes de validar;
-- auditoría; rechazo de fecha futura y de importe negativo; anulación; record_net_worth_snapshots todo o nada (R3); «sin
-- cambio» sobre una foto vieja (P2b); desempate por id de la foto vigente (FR-021); y la prueba negativa de llamada
-- directa a la RPC pública como authenticated. Ana y Bruno forman la pareja; Carla no tiene pareja. Todo ficticio.
-- Termina en rollback.
begin;
select no_plan();
set local timezone to 'America/Bogota';

select tests.create_user('a0100000-0000-4000-8000-0000000000e1','ana.escrituras@seed.test');
select tests.create_user('b0100000-0000-4000-8000-0000000000e2','bruno.escrituras@seed.test');
select tests.create_user('c0100000-0000-4000-8000-0000000000e3','carla.escrituras@seed.test');
select tests.seed_couple('90100000-0000-4000-8000-0000000000e0','a0100000-0000-4000-8000-0000000000e1','b0100000-0000-4000-8000-0000000000e2');

create function pg_temp.err(q text) returns text language plpgsql as $$
declare st text; msg text; det text;
begin
 execute q; return 'ok';
exception when others then
 get stacked diagnostics st=returned_sqlstate,msg=message_text,det=pg_exception_detail;
 return st||'|'||msg||'|'||coalesce(det,'');
end $$;
create function pg_temp.call(q text) returns jsonb language plpgsql as $$
declare r jsonb; begin execute q into r; return r; end $$;
create temp table k(name text primary key,id uuid);
create temp table res(name text primary key,v jsonb);
grant execute on function pg_temp.err(text),pg_temp.call(text) to authenticated;
grant select,insert on k,res to authenticated;
create function pg_temp.id(n text) returns uuid language sql stable return (select id from k where name=n);
create function pg_temp.ver(n text) returns integer language sql stable return (select version from juntia_data.net_worth_items where id=pg_temp.id(n));
create function pg_temp.res(n text) returns jsonb language sql stable return (select v from res where name=n);
grant execute on function pg_temp.id(text),pg_temp.ver(text),pg_temp.res(text) to authenticated;
-- Crear por la API: los opcionales por nombre, como los manda el adaptador.
create function pg_temp.mk(p_key text,p_ctx text,p_class text,p_type text,p_name text,p_amount text default null,p_date date default null,p_extra text default '') returns text
 language sql return format($q$select public.create_net_worth_item(%L,%L,%L,%L,%L,p_first_amount_minor=>%L,p_first_as_of_date=>%L%s)$q$,
  p_key,p_ctx,p_class,p_type,p_name,p_amount,p_date,p_extra);
-- Una fila de foto.
create function pg_temp.new(p_item uuid,p_amount text,p_date date) returns jsonb language sql
 return jsonb_build_object('item_id',p_item,'kind','new','amount_minor',p_amount,'as_of_date',p_date);
create function pg_temp.confirm(p_item uuid,p_snap uuid) returns jsonb language sql
 return jsonb_build_object('item_id',p_item,'kind','confirm','confirms_snapshot_id',p_snap);
create function pg_temp.rec(p_key text,p_rows jsonb) returns text language sql
 return format('select public.record_net_worth_snapshots(%L,%L)',p_key,p_rows);
grant execute on function pg_temp.mk(text,text,text,text,text,text,date,text),pg_temp.new(uuid,text,date),pg_temp.confirm(uuid,uuid),
 pg_temp.rec(text,jsonb) to authenticated;
-- Lo escrito en total (para «rechaza sin escribir ni auditar»).
create function pg_temp.footprint() returns jsonb language sql stable
 return jsonb_build_object('items',(select count(*) from juntia_data.net_worth_items),
  'versions',(select coalesce(sum(version),0) from juntia_data.net_worth_items),
  'snapshots',(select count(*) from juntia_data.net_worth_snapshots),
  'voided',(select count(*) from juntia_data.net_worth_snapshots where voided_at is not null),
  'shares',(select coalesce(jsonb_agg(percent order by item_id,user_id),'[]') from juntia_data.net_worth_item_shares),
  'links',(select count(*) from juntia_data.net_worth_credit_links),
  'audit',(select count(*) from juntia_data.audit_events where entity_type in ('net_worth_item','net_worth_snapshot')));
create temp table fp(name text primary key,f jsonb);
create temp view v_au as select * from juntia_data.audit_events where entity_type in ('net_worth_item','net_worth_snapshot');

-- =====================================================================================================================
-- Crear (FR-010, FR-050, FR-051).
-- =====================================================================================================================
select tests.authenticate_as('a0100000-0000-4000-8000-0000000000e1');
insert into res select 'cuenta_ana',pg_temp.call(pg_temp.mk('44444444-0010-4000-8000-000000000001','me','account','savings','  Ahorros de Ana  ','1250000000',current_date-5,
 $$,p_note=>'   ',p_availability=>'on_demand'$$));
insert into k select 'cuenta_ana',(pg_temp.res('cuenta_ana')->>'item_id')::uuid;
insert into k select 'cuenta_ana_s1',(pg_temp.res('cuenta_ana')->>'snapshot_id')::uuid;
insert into k select 'casa_ana',(pg_temp.call(pg_temp.mk(gen_random_uuid()::text,'me','asset','home','Casa de Ana','38000000000',current_date-30,
 $$,p_acquisition_minor=>'25000000000',p_legal_holder=>'Ana'$$))->>'item_id')::uuid;
insert into k select 'casa2_ana',(pg_temp.call(pg_temp.mk(gen_random_uuid()::text,'me','asset','off_plan','Apartamento sobre planos',
 p_extra=>$$,p_final_price_minor=>'45000000000'$$))->>'item_id')::uuid;
insert into k select 'cdt_ana',(pg_temp.call(pg_temp.mk(gen_random_uuid()::text,'me','account','cdt','CDT de Ana','0',current_date,
 $$,p_availability=>'term',p_maturity_date=>'2027-06-30'$$))->>'item_id')::uuid;
insert into k select 'cuenta_nos',(pg_temp.call(pg_temp.mk(gen_random_uuid()::text,'us','account','checking','Cuenta de los dos','420000000',current_date-5))->>'item_id')::uuid;
insert into k select 'tarjeta_ana',(pg_temp.call(pg_temp.mk(gen_random_uuid()::text,'me','liability','credit_card','Tarjeta de Ana'))->>'item_id')::uuid;
reset role;
select is(pg_temp.res('cuenta_ana')-'item_id'-'snapshot_id',jsonb_build_object('status','ok','version',1,'item_status','active'),'crear · el resultado');
select ok(pg_temp.id('cuenta_ana_s1') is not null,'crear · con la primera foto, su id');
select is((select jsonb_build_object('owner',owner_user_id,'group',group_id,'class',item_class,'type',item_type,'name',name,'note',note,'availability',availability,
  'currency',currency,'status',status,'version',version,'by',created_by) from juntia_data.net_worth_items where id=pg_temp.id('cuenta_ana')),
 jsonb_build_object('owner','a0100000-0000-4000-8000-0000000000e1','group',null,'class','account','type','savings','name','Ahorros de Ana','note',null,
  'availability','on_demand','currency','COP','status','active','version',1,'by','a0100000-0000-4000-8000-0000000000e1'),
 'crear · la fila: nombre sin espacios al borde, nota en blanco es nula, COP');
select is((select jsonb_build_object('date',as_of_date,'amount',amount_minor,'author',author_user_id,'confirms',confirms_snapshot_id) from juntia_data.net_worth_snapshots
  where id=pg_temp.id('cuenta_ana_s1')),jsonb_build_object('date',current_date-5,'amount',1250000000,'author','a0100000-0000-4000-8000-0000000000e1','confirms',null),
 'crear · la primera foto');
select is((select jsonb_build_object('acq',acquisition_minor,'holder',legal_holder) from juntia_data.net_worth_items where id=pg_temp.id('casa_ana')),
 jsonb_build_object('acq',25000000000,'holder','Ana'),'crear · bien con valor de compra y titular (informativos)');
select is((select final_price_minor from juntia_data.net_worth_items where id=pg_temp.id('casa2_ana')),45000000000::bigint,'crear · sobre planos con precio final, sin foto');
select is((select count(*) from juntia_data.net_worth_snapshots where item_id=pg_temp.id('casa2_ana')),0::bigint,'crear · la primera foto es opcional');
select is((select amount_minor from juntia_data.net_worth_snapshots where item_id=pg_temp.id('cdt_ana')),0::bigint,'crear · una foto en cero se admite');
select is((select jsonb_agg(jsonb_build_object('percent',s.percent,'order',m.join_order) order by m.join_order) from juntia_data.net_worth_item_shares s
  join juntia_data.group_members m on m.group_id=(select group_id from juntia_data.net_worth_items where id=s.item_id) and m.user_id=s.user_id
  where s.item_id=pg_temp.id('cuenta_nos')),'[{"order":1,"percent":50},{"order":2,"percent":50}]'::jsonb,'crear · Nosotros con la participación 50/50 por omisión (FR-051)');
select is((select jsonb_agg(jsonb_build_object('type',entity_type,'action',action,'visible',visible_to_user_id) order by entity_type)
  from v_au where entity_id=pg_temp.id('cuenta_ana') or entity_id=pg_temp.id('cuenta_ana_s1')),
 jsonb_build_array(jsonb_build_object('type','net_worth_item','action','create','visible','a0100000-0000-4000-8000-0000000000e1'),
  jsonb_build_object('type','net_worth_snapshot','action','create','visible','a0100000-0000-4000-8000-0000000000e1')),
 'auditoría · crear el elemento y su primera foto, visibles para la dueña');
select is((select jsonb_agg(distinct visible_to_user_id) from v_au where entity_id=pg_temp.id('cuenta_nos') or ("after"->>'item_id')::uuid=pg_temp.id('cuenta_nos')),
 '[null]'::jsonb,'auditoría · Nosotros, visible para los dos');

-- Validación al crear: cada motivo en detail, nada escrito.
insert into fp values('crear',pg_temp.footprint());
select tests.authenticate_as('a0100000-0000-4000-8000-0000000000e1');
create temp table bad(d text,q text,want text);
grant select,insert,update on bad to authenticated;
insert into bad(d,want,q) values
 ('contexto desconocido','JT804|netWorthInvalid|context',pg_temp.mk(gen_random_uuid()::text,'both','account','savings','Mal')),
 ('tipo de otra clase','JT804|netWorthInvalid|type',pg_temp.mk(gen_random_uuid()::text,'me','account','home','Mal')),
 ('clase desconocida','JT804|netWorthInvalid|type',pg_temp.mk(gen_random_uuid()::text,'me','credit','savings','Mal')),
 ('nombre vacío','JT804|netWorthInvalid|name',pg_temp.mk(gen_random_uuid()::text,'me','account','savings','   ')),
 ('nombre de 61','JT804|netWorthInvalid|name',pg_temp.mk(gen_random_uuid()::text,'me','account','savings',repeat('n',61))),
 ('nota de 281','JT804|netWorthInvalid|note',pg_temp.mk(gen_random_uuid()::text,'me','account','savings','Mal',p_extra=>format(',p_note=>%L',repeat('n',281)))),
 ('titular de 121','JT804|netWorthInvalid|legalHolder',pg_temp.mk(gen_random_uuid()::text,'me','account','savings','Mal',p_extra=>format(',p_legal_holder=>%L',repeat('n',121)))),
 ('disponibilidad en un bien','JT804|netWorthInvalid|availability',pg_temp.mk(gen_random_uuid()::text,'me','asset','home','Mal',p_extra=>$$,p_availability=>'on_demand'$$)),
 ('disponibilidad desconocida','JT804|netWorthInvalid|availability',pg_temp.mk(gen_random_uuid()::text,'me','account','savings','Mal',p_extra=>$$,p_availability=>'locked'$$)),
 ('vencimiento sin term','JT804|netWorthInvalid|availability',pg_temp.mk(gen_random_uuid()::text,'me','account','cdt','Mal',p_extra=>$$,p_maturity_date=>'2027-06-30'$$)),
 ('precio final fuera de sobre planos','JT804|netWorthInvalid|informative',pg_temp.mk(gen_random_uuid()::text,'me','asset','home','Mal',p_extra=>$$,p_final_price_minor=>'100'$$)),
 ('valor de compra en una cuenta','JT804|netWorthInvalid|informative',pg_temp.mk(gen_random_uuid()::text,'me','account','savings','Mal',p_extra=>$$,p_acquisition_minor=>'100'$$)),
 ('precio final en cero','JT804|netWorthInvalid|amount',pg_temp.mk(gen_random_uuid()::text,'me','asset','off_plan','Mal',p_extra=>$$,p_final_price_minor=>'0'$$)),
 ('importe negativo','JT804|netWorthInvalid|amount',pg_temp.mk(gen_random_uuid()::text,'me','account','savings','Mal','-100',current_date)),
 ('importe con centavos','JT804|netWorthInvalid|amount',pg_temp.mk(gen_random_uuid()::text,'me','account','savings','Mal','150',current_date)),
 ('importe con decimales','JT804|netWorthInvalid|amount',pg_temp.mk(gen_random_uuid()::text,'me','account','savings','Mal','100.00',current_date)),
 ('importe sobre el tope','JT804|netWorthInvalid|amount',pg_temp.mk(gen_random_uuid()::text,'me','account','savings','Mal','100000000000000',current_date)),
 ('importe sin fecha','JT804|netWorthInvalid|firstSnapshot',pg_temp.mk(gen_random_uuid()::text,'me','account','savings','Mal','100',null)),
 ('fecha sin importe','JT804|netWorthInvalid|firstSnapshot',pg_temp.mk(gen_random_uuid()::text,'me','account','savings','Mal',null,current_date)),
 ('fecha futura','JT805|netWorthSnapshotInFuture|',pg_temp.mk(gen_random_uuid()::text,'me','account','savings','Mal','100',current_date+1)),
 ('clave inválida','JT009|invalidIdempotencyKey|',pg_temp.mk('no-es-uuid','me','account','savings','Mal'));
update bad set q=pg_temp.err(q);
reset role;
select is(q,want,'crear · '||d) from bad order by d;
select is(pg_temp.footprint(),(select f from fp where name='crear'),'crear · ningún rechazo escribió ni auditó');
select is((select count(*) from juntia_data.idempotency_records where action='create_net_worth_item' and actor_user_id='a0100000-0000-4000-8000-0000000000e1'),6::bigint,
 'crear · solo las seis claves que se aplicaron quedan guardadas');
-- Carla, sin pareja: Nosotros → JT105.
select tests.authenticate_as('c0100000-0000-4000-8000-0000000000e3');
select is(split_part(pg_temp.err(pg_temp.mk(gen_random_uuid()::text,'us','account','savings','Sin pareja')),'|',1),'JT105','crear · Nosotros sin pareja activa → JT105');
reset role;

-- =====================================================================================================================
-- Idempotencia, antes de cualquier validación.
-- =====================================================================================================================
select tests.authenticate_as('a0100000-0000-4000-8000-0000000000e1');
insert into res select 'retry',pg_temp.call(pg_temp.mk('44444444-0010-4000-8000-000000000001','me','account','savings','  Ahorros de Ana  ','1250000000',current_date-5,
 $$,p_note=>'   ',p_availability=>'on_demand'$$));
insert into res select 'reuse',to_jsonb(pg_temp.err(pg_temp.mk('44444444-0010-4000-8000-000000000001','me','account','savings','Otra')));
reset role;
select is(pg_temp.res('retry'),pg_temp.res('cuenta_ana')||'{"status":"completed"}','idempotencia · misma clave y carga → el resultado guardado, completed');
select is(split_part(pg_temp.res('reuse')#>>'{}','|',1),'JT008','idempotencia · misma clave, otra carga → JT008');
select is((select count(*) from juntia_data.net_worth_items where owner_user_id='a0100000-0000-4000-8000-0000000000e1' and item_type='savings'),1::bigint,
 'idempotencia · un solo elemento');

-- =====================================================================================================================
-- Editar, versión esperada (ADR-023 §4).
-- =====================================================================================================================
select tests.authenticate_as('a0100000-0000-4000-8000-0000000000e1');
insert into res select 'v7',to_jsonb(pg_temp.err(format($q$select public.update_net_worth_item(gen_random_uuid()::text,%L,7,'savings','Ahorros')$q$,pg_temp.id('cuenta_ana'))));
insert into res select 'vnull',to_jsonb(pg_temp.err(format($q$select public.update_net_worth_item(gen_random_uuid()::text,%L,null,'savings','Ahorros')$q$,pg_temp.id('cuenta_ana'))));
insert into res select 'vclass',to_jsonb(pg_temp.err(format($q$select public.update_net_worth_item(gen_random_uuid()::text,%L,1,'home','Ahorros')$q$,pg_temp.id('cuenta_ana'))));
insert into res select 'upd',pg_temp.call(format($q$select public.update_net_worth_item('44444444-0010-4000-8000-000000000010',%L,1,'checking','Cuenta de nómina',
 p_note=>'Nómina',p_availability=>null)$q$,pg_temp.id('cuenta_ana')));
reset role;
select is(pg_temp.res('v7')#>>'{}','JT802|netWorthVersionConflict|1','versión · vieja → JT802 con la actual en detail');
select is(pg_temp.res('vnull')#>>'{}','JT802|netWorthVersionConflict|1','versión · ausente → JT802');
select is(pg_temp.res('vclass')#>>'{}','JT804|netWorthInvalid|type','editar · el tipo, solo dentro de su clase');
select is(pg_temp.res('upd'),jsonb_build_object('status','ok','item_id',pg_temp.id('cuenta_ana'),'version',2,'item_status','active'),'editar · versión 2');
select is((select jsonb_build_object('type',item_type,'name',name,'note',note,'availability',availability,'class',item_class) from juntia_data.net_worth_items
  where id=pg_temp.id('cuenta_ana')),jsonb_build_object('type','checking','name','Cuenta de nómina','note','Nómina','availability',null,'class','account'),
 'editar · reemplazo completo de los campos editables; la clase no cambia');
select is((select jsonb_build_object('before',"before"->>'name','after',"after"->>'name','bv',"before"->'version','av',"after"->'version') from v_au
  where entity_id=pg_temp.id('cuenta_ana') and action='update'),jsonb_build_object('before','Ahorros de Ana','after','Cuenta de nómina','bv',1,'av',2),
 'auditoría · editar, con antes y después');

-- La participación (FR-051, FR-052): solo Nosotros, enteros por integrante activo que suman 100.
insert into fp values('shares',pg_temp.footprint());
select tests.authenticate_as('a0100000-0000-4000-8000-0000000000e1');
create temp table sh(d text,q text,want text);
grant select,insert,update on sh to authenticated;
insert into sh(d,want,q) values
 ('un elemento de Yo','JT810|netWorthSharesInvalid|',format($q$select public.set_net_worth_item_shares(gen_random_uuid()::text,%L,1,'{"a0100000-0000-4000-8000-0000000000e1":100}')$q$,
   pg_temp.id('casa_ana'))),
 ('que no suma 100','JT810|netWorthSharesInvalid|',format($q$select public.set_net_worth_item_shares(gen_random_uuid()::text,%L,1,
   '{"a0100000-0000-4000-8000-0000000000e1":60,"b0100000-0000-4000-8000-0000000000e2":30}')$q$,pg_temp.id('cuenta_nos'))),
 ('sin uno de los dos','JT810|netWorthSharesInvalid|',format($q$select public.set_net_worth_item_shares(gen_random_uuid()::text,%L,1,
   '{"a0100000-0000-4000-8000-0000000000e1":100}')$q$,pg_temp.id('cuenta_nos'))),
 ('con decimales','JT810|netWorthSharesInvalid|',format($q$select public.set_net_worth_item_shares(gen_random_uuid()::text,%L,1,
   '{"a0100000-0000-4000-8000-0000000000e1":50.5,"b0100000-0000-4000-8000-0000000000e2":49.5}')$q$,pg_temp.id('cuenta_nos'))),
 ('como texto','JT810|netWorthSharesInvalid|',format($q$select public.set_net_worth_item_shares(gen_random_uuid()::text,%L,1,
   '{"a0100000-0000-4000-8000-0000000000e1":"50","b0100000-0000-4000-8000-0000000000e2":50}')$q$,pg_temp.id('cuenta_nos'))),
 ('con una tercera persona','JT810|netWorthSharesInvalid|',format($q$select public.set_net_worth_item_shares(gen_random_uuid()::text,%L,1,
   '{"a0100000-0000-4000-8000-0000000000e1":50,"c0100000-0000-4000-8000-0000000000e3":50}')$q$,pg_temp.id('cuenta_nos'))),
 ('mayor que 100','JT810|netWorthSharesInvalid|',format($q$select public.set_net_worth_item_shares(gen_random_uuid()::text,%L,1,
   '{"a0100000-0000-4000-8000-0000000000e1":101,"b0100000-0000-4000-8000-0000000000e2":0}')$q$,pg_temp.id('cuenta_nos'))),
 ('no es un objeto','JT810|netWorthSharesInvalid|',format($q$select public.set_net_worth_item_shares(gen_random_uuid()::text,%L,1,'[50,50]')$q$,pg_temp.id('cuenta_nos'))),
 ('versión vieja','JT802|netWorthVersionConflict|1',format($q$select public.set_net_worth_item_shares(gen_random_uuid()::text,%L,3,
   '{"a0100000-0000-4000-8000-0000000000e1":60,"b0100000-0000-4000-8000-0000000000e2":40}')$q$,pg_temp.id('cuenta_nos')));
update sh set q=pg_temp.err(q);
reset role;
select is(q,want,'participación · '||d) from sh order by d;
select is(pg_temp.footprint(),(select f from fp where name='shares'),'participación · ningún rechazo escribió ni auditó');
select tests.authenticate_as('b0100000-0000-4000-8000-0000000000e2');
insert into res select 'shares',pg_temp.call(format($q$select public.set_net_worth_item_shares(gen_random_uuid()::text,%L,1,
 '{"a0100000-0000-4000-8000-0000000000e1":60,"b0100000-0000-4000-8000-0000000000e2":40}')$q$,pg_temp.id('cuenta_nos')));
reset role;
select is(pg_temp.res('shares')->'version','2'::jsonb,'participación · Bruno la cambia a 60/40, versión 2');
select is((select jsonb_agg(percent order by user_id) from juntia_data.net_worth_item_shares where item_id=pg_temp.id('cuenta_nos')),'[60,40]'::jsonb,'participación · guardada');
select is((select "after"->'shares' from v_au where entity_id=pg_temp.id('cuenta_nos') and action='update'),
 '{"a0100000-0000-4000-8000-0000000000e1":60,"b0100000-0000-4000-8000-0000000000e2":40}'::jsonb,'auditoría · la participación, como update');

-- =====================================================================================================================
-- Fotos: sin versión (R2), todo o nada, forma de la llamada.
-- =====================================================================================================================
insert into fp values('fotos',pg_temp.footprint());
select tests.authenticate_as('a0100000-0000-4000-8000-0000000000e1');
create temp table sn(d text,q text,want text);
grant select,insert,update on sn to authenticated;
insert into sn(d,want,q) values
 ('lote vacío','JT804|netWorthInvalid|shape',pg_temp.rec(gen_random_uuid()::text,'[]')),
 ('no es una lista','JT804|netWorthInvalid|shape',pg_temp.rec(gen_random_uuid()::text,pg_temp.new(pg_temp.id('cuenta_ana'),'100',current_date))),
 ('más de 200 filas','JT804|netWorthInvalid|shape',pg_temp.rec(gen_random_uuid()::text,(select jsonb_agg(pg_temp.new(gen_random_uuid(),'100',current_date)) from generate_series(1,201)))),
 ('un elemento dos veces','JT804|netWorthInvalid|shape',pg_temp.rec(gen_random_uuid()::text,jsonb_build_array(pg_temp.new(pg_temp.id('cuenta_ana'),'100',current_date),
   pg_temp.new(pg_temp.id('cuenta_ana'),'200',current_date-1)))),
 ('clase de fila desconocida','JT804|netWorthInvalid|shape',pg_temp.rec(gen_random_uuid()::text,jsonb_build_array(pg_temp.new(pg_temp.id('cuenta_ana'),'100',current_date)||'{"kind":"edit"}'))),
 ('nueva con confirms','JT804|netWorthInvalid|shape',pg_temp.rec(gen_random_uuid()::text,jsonb_build_array(pg_temp.new(pg_temp.id('cuenta_ana'),'100',current_date)
   ||jsonb_build_object('confirms_snapshot_id',pg_temp.id('cuenta_ana_s1'))))),
 ('sin cambio con importe (otro importe)','JT804|netWorthInvalid|shape',pg_temp.rec(gen_random_uuid()::text,jsonb_build_array(
   pg_temp.confirm(pg_temp.id('cuenta_ana'),pg_temp.id('cuenta_ana_s1'))||'{"amount_minor":"100"}'))),
 ('sin cambio con fecha','JT804|netWorthInvalid|shape',pg_temp.rec(gen_random_uuid()::text,jsonb_build_array(
   pg_temp.confirm(pg_temp.id('cuenta_ana'),pg_temp.id('cuenta_ana_s1'))||jsonb_build_object('as_of_date',current_date)))),
 ('fecha imposible','JT804|netWorthInvalid|date',pg_temp.rec(gen_random_uuid()::text,jsonb_build_array(pg_temp.new(pg_temp.id('cuenta_ana'),'100',null)||'{"as_of_date":"2026-02-30"}'))),
 ('importe negativo','JT804|netWorthInvalid|amount',pg_temp.rec(gen_random_uuid()::text,jsonb_build_array(pg_temp.new(pg_temp.id('cuenta_ana'),'-100',current_date)))),
 ('importe como número','JT804|netWorthInvalid|amount',pg_temp.rec(gen_random_uuid()::text,jsonb_build_array(pg_temp.new(pg_temp.id('cuenta_ana'),null,current_date)||'{"amount_minor":100}'))),
 ('fecha futura','JT805|netWorthSnapshotInFuture|',pg_temp.rec(gen_random_uuid()::text,jsonb_build_array(pg_temp.new(pg_temp.id('cuenta_ana'),'100',current_date+1)))),
 ('todo o nada: la segunda fila con fecha futura','JT805|netWorthSnapshotInFuture|',pg_temp.rec(gen_random_uuid()::text,jsonb_build_array(
   pg_temp.new(pg_temp.id('cuenta_ana'),'100',current_date),pg_temp.new(pg_temp.id('casa_ana'),'100',current_date+1)))),
 ('todo o nada: la segunda fila de un elemento inexistente','JT801|netWorthItemNotFound|',pg_temp.rec(gen_random_uuid()::text,jsonb_build_array(
   pg_temp.new(pg_temp.id('cuenta_ana'),'100',current_date),pg_temp.new(gen_random_uuid(),'100',current_date))));
update sn set q=pg_temp.err(q);
reset role;
select is(q,want,'fotos · '||d) from sn order by d;
select is(pg_temp.footprint(),(select f from fp where name='fotos'),'fotos · ningún rechazo escribió ni auditó');

select tests.authenticate_as('a0100000-0000-4000-8000-0000000000e1');
insert into res select 'lote',pg_temp.call(pg_temp.rec('44444444-0010-4000-8000-000000000020',jsonb_build_array(pg_temp.new(pg_temp.id('cuenta_ana'),'1300000000',current_date-1),
 pg_temp.new(pg_temp.id('casa_ana'),'38500000000',current_date-1))));
reset role;
select is(jsonb_array_length(pg_temp.res('lote')->'snapshots'),2,'fotos · un lote de dos, en una llamada');
select is((select jsonb_agg(x->'item_id') from jsonb_array_elements(pg_temp.res('lote')->'snapshots') x),jsonb_build_array(pg_temp.id('cuenta_ana'),pg_temp.id('casa_ana')),
 'fotos · el resultado en el orden del lote');
select is(jsonb_build_object('cuenta',pg_temp.ver('cuenta_ana'),'casa',pg_temp.ver('casa_ana')),jsonb_build_object('cuenta',2,'casa',1),'fotos · no suben la versión (R2)');
select is((select count(*) from v_au where entity_type='net_worth_snapshot' and action='create' and ("after"->>'as_of_date')::date=current_date-1),2::bigint,
 'auditoría · una por foto');
-- La respuesta perdida: el reintento del lote recibe su resultado, aunque ya no sea «nuevo».
select tests.authenticate_as('a0100000-0000-4000-8000-0000000000e1');
insert into res select 'lote_retry',pg_temp.call(pg_temp.rec('44444444-0010-4000-8000-000000000020',jsonb_build_array(pg_temp.new(pg_temp.id('cuenta_ana'),'1300000000',current_date-1),
 pg_temp.new(pg_temp.id('casa_ana'),'38500000000',current_date-1))));
reset role;
select is(pg_temp.res('lote_retry'),pg_temp.res('lote')||'{"status":"completed"}','idempotencia · el reintento del lote recibe el resultado original, sin otra foto');

-- =====================================================================================================================
-- «Sin cambio» sobre una foto vieja (P2b; R3).
-- =====================================================================================================================
-- Ana abre «Revisar saldos»: la vigente de la cuenta de los dos es su primera foto. Antes de que confirme, Bruno registra
-- una foto nueva de la misma cuenta.
insert into k select 'nos_s1',(select id from juntia_data.net_worth_snapshots where item_id=pg_temp.id('cuenta_nos'));
select tests.authenticate_as('b0100000-0000-4000-8000-0000000000e2');
insert into k select 'nos_s2',(pg_temp.call(pg_temp.rec(gen_random_uuid()::text,jsonb_build_array(pg_temp.new(pg_temp.id('cuenta_nos'),'455000000',current_date))))
 ->'snapshots'->0->>'snapshot_id')::uuid;
reset role;
insert into fp values('stale',pg_temp.footprint());
select tests.authenticate_as('a0100000-0000-4000-8000-0000000000e1');
insert into res select 'stale',to_jsonb(pg_temp.err(pg_temp.rec('44444444-0010-4000-8000-000000000030',jsonb_build_array(
 pg_temp.new(pg_temp.id('cuenta_ana'),'1310000000',current_date),pg_temp.confirm(pg_temp.id('cuenta_nos'),pg_temp.id('nos_s1'))))));
reset role;
select is(split_part(pg_temp.res('stale')#>>'{}','|',1)||'|'||split_part(pg_temp.res('stale')#>>'{}','|',2),'JT808|netWorthConfirmStale',
 'sin cambio · sobre una foto que ya no es la vigente → JT808');
select is(split_part(pg_temp.res('stale')#>>'{}','|',3)::jsonb,jsonb_build_array(jsonb_build_object('item_id',pg_temp.id('cuenta_nos'),
  'current_snapshot_id',pg_temp.id('nos_s2'),'current_amount_minor','455000000','current_as_of_date',current_date)),
 'sin cambio · el error lleva el elemento afectado y su foto vigente');
select is(pg_temp.footprint(),(select f from fp where name='stale'),'sin cambio · el lote entero se rechaza sin escribir ni auditar (también la foto nueva de la otra fila)');
select is((select count(*) from juntia_data.idempotency_records where idempotency_key='44444444-0010-4000-8000-000000000030'),0::bigint,'sin cambio · ni la clave queda guardada');
-- Un importe nuevo explícito en el mismo elemento se inserta aunque otra foto se haya escrito después de abrir la hoja (R2).
select tests.authenticate_as('a0100000-0000-4000-8000-0000000000e1');
insert into res select 'explicit',to_jsonb(pg_temp.err(pg_temp.rec(gen_random_uuid()::text,jsonb_build_array(pg_temp.new(pg_temp.id('cuenta_nos'),'430000000',current_date-1)))));
reset role;
select is(pg_temp.res('explicit')#>>'{}','ok','sin cambio · un importe nuevo explícito se inserta aunque haya otra foto posterior');
select is(juntia_private.net_worth_current_snapshot(pg_temp.id('cuenta_nos')),pg_temp.id('nos_s2'),'foto vigente · la de fecha mayor sigue rigiendo');
-- Un «sin cambio» sobre la vigente sí se registra: el importe de la confirmada, con la fecha de hoy.
select tests.authenticate_as('a0100000-0000-4000-8000-0000000000e1');
insert into k select 'nos_s3',(pg_temp.call(pg_temp.rec(gen_random_uuid()::text,jsonb_build_array(pg_temp.confirm(pg_temp.id('cuenta_nos'),pg_temp.id('nos_s2')))))
 ->'snapshots'->0->>'snapshot_id')::uuid;
-- confirms_snapshot_id de OTRO elemento: no es la vigente de ese elemento → JT808.
insert into res select 'other_item',to_jsonb(pg_temp.err(pg_temp.rec(gen_random_uuid()::text,jsonb_build_array(pg_temp.confirm(pg_temp.id('cuenta_ana'),pg_temp.id('nos_s3'))))));
reset role;
select is((select jsonb_build_object('date',as_of_date,'amount',amount_minor,'confirms',confirms_snapshot_id,'author',author_user_id) from juntia_data.net_worth_snapshots
  where id=pg_temp.id('nos_s3')),jsonb_build_object('date',current_date,'amount',455000000,'confirms',pg_temp.id('nos_s2'),'author','a0100000-0000-4000-8000-0000000000e1'),
 'sin cambio · la foto que confirma: mismo importe, fecha de hoy');
select is((select action from v_au where entity_id=pg_temp.id('nos_s3')),'confirm','auditoría · el «sin cambio» como confirm');
select is(split_part(pg_temp.res('other_item')#>>'{}','|',1),'JT808','sin cambio · con la foto de otro elemento se rechaza');

-- Desempate de la foto vigente (FR-021): fecha, luego registro, luego id. Fotos cargadas como dueño con el mismo instante.
insert into k select 'empate',(select id from juntia_data.net_worth_items where id=pg_temp.id('tarjeta_ana'));
insert into juntia_data.net_worth_snapshots(id,item_id,as_of_date,amount_minor,author_user_id,created_at) values
 ('f0100000-0000-4000-8000-0000000000e1',pg_temp.id('empate'),current_date-2,100000000,'a0100000-0000-4000-8000-0000000000e1','2026-12-01 10:00:00-05'),
 ('f0100000-0000-4000-8000-0000000000e2',pg_temp.id('empate'),current_date-2,200000000,'a0100000-0000-4000-8000-0000000000e1','2026-12-01 10:00:00-05'),
 ('f0100000-0000-4000-8000-0000000000e0',pg_temp.id('empate'),current_date-3,300000000,'a0100000-0000-4000-8000-0000000000e1','2026-12-01 11:00:00-05');
select is(juntia_private.net_worth_current_snapshot(pg_temp.id('empate')),'f0100000-0000-4000-8000-0000000000e2'::uuid,'foto vigente · misma fecha y registro: el id mayor');
insert into juntia_data.net_worth_snapshots(id,item_id,as_of_date,amount_minor,author_user_id,created_at) values
 ('f0100000-0000-4000-8000-0000000000d9',pg_temp.id('empate'),current_date-2,400000000,'a0100000-0000-4000-8000-0000000000e1','2026-12-01 10:00:01-05');
select is(juntia_private.net_worth_current_snapshot(pg_temp.id('empate')),'f0100000-0000-4000-8000-0000000000d9'::uuid,'foto vigente · misma fecha: el registro posterior antes que el id');
select tests.authenticate_as('a0100000-0000-4000-8000-0000000000e1');
insert into res select 'tie_old',to_jsonb(pg_temp.err(pg_temp.rec(gen_random_uuid()::text,jsonb_build_array(pg_temp.confirm(pg_temp.id('empate'),'f0100000-0000-4000-8000-0000000000e2')))));
insert into res select 'tie_new',to_jsonb(pg_temp.err(pg_temp.rec(gen_random_uuid()::text,jsonb_build_array(pg_temp.confirm(pg_temp.id('empate'),'f0100000-0000-4000-8000-0000000000d9')))));
reset role;
select is(split_part(pg_temp.res('tie_old')#>>'{}','|',1),'JT808','foto vigente · el «sin cambio» de la que perdió el desempate se rechaza');
select is(pg_temp.res('tie_new')#>>'{}','ok','foto vigente · el de la que ganó el desempate se registra');

-- =====================================================================================================================
-- Anular una foto (FR-021; ADR-007).
-- =====================================================================================================================
select tests.authenticate_as('a0100000-0000-4000-8000-0000000000e1');
insert into res select 'void',pg_temp.call(format($q$select public.void_net_worth_snapshot('44444444-0010-4000-8000-000000000040',%L)$q$,pg_temp.id('nos_s3')));
insert into res select 'void_again',to_jsonb(pg_temp.err(format($q$select public.void_net_worth_snapshot(gen_random_uuid()::text,%L)$q$,pg_temp.id('nos_s3'))));
insert into res select 'void_retry',pg_temp.call(format($q$select public.void_net_worth_snapshot('44444444-0010-4000-8000-000000000040',%L)$q$,pg_temp.id('nos_s3')));
insert into res select 'void_none',to_jsonb(pg_temp.err(format($q$select public.void_net_worth_snapshot(gen_random_uuid()::text,%L)$q$,gen_random_uuid())));
-- Anulada la vigente, confirmarla ya no vale.
insert into res select 'confirm_voided',to_jsonb(pg_temp.err(pg_temp.rec(gen_random_uuid()::text,jsonb_build_array(pg_temp.confirm(pg_temp.id('cuenta_nos'),pg_temp.id('nos_s3'))))));
reset role;
select is(pg_temp.res('void'),jsonb_build_object('status','ok','item_id',pg_temp.id('cuenta_nos'),'snapshot_id',pg_temp.id('nos_s3')),'anular · el resultado');
select is((select jsonb_build_object('voided',voided_at is not null,'by',voided_by) from juntia_data.net_worth_snapshots where id=pg_temp.id('nos_s3')),
 jsonb_build_object('voided',true,'by','a0100000-0000-4000-8000-0000000000e1'),'anular · se conserva, marcada');
select is(pg_temp.res('void_again')#>>'{}','JT807|netWorthSnapshotAlreadyVoided|','anular · dos veces → JT807');
select is(pg_temp.res('void_retry'),pg_temp.res('void')||'{"status":"completed"}','idempotencia · el reintento de la anulación recibe su resultado, no JT807');
select is(pg_temp.res('void_none')#>>'{}','JT806|netWorthSnapshotNotFound|','anular · una inexistente → JT806');
select is(juntia_private.net_worth_current_snapshot(pg_temp.id('cuenta_nos')),pg_temp.id('nos_s2'),'anular · deja de regir: vuelve la anterior');
select is(split_part(pg_temp.res('confirm_voided')#>>'{}','|',1),'JT808','anular · confirmar la anulada se rechaza');
select is(pg_temp.ver('cuenta_nos'),2,'anular · no sube la versión (R2)');
select is((select jsonb_build_object('action',action,'amount',"before"->>'amount_minor','voided',"after"->'voided') from v_au where entity_id=pg_temp.id('nos_s3') and action='void'),
 jsonb_build_object('action','void','amount','455000000','voided',true),'auditoría · anular');

-- =====================================================================================================================
-- Vincular y desvincular un bien con un crédito (C-7; FR-033, FR-081).
-- =====================================================================================================================
select tests.authenticate_as('a0100000-0000-4000-8000-0000000000e1');
insert into k select 'hipoteca',(public.create_credit(gen_random_uuid()::text,'me','Hipoteca de Ana',null,'disbursement','2010-01-10','9500000000',108000,
 '8583006947708344','103835800',180,'2010-02-10',10,null,null)->>'credit_id')::uuid;
insert into res select 'link',pg_temp.call(format($q$select public.link_credit_to_item(gen_random_uuid()::text,%L,1,%L)$q$,pg_temp.id('casa_ana'),pg_temp.id('hipoteca')));
insert into res select 'link_stale',to_jsonb(pg_temp.err(format($q$select public.link_credit_to_item(gen_random_uuid()::text,%L,1,%L)$q$,pg_temp.id('casa2_ana'),pg_temp.id('hipoteca'))));
insert into res select 'link_twice',to_jsonb(pg_temp.err(format($q$select public.link_credit_to_item(gen_random_uuid()::text,%L,%s,%L)$q$,pg_temp.id('casa_ana'),
 pg_temp.ver('casa_ana'),pg_temp.id('hipoteca'))));
insert into res select 'link_account',to_jsonb(pg_temp.err(format($q$select public.link_credit_to_item(gen_random_uuid()::text,%L,%s,%L)$q$,pg_temp.id('cdt_ana'),
 pg_temp.ver('cdt_ana'),pg_temp.id('hipoteca'))));
insert into res select 'unlink',pg_temp.call(format($q$select public.unlink_credit_from_item(gen_random_uuid()::text,%L,2,%L)$q$,pg_temp.id('casa_ana'),pg_temp.id('hipoteca')));
insert into res select 'unlink_again',to_jsonb(pg_temp.err(format($q$select public.unlink_credit_from_item(gen_random_uuid()::text,%L,3,%L)$q$,pg_temp.id('casa_ana'),pg_temp.id('hipoteca'))));
reset role;
select is(pg_temp.res('link')->'version','2'::jsonb,'vincular · sube la versión del bien');
select is(pg_temp.res('link_stale')#>>'{}','JT809|netWorthLinkNotAllowed|','vincular · un crédito, a lo sumo un bien (ya vinculado, no va en otro)');
select is(pg_temp.res('link_twice')#>>'{}','JT809|netWorthLinkNotAllowed|','vincular · ni dos veces en el mismo bien');
select is(pg_temp.res('link_account')#>>'{}','JT809|netWorthLinkNotAllowed|','vincular · solo un bien (no una cuenta)');
select is(pg_temp.res('unlink')->'version','3'::jsonb,'desvincular · sube la versión');
select is(pg_temp.res('unlink_again')#>>'{}','JT811|netWorthCreditNotFound|','desvincular · uno que no está vinculado → JT811');
select is((select jsonb_agg(action order by occurred_at,action) from v_au where entity_id=pg_temp.id('casa_ana') and action in ('link','unlink')),'["link", "unlink"]'::jsonb,
 'auditoría · vincular y desvincular');
select is((select count(*) from juntia_data.net_worth_credit_links where credit_id=pg_temp.id('hipoteca')),0::bigint,'desvincular · borra la fila');
select is((select count(*) from juntia_data.credits where id=pg_temp.id('hipoteca') and version=1),1::bigint,'vincular · no toca el crédito');

-- Revisión del PR #186 (M1): un bien archivado no deja el crédito atado para siempre. Se desvincula (auditado, versión + 1)
-- y el crédito se vincula a otro bien.
select tests.authenticate_as('a0100000-0000-4000-8000-0000000000e1');
insert into k select 'casa3_ana',(pg_temp.call(pg_temp.mk(gen_random_uuid()::text,'me','asset','home','Casa vieja de Ana','20000000000',current_date-10))->>'item_id')::uuid;
insert into res select 'm1_link',pg_temp.call(format($q$select public.link_credit_to_item(gen_random_uuid()::text,%L,1,%L)$q$,pg_temp.id('casa3_ana'),pg_temp.id('hipoteca')));
insert into res select 'm1_archive',pg_temp.call(format($q$select public.archive_net_worth_item(gen_random_uuid()::text,%L,2)$q$,pg_temp.id('casa3_ana')));
insert into res select 'm1_link_other',to_jsonb(pg_temp.err(format($q$select public.link_credit_to_item(gen_random_uuid()::text,%L,%s,%L)$q$,pg_temp.id('casa2_ana'),
 pg_temp.ver('casa2_ana'),pg_temp.id('hipoteca'))));
insert into res select 'm1_unlink',pg_temp.call(format($q$select public.unlink_credit_from_item(gen_random_uuid()::text,%L,3,%L)$q$,pg_temp.id('casa3_ana'),pg_temp.id('hipoteca')));
insert into res select 'm1_relink',pg_temp.call(format($q$select public.link_credit_to_item(gen_random_uuid()::text,%L,%s,%L)$q$,pg_temp.id('casa2_ana'),
 pg_temp.ver('casa2_ana'),pg_temp.id('hipoteca')));
reset role;
select is(pg_temp.res('m1_archive')->>'item_status','archived','M1 · el bien vinculado se archiva');
select is(pg_temp.res('m1_link_other')#>>'{}','JT809|netWorthLinkNotAllowed|','M1 · mientras siga vinculado al archivado, no va a otro bien');
select is(pg_temp.res('m1_unlink')-'item_id',jsonb_build_object('status','ok','version',4,'item_status','archived'),'M1 · se desvincula del bien archivado (versión + 1)');
select is((select count(*) from v_au where entity_id=pg_temp.id('casa3_ana') and action='unlink'),1::bigint,'M1 · desvincular del archivado queda auditado');
select is(pg_temp.res('m1_relink')->>'status','ok','M1 · y el crédito se vincula a otro bien');
select is((select item_id from juntia_data.net_worth_credit_links where credit_id=pg_temp.id('hipoteca')),pg_temp.id('casa2_ana'),'M1 · el vínculo queda en el bien nuevo');

-- =====================================================================================================================
-- Archivar (FR-005): deja de admitir escrituras; conserva su historial.
-- =====================================================================================================================
select tests.authenticate_as('a0100000-0000-4000-8000-0000000000e1');
insert into res select 'archive',pg_temp.call(format($q$select public.archive_net_worth_item('44444444-0010-4000-8000-000000000050',%L,2)$q$,pg_temp.id('cuenta_ana')));
-- La respuesta perdida: el reintento con la versión de antes recibe el resultado, no JT802 ni JT803 (idempotencia primero).
insert into res select 'archive_retry',pg_temp.call(format($q$select public.archive_net_worth_item('44444444-0010-4000-8000-000000000050',%L,2)$q$,pg_temp.id('cuenta_ana')));
insert into res select 'archive_again',to_jsonb(pg_temp.err(format($q$select public.archive_net_worth_item(gen_random_uuid()::text,%L,3)$q$,pg_temp.id('cuenta_ana'))));
insert into res select 'archived_update',to_jsonb(pg_temp.err(format($q$select public.update_net_worth_item(gen_random_uuid()::text,%L,3,'savings','Otra')$q$,pg_temp.id('cuenta_ana'))));
insert into res select 'archived_snapshot',to_jsonb(pg_temp.err(pg_temp.rec(gen_random_uuid()::text,jsonb_build_array(pg_temp.new(pg_temp.id('cuenta_ana'),'100',current_date)))));
insert into res select 'archived_void',to_jsonb(pg_temp.err(format($q$select public.void_net_worth_snapshot(gen_random_uuid()::text,%L)$q$,pg_temp.id('cuenta_ana_s1'))));
reset role;
select is(pg_temp.res('archive'),jsonb_build_object('status','ok','item_id',pg_temp.id('cuenta_ana'),'version',3,'item_status','archived'),'archivar · el resultado');
select is(pg_temp.res('archive_retry'),pg_temp.res('archive')||'{"status":"completed"}','idempotencia · el reintento de archivar recibe el resultado guardado');
select is(pg_temp.res('archive_again')#>>'{}','JT803|netWorthItemArchived|','archivar · dos veces → JT803');
select is(pg_temp.res('archived_update')#>>'{}','JT803|netWorthItemArchived|','archivado · no se edita');
select is(pg_temp.res('archived_snapshot')#>>'{}','JT803|netWorthItemArchived|','archivado · no admite fotos');
select is(pg_temp.res('archived_void')#>>'{}','JT803|netWorthItemArchived|','archivado · ni anular las suyas');
select is((select count(*) from juntia_data.net_worth_snapshots where item_id=pg_temp.id('cuenta_ana')),2::bigint,'archivado · conserva su historial');
select is((select jsonb_build_object('status',"after"->>'status','version',"after"->'version') from v_au where entity_id=pg_temp.id('cuenta_ana') and action='archive'),
 jsonb_build_object('status','archived','version',3),'auditoría · archivar');

-- =====================================================================================================================
-- Prueba negativa de llamada directa (FR-090): como authenticated, la RPC pública con lo que el servidor no enviaría.
-- =====================================================================================================================
select tests.authenticate_as('b0100000-0000-4000-8000-0000000000e2');
insert into k select 'cuenta_bruno',(pg_temp.call(pg_temp.mk(gen_random_uuid()::text,'me','account','savings','Cuenta de Bruno','100000000',current_date-1))->>'item_id')::uuid;
reset role;
insert into fp values('directa',pg_temp.footprint());
select tests.authenticate_as('a0100000-0000-4000-8000-0000000000e1');
insert into res select 'direct_foreign',to_jsonb(pg_temp.err(pg_temp.rec(gen_random_uuid()::text,jsonb_build_array(pg_temp.new(pg_temp.id('cuenta_bruno'),'100',current_date)))));
insert into res select 'direct_future',to_jsonb(pg_temp.err(pg_temp.rec(gen_random_uuid()::text,jsonb_build_array(pg_temp.new(pg_temp.id('casa_ana'),'100',current_date+30)))));
insert into res select 'direct_not_uuid',to_jsonb(pg_temp.err(pg_temp.rec(gen_random_uuid()::text,
 '[{"item_id":"------------------------------------","kind":"new","amount_minor":"100","as_of_date":"2026-01-01"}]'::jsonb)));
insert into res select 'direct_not_uuid_confirm',to_jsonb(pg_temp.err(pg_temp.rec(gen_random_uuid()::text,
 jsonb_build_array(jsonb_build_object('item_id',pg_temp.id('casa_ana'),'kind','confirm','confirms_snapshot_id','aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa')))));
insert into res select 'direct_type',to_jsonb(pg_temp.err(pg_temp.mk(gen_random_uuid()::text,'me','liability','home','Mal')));
insert into res select 'direct_type_update',to_jsonb(pg_temp.err(format($q$select public.update_net_worth_item(gen_random_uuid()::text,%L,%s,'savings','Casa')$q$,
 pg_temp.id('casa_ana'),pg_temp.ver('casa_ana'))));
reset role;
select is(pg_temp.res('direct_foreign')#>>'{}','JT801|netWorthItemNotFound|','RPC directa · una foto en el elemento de otra persona');
select is(pg_temp.res('direct_future')#>>'{}','JT805|netWorthSnapshotInFuture|','RPC directa · una foto con fecha futura');
select is(pg_temp.res('direct_not_uuid')#>>'{}','JT804|netWorthInvalid|shape','RPC directa · un item_id que no es un UUID canónico');
select is(pg_temp.res('direct_not_uuid_confirm')#>>'{}','JT804|netWorthInvalid|shape','RPC directa · una foto confirmada que no es un UUID canónico');
select is(pg_temp.res('direct_type')#>>'{}','JT804|netWorthInvalid|type','RPC directa · crear con un tipo de otra clase');
select is(pg_temp.res('direct_type_update')#>>'{}','JT804|netWorthInvalid|type','RPC directa · editar un bien a un tipo de cuenta');
select is(pg_temp.footprint(),(select f from fp where name='directa'),'RPC directa · nada escrito ni auditado');

select * from finish();
rollback;
