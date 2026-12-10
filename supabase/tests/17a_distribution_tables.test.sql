-- 008 · Distribución mensual · pgTAP de las tablas (PR A, T006). ADR-021 §2 y §2.6; data-model §1–§5; F173-1; R4; N-4.
-- Filas insertadas como dueño de las tablas (postgres), sin las funciones: los check, los únicos, los triggers de
-- contexto, de solo inserción y de actualización restringida, la base campo por campo y por contexto, la cifra 1:1 con
-- las revisiones de Yo y la clave foránea a group_members. Escrita en rojo antes de la migración (T011). Termina en rollback.
begin;
select no_plan();
set local timezone to 'America/Bogota';

select tests.create_user('a0080000-0000-4000-8000-00000000000a','ana.dist@seed.test');
select tests.create_user('b0080000-0000-4000-8000-00000000000b','bruno.dist@seed.test');
select tests.create_user('c0080000-0000-4000-8000-00000000000c','carla.dist@seed.test');
select tests.seed_couple('90080000-0000-4000-8000-000000000001','a0080000-0000-4000-8000-00000000000a','b0080000-0000-4000-8000-00000000000b');

-- El mes en curso (M) y los identificadores fijos de la prueba.
create temp table c as select date_trunc('month',clock_timestamp() at time zone 'America/Bogota')::date as m,
 'a0080000-0000-4000-8000-00000000000a'::uuid as ana,'b0080000-0000-4000-8000-00000000000b'::uuid as bruno,
 'c0080000-0000-4000-8000-00000000000c'::uuid as carla,'90080000-0000-4000-8000-000000000001'::uuid as g;

-- Metas: privada de Ana, privada de Bruno y compartida de la pareja.
insert into juntia_data.savings_goals(id,owner_user_id,group_id,name,goal_type,target_minor,created_by) values
 ('60080000-0000-4000-8000-0000000000a1',(select ana from c),null,'Viaje de Ana','travel',100000000,(select ana from c)),
 ('60080000-0000-4000-8000-0000000000b1',(select bruno from c),null,'Moto de Bruno','vehicle',100000000,(select bruno from c)),
 ('60080000-0000-4000-8000-0000000000c1',null,(select g from c),'Casa de los dos','home',100000000,(select ana from c));

-- Las raíces: Yo de Ana, Yo de Bruno, Nosotros.
insert into juntia_data.distributions(id,owner_user_id,group_id,created_by,updated_by) values
 ('d0080000-0000-4000-8000-0000000000a0',(select ana from c),null,(select ana from c),(select ana from c)),
 ('d0080000-0000-4000-8000-0000000000b0',(select bruno from c),null,(select bruno from c),(select bruno from c)),
 ('d0080000-0000-4000-8000-0000000000c0',null,(select g from c),(select ana from c),(select ana from c));

-- Inserta una revisión como dueño y devuelve su id.
create function pg_temp.rev(p_dist uuid,p_seq integer,p_part smallint,p_op text,p_kind text,p_month date,p_mode text,p_base bigint,p_on date) returns uuid
language sql as $$
 insert into juntia_data.distribution_revisions(distribution_id,seq,part,op,kind,written_month,recorded_at,month,base_mode,base_minor,base_written_on,created_by)
 values(p_dist,p_seq,p_part,p_op,p_kind,(select m from c),clock_timestamp(),p_month,p_mode,p_base,p_on,
  coalesce((select owner_user_id from juntia_data.distributions where id=p_dist),(select ana from c)))
 returning id $$;
create function pg_temp.err(q text) returns text language plpgsql as $$
declare st text;
begin
 execute q; return 'ok';
exception when others then get stacked diagnostics st=returned_sqlstate; return st;
end $$;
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
-- Forma de las tablas.
-- =====================================================================================================================
select has_table('juntia_data',t,'tabla · existe juntia_data.'||t)
 from unnest(array['distributions','distribution_revisions','distribution_allocations','distribution_provision_marks','distribution_shared_figures']) t;
select columns_are('juntia_data','distributions',array['id','owner_user_id','group_id','version','created_by','updated_by','created_at','updated_at'],'raíz · columnas de data-model §1');
select columns_are('juntia_data','distribution_revisions',array['id','distribution_id','seq','part','op','kind','written_month','recorded_at','month',
 'base_mode','base_minor','base_written_on','created_by','created_at'],'revisión · columnas de data-model §2');
