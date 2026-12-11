-- 008 · Distribución mensual · pgTAP de privacidad (PR A, T007). ADR-021 §2.3, §5 y [V] 4; research R7 y R9;
-- contracts/db-api.md («La identidad y el rango de los dos integrantes», «juntia_figures_reader: el juego completo»);
-- M-3, M-7, N-5; F173-2; FR-021–FR-023, FR-027, FR-080, FR-081, FR-083, FR-112; desviación 3 (lista vacía y user_id
-- repetido en p_bounds → JT611). Ana y Bruno forman la pareja; Carla no tiene pareja; Dora tiene una pareja
-- provisional. Termina en rollback.
begin;
select no_plan();
set local timezone to 'America/Bogota';

select tests.create_user('a0080000-0000-4000-8000-0000000000b1','ana.privada@seed.test');
select tests.create_user('b0080000-0000-4000-8000-0000000000b2','bruno.privado@seed.test');
select tests.create_user('c0080000-0000-4000-8000-0000000000b3','carla.privada@seed.test');
select tests.create_user('d0080000-0000-4000-8000-0000000000b4','dora.privada@seed.test');
select tests.seed_couple('90080000-0000-4000-8000-0000000000b0','a0080000-0000-4000-8000-0000000000b1','b0080000-0000-4000-8000-0000000000b2');
select tests.seed_couple('90080000-0000-4000-8000-0000000000b9','d0080000-0000-4000-8000-0000000000b4');

create temp table c as select juntia_private.month_bogota(clock_timestamp()) as m,
 'a0080000-0000-4000-8000-0000000000b1'::uuid as ana,'b0080000-0000-4000-8000-0000000000b2'::uuid as bruno,
 'c0080000-0000-4000-8000-0000000000b3'::uuid as carla,'d0080000-0000-4000-8000-0000000000b4'::uuid as dora,
 '90080000-0000-4000-8000-0000000000b0'::uuid as g;
insert into juntia_data.savings_goals(id,owner_user_id,group_id,name,goal_type,target_minor,created_by) values
 ('60080000-0000-4000-8000-0000000000b1',(select ana from c),null,'Viaje de Ana','travel',100000000,(select ana from c)),
 ('60080000-0000-4000-8000-0000000000b2',(select bruno from c),null,'Moto de Bruno','vehicle',100000000,(select bruno from c));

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
-- Lecturas de la tabla de la cifra hechas en esta transacción (seq_scan + idx_scan): para «sin leer filas».
create function pg_temp.fig_reads() returns bigint language sql
 return coalesce((select coalesce(seq_scan,0)+coalesce(idx_scan,0) from pg_stat_xact_user_tables where relid='juntia_data.distribution_shared_figures'::regclass),0);
grant execute on function pg_temp.err(text),pg_temp.call(text),pg_temp.fig_reads() to authenticated;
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
grant select on c to authenticated;

-- Ana: Yo con «Lo de Nosotros» de $300.000; Bruno: Yo sin cifra; Ana crea Nosotros.
select tests.authenticate_as('a0080000-0000-4000-8000-0000000000b1');
select is(pg_temp.err(format($$select public.save_distribution_standing('44444444-0008-4000-8000-000000000001','me',null,%L,
 '{"base":{"mode":"own","amount_minor":"500000000"},"allocations":[{"destination":"goal","goal_id":"60080000-0000-4000-8000-0000000000b1","amount_minor":"1000000"}],"shared_figure_minor":"30000000"}')$$,
 (select m from c))),'ok','preparación · Yo de Ana con cifra');
select is(pg_temp.err(format($$select public.save_distribution_standing('44444444-0008-4000-8000-000000000002','us',null,%L,
 '{"allocations":[{"destination":"day_to_day","amount_minor":"100000000"}]}')$$,(select m from c))),'ok','preparación · Nosotros');
select tests.authenticate_as('b0080000-0000-4000-8000-0000000000b2');
select is(pg_temp.err(format($$select public.save_distribution_standing('44444444-0008-4000-8000-000000000003','me',null,%L,
 '{"base":{"mode":"none"},"shared_figure_minor":null}')$$,(select m from c))),'ok','preparación · Yo de Bruno sin cifra');
reset role;

