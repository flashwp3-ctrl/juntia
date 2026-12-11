-- 008 · Distribución mensual · pgTAP de las escrituras (PR A, T009). ADR-021 §2.3–§3.6, §6.1–§6.5; data-model §2–§7;
-- contracts/db-api.md («Escrituras», «La carga», «Errores»); research R5, R6, R8, R12; 34.14–34.22; D-A; F173-1, F173-3.
-- Ana y Bruno forman la pareja; Carla no tiene pareja. Todo por los envoltorios public como authenticated, con el reloj
-- real. Escrita en rojo antes de la migración. Termina en rollback.
begin;
select no_plan();
set local timezone to 'America/Bogota';

select tests.create_user('a0080000-0000-4000-8000-0000000000d1','ana.escribe@seed.test');
select tests.create_user('b0080000-0000-4000-8000-0000000000d2','bruno.escribe@seed.test');
select tests.create_user('c0080000-0000-4000-8000-0000000000d3','carla.escribe@seed.test');
select tests.seed_couple('90080000-0000-4000-8000-0000000000d0','a0080000-0000-4000-8000-0000000000d1','b0080000-0000-4000-8000-0000000000d2');

create temp table c as select juntia_private.month_bogota(clock_timestamp()) as m,
 'a0080000-0000-4000-8000-0000000000d1'::uuid as ana,'b0080000-0000-4000-8000-0000000000d2'::uuid as bruno,
 'c0080000-0000-4000-8000-0000000000d3'::uuid as carla,'90080000-0000-4000-8000-0000000000d0'::uuid as g;
-- Metas: dos privadas de Ana (una con fecha, una sin), una privada de Bruno, una compartida, una privada archivada.
insert into juntia_data.savings_goals(id,owner_user_id,group_id,name,goal_type,target_minor,target_month,created_by) values
 ('60080000-0000-4000-8000-0000000000d1',(select ana from c),null,'Viaje','travel',100000000,(select (m+interval '6 months')::date from c),(select ana from c)),
 ('60080000-0000-4000-8000-0000000000d2',(select ana from c),null,'Colchón','emergency',100000000,null,(select ana from c)),
 ('60080000-0000-4000-8000-0000000000d3',(select bruno from c),null,'Moto','vehicle',100000000,null,(select bruno from c)),
 ('60080000-0000-4000-8000-0000000000d4',null,(select g from c),'Casa','home',100000000,(select (m+interval '6 months')::date from c),(select ana from c)),
 ('60080000-0000-4000-8000-0000000000d5',(select ana from c),null,'Curso','education',100000000,(select (m+interval '6 months')::date from c),(select ana from c)),
 ('60080000-0000-4000-8000-0000000000d6',(select ana from c),null,'Bici','other',100000000,(select (m+interval '6 months')::date from c),(select ana from c));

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
grant execute on function pg_temp.err(text),pg_temp.call(text) to authenticated;
grant select on c to authenticated;
-- Lecturas de comprobación como dueño.
create temp view v_rev as select d.owner_user_id,d.group_id,r.* from juntia_data.distribution_revisions r join juntia_data.distributions d on d.id=r.distribution_id;
create temp view v_root as select * from juntia_data.distributions;
create temp view v_fig as select * from juntia_data.distribution_shared_figures;
create temp view v_ev as select * from juntia_data.audit_events where entity_type='distribution';
create temp view v_alloc as select r.owner_user_id,r.group_id,r.seq,r.part,a.* from juntia_data.distribution_allocations a join v_rev r on r.id=a.revision_id;
create temp view v_mark as select r.owner_user_id,r.group_id,r.seq,r.part,k.* from juntia_data.distribution_provision_marks k join v_rev r on r.id=k.revision_id;
grant select on v_rev,v_root,v_fig,v_ev,v_alloc,v_mark to authenticated;
-- La versión de una raíz y la revisión que rige un mes (la regla de §3.2), como dueño.
create function pg_temp.ver(p_owner uuid,p_group uuid) returns integer language sql stable
 return (select version from juntia_data.distributions where owner_user_id is not distinct from p_owner and group_id is not distinct from p_group);
create function pg_temp.rule(p_owner uuid,p_group uuid,p_month date) returns juntia_data.distribution_revisions language sql stable
 return (select r from juntia_data.distribution_revisions r where r.id=juntia_private.distribution_revision_at(
  (select id from juntia_data.distributions where owner_user_id is not distinct from p_owner and group_id is not distinct from p_group),p_month));
grant execute on function pg_temp.ver(uuid,uuid),pg_temp.rule(uuid,uuid,date) to authenticated;

-- Atajos para las cargas de la prueba.
create function pg_temp.std(p_key text,p_ctx text,p_ver integer,p_seen date,p_payload text) returns text language sql
 return pg_temp.err(format('select public.save_distribution_standing(%L,%L,%s,%L,%L::jsonb)',p_key,p_ctx,coalesce(p_ver::text,'null'),p_seen,p_payload));
create function pg_temp.adj(p_key text,p_ctx text,p_ver integer,p_seen date,p_month date,p_payload text) returns text language sql
 return pg_temp.err(format('select public.save_distribution_adjustment(%L,%L,%s,%L,%L,%L::jsonb)',p_key,p_ctx,coalesce(p_ver::text,'null'),p_seen,p_month,p_payload));
create function pg_temp.clr(p_key text,p_ctx text,p_ver integer,p_seen date,p_month date) returns text language sql
 return pg_temp.err(format('select public.clear_distribution_adjustment(%L,%L,%s,%L,%L)',p_key,p_ctx,coalesce(p_ver::text,'null'),p_seen,p_month));
create function pg_temp.rev_std(p_key text,p_ctx text,p_ver integer,p_seen date,p_review date) returns text language sql
 return pg_temp.err(format('select public.save_distribution_standing(%L,%L,%s,%L,null,true,%s)',p_key,p_ctx,coalesce(p_ver::text,'null'),p_seen,coalesce(quote_literal(p_review),'null')));
create function pg_temp.rev_adj(p_key text,p_ctx text,p_ver integer,p_seen date,p_month date) returns text language sql
 return pg_temp.err(format('select public.save_distribution_adjustment(%L,%L,%s,%L,%L,null,true)',p_key,p_ctx,coalesce(p_ver::text,'null'),p_seen,p_month));
grant execute on function pg_temp.std(text,text,integer,date,text),pg_temp.adj(text,text,integer,date,date,text),pg_temp.clr(text,text,integer,date,date),
 pg_temp.rev_std(text,text,integer,date,date),pg_temp.rev_adj(text,text,integer,date,date) to authenticated;

-- =====================================================================================================================
-- Crear (34.17), idempotencia y versión (ADR-021 §6.2, §6.3).
-- =====================================================================================================================
select tests.authenticate_as('a0080000-0000-4000-8000-0000000000d1');
select is(pg_temp.std('11111111-0008-4000-8000-000000000001','me',null,(select m from c),
 '{"base":{"mode":"own","amount_minor":"500000000"},"allocations":[{"destination":"day_to_day","amount_minor":"200000000"}],"shared_figure_minor":"30000000"}'),'ok',
 'crear · Ana crea su distribución de Yo');
reset role;
select is((select jsonb_build_object('op',op,'kind',kind,'seq',seq,'part',part,'month',month,'written_month',written_month,'base',base_mode)
 from v_rev where owner_user_id=(select ana from c)),
 jsonb_build_object('op','create','kind','standing','seq',1,'part',1,'month',(select m from c),'written_month',(select m from c),'base','own'),
 'crear · una standing del mes en curso, seq 1 (34.17)');
