-- 008 · Distribución mensual · pgTAP del reloj (PR A, T008). ADR-021 §3.5, §3.7 y [V] 7; research R5 y R6; F173-4,
-- F173-4a y F173-5 (caso extremo). month_bogota y la comprobación final con instantes fijos; el trigger before insert
-- contra clock_timestamp(); JT612 en los núcleos; distribution_reference_instant pura; la restricción diferida en las
-- seis formas de op; y distribution_today con statement_timestamp(). Escrita en rojo antes de la migración. Rollback.
begin;
select no_plan();
set local timezone to 'America/Bogota';
create function pg_temp.err(q text) returns text language plpgsql as $e$
declare st text; msg text;
begin
 execute q; return 'ok';
exception when others then get stacked diagnostics st=returned_sqlstate,msg=message_text; return st||'|'||msg;
end $e$;
grant execute on function pg_temp.err(text) to juntia_writer;

-- Bajo juntia_writer no se llama a pgTAP (el rol no tiene usage sobre su esquema): se anota el resultado en wres y se
-- afirma después de reset role con pg_temp.wcheck().
create temp table wres(n serial,d text,kind text,have text,want text);
grant insert,select on wres to juntia_writer;
grant usage on sequence wres_n_seq to juntia_writer;
create function pg_temp.wtry(p_d text,p_q text,p_want text) returns void language sql
 as $w$ insert into wres(d,kind,have,want) values(p_d,case when p_want='ok' then 'ok' else 'code' end,pg_temp.err(p_q),p_want) $w$;
create function pg_temp.wval(p_d text,p_have text,p_want text) returns void language sql
 as $w$ insert into wres(d,kind,have,want) values(p_d,'val',p_have,p_want) $w$;
grant execute on function pg_temp.wtry(text,text,text),pg_temp.wval(text,text,text) to juntia_writer;
create view pg_temp.wcheck as select n,d,case when kind='code' then split_part(coalesce(have,''),'|',1) else have end as have,want from wres;

-- =====================================================================================================================
-- month_bogota con instantes fijos (ADR-021 §3.7: entre las 19:00 y la medianoche de Bogotá, UTC ya es el día siguiente).
-- =====================================================================================================================
select is(juntia_private.month_bogota('2027-01-31 23:59:59-05'),'2027-01-01'::date,'month_bogota · 23:59:59 de Bogotá del último día es aún enero');
select is(juntia_private.month_bogota('2027-02-01 00:00:00+00'),'2027-01-01'::date,'month_bogota · 00:00 UTC del día 1 = 19:00 de Bogotá: enero');
select is(juntia_private.month_bogota('2027-02-01 00:00:00-05'),'2027-02-01'::date,'month_bogota · 00:00 de Bogotá del día 1: febrero');
select is(juntia_private.month_bogota('2026-12-31 23:59:59.999999-05'),'2026-12-01'::date,'month_bogota · fin de año en Bogotá');
select is(juntia_private.distribution_horizon_months(),12,'horizonte · el mes en curso + 12 (34.5, 34.23)');

-- El predicado final (R6, punto 4): written_month = month_bogota(ref) ≥ month_bogota(comprobación). Para las tres
-- escrituras y la operación de dos revisiones el written_month es el mismo de ref, así que el predicado es uno por op.
create temp table finals(op text,kind text,part smallint);
insert into finals values('create','standing',1),('from_this_month','adjustment_cleared',1),('from_this_month','standing',2),
 ('only_this_month','adjustment',1),('future_adjustment','adjustment',1),('clear_adjustment','adjustment_cleared',1),('review_base','standing',1);
select is(juntia_private.month_bogota('2027-01-31 23:59:59-05')>=juntia_private.month_bogota('2027-02-01 00:00:00-05'),false,
 'comprobación final · ref 23:59:59 del último día y comprobación a las 00:00 del día 1: falla ('||op||', '||kind||', part '||part||')') from finals;
