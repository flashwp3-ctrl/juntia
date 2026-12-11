-- 008 · Distribución mensual · equivalencia de visibilidad de las políticas de lectura reescritas (errata C1; veredicto
-- de GPT sobre de3381e, D1–D5; falla de la revalidación 1 de T018, evidence/f1/revalidacion-1/). Cada política decide
-- sobre su propia fila: la raíz por sus columnas (CASE), las hijas por una sonda escalar de la clave primaria de su raíz
-- o de su revisión, y el lector por dos identidades calculadas una vez por sentencia. Este archivo comprueba, persona por
-- persona y rol por rol (authenticated, juntia_writer y juntia_figures_reader), que el conjunto exacto de filas visibles
-- es el de las políticas anteriores, evaluadas como oráculo por postgres con los mismos claims. Personas: Ana y Bruno
-- (pareja activa), Carla (sin pareja), Dora (pareja provisional), Eva y Fede (pareja descartada, membresías liberadas),
-- Gabi y Hugo (otra pareja activa; Hugo sin raíz de Yo), dos parejas inactivas escritas en la fixture (Iván y Juana,
-- grupo descartado con membresías activas; Kike y Lía, grupo activo con una membresía liberada), una identidad ajena
-- sin cuenta y la identidad ausente.
-- Termina en rollback.
begin;
select no_plan();
set local timezone to 'America/Bogota';

select tests.create_user('a0080000-0000-4000-8000-0000000000e1','ana.politicas@seed.test');
select tests.create_user('b0080000-0000-4000-8000-0000000000e2','bruno.politicas@seed.test');
select tests.create_user('c0080000-0000-4000-8000-0000000000e3','carla.politicas@seed.test');
select tests.create_user('d0080000-0000-4000-8000-0000000000e4','dora.politicas@seed.test');
select tests.create_user('e0080000-0000-4000-8000-0000000000e5','eva.politicas@seed.test');
select tests.create_user('f0080000-0000-4000-8000-0000000000e6','fede.politicas@seed.test');
select tests.create_user('a0080000-0000-4000-8000-0000000000e7','gabi.politicas@seed.test');
select tests.create_user('b0080000-0000-4000-8000-0000000000e8','hugo.politicas@seed.test');
select tests.seed_couple('90080000-0000-4000-8000-0000000000e0','a0080000-0000-4000-8000-0000000000e1','b0080000-0000-4000-8000-0000000000e2');
select tests.seed_couple('90080000-0000-4000-8000-0000000000e4','d0080000-0000-4000-8000-0000000000e4');
select tests.seed_couple('90080000-0000-4000-8000-0000000000e7','a0080000-0000-4000-8000-0000000000e7','b0080000-0000-4000-8000-0000000000e8');
insert into juntia_data.groups(id,owner_user_id,status,discarded_at) values('90080000-0000-4000-8000-0000000000e5','e0080000-0000-4000-8000-0000000000e5','discarded',now());
insert into juntia_data.group_members(group_id,user_id,role,status,join_order,released_at) values
 ('90080000-0000-4000-8000-0000000000e5','e0080000-0000-4000-8000-0000000000e5','owner','released',1,now()),
 ('90080000-0000-4000-8000-0000000000e5','f0080000-0000-4000-8000-0000000000e6','member','released',2,now());

create temp table c as select juntia_private.month_bogota(clock_timestamp()) as m;
grant select on c to authenticated;
insert into juntia_data.savings_goals(id,owner_user_id,group_id,name,goal_type,target_minor,target_month,created_by) values
 ('60080000-0000-4000-8000-0000000000e1','a0080000-0000-4000-8000-0000000000e1',null,'Viaje de Ana','travel',100000000,null,'a0080000-0000-4000-8000-0000000000e1'),
 ('60080000-0000-4000-8000-0000000000e2','a0080000-0000-4000-8000-0000000000e1',null,'Arreglos de Ana','other',100000000,(select (m+interval '6 months')::date from c),'a0080000-0000-4000-8000-0000000000e1');

