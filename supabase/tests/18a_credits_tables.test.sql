-- 009 · Créditos y deudas · pgTAP de las tablas (PR A, T006). ADR-022 §2, §4, §5, §6 y §7; data-model.md.
-- Filas insertadas como dueño de las tablas (postgres) para los check y los únicos; los triggers (que eximen al dueño)
-- como juntia_writer. La verificación exacta de la tasa y el día de pago, la XOR de contexto, las marcas de estado, los
-- «si y solo si» de los eventos, solo inserción y anulación, versión de 1 en 1, el vínculo con la recurrencia y la
-- responsabilidad diferida. Escrita en rojo antes de la migración (T008). Todo ficticio. Termina en rollback.
begin;
select no_plan();
set local timezone to 'America/Bogota';

select tests.create_user('a0090000-0000-4000-8000-00000000000a','ana.credito@seed.test');
select tests.create_user('b0090000-0000-4000-8000-00000000000b','bruno.credito@seed.test');
select tests.create_user('c0090000-0000-4000-8000-00000000000c','carla.credito@seed.test');
select tests.seed_couple('90090000-0000-4000-8000-000000000001','a0090000-0000-4000-8000-00000000000a','b0090000-0000-4000-8000-00000000000b');

create temp table c as select 'a0090000-0000-4000-8000-00000000000a'::uuid as ana,'b0090000-0000-4000-8000-00000000000b'::uuid as bruno,
 'c0090000-0000-4000-8000-00000000000c'::uuid as carla,'90090000-0000-4000-8000-000000000001'::uuid as g;

-- Un crédito válido (S1, ADR-022 «Evidencia»): 10,8 % E.A., mensual truncada 0,008583006947708344.
create function pg_temp.ins(p_id uuid,p_owner uuid,p_group uuid,p_patch text default '') returns text language plpgsql as $$
declare st text;
begin
 execute format($q$insert into juntia_data.credits(id,owner_user_id,group_id,name,start_kind,start_date,principal_minor,rate_ea_millionths,
   installment_minor,term_months,first_due_date,pay_day,rate_monthly_e18,created_by,updated_by)
  select %L,%L,%L,'Hipoteca','disbursement','2010-01-10',9500000000,108000,103835800,180,'2010-02-10',10,8583006947708344,%L,%L %s$q$,
  p_id,p_owner,p_group,coalesce(p_owner,'a0090000-0000-4000-8000-00000000000a'),coalesce(p_owner,'a0090000-0000-4000-8000-00000000000a'),p_patch);
 return 'ok';
exception when others then get stacked diagnostics st=returned_sqlstate; return st;
end $$;
create function pg_temp.err(q text) returns text language plpgsql as $$
declare st text;
begin
 execute q; return 'ok';
exception when others then get stacked diagnostics st=returned_sqlstate; return st;
end $$;
grant execute on function pg_temp.err(text) to juntia_writer;

-- Bajo juntia_writer no se llama a pgTAP: el resultado se anota en wres y se afirma después de reset role.
create temp table wres(n serial,d text,have text,want text);
grant insert,select on wres to juntia_writer;
grant usage on sequence wres_n_seq to juntia_writer;
create function pg_temp.wtry(p_d text,p_q text,p_want text) returns void language sql
 as $w$ insert into wres(d,have,want) values(p_d,pg_temp.err(p_q),p_want) $w$;
grant execute on function pg_temp.wtry(text,text,text) to juntia_writer;

-- =====================================================================================================================
-- La tasa (§5): truncación exacta a 18 decimales, verificada con dos potencias. Referencias del barrido V1, sin recalcular.
-- =====================================================================================================================
select ok(juntia_private.credit_rate_is_exact(x.ea,x.i),'tasa · exacta '||x.ea) from (values (0,0::numeric),(1,83333295138::numeric),
 (108000,8583006947708344::numeric),(250000,18769265121506027::numeric),(1000000,59463094359295264::numeric)) x(ea,i);
