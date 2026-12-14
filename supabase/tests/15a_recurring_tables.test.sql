-- 007 · Recurrentes · pgTAP de las tablas, los roles y el reloj (contracts/ci.md, `15a_recurring_tables`).
-- Secciones: «tablas» (T005, con la C1 definitiva), «roles y ancla» (T006) y «reloj e inventario» (T007).
-- Dataset ficticio de contracts/dataset.md (Sara, Tomás y Ana); fechas relativas al día real de la base (regla 12; R18).
-- Las escrituras de la app se hacen con las funciones reales, como cada persona; lo que se prueba por SQL directo se dice.
-- Todo corre en esta transacción, que termina en rollback.
begin;
select no_plan();
-- «Hoy» es el día de Bogotá (R18): current_date se evalúa en esa zona, también pasada la medianoche UTC.
set local timezone to 'America/Bogota';

-- =====================================================================================================================
-- Montaje, como dueño y con las funciones reales.
-- =====================================================================================================================
select tests.create_user('11111111-1111-4111-8111-111111111111','sara@seed.test');
select tests.create_user('22222222-2222-4222-8222-222222222222','tomas@seed.test');
select tests.create_user('33333333-3333-4333-8333-333333333333','ana@seed.test');
select tests.seed_couple('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222');
create temp table k(name text primary key, v jsonb);
grant all on k to authenticated,juntia_writer,juntia_recurring_anchor;
-- pgTAP vive en extensions: los roles internos necesitan usage para llamar a sus funciones (como 04_writer); se revoca al final.
grant usage on schema extensions to juntia_writer,juntia_recurring_anchor;

select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
-- Gimnasio (D-1): privado, mensual, día 5, con tres posiciones pasadas. Se confirma la primera: tiene historia.
insert into k select 'gym',public.create_recurring_rule(gen_random_uuid()::text,'expense','me',null,'month',1,((current_date-95)::text),
 '{"ref_day":5}',null,null,'{"name":"Gimnasio","amount_kind":"fixed","amount_minor":"12000000","category_id":"health"}');
insert into k select 'gym_c1',public.confirm_expense_occurrence(gen_random_uuid()::text,x.rule_id,x.position,x.planned_date,x.version_no,
 x.planned_date::text,null) from public.recurring_pending('me') x where x.rule_id=(select (v->>'rule_id')::uuid from k where name='gym')
 order by x.planned_date limit 1;
-- Seguro: privado, una sola fecha futura, sin historia; se pausa para que la cascada tenga una pausa que borrar.
insert into k select 'seguro',public.create_recurring_rule(gen_random_uuid()::text,'expense','me',null,'once',1,((current_date+20)::text),
 null,null,null,'{"name":"Seguro","amount_kind":"fixed","amount_minor":"100000","category_id":"health"}');
insert into k select 'seguro_p',public.pause_recurring_rule(gen_random_uuid()::text,(select (v->>'rule_id')::uuid from k where name='seguro'),1);
-- Internet (D-2): compartido, pagado por Sara, con reparto igual.
insert into k select 'internet',public.create_recurring_rule(gen_random_uuid()::text,'expense','us',null,'month',1,((current_date-40)::text),
 '{"ref_day":12}',null,null,'{"name":"Internet","amount_kind":"fixed","amount_minor":"9500000","category_id":"services",
 "payer_user_id":"11111111-1111-4111-8111-111111111111","split_mode":"equal",
 "parts":{"11111111-1111-4111-8111-111111111111":"4750000","22222222-2222-4222-8222-222222222222":"4750000"}}');
-- Moto (D-5): meta privada de Sara y su aporte programado, que nace con el ancla en la versión de la meta.
insert into k select 'moto',public.create_goal(gen_random_uuid()::text,'me','Moto','vehicle','500000000',null);
insert into k select 'aporte',public.create_recurring_rule(gen_random_uuid()::text,'goal_contribution','me',
 (select (v->>'id')::uuid from k where name='moto'),'month',1,((current_date+5)::text),'{"ref_day":10}',null,null,
 '{"name":"Ahorro moto","amount_kind":"fixed","amount_minor":"20000000","funding_mode":"reserved"}');
reset role;
create temp table ids as select
 (select (v->>'rule_id')::uuid from k where name='gym') gym,(select (v->>'rule_id')::uuid from k where name='seguro') seguro,
 (select (v->>'rule_id')::uuid from k where name='internet') internet,(select (v->>'rule_id')::uuid from k where name='aporte') aporte,
 (select (v->>'id')::uuid from k where name='moto') moto,
 (select (v->'movement'->>'transaction_id')::uuid from k where name='gym_c1') gym_tx;
grant select on ids to authenticated,juntia_writer,juntia_recurring_anchor;
select is((select v->>'state' from k where name='gym_c1'),'confirmed','montaje · la primera posición del Gimnasio quedó confirmada');

-- =====================================================================================================================
-- Sección «tablas» (T005).
-- =====================================================================================================================
-- Permisos: RLS activada, revoke all para public y anon, authenticated solo select y sin políticas de escritura.
select ok((select relrowsecurity from pg_class where oid=('juntia_data.'||t)::regclass),'tablas · RLS activada en '||t)
 from unnest(array['recurring_rules','recurring_rule_versions','recurring_rule_pauses','recurring_occurrences','recurring_occurrence_links']) t;