select is(juntia_private.month_bogota('2027-01-31 19:00:00-05')>=juntia_private.month_bogota('2027-02-01 00:00:00+00'),true,
 'comprobación final · 19:00 de Bogotá (00:00 UTC del día 1) sigue en el mes: pasa ('||op||')') from finals;
select is(juntia_private.month_bogota('2027-03-01 00:00:00-05')>=juntia_private.month_bogota('2027-01-15 12:00:00-05'),true,
 'comprobación final · con p_today en un mes futuro, written_month futuro y el predicado se cumple');

-- =====================================================================================================================
-- distribution_reference_instant, pura (R5).
-- =====================================================================================================================
select is(juntia_private.distribution_reference_instant('2027-01-10 10:00:00-05','2027-01-10 09:00:00-05',null),'2027-01-10 10:00:00-05'::timestamptz,
 'ref · sin p_today, p_clock > p_prev → p_clock');
select is(juntia_private.distribution_reference_instant('2027-01-10 10:00:00-05',null,null),'2027-01-10 10:00:00-05'::timestamptz,
 'ref · sin p_today, p_prev nulo → p_clock');
select throws_ok($$select juntia_private.distribution_reference_instant('2027-01-10 10:00:00-05','2027-01-10 10:00:00-05',null)$$,
 'JT614','distributionClockBehind','ref · sin p_today, p_clock = p_prev → JT614, nunca p_prev + 1 µs');
select throws_ok($$select juntia_private.distribution_reference_instant('2027-01-10 09:00:00-05','2027-01-10 10:00:00-05',null)$$,
 'JT614','distributionClockBehind','ref · sin p_today, p_clock < p_prev → JT614');
select is(juntia_private.distribution_reference_instant('2027-01-10 10:00:00-05','2027-01-10 09:00:00-05','2027-01-05'),'2027-01-10 10:00:00-05'::timestamptz,
 'ref · con p_today, gana el reloj si es el mayor');
select is(juntia_private.distribution_reference_instant('2027-01-10 10:00:00-05','2027-01-10 10:00:00-05','2027-01-05'),'2027-01-10 10:00:00.000001-05'::timestamptz,
 'ref · con p_today, p_clock = p_prev → p_prev + 1 µs, sin fallar');
select is(juntia_private.distribution_reference_instant('2027-01-10 09:00:00-05','2027-01-10 10:00:00-05','2027-01-05'),'2027-01-10 10:00:00.000001-05'::timestamptz,
 'ref · con p_today, p_clock < p_prev → p_prev + 1 µs, sin fallar');
select is(juntia_private.distribution_reference_instant('2027-01-10 09:00:00-05',null,'2027-03-01'),'2027-03-01 00:00:00-05'::timestamptz,
 'ref · con p_today futuro, el piso es su inicio en Bogotá');
select is(juntia_private.month_bogota(juntia_private.distribution_reference_instant(clock_timestamp(),null,'2027-03-01')),'2027-03-01'::date,
 'ref · con p_today, written_month = month_bogota(recorded_at) es el mes de p_today');

-- =====================================================================================================================
-- El trigger before insert y la restricción diferida (ADR-021 §3.5; R11).
-- =====================================================================================================================
select tests.create_user('a0080000-0000-4000-8000-0000000000c1','ana.reloj@seed.test');
select tests.create_user('b0080000-0000-4000-8000-0000000000c2','bea.reloj@seed.test');
create temp table c as select juntia_private.month_bogota(clock_timestamp()) as m;
grant select on c to juntia_writer;
insert into juntia_data.distributions(id,owner_user_id,created_by,updated_by) values
 ('d0080000-0000-4000-8000-0000000000c1','a0080000-0000-4000-8000-0000000000c1','a0080000-0000-4000-8000-0000000000c1','a0080000-0000-4000-8000-0000000000c1');
