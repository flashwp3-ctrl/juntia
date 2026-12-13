-- 010 · Cuentas, activos y patrimonio · pgTAP de las tablas (PR A, T005). ADR-023 §1, §2 y §6; data-model.md; Plan R1 a
-- R3. Filas insertadas como dueño de las tablas (postgres) para los check, los únicos y las FK; los triggers (que eximen
-- al dueño) como juntia_writer. Dueño XOR pareja; tipo de su clase; disponibilidad y vencimiento solo en cuentas; precio
-- final solo en off_plan; fotos de solo inserción y anulación, no negativas, sin fecha futura, la que confirma; suma 100
-- de la participación; vínculo bien–crédito de mismo contexto y de clase asset, un bien por crédito. Todo ficticio.
-- Termina en rollback.
begin;
select no_plan();
set local timezone to 'America/Bogota';

select tests.create_user('a0100000-0000-4000-8000-00000000000a','ana.patrimonio@seed.test');
select tests.create_user('b0100000-0000-4000-8000-00000000000b','bruno.patrimonio@seed.test');
select tests.create_user('c0100000-0000-4000-8000-00000000000c','carla.patrimonio@seed.test');
select tests.seed_couple('90100000-0000-4000-8000-000000000001','a0100000-0000-4000-8000-00000000000a','b0100000-0000-4000-8000-00000000000b');

create temp table c as select 'a0100000-0000-4000-8000-00000000000a'::uuid as ana,'b0100000-0000-4000-8000-00000000000b'::uuid as bruno,
 'c0100000-0000-4000-8000-00000000000c'::uuid as carla,'90100000-0000-4000-8000-000000000001'::uuid as g;

-- El SQLSTATE con el que falla una sentencia ('ok' si pasa); en los errores JT, también el detail (el motivo).
create function pg_temp.err(q text) returns text language plpgsql as $$
declare st text; det text;
begin
 execute q; return 'ok';
exception when others then
 get stacked diagnostics st=returned_sqlstate,det=pg_exception_detail;
 return st||case when st like 'JT%' and coalesce(det,'')<>'' then '|'||det else '' end;
end $$;
grant execute on function pg_temp.err(text) to juntia_writer;
-- Un elemento como dueño: columnas y valores extra para cada caso.
create function pg_temp.item(p_id uuid,p_owner uuid,p_group uuid,p_class text,p_type text,p_cols text default '',p_vals text default '') returns text
 language sql return pg_temp.err(format($q$insert into juntia_data.net_worth_items(id,owner_user_id,group_id,item_class,item_type,name,created_by,updated_by%s)
  values(%L,%L,%L,%L,%L,'Ahorros','a0100000-0000-4000-8000-00000000000a','a0100000-0000-4000-8000-00000000000a'%s)$q$,p_cols,p_id,p_owner,p_group,p_class,p_type,p_vals));
create function pg_temp.acct(p_cols text,p_vals text) returns text language sql
 return pg_temp.item(gen_random_uuid(),'a0100000-0000-4000-8000-00000000000a',null,'account','savings',p_cols,p_vals);
create function pg_temp.upd(p_set text) returns text language sql
 return pg_temp.err(format('update juntia_data.net_worth_items set %s where id=%L',p_set,'e0100000-0000-4000-8000-000000000001'));

-- Bajo juntia_writer no se llama a pgTAP: el resultado se anota en wres y se afirma después de reset role.
create temp table wres(n serial,d text,have text,want text);
grant insert,select on wres to juntia_writer;
grant usage on sequence wres_n_seq to juntia_writer;
create function pg_temp.wtry(p_d text,p_q text,p_want text) returns void language sql
 as $w$ insert into wres(d,have,want) values(p_d,pg_temp.err(p_q),p_want) $w$;
grant execute on function pg_temp.wtry(text,text,text) to juntia_writer;