select is((select count(*) from unnest(array['recurring_rules','recurring_rule_versions','recurring_rule_pauses','recurring_occurrences',
  'recurring_occurrence_links']) t cross join unnest(array['anon','authenticated']) r cross join unnest(array['INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) p
  where has_table_privilege(r,'juntia_data.'||t,p)),0::bigint,'tablas · anon y authenticated sin ningún privilegio de escritura');
select is((select count(*) from unnest(array['recurring_rules','recurring_rule_versions','recurring_rule_pauses','recurring_occurrences',
  'recurring_occurrence_links']) t where has_table_privilege('anon','juntia_data.'||t,'SELECT')),0::bigint,'tablas · anon no lee');
select is((select count(*) from pg_policies where schemaname='juntia_data' and tablename like 'recurring%' and cmd<>'SELECT'
  and 'authenticated'=any(roles)),0::bigint,'tablas · ninguna política de escritura para authenticated');
select ok(not has_table_privilege('juntia_writer','juntia_data.'||t,'DELETE'),'tablas · juntia_writer sin delete sobre '||t)
 from unnest(array['recurring_rule_versions','recurring_rule_pauses','recurring_occurrences','recurring_occurrence_links']) t;
select ok(not has_column_privilege('juntia_writer','juntia_data.recurring_rules',c,'UPDATE'),'tablas · juntia_writer no actualiza '||c)
 from unnest(array['kind','owner_user_id','group_id','goal_id','unit','interval','origin_period_start','goal_ack_version']) c;
select ok(not has_column_privilege('juntia_writer','juntia_data.recurring_occurrences',c,'UPDATE'),'tablas · juntia_writer no actualiza la instancia: '||c)
 from unnest(array['planned_date','rule_version_no','position','rule_id']) c;
select is((select count(*) from pg_constraint c where c.contype='f' and c.confrelid='auth.users'::regclass and c.confdeltype<>'a'
  and c.conrelid in('juntia_data.recurring_rules'::regclass,'juntia_data.recurring_rule_versions'::regclass,'juntia_data.recurring_rule_pauses'::regclass,
   'juntia_data.recurring_occurrences'::regclass,'juntia_data.recurring_occurrence_links'::regclass)),0::bigint,
  'tablas · ninguna FK a auth.users tiene cascada ni set null');
select ok((select count(*) from pg_constraint c where c.contype='f' and c.confrelid='auth.users'::regclass
  and c.conrelid='juntia_data.recurring_rules'::regclass)>=4,'tablas · las columnas de personas de la regla referencian auth.users');

-- Índices.
select ok(exists(select 1 from pg_index i where i.indrelid='juntia_data.recurring_occurrence_links'::regclass and i.indisunique and i.indpred is null
  and i.indkey::text=(select attnum::text from pg_attribute where attrelid=i.indrelid and attname='transaction_id')),'tablas · unique (transaction_id)');
select ok(exists(select 1 from pg_index i where i.indrelid='juntia_data.recurring_occurrence_links'::regclass and i.indisunique and i.indpred is null
  and i.indkey::text=(select attnum::text from pg_attribute where attrelid=i.indrelid and attname='goal_entry_id')),'tablas · unique (goal_entry_id)');
select is((select pg_get_expr(indpred,indrelid) from pg_index where indexrelid='juntia_data.recurring_occurrence_links_current'::regclass),
  '(superseded_at IS NULL)','tablas · índice parcial del vínculo vigente');
select is((select pg_get_expr(indpred,indrelid) from pg_index where indexrelid='juntia_data.recurring_rule_pauses_one_open'::regclass),
  '(ended_on IS NULL)','tablas · índice parcial de una pausa abierta por regla');
select ok((select indisunique from pg_index where indexrelid='juntia_data.recurring_rule_pauses_one_open'::regclass),'tablas · la pausa abierta es única');

-- Restricciones por SQL directo, como dueño (las mismas que la app no puede saltarse).
select throws_ok($$insert into juntia_data.recurring_rules(kind,owner_user_id,group_id,unit,"interval",origin_period_start,start_date,created_by,updated_by)
  values('expense','11111111-1111-4111-8111-111111111111','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','month',1,current_date,current_date,
  '11111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-111111111111')$$,'23514',null,'tablas · XOR de contexto: dueña y pareja a la vez');
select throws_ok($$insert into juntia_data.recurring_rules(kind,owner_user_id,group_id,unit,"interval",origin_period_start,start_date,created_by,updated_by)
  values('expense',null,null,'month',1,current_date,current_date,'11111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-111111111111')$$,
  '23514',null,'tablas · XOR de contexto: ni dueña ni pareja');
select throws_ok($$insert into juntia_data.recurring_rules(kind,group_id,unit,"interval",origin_period_start,start_date,created_by,updated_by)
  values('income','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','month',1,current_date,current_date,'11111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-111111111111')$$,
  '23514',null,'tablas · group_id solo en expense (un ingreso compartido no existe)');
select throws_ok(format($$insert into juntia_data.recurring_rules(kind,owner_user_id,goal_id,unit,"interval",origin_period_start,start_date,created_by,updated_by)
  values('expense','11111111-1111-4111-8111-111111111111',%L,'month',1,current_date,current_date,'11111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-111111111111')$$,
  (select moto from ids)),'23514',null,'tablas · goal_id solo en goal_contribution');
select throws_ok($$insert into juntia_data.recurring_rules(kind,owner_user_id,unit,"interval",origin_period_start,start_date,created_by,updated_by)
  values('goal_contribution','11111111-1111-4111-8111-111111111111','month',1,current_date,current_date,'11111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-111111111111')$$,
  '23514',null,'tablas · un aporte exige goal_id');
select throws_ok($$insert into juntia_data.recurring_rules(kind,owner_user_id,unit,"interval",origin_period_start,start_date,end_date,occurrence_count,created_by,updated_by)
  values('expense','11111111-1111-4111-8111-111111111111','month',1,current_date,current_date,current_date+90,3,'11111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-111111111111')$$,
  '23514',null,'tablas · end_date XOR occurrence_count');
select throws_ok($$insert into juntia_data.recurring_rules(kind,owner_user_id,unit,"interval",origin_period_start,start_date,created_by,updated_by)
  values('expense','11111111-1111-4111-8111-111111111111','semimonth',2,current_date,current_date,'11111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-111111111111')$$,
  '23514',null,'tablas · quincenal solo con intervalo 1');
-- Versiones: nombre 1–60 y contratos de importe (ADR-017 §1, [V] 5; ADR-018 §1, [V] 7). Se insertan sobre el Gimnasio.
create temp table bad_versions(label text,payload jsonb,code text);
insert into bad_versions values
 ('nombre vacío','{"name":"","amount_kind":"fixed","amount_minor":100,"category_id":"health","ref_day":5}','23514'),
 ('nombre de 61 caracteres',jsonb_build_object('name',repeat('a',61),'amount_kind','fixed','amount_minor',100,'category_id','health','ref_day',5),'23514'),
 ('nombre con espacios alrededor','{"name":" Gym","amount_kind":"fixed","amount_minor":100,"category_id":"health","ref_day":5}','23514'),
 ('fixed sin importe','{"name":"G","amount_kind":"fixed","category_id":"health","ref_day":5}','23514'),
 ('fixed con rango','{"name":"G","amount_kind":"fixed","amount_minor":100,"amount_min_minor":100,"amount_max_minor":200,"category_id":"health","ref_day":5}','23514'),
 ('range con mínimo igual al máximo','{"name":"G","amount_kind":"range","amount_min_minor":200,"amount_max_minor":200,"category_id":"health","ref_day":5}','23514'),
 ('range con mínimo mayor','{"name":"G","amount_kind":"range","amount_min_minor":300,"amount_max_minor":200,"category_id":"health","ref_day":5}','23514'),
 ('importe sin centavos en cero','{"name":"G","amount_kind":"fixed","amount_minor":150,"category_id":"health","ref_day":5}','23514'),
 ('importe sobre el máximo','{"name":"G","amount_kind":"fixed","amount_minor":100000000000,"category_id":"health","ref_day":5}','23514'),
 -- El trigger de compatibilidad corre antes que los check: los casos con JT407 los para él.
 ('unknown en un gasto','{"name":"G","amount_kind":"unknown","category_id":"health","ref_day":5}','JT407'),
 ('gasto con tipo de ingreso','{"name":"G","amount_kind":"fixed","amount_minor":100,"category_id":"health","ref_day":5,"income_type":"usual","certainty":"fixed"}','JT407'),
 ('gasto sin categoría','{"name":"G","amount_kind":"fixed","amount_minor":100,"ref_day":5}','JT407'),
 ('gasto privado con pagador','{"name":"G","amount_kind":"fixed","amount_minor":100,"category_id":"health","ref_day":5,"payer_user_id":"11111111-1111-4111-8111-111111111111","split_mode":"equal"}','JT407'),
 ('día que no corresponde a la unidad','{"name":"G","amount_kind":"fixed","amount_minor":100,"category_id":"health","weekday":3}','JT407'),
 ('modo de financiación fuera de un aporte','{"name":"G","amount_kind":"fixed","amount_minor":100,"category_id":"health","ref_day":5,"funding_mode":"reserved"}','JT407');
select throws_ok(format($$insert into juntia_data.recurring_rule_versions(rule_id,version_no,effective_from_position,day_from_position,name,amount_kind,amount_minor,
  amount_min_minor,amount_max_minor,income_type,certainty,category_id,payer_user_id,split_mode,funding_mode,ref_day,weekday,created_by)
  select %L,9,9,9,x.name,x.amount_kind,x.amount_minor,x.amount_min_minor,x.amount_max_minor,x.income_type,x.certainty,x.category_id,x.payer_user_id,
  x.split_mode,x.funding_mode,x.ref_day,x.weekday,'11111111-1111-4111-8111-111111111111'
  from jsonb_populate_record(null::juntia_data.recurring_rule_versions,%L) x$$,(select gym from ids),b.payload),b.code,null,'tablas · versión rechazada: '||b.label)
 from bad_versions b;
-- Ingreso: estimado solo con rango; fijo solo con fijo; desconocido solo condicional (ADR-017 §1).
insert into juntia_data.recurring_rules(id,kind,owner_user_id,unit,"interval",origin_period_start,start_date,created_by,updated_by)
 values('15a00001-0000-4000-8000-000000000001','income','11111111-1111-4111-8111-111111111111','month',1,date_trunc('month',current_date)::date,current_date,
 '11111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-111111111111');
select throws_ok($$insert into juntia_data.recurring_rule_versions(rule_id,version_no,effective_from_position,day_from_position,name,amount_kind,amount_minor,income_type,certainty,ref_day,created_by)
  values('15a00001-0000-4000-8000-000000000001',1,1,1,'Salario','fixed',100,'usual','estimated',1,'11111111-1111-4111-8111-111111111111')$$,'JT407',null,
  'tablas · ingreso estimado con importe fijo: rechazado');
select throws_ok($$insert into juntia_data.recurring_rule_versions(rule_id,version_no,effective_from_position,day_from_position,name,amount_kind,amount_min_minor,amount_max_minor,income_type,certainty,ref_day,created_by)
  values('15a00001-0000-4000-8000-000000000001',1,1,1,'Salario','range',100,200,'usual','fixed',1,'11111111-1111-4111-8111-111111111111')$$,'JT407',null,
  'tablas · ingreso fijo con rango: rechazado');
select throws_ok($$insert into juntia_data.recurring_rule_versions(rule_id,version_no,effective_from_position,day_from_position,name,amount_kind,income_type,certainty,ref_day,created_by)
  values('15a00001-0000-4000-8000-000000000001',1,1,1,'Salario','unknown','usual',null,1,'11111111-1111-4111-8111-111111111111')$$,'23514',null,
  'tablas · desconocido sin certeza condicional: rechazado');
select lives_ok($$insert into juntia_data.recurring_rule_versions(rule_id,version_no,effective_from_position,day_from_position,name,amount_kind,income_type,certainty,condition_text,ref_day,created_by)
  values('15a00001-0000-4000-8000-000000000001',1,1,1,'Bono','unknown','extraordinary','conditional','Si cumplo la meta',1,'11111111-1111-4111-8111-111111111111')$$,
  'tablas · ingreso condicional sin importe: aceptado');
-- Aporte: solo fixed (ADR-018 §1, [V] 7).
select throws_ok(format($$insert into juntia_data.recurring_rule_versions(rule_id,version_no,effective_from_position,day_from_position,name,amount_kind,amount_min_minor,amount_max_minor,funding_mode,ref_day,created_by)
  values(%L,9,9,9,'Ahorro','range',100,200,'reserved',10,'11111111-1111-4111-8111-111111111111')$$,(select aporte from ids)),'JT407',null,
  'tablas · aporte con rango: rechazado por el trigger (y, detrás, por el check de funding_mode)');
select throws_ok(format($$insert into juntia_data.recurring_rule_versions(rule_id,version_no,effective_from_position,day_from_position,name,amount_kind,amount_minor,ref_day,created_by)
  values(%L,9,9,9,'Ahorro','fixed',100,10,'11111111-1111-4111-8111-111111111111')$$,(select aporte from ids)),'JT407',null,
  'tablas · aporte sin modo de financiación: rechazado');

-- Triggers, como juntia_writer y como Sara (el dueño de la tabla pasaría por la excepción de la cascada).
set local "request.jwt.claims" = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}';
set local role juntia_writer;
-- Inmutabilidad del contexto y de la rejilla: la columna no tiene update para el writer (privilegio) y, para quien lo
-- tenga, el trigger la para; aquí se prueba el privilegio, y abajo el trigger como dueño del rol del ancla.
select throws_ok(format($$update juntia_data.recurring_rules set unit='week' where id=%L$$,(select gym from ids)),'42501',null,
  'tablas · la rejilla no cambia: unit sin update para juntia_writer');
-- Transición de lifecycle sin vuelta.
select lives_ok(format($$update juntia_data.recurring_rules set lifecycle='ended_manual',ended_on=current_date,ended_by='11111111-1111-4111-8111-111111111111' where id=%L$$,
  (select internet from ids)),'tablas · open → ended_manual: aceptado');
select throws_ok(format($$update juntia_data.recurring_rules set lifecycle='open',ended_on=null,ended_by=null where id=%L$$,(select internet from ids)),'JT222',null,
  'tablas · ended_manual → open: rechazado (sin vuelta)');
select throws_ok(format($$update juntia_data.recurring_rules set lifecycle='archived',archived_at=now(),ended_on=current_date,ended_by='11111111-1111-4111-8111-111111111111' where id=%L$$,
  (select internet from ids)),'JT222',null,'tablas · ended_manual → archived: rechazado');
-- Versiones de solo inserción.
select throws_ok(format($$update juntia_data.recurring_rule_versions set name=name where rule_id=%L$$,(select gym from ids)),'42501',null,
  'tablas · versiones sin update para juntia_writer');
-- Instancias: omitir, deshacer con unskipped_* (D7), cancelar sin vuelta; planned_date y la versión nunca cambian.
create temp table occ as select o.id,o.position from juntia_data.recurring_occurrences o where false;
reset role;
grant all on occ to juntia_writer;
insert into juntia_data.recurring_occurrences(id,rule_id,position,planned_date,rule_version_no,created_by)
 select gen_random_uuid(),(select gym from ids),p,current_date-200+p,1,'11111111-1111-4111-8111-111111111111' from generate_series(50,52) p;
insert into occ select o.id,o.position from juntia_data.recurring_occurrences o where o.rule_id=(select gym from ids) and o.position between 50 and 52;
set local role juntia_writer;
select lives_ok($$update juntia_data.recurring_occurrences set skipped_at=now(),skipped_by='11111111-1111-4111-8111-111111111111' where id=(select id from occ where position=50)$$,
  'tablas · instancia · omitir: aceptado');
select throws_ok($$update juntia_data.recurring_occurrences set unskipped_at=now(),unskipped_by='11111111-1111-4111-8111-111111111111' where id=(select id from occ where position=51)$$,
  'JT222',null,'tablas · instancia · unskipped_* fuera del deshacer: rechazado (D7)');
select lives_ok($$update juntia_data.recurring_occurrences set skipped_at=null,skipped_by=null,unskipped_at=now(),unskipped_by='11111111-1111-4111-8111-111111111111'
  where id=(select id from occ where position=50)$$,'tablas · instancia · deshacer la omisión con unskipped_*: aceptado');
select throws_ok($$update juntia_data.recurring_occurrences set unskipped_at=null,unskipped_by=null where id=(select id from occ where position=50)$$,'JT222',null,
  'tablas · instancia · borrar unskipped_* después: rechazado');
select lives_ok($$update juntia_data.recurring_occurrences set cancelled_at=now(),cancelled_by='11111111-1111-4111-8111-111111111111' where id=(select id from occ where position=52)$$,
  'tablas · instancia · cancelar: aceptado');
select throws_ok($$update juntia_data.recurring_occurrences set cancelled_at=null,cancelled_by=null where id=(select id from occ where position=52)$$,'JT222',null,
  'tablas · instancia · descancelar: rechazado (sin vuelta)');
select throws_ok($$update juntia_data.recurring_occurrences set planned_date=planned_date+1 where id=(select id from occ where position=51)$$,'42501',null,
  'tablas · instancia · planned_date sin update para juntia_writer');
select throws_ok($$delete from juntia_data.recurring_occurrences where id=(select id from occ where position=51)$$,'42501',null,
  'tablas · instancia · sin delete');
-- Vínculos: solo inserción, salvo superseded_at una vez.
select lives_ok(format($$update juntia_data.recurring_occurrence_links set superseded_at=now() where transaction_id=%L$$,(select gym_tx from ids)),
  'tablas · vínculo · superseded_at una vez: aceptado');
select throws_ok(format($$update juntia_data.recurring_occurrence_links set superseded_at=now()+interval '1 second' where transaction_id=%L$$,(select gym_tx from ids)),'JT222',null,
  'tablas · vínculo · superseded_at dos veces: rechazado');
-- Pausas: solo cierre, una vez.
select throws_ok(format($$update juntia_data.recurring_rule_pauses set ended_on=current_date,ended_by='11111111-1111-4111-8111-111111111111',started_on=started_on-1 where rule_id=%L$$,
  (select seguro from ids)),'42501',null,'tablas · pausa · started_on sin update para juntia_writer');
select throws_ok(format($$insert into juntia_data.recurring_rule_pauses(rule_id,reason,started_on,created_by) values(%L,'manual',current_date,'11111111-1111-4111-8111-111111111111')$$,
  (select seguro from ids)),'23505',null,'tablas · pausa · una sola abierta por regla');
reset role;

-- C1 definitiva (ADR-016 C1, casos 1 a 3, con la función real delete_recurring_rule).
create temp table c1_new_triggers as select t.tgrelid::regclass::text as rel,t.tgname from pg_trigger t
 where not t.tgisinternal and t.tgrelid in('juntia_data.recurring_rules'::regclass,'juntia_data.recurring_rule_versions'::regclass,
  'juntia_data.recurring_rule_pauses'::regclass,'juntia_data.recurring_occurrences'::regclass,'juntia_data.recurring_occurrence_links'::regclass);
select ok((select count(*) from c1_new_triggers)>=10,'C1 · los triggers de las cinco tablas existen');
set local "request.jwt.claims" = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}';
set local role juntia_writer;
select is((select count(*) from juntia_data.recurring_occurrence_links where transaction_id=(select gym_tx from ids)),1::bigint,
  'C1 · caso 1 · control: juntia_writer, como Sara, ve el vínculo');