select is(pg_temp.ver((select ana from c),null),1,'crear · versión 1');
select is((select base_written_on from v_rev where owner_user_id=(select ana from c)),(clock_timestamp() at time zone 'America/Bogota')::date,'crear · la fecha de la base es la de hoy en Bogotá');
select is((select jsonb_build_object('group',group_id,'amount',amount_minor,'changes',changes_figure,'kind',kind,'seq',seq) from v_fig where user_id=(select ana from c)),
 jsonb_build_object('group',(select g from c),'amount',30000000,'changes',true,'kind','standing','seq',1),'crear · la cifra de lo común con la pareja activa, y cambia la cifra');
select is((select count(*) from v_ev where entity_id=(select id from v_root where owner_user_id=(select ana from c))),1::bigint,'auditoría · un evento por operación');
select is((select jsonb_build_object('action',action,'keys',(select jsonb_agg(k order by k) from jsonb_object_keys("after") k),'visible',visible_to_user_id,'op',"after"->>'op','version',"after"->'version')
 from v_ev where entity_id=(select id from v_root where owner_user_id=(select ana from c))),
 jsonb_build_object('action','create','keys',jsonb_build_array('month','op','revision_ids','version'),'visible',(select ana from c),'op','create','version',1),
 'auditoría · create, after solo con revision_ids, op, month y version, visible para la dueña (data-model §6)');

select tests.authenticate_as('a0080000-0000-4000-8000-0000000000d1');
select is((select pg_temp.call(format($$select public.save_distribution_standing('11111111-0008-4000-8000-000000000001','me',null,%L,
 '{"base":{"mode":"own","amount_minor":"500000000"},"allocations":[{"destination":"day_to_day","amount_minor":"200000000"}],"shared_figure_minor":"30000000"}')$$,(select m from c)))->>'status'),
 'completed','idempotencia · misma clave y misma carga → completed, sin escribir');
select is(pg_temp.ver((select ana from c),null),1,'idempotencia · la versión no sube');
select is(split_part(pg_temp.std('11111111-0008-4000-8000-000000000001','me',null,(select m from c),'{"base":{"mode":"none"}}'),'|',1),'JT008','idempotencia · misma clave, otra carga → reutilización de clave');
select is(pg_temp.std('11111111-0008-4000-8000-000000000002','me',null,(select m from c),'{"base":{"mode":"none"}}'),'JT601|distributionVersionConflict|1',
 'versión · crear cuando ya existe → JT601 con la versión actual');
select is(pg_temp.std('11111111-0008-4000-8000-000000000003','me',7,(select m from c),'{"base":{"mode":"none"}}'),'JT601|distributionVersionConflict|1',
 'versión · versión vieja → JT601 con la versión actual en el detalle');
select is(pg_temp.std('11111111-0008-4000-8000-000000000004','me',1,(select (m+interval '1 month')::date from c),'{"base":{"mode":"none"}}'),'JT602|distributionMonthChanged|',
 'mes visto · distinto del de referencia → JT602');
select is(pg_temp.adj('11111111-0008-4000-8000-000000000005','me',1,(select m from c),(select (m-interval '1 month')::date from c),'{"base":{"mode":"inherit"}}'),'JT603|distributionPastMonth|',
 'mes pasado · JT603');
select is(pg_temp.adj('11111111-0008-4000-8000-000000000006','me',1,(select m from c),(select (m+interval '13 months')::date from c),'{"base":{"mode":"inherit"}}'),
 'JT604|distributionBeyondHorizon|'||(select (m+interval '12 months')::date from c),'horizonte · M+13 → JT604 con el último mes');
select is(pg_temp.adj('11111111-0008-4000-8000-000000000007','me',1,(select m from c),(select (m+interval '12 months')::date from c),'{"base":{"mode":"inherit"}}'),'ok',
 'horizonte · M+12 se acepta');
reset role;
select is(pg_temp.ver((select ana from c),null),2,'horizonte · el ajuste de M+12 sube la versión');

-- Carla, sin distribución: un ajuste → JT606; Nosotros sin pareja → JT105 (lock_active_couple, M-6).
select tests.authenticate_as('c0080000-0000-4000-8000-0000000000d3');
select is(pg_temp.adj('11111111-0008-4000-8000-000000000010','me',null,(select m from c),(select m from c),'{"base":{"mode":"inherit"}}'),'JT606|distributionMissing|',
 'ajuste · sin vigente → JT606 (34.17)');
select is(pg_temp.clr('11111111-0008-4000-8000-000000000011','me',null,(select m from c),(select (m+interval '1 month')::date from c)),'JT606|distributionMissing|',
 'quitar ajuste · sin distribución → JT606');
select is(split_part(pg_temp.std('11111111-0008-4000-8000-000000000012','us',null,(select m from c),'{"base":{"mode":"none"}}'),'|',1),'JT105','Nosotros · sin pareja activa → JT105');
select is(pg_temp.std('11111111-0008-4000-8000-000000000013','me',null,(select m from c),'{"base":{"mode":"none"},"shared_figure_minor":"100"}'),'JT608|distributionSharedFigureWithoutCouple|',
 'cifra · sin pareja → JT608 (34.19)');
select is(pg_temp.std('11111111-0008-4000-8000-000000000014','me',null,(select m from c),'{"base":{"mode":"none"},"shared_figure_minor":null}'),'ok',
 'cifra · sin pareja y nula → se guarda');
reset role;
select is((select jsonb_build_object('group',group_id,'amount',amount_minor,'changes',changes_figure) from v_fig where user_id=(select carla from c)),
 jsonb_build_object('group',null,'amount',null,'changes',false),'cifra · sin pareja, fila con group_id e importe nulos y sin cambio');

-- =====================================================================================================================
-- «Solo este mes», «Desde este mes», ajuste futuro, ajuste con base propia, «Quitar ajuste» (34.14, 34.15; FR-012).
-- =====================================================================================================================
select tests.authenticate_as('a0080000-0000-4000-8000-0000000000d1');
select is(pg_temp.adj('11111111-0008-4000-8000-000000000020','me',2,(select m from c),(select m from c),
 '{"base":{"mode":"inherit"},"allocations":[{"destination":"commitments","amount_minor":"100000000"}],"shared_figure_minor":"30000000"}'),'ok','solo este mes · un ajuste del mes en curso');
reset role;
select is((select op||'/'||kind from v_rev where owner_user_id=(select ana from c) and seq=3),'only_this_month/adjustment','solo este mes · op only_this_month');
select is((pg_temp.rule((select ana from c),null,(select m from c))).seq,3,'solo este mes · rige el mes en curso');
select is((pg_temp.rule((select ana from c),null,(select (m+interval '1 month')::date from c))).seq,1,'solo este mes · el mes siguiente vuelve a la vigente');
select is((select changes_figure from v_fig where user_id=(select ana from c) and seq=3),false,'changes_figure · un ajuste que no cambia la cifra');

select tests.authenticate_as('a0080000-0000-4000-8000-0000000000d1');
select is(pg_temp.call(format($$select public.save_distribution_standing('11111111-0008-4000-8000-000000000021','me',3,%L,
 '{"base":{"mode":"own","amount_minor":"500000000"},"allocations":[{"destination":"day_to_day","amount_minor":"250000000"}],"shared_figure_minor":"30000000"}')$$,
 (select m from c)))->>'version','4','desde este mes · una sola versión nueva');
reset role;
select is((select jsonb_agg(jsonb_build_object('part',part,'kind',kind,'op',op) order by part) from v_rev where owner_user_id=(select ana from c) and seq=4),
 '[{"part":1,"kind":"adjustment_cleared","op":"from_this_month"},{"part":2,"kind":"standing","op":"from_this_month"}]'::jsonb,
 'desde este mes · con un ajuste que rige: adjustment_cleared (part 1) y standing (part 2)');
