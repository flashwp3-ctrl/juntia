-- 011 · Flujo y liquidez · pgTAP de las tablas (PR A, T005). ADR-024 §6; data-model.md. Filas insertadas como dueño de las
-- tablas (postgres) para los check y las FK; los triggers (que eximen al dueño) como juntia_writer. Vínculo meta–cuenta: una
-- fila por meta, cuenta de clase account, mismo contexto, versión de 1 en 1, sin delete, desvincular deja item_id nulo y
-- conserva la fila. Gasto esencial: dueño XOR pareja, mayor que cero, múltiplo de 100, con tope, sin fecha futura, solo
-- inserción. Todo ficticio. Termina en rollback.
begin;
select no_plan();
set local timezone to 'America/Bogota';

select tests.create_user('a0110000-0000-4000-8000-00000000000a','ana.flujo@seed.test');
select tests.create_user('b0110000-0000-4000-8000-00000000000b','bruno.flujo@seed.test');
select tests.create_user('c0110000-0000-4000-8000-00000000000c','carla.flujo@seed.test');
select tests.seed_couple('90110000-0000-4000-8000-000000000001','a0110000-0000-4000-8000-00000000000a','b0110000-0000-4000-8000-00000000000b');

create temp table c as select 'a0110000-0000-4000-8000-00000000000a'::uuid as ana,'b0110000-0000-4000-8000-00000000000b'::uuid as bruno,
 'c0110000-0000-4000-8000-00000000000c'::uuid as carla,'90110000-0000-4000-8000-000000000001'::uuid as g;

create function pg_temp.err(q text) returns text language plpgsql as $$
declare st text; det text;
begin
 execute q; return 'ok';
exception when others then
 get stacked diagnostics st=returned_sqlstate,det=pg_exception_detail;
 return st||case when st like 'JT%' and coalesce(det,'')<>'' then '|'||det else '' end;
end $$;
grant execute on function pg_temp.err(text) to juntia_writer;
create temp table wres(n serial,d text,have text,want text);
grant insert,select on wres to juntia_writer;
grant usage on sequence wres_n_seq to juntia_writer;
create function pg_temp.wtry(p_d text,p_q text,p_want text) returns void language sql
 as $w$ insert into wres(d,have,want) values(p_d,pg_temp.err(p_q),p_want) $w$;
grant execute on function pg_temp.wtry(text,text,text) to juntia_writer;

-- Metas (como dueño): de Yo de Ana (g1..g4), de Nosotros (g5, g6) y de Yo de Bruno (g9).
insert into juntia_data.savings_goals(id,owner_user_id,group_id,name,goal_type,target_minor,created_by,updated_by) values
 ('d0110000-0000-4000-8000-000000000001',(select ana from c),null,'Fondo de emergencia','emergency',1000000000,(select ana from c),(select ana from c)),
 ('d0110000-0000-4000-8000-000000000002',(select ana from c),null,'Viaje','travel',500000000,(select ana from c),(select ana from c)),
 ('d0110000-0000-4000-8000-000000000003',(select ana from c),null,'Carro','vehicle',900000000,(select ana from c),(select ana from c)),
 ('d0110000-0000-4000-8000-000000000004',(select ana from c),null,'Otra','other',100000000,(select ana from c),(select ana from c)),
 ('d0110000-0000-4000-8000-000000000005',null,(select g from c),'Emergencias de los dos','emergency',2000000000,(select ana from c),(select ana from c)),
 ('d0110000-0000-4000-8000-000000000006',null,(select g from c),'Casa','home',3000000000,(select ana from c),(select ana from c)),
 ('d0110000-0000-4000-8000-000000000009',(select bruno from c),null,'Lo de Bruno','other',100000000,(select bruno from c),(select bruno from c));