select throws_ok(format($$delete from juntia_data.recurring_occurrence_links where transaction_id=%L$$,(select gym_tx from ids)),'42501',
  'permission denied for table recurring_occurrence_links','C1 · caso 1 · juntia_writer no borra un vínculo');
select ok(has_table_privilege('juntia_writer','juntia_data.recurring_rules','delete'),'C1 · caso 2 · control: juntia_writer tiene delete sobre la raíz');
select throws_ok(format($$delete from juntia_data.recurring_rules where id=%L$$,(select gym from ids)),'42501','recurrenceHasHistory',
  'C1 · caso 2 · una regla con historia no se borra por SQL directo (protección en la raíz)');
reset role;
select is((select jsonb_build_array((select count(*) from juntia_data.recurring_rules where id=(select gym from ids)),
  (select count(*) from juntia_data.recurring_occurrences where rule_id=(select gym from ids))>0,
  (select count(*) from juntia_data.recurring_occurrence_links l join juntia_data.recurring_occurrences o on o.id=l.occurrence_id where o.rule_id=(select gym from ids)))),
  '[1,true,1]'::jsonb,'C1 · caso 2 · la cascada no empezó');
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
select is(public.delete_recurring_rule(gen_random_uuid()::text,(select seguro from ids),2,'[]')->>'disposition','deleted',
  'C1 · caso 3 · la función borra la regla sin historia');
