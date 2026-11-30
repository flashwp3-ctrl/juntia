-- 006 · Planes · migración 2 (PR A; T031). Rol juntia_outing_relay y Mover a Pareja con planes. ADR-015 §5; research R6,
-- R7, R9; F125-3, F125-5, F125-18, F125-22, F127-3. Los cuerpos de reclassify_to_shared y undo_reclassify_to_shared se
-- copian literal de 20261106000400_shared_money_functions.sql (líneas 186–254); lo nuevo va marcado con «006».
-- Firmas, errores, idempotencia, envoltorios y execute no cambian.

-- 1. El rol: sin login ni privilegios administrativos. Los roles sobreviven a `db reset`, así que se crea si falta. No se
--    hace ALTER ROLE: en Supabase alojado, nombrar SUPERUSER o BYPASSRLS exige ser superusuario. 14c comprueba el catálogo.
do $$ begin
 if not exists(select 1 from pg_roles where rolname='juntia_outing_relay') then
  create role juntia_outing_relay nologin nobypassrls nosuperuser nocreatedb nocreaterole noreplication;
 end if;
end $$;

-- 2. Hereda exactamente juntia_writer (privilegios y políticas `to juntia_writer`), sin ADMIN OPTION.
grant juntia_writer to juntia_outing_relay with inherit true;

-- 3. Permisos temporales del migrador (PostgreSQL los exige para crear y transferir funciones en juntia_private).
grant create on schema juntia_private to juntia_writer,juntia_outing_relay;
grant juntia_outing_relay to postgres;

