-- 012 · Proyecciones y escenarios · pgTAP de las restricciones (PR A, T005). ADR-025; data-model.md. Las cuatro tablas:
-- sus check (con el dueño de la tabla, que no pasa por los triggers), la matriz de columnas por tipo y por contexto (una
-- fila por tipo y contexto), las reglas que ponen los triggers y las funciones (fecha, referencias, lo mismo dos veces),
-- el tope de 10, los ajustes sin cambios cuyo elemento desapareció (E10e) y que ningún supuesto bloquea archivar ni borrar.
-- Todo ficticio. Termina en rollback.
begin;
select no_plan();
set local timezone to 'America/Bogota';
-- SELECT directo como authenticated con USAGE temporal de prueba (como en 10a): no altera los grants de la app, que la
-- transacción revierte; los privilegios de tabla y la RLS siguen siendo los reales.
grant usage on schema juntia_data to authenticated;

select tests.create_user('a0120000-0000-4000-8000-0000000000a1','ana.proytab@seed.test');
select tests.create_user('b0120000-0000-4000-8000-0000000000a2','bruno.proytab@seed.test');
select tests.seed_couple('90120000-0000-4000-8000-0000000000a0','a0120000-0000-4000-8000-0000000000a1','b0120000-0000-4000-8000-0000000000a2');

create function pg_temp.err(q text) returns text language plpgsql as $$
declare st text; msg text; det text;
begin
 execute q; return 'ok';
exception when others then
 get stacked diagnostics st=returned_sqlstate,msg=message_text,det=pg_exception_detail;
 return st||'|'||msg||'|'||coalesce(det,'');
end $$;
create temp table k(name text primary key,v jsonb);
create function pg_temp.id(n text) returns uuid language sql stable
 return (select coalesce(v->>'id',v->>'item_id',v->>'rule_id',v->>'credit_id')::uuid from k where name=n);
create function pg_temp.day(n integer) returns date language sql stable return (statement_timestamp() at time zone 'America/Bogota')::date+n;
-- Un ajuste: id nuevo, posición 1 y fecha dentro de diez días, salvo lo que diga p_extra.
create function pg_temp.adj(p_kind text,p_extra jsonb default '{}') returns jsonb language sql
 return jsonb_build_object('id',gen_random_uuid(),'position',1,'kind',p_kind,'starts_on',pg_temp.day(10))||p_extra;
-- Guardar un escenario con esos ajustes y deshacerlo: 'ok' o el código.
create function pg_temp.try(p_ctx text,p_adjustments jsonb) returns text language plpgsql as $$
declare st text; msg text;
begin
 perform public.projection_save_scenario(gen_random_uuid()::text,p_ctx,'Prueba',12,p_adjustments);
 raise exception using errcode='P0099';
exception
 when sqlstate 'P0099' then return 'ok';
 when others then
  get stacked diagnostics st=returned_sqlstate,msg=message_text;
  return st||'|'||msg;
end $$;
create function pg_temp.one(p_ctx text,p_kind text,p_extra jsonb default '{}') returns text language sql
 return pg_temp.try(p_ctx,jsonb_build_array(pg_temp.adj(p_kind,p_extra)));
grant execute on function pg_temp.err(text),pg_temp.id(text),pg_temp.day(integer),pg_temp.adj(text,jsonb),pg_temp.try(text,jsonb),
 pg_temp.one(text,text,jsonb) to authenticated;
grant select,insert on k to authenticated;
create temp table pair(name text,a jsonb,b jsonb,want text);
grant select,insert on pair to authenticated;
create function pg_temp.mark(p_rule uuid,p_item uuid,p_version integer default null) returns text language sql
 return split_part(pg_temp.err(format('select public.projection_set_asset_mark(gen_random_uuid()::text,%L,%L,%L)',p_rule,p_item,p_version)),'|',1);
grant execute on function pg_temp.mark(uuid,uuid,integer) to authenticated;

-- Montaje como Ana: un ingreso y gastos de Yo, un gasto de Nosotros, créditos, metas, cuentas y bienes.
select tests.authenticate_as('a0120000-0000-4000-8000-0000000000a1');
insert into k select 'sueldo',public.create_recurring_rule(gen_random_uuid()::text,'income','me',null,'month',1,pg_temp.day(1)::text,
 jsonb_build_object('ref_day',extract(day from pg_temp.day(1))::int),null,null,
 '{"name":"Sueldo","amount_kind":"fixed","amount_minor":"500000000","income_type":"usual","certainty":"fixed"}');