-- =====================================================================================================================
-- El elemento: checks como dueño (data-model).
-- =====================================================================================================================
select is(pg_temp.item('e0100000-0000-4000-8000-000000000001',(select ana from c),null,'account','savings'),'ok','elemento · una cuenta de Yo de Ana');
select is(pg_temp.item('e0100000-0000-4000-8000-000000000002',null,(select g from c),'account','checking'),'ok','elemento · una cuenta de Nosotros');
select is(pg_temp.item('e0100000-0000-4000-8000-000000000003',(select ana from c),null,'asset','home'),'ok','elemento · un bien de Yo de Ana');
select is(pg_temp.item('e0100000-0000-4000-8000-000000000004',null,(select g from c),'asset','vehicle'),'ok','elemento · un bien de Nosotros');
select is(pg_temp.item('e0100000-0000-4000-8000-000000000005',(select ana from c),null,'liability','credit_card'),'ok','elemento · una deuda de Yo');
select is(pg_temp.item(gen_random_uuid(),(select ana from c),(select g from c),'account','savings'),'23514','contexto · no los dos (dueño XOR pareja)');
select is(pg_temp.item(gen_random_uuid(),null,null,'account','savings'),'23514','contexto · no ninguno');
-- Tipo de su clase (decisión 37.2): la lista cerrada, por clase.
select is(pg_temp.item(gen_random_uuid(),(select ana from c),null,x.cl,x.ty),'ok','tipo · '||x.cl||' admite '||x.ty) from (values
 ('account','savings'),('account','checking'),('account','cash'),('account','cdt'),('account','investment_fund'),('account','stocks'),
 ('account','voluntary_pension'),('account','other_account'),('asset','home'),('asset','investment_property'),('asset','off_plan'),
 ('asset','vehicle'),('asset','other_asset'),('liability','credit_card'),('liability','informal_debt'),('liability','other_liability')) x(cl,ty);
select is(pg_temp.item(gen_random_uuid(),(select ana from c),null,x.cl,x.ty),'23514','tipo · '||x.cl||' no admite '||x.ty) from (values
 ('account','home'),('asset','savings'),('liability','vehicle'),('account','credit_card'),('asset','mortgage'),('liability','credit')) x(cl,ty);
select is(pg_temp.item(gen_random_uuid(),(select ana from c),null,'credit','savings'),'23514','clase · solo account, asset y liability (los créditos son de la 009)');
-- Textos.
select is(pg_temp.upd($$name=' Ahorros'$$),'23514','nombre · sin espacios al borde');
select is(pg_temp.upd($$name=''$$),'23514','nombre · no vacío');
select is(pg_temp.upd(format('name=%L',repeat('n',61))),'23514','nombre · hasta 60');
select is(pg_temp.upd(format('name=%L',repeat('n',60))),'ok','nombre · 60 sí');
select is(pg_temp.upd($$note=''$$),'23514','nota · vacía es nula');
select is(pg_temp.upd(format('note=%L',repeat('n',281))),'23514','nota · hasta 280');
select is(pg_temp.upd(format('legal_holder=%L',repeat('n',121))),'23514','titular · hasta 120');
select is(pg_temp.upd($$currency='USD'$$),'23514','moneda · COP');
-- C-12: disponibilidad solo en cuentas; vencimiento solo «con vencimiento».
select is(pg_temp.acct(',availability,maturity_date',$$,'term','2027-06-30'$$),'ok','disponibilidad · cuenta con vencimiento y fecha');
select is(pg_temp.acct(',availability',$$,'on_demand'$$),'ok','disponibilidad · a la vista');
select is(pg_temp.acct(',availability',$$,'restricted'$$),'ok','disponibilidad · restringida');
select is(pg_temp.acct(',availability',$$,'locked'$$),'23514','disponibilidad · lista cerrada');
select is(pg_temp.acct(',availability,maturity_date',$$,'on_demand','2027-06-30'$$),'23514','vencimiento · solo con disponibilidad term');
select is(pg_temp.acct(',maturity_date',$$,'2027-06-30'$$),'23514','vencimiento · no sin disponibilidad');
select is(pg_temp.item(gen_random_uuid(),(select ana from c),null,'asset','home',',availability',$$,'on_demand'$$),'23514','disponibilidad · no en un bien');
select is(pg_temp.item(gen_random_uuid(),(select ana from c),null,'liability','informal_debt',',availability',$$,'term'$$),'23514','disponibilidad · no en una deuda');
-- C-8: precio final solo en off_plan; valor de compra solo en bienes. Informativos.
select is(pg_temp.item(gen_random_uuid(),(select ana from c),null,'asset','off_plan',',final_price_minor,acquisition_minor',',35000000000,1000000000'),'ok',
 'informativos · sobre planos con precio final y valor de compra');