-- Elementos de la 010 (como dueño): cuentas de Ana (e1, e2), un bien de Ana (e3), una cuenta de Nosotros (e4), una cuenta
-- archivada de Ana (e5) y una cuenta de Bruno (e9).
insert into juntia_data.net_worth_items(id,owner_user_id,group_id,item_class,item_type,name,status,archived_at,created_by,updated_by) values
 ('e0110000-0000-4000-8000-000000000001',(select ana from c),null,'account','savings','Ahorros','active',null,(select ana from c),(select ana from c)),
 ('e0110000-0000-4000-8000-000000000002',(select ana from c),null,'account','cdt','CDT','active',null,(select ana from c),(select ana from c)),
 ('e0110000-0000-4000-8000-000000000003',(select ana from c),null,'asset','home','Apartamento','active',null,(select ana from c),(select ana from c)),
 ('e0110000-0000-4000-8000-000000000004',null,(select g from c),'account','checking','Cuenta de los dos','active',null,(select ana from c),(select ana from c)),
 ('e0110000-0000-4000-8000-000000000005',(select ana from c),null,'account','cash','Billetera vieja','archived',now(),(select ana from c),(select ana from c)),
 ('e0110000-0000-4000-8000-000000000009',(select bruno from c),null,'account','savings','Ahorros de Bruno','active',null,(select bruno from c),(select bruno from c));
insert into juntia_data.net_worth_item_shares(item_id,user_id,percent) values
 ('e0110000-0000-4000-8000-000000000004',(select ana from c),50),('e0110000-0000-4000-8000-000000000004',(select bruno from c),50);

-- =====================================================================================================================
-- goal_account_links: checks y FK como dueño.
-- =====================================================================================================================
create function pg_temp.link(p_goal text,p_item text,p_version integer default 1) returns text language sql
 return pg_temp.err(format($q$insert into juntia_data.goal_account_links(goal_id,item_id,version,created_by,updated_by)
  values(%L,%L,%s,'a0110000-0000-4000-8000-00000000000a','a0110000-0000-4000-8000-00000000000a')$q$,p_goal,p_item,p_version));
select is(pg_temp.link('d0110000-0000-4000-8000-000000000004','e0110000-0000-4000-8000-000000000001'),'ok','vínculo · dueño: meta de Yo con cuenta de Yo');
select is(pg_temp.link('d0110000-0000-4000-8000-000000000004','e0110000-0000-4000-8000-000000000002'),'23505','vínculo · una meta, a lo sumo una cuenta (PK)');
select is(pg_temp.link('d0110000-0000-4000-8000-0000000000ff','e0110000-0000-4000-8000-000000000001'),'23503','vínculo · una meta que existe');
select is(pg_temp.link('d0110000-0000-4000-8000-000000000003','e0110000-0000-4000-8000-0000000000ff'),'23503','vínculo · un elemento que existe');
select is(pg_temp.link('d0110000-0000-4000-8000-000000000003','e0110000-0000-4000-8000-000000000001',0),'23514','vínculo · versión mayor que cero');
select is(pg_temp.link('d0110000-0000-4000-8000-000000000003',null),'ok','vínculo · item_id nulo (desvinculada) admitido');
select is((select array_agg(indexdef order by indexname) from pg_indexes where schemaname='juntia_data' and tablename='goal_account_links' and indexname<>'goal_account_links_pkey'),
 array['CREATE INDEX goal_account_links_item ON juntia_data.goal_account_links USING btree (item_id) WHERE (item_id IS NOT NULL)'],
 'vínculo · índice por cuenta (apartado para metas)');

-- =====================================================================================================================
-- essential_expense_declarations: checks y FK como dueño.
-- =====================================================================================================================
create function pg_temp.ess(p_owner uuid,p_group uuid,p_amount bigint,p_day text default '2026-12-01',p_author uuid default 'a0110000-0000-4000-8000-00000000000a') returns text
 language sql return pg_temp.err(format($q$insert into juntia_data.essential_expense_declarations(owner_user_id,group_id,amount_minor,declared_on,author_user_id)
  values(%L,%L,%s,%L,%L)$q$,p_owner,p_group,p_amount,p_day,p_author));