select columns_are('juntia_data','distribution_allocations',array['revision_id','destination','goal_id','label','amount_minor'],'asignación · columnas de data-model §3');
select columns_are('juntia_data','distribution_provision_marks',array['revision_id','goal_id'],'marca · columnas de data-model §4');
select columns_are('juntia_data','distribution_shared_figures',array['revision_id','user_id','group_id','kind','month','seq','part','recorded_at',
 'amount_minor','changes_figure','written_on','created_at'],'cifra · columnas de data-model §5');
select ok((select relrowsecurity from pg_class where oid=('juntia_data.'||t)::regclass),'tabla · RLS activa en '||t)
 from unnest(array['distributions','distribution_revisions','distribution_allocations','distribution_provision_marks','distribution_shared_figures']) t;
select has_index('juntia_data','distribution_revisions','distribution_revisions_rule','índice · la regla de §3.2 en las revisiones');
select has_index('juntia_data','distribution_shared_figures','distribution_shared_figures_rule','índice · la regla de §3.2 en la cifra (ADR-021 §5.4)');
select has_index('juntia_data','distribution_shared_figures','distribution_shared_figures_changes','índice · parcial de los cambios de cifra (ADR-021 §5.4)');
select ok((select pg_get_indexdef(i.indexrelid) from pg_index i join pg_class x on x.oid=i.indexrelid where x.relname='distribution_shared_figures_changes') like '%WHERE changes_figure%',
 'índice · el de cambios es parcial, where changes_figure');

-- =====================================================================================================================
-- §1 La raíz.
-- =====================================================================================================================
select throws_ok($$insert into juntia_data.distributions(owner_user_id,group_id,created_by,updated_by)
 values('c0080000-0000-4000-8000-00000000000c','90080000-0000-4000-8000-000000000001','c0080000-0000-4000-8000-00000000000c','c0080000-0000-4000-8000-00000000000c')$$,
 '23514',null,'raíz · Yo XOR Nosotros: no las dos');
select throws_ok($$insert into juntia_data.distributions(created_by,updated_by) values('c0080000-0000-4000-8000-00000000000c','c0080000-0000-4000-8000-00000000000c')$$,
 '23514',null,'raíz · Yo XOR Nosotros: no ninguna');
select throws_ok($$insert into juntia_data.distributions(owner_user_id,created_by,updated_by) values('a0080000-0000-4000-8000-00000000000a','a0080000-0000-4000-8000-00000000000a','a0080000-0000-4000-8000-00000000000a')$$,
 '23505',null,'raíz · una por persona (distributions_owner_key)');
select throws_ok($$insert into juntia_data.distributions(group_id,created_by,updated_by) values('90080000-0000-4000-8000-000000000001','b0080000-0000-4000-8000-00000000000b','b0080000-0000-4000-8000-00000000000b')$$,
 '23505',null,'raíz · una por pareja (distributions_group_key)');

-- Actualización restringida como juntia_writer (no dueño): versión de 1 en 1, nada inmutable, sin delete.
select set_config('request.jwt.claims',jsonb_build_object('sub',(select ana from c),'role','authenticated')::text,true);
set local role juntia_writer;
select pg_temp.wtry('raíz · la versión sube de 1 en 1',$$update juntia_data.distributions set version=2,updated_by='a0080000-0000-4000-8000-00000000000a',updated_at=clock_timestamp()
 where id='d0080000-0000-4000-8000-0000000000a0'$$,'ok');
select pg_temp.wtry('raíz · la versión no salta',$$update juntia_data.distributions set version=4,updated_by='a0080000-0000-4000-8000-00000000000a' where id='d0080000-0000-4000-8000-0000000000a0'$$,'JT222');
select pg_temp.wtry('raíz · la versión no baja',$$update juntia_data.distributions set version=1,updated_by='a0080000-0000-4000-8000-00000000000a' where id='d0080000-0000-4000-8000-0000000000a0'$$,'JT222');
reset role;
grant update,delete on juntia_data.distributions to juntia_writer;
-- Y una política temporal (se deshace con el rollback): sin ella, RLS deja cero filas y el trigger de fila no llega a correr.
create policy tmp_writer_delete on juntia_data.distributions for delete to juntia_writer using (true);
set local role juntia_writer;
select pg_temp.wtry('raíz · created_at no cambia',$$update juntia_data.distributions set created_at=now(),updated_by='a0080000-0000-4000-8000-00000000000a' where id='d0080000-0000-4000-8000-0000000000a0'$$,'JT013');
select pg_temp.wtry('raíz · sin delete salvo el dueño',$$delete from juntia_data.distributions where id='d0080000-0000-4000-8000-0000000000a0'$$,'JT222');
reset role;
select is(w.have,w.want,w.d) from pg_temp.wcheck w order by w.n;
delete from wres;
revoke update,delete on juntia_data.distributions from juntia_writer;
grant update(version,updated_by,updated_at) on juntia_data.distributions to juntia_writer;
update juntia_data.distributions set version=1 where id='d0080000-0000-4000-8000-0000000000a0';
select is((select version from juntia_data.distributions where id='d0080000-0000-4000-8000-0000000000a0'),1,'raíz · el dueño de la tabla sí puede (borrado administrativo)');