create function pg_temp.err(q text) returns text language plpgsql as $$
declare st text; msg text;
begin
 execute q; return 'ok';
exception when others then
 get stacked diagnostics st=returned_sqlstate,msg=message_text;
 return st||'|'||msg;
end $$;
grant execute on function pg_temp.err(text) to authenticated;

-- Las filas, por las funciones públicas (Yo con base, meta, marca de provisión y cifra; Nosotros de dos parejas).
select tests.authenticate_as('a0080000-0000-4000-8000-0000000000e1');
select is(pg_temp.err(format($$select public.save_distribution_standing('44444444-0008-4000-8000-0000000000e1','me',null,%L,
 '{"base":{"mode":"own","amount_minor":"500000000"},"allocations":[{"destination":"goal","goal_id":"60080000-0000-4000-8000-0000000000e1","amount_minor":"1000000"}],"provision_goal_ids":["60080000-0000-4000-8000-0000000000e2"],"shared_figure_minor":"30000000"}')$$,
 (select m from c))),'ok','preparación · Yo de Ana con meta, marca y cifra');
select is(pg_temp.err(format($$select public.save_distribution_standing('44444444-0008-4000-8000-0000000000e2','us',null,%L,
 '{"allocations":[{"destination":"day_to_day","amount_minor":"100000000"}]}')$$,(select m from c))),'ok','preparación · Nosotros de Ana y Bruno');
reset role;
select tests.authenticate_as('b0080000-0000-4000-8000-0000000000e2');
select is(pg_temp.err(format($$select public.save_distribution_standing('44444444-0008-4000-8000-0000000000e3','me',null,%L,
 '{"base":{"mode":"none"},"shared_figure_minor":"100"}')$$,(select m from c))),'ok','preparación · Yo de Bruno con cifra');
reset role;
select tests.authenticate_as('c0080000-0000-4000-8000-0000000000e3');
select is(pg_temp.err(format($$select public.save_distribution_standing('44444444-0008-4000-8000-0000000000e4','me',null,%L,
 '{"base":{"mode":"none"}}')$$,(select m from c))),'ok','preparación · Yo de Carla');
reset role;
select tests.authenticate_as('d0080000-0000-4000-8000-0000000000e4');
select is(pg_temp.err(format($$select public.save_distribution_standing('44444444-0008-4000-8000-0000000000e5','me',null,%L,
 '{"base":{"mode":"none"}}')$$,(select m from c))),'ok','preparación · Yo de Dora (pareja provisional)');
reset role;
select tests.authenticate_as('e0080000-0000-4000-8000-0000000000e5');
select is(pg_temp.err(format($$select public.save_distribution_standing('44444444-0008-4000-8000-0000000000e6','me',null,%L,
 '{"base":{"mode":"none"}}')$$,(select m from c))),'ok','preparación · Yo de Eva (pareja descartada)');
reset role;
select tests.authenticate_as('a0080000-0000-4000-8000-0000000000e7');
select is(pg_temp.err(format($$select public.save_distribution_standing('44444444-0008-4000-8000-0000000000e7','me',null,%L,
 '{"base":{"mode":"none"},"shared_figure_minor":"200"}')$$,(select m from c))),'ok','preparación · Yo de Gabi con cifra');
select is(pg_temp.err(format($$select public.save_distribution_standing('44444444-0008-4000-8000-0000000000e8','us',null,%L,
 '{"allocations":[{"destination":"other","label":"Casa","amount_minor":"5000000"}]}')$$,(select m from c))),'ok','preparación · Nosotros de Gabi y Hugo');
reset role;
-- La raíz de Nosotros de la pareja descartada, escrita como dueño (antes de descartarla).
insert into juntia_data.distributions(group_id,created_by,updated_by)
 values('90080000-0000-4000-8000-0000000000e5','e0080000-0000-4000-8000-0000000000e5','e0080000-0000-4000-8000-0000000000e5');