reset role;
select is((select jsonb_build_array((select count(*) from juntia_data.recurring_rules where id=(select seguro from ids)),
  (select count(*) from juntia_data.recurring_rule_versions where rule_id=(select seguro from ids)),
  (select count(*) from juntia_data.recurring_rule_pauses where rule_id=(select seguro from ids)))),'[0,0,0]'::jsonb,
  'C1 · caso 3 · la cascada borró la regla, su versión y su pausa');
select is((select count(*) from pg_trigger t join c1_new_triggers n on n.rel=t.tgrelid::regclass::text and n.tgname=t.tgname where t.tgenabled<>'O'),0::bigint,
  'C1 · ningún trigger se suspendió');
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
select is((public.delete_recurring_rule(gen_random_uuid()::text,(select gym from ids),1,
  public.recurring_end_preview((select gym from ids),'delete')->'expected'))->>'disposition','archived',
  'C1 · contraste · con historia, la función archiva en vez de borrar');
reset role;
select is((select lifecycle from juntia_data.recurring_rules where id=(select gym from ids)),'archived','C1 · contraste · la regla con historia sigue, archivada');

-- =====================================================================================================================
-- Sección «roles y ancla» (T006; research R20).
-- =====================================================================================================================
select is((select rolcanlogin or rolbypassrls or rolsuper or rolcreaterole or rolcreatedb from pg_roles where rolname=r),false,'roles · '||r||' sin login ni bypassrls')
 from unnest(array['juntia_goal_history','juntia_recurring_anchor']) r;