-- =====================================================================================================================
-- RLS y la barrera: Bruno no lee ninguna fila de Ana por ninguna vía.
-- =====================================================================================================================
select tests.authenticate_as('b0080000-0000-4000-8000-0000000000b2');
select is(split_part(pg_temp.err('select count(*) from juntia_data.distribution_shared_figures'),'|',1),'42501','RLS · authenticated no lee las tablas directamente');
select is(split_part(pg_temp.err('select count(*) from juntia_data.distribution_revisions'),'|',1),'42501','RLS · tampoco las revisiones');
reset role;
-- Con el rol de escritura y los claims de Bruno, la RLS es la defensa adicional: ninguna fila de Ana.
select set_config('request.jwt.claims',jsonb_build_object('sub',(select bruno from c),'role','authenticated')::text,true);
set local role juntia_writer;
select pg_temp.wval('RLS · ninguna fila de cifra de Ana',(select count(*) from juntia_data.distribution_shared_figures where user_id='a0080000-0000-4000-8000-0000000000b1')::text,'0');
select pg_temp.wval('RLS · ni su raíz de Yo',(select count(*) from juntia_data.distributions where owner_user_id='a0080000-0000-4000-8000-0000000000b1')::text,'0');
select pg_temp.wval('RLS · solo la revisión de su propio Yo',(select count(*) from juntia_data.distribution_revisions r join juntia_data.distributions d on d.id=r.distribution_id where d.owner_user_id is not null)::text,'1');
reset role;
select is(w.have,w.want,w.d) from pg_temp.wcheck w order by w.n;
delete from wres;

-- =====================================================================================================================
-- Componentes llamados directamente (R9), sin error con su rol efectivo y con lo mismo que la pantalla.
-- =====================================================================================================================
create temp table rv as select
 (select r.id from juntia_data.distribution_revisions r join juntia_data.distributions d on d.id=r.distribution_id where d.owner_user_id=(select ana from c)) as ana_me,
 (select r.id from juntia_data.distribution_revisions r join juntia_data.distributions d on d.id=r.distribution_id where d.group_id=(select g from c)) as us;
grant select on rv to authenticated;
grant select on rv,c to juntia_writer;
select tests.authenticate_as('a0080000-0000-4000-8000-0000000000b1');
create temp table ana_screen as select public.distribution_screen('me',(select m from c)) as j;
select is(juntia_private.distribution_effective('me',(select m from c))->'allocations',(select j->'allocations' from ana_screen),
 'componente · distribution_effective de Ana = lo guardado de su pantalla');
select is(juntia_private.distribution_effective('me',(select m from c))->>'revision_id',(select j->>'effective_revision_id' from ana_screen),
 'componente · la misma revisión efectiva');
select is(jsonb_typeof(juntia_private.distribution_executed('me',(select m from c),(select ana_me from rv))),'array','componente · distribution_executed como Ana');
select is((juntia_private.distribution_figures((select m from c),(select m from c))->'months')->0->>'amount_minor','30000000','componente · la proyección como Ana');
reset role;
select tests.authenticate_as('b0080000-0000-4000-8000-0000000000b2');
select is(pg_temp.err(format('select juntia_private.distribution_executed(''me'',%L,%L)',(select m from c),(select ana_me from rv))),
 'JT605|distributionNotFound|','componente · la revisión de Yo de otra persona responde como inexistente');
select is(pg_temp.err(format('select juntia_private.distribution_executed(''us'',%L,%L)',(select m from c),(select ana_me from rv))),
 'JT605|distributionNotFound|','componente · una revisión de Yo en us, igual');
select is(jsonb_typeof(juntia_private.distribution_executed('us',(select m from c),(select us from rv))),'array','componente · la revisión de Nosotros sí');
select is(juntia_private.distribution_executed('me',(select (m+interval '1 month')::date from c),null),null::jsonb,'componente · un mes futuro devuelve nulo (FR-056)');
select is(split_part(pg_temp.err(format('select juntia_private.distribution_effective(''ours'',%L)',(select m from c))),'|',1),'JT611','componente · contexto inválido en effective');
select is(split_part(pg_temp.err(format('select juntia_private.distribution_executed(''ours'',%L,null)',(select m from c))),'|',1),'JT611','componente · contexto inválido en executed');
select is(split_part(pg_temp.err(format('select juntia_private.distribution_effective(''me'',%L)',(select m+1 from c))),'|',1),'JT611','componente · un mes que no es día 1');
select is(juntia_private.distribution_effective('me',(select m from c))->'shared_figure_minor','null'::jsonb,'componente · Bruno ve su propia cifra, nula');
select is(juntia_private.distribution_effective('us',(select m from c))->>'revision_id',(select us::text from rv),'componente · Bruno ve la misma Nosotros que Ana');
select is(public.distribution_screen('us',(select m from c))->'allocations',juntia_private.distribution_effective('us',(select m from c))->'allocations',
 'componente · la pantalla de Nosotros = effective');