-- =====================================================================================================================
-- §2 Las revisiones: op, kind, part y mes (ADR-021 §3.3); la base campo por campo y por contexto (F173-1).
-- =====================================================================================================================
create temp table r as select
 pg_temp.rev('d0080000-0000-4000-8000-0000000000a0',1,1::smallint,'create','standing',(select m from c),'own',500000000,current_date) as a_create;
select ok((select a_create from r) is not null,'revisión · create, standing, part 1, mes = mes de referencia, base own con los dos');

-- Una fila válida por op (los meses relativos a M).
select is(pg_temp.err(format($$select pg_temp.rev('d0080000-0000-4000-8000-0000000000a0',2,1::smallint,'from_this_month','adjustment_cleared',%L,'none',null,null)$$,(select m from c))),'ok',
 'op · from_this_month: adjustment_cleared part 1 del mes');
select is(pg_temp.err(format($$select pg_temp.rev('d0080000-0000-4000-8000-0000000000a0',2,2::smallint,'from_this_month','standing',%L,'none',null,null)$$,(select m from c))),'ok',
 'op · from_this_month: standing part 2 del mes');
select is(pg_temp.err(format($$select pg_temp.rev('d0080000-0000-4000-8000-0000000000a0',3,1::smallint,'only_this_month','adjustment',%L,'inherit',null,null)$$,(select m from c))),'ok',
 'op · only_this_month: adjustment del mes, inherit');
select is(pg_temp.err(format($$select pg_temp.rev('d0080000-0000-4000-8000-0000000000a0',4,1::smallint,'future_adjustment','adjustment',%L,'own',0,current_date)$$,(select (m+interval '12 months')::date from c))),'ok',
 'op · future_adjustment: hasta el mes + 12, base own de $0');
select is(pg_temp.err(format($$select pg_temp.rev('d0080000-0000-4000-8000-0000000000a0',5,1::smallint,'clear_adjustment','adjustment_cleared',%L,'none',null,null)$$,(select (m+interval '12 months')::date from c))),'ok',
 'op · clear_adjustment: un mes futuro');
select is(pg_temp.err(format($$select pg_temp.rev('d0080000-0000-4000-8000-0000000000a0',6,1::smallint,'review_base','standing',%L,'own',500000000,current_date)$$,(select m from c))),'ok',
 'op · review_base: standing del mes');
select is(pg_temp.err(format($$select pg_temp.rev('d0080000-0000-4000-8000-0000000000a0',7,1::smallint,'review_base','adjustment',%L,'own',100,current_date)$$,(select (m+interval '2 months')::date from c))),'ok',
 'op · review_base: adjustment de un mes del horizonte');

-- Negativas de forma.
select is(pg_temp.err(format($$select pg_temp.rev('d0080000-0000-4000-8000-0000000000a0',20,1::smallint,'create','standing',%L,'none',null,null)$$,(select (m+interval '1 month')::date from c))),'23514',
 'op · create con mes distinto del de referencia');
select is(pg_temp.err(format($$select pg_temp.rev('d0080000-0000-4000-8000-0000000000a0',20,2::smallint,'only_this_month','adjustment',%L,'own',100,current_date)$$,(select m from c))),'23514',
 'op · part 2 solo en from_this_month');
select is(pg_temp.err(format($$select pg_temp.rev('d0080000-0000-4000-8000-0000000000a0',20,1::smallint,'future_adjustment','adjustment',%L,'own',100,current_date)$$,(select m from c))),'23514',
 'op · future_adjustment del mes en curso');
select is(pg_temp.err(format($$select pg_temp.rev('d0080000-0000-4000-8000-0000000000a0',20,1::smallint,'future_adjustment','adjustment',%L,'own',100,current_date)$$,(select (m+interval '13 months')::date from c))),'23514',
 'op · future_adjustment más allá del mes + 12');