select is((select count(distinct recorded_at) from v_rev where owner_user_id=(select ana from c) and seq=4),1::bigint,'desde este mes · el mismo recorded_at en las dos revisiones');
select is((select count(*) from v_ev where entity_id=(select id from v_root where owner_user_id=(select ana from c)) and "after"->>'op'='from_this_month'),1::bigint,
 'desde este mes · un evento de auditoría (update)');
select is((select action||'/'||jsonb_array_length("after"->'revision_ids') from v_ev where "after"->>'op'='from_this_month' and entity_id=(select id from v_root where owner_user_id=(select ana from c))),
 'update/2','desde este mes · update con las dos revisiones');
select is((select base_written_on from v_rev where owner_user_id=(select ana from c) and seq=4 and part=2),
 (select base_written_on from v_rev where owner_user_id=(select ana from c) and seq=1),'base · el mismo importe conserva la fecha (ADR-021 §3.6)');
select is((pg_temp.rule((select ana from c),null,(select m from c))).seq,4,'desde este mes · la vigente nueva rige el mes en curso');
select is((pg_temp.rule((select ana from c),null,(select (m+interval '12 months')::date from c))).seq,2,'desde este mes · los ajustes futuros se conservan (FR-053)');

select tests.authenticate_as('a0080000-0000-4000-8000-0000000000d1');
select is(pg_temp.std('11111111-0008-4000-8000-000000000022','me',4,(select m from c),
 '{"base":{"mode":"own","amount_minor":"500000000"},"allocations":[{"destination":"day_to_day","amount_minor":"250000000"}],"shared_figure_minor":"30000000"}'),'ok',
 'desde este mes · sin ajuste que rija: una sola revisión');
reset role;
select is((select count(*) from v_rev where owner_user_id=(select ana from c) and seq=5),1::bigint,'desde este mes · sin ajuste, solo la standing (part 1)');

-- Ajuste futuro con base propia (FR-012, C-1): rige solo ese mes; el siguiente vuelve a la base vigente.
select tests.authenticate_as('a0080000-0000-4000-8000-0000000000d1');
select is(pg_temp.adj('11111111-0008-4000-8000-000000000023','me',5,(select m from c),(select (m+interval '3 months')::date from c),
 '{"base":{"mode":"own","amount_minor":"700000000"},"allocations":[{"destination":"day_to_day","amount_minor":"300000000"}],"shared_figure_minor":"30000000"}'),'ok',
 'ajuste futuro · con base propia');
reset role;
select is((select op||'/'||base_mode||'/'||base_minor from v_rev where owner_user_id=(select ana from c) and seq=6),'future_adjustment/own/700000000','ajuste futuro · op future_adjustment');
select is((pg_temp.rule((select ana from c),null,(select (m+interval '3 months')::date from c))).base_minor,700000000::bigint,'ajuste con base propia · rige su mes');
select is((pg_temp.rule((select ana from c),null,(select (m+interval '4 months')::date from c))).base_minor,500000000::bigint,'ajuste con base propia · el mes siguiente vuelve a la base vigente');
select is((select string_agg(distinct action,',') from v_ev where "after"->>'op'='future_adjustment' and entity_id=(select id from v_root where owner_user_id=(select ana from c))),'adjust','auditoría · un ajuste es adjust');

-- Quitar ajuste (34.15).
select tests.authenticate_as('a0080000-0000-4000-8000-0000000000d1');
select is(pg_temp.clr('11111111-0008-4000-8000-000000000024','me',6,(select m from c),(select (m+interval '2 months')::date from c)),'JT607|distributionNoAdjustmentToClear|',
 'quitar ajuste · sin ajuste que rija → JT607');
select is(pg_temp.clr('11111111-0008-4000-8000-000000000025','me',6,(select m from c),(select (m+interval '3 months')::date from c)),'ok','quitar ajuste · un ajuste futuro');
reset role;
select is((select op||'/'||kind||'/'||base_mode from v_rev where owner_user_id=(select ana from c) and seq=7),'clear_adjustment/adjustment_cleared/none','quitar ajuste · una adjustment_cleared');
select is((pg_temp.rule((select ana from c),null,(select (m+interval '3 months')::date from c))).kind,'standing','quitar ajuste · el mes vuelve a la vigente (regla 2 de §3.2)');
select is((select count(*) from v_alloc where owner_user_id=(select ana from c) and seq=7),0::bigint,'quitar ajuste · sin asignaciones');
select is((select action from v_ev where "after"->>'op'='clear_adjustment' and entity_id=(select id from v_root where owner_user_id=(select ana from c))),'adjust','auditoría · quitar ajuste es adjust');
select tests.authenticate_as('a0080000-0000-4000-8000-0000000000d1');
select is(pg_temp.clr('11111111-0008-4000-8000-000000000026','me',7,(select m from c),(select m from c)),'JT611|distributionInvalidPayload|','quitar ajuste · el mes en curso no se quita: JT611');
reset role;

-- =====================================================================================================================
-- La carga inválida (contracts/db-api.md, «La carga»; F173-1; R4): JT611 sin escribir.
-- =====================================================================================================================
select tests.authenticate_as('a0080000-0000-4000-8000-0000000000d1');
select is(split_part(pg_temp.std(gen_random_uuid()::text,'me',7,(select m from c),x.p),'|',1),'JT611','carga · '||x.d)
 from (values
  ('{"base":{"mode":"none"},"allocations":[{"destination":"day_to_day","amount_minor":"100"},{"destination":"day_to_day","amount_minor":"200"}]}','destino duplicado'),
  ('{"base":{"mode":"none"},"allocations":[{"destination":"goal","goal_id":"60080000-0000-4000-8000-0000000000d1","amount_minor":"100"},{"destination":"goal","goal_id":"60080000-0000-4000-8000-0000000000d1","amount_minor":"100"}]}','meta duplicada'),
  ('{"base":{"mode":"none"},"allocations":[{"destination":"savings","amount_minor":"100"}]}','destino desconocido'),
  ('{"base":{"mode":"none"},"allocations":[{"destination":"other","label":"   ","amount_minor":"100"}]}','label vacío tras btrim'),
  ('{"base":{"mode":"none"},"allocations":[{"destination":"other","label":"WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW","amount_minor":"100"}]}','label de 41'),
  ('{"base":{"mode":"none"},"allocations":[{"destination":"day_to_day","amount_minor":"150"}]}','importe no múltiplo de 100'),
  ('{"base":{"mode":"none"},"allocations":[{"destination":"day_to_day","amount_minor":"100000000000"}]}','importe por encima del tope'),
  ('{"base":{"mode":"none"},"allocations":[{"destination":"day_to_day","amount_minor":100}]}','importe que no es texto'),
  ('{"base":{"mode":"none"},"allocations":[{"destination":"day_to_day","amount_minor":"-100"}]}','importe negativo'),
  ('{"base":{"mode":"none"},"allocations":[{"destination":"day_to_day"}]}','importe ausente'),
  ('{"base":{"mode":"none"},"allocations":[{"destination":"goal","goal_id":"no-es-uuid","amount_minor":"100"}]}','goal_id que no es UUID'),
  ('{"base":{"mode":"none"},"allocations":[{"destination":"day_to_day","label":"x","amount_minor":"100"}]}','label fuera de other'),
  ('{"base":{"mode":"none"},"provision_goal_ids":["60080000-0000-4000-8000-0000000000d1","60080000-0000-4000-8000-0000000000d1"]}','marca duplicada'),
  ('{"base":{"mode":"none"},"extra":1}','clave desconocida'),
  ('{"base":{"mode":"inherit"}}','Yo standing inherit'),
  ('{"base":{"mode":"own"}}','own sin importe'),
  ('{"base":{"mode":"none","amount_minor":"100"}}','none con importe'),
  ('{"allocations":[]}','Yo sin base'),
  ('{"base":{"mode":"none"},"shared_figure_minor":"150"}','cifra no múltiplo de 100'),
  ('{"base":{"mode":"none"},"shared_figure_minor":"100000000000"}','cifra por encima del tope (N-4)'),
  ('[]','carga que no es objeto')) x(p,d);
