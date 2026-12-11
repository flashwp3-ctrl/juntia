-- 008 · Distribución mensual · pgTAP del historial (PR A, T010). ADR-021 §4.7; research R7, R8 y R15; M-5; F174-2;
-- desviación 2 (el mismo algoritmo de tramos en dos copias, verificado por equivalencia). Una entrada por operación;
-- los tramos de R8, casos (a)–(f), y un conjunto generado con semilla fija contra un oráculo independiente; el cursor
-- con empates; la validación completa del cursor; choice con el vocabulario de R15; 34.20 en el historial; nada de Yo
-- en Nosotros. Termina en rollback.
begin;
select no_plan();
set local timezone to 'America/Bogota';

select tests.create_user('a0080000-0000-4000-8000-0000000000e1','ana.historia@seed.test');
select tests.create_user('b0080000-0000-4000-8000-0000000000e2','bruno.historia@seed.test');
select tests.create_user('c0080000-0000-4000-8000-0000000000e3','eva.historia@seed.test');
select tests.create_user('d0080000-0000-4000-8000-0000000000e4','fede.historia@seed.test');
select tests.seed_couple('90080000-0000-4000-8000-0000000000e0','a0080000-0000-4000-8000-0000000000e1','b0080000-0000-4000-8000-0000000000e2');
select tests.seed_couple('90080000-0000-4000-8000-0000000000e9','c0080000-0000-4000-8000-0000000000e3','d0080000-0000-4000-8000-0000000000e4');
create temp table c as select juntia_private.month_bogota(clock_timestamp()) as m,
 'a0080000-0000-4000-8000-0000000000e1'::uuid as ana,'b0080000-0000-4000-8000-0000000000e2'::uuid as bruno,
 'c0080000-0000-4000-8000-0000000000e3'::uuid as eva,'90080000-0000-4000-8000-0000000000e9'::uuid as g2;

create function pg_temp.err(q text) returns text language plpgsql as $$
declare st text; msg text; det text;
begin
 execute q; return 'ok';
exception when others then
 get stacked diagnostics st=returned_sqlstate,msg=message_text,det=pg_exception_detail;
 return st||'|'||msg||'|'||coalesce(det,'');
end $$;
create function pg_temp.b64(t text) returns text language sql immutable
 return rtrim(translate(replace(encode(convert_to(t,'UTF8'),'base64'),chr(10),''),'+/','-_'),'=');
create function pg_temp.reads() returns bigint language sql
 return coalesce((select sum(coalesce(seq_scan,0)+coalesce(idx_scan,0)) from pg_stat_xact_user_tables
  where relid in ('juntia_data.distribution_revisions'::regclass,'juntia_data.distribution_shared_figures'::regclass,'juntia_data.distributions'::regclass)),0);
grant execute on function pg_temp.err(text),pg_temp.b64(text),pg_temp.reads() to authenticated;
grant select on c to authenticated;

-- =====================================================================================================================
-- El bloque gemelo (desviación 2): dos anclas exactas, el mismo texto en las dos copias.
-- =====================================================================================================================
create temp table twins as
 select p.oid::regprocedure::text as sig,
  substring(p.prosrc from position('-- @twin: distribution_spans' in p.prosrc) for position('-- @twin-end' in p.prosrc)-position('-- @twin: distribution_spans' in p.prosrc)) as body,
  (length(p.prosrc)-length(replace(p.prosrc,'-- @twin: distribution_spans','')))/length('-- @twin: distribution_spans') as anchors
 from pg_proc p where p.prosrc like '%-- @twin: distribution_spans%';
select is((select sum(anchors) from twins),2::bigint,'gemelo · el ancla aparece exactamente dos veces');
select is((select jsonb_agg(sig order by sig) from twins),
 '["juntia_private.distribution_figures(date,date,jsonb,integer)","juntia_private.distribution_write(date,text,text,text,integer,date,date,jsonb,boolean,date)"]'::jsonb,
 'gemelo · una copia en la escritura y otra en la proyección');
select is((select count(distinct body) from twins),1::bigint,'gemelo · el texto entre las anclas es idéntico en las dos copias');

-- El gemelo, ejecutado sobre dos conjuntos de filas cualesquiera (tb, ta), y un oráculo independiente mes a mes.
create temp table tb(kind text,month date,seq integer,part smallint,in_couple boolean,amount_minor bigint);
create temp table ta(kind text,month date,seq integer,part smallint,in_couple boolean,amount_minor bigint);
do $do$
begin
 execute format($f$create function pg_temp.twin(p_wm date) returns jsonb language plpgsql as $b$
  begin return (with prm as (select p_wm as wm),r_before as (select * from tb),r_after as (select * from ta),
  %s
  select spans.segments from spans); end $b$ $f$,(select body from twins limit 1));