select is(pg_temp.ess((select ana from c),null,195000000),'ok','esencial · una declaración de Yo de Ana');
select is(pg_temp.ess(null,(select g from c),300000000),'ok','esencial · una de Nosotros');
select is(pg_temp.ess(null,(select g from c),300000000,'2026-12-01',(select bruno from c)),'ok','esencial · en Nosotros, cualquiera de los dos (FR-074)');
select is(pg_temp.ess((select ana from c),(select g from c),100),'23514','esencial · no los dos contextos');
select is(pg_temp.ess(null,null,100),'23514','esencial · no ninguno');
select is(pg_temp.ess((select ana from c),null,0),'23514','esencial · mayor que cero');
select is(pg_temp.ess((select ana from c),null,-100),'23514','esencial · no negativo');
select is(pg_temp.ess((select ana from c),null,150),'23514','esencial · pesos enteros (múltiplo de 100)');
select is(pg_temp.ess((select ana from c),null,99999999900),'ok','esencial · el tope de un gasto');
select is(pg_temp.ess((select ana from c),null,100000000000),'23514','esencial · por encima del tope');
select is(pg_temp.ess((select ana from c),null,100,'2026-12-01',(select bruno from c)),'23514','esencial · en Yo, quien declara es la dueña');
select is(pg_temp.ess((select ana from c),null,100,null),'23502','esencial · con fecha');
select is(pg_temp.ess('d0110000-0000-4000-8000-0000000000ff',null,100,'2026-12-01','d0110000-0000-4000-8000-0000000000ff'),'23503','esencial · un usuario que existe');
select is((select array_agg(indexdef order by indexname) from pg_indexes where schemaname='juntia_data' and tablename='essential_expense_declarations' and indexname<>'essential_expense_declarations_pkey'),
 array['CREATE INDEX essential_expense_group ON juntia_data.essential_expense_declarations USING btree (group_id, declared_on DESC, created_at DESC, id DESC) WHERE (group_id IS NOT NULL)',
  'CREATE INDEX essential_expense_owner ON juntia_data.essential_expense_declarations USING btree (owner_user_id, declared_on DESC, created_at DESC, id DESC) WHERE (owner_user_id IS NOT NULL)'],
 'esencial · índices en el orden de la vigente (fecha, registro, id)');
-- DB-M3: el índice del vínculo vigente por movimiento, sobre la tabla de la 007.
select is((select indexdef from pg_indexes where schemaname='juntia_data' and indexname='recurring_occurrence_links_transaction'),
 'CREATE INDEX recurring_occurrence_links_transaction ON juntia_data.recurring_occurrence_links USING btree (transaction_id) WHERE (superseded_at IS NULL)',
 'vínculo de Recurrentes · índice parcial por movimiento');