select throws_ok(format($$insert into juntia_data.distribution_revisions(distribution_id,seq,part,op,kind,written_month,recorded_at,month,base_mode,created_by)
 values('d0080000-0000-4000-8000-0000000000c1',1,1,'create','standing',%1$L,clock_timestamp(),%1$L,'none','a0080000-0000-4000-8000-0000000000c1')$$,
 (select (m-interval '1 month')::date from c)),'JT602','distributionMonthChanged','trigger · rechaza un month anterior al mes de clock_timestamp()');
select ok((select tgdeferrable and tginitdeferred and tgconstraint<>0 from pg_trigger where tgname='distribution_revisions_month_final'),
 'restricción diferida · existe, deferrable initially deferred');
select ok((select prosecdef=false from pg_proc where oid='juntia_private.distribution_revisions_month_final()'::regprocedure),'restricción diferida · su función es security invoker (N-2)');

-- Con el indicador encendido y como dueño, las dos defensas dejan pasar la carga; si se apaga antes de drenar, la
-- restricción diferida se dispara y rechaza la fila pasada. Una prueba por cada forma de op.
create function pg_temp.deferred_case(p_op text,p_kind text,p_part smallint,p_offset integer) returns void language plpgsql as $$
declare wm date:=(select (m-interval '2 months')::date from c);
begin
 perform set_config('juntia.distribution_restore_load','on',true);
 insert into juntia_data.distribution_revisions(distribution_id,seq,part,op,kind,written_month,recorded_at,month,base_mode,created_by)
  values('d0080000-0000-4000-8000-0000000000c1',100,p_part,p_op,p_kind,wm,clock_timestamp(),(wm+make_interval(months=>p_offset))::date,case when p_kind='adjustment' then 'inherit' else 'none' end,'a0080000-0000-4000-8000-0000000000c1');
 perform set_config('juntia.distribution_restore_load','off',true);
 set constraints juntia_data.distribution_revisions_month_final immediate;
end $$;
select throws_ok(format('select pg_temp.deferred_case(%L,%L,%s::smallint,%s)',x.op,x.kind,x.part,x.o),'JT602','distributionMonthChanged',
 'restricción diferida · se dispara en '||x.op||' ('||x.kind||', part '||x.part||')')
 from (values('create','standing',1,0),('from_this_month','adjustment_cleared',1,0),('from_this_month','standing',2,0),('only_this_month','adjustment',1,0),
  ('future_adjustment','adjustment',1,1),('clear_adjustment','adjustment_cleared',1,1),('review_base','standing',1,0)) x(op,kind,part,o);
create function pg_temp.drained_case() returns text language plpgsql as $$
declare wm date:=(select (m-interval '2 months')::date from c);
begin
 perform set_config('juntia.distribution_restore_load','on',true);
 insert into juntia_data.distribution_revisions(distribution_id,seq,part,op,kind,written_month,recorded_at,month,base_mode,created_by)
  values('d0080000-0000-4000-8000-0000000000c1',101,1,'create','standing',wm,clock_timestamp(),wm,'none','a0080000-0000-4000-8000-0000000000c1');
 set constraints juntia_data.distribution_revisions_month_final immediate;
 set constraints juntia_data.distribution_revisions_month_final deferred;
 perform set_config('juntia.distribution_restore_load','off',true);
 set constraints all immediate;
 set constraints all deferred;
 return 'ok';
end $$;
select is(pg_temp.drained_case(),'ok','restricción diferida · drenada con el indicador encendido (R11), el cierre ya no la ve');

-- =====================================================================================================================
-- JT612 en los núcleos (R6, punto 3): una prueba puede adelantar el reloj, nunca atrasarlo, tampoco dentro de una raíz.
-- Como juntia_writer con los claims (research R6, punto 7). Personas propias de esta prueba (punto 6).
-- =====================================================================================================================
select set_config('request.jwt.claims',jsonb_build_object('sub','b0080000-0000-4000-8000-0000000000c2','role','authenticated')::text,true);
set local role juntia_writer;
select pg_temp.wval('núcleo · p_today anterior al día real → JT612',pg_temp.err(format($$select juntia_private.save_distribution_standing_at(%L,gen_random_uuid()::text,'me',null,%L,'{"base":{"mode":"none"}}',false,null)$$,
 (clock_timestamp() at time zone 'America/Bogota')::date-1,(select m from c))),'JT612|distributionSimulatedDayInPast');