end $do$;
create function pg_temp.proj(p_set text,p_m date) returns bigint language plpgsql as $$
declare k text; v bigint; cpl boolean;
begin
 execute format('select kind,amount_minor,in_couple from %I where month=$1 and kind in (''adjustment'',''adjustment_cleared'') order by seq desc,part desc limit 1',p_set)
  into k,v,cpl using p_m;
 if k='adjustment' then return case when cpl then v end; end if;
 execute format('select amount_minor,in_couple from %I where kind=''standing'' and month<=$1 order by seq desc,part desc limit 1',p_set) into v,cpl using p_m;
 return case when cpl then v end;
end $$;
create function pg_temp.oracle(p_wm date) returns jsonb language plpgsql as $$
declare mstar date; m date; b bigint; a bigint; cur jsonb; res jsonb:='[]'; pb bigint; pa bigint; open boolean:=false;
begin
 select (greatest(p_wm,max(month))+interval '1 month')::date into mstar from ta;
 m:=p_wm;
 while m<=mstar loop
  b:=pg_temp.proj('tb',m); a:=pg_temp.proj('ta',m);
  if b is distinct from a then
   if open and pb is not distinct from b and pa is not distinct from a then
    cur:=jsonb_set(cur,'{to}',to_jsonb(to_char(m,'YYYY-MM')));
   else
    if open then res:=res||jsonb_build_array(cur); end if;
    cur:=jsonb_build_object('from',to_char(m,'YYYY-MM'),'to',to_char(m,'YYYY-MM'),'before_minor',b::text,'after_minor',a::text);
    open:=true; pb:=b; pa:=a;
   end if;
  else
   if open then res:=res||jsonb_build_array(cur); end if; open:=false;
  end if;
  m:=(m+interval '1 month')::date;
 end loop;
 if open then cur:=jsonb_set(cur,'{to}','null'::jsonb); res:=res||jsonb_build_array(cur); end if;
 return res;
end $$;
-- Un caso: filas «antes» y las de la operación, como texto kind:mes:importe (importe vacío = nulo; mes relativo a W).
create function pg_temp.load(p_before text,p_op text) returns void language plpgsql as $$
declare w date:='2027-01-01'; x text; i integer:=0; p text[];
begin
 delete from tb; delete from ta;
 foreach x in array string_to_array(p_before,' ') loop
  i:=i+1; p:=string_to_array(x,':');
  insert into tb values(p[1],(w+make_interval(months=>p[2]::integer))::date,i,1,coalesce(p[4],'t')='t',nullif(p[3],'')::bigint);
 end loop;
 insert into ta select * from tb;
 foreach x in array string_to_array(p_op,' ') loop
  p:=string_to_array(x,':');
  insert into ta values(p[1],(w+make_interval(months=>p[2]::integer))::date,i+1,(select count(*)+1 from ta where seq=i+1),coalesce(p[4],'t')='t',nullif(p[3],'')::bigint);
 end loop;
end $$;
-- R8 (a)–(f), mes en curso W = 2027-01, julio = W+6.
create temp table cases(id text,before text,op text,expected jsonb);
insert into cases values
 ('a · vigente de $300.000 a $400.000 con un ajuste de julio a $300.000','standing:0:300000 adjustment:6:300000','standing:0:400000',
  '[{"from":"2027-01","to":"2027-06","before_minor":"300000","after_minor":"400000"},{"from":"2027-08","to":null,"before_minor":"300000","after_minor":"400000"}]'),
 ('b · dos ajustes contiguos con la misma cifra nueva: un tramo','standing:0:300000','adjustment:6:400000 adjustment:7:400000',
  '[{"from":"2027-07","to":"2027-08","before_minor":"300000","after_minor":"400000"}]'),
 ('c · el mismo cambio en otra operación: el mismo par','standing:0:300000 adjustment:6:400000','adjustment:7:400000',
  '[{"from":"2027-08","to":"2027-08","before_minor":"300000","after_minor":"400000"}]'),
 ('d · una vigente que solo cambia más allá del horizonte','standing:0:300000 adjustment:0:500000 adjustment:1:500000 adjustment:2:500000 adjustment:3:500000 adjustment:4:500000 adjustment:5:500000 adjustment:6:500000 adjustment:7:500000 adjustment:8:500000 adjustment:9:500000 adjustment:10:500000 adjustment:11:500000 adjustment:12:500000',
  'standing:0:400000','[{"from":"2028-02","to":null,"before_minor":"300000","after_minor":"400000"}]'),
 ('e · solo la base o un destino privado: lista vacía','standing:0:300000','standing:0:300000','[]'),
 ('f · $0 frente a «no indicó»: cambio','standing:0:0','standing:0:','[{"from":"2027-01","to":null,"before_minor":"0","after_minor":null}]'),
 ('g · una fila sin pareja rige su mes y no entrega importe','standing:0:300000','adjustment:2::f',
  '[{"from":"2027-03","to":"2027-03","before_minor":"300000","after_minor":null}]'),
 ('h · quitar un ajuste vuelve a la vigente','standing:0:300000 adjustment:4:100000','adjustment_cleared:4:',
  '[{"from":"2027-05","to":"2027-05","before_minor":"100000","after_minor":"300000"}]');