-- Parejas inactivas (D5 del veredicto de GPT sobre de3381e). El modelo no tiene un estado «inactiva»: estos dos estados
-- no los produce ninguna transición y groups_check_state (diferido, al confirmar) los rechazaría. Se escriben aquí, dentro
-- de la transacción de la prueba, que termina en rollback, para comprobar que las políticas tampoco los dejan ver:
--  · Iván y Juana: grupo descartado con las dos membresías todavía activas (grupo inactivo);
--  · Kike y Lía: grupo activo con la membresía de Lía liberada (Kike queda solo en un grupo activo).
-- Cada grupo tiene su raíz de Nosotros, escrita directamente.
select tests.create_user('c0080000-0000-4000-8000-0000000000e9','ivan.politicas@seed.test');
select tests.create_user('d0080000-0000-4000-8000-0000000000ea','juana.politicas@seed.test');
select tests.create_user('e0080000-0000-4000-8000-0000000000eb','kike.politicas@seed.test');
select tests.create_user('f0080000-0000-4000-8000-0000000000ec','lia.politicas@seed.test');
-- Primero se acredita que ninguno de los dos estados puede confirmarse (veredicto de GPT sobre 1944479, D5): cada uno se
-- escribe en una subtransacción y se adelanta la comprobación diferida de groups_check_state (set constraints all
-- immediate), que es la que corre al confirmar. Tiene que fallar con JT119; la subtransacción se deshace con ella.
select throws_ok($q$do $x$ begin
 insert into juntia_data.groups(id,owner_user_id,status,discarded_at) values('90080000-0000-4000-8000-0000000000e9','c0080000-0000-4000-8000-0000000000e9','discarded',now());
 insert into juntia_data.group_members(group_id,user_id,role,status,join_order) values
  ('90080000-0000-4000-8000-0000000000e9','c0080000-0000-4000-8000-0000000000e9','owner','active',1),
  ('90080000-0000-4000-8000-0000000000e9','d0080000-0000-4000-8000-0000000000ea','member','active',2);
 set constraints all immediate;
end $x$$q$,'JT119','invalidCoupleTransition','P0 · un grupo descartado con membresías activas no puede confirmarse (groups_check_state)');
select throws_ok($q$do $x$ begin
 insert into juntia_data.groups(id,owner_user_id,status,activated_at) values('90080000-0000-4000-8000-0000000000eb','e0080000-0000-4000-8000-0000000000eb','active',now());
 insert into juntia_data.group_members(group_id,user_id,role,status,join_order,released_at) values
  ('90080000-0000-4000-8000-0000000000eb','e0080000-0000-4000-8000-0000000000eb','owner','active',1,null),
  ('90080000-0000-4000-8000-0000000000eb','f0080000-0000-4000-8000-0000000000ec','member','released',2,now());
 set constraints all immediate;
end $x$$q$,'JT119','invalidCoupleTransition','P0 · un grupo activo con una membresía liberada no puede confirmarse (groups_check_state)');
select ok(not exists(select 1 from juntia_data.groups where id in ('90080000-0000-4000-8000-0000000000e9','90080000-0000-4000-8000-0000000000eb')),
 'P0 · las dos subtransacciones se deshicieron');
-- Y ahora, solo dentro de esta transacción (la comprobación sigue diferida y el archivo termina en rollback), la fixture.
insert into juntia_data.groups(id,owner_user_id,status,discarded_at) values('90080000-0000-4000-8000-0000000000e9','c0080000-0000-4000-8000-0000000000e9','discarded',now());
insert into juntia_data.group_members(group_id,user_id,role,status,join_order) values
 ('90080000-0000-4000-8000-0000000000e9','c0080000-0000-4000-8000-0000000000e9','owner','active',1),
 ('90080000-0000-4000-8000-0000000000e9','d0080000-0000-4000-8000-0000000000ea','member','active',2);
insert into juntia_data.groups(id,owner_user_id,status,activated_at) values('90080000-0000-4000-8000-0000000000eb','e0080000-0000-4000-8000-0000000000eb','active',now());
insert into juntia_data.group_members(group_id,user_id,role,status,join_order,released_at) values
 ('90080000-0000-4000-8000-0000000000eb','e0080000-0000-4000-8000-0000000000eb','owner','active',1,null),
 ('90080000-0000-4000-8000-0000000000eb','f0080000-0000-4000-8000-0000000000ec','member','released',2,now());