select is(pg_temp.err(format($$select pg_temp.rev('d0080000-0000-4000-8000-0000000000a0',20,1::smallint,'clear_adjustment','adjustment_cleared',%L,'none',null,null)$$,(select m from c))),'23514',
 'op · clear_adjustment del mes en curso');
select is(pg_temp.err(format($$select pg_temp.rev('d0080000-0000-4000-8000-0000000000a0',20,1::smallint,'only_this_month','standing',%L,'none',null,null)$$,(select m from c))),'23514',
 'op · only_this_month no es una standing');
select is(pg_temp.err(format($$select pg_temp.rev('d0080000-0000-4000-8000-0000000000a0',20,1::smallint,'create','standing',%L,'none',null,null)$$,(select (m+interval '1 month')::date - 1 from c))),'23514',
 'revisión · month es el primer día de un mes');
select is(pg_temp.err(format($$select pg_temp.rev('d0080000-0000-4000-8000-0000000000a0',1,1::smallint,'from_this_month','standing',%L,'none',null,null)$$,(select m from c))),'23505',
 'revisión · único (distribution_id, seq, part)');

-- La base campo por campo (F173-1): aceptadas.
select is(pg_temp.err(format($$select pg_temp.rev('d0080000-0000-4000-8000-0000000000a0',30,1::smallint,'create','standing',%L,'none',null,null)$$,(select m from c))),'ok',
 'base · Yo standing none con los dos nulos');
select is(pg_temp.err(format($$select pg_temp.rev('d0080000-0000-4000-8000-0000000000a0',31,1::smallint,'only_this_month','adjustment',%L,'own',100,current_date)$$,(select m from c))),'ok',
 'base · Yo adjustment own con los dos');
select is(pg_temp.err(format($$select pg_temp.rev('d0080000-0000-4000-8000-0000000000c0',1,1::smallint,'create','standing',%L,'none',null,null)$$,(select m from c))),'ok',
 'base · Nosotros standing none con los dos nulos');
select is(pg_temp.err(format($$select pg_temp.rev('d0080000-0000-4000-8000-0000000000c0',2,1::smallint,'only_this_month','adjustment',%L,'none',null,null)$$,(select m from c))),'ok',
 'base · Nosotros adjustment none (FR-010: también en los ajustes)');
select is(pg_temp.err(format($$select pg_temp.rev('d0080000-0000-4000-8000-0000000000c0',3,1::smallint,'clear_adjustment','adjustment_cleared',%L,'none',null,null)$$,(select (m+interval '1 month')::date from c))),'ok',
 'base · Nosotros adjustment_cleared none');