insert into k select 'gym',public.create_recurring_rule(gen_random_uuid()::text,'expense','me',null,'month',1,pg_temp.day(1)::text,
 jsonb_build_object('ref_day',extract(day from pg_temp.day(1))::int),null,null,
 '{"name":"Gimnasio","amount_kind":"fixed","amount_minor":"10000000","category_id":"home"}');
insert into k select 'rango',public.create_recurring_rule(gen_random_uuid()::text,'expense','me',null,'month',1,pg_temp.day(1)::text,
 jsonb_build_object('ref_day',extract(day from pg_temp.day(1))::int),null,null,
 '{"name":"Luz","amount_kind":"range","amount_min_minor":"5000000","amount_max_minor":"8000000","category_id":"services"}');
insert into k select 'cuota',public.create_recurring_rule(gen_random_uuid()::text,'expense','me',null,'month',1,pg_temp.day(1)::text,
 jsonb_build_object('ref_day',extract(day from pg_temp.day(1))::int),null,null,
 '{"name":"Cuota del crédito","amount_kind":"fixed","amount_minor":"103835800","category_id":"home"}');
insert into k select 'arriendo_nos',public.create_recurring_rule(gen_random_uuid()::text,'expense','us',null,'month',1,pg_temp.day(1)::text,
 jsonb_build_object('ref_day',extract(day from pg_temp.day(1))::int),null,null,
 '{"name":"Arriendo","amount_kind":"fixed","amount_minor":"200000000","category_id":"home","payer_user_id":"a0120000-0000-4000-8000-0000000000a1","split_mode":"equal","parts":{"a0120000-0000-4000-8000-0000000000a1":"100000000","b0120000-0000-4000-8000-0000000000a2":"100000000"}}');
insert into k select 'credito',public.create_credit(gen_random_uuid()::text,'me','Crédito de Ana',null,'disbursement','2010-01-10','9500000000',108000,
 '8583006947708344','103835800',180,'2010-02-10',10,null,pg_temp.id('cuota'));
insert into k select 'credito_nos',public.create_credit(gen_random_uuid()::text,'us','Crédito de los dos',null,'disbursement','2010-01-10','9500000000',108000,
 '8583006947708344','103835800',180,'2010-02-10',10,null,null);
insert into k select 'meta',public.create_goal(gen_random_uuid()::text,'me','Fondo','emergency','1000000000',null);
insert into k select 'meta_nos',public.create_goal(gen_random_uuid()::text,'us','Casa','home','1000000000',null);
insert into k select 'casa',public.create_net_worth_item(gen_random_uuid()::text,'me','asset','home','Apartamento');
insert into k select 'casa_nos',public.create_net_worth_item(gen_random_uuid()::text,'us','asset','home','Casa de los dos');
insert into k select 'cuenta',public.create_net_worth_item(gen_random_uuid()::text,'me','account','savings','Ahorros');