select ok(not juntia_private.credit_rate_is_exact(x.ea,x.i+d),'tasa · '||x.ea||' con '||d||' no es la truncación')
 from (values (1,83333295138::numeric),(108000,8583006947708344::numeric),(1000000,59463094359295264::numeric)) x(ea,i) cross join unnest(array[-1,1]) d;
select ok(not juntia_private.credit_rate_is_exact(108000,8583006947708344.5),'tasa · no admite fracción');
select ok(not juntia_private.credit_rate_is_exact(1000001,0),'tasa · fuera de rango');

-- El día de pago (§2): un 30 cae el 28 de febrero y el 30 de marzo; un 31, el 30 de abril.
select is(juntia_private.credit_due_date('2027-01-30',30,2),'2027-02-28'::date,'día de pago · 30 → 28 de febrero');
select is(juntia_private.credit_due_date('2027-01-30',30,3),'2027-03-30'::date,'día de pago · 30 → 30 de marzo');
select is(juntia_private.credit_due_date('2027-01-31',31,4),'2027-04-30'::date,'día de pago · 31 → 30 de abril');
select is(juntia_private.credit_due_date('2028-01-31',31,2),'2028-02-29'::date,'día de pago · bisiesto');
select is(juntia_private.credit_due_date('2010-02-10',10,180),'2025-01-10'::date,'día de pago · la cuota 180 de los casos');

-- =====================================================================================================================
-- Checks y únicos (como dueño).
-- =====================================================================================================================
select is(pg_temp.ins('c1090000-0000-4000-8000-000000000001',(select ana from c),null),'ok','crédito · S1 de Yo de Ana');
select is(pg_temp.ins('c1090000-0000-4000-8000-000000000002',null,(select g from c)),'ok','crédito · uno de Nosotros');
select is(pg_temp.ins(gen_random_uuid(),(select ana from c),(select g from c)),'23514','contexto · no los dos');
select is(pg_temp.ins(gen_random_uuid(),null,null),'23514','contexto · no ninguno');
select is(pg_temp.err($$update juntia_data.credits set rate_monthly_e18=8583006947708345 where id='c1090000-0000-4000-8000-000000000001'$$),'23514',
 'tasa · el check rechaza una que no es la truncación exacta (también una fila restaurada)');
select is(pg_temp.err($$update juntia_data.credits set first_due_date='2010-02-11' where id='c1090000-0000-4000-8000-000000000001'$$),'23514','primera cuota · en el día de pago');
select is(pg_temp.err($$update juntia_data.credits set first_due_date='2010-01-10' where id='c1090000-0000-4000-8000-000000000001'$$),'23514','primera cuota · después del inicio');
select is(pg_temp.err($$update juntia_data.credits set status='paid' where id='c1090000-0000-4000-8000-000000000001'$$),'23514','estado · pagado con paid_at');
select is(pg_temp.err($$update juntia_data.credits set archived_at=now() where id='c1090000-0000-4000-8000-000000000001'$$),'23514','estado · archived_at solo si archivado');
select is(pg_temp.err($$update juntia_data.credits set principal_minor=9500000050 where id='c1090000-0000-4000-8000-000000000001'$$),'23514','importe · pesos enteros');
select is(pg_temp.err($$update juntia_data.credits set term_months=481 where id='c1090000-0000-4000-8000-000000000001'$$),'23514','plazo · hasta 480');
select is(pg_temp.err($$update juntia_data.credits set name=' Hipoteca' where id='c1090000-0000-4000-8000-000000000001'$$),'23514','nombre · sin espacios al borde');
select is(pg_temp.err($$update juntia_data.credits set currency='USD' where id='c1090000-0000-4000-8000-000000000001'$$),'23514','moneda · COP');

-- Los eventos: cada clase con sus campos y solo los suyos.
create function pg_temp.ev(p_kind text,p_amount bigint,p_mode text,p_anchor boolean,p_remaining integer) returns text language sql
 return pg_temp.err(format($q$insert into juntia_data.credit_events(credit_id,kind,effective_date,amount_minor,prepayment_mode,is_anchor,remaining_months,author_user_id)
  values('c1090000-0000-4000-8000-000000000001',%L,'2011-03-11',%s,%L,%L,%L,'a0090000-0000-4000-8000-00000000000a')$q$,p_kind,p_amount,p_mode,p_anchor,p_remaining));