select is(pg_temp.item(gen_random_uuid(),(select ana from c),null,'asset','home',',final_price_minor',',35000000000'),'23514','precio final · solo sobre planos');
select is(pg_temp.acct(',final_price_minor',',35000000000'),'23514','precio final · no en una cuenta');
select is(pg_temp.acct(',acquisition_minor',',35000000000'),'23514','valor de compra · solo en bienes');
select is(pg_temp.item(gen_random_uuid(),(select ana from c),null,'liability','other_liability',',acquisition_minor',',100'),'23514','valor de compra · no en una deuda');
select is(pg_temp.item(gen_random_uuid(),(select ana from c),null,'asset','off_plan',',final_price_minor',',35000000050'),'23514','precio final · pesos enteros');
select is(pg_temp.item(gen_random_uuid(),(select ana from c),null,'asset','off_plan',',final_price_minor',',0'),'23514','precio final · positivo');
select is(pg_temp.item(gen_random_uuid(),(select ana from c),null,'asset','home',',acquisition_minor',',100000000000000'),'23514','valor de compra · hasta 99.999.999.999.900');
select is(pg_temp.item(gen_random_uuid(),(select ana from c),null,'asset','home',',acquisition_minor',',99999999999900'),'ok','valor de compra · el tope');
-- Estado y versión.
select is(pg_temp.upd($$status='archived'$$),'23514','estado · archivado con archived_at');
select is(pg_temp.upd($$archived_at=now()$$),'23514','estado · archived_at solo si archivado');
select is(pg_temp.upd($$status='closed',archived_at=now()$$),'23514','estado · active o archived');
select is(pg_temp.upd($$version=0$$),'23514','versión · desde 1');
select is(pg_temp.item(gen_random_uuid(),'d0100000-0000-4000-8000-0000000000ff',null,'account','savings'),'23503','dueño · un usuario que existe');

-- =====================================================================================================================
-- Las fotos: checks y FK como dueño.
-- =====================================================================================================================
create function pg_temp.snap(p_item text,p_amount bigint,p_cols text default '',p_vals text default '') returns text language sql
 return pg_temp.err(format($q$insert into juntia_data.net_worth_snapshots(item_id,as_of_date,amount_minor,author_user_id%s)
  values(%L,'2026-11-30',%s,'a0100000-0000-4000-8000-00000000000a'%s)$q$,p_cols,p_item,p_amount,p_vals));
select is(pg_temp.snap('e0100000-0000-4000-8000-000000000001',1250000000,',id',$$,'f0100000-0000-4000-8000-000000000001'$$),'ok','foto · una de la cuenta de Ana');
select is(pg_temp.snap('e0100000-0000-4000-8000-000000000001',0),'ok','foto · cero (una cuenta vacía)');
select is(pg_temp.snap('e0100000-0000-4000-8000-000000000001',99999999999900),'ok','foto · el tope (FR-012)');
select is(pg_temp.snap('e0100000-0000-4000-8000-000000000001',100000000000000),'23514','foto · por encima del tope');
select is(pg_temp.snap('e0100000-0000-4000-8000-000000000001',-100),'23514','foto · no negativa');
select is(pg_temp.snap('e0100000-0000-4000-8000-000000000001',150),'23514','foto · pesos enteros');
select is(pg_temp.snap('e0100000-0000-4000-8000-000000000001',100,',voided_at',',now()'),'23514','foto · voided_at y voided_by juntos');
select is(pg_temp.snap('e0100000-0000-4000-8000-000000000001',100,',id,confirms_snapshot_id',$$,'f0100000-0000-4000-8000-0000000000ee','f0100000-0000-4000-8000-0000000000ee'$$),
 '23514','foto · no se confirma a sí misma');
select is(pg_temp.snap('e0100000-0000-4000-8000-000000000001',100,',confirms_snapshot_id',$$,'f0100000-0000-4000-8000-0000000000dd'$$),'23503','foto · confirma una que existe');
select is(pg_temp.snap('e0100000-0000-4000-8000-0000000000ff',100),'23503','foto · de un elemento que existe');
select ok((select condeferrable and not condeferred from pg_constraint where conrelid='juntia_data.net_worth_snapshots'::regclass
  and conname='net_worth_snapshots_confirms_snapshot_id_fkey'),'foto · la referencia a la confirmada es deferrable initially immediate (restauración, T016)');