-- PostgreSQL 16 da al creador del rol una membresía implícita con admin option, sin inherit ni set: no permite actuar como el rol.
select is((select count(*) from pg_auth_members m join pg_roles g on g.oid=m.roleid where g.rolname=r and (m.inherit_option or m.set_option)),0::bigint,
  'roles · '||r||' sin miembros que puedan heredarlo o adoptarlo')
 from unnest(array['juntia_goal_history','juntia_recurring_anchor']) r;
select is((select count(*) from pg_auth_members m join pg_roles u on u.oid=m.member where u.rolname=r),0::bigint,'roles · '||r||' no es miembro de nadie (tampoco de juntia_writer)')
 from unnest(array['juntia_goal_history','juntia_recurring_anchor']) r;
-- Privilegios efectivos, uno por uno (tabla, columna, esquema y función), iguales a las listas de R20.
create temp view role_privs as
 select r.rolname,'table' kind,format('%s.%s',n.nspname,c.relname) obj,a.privilege_type priv
  from pg_class c join pg_namespace n on n.oid=c.relnamespace cross join lateral aclexplode(c.relacl) a join pg_roles r on r.oid=a.grantee
  where r.rolname in('juntia_goal_history','juntia_recurring_anchor')
 union all select r.rolname,'column',format('%s.%s.%s',n.nspname,c.relname,att.attname),a.privilege_type
  from pg_attribute att join pg_class c on c.oid=att.attrelid join pg_namespace n on n.oid=c.relnamespace cross join lateral aclexplode(att.attacl) a
  join pg_roles r on r.oid=a.grantee where r.rolname in('juntia_goal_history','juntia_recurring_anchor')
 union all select r.rolname,'schema',n.nspname,a.privilege_type from pg_namespace n cross join lateral aclexplode(n.nspacl) a join pg_roles r on r.oid=a.grantee
  where r.rolname in('juntia_goal_history','juntia_recurring_anchor')
 union all select r.rolname,'function',format('%s.%s',n.nspname,p.proname),a.privilege_type from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  cross join lateral aclexplode(p.proacl) a join pg_roles r on r.oid=a.grantee where r.rolname in('juntia_goal_history','juntia_recurring_anchor');
-- Fuera, lo que esta prueba concede para correr: las tablas temporales y el usage de extensions (pgTAP).
create temp view role_privs_final as select * from role_privs where obj !~ '^pg_temp' and obj<>'extensions';
select is((select jsonb_agg(kind||' '||obj||' '||priv order by kind,obj,priv) from role_privs_final where rolname='juntia_goal_history'),
 '["schema juntia_data USAGE","schema juntia_private USAGE","table juntia_data.goal_status_events INSERT"]'::jsonb,
 'roles · juntia_goal_history: exactamente usage en dos esquemas e insert en la historia');
select is((select jsonb_agg(kind||' '||obj||' '||priv order by kind,obj,priv) from role_privs_final where rolname='juntia_recurring_anchor'),
 '["column juntia_data.goal_status_events.goal_id SELECT","column juntia_data.goal_status_events.goal_version SELECT","column juntia_data.goal_status_events.occurred_at SELECT",
   "column juntia_data.goal_status_events.status SELECT","column juntia_data.recurring_rule_pauses.ended_by UPDATE","column juntia_data.recurring_rule_pauses.ended_on UPDATE",
   "column juntia_data.recurring_rules.goal_ack_version UPDATE","column juntia_data.savings_goals.group_id SELECT","column juntia_data.savings_goals.id SELECT",
   "column juntia_data.savings_goals.owner_user_id SELECT","column juntia_data.savings_goals.status SELECT","column juntia_data.savings_goals.version SELECT",
   "function juntia_private.current_uid EXECUTE","function juntia_private.lock_goal_resume EXECUTE","function juntia_private.today_bogota EXECUTE",
   "schema juntia_data USAGE","schema juntia_private USAGE",
   "table juntia_data.recurring_rule_pauses INSERT","table juntia_data.recurring_rule_pauses SELECT","table juntia_data.recurring_rules SELECT"]'::jsonb,
 'roles · juntia_recurring_anchor: exactamente la lista de R20');
select is((select array_agg(distinct p.polname::text order by p.polname::text) from pg_policy p cross join unnest(p.polroles) rr
  where rr=(select oid from pg_roles where rolname='juntia_goal_history')),array['goal_status_events_insert'],
  'roles · la única política de juntia_goal_history es la de inserción');
select is((select array_agg(c.relname::text order by c.relname::text) from pg_policy p join pg_class c on c.oid=p.polrelid cross join unnest(p.polroles) rr
  where rr=(select oid from pg_roles where rolname='juntia_recurring_anchor')),
  array['goal_status_events','recurring_rule_pauses','recurring_rule_pauses','recurring_rule_pauses','recurring_rules','recurring_rules','savings_goals'],
  'roles · juntia_recurring_anchor: políticas propias solo en las cuatro tablas de R20');
-- record_goal_status_event y goals_guard_version.
select ok((select prosecdef from pg_proc where oid='juntia_private.record_goal_status_event()'::regprocedure),'roles · record_goal_status_event es security definer');
select is((select pg_get_userbyid(proowner)::text from pg_proc where oid='juntia_private.record_goal_status_event()'::regprocedure),'juntia_goal_history',
  'roles · record_goal_status_event es de juntia_goal_history');
select is((select proconfig from pg_proc where oid='juntia_private.record_goal_status_event()'::regprocedure),array['search_path=""'],
  'roles · record_goal_status_event con search_path vacío');
select is((select count(*) from pg_proc p cross join lateral aclexplode(p.proacl) a where p.oid='juntia_private.record_goal_status_event()'::regprocedure
  and a.privilege_type='EXECUTE'),0::bigint,'roles · record_goal_status_event sin execute para nadie, tampoco su dueño');
select ok(exists(select 1 from pg_trigger where tgrelid='juntia_data.savings_goals'::regclass and tgname='goals_guard_version' and tgenabled='O'),
  'roles · goals_guard_version existe sobre savings_goals');
select ok(exists(select 1 from pg_trigger where tgrelid='juntia_data.savings_goals'::regclass and tgname='savings_goals_status_event' and tgenabled='O'),
  'roles · el trigger de la historia existe sobre savings_goals');
-- El ancla.
select ok(not (select prosecdef from pg_proc where oid='juntia_private.recurring_rules_anchor()'::regprocedure),'ancla · la función del trigger es security invoker');
set local "request.jwt.claims" = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}';
set local role juntia_writer;
select throws_ok(format($$update juntia_data.recurring_rules set goal_ack_version=goal_ack_version+1 where id=%L$$,(select aporte from ids)),'42501',
  'permission denied for table recurring_rules','ancla · update directo como juntia_writer: rechazado por privilegios');