-- Rechazadas.
select is(pg_temp.err(format($$select pg_temp.rev('d0080000-0000-4000-8000-0000000000a0',40,1::smallint,'create','standing',%L,'own',null,current_date)$$,(select m from c))),'23514','base · own sin base_minor');
select is(pg_temp.err(format($$select pg_temp.rev('d0080000-0000-4000-8000-0000000000a0',40,1::smallint,'create','standing',%L,'own',100,null)$$,(select m from c))),'23514','base · own sin base_written_on');
select is(pg_temp.err(format($$select pg_temp.rev('d0080000-0000-4000-8000-0000000000a0',40,1::smallint,'create','standing',%L,'none',100,null)$$,(select m from c))),'23514','base · none con importe y fecha nula');
select is(pg_temp.err(format($$select pg_temp.rev('d0080000-0000-4000-8000-0000000000a0',40,1::smallint,'create','standing',%L,'none',null,current_date)$$,(select m from c))),'23514','base · none con fecha e importe nulo');
select is(pg_temp.err(format($$select pg_temp.rev('d0080000-0000-4000-8000-0000000000a0',40,1::smallint,'only_this_month','adjustment',%L,'inherit',100,null)$$,(select m from c))),'23514','base · inherit con importe');
select is(pg_temp.err(format($$select pg_temp.rev('d0080000-0000-4000-8000-0000000000a0',40,1::smallint,'only_this_month','adjustment',%L,'inherit',null,current_date)$$,(select m from c))),'23514','base · inherit con fecha');
select is(pg_temp.err(format($$select pg_temp.rev('d0080000-0000-4000-8000-0000000000a0',40,1::smallint,'create','standing',%L,'inherit',null,null)$$,(select m from c))),'23514','base · inherit en una standing');
select is(pg_temp.err(format($$select pg_temp.rev('d0080000-0000-4000-8000-0000000000a0',40,1::smallint,'clear_adjustment','adjustment_cleared',%L,'own',100,current_date)$$,(select (m+interval '1 month')::date from c))),'23514','base · own en adjustment_cleared');
select is(pg_temp.err(format($$select pg_temp.rev('d0080000-0000-4000-8000-0000000000a0',40,1::smallint,'clear_adjustment','adjustment_cleared',%L,'inherit',null,null)$$,(select (m+interval '1 month')::date from c))),'23514','base · inherit en adjustment_cleared');
select is(pg_temp.err(format($$select pg_temp.rev('d0080000-0000-4000-8000-0000000000a0',40,1::smallint,'only_this_month','adjustment',%L,'none',null,null)$$,(select m from c))),'23514','base · Yo adjustment none (34.16)');
select is(pg_temp.err(format($$select pg_temp.rev('d0080000-0000-4000-8000-0000000000c0',40,1::smallint,'only_this_month','adjustment',%L,'own',100,current_date)$$,(select m from c))),'23514','base · Nosotros adjustment own');
select is(pg_temp.err(format($$select pg_temp.rev('d0080000-0000-4000-8000-0000000000c0',40,1::smallint,'only_this_month','adjustment',%L,'inherit',null,null)$$,(select m from c))),'23514','base · Nosotros adjustment inherit');
select is(pg_temp.err(format($$select pg_temp.rev('d0080000-0000-4000-8000-0000000000c0',40,1::smallint,'create','standing',%L,'own',100,current_date)$$,(select m from c))),'23514','base · Nosotros standing own');
-- Pesos enteros y tope (N-4).
select is(pg_temp.err(format($$select pg_temp.rev('d0080000-0000-4000-8000-0000000000a0',41,1::smallint,'create','standing',%L,'own',150,current_date)$$,(select m from c))),'23514','base · múltiplo de 100');
select is(pg_temp.err(format($$select pg_temp.rev('d0080000-0000-4000-8000-0000000000a0',41,1::smallint,'create','standing',%L,'own',99999999900,current_date)$$,(select m from c))),'ok','base · el tope de 99.999.999.900');
select is(pg_temp.err(format($$select pg_temp.rev('d0080000-0000-4000-8000-0000000000a0',42,1::smallint,'create','standing',%L,'own',100000000000,current_date)$$,(select m from c))),'23514','base · por encima del tope');
select is(pg_temp.err(format($$select pg_temp.rev('d0080000-0000-4000-8000-0000000000a0',42,1::smallint,'create','standing',%L,'own',-100,current_date)$$,(select m from c))),'23514','base · negativa');

-- =====================================================================================================================
-- §3 y §4 Asignaciones y marcas.
-- =====================================================================================================================
insert into r select pg_temp.rev('d0080000-0000-4000-8000-0000000000c0',50,1::smallint,'create','standing',(select m from c),'none',null,null);
create temp table rr as select (select a_create from r limit 1) as a_rev,
 (select id from juntia_data.distribution_revisions where distribution_id='d0080000-0000-4000-8000-0000000000c0' and seq=50) as us_rev,
 (select id from juntia_data.distribution_revisions where distribution_id='d0080000-0000-4000-8000-0000000000a0' and seq=5) as a_cleared;
select is(pg_temp.err(format($$insert into juntia_data.distribution_allocations(revision_id,destination,amount_minor) values(%L,'day_to_day',0)$$,(select a_rev from rr))),'ok',
 'asignación · $0 asignado es una fila (C-3)');
select is(pg_temp.err(format($$insert into juntia_data.distribution_allocations(revision_id,destination,amount_minor) values(%L,'day_to_day',100)$$,(select a_rev from rr))),'23505',
 'asignación · una por destino');
select is(pg_temp.err(format($$insert into juntia_data.distribution_allocations(revision_id,destination,goal_id,amount_minor) values(%L,'goal','60080000-0000-4000-8000-0000000000a1',100)$$,(select a_rev from rr))),'ok',
 'asignación · meta privada propia en Yo');
select is(pg_temp.err(format($$insert into juntia_data.distribution_allocations(revision_id,destination,goal_id,amount_minor) values(%L,'goal','60080000-0000-4000-8000-0000000000a1',200)$$,(select a_rev from rr))),'23505',
 'asignación · una por meta');