select is(pg_temp.err($$delete from juntia_data.net_worth_items where id='e0100000-0000-4000-8000-000000000001'$$),'23503',
 'elemento · con fotos no se borra ni como dueño (FR-005: se archiva)');
select is((select array_agg(indexdef order by indexname) from pg_indexes where schemaname='juntia_data' and indexname='net_worth_snapshots_current'),
 array['CREATE INDEX net_worth_snapshots_current ON juntia_data.net_worth_snapshots USING btree (item_id, as_of_date DESC, created_at DESC, id DESC)'],
 'foto vigente · el índice sigue el orden de FR-021 (fecha, registro, id)');

-- La participación y el vínculo, como dueño.
insert into juntia_data.net_worth_item_shares(item_id,user_id,percent) values
 ('e0100000-0000-4000-8000-000000000002',(select ana from c),50),('e0100000-0000-4000-8000-000000000002',(select bruno from c),50),
 ('e0100000-0000-4000-8000-000000000004',(select ana from c),50),('e0100000-0000-4000-8000-000000000004',(select bruno from c),50);
select is(pg_temp.err($$update juntia_data.net_worth_item_shares set percent=101 where item_id='e0100000-0000-4000-8000-000000000002' and user_id='a0100000-0000-4000-8000-00000000000a'$$),
 '23514','participación · hasta 100');
select is(pg_temp.err($$update juntia_data.net_worth_item_shares set percent=-1 where item_id='e0100000-0000-4000-8000-000000000002' and user_id='a0100000-0000-4000-8000-00000000000a'$$),
 '23514','participación · no negativa');
select is(pg_temp.err($$insert into juntia_data.net_worth_item_shares(item_id,user_id,percent) values('e0100000-0000-4000-8000-000000000002','a0100000-0000-4000-8000-00000000000a',0)$$),
 '23505','participación · una fila por persona');
-- Créditos de la 009 (S1, como en 18a): uno de Yo de Ana, uno de Nosotros y uno de Yo de Bruno.
create function pg_temp.credit(p_id uuid,p_owner uuid,p_group uuid) returns void language sql
 as $q$ insert into juntia_data.credits(id,owner_user_id,group_id,name,start_kind,start_date,principal_minor,rate_ea_millionths,
   installment_minor,term_months,first_due_date,pay_day,rate_monthly_e18,created_by,updated_by)
  values(p_id,p_owner,p_group,'Hipoteca','disbursement','2010-01-10',9500000000,108000,103835800,180,'2010-02-10',10,8583006947708344,
   coalesce(p_owner,'a0100000-0000-4000-8000-00000000000a'),coalesce(p_owner,'a0100000-0000-4000-8000-00000000000a')) $q$;
select pg_temp.credit('c0100000-0000-4000-8000-0000000000a1',(select ana from c),null);
select pg_temp.credit('c0100000-0000-4000-8000-0000000000a2',(select ana from c),null);
select pg_temp.credit('c0100000-0000-4000-8000-0000000000a3',(select ana from c),null);
select pg_temp.credit('c0100000-0000-4000-8000-0000000000a4',(select ana from c),null);
select pg_temp.credit('c0100000-0000-4000-8000-0000000000a5',(select ana from c),null);
select pg_temp.credit('c0100000-0000-4000-8000-0000000000b1',null,(select g from c));
select pg_temp.credit('c0100000-0000-4000-8000-0000000000b2',null,(select g from c));
select pg_temp.credit('c0100000-0000-4000-8000-0000000000f1',(select bruno from c),null);
select is(pg_temp.err($$insert into juntia_data.net_worth_credit_links(credit_id,item_id,created_by)
 values('c0100000-0000-4000-8000-0000000000a1','e0100000-0000-4000-8000-000000000003','a0100000-0000-4000-8000-00000000000a')$$),'ok','vínculo · dueño: bien de Yo con crédito de Yo');