-- =====================================================================================================================
-- La matriz por tipo y contexto (FR-061): una fila de cada uno.
-- =====================================================================================================================
select is(pg_temp.one('me','income_change',jsonb_build_object('rule_id',pg_temp.id('sueldo'),'amount_minor','0')),'ok','matriz me income_change');
select is(pg_temp.one('us','income_change',jsonb_build_object('rule_id',pg_temp.id('sueldo'),'amount_minor','100')),'JT923|projectionInvalid','matriz us income_change');
select is(pg_temp.one('me','income_new','{"label":"Prima","amount_minor":"100000000","frequency":"once"}'),'ok','matriz me income_new');
select is(pg_temp.one('us','income_new','{"label":"Prima","amount_minor":"100000000","frequency":"once"}'),'JT923|projectionInvalid','matriz us income_new');
select is(pg_temp.one('me','income_include_conditional',jsonb_build_object('rule_id',pg_temp.id('sueldo'))),'ok','matriz me income_include_conditional');
select is(pg_temp.one('us','income_include_conditional',jsonb_build_object('rule_id',pg_temp.id('sueldo'))),'JT923|projectionInvalid','matriz us income_include_conditional');
select is(pg_temp.one('me','expense_once','{"label":"Viaje","amount_minor":"300000000","installments":3}'),'ok','matriz me expense_once');
select is(pg_temp.one('us','expense_once','{"label":"Viaje","amount_minor":"300000000","share_first_member_bp":6000}'),'ok','matriz us expense_once');
select is(pg_temp.one('me','expense_monthly',jsonb_build_object('rule_id',pg_temp.id('gym'),'amount_minor','0')),'ok','matriz me expense_monthly');
select is(pg_temp.one('me','expense_monthly',jsonb_build_object('rule_id',pg_temp.id('gym'),'amount_minor','100','installments',3)),'JT923|projectionInvalid','cambiar un gasto registrado no admite cuotas');
select is(pg_temp.one('us','expense_monthly',jsonb_build_object('rule_id',pg_temp.id('arriendo_nos'),'amount_min_minor','100','amount_max_minor','200')),'ok','matriz us expense_monthly');
select is(pg_temp.one('me','credit_extra_payment',jsonb_build_object('credit_id',pg_temp.id('credito'),'amount_minor','100000000','frequency','once','credit_mode','term')),'ok','matriz me credit_extra_payment');
select is(pg_temp.one('us','credit_extra_payment',jsonb_build_object('credit_id',pg_temp.id('credito_nos'),'amount_minor','100000000','frequency','monthly','credit_mode','payment')),'ok','matriz us credit_extra_payment');
select is(pg_temp.one('me','credit_hypothetical','{"label":"Carro","amount_minor":"2000000000","rate_ea_millionths":200000,"installments":48}'),'ok','matriz me credit_hypothetical');
select is(pg_temp.one('us','credit_hypothetical','{"label":"Carro","amount_minor":"2000000000","rate_ea_millionths":0,"installments":480,"share_first_member_bp":5000}'),'ok','matriz us credit_hypothetical');
select is(pg_temp.one('me','goal_contribution',jsonb_build_object('goal_id',pg_temp.id('meta'),'amount_minor','10000000','frequency','monthly')),'ok','matriz me goal_contribution');
select is(pg_temp.one('us','goal_contribution','{"label":"Meta supuesta","goal_target_minor":"500000000","amount_minor":"10000000","frequency":"once"}'),'ok','matriz us goal_contribution');
select is(pg_temp.one('me','asset_value',jsonb_build_object('item_id',pg_temp.id('casa'),'amount_minor','100000000000','rate_ea_millionths',50000)),'ok','matriz me asset_value: un bien pasa del tope de las metas');
select is(pg_temp.one('us','asset_value',jsonb_build_object('item_id',pg_temp.id('casa_nos'),'amount_minor','100000000')),'ok','matriz us asset_value');
select is(pg_temp.one('me','invest','{"amount_minor":"100000000"}'),'ok','matriz me invest');
select is(pg_temp.one('us','invest','{"amount_minor":"100000000"}'),'JT923|projectionInvalid','matriz us invest');
select is(pg_temp.one('me','base_override','{"other_expenses_kind":"range","amount_min_minor":"100","amount_max_minor":"200","include_partner_share":false}'),'ok','matriz me base_override');
select is(pg_temp.one('us','base_override','{"include_partner_share":false}'),'JT923|projectionInvalid','matriz us base_override');

-- Columnas que sobran o faltan.
select is(pg_temp.one('me',k.kind,k.extra),'JT923|projectionInvalid','columnas: '||k.why) from (values
 ('invest','{"amount_minor":"100","label":"x"}'::jsonb,'invest no lleva nombre'),
 ('invest','{}','invest exige importe'),
 ('income_new','{"label":"x","amount_minor":"100","amount_min_minor":"100","amount_max_minor":"200","frequency":"once"}','importe fijo y rango a la vez'),
 ('income_new','{"label":"x","amount_minor":"100","frequency":"once","installments":3}','un ingreso único no lleva cuotas'),
 ('expense_once','{"amount_minor":"100"}','un gasto nuevo exige nombre'),
 ('expense_once','{"label":"x","amount_minor":"100","installments":1}','una sola cuota'),
 ('expense_monthly','{"amount_minor":"100"}','ni recurrencia ni nombre'),
 ('credit_hypothetical','{"label":"x","amount_minor":"100","installments":12}','sin tasa'),
 ('credit_hypothetical','{"label":"x","amount_minor":"100","rate_ea_millionths":1000001,"installments":12}','tasa fuera de rango'),
 ('credit_hypothetical','{"label":"x","amount_minor":"100","rate_ea_millionths":0,"installments":481}','plazo de 481'),
 ('base_override','{}','no toca ningún supuesto'),
 ('base_override','{"other_expenses_kind":"fixed"}','fijo sin importe'),
 ('invest','{"amount_minor":"0"}','importe cero'),
 ('invest','{"amount_minor":"150"}','no múltiplo de 100'),
 ('invest','{"amount_minor":"100000000000"}','tope de las metas'),
 ('invest','{"amount_minor":"-100"}','signo'),
 ('no_existe','{}','tipo fuera de la lista')
) k(kind,extra,why);
select is(pg_temp.one('me','invest',jsonb_build_object('amount_minor','100','starts_on',pg_temp.day(-1))),'JT923|projectionInvalid','una fecha anterior a hoy se rechaza');
select is(pg_temp.one('me','invest',jsonb_build_object('amount_minor','100','starts_on',pg_temp.day(0))),'ok','hoy vale');
select is(pg_temp.one('me','invest','{"amount_minor":"100","starts_on":"today"}'),'JT923|projectionInvalid','la fecha solo como AAAA-MM-DD');
select is(pg_temp.one('me','invest','{"amount_minor":"100","position":31}'),'JT923|projectionInvalid','posición 31');
select is(pg_temp.try('me',(select jsonb_agg(pg_temp.adj('invest',jsonb_build_object('amount_minor','100','position',i))) from generate_series(1,30) i)),'ok','30 ajustes');
select is(pg_temp.try('me',(select jsonb_agg(pg_temp.adj('invest',jsonb_build_object('amount_minor','100','position',i))) from generate_series(1,31) i)),
 'JT923|projectionInvalid','31 ajustes');