reset role;
select tests.authenticate_as('c0080000-0000-4000-8000-0000000000b3');
select is(pg_temp.err(format('select juntia_private.distribution_effective(''us'',%L)',(select m from c))),'JT605|distributionNotFound|','sin pareja · effective en us → JT605');
select is(pg_temp.err(format('select juntia_private.distribution_executed(''us'',%L,null)',(select m from c))),'JT605|distributionNotFound|','sin pareja · executed en us → JT605');
select is(pg_temp.err(format('select public.distribution_screen(''us'',%L)',(select m from c))),'JT605|distributionNotFound|','sin pareja · la pantalla de Nosotros → JT605');
select is(pg_temp.err(format('select juntia_private.distribution_executed(''us'',%L,%L)',(select m from c),(select us from rv))),'JT605|distributionNotFound|',
 'sin pareja · Carla con la revisión de Nosotros de Ana y Bruno: igual que inexistente');
select is(juntia_private.distribution_figures((select m from c),(select m from c)),'{"months":[],"changes":[]}'::jsonb,'sin pareja · la proyección, vacía');
select is(juntia_private.distribution_effective('me',(select m from c))->'revision_id','null'::jsonb,'sin distribución · effective sin revisión');
reset role;

-- =====================================================================================================================
-- La identidad y el rango de los dos integrantes (contracts/db-api.md), por la proyección y por la pantalla.
-- =====================================================================================================================
-- Los nombres esperados se leen antes, como postgres: authenticated no tiene usage sobre juntia_data.
reset role;
create temp table nm as select p.user_id,p.display_name from juntia_data.profiles p where p.user_id in ((select ana from c),(select bruno from c));
grant select on nm to authenticated;
select tests.authenticate_as('b0080000-0000-4000-8000-0000000000b2');
create temp table fb as select juntia_private.distribution_figures((select m from c),(select (m+interval '3 months')::date from c)) as j;
select is((select jsonb_agg(distinct x->>'user_id') from fb,jsonb_array_elements(j->'months') x),jsonb_build_array((select ana::text from c)),
 'ausencia · solo los meses de Ana (Bruno declaró nulo)');
select ok((select count(*) from fb,jsonb_array_elements(j->'months') x)=4,'ausencia · los cuatro meses de Ana');
select ok((select bool_and(x ?& array['user_id','month','amount_minor'] and (select count(*) from jsonb_object_keys(x))=3) from fb,jsonb_array_elements(j->'months') x),
 'proyección · solo user_id, month y amount_minor; sin seq, kind, part, revision_id ni written_on');
create temp table sb as select public.distribution_screen('us',(select m from c)) as j;
select is((select j->'figures' from sb),jsonb_build_array(
  jsonb_build_object('person','partner','rank',1,'name',(select display_name from nm where user_id=(select ana from c)),'amount_minor','30000000'),
  jsonb_build_object('person','me','rank',2,'name',(select display_name from nm where user_id=(select bruno from c)),'amount_minor',null)),
 'pantalla · los dos integrantes, con su rango por user_id y Bruno nulo («no indicó»)');
select is((select j->'allocations' from sb),'[{"destination":"day_to_day","amount_minor":"100000000"}]'::jsonb,'pantalla · Nosotros no trae nada de Yo');
select ok((select j::text from sb) !~ '500000000','pantalla · la base de Ana no aparece en Nosotros');
select ok((select j::text from sb) !~ '60080000-0000-4000-8000-0000000000b1','pantalla · la meta privada de Ana no aparece en Nosotros');
reset role;
-- Cero: Ana declara $0 en M+1.
select tests.authenticate_as('a0080000-0000-4000-8000-0000000000b1');
select is(pg_temp.err(format($$select public.save_distribution_adjustment('44444444-0008-4000-8000-000000000004','me',1,%L,%L,
 '{"base":{"mode":"inherit"},"allocations":[{"destination":"goal","goal_id":"60080000-0000-4000-8000-0000000000b1","amount_minor":"1000000"}],"shared_figure_minor":"0"}')$$,
 (select m from c),(select (m+interval '1 month')::date from c))),'ok','cero · Ana declara $0 en M+1');
reset role;
select tests.authenticate_as('b0080000-0000-4000-8000-0000000000b2');
select is((select x->>'amount_minor' from jsonb_array_elements(juntia_private.distribution_figures((select (m+interval '1 month')::date from c),(select (m+interval '1 month')::date from c))->'months') x),
 '0','cero · la proyección da "0" para Ana');
select is((select x->>'amount_minor' from jsonb_array_elements(public.distribution_screen('us',(select (m+interval '1 month')::date from c))->'figures') x where x->>'person'='partner'),
 '0','cero · la pantalla da "0", distinto de nulo (FR-032a)');
reset role;
-- Fila de Ana escrita sin pareja que rige M+2 («julio»): restaurada como dueño, con group_id e importe nulos.
select set_config('juntia.distribution_restore_load','on',true);
with r as (
 insert into juntia_data.distribution_revisions(distribution_id,seq,part,op,kind,written_month,recorded_at,month,base_mode,created_by)
 select d.id,3,1,'future_adjustment','adjustment',(select m from c),clock_timestamp(),(select (m+interval '2 months')::date from c),'inherit',(select ana from c)
 from juntia_data.distributions d where d.owner_user_id=(select ana from c) returning *)