create temp table case_res(id text,twin jsonb,oracle jsonb,expected jsonb);
do $$
declare x record;
begin
 for x in select * from cases loop
  perform pg_temp.load(x.before,x.op);
  insert into case_res values(x.id,pg_temp.twin('2027-01-01'),pg_temp.oracle('2027-01-01'),x.expected);
 end loop;
end $$;
select is(r.twin,r.expected,'R8 '||r.id||' · el gemelo') from case_res r order by r.id;
select is(r.oracle,r.expected,'R8 '||r.id||' · el oráculo') from case_res r order by r.id;
-- Conjunto generado con semilla fija: 60 secuencias con meses consecutivos, huecos, empates, ajustes quitados, filas sin
-- pareja y el último tramo abierto. El gemelo y el oráculo dan lo mismo en todas.
create temp table gen_res(n integer,twin jsonb,oracle jsonb);
do $$
declare n integer; k integer; j integer; wm integer; kinds text[]:=array['standing','adjustment','adjustment','adjustment_cleared']; vals bigint[]:=array[null,0,100,200,300];
 kd text; mo integer; parts integer;
begin
 perform setseed(0.42);
 for n in 1..60 loop
  delete from tb; delete from ta;
  wm:=floor(random()*3)::integer; k:=1+floor(random()*7)::integer;
  for j in 1..k loop
   kd:=kinds[1+floor(random()*4)::integer];
   mo:=case when kd='standing' then floor(random()*(wm+1))::integer else floor(random()*14)::integer end;
   insert into tb values(kd,('2027-01-01'::date+make_interval(months=>mo))::date,j,1,random()>0.15,
    case when kd='adjustment_cleared' then null else vals[1+floor(random()*5)::integer] end);
  end loop;
  insert into ta select * from tb;
  parts:=1+floor(random()*2)::integer;
  if parts=2 then
   insert into ta values('adjustment_cleared',('2027-01-01'::date+make_interval(months=>wm))::date,k+1,1,true,null);
   insert into ta values('standing',('2027-01-01'::date+make_interval(months=>wm))::date,k+1,2,random()>0.15,vals[1+floor(random()*5)::integer]);
  else
   kd:=kinds[1+floor(random()*4)::integer];
   mo:=case when kd='standing' then wm else wm+floor(random()*13)::integer end;
   insert into ta values(kd,('2027-01-01'::date+make_interval(months=>mo))::date,k+1,1,random()>0.15,
    case when kd='adjustment_cleared' then null else vals[1+floor(random()*5)::integer] end);
  end if;
  insert into gen_res values(n,pg_temp.twin(('2027-01-01'::date+make_interval(months=>wm))::date),pg_temp.oracle(('2027-01-01'::date+make_interval(months=>wm))::date));
 end loop;
end $$;
select is((select count(*) from gen_res where twin is distinct from oracle),0::bigint,'gemelo · igual al oráculo en las 60 secuencias generadas');
select ok((select count(*) from gen_res where twin<>'[]'::jsonb)>=20,'gemelo · el conjunto generado tiene cambios de verdad');
select ok((select count(*) from gen_res where twin::text like '%"to": null%')>=5,'gemelo · y tramos abiertos');
select ok((select count(*) from gen_res where jsonb_array_length(twin)>=2)>=5,'gemelo · y varios tramos por operación');

-- =====================================================================================================================
-- El historial real: una entrada por operación, choice de R15, 34.20 y nada de Yo en Nosotros.
-- =====================================================================================================================
select tests.authenticate_as('a0080000-0000-4000-8000-0000000000e1');
select is(pg_temp.err(format($$select public.save_distribution_standing('55555555-0008-4000-8000-000000000001','me',null,%L,
 '{"base":{"mode":"own","amount_minor":"500000000"},"shared_figure_minor":"30000000"}')$$,(select m from c))),'ok','historial · Ana crea su Yo con cifra');
select is(pg_temp.err(format($$select public.save_distribution_adjustment('55555555-0008-4000-8000-000000000002','me',1,%L,%L,
 '{"base":{"mode":"inherit"},"shared_figure_minor":"30000000"}')$$,(select m from c),(select m from c))),'ok','historial · un ajuste del mes en curso con la misma cifra');
select is(pg_temp.err(format($$select public.save_distribution_adjustment('55555555-0008-4000-8000-000000000003','me',2,%L,%L,
 '{"base":{"mode":"inherit"},"shared_figure_minor":"30000000"}')$$,(select m from c),(select (m+interval '6 months')::date from c))),'ok','historial · un ajuste de julio a la misma cifra');