select is(split_part(pg_temp.adj(gen_random_uuid()::text,'me',7,(select m from c),(select (m+interval '1 month')::date from c),'{"base":{"mode":"none"}}'),'|',1),'JT611',
 'carga · Yo ajuste none (34.16)');
select is(split_part(pg_temp.adj(gen_random_uuid()::text,'me',7,(select m from c),(select (m+interval '1 month')::date from c),'{"base":{"mode":"inherit","amount_minor":"100"}}'),'|',1),'JT611',
 'carga · inherit con importe');
reset role;
select is(pg_temp.ver((select ana from c),null),7,'carga · ninguna carga inválida escribió');

-- =====================================================================================================================
-- Metas (ADR-021 §2.4; 34.18; N-5; D-A).
-- =====================================================================================================================
select tests.authenticate_as('a0080000-0000-4000-8000-0000000000d1');
select is(pg_temp.std(gen_random_uuid()::text,'me',7,(select m from c),'{"base":{"mode":"none"},"allocations":[{"destination":"goal","goal_id":"60080000-0000-4000-8000-0000000000d3","amount_minor":"100"}]}'),
 'JT610|distributionGoalOutOfContext|','metas · una meta de otra persona → JT610');
select is(pg_temp.std(gen_random_uuid()::text,'me',7,(select m from c),'{"base":{"mode":"none"},"allocations":[{"destination":"goal","goal_id":"60080000-0000-4000-8000-0000000000ff","amount_minor":"100"}]}'),
 'JT610|distributionGoalOutOfContext|','metas · una meta inexistente → el mismo JT610, mismo mensaje y sin detalle (N-5)');
select is(pg_temp.std(gen_random_uuid()::text,'me',7,(select m from c),'{"base":{"mode":"none"},"allocations":[{"destination":"goal","goal_id":"60080000-0000-4000-8000-0000000000d4","amount_minor":"100"}]}'),
 'JT610|distributionGoalOutOfContext|','metas · una meta compartida en Yo → JT610');
select is(pg_temp.std(gen_random_uuid()::text,'me',7,(select m from c),'{"base":{"mode":"none"},"provision_goal_ids":["60080000-0000-4000-8000-0000000000d2"]}'),
 'JT611|distributionInvalidPayload|provisionNeedsDate','provisión · una marca nueva sobre una meta sin fecha → JT611 provisionNeedsDate (FR-032)');
-- Asigna y marca dos metas activas con fecha (Curso y Bici).
select is(pg_temp.std('11111111-0008-4000-8000-000000000030','me',7,(select m from c),
 '{"base":{"mode":"own","amount_minor":"500000000"},"allocations":[{"destination":"goal","goal_id":"60080000-0000-4000-8000-0000000000d5","amount_minor":"1000000"}],"provision_goal_ids":["60080000-0000-4000-8000-0000000000d6"],"shared_figure_minor":"30000000"}'),
 'ok','metas · asignación y marca (sin asignación, FR-032a) sobre metas activas');
reset role;
-- Curso se archiva y Bici pierde la fecha, fuera de la distribución.
update juntia_data.savings_goals set status='archived',archived_at=clock_timestamp(),version=version+1 where id='60080000-0000-4000-8000-0000000000d5';
update juntia_data.savings_goals set target_month=null where id='60080000-0000-4000-8000-0000000000d6';
update juntia_data.savings_goals set status='completed',completed_at=clock_timestamp(),version=version+1 where id='60080000-0000-4000-8000-0000000000d1';
select tests.authenticate_as('a0080000-0000-4000-8000-0000000000d1');
select is(pg_temp.std(gen_random_uuid()::text,'me',8,(select m from c),
 '{"base":{"mode":"own","amount_minor":"500000000"},"allocations":[{"destination":"goal","goal_id":"60080000-0000-4000-8000-0000000000d1","amount_minor":"100"}]}'),
 'JT609|distributionGoalInactive|','metas · una asignación nueva a una meta lograda → JT609 (34.18)');
select is(pg_temp.std('11111111-0008-4000-8000-000000000031','me',8,(select m from c),
 '{"base":{"mode":"own","amount_minor":"500000000"},"allocations":[{"destination":"goal","goal_id":"60080000-0000-4000-8000-0000000000d5","amount_minor":"2000000"}],"provision_goal_ids":["60080000-0000-4000-8000-0000000000d6"],"shared_figure_minor":"30000000"}'),
 'ok','metas · la asignación conservada a una meta archivada, con otro importe, y la marca conservada sobre una meta sin fecha (D-A)');
select is(pg_temp.std('11111111-0008-4000-8000-000000000032','me',9,(select m from c),
 '{"base":{"mode":"own","amount_minor":"500000000"},"shared_figure_minor":"30000000"}'),'ok','metas · se quitan la asignación y la marca');
select is(pg_temp.std(gen_random_uuid()::text,'me',10,(select m from c),
 '{"base":{"mode":"own","amount_minor":"500000000"},"allocations":[{"destination":"goal","goal_id":"60080000-0000-4000-8000-0000000000d5","amount_minor":"2000000"}],"shared_figure_minor":"30000000"}'),
 'JT609|distributionGoalInactive|','metas · quitada y vuelta a añadir en otra operación → nueva → JT609');
select is(pg_temp.std(gen_random_uuid()::text,'me',10,(select m from c),
 '{"base":{"mode":"own","amount_minor":"500000000"},"provision_goal_ids":["60080000-0000-4000-8000-0000000000d6"],"shared_figure_minor":"30000000"}'),
 'JT611|distributionInvalidPayload|provisionNeedsDate','provisión · quitada y vuelta a poner sobre una meta sin fecha → JT611 (D-A)');
reset role;
select is(pg_temp.ver((select ana from c),null),10,'metas · los rechazos no escribieron');

-- =====================================================================================================================
-- Revisar la base (research R12; F173-3). Bruno: vigente con base propia, ajuste inherit en M+2, ajuste own en M+3.
-- =====================================================================================================================
select tests.authenticate_as('b0080000-0000-4000-8000-0000000000d2');
select is(pg_temp.std('22222222-0008-4000-8000-000000000001','me',null,(select m from c),'{"base":{"mode":"own","amount_minor":"400000000"}}'),'ok','revisar · Bruno crea');
select is(pg_temp.adj('22222222-0008-4000-8000-000000000002','me',1,(select m from c),(select (m+interval '2 months')::date from c),'{"base":{"mode":"inherit"}}'),'ok','revisar · ajuste inherit en M+2');
select is(pg_temp.adj('22222222-0008-4000-8000-000000000003','me',2,(select m from c),(select (m+interval '3 months')::date from c),'{"base":{"mode":"own","amount_minor":"450000000"}}'),'ok','revisar · ajuste own en M+3');
select is(pg_temp.rev_std('22222222-0008-4000-8000-000000000004','me',3,(select m from c),(select (m+interval '3 months')::date from c)),'JT613|distributionReviewScopeMismatch|',
 'revisar · la vigente con p_review_month en un mes con base propia → JT613');