select is(pg_temp.try('me',jsonb_build_array(pg_temp.adj('invest','{"amount_minor":"100"}'),pg_temp.adj('invest','{"amount_minor":"100"}'))),
 'JT923|projectionInvalid','dos ajustes en la misma posición');

-- =====================================================================================================================
-- A qué puede apuntar cada ajuste (FR-066). Lo ajeno y lo inexistente, el mismo error.
-- =====================================================================================================================
select is(pg_temp.one('me','goal_contribution',jsonb_build_object('goal_id',pg_temp.id('meta_nos'),'amount_minor','100','frequency','once')),'ok','desde Yo, aporte a Nosotros');
select is(pg_temp.one('me','credit_extra_payment',jsonb_build_object('credit_id',pg_temp.id('credito_nos'),'amount_minor','100','frequency','once','credit_mode','term')),'ok','desde Yo, abono a Nosotros');
select is(pg_temp.one('me','expense_monthly',jsonb_build_object('rule_id',pg_temp.id('arriendo_nos'),'amount_minor','0')),'JT925|projectionReferenceNotFound','desde Yo no se cambia un gasto de Nosotros');
select is(pg_temp.one('me','asset_value',jsonb_build_object('item_id',pg_temp.id('casa_nos'),'amount_minor','100')),'JT925|projectionReferenceNotFound','desde Yo no se cambia un bien de Nosotros');
select is(pg_temp.one('us','goal_contribution',jsonb_build_object('goal_id',pg_temp.id('meta'),'amount_minor','100','frequency','once')),'JT925|projectionReferenceNotFound','desde Nosotros, nunca una meta de Yo');
select is(pg_temp.one('us','credit_extra_payment',jsonb_build_object('credit_id',pg_temp.id('credito'),'amount_minor','100','frequency','once','credit_mode','term')),'JT925|projectionReferenceNotFound','desde Nosotros, nunca un crédito de Yo');
select is(pg_temp.one('us','expense_monthly',jsonb_build_object('rule_id',gen_random_uuid(),'amount_minor','100')),'JT925|projectionReferenceNotFound','inexistente');
select is(pg_temp.one('me','income_change',jsonb_build_object('rule_id',pg_temp.id('gym'),'amount_minor','100')),'JT925|projectionReferenceNotFound','un ingreso no apunta a un gasto');
select is(pg_temp.one('me','asset_value',jsonb_build_object('item_id',pg_temp.id('cuenta'),'amount_minor','100')),'JT925|projectionReferenceNotFound','un valor de bien no apunta a una cuenta');