select is(pg_temp.err(format($$select public.save_distribution_standing('55555555-0008-4000-8000-000000000004','me',3,%L,
 '{"base":{"mode":"own","amount_minor":"500000000"},"shared_figure_minor":"40000000"}')$$,(select m from c))),'ok','historial · «Desde este mes» a $400.000');
select is(pg_temp.err(format($$select public.save_distribution_standing('55555555-0008-4000-8000-000000000005','us',null,%L,'{"allocations":[]}')$$,(select m from c))),'ok',
 'historial · Ana crea Nosotros');
create temp table me_h as select public.distribution_history('me') as j;
reset role;
select is((select jsonb_array_length(j->'entries') from me_h),4,'Yo · una entrada por operación (cuatro)');
select is((select jsonb_agg(e->'operation'->>'choice' order by e->>'recorded_at') from me_h,jsonb_array_elements(j->'entries') e),
 '["first_distribution","this_month_only","one_future_month","from_now_on"]'::jsonb,'Yo · choice con el vocabulario de R15 (M-5)');
select is((select jsonb_agg(jsonb_build_object('ref',r->'revision_ref','effect',r->'revision_effect') order by r->'revision_ref')
  from me_h,jsonb_array_elements(j->'entries') e,jsonb_array_elements(e->'operation'->'revisions') r where e->'operation'->>'choice'='from_now_on'),
 '[{"ref":1,"effect":"month_adjustment_removed"},{"ref":2,"effect":"distribution_set"}]'::jsonb,'Yo · «Desde este mes» con ajuste es una entrada con dos revisiones');
select is((select jsonb_agg(jsonb_build_object('b',e->'operation'->'version_before','a',e->'operation'->'version_after') order by e->>'recorded_at') from me_h,jsonb_array_elements(j->'entries') e),
 '[{"a":1,"b":null},{"a":2,"b":1},{"a":3,"b":2},{"a":4,"b":3}]'::jsonb,'Yo · con su versión');
select ok((select j::text from me_h) !~ '(from_this_month|only_this_month|future_adjustment|clear_adjustment|review_base|"seq"|"part"|"op")','Yo · ningún literal de op, seq ni part');
select is((select j->'next_cursor' from me_h),'null'::jsonb,'Yo · sin página siguiente');
-- Nosotros, visto por Bruno: su operación y los cambios de cifra de Ana con tramos, sin versión.
select tests.authenticate_as('b0080000-0000-4000-8000-0000000000e2');
create temp table us_h as select public.distribution_history('us') as j;
reset role;
select is((select jsonb_agg(jsonb_build_object('kind',e->>'kind','source',e->>'source','author',e->>'author') order by e->>'recorded_at') from us_h,jsonb_array_elements(j->'entries') e),
 '[{"kind":"figure_change","source":"partner","author":"partner"},{"kind":"figure_change","source":"partner","author":"partner"},{"kind":"operation","source":"us","author":"partner"}]'::jsonb,
 'Nosotros · la creación y «Desde este mes» de Ana son cambios; los ajustes que repiten la cifra no son entradas');
select is((select e->'segments' from us_h,jsonb_array_elements(j->'entries') e where e->>'kind'='figure_change' order by e->>'recorded_at' desc limit 1),
 jsonb_build_array(
  jsonb_build_object('from',(select to_char(m,'YYYY-MM') from c),'to',(select to_char(m+interval '5 months','YYYY-MM') from c),'before_minor','30000000','after_minor','40000000'),
  jsonb_build_object('from',(select to_char(m+interval '7 months','YYYY-MM') from c),'to',null,'before_minor','30000000','after_minor','40000000')),
 'Nosotros · R8 (a) por la escritura real: dos tramos, sin julio');
select ok((select bool_and(e->'operation' is null or e->'operation'='null'::jsonb) from us_h,jsonb_array_elements(j->'entries') e where e->>'kind'='figure_change'),
 'Nosotros · un cambio de cifra no lleva operación ni versión');
select is(substring((select j::text from us_h) from '.{0,80}(?:500000000|from_this_month|only_this_month|future_adjustment|"seq"|"part"|"base").{0,40}'),null,'Nosotros · nada de Yo: ni base ni op ni seq');
select ok((select j::text from us_h) !~ (select string_agg(r.id::text,'|') from juntia_data.distribution_revisions r join juntia_data.distributions d on d.id=r.distribution_id where d.owner_user_id=(select ana from c)),
 'Nosotros · ningún identificador de revisión de Yo');
-- 34.20 en el historial: una edición solo privada no añade entradas; un cambio de cifra añade una, sin subir la versión.
select tests.authenticate_as('a0080000-0000-4000-8000-0000000000e1');
select is(pg_temp.err(format($$select public.save_distribution_standing('55555555-0008-4000-8000-000000000006','me',4,%L,
 '{"base":{"mode":"own","amount_minor":"600000000"},"shared_figure_minor":"40000000"}')$$,(select m from c))),'ok','34.20 · Ana cambia solo su base');