select is(pg_temp.rev_adj('22222222-0008-4000-8000-000000000005','me',3,(select m from c),(select (m+interval '2 months')::date from c)),'JT613|distributionReviewScopeMismatch|',
 'revisar · un ajuste que hereda → JT613');
select is(split_part(pg_temp.err(format($$select public.save_distribution_standing(gen_random_uuid()::text,'me',3,%L,null,true,null)$$,(select m from c))),'|',1),'JT611',
 'revisar · la vigente sin p_review_month → JT611');
select is(split_part(pg_temp.rev_std(gen_random_uuid()::text,'me',3,(select m from c),(select (m-interval '1 month')::date from c)),'|',1),'JT603','revisar · p_review_month pasado → JT603');
select is(split_part(pg_temp.rev_std(gen_random_uuid()::text,'me',3,(select m from c),(select (m+interval '13 months')::date from c)),'|',1),'JT604','revisar · p_review_month más allá → JT604');
select is(split_part(pg_temp.err(format($$select public.save_distribution_standing(gen_random_uuid()::text,'me',3,%L,'{"base":{"mode":"none"}}',false,%L)$$,(select m from c),(select m from c))),'|',1),'JT611',
 'revisar · p_review_month sin la marca → JT611');
select is(pg_temp.rev_std('22222222-0008-4000-8000-000000000006','me',3,(select m from c),(select (m+interval '2 months')::date from c)),'ok',
 'revisar · la vigente con p_review_month en un mes que hereda → aceptada');
select is(split_part(pg_temp.rev_std('22222222-0008-4000-8000-000000000006','me',3,(select m from c),(select (m+interval '5 months')::date from c)),'|',1),'JT008',
 'revisar · misma clave con otro mes objetivo → reutilización de clave');
select is(pg_temp.rev_adj('22222222-0008-4000-8000-000000000007','me',4,(select m from c),(select (m+interval '3 months')::date from c)),'ok',
 'revisar · el ajuste con base propia de M+3 → aceptado');
select is(pg_temp.rev_std('22222222-0008-4000-8000-000000000008','me',5,(select m from c),(select (m+interval '7 months')::date from c)),'ok','revisar · un mes sin ajuste → aceptada');
reset role;
select is((select jsonb_agg(jsonb_build_object('seq',seq,'op',op,'kind',kind,'month',month,'base',base_minor) order by seq) from v_rev where owner_user_id=(select bruno from c) and seq in (4,5,6)),
 jsonb_build_array(jsonb_build_object('seq',4,'op','review_base','kind','standing','month',(select m from c),'base',400000000),
  jsonb_build_object('seq',5,'op','review_base','kind','adjustment','month',(select (m+interval '3 months')::date from c),'base',450000000),
  jsonb_build_object('seq',6,'op','review_base','kind','standing','month',(select m from c),'base',400000000)),
 'revisar · el mismo alcance y el mismo contenido, sin adjustment_cleared');
select is((select count(*) from v_rev where owner_user_id=(select bruno from c) and op='review_base' and base_written_on<>(clock_timestamp() at time zone 'America/Bogota')::date),0::bigint,
 'revisar · la fecha nueva es la de hoy');
select is((select jsonb_agg(action order by "after"->>'version') from v_ev where "after"->>'op'='review_base' and entity_id=(select id from v_root where owner_user_id=(select bruno from c))),
 '["update","adjust","update"]'::jsonb,'auditoría · revisar la vigente es update; revisar un ajuste, adjust');
select is((select bool_or(changes_figure) from v_fig where user_id=(select bruno from c) and seq>=4),false,'revisar · changes_figure falso (R12)');
-- Bruno no tiene base: Carla revisa su vigente sin base → JT613.
select tests.authenticate_as('c0080000-0000-4000-8000-0000000000d3');
select is(pg_temp.rev_std(gen_random_uuid()::text,'me',1,(select m from c),(select m from c)),'JT613|distributionReviewScopeMismatch|','revisar · una vigente sin base → JT613');
reset role;

-- =====================================================================================================================
-- Nosotros: crear, la base siempre none, metas compartidas; y Yo frente a Nosotros (34.20; F174-2).
-- =====================================================================================================================
select tests.authenticate_as('a0080000-0000-4000-8000-0000000000d1');
select is(split_part(pg_temp.std(gen_random_uuid()::text,'us',null,(select m from c),'{"base":{"mode":"own","amount_minor":"100"}}'),'|',1),'JT611','Nosotros · base own → JT611 (FR-010)');
select is(split_part(pg_temp.std(gen_random_uuid()::text,'us',null,(select m from c),'{"shared_figure_minor":"100"}'),'|',1),'JT611','Nosotros · sin cifra de lo común (FR-030)');
select is(pg_temp.std(gen_random_uuid()::text,'us',null,(select m from c),'{"allocations":[{"destination":"goal","goal_id":"60080000-0000-4000-8000-0000000000d1","amount_minor":"100"}]}'),
 'JT610|distributionGoalOutOfContext|','Nosotros · una meta privada → JT610');
select is(pg_temp.std('33333333-0008-4000-8000-000000000001','us',null,(select m from c),
 '{"allocations":[{"destination":"day_to_day","amount_minor":"300000000"},{"destination":"goal","goal_id":"60080000-0000-4000-8000-0000000000d4","amount_minor":"10000000"}],"provision_goal_ids":["60080000-0000-4000-8000-0000000000d4"]}'),
 'ok','Nosotros · Ana crea la de la pareja, sin base y con la meta compartida como provisión');
select is(pg_temp.rev_std(gen_random_uuid()::text,'us',1,(select m from c),(select m from c)),'JT613|distributionReviewScopeMismatch|','Nosotros · revisar la base → JT613 (sin base)');
reset role;
select is((select jsonb_build_object('base',base_mode,'figs',(select count(*) from v_fig f where f.revision_id=v_rev.id)) from v_rev where group_id=(select g from c)),
 jsonb_build_object('base','none','figs',0),'Nosotros · base none y sin fila de cifra');
select is((select visible_to_user_id from v_ev where entity_id=(select id from v_root where group_id=(select g from c))),null,'auditoría · en Nosotros, visible_to_user_id nulo');

-- 34.20: una edición solo privada de Ana no cambia nada de Nosotros; un cambio de la cifra tampoco sube su versión.
create temp table us_before as select version,updated_at from juntia_data.distributions where group_id=(select g from c);
select tests.authenticate_as('a0080000-0000-4000-8000-0000000000d1');
select is(pg_temp.std('11111111-0008-4000-8000-000000000040','me',10,(select m from c),
 '{"base":{"mode":"own","amount_minor":"600000000"},"allocations":[{"destination":"day_to_day","amount_minor":"1000000"}],"shared_figure_minor":"30000000"}'),'ok',
 'Yo frente a Nosotros · Ana cambia solo su base y sus destinos');
reset role;
select is((select changes_figure from v_fig where user_id=(select ana from c) and seq=11),false,'Yo frente a Nosotros · la edición privada no cambia la cifra');
select is((select row(version,updated_at)::text from juntia_data.distributions where group_id=(select g from c)),(select row(version,updated_at)::text from us_before),
 'Yo frente a Nosotros · la versión y la fecha de Nosotros no cambian');
select tests.authenticate_as('a0080000-0000-4000-8000-0000000000d1');
select is(pg_temp.std('11111111-0008-4000-8000-000000000041','me',11,(select m from c),
 '{"base":{"mode":"own","amount_minor":"600000000"},"allocations":[{"destination":"day_to_day","amount_minor":"1000000"}],"shared_figure_minor":"40000000"}'),'ok',
 'Yo frente a Nosotros · Ana cambia la cifra de lo común');