insert into juntia_data.distribution_shared_figures(revision_id,user_id,group_id,kind,month,seq,part,recorded_at,amount_minor,changes_figure,written_on)
 select r.id,(select ana from c),null,r.kind,r.month,r.seq,r.part,r.recorded_at,null,true,current_date from r;
update juntia_data.distributions set version=3 where owner_user_id=(select ana from c);
select set_config('juntia.distribution_restore_load','off',true);
select tests.authenticate_as('b0080000-0000-4000-8000-0000000000b2');
select is((select jsonb_agg(x->>'month' order by x->>'month') from jsonb_array_elements(
  juntia_private.distribution_figures((select m from c),(select (m+interval '3 months')::date from c))->'months') x),
 jsonb_build_array((select m::text from c),(select (m+interval '1 month')::date::text from c),(select (m+interval '3 months')::date::text from c)),
 'fila sin pareja · nada en julio (M+2) y la vigente en los demás');
select is((select x->>'amount_minor' from jsonb_array_elements(public.distribution_screen('us',(select (m+interval '2 months')::date from c))->'figures') x where x->>'person'='partner'),
 null,'fila sin pareja · la pantalla da nulo en julio');
-- p_bounds con el user_id de Carla: nada para ella, sin error.
select is(juntia_private.distribution_figures((select m from c),(select m from c),
 jsonb_build_array(jsonb_build_object('user_id',(select carla from c),'before_us',9223372036854775807,'before_rank',0,'own_rank',1)),20)->'changes',
 '[]'::jsonb,'p_bounds · un user_id que no puede ver se ignora');
select ok(jsonb_array_length(juntia_private.distribution_figures((select m from c),(select m from c),
 jsonb_build_array(jsonb_build_object('user_id',(select ana from c),'before_us',9223372036854775807,'before_rank',0,'own_rank',1)),20)->'changes')>=1,
 'p_bounds · los cambios de cifra de Ana, con sus tramos');
reset role;
select tests.authenticate_as('c0080000-0000-4000-8000-0000000000b3');
select is(juntia_private.distribution_figures((select m from c),(select m from c),
 jsonb_build_array(jsonb_build_object('user_id',(select ana from c),'before_us',9223372036854775807,'before_rank',0,'own_rank',1)),20),
 '{"months":[],"changes":[]}'::jsonb,'como Carla · la proyección vacía, también con el user_id de Ana');
reset role;
-- Vacío: Dora (pareja provisional) no ve cifras, ni declara (M-7).
select tests.authenticate_as('d0080000-0000-4000-8000-0000000000b4');
select is(pg_temp.err(format($$select public.save_distribution_standing('44444444-0008-4000-8000-000000000005','me',null,%L,'{"base":{"mode":"none"},"shared_figure_minor":"100"}')$$,(select m from c))),
 'JT608|distributionSharedFigureWithoutCouple|','pareja provisional · declarar una cifra → JT608 (M-7, 34.19)');
select is(juntia_private.distribution_figures((select m from c),(select m from c)),'{"months":[],"changes":[]}'::jsonb,'pareja provisional · la proyección vacía');
select is(pg_temp.err(format('select public.distribution_screen(''us'',%L)',(select m from c))),'JT605|distributionNotFound|','pareja provisional · sin pantalla de Nosotros');
reset role;

-- =====================================================================================================================
-- El literal del horizonte frente a distribution_horizon_months() (M-3): + 12 aceptado, + 13 → JT604.
-- =====================================================================================================================
select tests.authenticate_as('a0080000-0000-4000-8000-0000000000b1');
create temp table h as select (m+make_interval(months=>12))::date as last,(m+make_interval(months=>13))::date as beyond from c;
select is(pg_temp.err(format('select public.distribution_screen(''me'',%L)',(select last from h))),'ok','horizonte · la pantalla acepta el mes en curso + 12');
select is(pg_temp.err(format('select juntia_private.distribution_effective(''me'',%L)',(select last from h))),'ok','horizonte · effective acepta + 12');
select is(pg_temp.err(format('select juntia_private.distribution_figures(%L,%L)',(select last from h),(select last from h))),'ok','horizonte · la proyección acepta + 12');
select is(pg_temp.err(format('select public.distribution_screen(''me'',%L)',(select beyond from h))),'JT604|distributionBeyondHorizon|'||(select last from h),'horizonte · la pantalla, + 13 → JT604');
select is(pg_temp.err(format('select juntia_private.distribution_effective(''us'',%L)',(select beyond from h))),'JT604|distributionBeyondHorizon|'||(select last from h),'horizonte · effective, + 13 → JT604');
select is(pg_temp.err(format('select juntia_private.distribution_figures(%L,%L)',(select m from c),(select beyond from h))),'JT604|distributionBeyondHorizon|'||(select last from h),'horizonte · la proyección, + 13 → JT604');
reset role;
select is((select (m+make_interval(months=>juntia_private.distribution_horizon_months()))::date from c),(select last from h),'horizonte · el literal de las lecturas = distribution_horizon_months()');