set local juntia.restore_load = 'on';
select throws_ok(format($$insert into juntia_data.recurring_rules(kind,owner_user_id,goal_id,goal_ack_version,unit,"interval",origin_period_start,start_date,created_by,updated_by)
  values('goal_contribution','11111111-1111-4111-8111-111111111111',%L,99,'month',1,current_date,current_date,'11111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-111111111111')$$,
  (select moto from ids)),'JT407',null,'ancla · un insert como juntia_writer con juntia.restore_load activo falla (la excepción es solo del dueño)');
set local juntia.restore_load = '';
reset role;
-- Las cinco escrituras incorrectas, como el rol del ancla (membresía temporal del migrador, solo en esta transacción).
grant juntia_recurring_anchor to postgres;
create temp table anchor_before as select r.id,r.goal_ack_version,(select count(*) from juntia_data.recurring_rule_pauses p where p.rule_id=r.id) pauses
 from juntia_data.recurring_rules r where r.id in((select aporte from ids),(select internet from ids));
grant select on anchor_before to juntia_recurring_anchor;
-- La meta sube de versión (editada por Sara), para que avanzar al valor de la meta sea posible y superarlo, no.
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
select is((public.update_goal(gen_random_uuid()::text,(select moto from ids),1,'Moto nueva','vehicle','600000000',null))->>'version','2','ancla · la meta pasa a la versión 2');
select is((public.pause_recurring_rule(gen_random_uuid()::text,(select aporte from ids),1))->>'state','paused','ancla · el aporte queda en pausa manual');
reset role;
set local "request.jwt.claims" = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}';
set local role juntia_recurring_anchor;
select throws_ok(format($$update juntia_data.recurring_rules set goal_ack_version=2 where id=%L$$,(select aporte from ids)),'JT407',null,
  'ancla · cambiar con una pausa abierta: rechazado');
select throws_ok(format($$update juntia_data.recurring_rules set goal_ack_version=3 where id=%L$$,(select aporte from ids)),'JT407',null,
  'ancla · superar la versión de la meta: rechazado');
select throws_ok(format($$update juntia_data.recurring_rules set goal_ack_version=0 where id=%L$$,(select aporte from ids)),'JT407',null,
  'ancla · retroceder: rechazado');
reset role;
-- La regla que no es de aporte: el rol del ancla ni siquiera la ve para actualizar (política), y el trigger la para como dueño.
select throws_ok(format($$update juntia_data.recurring_rules set goal_ack_version=1 where id=%L$$,(select internet from ids)),'JT407',null,
  'ancla · ancla en una regla que no es de aporte: rechazado por el trigger (como dueño)');
-- Meta no activa: Sara la logra y se intenta mover el ancla.
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
select is((public.complete_goal(gen_random_uuid()::text,(select moto from ids),2))->>'status','completed','ancla · la meta queda lograda');
reset role;
update juntia_data.recurring_rule_pauses set ended_on=current_date,ended_by='11111111-1111-4111-8111-111111111111' where rule_id=(select aporte from ids) and ended_on is null;
set local "request.jwt.claims" = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}';
set local role juntia_recurring_anchor;
select throws_ok(format($$update juntia_data.recurring_rules set goal_ack_version=2 where id=%L$$,(select aporte from ids)),'JT407',null,
  'ancla · con la meta no activa: rechazado');
reset role;
select is((select goal_ack_version from juntia_data.recurring_rules where id=(select aporte from ids)),1,'ancla · el ancla sigue en 1 tras los cinco rechazos');
select is((select goal_ack_version from juntia_data.recurring_rules where id=(select internet from ids)),null::integer,'ancla · la regla de gasto sigue sin ancla');
revoke juntia_recurring_anchor from postgres;

-- resume_goal_contribution: execute solo para juntia_writer; invocación directa.
select ok(not has_function_privilege('authenticated','juntia_private.resume_goal_contribution(uuid)','EXECUTE'),'reanudar · authenticated no la ejecuta');
select is((select array_agg(a.grantee::regrole::text) from pg_proc p cross join lateral aclexplode(p.proacl) a where p.oid='juntia_private.resume_goal_contribution(uuid)'::regprocedure
  and a.privilege_type='EXECUTE'),array['juntia_writer'],'reanudar · execute solo para juntia_writer');
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
select throws_ok(format($$select juntia_private.resume_goal_contribution(%L)$$,(select aporte from ids)),'42501',null,'reanudar · authenticated: permiso denegado');
-- Una meta nueva, activa, con su aporte sin pausa.
insert into k select 'bici',public.create_goal(gen_random_uuid()::text,'me','Bici','vehicle','100000000',null);
insert into k select 'aporte2',public.create_recurring_rule(gen_random_uuid()::text,'goal_contribution','me',(select (v->>'id')::uuid from k where name='bici'),
 'month',1,((current_date+5)::text),'{"ref_day":10}',null,null,'{"name":"Ahorro bici","amount_kind":"fixed","amount_minor":"10000000","funding_mode":"reserved"}');
reset role;
set local "request.jwt.claims" = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}';
set local role juntia_writer;
select throws_ok(format($$select juntia_private.resume_goal_contribution(%L)$$,(select (v->>'rule_id')::uuid from k where name='aporte2')),'JT406','recurrenceNotEditable',
  'reanudar · invocación directa sin pausa que reanudar: rechazada');
reset role;
select is((select jsonb_build_array(r.goal_ack_version,(select count(*) from juntia_data.recurring_rule_pauses p where p.rule_id=r.id))
  from juntia_data.recurring_rules r where r.id=(select (v->>'rule_id')::uuid from k where name='aporte2')),'[1,0]'::jsonb,'reanudar · sin cambios tras el rechazo');
-- Con pausa: la meta sube de versión y la invocación directa hace la reanudación completa.
select tests.authenticate_as('11111111-1111-4111-8111-111111111111');
select is((public.pause_recurring_rule(gen_random_uuid()::text,(select (v->>'rule_id')::uuid from k where name='aporte2'),1))->>'state','paused','reanudar · pausa manual');
select is((public.update_goal(gen_random_uuid()::text,(select (v->>'id')::uuid from k where name='bici'),1,'Bici de ruta','vehicle','100000000',null))->>'version','2',
  'reanudar · la meta pasa a la versión 2');
reset role;
set local "request.jwt.claims" = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}';
set local role juntia_writer;
select lives_ok(format($$select juntia_private.resume_goal_contribution(%L)$$,(select (v->>'rule_id')::uuid from k where name='aporte2')),
  'reanudar · invocación directa con pausa: aceptada');
reset role;
select is((select jsonb_build_array(r.goal_ack_version,(select count(*) from juntia_data.recurring_rule_pauses p where p.rule_id=r.id and p.ended_on is null))
  from juntia_data.recurring_rules r where r.id=(select (v->>'rule_id')::uuid from k where name='aporte2')),'[2,0]'::jsonb,
  'reanudar · reanudación completa: pausa cerrada y ancla igual a la versión de la meta');