insert into juntia_data.distributions(group_id,created_by,updated_by) values
 ('90080000-0000-4000-8000-0000000000e9','c0080000-0000-4000-8000-0000000000e9','c0080000-0000-4000-8000-0000000000e9'),
 ('90080000-0000-4000-8000-0000000000eb','e0080000-0000-4000-8000-0000000000eb','e0080000-0000-4000-8000-0000000000eb');

-- =====================================================================================================================
-- D5 (veredicto de GPT sobre de3381e): conjuntos exactos de lo visible, persona por persona, con los roles reales.
-- El oráculo (las políticas ANTERIORES, como postgres con los mismos claims) solo calcula lo esperado; lo visible se lee
-- con authenticated (por una función invoker de cuerpo SQL estándar, porque authenticated no tiene usage sobre
-- juntia_data), con juntia_writer (lectura directa) y, para la cifra, con juntia_figures_reader (lectura directa de sus
-- columnas, con la membresía temporal que la migración también usa, deshecha en esta transacción).
-- =====================================================================================================================
create temp table who(d text,id uuid);
insert into who values
 ('Ana','a0080000-0000-4000-8000-0000000000e1'),('Bruno','b0080000-0000-4000-8000-0000000000e2'),
 ('Carla, sin pareja','c0080000-0000-4000-8000-0000000000e3'),('Dora, pareja provisional','d0080000-0000-4000-8000-0000000000e4'),
 ('Eva, pareja descartada (membresía liberada)','e0080000-0000-4000-8000-0000000000e5'),
 ('Fede, pareja descartada (membresía liberada, sin raíz)','f0080000-0000-4000-8000-0000000000e6'),
 ('Gabi, otra pareja activa','a0080000-0000-4000-8000-0000000000e7'),('Hugo, otra pareja activa, sin raíz de Yo','b0080000-0000-4000-8000-0000000000e8'),
 ('Iván, grupo descartado con membresías activas','c0080000-0000-4000-8000-0000000000e9'),('Juana, grupo descartado con membresías activas','d0080000-0000-4000-8000-0000000000ea'),
 ('Kike, grupo activo con la otra membresía liberada','e0080000-0000-4000-8000-0000000000eb'),('Lía, membresía liberada de un grupo activo','f0080000-0000-4000-8000-0000000000ec'),
 ('identidad ajena, sin cuenta','00000000-0000-4000-8000-0000000000ff'),('sin identidad',null);
create temp table vis(d text,tbl text,src text,id text);
grant insert,select on vis to authenticated,juntia_writer,juntia_figures_reader;

-- Kike (D5): active_couple_id devuelve su grupo, active_partner_id nulo (no queda otra integrante activa) e
-- is_couple_member verdadero; Lía, nada. Con el dueño de las auxiliares y los claims de cada uno; se afirma después.
create temp table kk(who text,couple uuid,partner uuid,member boolean);
grant insert,select on kk to juntia_membership;
do $$
declare x record;
begin
 for x in select * from (values ('Kike','e0080000-0000-4000-8000-0000000000eb'::uuid),('Lía','f0080000-0000-4000-8000-0000000000ec'::uuid)) v(n,id) loop
  perform set_config('request.jwt.claims',jsonb_build_object('sub',x.id,'role','authenticated')::text,true);
  set local role juntia_membership;
  insert into kk values(x.n,juntia_private.active_couple_id(),juntia_private.active_partner_id(),juntia_private.is_couple_member('90080000-0000-4000-8000-0000000000eb'));
  reset role;
 end loop;
 perform set_config('request.jwt.claims','',true);
end $$;
select is((select couple from kk where who='Kike'),'90080000-0000-4000-8000-0000000000eb'::uuid,'Kike · active_couple_id devuelve su grupo');
select is((select partner from kk where who='Kike'),null::uuid,'Kike · active_partner_id devuelve nulo');
select is((select member from kk where who='Kike'),true,'Kike · is_couple_member de su grupo es verdadero');
select is((select row(couple,partner,member)::text from kk where who='Lía'),row(null::uuid,null::uuid,false)::text,'Lía · ninguna de las tres le da pareja');