-- =====================================================================================================================
-- p_bounds y p_limit validados en la proyección, sin leer filas (precisión de la ronda 2 de GPT; desviación 3).
-- =====================================================================================================================
create temp table bad(n integer,d text,b text,l text);
insert into bad values
 (1,'no es una lista (objeto)','{"user_id":"a0080000-0000-4000-8000-0000000000b1","before_us":1,"before_rank":0,"own_rank":1}','20'),
 (1,'no es una lista (número)','5','20'),
 (1,'no es una lista (texto)','"x"','20'),
 (2,'más de 2 objetos','[{"user_id":"a0080000-0000-4000-8000-0000000000b1","before_us":1,"before_rank":0,"own_rank":1},{"user_id":"b0080000-0000-4000-8000-0000000000b2","before_us":1,"before_rank":0,"own_rank":2},{"user_id":"c0080000-0000-4000-8000-0000000000b3","before_us":1,"before_rank":0,"own_rank":2}]','20'),
 (3,'un elemento que no es objeto','[1]','20'),
 (4,'una clave de más','[{"user_id":"a0080000-0000-4000-8000-0000000000b1","before_us":1,"before_rank":0,"own_rank":1,"x":1}]','20'),
 (5,'sin user_id','[{"before_us":1,"before_rank":0,"own_rank":1}]','20'),
 (5,'sin before_us','[{"user_id":"a0080000-0000-4000-8000-0000000000b1","before_rank":0,"own_rank":1}]','20'),
 (5,'sin before_rank','[{"user_id":"a0080000-0000-4000-8000-0000000000b1","before_us":1,"own_rank":1}]','20'),
 (5,'sin own_rank','[{"user_id":"a0080000-0000-4000-8000-0000000000b1","before_us":1,"before_rank":0}]','20'),
 (6,'user_id texto','[{"user_id":"ana","before_us":1,"before_rank":0,"own_rank":1}]','20'),
 (6,'user_id número','[{"user_id":5,"before_us":1,"before_rank":0,"own_rank":1}]','20'),
 (6,'user_id nulo','[{"user_id":null,"before_us":1,"before_rank":0,"own_rank":1}]','20'),
 (7,'before_us con decimales','[{"user_id":"a0080000-0000-4000-8000-0000000000b1","before_us":1.5,"before_rank":0,"own_rank":1}]','20'),
 (7,'before_us como texto','[{"user_id":"a0080000-0000-4000-8000-0000000000b1","before_us":"1","before_rank":0,"own_rank":1}]','20'),
 (7,'before_us nulo','[{"user_id":"a0080000-0000-4000-8000-0000000000b1","before_us":null,"before_rank":0,"own_rank":1}]','20'),
 (7,'before_us negativo','[{"user_id":"a0080000-0000-4000-8000-0000000000b1","before_us":-1,"before_rank":0,"own_rank":1}]','20'),
 (7,'before_us mayor que bigint','[{"user_id":"a0080000-0000-4000-8000-0000000000b1","before_us":9223372036854775808,"before_rank":0,"own_rank":1}]','20'),
 (8,'before_rank 3','[{"user_id":"a0080000-0000-4000-8000-0000000000b1","before_us":1,"before_rank":3,"own_rank":1}]','20'),
 (8,'own_rank -1','[{"user_id":"a0080000-0000-4000-8000-0000000000b1","before_us":1,"before_rank":0,"own_rank":-1}]','20'),
 (8,'before_rank con decimales','[{"user_id":"a0080000-0000-4000-8000-0000000000b1","before_us":1,"before_rank":0.5,"own_rank":1}]','20'),
 (8,'own_rank como texto','[{"user_id":"a0080000-0000-4000-8000-0000000000b1","before_us":1,"before_rank":0,"own_rank":"1"}]','20'),
 (9,'p_limit 0','[{"user_id":"a0080000-0000-4000-8000-0000000000b1","before_us":1,"before_rank":0,"own_rank":1}]','0'),
 (9,'p_limit 51','[{"user_id":"a0080000-0000-4000-8000-0000000000b1","before_us":1,"before_rank":0,"own_rank":1}]','51'),
 (10,'p_bounds sin p_limit','[{"user_id":"a0080000-0000-4000-8000-0000000000b1","before_us":1,"before_rank":0,"own_rank":1}]',null),
 (10,'p_limit sin p_bounds',null,'20'),
 (11,'lista vacía (desviación 3)','[]','20'),
 (11,'user_id repetido (desviación 3)','[{"user_id":"a0080000-0000-4000-8000-0000000000b1","before_us":1,"before_rank":0,"own_rank":1},{"user_id":"A0080000-0000-4000-8000-0000000000B1","before_us":2,"before_rank":0,"own_rank":2}]','20');