-- =====================================================================================================================
-- Triggers como juntia_writer (no dueño), con permisos y políticas temporales que deshace el rollback.
-- =====================================================================================================================
grant update,delete on juntia_data.goal_account_links,juntia_data.essential_expense_declarations to juntia_writer;
create policy tmp_writer_delete on juntia_data.goal_account_links for delete to juntia_writer using (true);
create policy tmp_writer_delete on juntia_data.essential_expense_declarations for delete to juntia_writer using (true);
create policy tmp_writer_upd on juntia_data.essential_expense_declarations for update to juntia_writer using (true) with check (true);
select set_config('request.jwt.claims',jsonb_build_object('sub',(select ana from c),'role','authenticated')::text,true);
set local role juntia_writer;
select pg_temp.wtry('vínculo · '||d,format($q$insert into juntia_data.goal_account_links(goal_id,item_id,version,created_by,updated_by)
 values(%L,%L,%s,'a0110000-0000-4000-8000-00000000000a','a0110000-0000-4000-8000-00000000000a')$q$,gl,it,ver),want) from (values
 ('d0110000-0000-4000-8000-000000000001','e0110000-0000-4000-8000-000000000001',1,'meta de Yo con cuenta de Yo','ok'),
 ('d0110000-0000-4000-8000-000000000005','e0110000-0000-4000-8000-000000000004',1,'meta de Nosotros con cuenta de Nosotros','ok'),
 ('d0110000-0000-4000-8000-000000000002','e0110000-0000-4000-8000-000000000001',2,'nace en versión 1','JT222'),
 ('d0110000-0000-4000-8000-000000000002','e0110000-0000-4000-8000-000000000003',1,'un bien no es una cuenta','JT906'),
 ('d0110000-0000-4000-8000-000000000002','e0110000-0000-4000-8000-000000000004',1,'meta de Yo con cuenta de Nosotros','JT906'),
 ('d0110000-0000-4000-8000-000000000006','e0110000-0000-4000-8000-000000000002',1,'meta de Nosotros con cuenta de Yo','JT906'),
 ('d0110000-0000-4000-8000-000000000002','e0110000-0000-4000-8000-000000000009',1,'la cuenta privada de Bruno no se ve','JT902'),
 ('d0110000-0000-4000-8000-000000000002','e0110000-0000-4000-8000-0000000000ee',1,'una cuenta inexistente, el mismo error','JT902'),
 ('d0110000-0000-4000-8000-000000000009','e0110000-0000-4000-8000-000000000001',1,'la meta privada de Bruno no se ve','JT901'),
 ('d0110000-0000-4000-8000-0000000000ee','e0110000-0000-4000-8000-000000000001',1,'una meta inexistente, el mismo error','JT901')) x(gl,it,ver,d,want);
select pg_temp.wtry('vínculo · cambiar de cuenta sube la versión de 1 en 1',$$update juntia_data.goal_account_links set item_id='e0110000-0000-4000-8000-000000000002',
 version=version+1,updated_by='a0110000-0000-4000-8000-00000000000a' where goal_id='d0110000-0000-4000-8000-000000000001'$$,'ok');
select pg_temp.wtry('vínculo · la versión no salta',$$update juntia_data.goal_account_links set version=version+2,updated_by='a0110000-0000-4000-8000-00000000000a'
 where goal_id='d0110000-0000-4000-8000-000000000001'$$,'JT222');
select pg_temp.wtry('vínculo · un update sin subirla',$$update juntia_data.goal_account_links set item_id='e0110000-0000-4000-8000-000000000001',
 updated_by='a0110000-0000-4000-8000-00000000000a' where goal_id='d0110000-0000-4000-8000-000000000001'$$,'JT222');
select pg_temp.wtry('vínculo · desvincular deja item_id nulo y sube la versión',$$update juntia_data.goal_account_links set item_id=null,version=version+1,
 updated_by='a0110000-0000-4000-8000-00000000000a' where goal_id='d0110000-0000-4000-8000-000000000001'$$,'ok');
select pg_temp.wtry('vínculo · cambiar a una cuenta de otro contexto',$$update juntia_data.goal_account_links set item_id='e0110000-0000-4000-8000-000000000004',
 version=version+1,updated_by='a0110000-0000-4000-8000-00000000000a' where goal_id='d0110000-0000-4000-8000-000000000001'$$,'JT906');
select pg_temp.wtry('vínculo · la meta no cambia',$$update juntia_data.goal_account_links set goal_id='d0110000-0000-4000-8000-000000000002',version=version+1,
 updated_by='a0110000-0000-4000-8000-00000000000a' where goal_id='d0110000-0000-4000-8000-000000000001'$$,'JT013');
select pg_temp.wtry('vínculo · el autor no cambia',$$update juntia_data.goal_account_links set created_by='b0110000-0000-4000-8000-00000000000b',version=version+1,
 updated_by='a0110000-0000-4000-8000-00000000000a' where goal_id='d0110000-0000-4000-8000-000000000001'$$,'JT013');