reset role;
select tests.authenticate_as('b0080000-0000-4000-8000-0000000000e2');
select is(public.distribution_history('us'),(select j from us_h),'34.20 · el historial de Nosotros es idéntico, también newest');
reset role;
select tests.authenticate_as('a0080000-0000-4000-8000-0000000000e1');
select is(pg_temp.err(format($$select public.save_distribution_standing('55555555-0008-4000-8000-000000000007','me',5,%L,
 '{"base":{"mode":"own","amount_minor":"600000000"},"shared_figure_minor":"50000000"}')$$,(select m from c))),'ok','34.20 · Ana cambia su cifra');
reset role;
select tests.authenticate_as('b0080000-0000-4000-8000-0000000000e2');
create temp table us_h2 as select public.distribution_history('us') as j;
reset role;
select is((select jsonb_array_length(j->'entries') from us_h2),(select jsonb_array_length(j->'entries')+1 from us_h),'34.20 · una entrada más en Nosotros');
select is((select e->>'kind' from us_h2,jsonb_array_elements(j->'entries') e order by e->>'recorded_at' desc limit 1),'figure_change','34.20 · arriba, el cambio de cifra');
select is((select version from juntia_data.distributions where group_id='90080000-0000-4000-8000-0000000000e0'),1,'34.20 · la versión de Nosotros no subió');
select ok((select j->>'newest' from us_h2)<>(select j->>'newest' from us_h),'R7 · newest detecta lo nuevo sin la versión');

-- =====================================================================================================================
-- El cursor con empates (R7): una operación de Nosotros y un cambio de cifra con el mismo recorded_at.
-- =====================================================================================================================
create temp table t0 as select date_trunc('second',clock_timestamp()) as t;
select set_config('juntia.distribution_restore_load','on',true);
insert into juntia_data.distributions(id,group_id,created_by,updated_by) values('d0080000-0000-4000-8000-0000000000e9',(select g2 from c),(select eva from c),(select eva from c));
insert into juntia_data.distributions(id,owner_user_id,created_by,updated_by) values('d0080000-0000-4000-8000-0000000000e3',(select eva from c),(select eva from c),(select eva from c));
insert into juntia_data.distribution_revisions(id,distribution_id,seq,part,op,kind,written_month,recorded_at,month,base_mode,created_by) values
 ('e0080000-0000-4000-8000-000000000001','d0080000-0000-4000-8000-0000000000e9',1,1,'create','standing',(select m from c),(select t from t0),(select m from c),'none',(select eva from c)),
 ('e0080000-0000-4000-8000-000000000002','d0080000-0000-4000-8000-0000000000e3',1,1,'create','standing',(select m from c),(select t from t0),(select m from c),'none',(select eva from c)),
 ('e0080000-0000-4000-8000-000000000003','d0080000-0000-4000-8000-0000000000e9',2,1,'create','standing',(select m from c),(select t-interval '1 second' from t0),(select m from c),'none',(select eva from c));
insert into juntia_data.distribution_shared_figures(revision_id,user_id,group_id,kind,month,seq,part,recorded_at,amount_minor,changes_figure,written_on)
 values('e0080000-0000-4000-8000-000000000002',(select eva from c),(select g2 from c),'standing',(select m from c),1,1,(select t from t0),100,true,current_date);
select set_config('juntia.distribution_restore_load','off',true);
select tests.authenticate_as('c0080000-0000-4000-8000-0000000000e3');
create temp table p1 as select public.distribution_history('us',null,1) as j;
create temp table p2 as select public.distribution_history('us',(select j->>'next_cursor' from p1),1) as j;
create temp table p3 as select public.distribution_history('us',(select j->>'next_cursor' from p2),1) as j;
create temp table p4 as select public.distribution_history('us',(select j->>'next_cursor' from p3),1) as j;
create temp table q1 as select public.distribution_history('us',null,2) as j;
create temp table q2 as select public.distribution_history('us',(select j->>'next_cursor' from q1),2) as j;
reset role;
select is((select jsonb_build_array(p1.j->'entries'->0->>'kind',p2.j->'entries'->0->>'kind',p3.j->'entries'->0->>'kind') from p1,p2,p3),
 '["operation","figure_change","operation"]'::jsonb,'empate · corte entre los dos: la operación (rango 0) antes que el cambio, cada uno una vez');
select is((select (p1.j->'entries'->0->>'recorded_at')=(p2.j->'entries'->0->>'recorded_at') from p1,p2),true,'empate · los dos con el mismo recorded_at');
select is((select jsonb_array_length(j->'entries') from p4),0,'empate · y nada más después');
select is((select jsonb_array_length(j->'entries') from q1),2,'empate · corte justo después de los dos');
select is((select q2.j->'entries'->0->>'kind' from q2),'operation','empate · la página siguiente sigue con la anterior');
select is((select q1.j->'entries'->0->>'recorded_at' from q1),(select p1.j->'entries'->0->>'recorded_at' from p1),'empate · el mismo orden con otro tamaño de página');