grant select on bad to authenticated;
create temp table bad_res(n integer,d text,res text,reads bigint);
grant insert,select on bad_res to authenticated;
select tests.authenticate_as('b0080000-0000-4000-8000-0000000000b2');
do $$
declare x record; before bigint;
begin
 for x in select * from bad order by n,d loop
  before:=pg_temp.fig_reads();
  insert into bad_res values(x.n,x.d,pg_temp.err(format('select juntia_private.distribution_figures(%L,%L,%s,%s)',(select m from c),(select m from c),
   coalesce(quote_literal(x.b)||'::jsonb','null'),coalesce(x.l,'null'))),pg_temp.fig_reads()-before);
 end loop;
end $$;
reset role;
select is(r.res,'JT611|distributionInvalidPayload|','p_bounds · caso '||r.n||' · '||r.d||' → JT611') from bad_res r order by r.n,r.d;
select is(r.reads,0::bigint,'p_bounds · caso '||r.n||' · '||r.d||' · sin leer filas') from bad_res r order by r.n,r.d;
select tests.authenticate_as('b0080000-0000-4000-8000-0000000000b2');
select is(split_part(pg_temp.err(format('select juntia_private.distribution_figures(%L,%L)',(select (m+interval '1 month')::date from c),(select m from c))),'|',1),'JT611',
 'rango · p_from posterior a p_to');
select is(split_part(pg_temp.err(format('select juntia_private.distribution_figures(%L,%L)',(select (m-interval '25 months')::date from c),(select m from c))),'|',1),'JT611',
 'rango · 26 meses');
select is(pg_temp.err(format('select juntia_private.distribution_figures(%L,%L)',(select (m-interval '24 months')::date from c),(select m from c))),'ok','rango · 25 meses');
reset role;

-- =====================================================================================================================
-- FR-112: Bruno no puede escribir la cifra de Ana por ninguna vía; N-5 en las escrituras.
-- =====================================================================================================================
create temp table ana_rows as select count(*) as n,max(recorded_at) as last from juntia_data.distribution_shared_figures where user_id=(select ana from c);
select tests.authenticate_as('b0080000-0000-4000-8000-0000000000b2');
select is(split_part(pg_temp.err(format($$insert into juntia_data.distribution_shared_figures(revision_id,user_id,group_id,kind,month,seq,part,recorded_at,amount_minor,changes_figure,written_on)
 values(%L,%L,%L,'standing',%L,9,1,now(),100,true,current_date)$$,(select ana_me from rv),(select ana from c),(select g from c),(select m from c))),'|',1),'42501',
 'FR-112 · insert directo como authenticated');
select is(pg_temp.err(format($$select public.save_distribution_standing('44444444-0008-4000-8000-000000000006','us',1,%L,'{"allocations":[]}')$$,(select m from c))),'ok',
 'FR-112 · una escritura de Nosotros de Bruno');
select is(pg_temp.err(format($$select public.save_distribution_standing('44444444-0008-4000-8000-000000000007','me',1,%L,'{"base":{"mode":"none"},"shared_figure_minor":"100"}')$$,(select m from c))),'ok',
 'FR-112 · una escritura de su propio Yo');
select is(pg_temp.err(format($$select public.save_distribution_standing(gen_random_uuid()::text,'me',2,%L,'{"base":{"mode":"none"},"user_id":"a0080000-0000-4000-8000-0000000000b1"}')$$,(select m from c))),
 'JT611|distributionInvalidPayload|','FR-112 · una carga que nombra a Ana no existe: JT611');
select is(pg_temp.err(format($$select public.save_distribution_standing(gen_random_uuid()::text,'me',2,%L,'{"base":{"mode":"none"},"allocations":[{"destination":"goal","goal_id":"60080000-0000-4000-8000-0000000000b1","amount_minor":"100"}]}')$$,(select m from c))),
 'JT610|distributionGoalOutOfContext|','N-5 · la meta de Ana → JT610');
select is(pg_temp.err(format($$select public.save_distribution_standing(gen_random_uuid()::text,'me',2,%L,'{"base":{"mode":"none"},"allocations":[{"destination":"goal","goal_id":"60080000-0000-4000-8000-0000000000ff","amount_minor":"100"}]}')$$,(select m from c))),
 'JT610|distributionGoalOutOfContext|','N-5 · una meta inexistente → el mismo JT610, sin detalle');