select pg_temp.wval('núcleo · p_today en M+2 crea con su mes de referencia',pg_temp.err(format($$select juntia_private.save_distribution_standing_at(%L,gen_random_uuid()::text,'me',null,%1$L,'{"base":{"mode":"none"}}',false,null)$$,
 (select (m+interval '2 months')::date from c))),'ok');
reset role;
select is((select written_month from juntia_data.distribution_revisions r join juntia_data.distributions d on d.id=r.distribution_id
 where d.owner_user_id='b0080000-0000-4000-8000-0000000000c2'),(select (m+interval '2 months')::date from c),'núcleo · written_month = month_bogota(recorded_at) con el reloj simulado');
select set_config('request.jwt.claims',jsonb_build_object('sub','b0080000-0000-4000-8000-0000000000c2','role','authenticated')::text,true);
set local role juntia_writer;
select pg_temp.wval('núcleo · p_today anterior al de la última operación de la raíz → JT612',pg_temp.err(format($$select juntia_private.save_distribution_standing_at(%L,gen_random_uuid()::text,'me',1,%1$L,'{"base":{"mode":"none"}}',false,null)$$,
 (select (m+interval '1 month')::date from c))),'JT612|distributionSimulatedDayInPast');
select pg_temp.wval('núcleo · el reloj real sobre una raíz con recorded_at futuro → JT614 (R6, punto 6)',pg_temp.err(format($$select juntia_private.save_distribution_standing_at(null,gen_random_uuid()::text,'me',1,%L,'{"base":{"mode":"none"}}',false,null)$$,
 (select m from c))),'JT614|distributionClockBehind');
reset role;
select is(w.have,w.want,w.d) from pg_temp.wcheck w order by w.n;
delete from wres;

-- =====================================================================================================================
-- distribution_today (F173-4, F173-4a): statement_timestamp(), una sola referencia por sentencia; nadie la reemplaza.
-- =====================================================================================================================
select ok(pg_get_functiondef('juntia_private.distribution_today()'::regprocedure) ~ 'statement_timestamp\(\)'
 and pg_get_functiondef('juntia_private.distribution_today()'::regprocedure) !~ 'clock_timestamp|now\(\)',
 'distribution_today · la definición confirmada es la expresión canónica con statement_timestamp()');
select ok(pg_get_functiondef('juntia_private.distribution_today()'::regprocedure) ~* $re$statement_timestamp\(\) AT TIME ZONE 'America/Bogota'$re$,
 'distribution_today · (statement_timestamp() at time zone ''America/Bogota'')::date');
select is((select count(distinct d) from (select juntia_private.distribution_today() as d,pg_sleep(0.02) from generate_series(1,3)) x),1::bigint,
 'distribution_today · varias evaluaciones separadas por pg_sleep en una sentencia: el mismo día');
select is((select juntia_private.distribution_today()),(statement_timestamp() at time zone 'America/Bogota')::date,'distribution_today · el día de statement_timestamp()');
select is((select pg_get_userbyid(proowner)::text from pg_proc where oid='juntia_private.distribution_today()'::regprocedure),'postgres','distribution_today · dueño postgres');
select is((select provolatile::text||prosecdef::text from pg_proc where oid='juntia_private.distribution_today()'::regprocedure),'sfalse','distribution_today · stable y security invoker');
select ok(not has_schema_privilege('authenticated','juntia_private','CREATE'),'distribution_today · authenticated sin create sobre juntia_private');
set local role authenticated;
select throws_ok($$create or replace function juntia_private.distribution_today() returns date language sql return '2000-01-01'::date$$,'42501',null,
 'distribution_today · authenticated no la puede reemplazar');
reset role;

select * from finish();
rollback;