select pg_temp.wtry('vínculo · sin delete (la fila se conserva)',$$delete from juntia_data.goal_account_links where goal_id='d0110000-0000-4000-8000-000000000001'$$,'JT222');
-- El gasto esencial: solo inserción; sin fecha futura.
select pg_temp.wtry('esencial · con fecha de hoy en Bogotá',format($q$insert into juntia_data.essential_expense_declarations(owner_user_id,amount_minor,declared_on,author_user_id)
 values('a0110000-0000-4000-8000-00000000000a',195000000,%L,'a0110000-0000-4000-8000-00000000000a')$q$,(statement_timestamp() at time zone 'America/Bogota')::date),'ok');
select pg_temp.wtry('esencial · con fecha futura',format($q$insert into juntia_data.essential_expense_declarations(owner_user_id,amount_minor,declared_on,author_user_id)
 values('a0110000-0000-4000-8000-00000000000a',195000000,%L,'a0110000-0000-4000-8000-00000000000a')$q$,(statement_timestamp() at time zone 'America/Bogota')::date+1),
 'JT904|declaredOn');
select pg_temp.wtry('esencial · sin update',$$update juntia_data.essential_expense_declarations set amount_minor=amount_minor+100 where owner_user_id='a0110000-0000-4000-8000-00000000000a'$$,'JT222');
select pg_temp.wtry('esencial · sin delete',$$delete from juntia_data.essential_expense_declarations where owner_user_id='a0110000-0000-4000-8000-00000000000a'$$,'JT222');
reset role;
select is(w.have,w.want,w.d) from wres w order by w.n;
delete from wres;

select is((select row(item_id,version) from juntia_data.goal_account_links where goal_id='d0110000-0000-4000-8000-000000000001')::text,
 row(null::uuid,3)::text,'vínculo · tras desvincular, la fila sigue con item_id nulo y versión 3');
select throws_ok(format('truncate juntia_data.%I cascade',t),null,null,t||' · sin truncate')
 from unnest(array['goal_account_links','essential_expense_declarations']) t;
select is(pg_temp.err($$delete from juntia_data.essential_expense_declarations where owner_user_id='a0110000-0000-4000-8000-00000000000a'$$),'ok',
 'dueño de la tabla · exento (borrado de cuenta)');
select is(pg_temp.err($$insert into juntia_data.essential_expense_declarations(owner_user_id,amount_minor,declared_on,author_user_id)
 values('a0110000-0000-4000-8000-00000000000a',100,'2999-01-01','a0110000-0000-4000-8000-00000000000a')$$),'ok',
 'dueño de la tabla · exento también de la fecha (una carga restaurada no depende del reloj)');
select is(pg_temp.err($$delete from juntia_data.goal_account_links where goal_id='d0110000-0000-4000-8000-000000000001'$$),'ok',
 'dueño de la tabla · puede borrar un vínculo (borrado de cuenta)');

-- Ampliaciones: auditoría e idempotencia admiten lo nuevo y conservan lo anterior.
select ok(pg_get_constraintdef((select oid from pg_constraint where conrelid='juntia_data.audit_events'::regclass and conname='audit_events_entity_type_check'))
  ~ x,'auditoría · entity_type admite '||x) from unnest(array['''goal_account_link''','''essential_expense''','''net_worth_item''','''credit_event''','''distribution''']) x;
select ok(pg_get_constraintdef((select oid from pg_constraint where conrelid='juntia_data.audit_events'::regclass and conname='audit_events_action_check'))
  ~ x,'auditoría · action admite '||x) from unnest(array['''unlink''','''link''','''confirm''','''create''']) x;
select ok(pg_get_constraintdef((select oid from pg_constraint where conrelid='juntia_data.idempotency_records'::regclass and conname='idempotency_records_action_check'))
  ~ ('''' || x || ''''),'idempotencia · admite '||x) from unnest(array['link_goal_to_account','unlink_goal_from_account','declare_essential_expense',
  'create_net_worth_item','unlink_credit_from_item','create_credit','create_transaction']) x;

select * from finish();
rollback;