reset role;
select set_config('request.jwt.claims',jsonb_build_object('sub',(select bruno from c),'role','authenticated')::text,true);
set local role juntia_writer;
-- El trigger de fila (distribution_shared_figures_pair, invoker) corre antes del WITH CHECK de RLS y, con la sesión de
-- Bruno, no ve la revisión de Ana: la rechaza con 23514 distributionContextMismatch.
select pg_temp.wtry('FR-112 · ni con el rol de escritura y la sesión de Bruno (el trigger no ve la revisión de Ana)',format($$insert into juntia_data.distribution_shared_figures(revision_id,user_id,group_id,kind,month,seq,part,recorded_at,amount_minor,changes_figure,written_on)
 values(%L,%L,%L,'standing',%L,9,1,now(),100,true,current_date)$$,(select ana_me from rv),(select ana from c),(select g from c),(select m from c)),'23514');
reset role;
select is(w.have,w.want,w.d) from pg_temp.wcheck w order by w.n;
delete from wres;
select is((select row(count(*),max(recorded_at))::text from juntia_data.distribution_shared_figures where user_id=(select ana from c)),(select row(n,last)::text from ana_rows),
 'FR-112 · las filas de Ana no cambiaron');
select tests.authenticate_as('a0080000-0000-4000-8000-0000000000b1');
select is(pg_temp.err(format($$select public.save_distribution_standing('44444444-0008-4000-8000-000000000008','me',3,%L,'{"base":{"mode":"none"},"shared_figure_minor":"40000000"}')$$,(select m from c))),'ok',
 'FR-112 · solo una escritura del Yo de Ana cambia su fila');
reset role;
select is((select count(*) from juntia_data.distribution_shared_figures where user_id=(select ana from c)),(select n+1 from ana_rows),'FR-112 · y la cambia');

-- Prueba de humo del lector: Bruno ve la cifra de Ana; Carla, nada; Dora con pareja provisional, nada.
select tests.authenticate_as('b0080000-0000-4000-8000-0000000000b2');
select is((select x->>'amount_minor' from jsonb_array_elements(juntia_private.distribution_figures((select m from c),(select m from c))->'months') x where x->>'user_id'=(select ana::text from c)),
 '40000000','humo · Bruno ve la cifra de Ana');
reset role;
select tests.authenticate_as('c0080000-0000-4000-8000-0000000000b3');
select is(juntia_private.distribution_figures((select m from c),(select m from c))->'months','[]'::jsonb,'humo · Carla, nada');
reset role;
select tests.authenticate_as('d0080000-0000-4000-8000-0000000000b4');
select is(juntia_private.distribution_figures((select m from c),(select m from c))->'months','[]'::jsonb,'humo · Dora con pareja provisional, nada');
reset role;

-- =====================================================================================================================
-- A1 (veredicto de GPT sobre bdbf092): active_partner_id() devuelve solo la otra integrante activa de la pareja activa
-- de quien llama, o nulo. Se llama con su dueño (juntia_membership, que ya ejecuta current_uid) y los claims de cada
-- persona; el resultado se anota y se afirma después de reset role. Eva y Fede: pareja descartada con las dos
-- membresías liberadas; Gabi y Hugo: pareja activa sin ninguna distribución.
-- =====================================================================================================================
select tests.create_user('e0080000-0000-4000-8000-0000000000b5','eva.privada@seed.test');
select tests.create_user('f0080000-0000-4000-8000-0000000000b6','fede.privado@seed.test');
select tests.create_user('a0080000-0000-4000-8000-0000000000b7','gabi.privada@seed.test');
select tests.create_user('b0080000-0000-4000-8000-0000000000b8','hugo.privado@seed.test');
insert into juntia_data.groups(id,owner_user_id,status,discarded_at) values('90080000-0000-4000-8000-0000000000b5','e0080000-0000-4000-8000-0000000000b5','discarded',now());
insert into juntia_data.group_members(group_id,user_id,role,status,join_order,released_at) values
 ('90080000-0000-4000-8000-0000000000b5','e0080000-0000-4000-8000-0000000000b5','owner','released',1,now()),
 ('90080000-0000-4000-8000-0000000000b5','f0080000-0000-4000-8000-0000000000b6','member','released',2,now());