-- lock_goal_resume: execute solo para el rol del ancla (y su dueño) y no escribe nada.
select is((select array_agg(a.grantee::regrole::text order by a.grantee::regrole::text) from pg_proc p cross join lateral aclexplode(p.proacl) a
  where p.oid='juntia_private.lock_goal_resume(uuid)'::regprocedure and a.privilege_type='EXECUTE'),array['juntia_recurring_anchor','juntia_writer'],
  'lock_goal_resume · execute solo para juntia_recurring_anchor y su dueño, juntia_writer');
select is((select pg_get_userbyid(proowner)::text from pg_proc where oid='juntia_private.lock_goal_resume(uuid)'::regprocedure),'juntia_writer','lock_goal_resume · dueño juntia_writer');
create temp table counts_before as select (select count(*) from juntia_data.recurring_rules) a,(select count(*) from juntia_data.recurring_rule_pauses) b,
 (select count(*) from juntia_data.recurring_occurrences) c,(select count(*) from juntia_data.savings_goals) d,(select count(*) from juntia_data.goal_status_events) e,
 (select count(*) from juntia_data.audit_events) f,(select max(xmin::text::bigint) from juntia_data.recurring_rules) g;
grant juntia_recurring_anchor to postgres;
set local "request.jwt.claims" = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}';
set local role juntia_recurring_anchor;
select is((select goal_status||'/'||goal_version from juntia_private.lock_goal_resume((select (v->>'rule_id')::uuid from k where name='aporte2'))),'active/2',
  'lock_goal_resume · devuelve estado y versión de la meta');
reset role;
revoke juntia_recurring_anchor from postgres;
select is((select jsonb_build_array((select count(*) from juntia_data.recurring_rules),(select count(*) from juntia_data.recurring_rule_pauses),
  (select count(*) from juntia_data.recurring_occurrences),(select count(*) from juntia_data.savings_goals),(select count(*) from juntia_data.goal_status_events),
  (select count(*) from juntia_data.audit_events),(select max(xmin::text::bigint) from juntia_data.recurring_rules))),
  (select jsonb_build_array(a,b,c,d,e,f,g) from counts_before),'lock_goal_resume · no escribe nada');
select ok(not has_function_privilege('authenticated','juntia_private.lock_goal_resume(uuid)','EXECUTE'),'lock_goal_resume · authenticated no la ejecuta');

-- =====================================================================================================================
-- Sección «reloj e inventario» (T007; research R3, R18).
-- =====================================================================================================================
create temp view reads as
 select 'f' kind,p.oid,p.proname::text name,pg_get_functiondef(p.oid) def from pg_proc p where p.pronamespace='public'::regnamespace and p.proname in(
  'recurring_occurrences_between','recurring_rule_detail','recurring_pending','recurring_pending_counts','recurring_expense_total','recurring_end_preview',
  'recurring_link_search','recurring_link_suggestions')
 union all select 'v',c.oid,c.relname::text,pg_get_viewdef(c.oid) from pg_class c where c.relnamespace='public'::regnamespace and c.relname in(
  'recurring_rules_overview','occurrence_links','recurring_link_history');
select is((select count(*) from reads),11::bigint,'reloj · las once lecturas de contracts/db-api.md existen');
-- Ningún reloj de sustitución: ni tabla, ni función, ni parámetro.
select is((select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in('public','juntia_private','juntia_data')
  and p.proname ~* '(today|clock|now|fake|frozen|override)' and p.proname not in ('today_bogota','distribution_today')),0::bigint,
  'reloj · ninguna función de sustitución del reloj (distribution_today es la lectura canónica del día de 008, ADR-021 y F173-4)');
select is((select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in('public','juntia_private','juntia_data')
  and c.relname ~* '(today|clock|fake|frozen|time_override)'),0::bigint,'reloj · ninguna tabla de sustitución del reloj');
select is((select count(*) from pg_settings where name ~* '^juntia\.' and name ~* '(today|clock|now|date)'),0::bigint,'reloj · ningún parámetro de sustitución');
select is((select count(*) from pg_db_role_setting s cross join unnest(s.setconfig) c where c ~* '^juntia\.(today|clock|now|date)'),0::bigint,
  'reloj · ningún parámetro de sustitución por rol o base');
-- La forma canónica, tal como la deparsea PostgreSQL: ((clock_timestamp() AT TIME ZONE 'America/Bogota'::text))::date.
create temp table canon as select $c$((clock_timestamp() AT TIME ZONE 'America/Bogota'::text))::date$c$ as expr;
select ok(strpos(pg_get_functiondef('juntia_private.today_bogota()'::regprocedure),(select expr from canon))>0,
  'reloj · today_bogota usa la expresión canónica');
select ok(strpos(r.def,(select expr from canon))>0,'reloj · '||r.name||' escribe la expresión canónica')
 from reads r where r.name in('recurring_occurrences_between','recurring_rule_detail','recurring_pending','recurring_link_search','recurring_rules_overview');
select is((select count(*) from reads r where r.def ~* '(current_date|\mnow\(\)|localtimestamp|current_timestamp|transaction_timestamp|statement_timestamp)'),0::bigint,
  'reloj · ninguna lectura usa otro reloj');
select is((select count(*) from reads r where (length(r.def)-length(replace(r.def,'clock_timestamp()','')))/length('clock_timestamp()')
  <>(length(r.def)-length(replace(r.def,(select expr from canon),'')))/length((select expr from canon))),0::bigint,
  'reloj · cada clock_timestamp de las lecturas va en la forma canónica');
select is((select count(*) from pg_depend d join reads r on r.oid=case r.kind when 'f' then d.objid else (select ev_class from pg_rewrite where oid=d.objid) end
  where d.refobjid='juntia_private.today_bogota()'::regprocedure),0::bigint,'reloj · ninguna lectura de public depende de today_bogota()');
-- Inventario exacto de execute en juntia_private (C3 definitiva, puntos 4 y 5).
select is((select jsonb_agg(p.proname::text order by p.proname) from pg_proc p where p.pronamespace='juntia_private'::regnamespace
  and has_function_privilege('authenticated',p.oid,'EXECUTE') and p.proname ~ '(recurr|occurrence)'
  -- 011: la auxiliar de lectura de Flujo que da forma a las instancias no es de la 007 (la fija 01_privileges).
  and p.proname<>'cash_flow_occurrence_json'),
  '["change_recurring_frequency","confirm_contribution_occurrence","confirm_expense_occurrence","confirm_income_occurrence","create_recurring_rule","delete_recurring_rule",
    "end_recurring_rule","link_occurrence","pause_recurring_rule","recurring_positions","resume_recurring_rule","skip_occurrence","unskip_occurrence","update_recurring_rule"]'::jsonb,
  'inventario · authenticated: las trece escrituras de A1 y recurring_positions (la lista completa la fija 01_privileges)');