select is(pg_temp.err($$insert into juntia_data.net_worth_credit_links(credit_id,item_id,created_by)
 values('c0100000-0000-4000-8000-0000000000a1','e0100000-0000-4000-8000-000000000003','a0100000-0000-4000-8000-00000000000a')$$),'23505','vínculo · un bien por crédito (único)');
select is(pg_temp.err($$insert into juntia_data.net_worth_credit_links(credit_id,item_id,created_by)
 values('c0100000-0000-4000-8000-0000000000dd','e0100000-0000-4000-8000-000000000003','a0100000-0000-4000-8000-00000000000a')$$),'23503','vínculo · un crédito que existe');

-- =====================================================================================================================
-- Triggers como juntia_writer (no dueño), con permisos y políticas temporales que deshace el rollback.
-- =====================================================================================================================
grant update,delete on juntia_data.net_worth_items,juntia_data.net_worth_snapshots,juntia_data.net_worth_item_shares,juntia_data.net_worth_credit_links to juntia_writer;
create policy tmp_writer_delete on juntia_data.net_worth_items for delete to juntia_writer using (true);
create policy tmp_writer_delete on juntia_data.net_worth_snapshots for delete to juntia_writer using (true);
create policy tmp_writer_delete on juntia_data.net_worth_item_shares for delete to juntia_writer using (true);
create policy tmp_writer_upd on juntia_data.net_worth_credit_links for update to juntia_writer using (true) with check (true);
-- Una foto vieja de la cuenta de Ana y otra de su bien, para el «sin cambio».
insert into juntia_data.net_worth_snapshots(id,item_id,as_of_date,amount_minor,author_user_id,voided_at,voided_by) values
 ('f0100000-0000-4000-8000-000000000002','e0100000-0000-4000-8000-000000000003','2026-11-30',50000000000,(select ana from c),null,null),
 ('f0100000-0000-4000-8000-000000000003','e0100000-0000-4000-8000-000000000001','2026-10-31',1250000000,(select ana from c),now(),(select ana from c));
select set_config('request.jwt.claims',jsonb_build_object('sub',(select ana from c),'role','authenticated')::text,true);
set local role juntia_writer;
-- 1. El elemento.
select pg_temp.wtry('versión · sube de 1 en 1',$$update juntia_data.net_worth_items set version=version+1,name='Ahorros de Ana',updated_by='a0100000-0000-4000-8000-00000000000a'
 where id='e0100000-0000-4000-8000-000000000001'$$,'ok');
select pg_temp.wtry('versión · no salta',$$update juntia_data.net_worth_items set version=version+2,updated_by='a0100000-0000-4000-8000-00000000000a'
 where id='e0100000-0000-4000-8000-000000000001'$$,'JT222');
select pg_temp.wtry('versión · un update sin subirla',$$update juntia_data.net_worth_items set name='Otro',updated_by='a0100000-0000-4000-8000-00000000000a'
 where id='e0100000-0000-4000-8000-000000000001'$$,'JT222');
select pg_temp.wtry('identidad · Yo no pasa a Nosotros (C-4)',$$update juntia_data.net_worth_items set owner_user_id=null,group_id='90100000-0000-4000-8000-000000000001',
 version=version+1,updated_by='a0100000-0000-4000-8000-00000000000a' where id='e0100000-0000-4000-8000-000000000001'$$,'JT013');
select pg_temp.wtry('identidad · la clase no cambia',$$update juntia_data.net_worth_items set item_class='asset',item_type='home',version=version+1,
 updated_by='a0100000-0000-4000-8000-00000000000a' where id='e0100000-0000-4000-8000-000000000001'$$,'JT013');
select pg_temp.wtry('identidad · la moneda no cambia',$$update juntia_data.net_worth_items set currency='COP ',version=version+1,
 updated_by='a0100000-0000-4000-8000-00000000000a' where id='e0100000-0000-4000-8000-000000000001'$$,'JT013');
select pg_temp.wtry('identidad · el autor no cambia',$$update juntia_data.net_worth_items set created_by='b0100000-0000-4000-8000-00000000000b',version=version+1,
 updated_by='a0100000-0000-4000-8000-00000000000a' where id='e0100000-0000-4000-8000-000000000001'$$,'JT013');