select is(pg_temp.ev('prepayment',400000000,'term',null,null),'ok','evento · abono con modo');
select is(pg_temp.ev('prepayment',400000000,null,null,null),'23514','evento · abono sin modo');
select is(pg_temp.ev('installment',113035800,'term',null,null),'23514','evento · modo solo en el abono');
select is(pg_temp.ev('prepayment',0,'term',null,null),'23514','evento · abono positivo');
select is(pg_temp.ev('insurance',0,null,null,null),'ok','evento · seguros en cero');
select is(pg_temp.ev('statement',8000000000,null,true,120),'ok','evento · extracto con ancla y cuotas restantes');
select is(pg_temp.ev('statement',8000000000,null,false,null),'ok','evento · extracto sin ancla');
select is(pg_temp.ev('statement',8000000000,null,true,null),'23514','evento · ancla sin cuotas restantes');
select is(pg_temp.ev('statement',8000000000,null,false,120),'23514','evento · cuotas restantes solo con ancla');
select is(pg_temp.ev('statement',8000000000,null,null,null),'23514','evento · extracto dice si es ancla');
select is(pg_temp.ev('insurance',8500050,null,null,null),'23514','evento · pesos enteros');
select is(pg_temp.err($$update juntia_data.credit_events set voided_at=now() where kind='insurance'$$),'23514','evento · voided_at y voided_by juntos');

-- Una recurrencia, a lo sumo un crédito (data-model).
insert into juntia_data.recurring_rules(id,kind,owner_user_id,unit,"interval",origin_period_start,start_date,created_by,updated_by)
 values('e1090000-0000-4000-8000-00000000000a','expense',(select ana from c),'month',1,'2010-02-01','2010-02-10',(select ana from c),(select ana from c));
update juntia_data.credits set recurring_rule_id='e1090000-0000-4000-8000-00000000000a',version=version+1 where id='c1090000-0000-4000-8000-000000000001';
select is(pg_temp.ins(gen_random_uuid(),(select ana from c),null,'') ,'ok','vínculo · otro crédito sin recurrencia');
select is(pg_temp.err($$update juntia_data.credits set recurring_rule_id='e1090000-0000-4000-8000-00000000000a',version=version+1
 where id<>'c1090000-0000-4000-8000-000000000001' and owner_user_id='a0090000-0000-4000-8000-00000000000a'$$),'23505','vínculo · una recurrencia, un crédito');

-- =====================================================================================================================
-- Triggers como juntia_writer (no dueño), con permisos y políticas temporales que deshace el rollback.
-- =====================================================================================================================
grant update,delete on juntia_data.credits,juntia_data.credit_events,juntia_data.credit_shares to juntia_writer;
create policy tmp_writer_delete on juntia_data.credits for delete to juntia_writer using (true);
create policy tmp_writer_upd on juntia_data.credit_events for update to juntia_writer using (true) with check (true);
create policy tmp_writer_delete on juntia_data.credit_events for delete to juntia_writer using (true);
create policy tmp_writer_delete on juntia_data.credit_shares for delete to juntia_writer using (true);
select set_config('request.jwt.claims',jsonb_build_object('sub',(select ana from c),'role','authenticated')::text,true);
set local role juntia_writer;
select pg_temp.wtry('versión · sube de 1 en 1',$$update juntia_data.credits set version=version+1,updated_by='a0090000-0000-4000-8000-00000000000a' where id='c1090000-0000-4000-8000-000000000001'$$,'ok');
select pg_temp.wtry('versión · no salta',$$update juntia_data.credits set version=version+2,updated_by='a0090000-0000-4000-8000-00000000000a' where id='c1090000-0000-4000-8000-000000000001'$$,'JT222');
select pg_temp.wtry('versión · un update sin subirla',$$update juntia_data.credits set name='Otro',updated_by='a0090000-0000-4000-8000-00000000000a' where id='c1090000-0000-4000-8000-000000000001'$$,'JT222');
select pg_temp.wtry('identidad · el contexto no cambia (C-3)',$$update juntia_data.credits set owner_user_id=null,group_id='90090000-0000-4000-8000-000000000001',version=version+1,
 updated_by='a0090000-0000-4000-8000-00000000000a' where id='c1090000-0000-4000-8000-000000000001'$$,'JT013');