select is(pg_temp.err(format($$insert into juntia_data.distribution_allocations(revision_id,destination,goal_id,amount_minor) values(%L,'goal','60080000-0000-4000-8000-0000000000b1',100)$$,(select a_rev from rr))),'23514',
 'asignación · meta privada de otra persona en Yo');
select is(pg_temp.err(format($$insert into juntia_data.distribution_allocations(revision_id,destination,goal_id,amount_minor) values(%L,'goal','60080000-0000-4000-8000-0000000000c1',100)$$,(select a_rev from rr))),'23514',
 'asignación · meta compartida en Yo (ADR-021 §2.4)');
select is(pg_temp.err(format($$insert into juntia_data.distribution_allocations(revision_id,destination,goal_id,amount_minor) values(%L,'goal','60080000-0000-4000-8000-0000000000c1',100)$$,(select us_rev from rr))),'ok',
 'asignación · meta compartida de la pareja en Nosotros');
select is(pg_temp.err(format($$insert into juntia_data.distribution_allocations(revision_id,destination,goal_id,amount_minor) values(%L,'goal','60080000-0000-4000-8000-0000000000a1',100)$$,(select us_rev from rr))),'23514',
 'asignación · meta privada en Nosotros');
select is(pg_temp.err(format($$insert into juntia_data.distribution_allocations(revision_id,destination,goal_id,amount_minor) values(%L,'day_to_day','60080000-0000-4000-8000-0000000000a1',100)$$,(select us_rev from rr))),'23514',
 'asignación · goal_id solo en goal');
select is(pg_temp.err(format($$insert into juntia_data.distribution_allocations(revision_id,destination,amount_minor) values(%L,'goal',100)$$,(select us_rev from rr))),'23514',
 'asignación · goal exige goal_id');
select is(pg_temp.err(format($$insert into juntia_data.distribution_allocations(revision_id,destination,amount_minor) values(%L,'other',100)$$,(select us_rev from rr))),'23514',
 'asignación · other exige label');
select is(pg_temp.err(format($$insert into juntia_data.distribution_allocations(revision_id,destination,label,amount_minor) values(%L,'commitments','x',100)$$,(select us_rev from rr))),'23514',
 'asignación · label solo en other');
select is(pg_temp.err(format($$insert into juntia_data.distribution_allocations(revision_id,destination,label,amount_minor) values(%L,'other',' Abono ',100)$$,(select us_rev from rr))),'23514',
 'asignación · label sin espacios sobrantes (R4)');
select is(pg_temp.err(format($$insert into juntia_data.distribution_allocations(revision_id,destination,label,amount_minor) values(%L,'other','',100)$$,(select us_rev from rr))),'23514',
 'asignación · label vacío');
select is(pg_temp.err(format($$insert into juntia_data.distribution_allocations(revision_id,destination,label,amount_minor) values(%L,'other',repeat('W',41),100)$$,(select us_rev from rr))),'23514',
 'asignación · label de 41 caracteres');
select is(pg_temp.err(format($$insert into juntia_data.distribution_allocations(revision_id,destination,label,amount_minor) values(%L,'other',repeat('W',40),100)$$,(select us_rev from rr))),'ok',
 'asignación · label de 40 caracteres');
select is(pg_temp.err(format($$insert into juntia_data.distribution_allocations(revision_id,destination,amount_minor) values(%L,'commitments',150)$$,(select us_rev from rr))),'23514',
 'asignación · pesos enteros');
select is(pg_temp.err(format($$insert into juntia_data.distribution_allocations(revision_id,destination,amount_minor) values(%L,'commitments',100000000000)$$,(select us_rev from rr))),'23514',
 'asignación · tope de 99.999.999.900');
select is(pg_temp.err(format($$insert into juntia_data.distribution_allocations(revision_id,destination,amount_minor) values(%L,'unknown',100)$$,(select us_rev from rr))),'23514',
 'asignación · destino desconocido');
select is(pg_temp.err(format($$insert into juntia_data.distribution_allocations(revision_id,destination,amount_minor) values(%L,'day_to_day',100)$$,(select a_cleared from rr))),'23514',
 'asignación · ninguna en una adjustment_cleared');
select is(pg_temp.err(format($$insert into juntia_data.distribution_provision_marks(revision_id,goal_id) values(%L,'60080000-0000-4000-8000-0000000000a1')$$,(select a_rev from rr))),'ok',
 'marca · sobre una meta asignada de la misma revisión');