select pg_temp.wtry('elemento · sin delete (eliminar con fotos es archivar)',$$delete from juntia_data.net_worth_items where id='e0100000-0000-4000-8000-000000000005'$$,'JT222');
-- 2 y 3. Las fotos: solo inserción y anulación; fecha no futura; la que confirma.
select pg_temp.wtry('foto · con fecha futura (FR-021)',format($q$insert into juntia_data.net_worth_snapshots(item_id,as_of_date,amount_minor,author_user_id)
 values('e0100000-0000-4000-8000-000000000001',%L,100,'a0100000-0000-4000-8000-00000000000a')$q$,(statement_timestamp() at time zone 'America/Bogota')::date+1),'JT805');
select pg_temp.wtry('foto · con fecha de hoy en Bogotá',format($q$insert into juntia_data.net_worth_snapshots(item_id,as_of_date,amount_minor,author_user_id)
 values('e0100000-0000-4000-8000-000000000001',%L,100,'a0100000-0000-4000-8000-00000000000a')$q$,(statement_timestamp() at time zone 'America/Bogota')::date),'ok');
select pg_temp.wtry('foto · no nace anulada',$$insert into juntia_data.net_worth_snapshots(item_id,as_of_date,amount_minor,author_user_id,voided_at,voided_by)
 values('e0100000-0000-4000-8000-000000000001','2026-11-30',100,'a0100000-0000-4000-8000-00000000000a',now(),'a0100000-0000-4000-8000-00000000000a')$$,'JT222');
select pg_temp.wtry('sin cambio · confirma una foto de otro elemento',$$insert into juntia_data.net_worth_snapshots(item_id,as_of_date,amount_minor,author_user_id,confirms_snapshot_id)
 values('e0100000-0000-4000-8000-000000000001','2026-12-01',50000000000,'a0100000-0000-4000-8000-00000000000a','f0100000-0000-4000-8000-000000000002')$$,'JT804|confirms');
select pg_temp.wtry('sin cambio · con otro importe',$$insert into juntia_data.net_worth_snapshots(item_id,as_of_date,amount_minor,author_user_id,confirms_snapshot_id)
 values('e0100000-0000-4000-8000-000000000001','2026-12-01',1250000100,'a0100000-0000-4000-8000-00000000000a','f0100000-0000-4000-8000-000000000001')$$,'JT804|confirms');
select pg_temp.wtry('sin cambio · de una foto anulada',$$insert into juntia_data.net_worth_snapshots(item_id,as_of_date,amount_minor,author_user_id,confirms_snapshot_id)
 values('e0100000-0000-4000-8000-000000000001','2026-12-01',1250000000,'a0100000-0000-4000-8000-00000000000a','f0100000-0000-4000-8000-000000000003')$$,'JT804|confirms');
select pg_temp.wtry('sin cambio · mismo elemento y mismo importe',$$insert into juntia_data.net_worth_snapshots(id,item_id,as_of_date,amount_minor,author_user_id,confirms_snapshot_id)
 values('f0100000-0000-4000-8000-000000000004','e0100000-0000-4000-8000-000000000001','2026-12-01',1250000000,'a0100000-0000-4000-8000-00000000000a',
  'f0100000-0000-4000-8000-000000000001')$$,'ok');
select pg_temp.wtry('foto · el importe no cambia',$$update juntia_data.net_worth_snapshots set amount_minor=amount_minor+100 where id='f0100000-0000-4000-8000-000000000001'$$,'JT222');
select pg_temp.wtry('foto · la fecha no cambia',$$update juntia_data.net_worth_snapshots set as_of_date='2026-11-29' where id='f0100000-0000-4000-8000-000000000001'$$,'JT222');
select pg_temp.wtry('foto · lo que confirma no cambia',$$update juntia_data.net_worth_snapshots set confirms_snapshot_id=null where id='f0100000-0000-4000-8000-000000000004'$$,'JT222');
select pg_temp.wtry('foto · anular sí (ADR-007)',$$update juntia_data.net_worth_snapshots set voided_at=now(),voided_by='a0100000-0000-4000-8000-00000000000a'
 where id='f0100000-0000-4000-8000-000000000004'$$,'ok');