-- =====================================================================================================================
-- Dos ajustes sobre lo mismo (FR-061; E1f).
-- =====================================================================================================================
insert into pair values
 ('periodos que se cruzan sobre una recurrencia',pg_temp.adj('income_change',jsonb_build_object('rule_id',pg_temp.id('sueldo'),'amount_minor','100')),
   pg_temp.adj('income_change',jsonb_build_object('rule_id',pg_temp.id('sueldo'),'amount_minor','200','position',2,'starts_on',pg_temp.day(40))),'JT928|projectionOverlap'),
 ('periodos seguidos',pg_temp.adj('income_change',jsonb_build_object('rule_id',pg_temp.id('sueldo'),'amount_minor','100','ends_on',pg_temp.day(39))),
   pg_temp.adj('income_change',jsonb_build_object('rule_id',pg_temp.id('sueldo'),'amount_minor','200','position',2,'starts_on',pg_temp.day(40))),'ok'),
 ('el mismo supuesto en la misma fecha',pg_temp.adj('base_override','{"include_partner_share":false}'),
   pg_temp.adj('base_override','{"include_partner_share":true,"position":2}'),'JT928|projectionOverlap'),
 ('supuestos distintos en la misma fecha',pg_temp.adj('base_override','{"include_partner_share":false}'),
   pg_temp.adj('base_override','{"other_expenses_kind":"none","position":2}'),'ok'),
 ('el mismo bien en la misma fecha',pg_temp.adj('asset_value',jsonb_build_object('item_id',pg_temp.id('casa'),'amount_minor','100')),
   pg_temp.adj('asset_value',jsonb_build_object('item_id',pg_temp.id('casa'),'amount_minor','200','position',2)),'JT928|projectionOverlap'),
 ('dos abonos mensuales al mismo crédito',pg_temp.adj('credit_extra_payment',jsonb_build_object('credit_id',pg_temp.id('credito'),'amount_minor','100','frequency','monthly','credit_mode','term')),
   pg_temp.adj('credit_extra_payment',jsonb_build_object('credit_id',pg_temp.id('credito'),'amount_minor','200','frequency','monthly','credit_mode','term','position',2)),'JT928|projectionOverlap'),
 ('un abono único y uno mensual',pg_temp.adj('credit_extra_payment',jsonb_build_object('credit_id',pg_temp.id('credito'),'amount_minor','100','frequency','monthly','credit_mode','term')),
   pg_temp.adj('credit_extra_payment',jsonb_build_object('credit_id',pg_temp.id('credito'),'amount_minor','200','frequency','once','credit_mode','term','position',2)),'ok');
select is(pg_temp.try('me',jsonb_build_array(p.a,p.b)),p.want,'lo mismo: '||p.name) from pair p;

-- =====================================================================================================================
-- FR-066: lo que todavía existe pero dejó de ser elegible se rechaza como lo inexistente (F197-02). En pausa vale.
-- =====================================================================================================================
insert into k select 'fin_hoy',public.create_recurring_rule(gen_random_uuid()::text,'expense','me',null,'month',1,pg_temp.day(0)::text,
 jsonb_build_object('ref_day',extract(day from pg_temp.day(0))::int),null,1,
 '{"name":"Última cuota hoy","amount_kind":"fixed","amount_minor":"100","category_id":"home"}');
insert into k select 'fin_resuelta',public.create_recurring_rule(gen_random_uuid()::text,'expense','me',null,'month',1,pg_temp.day(0)::text,
 jsonb_build_object('ref_day',extract(day from pg_temp.day(0))::int),null,1,
 '{"name":"Última cuota de hoy, omitida","amount_kind":"fixed","amount_minor":"100","category_id":"home"}');
select public.skip_occurrence(gen_random_uuid()::text,pg_temp.id('fin_resuelta'),1,pg_temp.day(0),1);
insert into k select 'fin_ayer',public.create_recurring_rule(gen_random_uuid()::text,'expense','me',null,'month',1,pg_temp.day(-1)::text,
 jsonb_build_object('ref_day',extract(day from pg_temp.day(-1))::int),null,1,
 '{"name":"Última cuota ayer","amount_kind":"fixed","amount_minor":"100","category_id":"home"}');
insert into k select 'fin_manana',public.create_recurring_rule(gen_random_uuid()::text,'expense','me',null,'month',1,pg_temp.day(1)::text,
 jsonb_build_object('ref_day',extract(day from pg_temp.day(1))::int),null,1,
 '{"name":"Última cuota mañana","amount_kind":"fixed","amount_minor":"100","category_id":"home"}');
insert into k select 'fin_luego',public.create_recurring_rule(gen_random_uuid()::text,'expense','me',null,'month',1,pg_temp.day(1)::text,
 jsonb_build_object('ref_day',extract(day from pg_temp.day(1))::int),null,3,
 '{"name":"Tres cuotas","amount_kind":"fixed","amount_minor":"100","category_id":"home"}');
insert into k select 'terminada',public.create_recurring_rule(gen_random_uuid()::text,'expense','me',null,'month',1,pg_temp.day(1)::text,
 jsonb_build_object('ref_day',extract(day from pg_temp.day(1))::int),null,null,
 '{"name":"Terminada","amount_kind":"fixed","amount_minor":"100","category_id":"home"}');
insert into k select 'pausada',public.create_recurring_rule(gen_random_uuid()::text,'expense','me',null,'month',1,pg_temp.day(1)::text,
 jsonb_build_object('ref_day',extract(day from pg_temp.day(1))::int),null,null,
 '{"name":"Pausada","amount_kind":"fixed","amount_minor":"100","category_id":"home"}');