-- =====================================================================================================================
-- La validación del cursor: un caso por regla, todos JT611 sin leer filas.
-- =====================================================================================================================
create temp table cur_bad(ctx text,d text,cur text,lim integer);
insert into cur_bad values
 ('us','texto de más de 512',repeat('A',516),20),
 ('us','base64 con relleno',pg_temp.b64('{"v":1,"k":[[1,0],[1,1],[1,2]]}')||'==',20),
 ('us','carácter fuera de base64url','abc+def/',20),
 ('us','no es JSON',pg_temp.b64('hola'),20),
 ('us','no es un objeto',pg_temp.b64('[1]'),20),
 ('us','una clave de más',pg_temp.b64('{"v":1,"k":[[1,0],[1,1],[1,2]],"x":1}'),20),
 ('us','sin v',pg_temp.b64('{"k":[[1,0],[1,1],[1,2]]}'),20),
 ('us','v = 2',pg_temp.b64('{"v":2,"k":[[1,0],[1,1],[1,2]]}'),20),
 ('us','v = 1.0',pg_temp.b64('{"v":1.0,"k":[[1,0],[1,1],[1,2]]}'),20),
 ('us','claves de menos',pg_temp.b64('{"v":1,"k":[[1,0],[1,1]]}'),20),
 ('us','claves de más',pg_temp.b64('{"v":1,"k":[[1,0],[1,1],[1,2],[1,0]]}'),20),
 ('us','una clave que no es lista',pg_temp.b64('{"v":1,"k":[1,[1,1],[1,2]]}'),20),
 ('us','una clave de tres',pg_temp.b64('{"v":1,"k":[[1,0,0],[1,1],[1,2]]}'),20),
 ('us','instante con decimales',pg_temp.b64('{"v":1,"k":[[1.5,0],[1,1],[1,2]]}'),20),
 ('us','instante como texto',pg_temp.b64('{"v":1,"k":[["1",0],[1,1],[1,2]]}'),20),
 ('us','instante nulo',pg_temp.b64('{"v":1,"k":[[null,0],[1,1],[1,2]]}'),20),
 ('us','instante negativo',pg_temp.b64('{"v":1,"k":[[-1,0],[1,1],[1,2]]}'),20),
 ('us','instante mayor que bigint',pg_temp.b64('{"v":1,"k":[[9223372036854775808,0],[1,1],[1,2]]}'),20),
 ('us','rango 3',pg_temp.b64('{"v":1,"k":[[1,3],[1,1],[1,2]]}'),20),
 ('us','rango nulo',pg_temp.b64('{"v":1,"k":[[1,null],[1,1],[1,2]]}'),20),
 ('me','rango 1 en me',pg_temp.b64('{"v":1,"k":[[1,1]]}'),20),
 ('me','cursor de us en me',pg_temp.b64('{"v":1,"k":[[1,0],[1,1],[1,2]]}'),20),
 ('us','cursor de me en us',pg_temp.b64('{"v":1,"k":[[1,0]]}'),20),
 ('us','p_limit 0',null,0),
 ('us','p_limit 51',null,51),
 ('us','p_limit nulo',null,null),
 ('ours','contexto inválido',null,20);
grant select on cur_bad to authenticated;
create temp table cur_res(d text,res text,reads bigint);
grant insert,select on cur_res to authenticated;
select tests.authenticate_as('b0080000-0000-4000-8000-0000000000e2');
do $$
declare x record; before bigint;
begin
 for x in select * from cur_bad loop
  before:=pg_temp.reads();
  insert into cur_res values(x.d,pg_temp.err(format('select public.distribution_history(%L,%s,%s)',x.ctx,coalesce(quote_literal(x.cur),'null'),coalesce(x.lim::text,'null'))),
   pg_temp.reads()-before);
 end loop;
end $$;
reset role;
select is(r.res,'JT611|distributionInvalidPayload|','cursor · '||r.d||' → JT611') from cur_res r order by r.d;
select is(r.reads,0::bigint,'cursor · '||r.d||' · sin leer filas') from cur_res r order by r.d;
select tests.authenticate_as('b0080000-0000-4000-8000-0000000000e2');
select is(pg_temp.err(format('select public.distribution_history(''us'',%L,20)',pg_temp.b64('{"v":1,"k":[[1,0],[1,1],[1,2]]}'))),'ok','cursor · uno bien formado se acepta');
select is(public.distribution_history('us',pg_temp.b64('{"v":1,"k":[[1,0],[1,1],[1,2]]}'),20)->'entries','[]'::jsonb,'cursor · anterior a todo: página vacía');
reset role;
select tests.authenticate_as('d0080000-0000-4000-8000-0000000000e4');
select is(pg_temp.err('select public.distribution_history(''me'')'),'ok','sin distribución de Yo · historial vacío sin error');
select is(public.distribution_history('me')->'entries','[]'::jsonb,'sin distribución de Yo · sin entradas');
reset role;