select pg_temp.wtry('foto · no se desanula',$$update juntia_data.net_worth_snapshots set voided_at=null,voided_by=null where id='f0100000-0000-4000-8000-000000000004'$$,'JT222');
select pg_temp.wtry('foto · no se anula dos veces',$$update juntia_data.net_worth_snapshots set voided_at=now(),voided_by='a0100000-0000-4000-8000-00000000000a'
 where id='f0100000-0000-4000-8000-000000000003'$$,'JT222');
select pg_temp.wtry('foto · sin delete',$$delete from juntia_data.net_worth_snapshots where id='f0100000-0000-4000-8000-000000000001'$$,'JT222');
-- 4 y 7. La participación: solo cambia percent; diferida, una fila por integrante activo y suma 100.
select pg_temp.wtry('participación · 60/40 en dos updates, verificada al final',$q$
 do $d$ begin
  update juntia_data.net_worth_item_shares set percent=60 where item_id='e0100000-0000-4000-8000-000000000002' and user_id='a0100000-0000-4000-8000-00000000000a';
  update juntia_data.net_worth_item_shares set percent=40 where item_id='e0100000-0000-4000-8000-000000000002' and user_id='b0100000-0000-4000-8000-00000000000b';
  set constraints juntia_data.net_worth_item_shares_check immediate;
  set constraints juntia_data.net_worth_item_shares_check deferred;
 end $d$$q$,'ok');
select pg_temp.wtry('participación · que no suma 100',$q$
 do $d$ begin
  update juntia_data.net_worth_item_shares set percent=70 where item_id='e0100000-0000-4000-8000-000000000004' and user_id='a0100000-0000-4000-8000-00000000000a';
  set constraints juntia_data.net_worth_item_shares_check immediate;
 end $d$$q$,'JT810');
select pg_temp.wtry('participación · una tercera persona fuera de la pareja',$q$
 do $d$ begin
  update juntia_data.net_worth_item_shares set percent=0 where item_id='e0100000-0000-4000-8000-000000000004' and user_id='b0100000-0000-4000-8000-00000000000b';
  insert into juntia_data.net_worth_item_shares(item_id,user_id,percent) values('e0100000-0000-4000-8000-000000000004','c0100000-0000-4000-8000-00000000000c',50);
  set constraints juntia_data.net_worth_item_shares_check immediate;
 end $d$$q$,'JT810');
select pg_temp.wtry('participación · solo en Nosotros',$q$
 do $d$ begin
  insert into juntia_data.net_worth_item_shares(item_id,user_id,percent) values('e0100000-0000-4000-8000-000000000001','a0100000-0000-4000-8000-00000000000a',100);
  set constraints juntia_data.net_worth_item_shares_check immediate;
 end $d$$q$,'JT810');
select pg_temp.wtry('participación · la persona no cambia',$$update juntia_data.net_worth_item_shares set user_id='c0100000-0000-4000-8000-00000000000c'
 where item_id='e0100000-0000-4000-8000-000000000004' and user_id='b0100000-0000-4000-8000-00000000000b'$$,'JT222');
select pg_temp.wtry('participación · sin delete',$$delete from juntia_data.net_worth_item_shares where item_id='e0100000-0000-4000-8000-000000000004'$$,'JT222');
-- 5. El vínculo bien–crédito: asset del mismo contexto; un crédito que no se ve da el mismo error que uno inexistente.
select pg_temp.wtry('vínculo · '||d,format($q$insert into juntia_data.net_worth_credit_links(credit_id,item_id,created_by)
 values(%L,%L,'a0100000-0000-4000-8000-00000000000a')$q$,cr,it),want) from (values
 ('c0100000-0000-4000-8000-0000000000a2','e0100000-0000-4000-8000-000000000003','bien de Yo con crédito de Yo','ok'),
 ('c0100000-0000-4000-8000-0000000000a3','e0100000-0000-4000-8000-000000000003','un bien, varios créditos','ok'),
 ('c0100000-0000-4000-8000-0000000000b1','e0100000-0000-4000-8000-000000000004','bien de Nosotros con crédito de Nosotros','ok'),
 ('c0100000-0000-4000-8000-0000000000a4','e0100000-0000-4000-8000-000000000001','una cuenta no se vincula','JT809'),
 ('c0100000-0000-4000-8000-0000000000a4','e0100000-0000-4000-8000-000000000005','una deuda no se vincula','JT809'),
 ('c0100000-0000-4000-8000-0000000000b2','e0100000-0000-4000-8000-000000000003','bien de Yo con crédito de Nosotros','JT809'),
 ('c0100000-0000-4000-8000-0000000000a5','e0100000-0000-4000-8000-000000000004','bien de Nosotros con crédito de Yo','JT809'),
 ('c0100000-0000-4000-8000-0000000000f1','e0100000-0000-4000-8000-000000000003','el crédito privado de Bruno no se ve','JT811'),
 ('c0100000-0000-4000-8000-0000000000dd','e0100000-0000-4000-8000-000000000003','un crédito inexistente, el mismo error','JT811'),
 ('c0100000-0000-4000-8000-0000000000a5','e0100000-0000-4000-8000-0000000000ff','un bien inexistente','JT801')) x(cr,it,d,want);