select public.end_recurring_rule(gen_random_uuid()::text,pg_temp.id('terminada'),1,
 public.recurring_end_preview(pg_temp.id('terminada'),'end',null)->'expected');
select public.pause_recurring_rule(gen_random_uuid()::text,pg_temp.id('pausada'),1);
insert into k select 'meta_vieja',public.create_goal(gen_random_uuid()::text,'me','Vieja','other','1000000000',null);
select public.archive_goal(gen_random_uuid()::text,pg_temp.id('meta_vieja'),1);
insert into k select 'bien_viejo',public.create_net_worth_item(gen_random_uuid()::text,'me','asset','vehicle','Carro viejo');
select public.archive_net_worth_item(gen_random_uuid()::text,pg_temp.id('bien_viejo'),1);
insert into k select 'credito_viejo',public.create_credit(gen_random_uuid()::text,'me','Archivado',null,'disbursement','2010-01-10','9500000000',108000,
 '8583006947708344','103835800',180,'2010-02-10',10,null,null);
select public.archive_credit(gen_random_uuid()::text,pg_temp.id('credito_viejo'),1);
insert into k select 'credito_pagado',public.create_credit(gen_random_uuid()::text,'me','Pagado',null,'disbursement','2010-01-10','9500000000',108000,
 '8583006947708344','103835800',180,'2010-02-10',10,null,null);
-- «Pagado» lo pone un evento de la 009; aquí basta la marca de estado, escrita como dueño.
reset role;
update juntia_data.credits set status='paid',paid_at=now() where id=pg_temp.id('credito_pagado');
select tests.authenticate_as('a0120000-0000-4000-8000-0000000000a1');
select is(pg_temp.one('me','expense_monthly',jsonb_build_object('rule_id',pg_temp.id(x.n),'amount_minor','0')),x.want,'elegible · recurrencia: '||x.why)
 from (values ('terminada','JT925|projectionReferenceNotFound','terminada a mano'),
  ('fin_ayer','JT925|projectionReferenceNotFound','con su última instancia ayer'),
  ('fin_hoy','ok','con su última instancia hoy, sin resolver'),
  ('fin_resuelta','JT925|projectionReferenceNotFound','con su última instancia de hoy ya omitida'),
  ('fin_manana','ok','con su última instancia mañana'),
  ('fin_luego','ok','con instancias por delante'),('pausada','ok','en pausa')) x(n,want,why);
select is(pg_temp.one('me','goal_contribution',jsonb_build_object('goal_id',pg_temp.id('meta_vieja'),'amount_minor','100','frequency','once')),
 'JT925|projectionReferenceNotFound','elegible · meta archivada');
select is(pg_temp.one('me','asset_value',jsonb_build_object('item_id',pg_temp.id('bien_viejo'),'amount_minor','100')),
 'JT925|projectionReferenceNotFound','elegible · bien archivado');
select is(pg_temp.one('me','credit_extra_payment',jsonb_build_object('credit_id',pg_temp.id(x.n),'amount_minor','100','frequency','once','credit_mode','term')),
 'JT925|projectionReferenceNotFound','elegible · crédito '||x.why) from (values ('credito_viejo','archivado'),('credito_pagado','pagado')) x(n,why);

-- =====================================================================================================================
-- Escenarios: nombre, horizonte y tope de 10 por contexto.
-- =====================================================================================================================
select is(pg_temp.err($q$select public.projection_save_scenario(gen_random_uuid()::text,'me','  ',12,'[]')$q$),'JT923|projectionInvalid|name','nombre vacío');
select is(pg_temp.err($q$select public.projection_save_scenario(gen_random_uuid()::text,'me',repeat('a',61),12,'[]')$q$),'JT923|projectionInvalid|name','nombre de 61');
select is(pg_temp.err($q$select public.projection_save_scenario(gen_random_uuid()::text,'me','H',61,'[]')$q$),'JT923|projectionInvalid|horizonMonths','horizonte 61');
select is(pg_temp.err($q$select public.projection_save_scenario(gen_random_uuid()::text,'me','H',0,'[]')$q$),'JT923|projectionInvalid|horizonMonths','horizonte 0');
select lives_ok(format($q$select public.projection_save_scenario(gen_random_uuid()::text,'me','Escenario %s',60,'[]')$q$,i),'escenario '||i) from generate_series(1,10) i;
select is(pg_temp.err($q$select public.projection_save_scenario(gen_random_uuid()::text,'me',' Escenario 1 ',12,'[]')$q$),'JT926|projectionScenarioLimit|','el undécimo');
select lives_ok($q$select public.projection_save_scenario(gen_random_uuid()::text,'us','Escenario 1',12,'[]')$q$,'el tope es por contexto y el nombre también');
select is(pg_temp.err($q$select public.projection_save_scenario(gen_random_uuid()::text,'us',' Escenario 1 ',12,'[]')$q$),'JT927|projectionNameTaken|','nombre repetido, recortado');