-- Las claves de fila (las asignaciones y las marcas no tienen id propio; la cifra, solo con las columnas del lector). Una
-- función por tabla: un union all haría que el planificador, al excluir ramas por sus check (constraint_exclusion =
-- partition), evaluara distribution_horizon_months(), que authenticated no ejecuta.
create function pg_temp.k_dist() returns setof text language sql stable security invoker
begin atomic select d.id::text from juntia_data.distributions d; end;
create function pg_temp.k_rev() returns setof text language sql stable security invoker
begin atomic select r.id::text from juntia_data.distribution_revisions r; end;
create function pg_temp.k_alloc() returns setof text language sql stable security invoker
begin atomic select a.revision_id::text||'|'||a.destination||'|'||coalesce(a.goal_id::text,'')||'|'||coalesce(a.label,'') from juntia_data.distribution_allocations a; end;
create function pg_temp.k_marks() returns setof text language sql stable security invoker
begin atomic select k.revision_id::text||'|'||k.goal_id::text from juntia_data.distribution_provision_marks k; end;
grant execute on function pg_temp.k_dist(),pg_temp.k_rev(),pg_temp.k_alloc(),pg_temp.k_marks() to authenticated;

do $$
declare x record;
begin
 for x in select * from who loop
  perform set_config('request.jwt.claims',case when x.id is null then '' else jsonb_build_object('sub',x.id,'role','authenticated')::text end,true);
  -- Oráculo: el predicado anterior de distributions_read y el exists anterior de cada hija sobre ese conjunto.
  insert into vis select x.d,'distributions','oráculo',d.id::text from juntia_data.distributions d
   where d.owner_user_id=(select auth.uid()) or (d.group_id is not null and juntia_private.is_couple_member(d.group_id));
  insert into vis select x.d,'distribution_revisions','oráculo',r.id::text from juntia_data.distribution_revisions r
   where r.distribution_id::text in (select v.id from vis v where v.d=x.d and v.tbl='distributions' and v.src='oráculo');
  insert into vis select x.d,'distribution_allocations','oráculo',a.revision_id::text||'|'||a.destination||'|'||coalesce(a.goal_id::text,'')||'|'||coalesce(a.label,'')
   from juntia_data.distribution_allocations a
   where a.revision_id::text in (select v.id from vis v where v.d=x.d and v.tbl='distribution_revisions' and v.src='oráculo');
  insert into vis select x.d,'distribution_provision_marks','oráculo',k.revision_id::text||'|'||k.goal_id::text from juntia_data.distribution_provision_marks k
   where k.revision_id::text in (select v.id from vis v where v.d=x.d and v.tbl='distribution_revisions' and v.src='oráculo');
  insert into vis select x.d,'distribution_shared_figures','oráculo',f.user_id::text||'|'||f.kind||'|'||f.month||'|'||f.seq||'|'||f.part
   from juntia_data.distribution_shared_figures f
   where f.user_id=juntia_private.current_uid() or juntia_private.shares_couple_with(f.user_id);
  -- authenticated, por la función invoker.
  set local role authenticated;
  insert into vis select x.d,'distributions','authenticated',k from pg_temp.k_dist() k;
  insert into vis select x.d,'distribution_revisions','authenticated',k from pg_temp.k_rev() k;
  insert into vis select x.d,'distribution_allocations','authenticated',k from pg_temp.k_alloc() k;
  insert into vis select x.d,'distribution_provision_marks','authenticated',k from pg_temp.k_marks() k;
  reset role;
  -- juntia_writer, directo.
  set local role juntia_writer;
  insert into vis select x.d,'distributions','juntia_writer',d.id::text from juntia_data.distributions d;
  insert into vis select x.d,'distribution_revisions','juntia_writer',r.id::text from juntia_data.distribution_revisions r;
  insert into vis select x.d,'distribution_allocations','juntia_writer',a.revision_id::text||'|'||a.destination||'|'||coalesce(a.goal_id::text,'')||'|'||coalesce(a.label,'')
   from juntia_data.distribution_allocations a;
  insert into vis select x.d,'distribution_provision_marks','juntia_writer',k.revision_id::text||'|'||k.goal_id::text from juntia_data.distribution_provision_marks k;
  reset role;
 end loop;
 perform set_config('request.jwt.claims','',true);