reset role;
select is((select changes_figure from v_fig where user_id=(select ana from c) and seq=12),true,'Yo frente a Nosotros · el cambio de cifra se marca');
select is((select version from juntia_data.distributions where group_id=(select g from c)),(select version from us_before),'Yo frente a Nosotros · la versión de Nosotros no sube');
select tests.authenticate_as('b0080000-0000-4000-8000-0000000000d2');
select is(pg_temp.std('33333333-0008-4000-8000-000000000002','us',1,(select m from c),'{"allocations":[{"destination":"day_to_day","amount_minor":"350000000"}]}'),'ok',
 'Yo frente a Nosotros · Bruno guarda Nosotros con la versión que tenía, sin JT601');
reset role;

-- changes_figure (R8): enmascarada por un ajuste, y el cero frente a «no indicó».
select tests.authenticate_as('a0080000-0000-4000-8000-0000000000d1');
select is(pg_temp.adj('11111111-0008-4000-8000-000000000042','me',12,(select m from c),(select (m+interval '1 month')::date from c),
 '{"base":{"mode":"inherit"},"shared_figure_minor":"40000000"}'),'ok','changes_figure · un ajuste de M+1 con la misma cifra');
reset role;
select is((select changes_figure from v_fig where user_id=(select ana from c) and seq=13),false,'changes_figure · un ajuste que repite la cifra no cambia nada');
select tests.authenticate_as('a0080000-0000-4000-8000-0000000000d1');
select is(pg_temp.adj('11111111-0008-4000-8000-000000000043','me',13,(select m from c),(select (m+interval '2 months')::date from c),
 '{"base":{"mode":"inherit"},"shared_figure_minor":"0"}'),'ok','changes_figure · $0 en M+2');
select is(pg_temp.adj('11111111-0008-4000-8000-000000000044','me',14,(select m from c),(select (m+interval '2 months')::date from c),
 '{"base":{"mode":"inherit"},"shared_figure_minor":null}'),'ok','changes_figure · de $0 a «no indicó» en M+2');
reset role;
select is((select jsonb_agg(changes_figure order by seq) from v_fig where user_id=(select ana from c) and seq in (14,15)),'[true,true]'::jsonb,
 'changes_figure · $0 frente a «no indicó» es un cambio (C-3)');

-- =====================================================================================================================
-- La forma de distribution_screen (contracts/db-api.md; F173-6; DS-4 y DS-5 reducidos; FR-036; FR-056; desviación 4).
-- Eva y Fede forman otra pareja; Gil no tiene pareja ni distribución. Eva declara «Lo de Nosotros»; Fede no. Los hechos
-- se escriben como dueño, con los fondos aportados el mes anterior para que solo cuente lo del mes en curso. Los esperados
-- se escriben a mano.
-- =====================================================================================================================
select tests.create_user('e0080000-0000-4000-8000-0000000000f5','eva.pantalla@seed.test');
select tests.create_user('f0080000-0000-4000-8000-0000000000f6','fede.pantalla@seed.test');
select tests.create_user('07080000-0000-4000-8000-0000000000f7','gil.pantalla@seed.test');
select tests.seed_couple('90080000-0000-4000-8000-0000000000f0','e0080000-0000-4000-8000-0000000000f5','f0080000-0000-4000-8000-0000000000f6');
create temp table s as select (select m from c) as m,(select (m-interval '1 month')::date from c) as prev,
 'e0080000-0000-4000-8000-0000000000f5'::uuid as eva,'f0080000-0000-4000-8000-0000000000f6'::uuid as fede,
 '07080000-0000-4000-8000-0000000000f7'::uuid as gil,'90080000-0000-4000-8000-0000000000f0'::uuid as g;
grant select on s to authenticated;
-- E1 privada sin marca; E2 privada con fecha y marcada; E3 compartida; E4 y E5 privadas con fecha, marcadas sin asignación
-- (E4 perderá la fecha y E5 se archivará después de guardar, D-A).
insert into juntia_data.savings_goals(id,owner_user_id,group_id,name,goal_type,target_minor,target_month,created_by,created_at) values
 ('60080000-0000-4000-8000-0000000000f1',(select eva from s),null,'E1 Viaje','travel',900000000,null,(select eva from s),(select prev from s)),
 ('60080000-0000-4000-8000-0000000000f2',(select eva from s),null,'E2 Fondo','emergency',900000000,(select (m+interval '6 months')::date from s),(select eva from s),(select prev from s)),
 ('60080000-0000-4000-8000-0000000000f3',null,(select g from s),'E3 Casa','home',900000000,null,(select eva from s),(select prev from s)),
 ('60080000-0000-4000-8000-0000000000f4',(select eva from s),null,'E4 Seguro','other',900000000,(select (m+interval '6 months')::date from s),(select eva from s),(select prev from s)),
 ('60080000-0000-4000-8000-0000000000f5',(select eva from s),null,'E5 Curso','education',900000000,(select (m+interval '6 months')::date from s),(select eva from s),(select prev from s));

select tests.authenticate_as('e0080000-0000-4000-8000-0000000000f5');
select is(pg_temp.std('77777777-0008-4000-8000-000000000001','me',null,(select m from s),
 '{"base":{"mode":"own","amount_minor":"500000000"},"allocations":[{"destination":"day_to_day","amount_minor":"100000000"},{"destination":"commitments","amount_minor":"20000000"},{"destination":"goal","goal_id":"60080000-0000-4000-8000-0000000000f1","amount_minor":"10000000"},{"destination":"goal","goal_id":"60080000-0000-4000-8000-0000000000f2","amount_minor":"5000000"},{"destination":"other","label":"Imprevistos","amount_minor":"3000000"}],"provision_goal_ids":["60080000-0000-4000-8000-0000000000f2","60080000-0000-4000-8000-0000000000f4","60080000-0000-4000-8000-0000000000f5"],"shared_figure_minor":"30000000"}'),
 'ok','pantalla · el Yo de Eva, con cifra, una etiqueta y tres marcas');
select is(pg_temp.std('77777777-0008-4000-8000-000000000002','us',null,(select m from s),
 '{"allocations":[{"destination":"day_to_day","amount_minor":"80000000"},{"destination":"commitments","amount_minor":"5000000"},{"destination":"goal","goal_id":"60080000-0000-4000-8000-0000000000f3","amount_minor":"10000000"}]}'),
 'ok','pantalla · Nosotros de Eva y Fede');
-- Un gasto privado de Eva de $200.000 confirmado de una instancia privada (vínculo ordinario): compromisos.
create temp table rr as select public.create_recurring_rule('77777777-0008-4000-8000-000000000003','expense','me',null,'day',1,current_date::text,null,null,null,
 '{"name":"Arriendo","amount_kind":"fixed","amount_minor":"20000000","category_id":"home"}') as v;
select ok(public.confirm_expense_occurrence('77777777-0008-4000-8000-000000000004',(select (v->>'rule_id')::uuid from rr),1,current_date,1,current_date::text,null) is not null,
 'pantalla · la instancia privada confirmada');
reset role;
select tests.authenticate_as('f0080000-0000-4000-8000-0000000000f6');
select is(pg_temp.std('77777777-0008-4000-8000-000000000005','me',null,(select m from s),
 '{"base":{"mode":"none"},"allocations":[{"destination":"day_to_day","amount_minor":"50000000"}],"shared_figure_minor":null}'),'ok','pantalla · el Yo de Fede, sin cifra');