select pg_temp.wtry('vínculo · sin update',$$update juntia_data.net_worth_credit_links set item_id='e0100000-0000-4000-8000-000000000003'
 where credit_id='c0100000-0000-4000-8000-0000000000b1'$$,'JT222');
select pg_temp.wtry('vínculo · desvincular borra la fila',$$delete from juntia_data.net_worth_credit_links where credit_id='c0100000-0000-4000-8000-0000000000a3'$$,'ok');
reset role;
select is(w.have,w.want,w.d) from wres w order by w.n;
delete from wres;

select throws_ok(format('truncate juntia_data.%I cascade',t),null,null,t||' · sin truncate')
 from unnest(array['net_worth_credit_links','net_worth_item_shares','net_worth_snapshots','net_worth_items']) t;
update juntia_data.net_worth_items set name='Cuenta del dueño' where id='e0100000-0000-4000-8000-000000000001';
select is((select name from juntia_data.net_worth_items where id='e0100000-0000-4000-8000-000000000001'),'Cuenta del dueño',
 'dueño de la tabla · exento (restauración y borrado de cuenta)');
select is(pg_temp.err($$insert into juntia_data.net_worth_snapshots(item_id,as_of_date,amount_minor,author_user_id)
 values('e0100000-0000-4000-8000-000000000001','2999-01-01',100,'a0100000-0000-4000-8000-00000000000a')$$),'ok',
 'dueño de la tabla · exento también de la fecha (una carga restaurada no depende del reloj)');
-- Uno de Nosotros, con una pareja no activa: JT105 (el trigger de pareja activa, como metas y créditos).
select tests.seed_couple('90100000-0000-4000-8000-000000000002','c0100000-0000-4000-8000-00000000000c');
select is(pg_temp.item(gen_random_uuid(),null,'90100000-0000-4000-8000-000000000002','account','savings'),'JT105','Nosotros · solo con la pareja activa');

-- Ampliaciones (ADR-023 §6): auditoría e idempotencia admiten lo nuevo y conservan lo anterior.
select ok(pg_get_constraintdef((select oid from pg_constraint where conrelid='juntia_data.audit_events'::regclass and conname='audit_events_entity_type_check'))
  ~ x,'auditoría · entity_type admite '||x) from unnest(array['''net_worth_item''','''net_worth_snapshot''','''credit_event''','''distribution''','''capture_preset''']) x;
select ok(pg_get_constraintdef((select oid from pg_constraint where conrelid='juntia_data.audit_events'::regclass and conname='audit_events_action_check'))
  ~ x,'auditoría · action admite '||x) from unnest(array['''unlink''','''link''','''confirm''','''adjust''','''archive''','''void''']) x;
select ok(pg_get_constraintdef((select oid from pg_constraint where conrelid='juntia_data.idempotency_records'::regclass and conname='idempotency_records_action_check'))
  ~ ('''' || x || ''''),'idempotencia · admite '||x) from unnest(array['create_net_worth_item','update_net_worth_item','archive_net_worth_item',
  'set_net_worth_item_shares','record_net_worth_snapshots','void_net_worth_snapshot','link_credit_to_item','unlink_credit_from_item',
  'create_credit','record_credit_event','save_distribution_standing','create_capture_preset','create_transaction']) x;

select * from finish();
rollback;