select pg_temp.wtry('crédito · sin delete',$$delete from juntia_data.credits where id='c1090000-0000-4000-8000-000000000001'$$,'JT222');
select pg_temp.wtry('eventos · sin cambiar el importe',$$update juntia_data.credit_events set amount_minor=amount_minor+100 where kind='prepayment'$$,'JT222');
select pg_temp.wtry('eventos · anular sí',$$update juntia_data.credit_events set voided_at=now(),voided_by='a0090000-0000-4000-8000-00000000000a' where kind='prepayment'$$,'ok');
select pg_temp.wtry('eventos · no se desanula',$$update juntia_data.credit_events set voided_at=null,voided_by=null where kind='prepayment'$$,'JT222');
select pg_temp.wtry('eventos · sin delete',$$delete from juntia_data.credit_events where kind='insurance'$$,'JT222');
-- El vínculo con la recurrencia (R7): una de gasto del mismo contexto; una inexistente o de otro contexto, el mismo error.
select pg_temp.wtry('vínculo · recurrencia inexistente',$$update juntia_data.credits set recurring_rule_id=gen_random_uuid(),version=version+1,
 updated_by='a0090000-0000-4000-8000-00000000000a' where id='c1090000-0000-4000-8000-000000000002'$$,'JT712');
select pg_temp.wtry('vínculo · una de Yo no va en un crédito de Nosotros',$$update juntia_data.credits set recurring_rule_id='e1090000-0000-4000-8000-00000000000a',version=version+1,
 updated_by='a0090000-0000-4000-8000-00000000000a' where id='c1090000-0000-4000-8000-000000000002'$$,'JT712');
reset role;
select is(w.have,w.want,w.d) from wres w order by w.n;
delete from wres;
select throws_ok($$truncate juntia_data.credit_events cascade$$,null,null,'eventos · sin truncate');
select throws_ok($$truncate juntia_data.credits cascade$$,null,null,'crédito · sin truncate');
update juntia_data.credits set name='Hipoteca del dueño' where id='c1090000-0000-4000-8000-000000000001';
select is((select name from juntia_data.credits where id='c1090000-0000-4000-8000-000000000001'),'Hipoteca del dueño','dueño de la tabla · exento (restauración y borrado de cuenta)');

-- La responsabilidad diferida (FR-075): una fila por integrante activo de la pareja y suma 100, al cerrar la escritura.
insert into juntia_data.credit_shares(credit_id,user_id,percent) values
 ('c1090000-0000-4000-8000-000000000002',(select ana from c),50),('c1090000-0000-4000-8000-000000000002',(select bruno from c),50);
select set_config('request.jwt.claims',jsonb_build_object('sub',(select ana from c),'role','authenticated')::text,true);
set local role juntia_writer;
select pg_temp.wtry('responsabilidad · 60/40 en dos updates, verificada al final',$q$
 do $d$ begin
  update juntia_data.credit_shares set percent=60 where credit_id='c1090000-0000-4000-8000-000000000002' and user_id='a0090000-0000-4000-8000-00000000000a';
  update juntia_data.credit_shares set percent=40 where credit_id='c1090000-0000-4000-8000-000000000002' and user_id='b0090000-0000-4000-8000-00000000000b';
  set constraints juntia_data.credit_shares_check immediate;
  set constraints juntia_data.credit_shares_check deferred;
 end $d$$q$,'ok');
select pg_temp.wtry('responsabilidad · que no suma 100',$q$
 do $d$ begin
  update juntia_data.credit_shares set percent=70 where credit_id='c1090000-0000-4000-8000-000000000002' and user_id='a0090000-0000-4000-8000-00000000000a';
  set constraints juntia_data.credit_shares_check immediate;
 end $d$$q$,'JT713');
reset role;
select is(w.have,w.want,w.d) from wres w order by w.n;

select * from finish();
rollback;