reset role;
-- D-A después de guardar: E4 pierde la fecha y E5 se archiva.
update juntia_data.savings_goals set target_month=null where id='60080000-0000-4000-8000-0000000000f4';
update juntia_data.savings_goals set status='archived',archived_at=clock_timestamp(),version=version+1 where id='60080000-0000-4000-8000-0000000000f5';
-- Fondos del mes anterior: Eva $1.400.000 en E3 y $50.000 en E2; Fede $200.000 en E3.
insert into juntia_data.goal_ledger_entries(goal_id,kind,member_user_id,amount_minor,entry_date,funding_mode,created_by) values
 ('60080000-0000-4000-8000-0000000000f3','contribution',(select eva from s),140000000,(select prev from s),'reserved',(select eva from s)),
 ('60080000-0000-4000-8000-0000000000f2','contribution',(select eva from s),5000000,(select prev from s),'reserved',(select eva from s)),
 ('60080000-0000-4000-8000-0000000000f3','contribution',(select fede from s),20000000,(select prev from s),'reserved',(select fede from s));
-- Los hechos del mes (fecha de hoy).
insert into juntia_data.transactions(id,type,created_by,owner_user_id,group_id,amount_minor,category_id,transaction_date,payer_user_id,split_mode) values
 ('7a080000-0000-4000-8000-000000000001','expense',(select eva from s),(select eva from s),null,20000000,'other',current_date,null,null),
 ('7a080000-0000-4000-8000-000000000002','expense',(select eva from s),null,(select g from s),100000000,'home',current_date,(select eva from s),'equal'),
 ('7a080000-0000-4000-8000-000000000003','expense',(select eva from s),null,(select g from s),40000000,'home',current_date,(select eva from s),'amount'),
 ('7a080000-0000-4000-8000-000000000005','expense',(select eva from s),null,(select g from s),60000000,'home',current_date,(select eva from s),'equal');
insert into juntia_data.transaction_allocations(transaction_id,user_id,amount_minor) values
 ('7a080000-0000-4000-8000-000000000002',(select eva from s),50000000),('7a080000-0000-4000-8000-000000000002',(select fede from s),50000000),
 ('7a080000-0000-4000-8000-000000000003',(select eva from s),0),('7a080000-0000-4000-8000-000000000003',(select fede from s),40000000),
 ('7a080000-0000-4000-8000-000000000005',(select eva from s),30000000),('7a080000-0000-4000-8000-000000000005',(select fede from s),30000000);
-- Usos: T2 entero con E3 (Eva $800.000, Fede $200.000); T3 de Fede con $400.000 de Eva (participación cero, precisión 1);
-- T5 con $200.000 de Eva aplicados y la parte de Fede pendiente (DS-5: lo pendiente no es uso de nadie).
insert into juntia_data.goal_ledger_entries(id,goal_id,kind,amount_minor,transaction_id,created_by) values
 ('7b080000-0000-4000-8000-000000000021','60080000-0000-4000-8000-0000000000f3','usage',80000000,'7a080000-0000-4000-8000-000000000002',(select eva from s)),
 ('7b080000-0000-4000-8000-000000000022','60080000-0000-4000-8000-0000000000f3','usage',20000000,'7a080000-0000-4000-8000-000000000002',(select fede from s)),
 ('7b080000-0000-4000-8000-000000000031','60080000-0000-4000-8000-0000000000f3','usage',40000000,'7a080000-0000-4000-8000-000000000003',(select eva from s)),
 ('7b080000-0000-4000-8000-000000000051','60080000-0000-4000-8000-0000000000f3','usage',20000000,'7a080000-0000-4000-8000-000000000005',(select eva from s));
insert into juntia_data.goal_usage_allocations(entry_id,member_user_id,amount_minor) values
 ('7b080000-0000-4000-8000-000000000021',(select eva from s),80000000),('7b080000-0000-4000-8000-000000000022',(select fede from s),20000000),
 ('7b080000-0000-4000-8000-000000000031',(select eva from s),40000000),('7b080000-0000-4000-8000-000000000051',(select eva from s),20000000);
-- Aportes y retiros del mes: Eva $100.000 a E1; Eva $50.000 y retiro de $80.000 en E2 (marcada); Fede $60.000 a E3.
insert into juntia_data.goal_ledger_entries(goal_id,kind,member_user_id,amount_minor,entry_date,funding_mode,reason,created_by) values
 ('60080000-0000-4000-8000-0000000000f1','contribution',(select eva from s),10000000,current_date,'reserved',null,(select eva from s)),
 ('60080000-0000-4000-8000-0000000000f2','contribution',(select eva from s),5000000,current_date,'reserved',null,(select eva from s)),
 ('60080000-0000-4000-8000-0000000000f2','withdrawal',(select eva from s),8000000,current_date,null,'Retiro',(select eva from s)),
 ('60080000-0000-4000-8000-0000000000f3','contribution',(select fede from s),6000000,current_date,'reserved',null,(select fede from s));
-- Un gasto privado de Gil sin distribución.
insert into juntia_data.transactions(type,created_by,owner_user_id,amount_minor,category_id,transaction_date) values
 ('expense',(select gil from s),(select gil from s),10000000,'market',current_date);

create function pg_temp.dst(j jsonb) returns jsonb language sql immutable
 return (select coalesce(jsonb_agg(jsonb_build_object('as',d->>'shown_as','goal',right(d->>'goal_id',2),'assigned',d->>'assigned_minor',
  'executed',d->>'executed_minor','paid',d->>'paid_with_goal_minor') order by o),'[]'::jsonb) from jsonb_array_elements(j->'destinations') with ordinality x(d,o));
grant execute on function pg_temp.dst(jsonb) to authenticated;
create temp table scr(who text,ctx text,j jsonb,total text);
grant insert,select on scr to authenticated;
select tests.authenticate_as('e0080000-0000-4000-8000-0000000000f5');
insert into scr select 'eva','me',public.distribution_screen('me',(select m from s)),(select total_destinado_neto from public.metric_months where context='me' and month=(select m from s));
insert into scr select 'eva','me+1',public.distribution_screen('me',(select (m+interval '1 month')::date from s)),null;
insert into scr select 'eva','us',public.distribution_screen('us',(select m from s)),(select total_destinado_neto from public.metric_months where context='us' and month=(select m from s));
reset role;
select tests.authenticate_as('f0080000-0000-4000-8000-0000000000f6');
insert into scr select 'fede','me',public.distribution_screen('me',(select m from s)),(select total_destinado_neto from public.metric_months where context='me' and month=(select m from s));
insert into scr select 'fede','us',public.distribution_screen('us',(select m from s)),null;
reset role;
select tests.authenticate_as('07080000-0000-4000-8000-0000000000f7');
insert into scr select 'gil','me',public.distribution_screen('me',(select m from s)),(select total_destinado_neto from public.metric_months where context='me' and month=(select m from s));
reset role;

-- Yo de Eva (con cifra): lo compartido va a «Lo de Nosotros», con su «Pagado con meta».
select is((select pg_temp.dst(j) from scr where who='eva' and ctx='me'),'[
 {"as":"day_to_day","goal":null,"assigned":"100000000","executed":"20000000","paid":null},
 {"as":"commitments","goal":null,"assigned":"20000000","executed":"20000000","paid":null},
 {"as":"provisions","goal":"f2","assigned":"5000000","executed":"-3000000","paid":null},
 {"as":"provisions","goal":"f4","assigned":null,"executed":"0","paid":null},
 {"as":"provisions","goal":"f5","assigned":null,"executed":"0","paid":null},
 {"as":"goals","goal":"f1","assigned":"10000000","executed":"10000000","paid":null},
 {"as":"shared","goal":null,"assigned":"30000000","executed":"-60000000","paid":"140000000"},
 {"as":"other","goal":null,"assigned":"3000000","executed":null,"paid":null}]'::jsonb,
 'pantalla · Yo de Eva: cada destino con lo asignado, lo ejecutado y lo pagado con meta, escritos a mano (DS-4, DS-5)');