end $$;

-- El lector de la cifra, con su rol real.
grant juntia_figures_reader to postgres;
do $$
declare x record;
begin
 for x in select * from who loop
  perform set_config('request.jwt.claims',case when x.id is null then '' else jsonb_build_object('sub',x.id,'role','authenticated')::text end,true);
  set local role juntia_figures_reader;
  insert into vis select x.d,'distribution_shared_figures','juntia_figures_reader',f.user_id::text||'|'||f.kind||'|'||f.month||'|'||f.seq||'|'||f.part
   from juntia_data.distribution_shared_figures f;
  reset role;
 end loop;
 perform set_config('request.jwt.claims','',true);
end $$;
revoke juntia_figures_reader from postgres;

select is(
  (select array_agg(v.id order by v.id) from vis v where v.d=w.d and v.tbl=t.tbl and v.src=t.src),
  (select array_agg(v.id order by v.id) from vis v where v.d=w.d and v.tbl=t.tbl and v.src='oráculo'),
  'equivalencia · '||t.src||' · '||w.d||' · '||t.tbl)
 from who w cross join (values
  ('authenticated','distributions'),('authenticated','distribution_revisions'),('authenticated','distribution_allocations'),('authenticated','distribution_provision_marks'),
  ('juntia_writer','distributions'),('juntia_writer','distribution_revisions'),('juntia_writer','distribution_allocations'),('juntia_writer','distribution_provision_marks'),
  ('juntia_figures_reader','distribution_shared_figures')) t(src,tbl);

-- Controles positivos y negativos no triviales del oráculo (y por tanto de las políticas, que lo igualan).
create temp table ids as select
 (select id from juntia_data.distributions where owner_user_id='a0080000-0000-4000-8000-0000000000e1')::text as ana_me,
 (select id from juntia_data.distributions where group_id='90080000-0000-4000-8000-0000000000e0')::text as us_ab,
 (select id from juntia_data.distributions where owner_user_id='b0080000-0000-4000-8000-0000000000e2')::text as bruno_me,
 (select id from juntia_data.distributions where group_id='90080000-0000-4000-8000-0000000000e7')::text as us_gh,
 (select id from juntia_data.distributions where group_id='90080000-0000-4000-8000-0000000000e5')::text as us_discarded,
 (select id from juntia_data.distributions where owner_user_id='e0080000-0000-4000-8000-0000000000e5')::text as eva_me;
select is((select array_agg(id order by id) from vis where d='Ana' and tbl='distributions' and src='oráculo'),
 (select array_agg(x order by x) from ids,unnest(array[ana_me,us_ab]) x),'control · Ana: su Yo y Nosotros, nada más');
select is((select array_agg(id order by id) from vis where d='Bruno' and tbl='distributions' and src='oráculo'),
 (select array_agg(x order by x) from ids,unnest(array[bruno_me,us_ab]) x),'control · Bruno: su Yo y Nosotros, no el Yo de Ana');
select is((select array_agg(id order by id) from vis where d='Eva, pareja descartada (membresía liberada)' and tbl='distributions' and src='oráculo'),
 (select array[eva_me] from ids),'control · Eva: solo su Yo, no la raíz de la pareja descartada');
select ok(not exists(select 1 from vis,ids where vis.id=ids.us_discarded and vis.src<>'oráculo'),'control · nadie ve la raíz de la pareja descartada');
select ok(not exists(select 1 from vis v join juntia_data.distributions d on d.id::text=v.id where d.group_id='90080000-0000-4000-8000-0000000000e9'),
 'control · nadie ve la raíz del grupo descartado con membresías activas (Iván y Juana incluidos), con ningún rol');