select tests.seed_couple('90080000-0000-4000-8000-0000000000b7','a0080000-0000-4000-8000-0000000000b7','b0080000-0000-4000-8000-0000000000b8');
create temp table ap(n serial,d text,who uuid,got uuid,gc uuid);
grant insert,select on ap to juntia_membership;
grant usage on sequence ap_n_seq to juntia_membership;
create temp table ap_cases(d text,who uuid,want uuid);
insert into ap_cases values
 ('Ana → Bruno','a0080000-0000-4000-8000-0000000000b1','b0080000-0000-4000-8000-0000000000b2'),
 ('Bruno → Ana','b0080000-0000-4000-8000-0000000000b2','a0080000-0000-4000-8000-0000000000b1'),
 ('sin pareja (Carla) → nulo','c0080000-0000-4000-8000-0000000000b3',null),
 ('pareja provisional (Dora) → nulo','d0080000-0000-4000-8000-0000000000b4',null),
 ('pareja descartada, membresía liberada (Eva) → nulo','e0080000-0000-4000-8000-0000000000b5',null),
 ('pareja descartada, membresía liberada (Fede) → nulo','f0080000-0000-4000-8000-0000000000b6',null),
 ('integrante sin distribución (Gabi → Hugo)','a0080000-0000-4000-8000-0000000000b7','b0080000-0000-4000-8000-0000000000b8'),
 ('integrante sin distribución (Hugo → Gabi)','b0080000-0000-4000-8000-0000000000b8','a0080000-0000-4000-8000-0000000000b7'),
 ('tercera persona sin cuenta en ninguna pareja → nulo','00000000-0000-4000-8000-0000000000ff',null);
do $$
declare x record;
begin
 for x in select * from ap_cases loop
  perform set_config('request.jwt.claims',jsonb_build_object('sub',x.who,'role','authenticated')::text,true);
  set local role juntia_membership;
  insert into ap(d,who,got,gc) values(x.d,x.who,juntia_private.active_partner_id(),juntia_private.active_couple_id());
  reset role;
 end loop;
 perform set_config('request.jwt.claims','',true);
 set local role juntia_membership;
 insert into ap(d,who,got,gc) values('identidad ausente (sin claims) → nulo',null,juntia_private.active_partner_id(),juntia_private.active_couple_id());
 reset role;
end $$;
select is(a.got,k.want,'active_partner_id · '||a.d) from ap a left join ap_cases k on k.d=a.d order by a.n;
select is((select count(*) from ap),10::bigint,'active_partner_id · los diez casos corrieron');
-- Opción 4 (revalidación 2 de F-1): active_couple_id() es el grupo con el que is_couple_member da verdadero, y nada más.
select is(a.gc,(select m.group_id from juntia_data.group_members m join juntia_data.groups g on g.id=m.group_id
  where m.user_id=a.who and m.status='active' and g.status='active'),'active_couple_id · '||a.d) from ap a order by a.n;
select is((select array_agg(gc order by gc) from ap where gc is not null),
 array['90080000-0000-4000-8000-0000000000b0','90080000-0000-4000-8000-0000000000b0','90080000-0000-4000-8000-0000000000b7','90080000-0000-4000-8000-0000000000b7']::uuid[],
 'active_couple_id · solo Ana, Bruno, Gabi y Hugo tienen pareja activa');
-- Llamadas directas no autorizadas: authenticated y juntia_writer no la ejecutan.
select tests.authenticate_as('a0080000-0000-4000-8000-0000000000b1');
select is(split_part(pg_temp.err('select juntia_private.active_partner_id()'),'|',1),'42501','active_partner_id · authenticated no la ejecuta');
select is(split_part(pg_temp.err('select juntia_private.active_couple_id()'),'|',1),'42501','active_couple_id · authenticated no la ejecuta');
reset role;
select set_config('request.jwt.claims',jsonb_build_object('sub',(select ana from c),'role','authenticated')::text,true);
set local role juntia_writer;
select pg_temp.wtry('active_partner_id · juntia_writer no la ejecuta','select juntia_private.active_partner_id()','42501');
select pg_temp.wtry('active_couple_id · juntia_writer no la ejecuta','select juntia_private.active_couple_id()','42501');
reset role;
select is(w.have,w.want,w.d) from pg_temp.wcheck w order by w.n;
delete from wres;
-- anon: sin execute, afirmado en 01_privileges (anon no tiene usage sobre el esquema de pgTAP).
-- Por la proyección: la pareja sin distribución no ve nada ni falla; la descartada, tampoco; Bruno sigue viendo a Ana.
select tests.authenticate_as('a0080000-0000-4000-8000-0000000000b7');
select is(juntia_private.distribution_figures((select m from c),(select m from c)),'{"months":[],"changes":[]}'::jsonb,'proyección · Gabi, pareja sin distribución: vacía');
reset role;
select tests.authenticate_as('e0080000-0000-4000-8000-0000000000b5');
select is(juntia_private.distribution_figures((select m from c),(select m from c)),'{"months":[],"changes":[]}'::jsonb,'proyección · Eva, pareja descartada: vacía');
reset role;
select tests.authenticate_as('b0080000-0000-4000-8000-0000000000b2');
select is((select jsonb_agg(distinct x->>'user_id') from jsonb_array_elements(juntia_private.distribution_figures((select m from c),(select m from c))->'months') x),
 jsonb_build_array((select ana::text from c),(select bruno::text from c)),'proyección · Bruno ve a Ana y a sí mismo (declaró en FR-112), nadie más');
reset role;

select * from finish();
rollback;