select is((select sum((d->>'executed_minor')::numeric)::text from scr,jsonb_array_elements(j->'destinations') d where who='eva' and ctx='me'),
 (select total from scr where who='eva' and ctx='me'),'pantalla · Yo de Eva: Σ ejecutado = total_destinado_neto ([V] 2)');
select is((select total from scr where who='eva' and ctx='me'),'-13000000','pantalla · Yo de Eva: y es el escrito a mano');
-- Yo de Fede (sin cifra): su parte de lo compartido al día a día, y su aporte a la meta compartida en metas.
select is((select pg_temp.dst(j) from scr where who='fede' and ctx='me'),'[
 {"as":"day_to_day","goal":null,"assigned":"50000000","executed":"100000000","paid":"20000000"},
 {"as":"goals","goal":"f3","assigned":null,"executed":"6000000","paid":null}]'::jsonb,
 'pantalla · Yo de Fede: lo pendiente no es uso de nadie (DS-5); la fila de E3 sin asignación');
select is((select sum((d->>'executed_minor')::numeric)::text from scr,jsonb_array_elements(j->'destinations') d where who='fede' and ctx='me'),
 (select total from scr where who='fede' and ctx='me'),'pantalla · Yo de Fede: Σ ejecutado = total_destinado_neto');
-- Nosotros: todo el uso de metas compartidas resta y se muestra como pagado; compromisos sin hechos da "0".
select is((select pg_temp.dst(j) from scr where who='eva' and ctx='us'),'[
 {"as":"day_to_day","goal":null,"assigned":"80000000","executed":"40000000","paid":"160000000"},
 {"as":"commitments","goal":null,"assigned":"5000000","executed":"0","paid":null},
 {"as":"goals","goal":"f3","assigned":"10000000","executed":"6000000","paid":null}]'::jsonb,
 'pantalla · Nosotros: lo ejecutado por destino escrito a mano');
select is((select sum((d->>'executed_minor')::numeric)::text from scr,jsonb_array_elements(j->'destinations') d where who='eva' and ctx='us'),
 (select total from scr where who='eva' and ctx='us'),'pantalla · Nosotros: Σ ejecutado = total_destinado_neto');
select is((select j-'today'-'figures' from scr where who='eva' and ctx='us'),(select j-'today'-'figures' from scr where who='fede' and ctx='us'),
 'pantalla · Nosotros es la misma para los dos integrantes');
-- Lo ejecutado de una fila sin hechos (desviación 4): "0" en el mes en curso; nulo en un mes futuro y en other.
select is((select d->>'executed_minor' from scr,jsonb_array_elements(j->'destinations') d where who='eva' and ctx='us' and d->>'shown_as'='commitments'),'0',
 'ejecutado · una fila con asignación y sin hechos, en el mes en curso: "0"');
select ok((select bool_and(d->'executed_minor'='null'::jsonb and d->'paid_with_goal_minor'='null'::jsonb) from scr,jsonb_array_elements(j->'destinations') d where who='eva' and ctx='me+1'),
 'ejecutado · un mes futuro: ejecutado y pagado nulos en todas las filas (FR-056)');
select is((select jsonb_array_length(j->'destinations') from scr where who='eva' and ctx='me+1'),8,'ejecutado · el mes futuro muestra las mismas filas asignadas');
select is((select d->'executed_minor' from scr,jsonb_array_elements(j->'destinations') d where who='eva' and ctx='me' and d->>'shown_as'='other'),'null'::jsonb,
 'ejecutado · other: nulo siempre, también con un gasto de la categoría «Otros» en el mes (FR-036)');
-- Sin distribución: solo lo ejecutado, sin ceros fabricados.
select is((select pg_temp.dst(j) from scr where who='gil' and ctx='me'),'[{"as":"day_to_day","goal":null,"assigned":null,"executed":"10000000","paid":null}]'::jsonb,
 'sin distribución · destinations solo con lo ejecutado, sin ceros fabricados');
select is((select jsonb_build_array(j->'version',j->'effective_revision_id',j->'allocations',j->'provision_goal_ids',j->'rule'->'base'->'state') from scr where who='gil'),
 '[null,null,[],[],null]'::jsonb,'sin distribución · sin versión, sin revisión, sin regla ni asignaciones');
-- F173-6: las marcas sin asignación, sobre una meta archivada y sobre una sin fecha, siguen en provision_goal_ids.
select is((select j->'provision_goal_ids' from scr where who='eva' and ctx='me'),
 '["60080000-0000-4000-8000-0000000000f2","60080000-0000-4000-8000-0000000000f4","60080000-0000-4000-8000-0000000000f5"]'::jsonb,'F173-6 · las tres marcas');
select is((select jsonb_agg(jsonb_build_object('id',right(x->>'id',2),'active',x->'active','dated',x->'has_target_month') order by x->>'name') from scr,jsonb_array_elements(j->'goals') x where who='eva' and ctx='me'),
 '[{"id":"f1","active":true,"dated":false},{"id":"f2","active":true,"dated":true},{"id":"f4","active":true,"dated":false},{"id":"f5","active":false,"dated":true}]'::jsonb,
 'F173-6 · goals con active y has_target_month, también de la archivada y la que perdió la fecha');
select is((select jsonb_build_array(j->'context',j->'month',j->'current_month',j->'horizon_last_month',j->'shared_figure_minor') from scr where who='eva' and ctx='me'),
 jsonb_build_array('me',(select m from s),(select m from s),(select (m+interval '12 months')::date from s),'30000000'),'pantalla · las claves de cabecera');
select ok((select j ? 'figures' and j->'figures'='null'::jsonb from scr where who='eva' and ctx='me'),'pantalla · figures es nulo en Yo');
select is((select jsonb_agg(x->>'amount_minor' order by (x->>'rank')::integer) from scr,jsonb_array_elements(j->'figures') x where who='fede' and ctx='us'),
 '["30000000",null]'::jsonb,'pantalla · Nosotros: la cifra de Eva y «no indicó» de Fede');
-- La ida y vuelta: pantalla → carga → «Desde este mes» → la misma revisión, marca por marca (D-A deja guardar las marcas).
create temp table rt as select j from scr where who='eva' and ctx='me';
grant select on rt to authenticated;
select tests.authenticate_as('e0080000-0000-4000-8000-0000000000f5');
select is(pg_temp.std('77777777-0008-4000-8000-000000000006','me',(select (j->>'version')::integer from rt),(select m from s),
 (select jsonb_build_object('base',jsonb_build_object('mode',j->'rule'->'base'->>'state','amount_minor',j->'rule'->'base'->>'amount_minor'),
  'allocations',j->'allocations','provision_goal_ids',j->'provision_goal_ids','shared_figure_minor',j->'shared_figure_minor')::text from rt)),
 'ok','ida y vuelta · la carga armada con la pantalla se guarda');
select is((select jsonb_build_array(j2->'allocations',j2->'provision_goal_ids',j2->'shared_figure_minor',j2->'rule'->'base'->'amount_minor') from (select public.distribution_screen('me',(select m from s)) as j2) x),
 (select jsonb_build_array(j->'allocations',j->'provision_goal_ids',j->'shared_figure_minor',j->'rule'->'base'->'amount_minor') from rt),
 'ida y vuelta · la misma revisión, asignación por asignación y marca por marca');
select is((public.distribution_screen('me',(select m from s))->>'version')::integer,(select (j->>'version')::integer+1 from rt),'ida y vuelta · una versión más');
reset role;

select * from finish();
rollback;