-- =====================================================================================================================
-- La proyección lee solo las filas que rigen (R10, punto 1; T018), y da lo mismo que sobre todas las filas. Hugo escribe
-- por las funciones public una secuencia con semilla fija (vigentes, ajustes que repiten o cambian la cifra, retiradas de
-- ajustes futuros), como las privadas de «muchas» en DS-9. Después, cada cambio de cifra que devuelve distribution_figures
-- (como Inés, con p_bounds) se compara con el oráculo sobre TODAS las filas de Hugo con seq < k y seq ≤ k, y los meses
-- de M a M + 12 con la regla de §3.2 sobre todas las filas.
-- =====================================================================================================================
select tests.create_user('a0080000-0000-4000-8000-0000000000e5','hugo.historia@seed.test');
select tests.create_user('b0080000-0000-4000-8000-0000000000e6','ines.historia@seed.test');
select tests.seed_couple('90080000-0000-4000-8000-0000000000ea','a0080000-0000-4000-8000-0000000000e5','b0080000-0000-4000-8000-0000000000e6');
create temp table eq_log(i integer,op text,res text);
grant insert,select on eq_log to authenticated;
select tests.authenticate_as('a0080000-0000-4000-8000-0000000000e5');
do $$
declare i integer; v integer:=null; r text; op text; mo integer; fig text; last text:='100'; figs text[]:=array['0','100','200','300'];
 m date:=(select m from c);
begin
 perform setseed(0.17);
 r:=pg_temp.err(format('select public.save_distribution_standing(%L,''me'',null,%L,%L)',md5('eq|0')::uuid::text,m,'{"base":{"mode":"none"},"shared_figure_minor":"100"}'));
 insert into eq_log values(0,'create',r); if r='ok' then v:=1; end if;
 for i in 1..40 loop
  op:=(array['standing','adjustment','adjustment','adjustment','clear'])[1+floor(random()*5)::integer];
  mo:=1+floor(random()*12)::integer;
  -- La mitad repite la última cifra escrita: filas que no cambian la cifra, como las privadas de «muchas».
  fig:=case when random()<0.5 then last when random()<0.15 then null else figs[1+floor(random()*4)::integer] end;
  if op='standing' then
   r:=pg_temp.err(format('select public.save_distribution_standing(%L,''me'',%s,%L,%L)',md5('eq|'||i)::uuid::text,v,m,
    jsonb_strip_nulls(jsonb_build_object('base',jsonb_build_object('mode','none'),'shared_figure_minor',fig))));
  elsif op='adjustment' then
   r:=pg_temp.err(format('select public.save_distribution_adjustment(%L,''me'',%s,%L,%L,%L)',md5('eq|'||i)::uuid::text,v,m,(m+make_interval(months=>mo))::date,
    jsonb_strip_nulls(jsonb_build_object('base',jsonb_build_object('mode','inherit'),'shared_figure_minor',fig))));
  else
   r:=pg_temp.err(format('select public.clear_distribution_adjustment(%L,''me'',%s,%L,%L)',md5('eq|'||i)::uuid::text,v,m,(m+make_interval(months=>mo))::date));
  end if;
  insert into eq_log values(i,op,r);
  if r='ok' then v:=v+1; if op<>'clear' then last:=fig; end if; end if;
 end loop;
end $$;
reset role;
select ok((select count(*) from eq_log where res='ok')>=30,'equivalencia · la secuencia de Hugo escribió al menos 30 operaciones');
select is((select string_agg(distinct res,' ; ') from eq_log where res<>'ok' and not (op='clear' and res like 'JT607|%')),null,
 'equivalencia · lo que no se escribió es una retirada sin ajuste que retirar');
-- La proyección, como Inés.
select tests.authenticate_as('b0080000-0000-4000-8000-0000000000e6');
create temp table eq_fig as select
 juntia_private.distribution_figures((select m from c),(select m from c),jsonb_build_array(jsonb_build_object('user_id','a0080000-0000-4000-8000-0000000000e5',
  'before_us',9223372036854775807,'before_rank',2,'own_rank',1)),50) as ch,
 juntia_private.distribution_figures((select m from c),(select (m+interval '12 months')::date from c)) as mo,
 -- Sin vigente para el mes (revalidación 4 de F-1): desde tres meses antes de la primera vigente de Hugo, la sonda de la
 -- vigente de cada mes busca con el centinela y no encuentra nada, igual que con la clave nula.
 juntia_private.distribution_figures((select (m-interval '3 months')::date from c),(select (m+interval '12 months')::date from c)) as mo_before;