-- =====================================================================================================================
-- E10e: un ajuste sin cambios cuyo elemento desapareció se conserva; cambiarlo lo revalida. Ningún supuesto bloquea.
-- =====================================================================================================================
insert into k select 'seguro',public.create_recurring_rule(gen_random_uuid()::text,'expense','us',null,'month',1,pg_temp.day(1)::text,
 jsonb_build_object('ref_day',extract(day from pg_temp.day(1))::int),null,null,
 '{"name":"Seguro","amount_kind":"fixed","amount_minor":"5000000","category_id":"home","payer_user_id":"a0120000-0000-4000-8000-0000000000a1","split_mode":"equal","parts":{"a0120000-0000-4000-8000-0000000000a1":"2500000","b0120000-0000-4000-8000-0000000000a2":"2500000"}}');
insert into k select 'adj_seguro',pg_temp.adj('expense_monthly',jsonb_build_object('rule_id',pg_temp.id('seguro'),'amount_minor','0'));
insert into k select 'adj_casa',pg_temp.adj('asset_value',jsonb_build_object('item_id',pg_temp.id('casa_nos'),'amount_minor','100','position',2));
insert into k select 'e10',public.projection_save_scenario(gen_random_uuid()::text,'us','E10',12,
 (select jsonb_build_array((select v from k where name='adj_seguro'),(select v from k where name='adj_casa'))));
select lives_ok(format($q$select public.delete_recurring_rule(gen_random_uuid()::text,%L,1,public.recurring_end_preview(%L,'delete',null)->'expected')$q$,
 pg_temp.id('seguro'),pg_temp.id('seguro')),'borrar la recurrencia apuntada no se bloquea');
select lives_ok(format($q$select public.archive_net_worth_item(gen_random_uuid()::text,%L,1)$q$,pg_temp.id('casa_nos')),'archivar el bien apuntado no se bloquea');
select is(pg_temp.err(format($q$select public.projection_save_scenario(gen_random_uuid()::text,'us','E10',24,%L::jsonb,%L,1)$q$,
 jsonb_build_array((select v||'{"position":2}' from k where name='adj_seguro'),(select v||'{"position":1}' from k where name='adj_casa')),
 (select v->>'scenario_id' from k where name='e10'))),'ok','E10e · sin cambios (solo de posición) se conserva al guardar');
select is((select count(*)::int from juntia_data.projection_adjustments where scenario_id=(select (v->>'scenario_id')::uuid from k where name='e10')),2,
 'E10e · los dos ajustes siguen');
select is(split_part(pg_temp.err(format($q$select public.projection_save_scenario(gen_random_uuid()::text,'us','E10',24,%L::jsonb,%L,2)$q$,
 jsonb_build_array((select v||'{"amount_minor":"100"}' from k where name='adj_seguro')),(select v->>'scenario_id' from k where name='e10'))),'|',1),
 'JT925','E10e · cambiado, se revalida');

-- =====================================================================================================================
-- La marca (C-10): recurrencia de gasto fija sin crédito y bien activo del mismo contexto.
-- =====================================================================================================================
select is(pg_temp.mark(pg_temp.id('rango'),pg_temp.id('casa')),'JT929','marca · importe en rango');
select is(pg_temp.mark(pg_temp.id('sueldo'),pg_temp.id('casa')),'JT929','marca · un ingreso');
select is(pg_temp.mark(pg_temp.id('cuota'),pg_temp.id('casa')),'JT929','marca · la recurrencia de un crédito');
select is(pg_temp.mark(pg_temp.id('gym'),pg_temp.id('cuenta')),'JT929','marca · una cuenta no es un bien');
select is(pg_temp.mark(pg_temp.id('gym'),pg_temp.id('casa_nos')),'JT925','marca · bien de otro contexto');
select is(pg_temp.mark(pg_temp.id('gym'),gen_random_uuid()),'JT925','marca · bien inexistente');
select is(pg_temp.mark(gen_random_uuid(),pg_temp.id('casa')),'JT925','marca · regla inexistente');
select is(pg_temp.mark(pg_temp.id('gym'),null),'JT923','marca · nada que quitar');
select is(pg_temp.mark(pg_temp.id('gym'),pg_temp.id('casa')),'ok','marca · creada');
select is(pg_temp.mark(pg_temp.id('gym'),pg_temp.id('casa')),'JT922','marca · ya había una');
select is(pg_temp.mark(pg_temp.id('gym'),null,1),'ok','marca · quitada');
select is((select (item_id is null and version=2) from juntia_data.projection_asset_payment_marks where rule_id=pg_temp.id('gym')),true,'marca · la fila queda, versión 2');
select is(pg_temp.mark(pg_temp.id('gym'),pg_temp.id('casa'),1),'JT922','marca · versión vieja');
select is(pg_temp.mark(pg_temp.id('gym'),null,2),'JT923','marca · ya estaba quitada');