select is((select jsonb_agg(p.proname::text order by p.proname) from pg_proc p where p.pronamespace='juntia_private'::regnamespace
  and has_function_privilege('authenticated',p.oid,'EXECUTE')),
  '["accept_invitation","approve_usage_request","archive_credit","archive_goal","archive_net_worth_item","cancel_invitation","cancel_usage_request","cash_flow_occurrence_json","cash_flow_read_raise","change_recurring_frequency","clear_distribution_adjustment","close_outing","complete_first_entry",
    "complete_goal","confirm_contribution_occurrence","confirm_expense_occurrence","confirm_income_occurrence","contribute_to_goal","create_budget","create_capture_preset","create_capture_preset_from_transaction","create_credit","create_expense_with_goal",
    "create_expense_with_goal_in_outing","create_goal","create_invitation","create_net_worth_item","create_outing","create_recurring_rule","create_shared_expense","create_shared_expense_in_outing","create_transaction","create_transaction_in_outing",
    "credit_event_json","credit_json","credit_read_raise","credit_record_event","credit_shares_json","declare_essential_expense","delete_capture_preset","delete_outing","delete_recurring_rule","dismiss_home_pending","distribution_effective","distribution_executed","distribution_figures","distribution_raise","distribution_today",
    "end_recurring_rule","ensure_profile","is_couple_member","is_group_member","is_invited_to","link_credit_to_item","link_goal_to_account","link_occurrence","net_worth_item_json","net_worth_list_item_json","net_worth_read_raise","net_worth_shares_json","net_worth_snapshot_json","pause_recurring_rule","preview_invitation","projection_adjustment_json","projection_declare_base_assumptions","projection_delete_scenario","projection_read_raise","projection_save_scenario","projection_set_asset_mark","reclassify_to_shared",
    "record_net_worth_snapshots","recurring_positions","regenerate_invitation","register_settlement","reject_usage_request","remove_goal_usage","reopen_outing","resume_recurring_rule","save_distribution_adjustment","save_distribution_standing",
    "set_credit_shares","set_expense_outing","set_net_worth_item_shares","set_theme","shares_couple_with","skip_occurrence","tag_expenses","undo_reclassify_to_shared","unlink_credit_from_item","unlink_goal_from_account","unskip_occurrence","update_budget","update_capture_preset",
    "update_credit","update_display_name","update_goal","update_net_worth_item","update_outing","update_recurring_rule","update_shared_expense","update_transaction","void_credit_event","void_goal_entry","void_net_worth_snapshot","void_settlement","void_shared_expense",
    "void_transaction","withdraw_from_goal","write_status"]'::jsonb,
  'inventario · authenticated: la lista de antes más las trece escrituras, recurring_positions, dismiss_home_pending (PR B), las cuatro escrituras de los Atajos (PR C) y las ocho de la distribución de 008 (contracts/db-api.md), y las seis escrituras y cuatro auxiliares de lectura de Créditos (009), y las ocho escrituras y cinco auxiliares de lectura de Patrimonio (010), y las tres escrituras y dos auxiliares de lectura de Flujo (011), ni una más ni una menos');
select is((select jsonb_agg(p.proname::text order by p.proname) from pg_proc p where p.pronamespace='juntia_private'::regnamespace
  and has_function_privilege('juntia_writer',p.oid,'EXECUTE') and (p.proname ~ '(recurr|occurrence|today_bogota|goal_resume|goal_contribution|fresh_inner)')),
  '["assert_fresh_inner_write","change_recurring_frequency","confirm_contribution_occurrence","confirm_expense_occurrence","confirm_income_occurrence","create_recurring_rule",
    "delete_recurring_rule","end_recurring_rule","link_occurrence","lock_goal_resume","lock_recurring_rule","pause_recurring_rule","recurring_chain_walk","recurring_positions",
    "resume_goal_contribution","resume_recurring_rule","skip_occurrence","today_bogota","unskip_occurrence","update_recurring_rule"]'::jsonb,
  'inventario · juntia_writer: grupo 1, grupo 3 (today_bogota, la cadena, assert_fresh_inner_write, resume_goal_contribution), lock_recurring_rule, recurring_positions y, como dueño, lock_goal_resume');
select is((select jsonb_agg(p.proname::text order by p.proname) from pg_proc p where p.pronamespace='juntia_private'::regnamespace
  and has_function_privilege('juntia_recurring_anchor',p.oid,'EXECUTE')),'["current_uid","lock_goal_resume","today_bogota"]'::jsonb,
  'inventario · juntia_recurring_anchor: lock_goal_resume, current_uid y today_bogota (R20)');
select is((select count(*) from pg_roles r where has_function_privilege(r.oid,'juntia_private.record_goal_status_event()'::regprocedure,'EXECUTE') and not r.rolsuper),0::bigint,
  'inventario · nadie (salvo superusuario) ejecuta record_goal_status_event()');
select is((select array_agg(a.grantee::regrole::text order by a.grantee::regrole::text) from pg_proc p cross join lateral aclexplode(p.proacl) a
  where p.oid='juntia_private.today_bogota()'::regprocedure and a.privilege_type='EXECUTE' and a.grantee<>p.proowner),array['juntia_recurring_anchor','juntia_writer'],
  'inventario · today_bogota() solo para juntia_writer y el rol del ancla (sin authenticated)');
-- Las tres funciones de confirmar no tienen ningún bloque EXCEPTION (F141-27).
select ok(pg_get_functiondef(('juntia_private.'||f)::regproc) !~* '\mexception\s+when','inventario · '||f||' sin bloque EXCEPTION')
 from unnest(array['confirm_expense_occurrence','confirm_income_occurrence','confirm_contribution_occurrence']) f;
-- F143-3: ninguna escritura fija «hoy» antes de esperar. El declare no lee el reloj, y la primera lectura del reloj del
-- cuerpo va después del primer bloqueo (pareja, meta, regla o ancla), para que una espera que cruza la medianoche use
-- el día de después de la espera.
create temp table writes as select f,pg_get_functiondef(('juntia_private.'||f)::regproc) def from unnest(array['create_recurring_rule','update_recurring_rule',
 'change_recurring_frequency','pause_recurring_rule','resume_recurring_rule','end_recurring_rule','delete_recurring_rule','confirm_expense_occurrence',
 'confirm_income_occurrence','confirm_contribution_occurrence','link_occurrence','skip_occurrence','unskip_occurrence','resume_goal_contribution']) f;
select ok(coalesce(substring(w.def from '\$function\$(.*?)\mbegin\M'),'') !~* '(today_bogota|clock_timestamp|current_date|\mnow\()',
  'reloj · '||w.f||': el declare no lee el reloj') from writes w;
select ok(strpos(w.def,'today_bogota()')=0 or strpos(w.def,'today_bogota()')>least(nullif(strpos(w.def,'lock_recurring_rule('),0),nullif(strpos(w.def,'lock_planning_goal('),0),
  nullif(strpos(w.def,'lock_active_couple('),0),nullif(strpos(w.def,'lock_goal_resume('),0)),
  'reloj · '||w.f||': «hoy» se lee después del primer bloqueo') from writes w;

revoke usage on schema extensions from juntia_writer,juntia_recurring_anchor;
select * from finish();
rollback;