select is(pg_temp.err(format($$insert into juntia_data.distribution_provision_marks(revision_id,goal_id) values(%L,'60080000-0000-4000-8000-0000000000a1')$$,(select a_rev from rr))),'23505',
 'marca · única por revisión y meta');
select is(pg_temp.err(format($$insert into juntia_data.distribution_provision_marks(revision_id,goal_id) values(%L,'60080000-0000-4000-8000-0000000000c1')$$,(select a_rev from rr))),'23514',
 'marca · contexto de la meta');
select is(pg_temp.err(format($$insert into juntia_data.distribution_provision_marks(revision_id,goal_id) values(%L,'60080000-0000-4000-8000-0000000000a1')$$,(select a_cleared from rr))),'23514',
 'marca · ninguna en una adjustment_cleared');

-- =====================================================================================================================
-- §5 La cifra de lo común.
-- =====================================================================================================================
create function pg_temp.fig(p_rev uuid,p_user uuid,p_group uuid,p_amount bigint) returns text language plpgsql as $$
declare r juntia_data.distribution_revisions;
begin
 select * into r from juntia_data.distribution_revisions where id=p_rev;
 return pg_temp.err(format('insert into juntia_data.distribution_shared_figures(revision_id,user_id,group_id,kind,month,seq,part,recorded_at,amount_minor,changes_figure,written_on)
  values(%L,%L,%L,%L,%L,%s,%s,%L,%s,false,current_date)',p_rev,p_user,p_group,r.kind,r.month,r.seq,r.part,r.recorded_at,coalesce(p_amount::text,'null')));
end $$;
select is(pg_temp.fig((select a_rev from rr),(select ana from c),(select g from c),0),'ok','cifra · Ana declara $0 con su pareja activa');
select is(pg_temp.fig((select a_rev from rr),(select ana from c),(select g from c),100),'23505','cifra · una por revisión (1:1)');
select is(pg_temp.fig((select a_cleared from rr),(select ana from c),null,100),'23514','cifra · sin pareja, sin importe (34.19)');
select is(pg_temp.fig((select a_cleared from rr),(select ana from c),null,null),'ok','cifra · sin pareja, con importe nulo');
select is(pg_temp.fig((select us_rev from rr),(select ana from c),(select g from c),100),'23514','cifra · ninguna en una revisión de Nosotros');
select is(pg_temp.fig((select id from juntia_data.distribution_revisions where distribution_id='d0080000-0000-4000-8000-0000000000a0' and seq=3),(select bruno from c),(select g from c),100),
 '23514','cifra · user_id es la dueña de la revisión');
select is(pg_temp.fig((select id from juntia_data.distribution_revisions where distribution_id='d0080000-0000-4000-8000-0000000000a0' and seq=3),(select ana from c),(select g from c),150),
 '23514','cifra · pesos enteros');
select is(pg_temp.fig((select id from juntia_data.distribution_revisions where distribution_id='d0080000-0000-4000-8000-0000000000a0' and seq=3),(select ana from c),(select g from c),100000000000),
 '23514','cifra · tope de 99.999.999.900 (N-4)');
select is(pg_temp.err(format($$insert into juntia_data.distribution_shared_figures(revision_id,user_id,group_id,kind,month,seq,part,recorded_at,amount_minor,changes_figure,written_on)
 select id,%L,%L,'standing',month,seq,part,recorded_at,100,false,current_date from juntia_data.distribution_revisions
 where distribution_id='d0080000-0000-4000-8000-0000000000a0' and seq=4$$,(select ana from c),(select g from c))),'23514','cifra · la copia es igual a su revisión (kind)');
-- La clave foránea a group_members (no a groups): Carla no es miembro de la pareja.
insert into juntia_data.distributions(id,owner_user_id,created_by,updated_by) values('d0080000-0000-4000-8000-0000000000e0',(select carla from c),(select carla from c),(select carla from c));
insert into r select pg_temp.rev('d0080000-0000-4000-8000-0000000000e0',1,1::smallint,'create','standing',(select m from c),'none',null,null);
-- Con la excepción de restauración (dueño e indicador), el trigger de la pareja no mira: queda solo la clave foránea.
select set_config('juntia.distribution_restore_load','on',true);
select is(pg_temp.fig((select id from juntia_data.distribution_revisions where distribution_id='d0080000-0000-4000-8000-0000000000e0'),(select carla from c),(select g from c),100),
 '23503','cifra · la clave foránea (group_id, user_id) a group_members');
select set_config('juntia.distribution_restore_load','off',true);
select is(pg_temp.fig((select id from juntia_data.distribution_revisions where distribution_id='d0080000-0000-4000-8000-0000000000e0'),(select carla from c),(select g from c),100),
 '23514','cifra · sin el indicador, el trigger de la pareja rechaza a quien no es miembro activo');
select is((select confrelid::regclass::text from pg_constraint where conname='distribution_shared_figures_member_fkey'),'juntia_data.group_members',
 'cifra · la clave foránea apunta a group_members');
-- La pareja provisional no cuenta (M-7): el trigger exige groups.status = 'active'. Como juntia_writer (no dueño).
select tests.create_user('d0080000-0000-4000-8000-00000000000d','dora.dist@seed.test');
select tests.seed_couple('90080000-0000-4000-8000-000000000002','d0080000-0000-4000-8000-00000000000d');
insert into juntia_data.distributions(id,owner_user_id,created_by,updated_by) values('d0080000-0000-4000-8000-0000000000d0','d0080000-0000-4000-8000-00000000000d','d0080000-0000-4000-8000-00000000000d','d0080000-0000-4000-8000-00000000000d');
insert into r select pg_temp.rev('d0080000-0000-4000-8000-0000000000d0',1,1::smallint,'create','standing',(select m from c),'none',null,null);
grant execute on function pg_temp.fig(uuid,uuid,uuid,bigint),pg_temp.err(text) to juntia_writer;
grant select on c to juntia_writer;
select set_config('request.jwt.claims',jsonb_build_object('sub','d0080000-0000-4000-8000-00000000000d','role','authenticated')::text,true);
set local role juntia_writer;
select pg_temp.wval('cifra · con la pareja provisional no hay pareja activa al escribir (M-7)',pg_temp.fig((select id from juntia_data.distribution_revisions where distribution_id='d0080000-0000-4000-8000-0000000000d0'),'d0080000-0000-4000-8000-00000000000d',
 '90080000-0000-4000-8000-000000000002',100),'23514');
reset role;
select is(w.have,w.want,w.d) from pg_temp.wcheck w order by w.n;
delete from wres;

-- =====================================================================================================================
-- Solo inserción (data-model §2–§5), probado como juntia_writer con un permiso temporal: el trigger, no el grant.
-- =====================================================================================================================
grant update,delete on juntia_data.distribution_revisions,juntia_data.distribution_allocations,juntia_data.distribution_provision_marks,
 juntia_data.distribution_shared_figures to juntia_writer;
-- Con políticas temporales de update y delete (se deshacen con el rollback): sin ellas, RLS deja cero filas y el trigger
-- de fila no llega a correr.
do $$ declare t text; begin
 foreach t in array array['distribution_revisions','distribution_allocations','distribution_provision_marks','distribution_shared_figures'] loop
  execute format('create policy tmp_writer_update on juntia_data.%I for update to juntia_writer using (true) with check (true)',t);
  execute format('create policy tmp_writer_delete on juntia_data.%I for delete to juntia_writer using (true)',t);
 end loop;
end $$;
select set_config('request.jwt.claims',jsonb_build_object('sub',(select ana from c),'role','authenticated')::text,true);
set local role juntia_writer;
select pg_temp.wtry('solo inserción · revisiones sin update',$$update juntia_data.distribution_revisions set base_minor=base_minor where distribution_id='d0080000-0000-4000-8000-0000000000a0'$$,'JT222');
select pg_temp.wtry('solo inserción · revisiones sin delete',$$delete from juntia_data.distribution_revisions where distribution_id='d0080000-0000-4000-8000-0000000000a0'$$,'JT222');
select pg_temp.wtry('solo inserción · asignaciones sin update',$$update juntia_data.distribution_allocations set amount_minor=amount_minor$$,'JT222');
select pg_temp.wtry('solo inserción · marcas sin delete',$$delete from juntia_data.distribution_provision_marks$$,'JT222');
select pg_temp.wtry('solo inserción · cifra sin update',$$update juntia_data.distribution_shared_figures set amount_minor=amount_minor$$,'JT222');
reset role;
select is(w.have,w.want,w.d) from pg_temp.wcheck w order by w.n;
delete from wres;
select throws_ok($$truncate juntia_data.distribution_revisions cascade$$,null,null,'solo inserción · sin truncate');

select * from finish();
rollback;