-- =====================================================================================================================
-- Sin escrituras directas como authenticated, y lo que ponen los check aunque escriba el dueño.
-- =====================================================================================================================
select is(split_part(pg_temp.err(q),'|',1),'42501','sin escritura directa: '||q) from unnest(array[
 'insert into juntia_data.projection_scenarios(owner_user_id,name,horizon_months,created_by,updated_by) values(auth.uid(),''x'',12,auth.uid(),auth.uid())',
 'update juntia_data.projection_adjustments set position=2',
 'delete from juntia_data.projection_asset_payment_marks',
 'insert into juntia_data.projection_base_assumptions(owner_user_id) values(auth.uid())',
 'truncate juntia_data.projection_scenarios']) q;
reset role;

create function pg_temp.assume(p_extra jsonb) returns text language sql
 return split_part(pg_temp.err(format($q$insert into juntia_data.projection_base_assumptions
  select * from jsonb_populate_record(null::juntia_data.projection_base_assumptions,%L::jsonb)$q$,
  jsonb_build_object('id',gen_random_uuid(),'owner_user_id','a0120000-0000-4000-8000-0000000000a1','start_groups',array['on_demand'],
   'other_expenses_kind','none','include_partner_share',true,'default_horizon_months',12,'declared_on',current_date,
   'author_user_id','a0120000-0000-4000-8000-0000000000a1','created_at',now())||p_extra)),'|',1);
select is(pg_temp.assume('{}'),'ok','supuestos · una fila válida');
select is(pg_temp.assume(x.extra),'23514','supuestos · '||x.why) from (values
 ('{"group_id":"90120000-0000-4000-8000-0000000000a0"}'::jsonb,'dueño y pareja a la vez'),
 ('{"owner_user_id":null}','sin dueño ni pareja'),
 ('{"start_groups":null}','Yo sin grupos'),
 ('{"start_groups":[]}','grupos vacíos'),
 ('{"start_groups":["on_demand","on_demand"]}','grupo repetido'),
 ('{"start_groups":["otro"]}','grupo desconocido'),
 ('{"start_groups":["on_demand",null]}','grupo nulo'),
 ('{"include_partner_share":null}','Yo sin «tu parte»'),
 ('{"other_expenses_kind":"fixed"}','fijo sin importe'),
 ('{"other_expenses_kind":"range","other_expenses_min_minor":200,"other_expenses_max_minor":200}','rango sin recorrido'),
 ('{"other_expenses_minor":100}','importe con «none»'),
 ('{"default_horizon_months":61}','horizonte 61'),
 ('{"owner_user_id":null,"group_id":"90120000-0000-4000-8000-0000000000a0"}','Nosotros con grupos')) x(extra,why);
select is(pg_temp.assume('{"owner_user_id":null,"group_id":"90120000-0000-4000-8000-0000000000a0","start_groups":null,"include_partner_share":null}'),'ok','supuestos · Nosotros');
select is(split_part(pg_temp.err($q$insert into juntia_data.projection_adjustments(id,scenario_id,position,kind,amount_minor,starts_on,created_by)
  select gen_random_uuid(),s.id,1,'invest',0,current_date,s.created_by from juntia_data.projection_scenarios s limit 1$q$),'|',1),'23514',
 'el check de importe cero rige también para el dueño');

set constraints juntia_data.projection_adjustments_positions immediate;
select is(split_part(pg_temp.err($q$insert into juntia_data.projection_adjustments
  select * from jsonb_populate_record(null::juntia_data.projection_adjustments,
   (select to_jsonb(a)||jsonb_build_object('id',gen_random_uuid()) from juntia_data.projection_adjustments a limit 1))$q$),'|',1),'23505',
 'dos ajustes no comparten posición en un escenario, tampoco escritos por el dueño');

select * from finish();
rollback;