select ok(not exists(select 1 from vis v join juntia_data.distributions d on d.id::text=v.id where d.group_id='90080000-0000-4000-8000-0000000000eb' and v.d like 'Lía%'),
 'control · Lía, con la membresía liberada, no ve la raíz del grupo');
select ok(exists(select 1 from vis v join juntia_data.distributions d on d.id::text=v.id where d.group_id='90080000-0000-4000-8000-0000000000eb' and v.d like 'Kike%' and v.src='oráculo'),
 'control · el oráculo deja ver a Kike (membresía activa en un grupo activo) la raíz de su grupo, y las políticas nuevas igual');
select ok(not exists(select 1 from vis,ids where vis.id=ids.us_gh and vis.d in ('Ana','Bruno')),'control · Ana y Bruno no ven el Nosotros de Gabi y Hugo');
select is((select count(*) from vis where d='Ana' and tbl='distribution_provision_marks' and src='authenticated'),1::bigint,'control · Ana ve su marca de provisión (authenticated)');
select is((select count(*) from vis where d='Bruno' and tbl='distribution_provision_marks'),0::bigint,'control · Bruno no ve la marca de Ana con ningún rol');
select ok((select count(*) from vis where d='Ana' and tbl='distribution_allocations' and src='juntia_writer')>=2,'control · Ana ve asignaciones de Yo y de Nosotros (juntia_writer)');
select ok(exists(select 1 from vis where d='Bruno' and tbl='distribution_shared_figures' and src='juntia_figures_reader' and id like 'a0080000-0000-4000-8000-0000000000e1|%'),
 'control · el lector, como Bruno, ve filas de cifra de Ana');
select ok(not exists(select 1 from vis where d='Bruno' and tbl='distribution_shared_figures' and src='juntia_figures_reader' and id like 'a0080000-0000-4000-8000-0000000000e7|%'),
 'control · el lector, como Bruno, no ve la cifra de Gabi (otra pareja)');
select ok(not exists(select 1 from vis where d='Carla, sin pareja' and tbl='distribution_shared_figures' and src='juntia_figures_reader' and id not like 'c0080000-%'),
 'control · el lector, como Carla, solo ve lo suyo');
select is((select count(*) from vis where d in ('sin identidad','identidad ajena, sin cuenta') and src<>'oráculo'),0::bigint,'control · identidad ausente o ajena: nada con ningún rol');
-- Sin privilegios nuevos: el lector sigue sin nada sobre group_members ni groups, y la membresía temporal se deshizo.
select ok(not has_any_column_privilege('juntia_figures_reader','juntia_data.group_members','SELECT') and not has_any_column_privilege('juntia_figures_reader','juntia_data.groups','SELECT'),
 'lector · sin select sobre group_members ni groups');
select ok(not pg_has_role('postgres','juntia_figures_reader','USAGE'),'lector · la membresía temporal de la prueba se deshizo');

-- La forma (D2, D3): las SELECT de las cuatro tablas no usan exists, ni shares_couple_with, ni nombran la raíz de Yo de
-- quien llama (owner_user_id solo en la rama de la propia fila de distributions); el lector no llama a nada por fila.
select ok(p.qual !~* '(exists|shares_couple_with)','forma · '||p.tablename||'.'||p.policyname||' sin exists ni shares_couple_with')
 from pg_policies p where p.schemaname='juntia_data' and p.cmd='SELECT'
  and p.tablename in ('distributions','distribution_revisions','distribution_allocations','distribution_provision_marks','distribution_shared_figures');
select ok(p.qual !~* 'owner_user_id','forma · '||p.tablename||'.'||p.policyname||' no nombra ninguna raíz de Yo')
 from pg_policies p where p.schemaname='juntia_data' and p.cmd='SELECT'
  and p.tablename in ('distribution_revisions','distribution_allocations','distribution_provision_marks');
select ok((select qual from pg_policies where schemaname='juntia_data' and policyname='distribution_shared_figures_reader_read') ~ 'active_partner_id',
 'forma · el lector usa active_partner_id');

select * from finish();
rollback;