reset role;
-- El oráculo sobre todas las filas.
create temp table eq_seqs as select f.seq,f.recorded_at from juntia_data.distribution_shared_figures f
 where f.user_id='a0080000-0000-4000-8000-0000000000e5' and f.changes_figure group by f.seq,f.recorded_at;
create temp table eq_exp(seq integer,segments jsonb);
do $$
declare k integer;
begin
 for k in select seq from eq_seqs order by seq loop
  delete from tb; delete from ta;
  insert into tb select f.kind,f.month,f.seq,f.part,coalesce(f.group_id='90080000-0000-4000-8000-0000000000ea',false),f.amount_minor
   from juntia_data.distribution_shared_figures f where f.user_id='a0080000-0000-4000-8000-0000000000e5' and f.seq<k;
  insert into ta select f.kind,f.month,f.seq,f.part,coalesce(f.group_id='90080000-0000-4000-8000-0000000000ea',false),f.amount_minor
   from juntia_data.distribution_shared_figures f where f.user_id='a0080000-0000-4000-8000-0000000000e5' and f.seq<=k;
  insert into eq_exp values(k,pg_temp.oracle((select m from c)));
 end loop;
end $$;
select ok((select count(*) from eq_seqs)>=10,'equivalencia · al menos diez cambios de cifra');
select ok((select count(*) from juntia_data.distribution_shared_figures where user_id='a0080000-0000-4000-8000-0000000000e5' and not changes_figure)>=10,
 'equivalencia · y al menos diez filas que no cambian la cifra');
select is((select count(*) from eq_exp where segments='[]'::jsonb),0::bigint,'equivalencia · changes_figure ⇔ el oráculo tiene tramos');
-- Sin vigente para el mes, en el recálculo: el primer cambio de Hugo es la creación, sin ninguna vigente con seq < k, así
-- que la sonda final de r_before busca con el centinela.
select is((select count(*) from juntia_data.distribution_shared_figures f where f.user_id='a0080000-0000-4000-8000-0000000000e5' and f.kind='standing'
  and f.seq<(select min(seq) from eq_seqs)),0::bigint,'sin vigente · el primer cambio de Hugo no tiene ninguna vigente anterior');
select is((select x->'segments' from eq_fig,jsonb_array_elements(ch->'changes') x order by x->>'recorded_at' asc limit 1),
 (select e.segments from eq_exp e where e.seq=(select min(seq) from eq_seqs)),
 'sin vigente · los tramos del primer cambio, iguales a los del oráculo');
select is((select jsonb_agg(x->'segments' order by x->>'recorded_at' desc) from eq_fig,jsonb_array_elements(ch->'changes') x),
 (select jsonb_agg(e.segments order by s.recorded_at desc) from eq_exp e join eq_seqs s using (seq)),
 'equivalencia · los tramos de cada cambio, iguales a los del oráculo sobre todas las filas');
delete from ta;
insert into ta select f.kind,f.month,f.seq,f.part,coalesce(f.group_id='90080000-0000-4000-8000-0000000000ea',false),f.amount_minor
 from juntia_data.distribution_shared_figures f where f.user_id='a0080000-0000-4000-8000-0000000000e5';
select is((select jsonb_agg(jsonb_build_array(x->>'month',x->>'amount_minor') order by x->>'month') from eq_fig,jsonb_array_elements(mo->'months') x
  where x->>'user_id'='a0080000-0000-4000-8000-0000000000e5'),
 (select jsonb_agg(jsonb_build_array(gs::date::text,pg_temp.proj('ta',gs::date)::text) order by gs) from c,
   generate_series(c.m::timestamp,(c.m+interval '12 months')::timestamp,interval '1 month') gs where pg_temp.proj('ta',gs::date) is not null),
 'equivalencia · los meses de M a M + 12, iguales a la regla sobre todas las filas');

select is((select count(*) from eq_fig,jsonb_array_elements(mo_before->'months') x
  where x->>'user_id'='a0080000-0000-4000-8000-0000000000e5' and (x->>'month')::date<(select m from c)),0::bigint,
 'sin vigente · ningún mes anterior a la primera vigente de Hugo sale de la proyección');
select is((select jsonb_agg(jsonb_build_array(x->>'month',x->>'amount_minor') order by x->>'month') from eq_fig,jsonb_array_elements(mo_before->'months') x
  where x->>'user_id'='a0080000-0000-4000-8000-0000000000e5'),
 (select jsonb_agg(jsonb_build_array(gs::date::text,pg_temp.proj('ta',gs::date)::text) order by gs) from c,
   generate_series((c.m-interval '3 months')::timestamp,(c.m+interval '12 months')::timestamp,interval '1 month') gs where pg_temp.proj('ta',gs::date) is not null),
 'sin vigente · de M − 3 a M + 12, igual a la regla sobre todas las filas (el oráculo no da importe sin vigente)');

select * from finish();
rollback;