-- 4. Las dos funciones, con el paso de etiqueta de research R7.
create or replace function juntia_private.reclassify_to_shared(p_idempotency_key text,p_transaction_id uuid,p_expected_version integer,p_split_mode text,p_split_percents smallint[],p_parts jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=juntia_private.current_uid(); gid uuid; saved jsonb; n integer; amount bigint; day date;
 tx juntia_data.transactions; original juntia_data.transactions; settlement juntia_data.settlements; member record;
 result_value jsonb; before_value jsonb; restored_id uuid; debtor uuid; creditor uuid; pending numeric:=0; written_at timestamptz;
 -- 006
 plan juntia_data.outings; carried juntia_data.outings; dropped boolean:=false;
begin
 saved:=juntia_private.begin_write('reclassify_to_shared',p_idempotency_key,jsonb_build_object('transaction_id',p_transaction_id,'expected_version',p_expected_version,'split_mode',p_split_mode,'split_percents',p_split_percents,'parts',p_parts)); if saved is not null then return saved; end if;
 begin gid:=juntia_private.lock_active_couple();
 exception when sqlstate 'JT105' then raise exception using errcode='JT115',message='moveNotAllowed'; end;

 select * into original from juntia_data.transactions where id=p_transaction_id and group_id is null and owner_user_id=uid for update;
 if not found then raise exception using errcode='JT010',message='transactionNotFound'; end if;
 if original.status<>'active' or original.type<>'expense' then raise exception using errcode='JT115',message='moveNotAllowed'; end if;
 if original.version is distinct from p_expected_version then raise exception using errcode='JT011',message='versionConflict'; end if;
 if juntia_private.transaction_goal_funded(original.id) then raise exception using errcode='JT116',message='moveFundedByGoal'; end if;
 perform juntia_private.validate_shared_split(gid,original.amount_minor,uid,p_split_mode,p_split_percents,p_parts);
 -- 006 (R7, R9): el plan del privado, bloqueado después de la pareja y del gasto. Un plan privado cerrado se rechaza
 -- antes de anular nada; uno privado activo no pasa al compartido (outing_dropped); uno compartido de esta pareja,
 -- activo o cerrado, pasa al gasto nuevo.
 select o.* into plan from juntia_data.outing_transactions ot join juntia_data.outings o on o.id=ot.outing_id where ot.transaction_id=original.id;
 if found then
  select * into plan from juntia_data.outings where id=plan.id for update;
  if plan.group_id is null then
   if plan.status='closed' then raise exception using errcode='JT302',message='outingClosed'; end if;
   dropped:=true;
  elsif plan.group_id=gid then
   carried:=plan;
  end if;
 end if;
 before_value:=to_jsonb(original)||jsonb_build_object('amount_minor',original.amount_minor::text);
 written_at:=clock_timestamp();
 insert into juntia_data.transactions(type,created_by,group_id,payer_user_id,amount_minor,category_id,transaction_date,description,split_mode,split_percents,moved_from_transaction_id,updated_by,created_at,updated_at)
 values('expense',uid,gid,uid,original.amount_minor,original.category_id,original.transaction_date,original.description,p_split_mode,p_split_percents,original.id,uid,written_at,written_at) returning * into tx; get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 insert into juntia_data.transaction_allocations(transaction_id,user_id,amount_minor) select tx.id,key::uuid,value::bigint from jsonb_each_text(p_parts);
 get diagnostics n=row_count; if n<>2 then raise exception using errcode='42501',message='writeDenied'; end if;
 -- Se publica todo en una transacción: la FK del enlace apunta a la fila ya insertada.
 update juntia_data.transactions set status='voided',voided_at=clock_timestamp(),voided_by=uid,updated_at=clock_timestamp(),updated_by=uid,version=version+1,moved_to_transaction_id=tx.id where id=original.id; get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 result_value:=jsonb_build_object('voided_private_id',original.id,'shared',juntia_private.shared_payload(tx));
 insert into juntia_data.audit_events(actor_user_id,entity_type,entity_id,action,reason,"before","after") values(uid,'transaction',original.id,'move',null,before_value,result_value); get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 insert into juntia_data.audit_events(actor_user_id,entity_type,entity_id,action,reason,"before","after") values(uid,'transaction',tx.id,'create',null,null,juntia_private.shared_payload(tx)); get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 -- 006 (R6, R7): el gasto nuevo, por el id de su propio insert … returning, recibe el plan compartido. El privado anulado
 -- conserva su etiqueta. En un plan cerrado, el trigger de bloqueo lo admite solo porque esta función es de
 -- juntia_outing_relay y la cadena es recíproca.
 if carried.id is not null then
  insert into juntia_data.outing_transactions(transaction_id,outing_id,tagged_by,tagged_at,private_owner_user_id) values(tx.id,carried.id,uid,clock_timestamp(),null);
  get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
  insert into juntia_data.audit_events(actor_user_id,entity_type,entity_id,action,"after",visible_to_user_id)
   values(uid,'outing_tag',tx.id,'tag',jsonb_build_object('outing_id',carried.id,'transaction_id',tx.id),null);
 end if;
 result_value:=result_value||jsonb_build_object('outing',case when carried.id is null then null else jsonb_build_object('id',carried.id,'name',carried.name) end,'outing_dropped',dropped);
 return juntia_private.finish_write('reclassify_to_shared',p_idempotency_key,result_value);
end $$;

create or replace function juntia_private.undo_reclassify_to_shared(p_idempotency_key text,p_shared_transaction_id uuid,p_expected_version integer) returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=juntia_private.current_uid(); gid uuid; saved jsonb; n integer; amount bigint; day date;
 tx juntia_data.transactions; original juntia_data.transactions; settlement juntia_data.settlements; member record;
 result_value jsonb; before_value jsonb; restored_id uuid; debtor uuid; creditor uuid; pending numeric:=0; written_at timestamptz;
 -- 006
 plan juntia_data.outings; recovered jsonb; skipped jsonb;
begin
 saved:=juntia_private.begin_write('undo_reclassify_to_shared',p_idempotency_key,jsonb_build_object('shared_transaction_id',p_shared_transaction_id,'expected_version',p_expected_version)); if saved is not null then return saved; end if;
 gid:=juntia_private.lock_active_couple();

 select * into tx from juntia_data.transactions where id=p_shared_transaction_id and group_id=gid;
 if not found or tx.created_by<>uid or tx.moved_from_transaction_id is null then raise exception using errcode='JT117',message='undoNotAvailable'; end if;
 perform 1 from juntia_data.transactions where id in(tx.id,tx.moved_from_transaction_id) order by id for update;
 select * into tx from juntia_data.transactions where id=p_shared_transaction_id and group_id=gid;
 if tx.status<>'active' then raise exception using errcode='JT012',message='transactionVoided'; end if;
 if tx.version is distinct from p_expected_version then raise exception using errcode='JT011',message='versionConflict'; end if;
 if tx.version<>1 or clock_timestamp()-tx.created_at>=interval '60 seconds' or exists(select 1 from juntia_data.settlements where group_id=gid and created_at>tx.created_at) then raise exception using errcode='JT117',message='undoNotAvailable'; end if;
 select * into original from juntia_data.transactions where id=tx.moved_from_transaction_id and owner_user_id=uid and group_id is null and status='voided';
 if not found or original.moved_to_transaction_id is distinct from tx.id then raise exception using errcode='JT117',message='undoNotAvailable'; end if;
 before_value:=juntia_private.shared_payload(tx);
 update juntia_data.transactions set status='voided',voided_at=clock_timestamp(),voided_by=uid,version=version+1,updated_at=clock_timestamp(),updated_by=uid where id=tx.id; get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 written_at:=clock_timestamp();
 insert into juntia_data.transactions(type,created_by,owner_user_id,amount_minor,category_id,transaction_date,description,restored_from_transaction_id,updated_by,created_at,updated_at)
 values('expense',uid,uid,original.amount_minor,original.category_id,original.transaction_date,original.description,tx.id,uid,written_at,written_at) returning id into restored_id; get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 result_value:=jsonb_build_object('restored_private_id',restored_id);
 insert into juntia_data.audit_events(actor_user_id,entity_type,entity_id,action,reason,"before","after") values(uid,'transaction',tx.id,'void','undo',before_value,jsonb_build_object('id',tx.id,'status','voided','version',tx.version+1)); get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 insert into juntia_data.audit_events(actor_user_id,entity_type,entity_id,action,reason,"before","after") values(uid,'transaction',restored_id,'restore',null,null,result_value); get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 -- 006 (R7; D2 (a) y F125-5): el restaurado recupera la ASOCIACIÓN ORIGINAL, la que conserva el privado anulado, nunca la
 -- del compartido. El plan se bloquea después de los gastos (R9). Plan privado elegible: la función interna normal.
 -- Plan privado cerrado: sin plan y outing_skipped. Plan compartido de la pareja, activo o cerrado: el paso interno de
 -- esta función (dueño juntia_outing_relay). Plan eliminado o sin plan: los dos nulos.
 select o.* into plan from juntia_data.outing_transactions ot join juntia_data.outings o on o.id=ot.outing_id where ot.transaction_id=original.id;
 if found then
  select * into plan from juntia_data.outings where id=plan.id for update;
  if plan.group_id is null then
   if plan.status='active' and plan.owner_user_id=uid then
    perform juntia_private.tag_expense_internal(null,restored_id,plan.id);
    recovered:=jsonb_build_object('id',plan.id,'name',plan.name);
   else
    skipped:=jsonb_build_object('id',plan.id,'name',plan.name);
   end if;
  elsif plan.group_id=gid then
   insert into juntia_data.outing_transactions(transaction_id,outing_id,tagged_by,tagged_at,private_owner_user_id) values(restored_id,plan.id,uid,clock_timestamp(),uid);
   get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
   insert into juntia_data.audit_events(actor_user_id,entity_type,entity_id,action,"after",visible_to_user_id)
    values(uid,'outing_tag',restored_id,'tag',jsonb_build_object('outing_id',plan.id,'transaction_id',restored_id),uid);
   recovered:=jsonb_build_object('id',plan.id,'name',plan.name);
  end if;
 end if;
 result_value:=result_value||jsonb_build_object('outing',recovered,'outing_skipped',skipped);
 return juntia_private.finish_write('undo_reclassify_to_shared',p_idempotency_key,result_value);
end $$;

-- 5. Dueño: juntia_outing_relay, y de nada más.
alter function juntia_private.reclassify_to_shared(text,uuid,integer,text,smallint[],jsonb) owner to juntia_outing_relay;
alter function juntia_private.undo_reclassify_to_shared(text,uuid,integer) owner to juntia_outing_relay;

-- 6. Se conservan el execute y los envoltorios de antes (create or replace no cambia los grants); se reafirman mientras el
--    migrador todavía es miembro del rol dueño. juntia_writer conserva el execute que tenía como dueño (14c: «execute igual»).
revoke all on function juntia_private.reclassify_to_shared(text,uuid,integer,text,smallint[],jsonb) from public,anon;
revoke all on function juntia_private.undo_reclassify_to_shared(text,uuid,integer) from public,anon;
grant execute on function juntia_private.reclassify_to_shared(text,uuid,integer,text,smallint[],jsonb) to authenticated,juntia_writer;
grant execute on function juntia_private.undo_reclassify_to_shared(text,uuid,integer) to authenticated,juntia_writer;

-- 7. Revocación en la misma migración: ningún permiso temporal sobrevive y el rol queda sin miembros.
revoke juntia_outing_relay from postgres;
revoke create on schema juntia_private from juntia_writer,juntia_outing_relay;
