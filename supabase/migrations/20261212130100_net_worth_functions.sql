-- 010 · Cuentas, activos y patrimonio · migración 2 de 2 (PR A, T009). ADR-023 §2 a §6; data-model.md, «Lecturas» y
-- «Escrituras»; Plan R2, R3 y R6. Solo funciones nuevas (create function): no redefine ninguna existente.
-- Parte 1: la base común (importe de la frontera y bloqueo con versión).
-- Parte 2: las ocho escrituras (juntia_private.*, definer de juntia_writer, sin BYPASSRLS ni service_role) y sus
--          envoltorios public (invoker). Orden en cada una (ADR-023 §4): 1. idempotencia (begin_write), antes de
--          cualquier validación; 2. bloqueo de la fila del elemento y versión esperada, si aplica; 3. validación;
--          4. escritura; 5. auditoría y cierre de la idempotencia (finish_write). Las fotos no llevan versión (R2), pero
--          toda escritura de fotos bloquea la fila de su elemento (R3): así la comprobación de un «sin cambio» no tiene
--          carrera.
-- Parte 3: las dos lecturas (net_worth_screen y net_worth_item_detail), invoker con la RLS de quien llama; un elemento
--          ajeno da el mismo error que uno inexistente (FR-080). La base NO calcula el patrimonio (R6): lo hace el dominio.
-- Importes: minor en las tablas y como texto en las fronteras (hasta 99.999.999.999.900, por encima de 2^31 y lejos de
-- 2^53, pero nunca `number` en el camino del dinero).

-- Acciones de auditoría: entity_type 'net_worth_item' (create, update, archive, link, unlink) y 'net_worth_snapshot'
-- (create, confirm, void). visible_to_user_id es el dueño en Yo y nulo en Nosotros, como los créditos.

grant create on schema juntia_private to juntia_writer;

-- =====================================================================================================================
-- Parte 1 · Base común (invoker; corre como juntia_writer desde las escrituras).
-- =====================================================================================================================
-- Un importe de la frontera: texto de dígitos, múltiplo de 100, hasta 99.999.999.999.900 (FR-012). Si no, JT804.
create function juntia_private.net_worth_amount(p_value text,p_allow_zero boolean) returns bigint
language plpgsql immutable security invoker set search_path='' as $$
declare v bigint;
begin
 if p_value is null or p_value !~ '^[0-9]{1,14}$' then raise exception using errcode='JT804',message='netWorthInvalid',detail='amount'; end if;
 v:=p_value::bigint;
 if v%100<>0 or v>99999999999900 or (v=0 and not p_allow_zero) then raise exception using errcode='JT804',message='netWorthInvalid',detail='amount'; end if;
 return v;
end $$;

-- Los campos editables de un elemento, según su clase (data-model; C-8, C-12). JT804 con el motivo en detail.
create function juntia_private.net_worth_check_fields(p_class text,p_type text,p_name text,p_note text,p_holder text,p_availability text,
 p_maturity date,p_final_price bigint,p_acquisition bigint) returns void
language plpgsql immutable security invoker set search_path='' as $$
begin
 if p_class is null or p_class not in ('account','asset','liability') or p_type is null
  or not ((p_class='account' and p_type in ('savings','checking','cash','cdt','investment_fund','stocks','voluntary_pension','other_account'))
   or (p_class='asset' and p_type in ('home','investment_property','off_plan','vehicle','other_asset'))
   or (p_class='liability' and p_type in ('credit_card','informal_debt','other_liability'))) then
  raise exception using errcode='JT804',message='netWorthInvalid',detail='type';
 end if;
 if p_name is null or char_length(p_name) not between 1 and 60 then raise exception using errcode='JT804',message='netWorthInvalid',detail='name'; end if;
 if p_note is not null and char_length(p_note)>280 then raise exception using errcode='JT804',message='netWorthInvalid',detail='note'; end if;
 if p_holder is not null and char_length(p_holder)>120 then raise exception using errcode='JT804',message='netWorthInvalid',detail='legalHolder'; end if;
 if (p_availability is not null and (p_class<>'account' or p_availability not in ('on_demand','term','restricted')))
  or (p_maturity is not null and p_availability is distinct from 'term') then
  raise exception using errcode='JT804',message='netWorthInvalid',detail='availability';
 end if;
 if (p_final_price is not null and p_type<>'off_plan') or (p_acquisition is not null and p_class<>'asset') then
  raise exception using errcode='JT804',message='netWorthInvalid',detail='informative';
 end if;
end $$;

-- Paso 2: el elemento bloqueado con la RLS de quien llama (uno ajeno da JT801, igual que uno inexistente) y la versión
-- esperada (JT802, con la actual en detail).
create function juntia_private.net_worth_lock(p_item_id uuid,p_expected_version integer) returns juntia_data.net_worth_items
language plpgsql security invoker set search_path='' as $$
declare i juntia_data.net_worth_items;
begin
 select * into i from juntia_data.net_worth_items where id=p_item_id for update;
 if not found then raise exception using errcode='JT801',message='netWorthItemNotFound'; end if;
 if p_expected_version is null or i.version<>p_expected_version then
  raise exception using errcode='JT802',message='netWorthVersionConflict',detail=i.version::text;
 end if;
 return i;
end $$;

-- La foto vigente de un elemento (FR-021): la no anulada con la fecha mayor, luego el registro y luego el id. Misma regla
-- que currentSnapshot de src/domain/net-worth/snapshot.ts. Quien la llama ya tiene la fila del elemento bloqueada.
create function juntia_private.net_worth_current_snapshot(p_item_id uuid) returns uuid
language sql stable security invoker set search_path=''
return (select s.id from juntia_data.net_worth_snapshots s where s.item_id=p_item_id and s.voided_at is null
 order by s.as_of_date desc,s.created_at desc,s.id desc limit 1);

-- Cierre común de las escrituras que cambian el elemento: versión + 1, auditoría y resultado.
create function juntia_private.net_worth_finish(p_action text,p_key text,p_before juntia_data.net_worth_items,p_audit_action text,
 p_before_json jsonb,p_after_json jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare v_uid uuid:=juntia_private.current_uid(); n integer; v_status text;
begin
 select i.status into v_status from juntia_data.net_worth_items i where i.id=p_before.id;
 insert into juntia_data.audit_events(actor_user_id,entity_type,entity_id,action,"before","after",visible_to_user_id)
  values(v_uid,'net_worth_item',p_before.id,p_audit_action,
   p_before_json||jsonb_build_object('version',p_before.version,'status',p_before.status),
   p_after_json||jsonb_build_object('version',p_before.version+1,'status',v_status),p_before.owner_user_id);
 get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 return juntia_private.finish_write(p_action,p_key,
  jsonb_build_object('status','ok','item_id',p_before.id,'version',p_before.version+1,'item_status',v_status));
end $$;

revoke all on function juntia_private.net_worth_amount(text,boolean),
 juntia_private.net_worth_check_fields(text,text,text,text,text,text,date,bigint,bigint),
 juntia_private.net_worth_lock(uuid,integer),juntia_private.net_worth_current_snapshot(uuid),
 juntia_private.net_worth_finish(text,text,juntia_data.net_worth_items,text,jsonb,jsonb) from public,anon,authenticated;
grant execute on function juntia_private.net_worth_amount(text,boolean),
 juntia_private.net_worth_check_fields(text,text,text,text,text,text,date,bigint,bigint),
 juntia_private.net_worth_lock(uuid,integer),juntia_private.net_worth_current_snapshot(uuid),
 juntia_private.net_worth_finish(text,text,juntia_data.net_worth_items,text,jsonb,jsonb) to juntia_writer;

-- =====================================================================================================================
-- Parte 2 · Las ocho escrituras: definer de juntia_writer, execute para authenticated por su envoltorio public.
-- =====================================================================================================================
-- Crear (FR-010, FR-050, FR-051): cuenta, bien u otra deuda, de Yo o de Nosotros; en Nosotros, la pareja activa y la
-- participación 50/50. La primera foto es opcional: importe y fecha van juntos. La disponibilidad llega ya resuelta (la
-- capa del servidor pone la de la decisión 37.12 si la persona no eligió; nulo es «sin indicar»).
create function juntia_private.create_net_worth_item(p_idempotency_key text,p_context text,p_item_class text,p_item_type text,p_name text,
 p_note text,p_legal_holder text,p_availability text,p_maturity_date date,p_final_price_minor text,p_acquisition_minor text,
 p_first_amount_minor text,p_first_as_of_date date) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 v_uid uuid:=juntia_private.current_uid(); v_saved jsonb; v_gid uuid; v_id uuid:=gen_random_uuid(); v_now timestamptz:=clock_timestamp();
 v_name text:=btrim(p_name); v_note text:=nullif(btrim(coalesce(p_note,'')),''); v_holder text:=nullif(btrim(coalesce(p_legal_holder,'')),'');
 v_final bigint; v_acq bigint; v_first bigint; v_snap uuid; n integer; v_member record;
begin
 -- 1. Idempotencia, antes de cualquier validación.
 v_saved:=juntia_private.begin_write('create_net_worth_item',p_idempotency_key,jsonb_build_object('context',p_context,'item_class',p_item_class,
  'item_type',p_item_type,'name',p_name,'note',p_note,'legal_holder',p_legal_holder,'availability',p_availability,'maturity_date',p_maturity_date,
  'final_price_minor',p_final_price_minor,'acquisition_minor',p_acquisition_minor,'first_amount_minor',p_first_amount_minor,
  'first_as_of_date',p_first_as_of_date));
 if v_saved is not null then return v_saved||jsonb_build_object('status','completed'); end if;
 -- 3. Validación (no hay fila que bloquear: el paso 2 es la pareja activa en Nosotros).
 if p_context is null or p_context not in ('me','us') then raise exception using errcode='JT804',message='netWorthInvalid',detail='context'; end if;
 v_final:=case when p_final_price_minor is null then null else juntia_private.net_worth_amount(p_final_price_minor,false) end;
 v_acq:=case when p_acquisition_minor is null then null else juntia_private.net_worth_amount(p_acquisition_minor,false) end;
 perform juntia_private.net_worth_check_fields(p_item_class,p_item_type,v_name,v_note,v_holder,p_availability,p_maturity_date,v_final,v_acq);
 if (p_first_amount_minor is null)<>(p_first_as_of_date is null) then raise exception using errcode='JT804',message='netWorthInvalid',detail='firstSnapshot'; end if;
 if p_first_amount_minor is not null then
  v_first:=juntia_private.net_worth_amount(p_first_amount_minor,true);
  if p_first_as_of_date>(statement_timestamp() at time zone 'America/Bogota')::date then raise exception using errcode='JT805',message='netWorthSnapshotInFuture'; end if;
 end if;
 if p_context='us' then v_gid:=juntia_private.lock_active_couple(); end if;
 -- 4. Escritura.
 insert into juntia_data.net_worth_items(id,owner_user_id,group_id,item_class,item_type,name,note,legal_holder,availability,maturity_date,
  final_price_minor,acquisition_minor,created_by,updated_by,created_at,updated_at)
  values(v_id,case when p_context='me' then v_uid end,v_gid,p_item_class,p_item_type,v_name,v_note,v_holder,p_availability,p_maturity_date,
   v_final,v_acq,v_uid,v_uid,v_now,v_now);
 get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 if v_gid is not null then
  -- 50/50 por omisión (FR-051): una fila por integrante activo, en orden de ingreso.
  for v_member in select m.user_id from juntia_data.group_members m where m.group_id=v_gid and m.status='active' order by m.join_order loop
   insert into juntia_data.net_worth_item_shares(item_id,user_id,percent) values(v_id,v_member.user_id,50);
  end loop;
 end if;
 insert into juntia_data.audit_events(actor_user_id,entity_type,entity_id,action,"after",visible_to_user_id)
  values(v_uid,'net_worth_item',v_id,'create',jsonb_build_object('version',1,'status','active','context',p_context,'item_class',p_item_class,
   'item_type',p_item_type),case when p_context='me' then v_uid end);
 get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 if v_first is not null then
  insert into juntia_data.net_worth_snapshots(item_id,as_of_date,amount_minor,author_user_id,created_at)
   values(v_id,p_first_as_of_date,v_first,v_uid,clock_timestamp()) returning id into v_snap;
  insert into juntia_data.audit_events(actor_user_id,entity_type,entity_id,action,"after",visible_to_user_id)
   values(v_uid,'net_worth_snapshot',v_snap,'create',jsonb_build_object('item_id',v_id,'as_of_date',p_first_as_of_date,'amount_minor',v_first::text),
    case when p_context='me' then v_uid end);
  get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 end if;
 return juntia_private.finish_write('create_net_worth_item',p_idempotency_key,
  jsonb_build_object('status','ok','item_id',v_id,'version',1,'item_status','active','snapshot_id',v_snap));
end $$;

-- Editar (data-model): tipo dentro de la clase, nombre, nota, titular, disponibilidad, vencimiento y valores
-- informativos. Reemplazo completo de los campos editables; clase y contexto no cambian (trigger 1 de la migración 1).
create function juntia_private.update_net_worth_item(p_idempotency_key text,p_item_id uuid,p_expected_version integer,p_item_type text,
 p_name text,p_note text,p_legal_holder text,p_availability text,p_maturity_date date,p_final_price_minor text,p_acquisition_minor text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 v_uid uuid:=juntia_private.current_uid(); v_saved jsonb; i juntia_data.net_worth_items; n integer; v_final bigint; v_acq bigint;
 v_name text:=btrim(p_name); v_note text:=nullif(btrim(coalesce(p_note,'')),''); v_holder text:=nullif(btrim(coalesce(p_legal_holder,'')),'');
begin
 v_saved:=juntia_private.begin_write('update_net_worth_item',p_idempotency_key,jsonb_build_object('item_id',p_item_id,'expected_version',p_expected_version,
  'item_type',p_item_type,'name',p_name,'note',p_note,'legal_holder',p_legal_holder,'availability',p_availability,'maturity_date',p_maturity_date,
  'final_price_minor',p_final_price_minor,'acquisition_minor',p_acquisition_minor));
 if v_saved is not null then return v_saved||jsonb_build_object('status','completed'); end if;
 i:=juntia_private.net_worth_lock(p_item_id,p_expected_version);
 if i.status='archived' then raise exception using errcode='JT803',message='netWorthItemArchived'; end if;
 v_final:=case when p_final_price_minor is null then null else juntia_private.net_worth_amount(p_final_price_minor,false) end;
 v_acq:=case when p_acquisition_minor is null then null else juntia_private.net_worth_amount(p_acquisition_minor,false) end;
 perform juntia_private.net_worth_check_fields(i.item_class,p_item_type,v_name,v_note,v_holder,p_availability,p_maturity_date,v_final,v_acq);
 update juntia_data.net_worth_items set item_type=p_item_type,name=v_name,note=v_note,legal_holder=v_holder,availability=p_availability,
  maturity_date=p_maturity_date,final_price_minor=v_final,acquisition_minor=v_acq,version=i.version+1,updated_by=v_uid,updated_at=clock_timestamp()
  where id=i.id;
 get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 return juntia_private.net_worth_finish('update_net_worth_item',p_idempotency_key,i,'update',
  jsonb_build_object('item_type',i.item_type,'name',i.name,'note',i.note,'legal_holder',i.legal_holder,'availability',i.availability,
   'maturity_date',i.maturity_date,'final_price_minor',i.final_price_minor::text,'acquisition_minor',i.acquisition_minor::text),
  jsonb_build_object('item_type',p_item_type,'name',v_name,'note',v_note,'legal_holder',v_holder,'availability',p_availability,
   'maturity_date',p_maturity_date,'final_price_minor',v_final::text,'acquisition_minor',v_acq::text));
end $$;

-- Archivar (FR-005): eliminar un elemento con fotos lo archiva; deja de sumar y conserva su historial. Uno archivado no
-- admite escrituras.
create function juntia_private.archive_net_worth_item(p_idempotency_key text,p_item_id uuid,p_expected_version integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_saved jsonb; i juntia_data.net_worth_items; n integer; v_uid uuid:=juntia_private.current_uid();
begin
 v_saved:=juntia_private.begin_write('archive_net_worth_item',p_idempotency_key,jsonb_build_object('item_id',p_item_id,'expected_version',p_expected_version));
 if v_saved is not null then return v_saved||jsonb_build_object('status','completed'); end if;
 i:=juntia_private.net_worth_lock(p_item_id,p_expected_version);
 if i.status='archived' then raise exception using errcode='JT803',message='netWorthItemArchived'; end if;
 update juntia_data.net_worth_items set status='archived',archived_at=clock_timestamp(),version=i.version+1,updated_by=v_uid,updated_at=clock_timestamp()
  where id=i.id;
 get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 return juntia_private.net_worth_finish('archive_net_worth_item',p_idempotency_key,i,'archive','{}'::jsonb,'{}'::jsonb);
end $$;

-- La participación (FR-051, FR-052): porcentajes enteros por integrante activo que suman 100. Solo Nosotros;
-- informativa (nunca toca Balance). Carga: {"<user_id>": percent, ...}.
create function juntia_private.set_net_worth_item_shares(p_idempotency_key text,p_item_id uuid,p_expected_version integer,p_shares jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_saved jsonb; i juntia_data.net_worth_items; k text; v jsonb; n integer; v_uid uuid:=juntia_private.current_uid(); v_before jsonb;
begin
 v_saved:=juntia_private.begin_write('set_net_worth_item_shares',p_idempotency_key,jsonb_build_object('item_id',p_item_id,'expected_version',p_expected_version,'shares',p_shares));
 if v_saved is not null then return v_saved||jsonb_build_object('status','completed'); end if;
 i:=juntia_private.net_worth_lock(p_item_id,p_expected_version);
 if i.status='archived' then raise exception using errcode='JT803',message='netWorthItemArchived'; end if;
 if i.group_id is null or p_shares is null or jsonb_typeof(p_shares)<>'object' then raise exception using errcode='JT810',message='netWorthSharesInvalid'; end if;
 select jsonb_object_agg(s.user_id::text,s.percent) into v_before from juntia_data.net_worth_item_shares s where s.item_id=i.id;
 for k,v in select * from jsonb_each(p_shares) loop
  if jsonb_typeof(v)<>'number' or (v#>>'{}') !~ '^(100|[0-9]{1,2})$' then raise exception using errcode='JT810',message='netWorthSharesInvalid'; end if;
  update juntia_data.net_worth_item_shares set percent=(v#>>'{}')::smallint where item_id=i.id and user_id::text=k;
  get diagnostics n=row_count; if n<>1 then raise exception using errcode='JT810',message='netWorthSharesInvalid'; end if;
 end loop;
 -- Aquí y no solo en el trigger diferido (el respaldo al cerrar la transacción): el error llega con la llamada.
 if (select count(*) from jsonb_object_keys(p_shares))<>(select count(*) from juntia_data.net_worth_item_shares s where s.item_id=i.id)
  or (select sum(s.percent) from juntia_data.net_worth_item_shares s where s.item_id=i.id)<>100 then
  raise exception using errcode='JT810',message='netWorthSharesInvalid';
 end if;
 update juntia_data.net_worth_items set version=i.version+1,updated_by=v_uid,updated_at=clock_timestamp() where id=i.id;
 get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 return juntia_private.net_worth_finish('set_net_worth_item_shares',p_idempotency_key,i,'update',
  jsonb_build_object('shares',v_before),jsonb_build_object('shares',p_shares));
end $$;

-- Fotos (FR-020, FR-021, FR-025; Plan R2 y R3): una o varias de una vez, todas o ninguna. La hoja de una foto manda una
-- fila; «Revisar saldos», varias. Cada fila es de una de dos clases:
--  - {"item_id", "kind": "new", "amount_minor", "as_of_date"}: se inserta si es válida; nunca se rechaza porque exista otra
--    foto (R2);
--  - {"item_id", "kind": "confirm", "confirms_snapshot_id"}: «sin cambio», con el importe de la foto confirmada y la fecha
--    de hoy, SOLO si esa foto sigue siendo la vigente.
-- Las filas de los elementos del lote se bloquean en orden de id (sin subir la versión) antes de mirar la foto vigente, y
-- toda otra escritura de fotos bloquea la misma fila: si algún «sin cambio» ya no confirma la vigente, el lote entero se
-- rechaza sin escribir (JT808, con los elementos afectados y su foto vigente en detail). Un elemento a lo sumo una vez por
-- lote. Hasta 200 filas.
create function juntia_private.record_net_worth_snapshots(p_idempotency_key text,p_snapshots jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 v_uid uuid:=juntia_private.current_uid(); v_saved jsonb; v_today date:=(statement_timestamp() at time zone 'America/Bogota')::date; v_row jsonb; v_item uuid; v_ids uuid[]:='{}';
 v_locked integer; v_archived integer; v_stale jsonb:='[]'::jsonb; v_current uuid; v_confirmed juntia_data.net_worth_snapshots;
 v_amount bigint; v_date date; v_snap uuid; v_out jsonb:='[]'::jsonb; n integer; v_owner uuid; v_kind text;
begin
 -- 1. Idempotencia, antes de cualquier validación: un reintento del lote ya aplicado recibe su resultado (F178-02).
 v_saved:=juntia_private.begin_write('record_net_worth_snapshots',p_idempotency_key,jsonb_build_object('snapshots',p_snapshots));
 if v_saved is not null then return v_saved||jsonb_build_object('status','completed'); end if;
 -- Forma de la llamada.
 if p_snapshots is null or jsonb_typeof(p_snapshots)<>'array' or jsonb_array_length(p_snapshots) not between 1 and 200 then
  raise exception using errcode='JT804',message='netWorthInvalid',detail='shape';
 end if;
 for v_row in select x from jsonb_array_elements(p_snapshots) x loop
  if jsonb_typeof(v_row)<>'object' or coalesce(v_row->>'item_id','') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
   or v_row->>'kind' is null or v_row->>'kind' not in ('new','confirm')
   or (v_row->>'kind'='new' and (v_row ? 'confirms_snapshot_id' or coalesce(v_row->>'as_of_date','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'))
   or (v_row->>'kind'='confirm' and (v_row ? 'amount_minor' or v_row ? 'as_of_date' or coalesce(v_row->>'confirms_snapshot_id','') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$')) then
   raise exception using errcode='JT804',message='netWorthInvalid',detail='shape';
  end if;
  v_item:=(v_row->>'item_id')::uuid;
  if v_item=any(v_ids) then raise exception using errcode='JT804',message='netWorthInvalid',detail='shape'; end if;
  v_ids:=v_ids||v_item;
  if v_row->>'kind'='new' then
   -- El importe llega como texto (nunca `number`): un número JSON da el mismo JT804 que un importe inválido.
   perform juntia_private.net_worth_amount(case when jsonb_typeof(v_row->'amount_minor')='string' then v_row->>'amount_minor' end,true);
   begin v_date:=(v_row->>'as_of_date')::date;
   exception when invalid_datetime_format or datetime_field_overflow then raise exception using errcode='JT804',message='netWorthInvalid',detail='date'; end;
   if v_date>v_today then raise exception using errcode='JT805',message='netWorthSnapshotInFuture'; end if;
  end if;
 end loop;
 -- 2. Bloqueo de las filas de los elementos, en orden de id, con la RLS de quien llama: uno ajeno da JT801, igual que uno
 --    inexistente. Archivado: JT803.
 select count(*),count(*) filter (where x.status='archived') into v_locked,v_archived
  from (select i.id,i.status from juntia_data.net_worth_items i where i.id=any(v_ids) order by i.id for update) x;
 if v_locked<>cardinality(v_ids) then raise exception using errcode='JT801',message='netWorthItemNotFound'; end if;
 if v_archived>0 then raise exception using errcode='JT803',message='netWorthItemArchived'; end if;
 -- 3. Con las filas bloqueadas, cada «sin cambio» frente a la foto vigente de su elemento (R3).
 for v_row in select x from jsonb_array_elements(p_snapshots) x where x->>'kind'='confirm' loop
  v_item:=(v_row->>'item_id')::uuid;
  v_current:=juntia_private.net_worth_current_snapshot(v_item);
  if v_current is null or v_current<>(v_row->>'confirms_snapshot_id')::uuid then
   v_stale:=v_stale||jsonb_build_array(jsonb_build_object('item_id',v_item,'current_snapshot_id',v_current,
    'current_amount_minor',(select s.amount_minor::text from juntia_data.net_worth_snapshots s where s.id=v_current),
    'current_as_of_date',(select s.as_of_date from juntia_data.net_worth_snapshots s where s.id=v_current)));
  end if;
 end loop;
 if jsonb_array_length(v_stale)>0 then
  raise exception using errcode='JT808',message='netWorthConfirmStale',detail=v_stale::text;
 end if;
 -- 4 y 5. Escritura y auditoría, en el orden del lote; cada foto con su propio clock_timestamp().
 for v_row in select x from jsonb_array_elements(p_snapshots) x loop
  v_item:=(v_row->>'item_id')::uuid; v_kind:=v_row->>'kind';
  if v_kind='new' then
   v_amount:=(v_row->>'amount_minor')::bigint; v_date:=(v_row->>'as_of_date')::date;
   insert into juntia_data.net_worth_snapshots(item_id,as_of_date,amount_minor,author_user_id,created_at)
    values(v_item,v_date,v_amount,v_uid,clock_timestamp()) returning id into v_snap;
  else
   select * into v_confirmed from juntia_data.net_worth_snapshots s where s.id=(v_row->>'confirms_snapshot_id')::uuid;
   v_amount:=v_confirmed.amount_minor; v_date:=v_today;
   insert into juntia_data.net_worth_snapshots(item_id,as_of_date,amount_minor,author_user_id,confirms_snapshot_id,created_at)
    values(v_item,v_date,v_amount,v_uid,v_confirmed.id,clock_timestamp()) returning id into v_snap;
  end if;
  get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
  select i.owner_user_id into v_owner from juntia_data.net_worth_items i where i.id=v_item;
  insert into juntia_data.audit_events(actor_user_id,entity_type,entity_id,action,"after",visible_to_user_id)
   values(v_uid,'net_worth_snapshot',v_snap,case when v_kind='new' then 'create' else 'confirm' end,
    jsonb_build_object('item_id',v_item,'as_of_date',v_date,'amount_minor',v_amount::text,'confirms_snapshot_id',v_row->>'confirms_snapshot_id'),v_owner);
  get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
  v_out:=v_out||jsonb_build_array(jsonb_build_object('item_id',v_item,'snapshot_id',v_snap));
 end loop;
 return juntia_private.finish_write('record_net_worth_snapshots',p_idempotency_key,jsonb_build_object('status','ok','snapshots',v_out));
end $$;

-- Anular una foto (FR-021; ADR-007): se conserva con su auditoría y deja de regir. Bloquea la fila de su elemento, como
-- toda escritura de fotos (R3); no sube la versión (R2).
create function juntia_private.void_net_worth_snapshot(p_idempotency_key text,p_snapshot_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_saved jsonb; s juntia_data.net_worth_snapshots; i juntia_data.net_worth_items; n integer; v_uid uuid:=juntia_private.current_uid();
begin
 v_saved:=juntia_private.begin_write('void_net_worth_snapshot',p_idempotency_key,jsonb_build_object('snapshot_id',p_snapshot_id));
 if v_saved is not null then return v_saved||jsonb_build_object('status','completed'); end if;
 select * into s from juntia_data.net_worth_snapshots x where x.id=p_snapshot_id;
 if not found then raise exception using errcode='JT806',message='netWorthSnapshotNotFound'; end if;
 select * into i from juntia_data.net_worth_items x where x.id=s.item_id for update;
 if not found then raise exception using errcode='JT806',message='netWorthSnapshotNotFound'; end if;
 if i.status='archived' then raise exception using errcode='JT803',message='netWorthItemArchived'; end if;
 update juntia_data.net_worth_snapshots set voided_at=clock_timestamp(),voided_by=v_uid where id=s.id and voided_at is null;
 get diagnostics n=row_count;
 if n<>1 then raise exception using errcode='JT807',message='netWorthSnapshotAlreadyVoided'; end if;
 insert into juntia_data.audit_events(actor_user_id,entity_type,entity_id,action,"before","after",visible_to_user_id)
  values(v_uid,'net_worth_snapshot',s.id,'void',jsonb_build_object('item_id',s.item_id,'as_of_date',s.as_of_date,'amount_minor',s.amount_minor::text),
   jsonb_build_object('item_id',s.item_id,'voided',true),i.owner_user_id);
 get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 return juntia_private.finish_write('void_net_worth_snapshot',p_idempotency_key,
  jsonb_build_object('status','ok','item_id',s.item_id,'snapshot_id',s.id));
end $$;

-- Vincular un bien con un crédito de la 009 (C-7; FR-033, FR-081): informativo, del mismo contexto, a lo sumo un bien por
-- crédito. El crédito se busca con la RLS de quien escribe: uno privado de la otra persona da EXACTAMENTE el mismo error
-- (JT811) que uno inexistente, sin escribir ni auditar (data-model, «El vínculo no revela nada»). El rechazo por contexto
-- (JT809) solo puede darse con un crédito que quien escribe ya lee. No toca la tabla de créditos.
create function juntia_private.link_credit_to_item(p_idempotency_key text,p_item_id uuid,p_expected_version integer,p_credit_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_saved jsonb; i juntia_data.net_worth_items; c_owner uuid; c_group uuid; n integer; v_uid uuid:=juntia_private.current_uid();
begin
 v_saved:=juntia_private.begin_write('link_credit_to_item',p_idempotency_key,jsonb_build_object('item_id',p_item_id,'expected_version',p_expected_version,'credit_id',p_credit_id));
 if v_saved is not null then return v_saved||jsonb_build_object('status','completed'); end if;
 i:=juntia_private.net_worth_lock(p_item_id,p_expected_version);
 if i.status='archived' then raise exception using errcode='JT803',message='netWorthItemArchived'; end if;
 select c.owner_user_id,c.group_id into c_owner,c_group from juntia_data.credits c where c.id=p_credit_id;
 if not found then raise exception using errcode='JT811',message='netWorthCreditNotFound'; end if;
 if i.item_class<>'asset' or i.owner_user_id is distinct from c_owner or i.group_id is distinct from c_group
  or exists(select 1 from juntia_data.net_worth_credit_links l where l.credit_id=p_credit_id) then
  raise exception using errcode='JT809',message='netWorthLinkNotAllowed';
 end if;
 begin
  insert into juntia_data.net_worth_credit_links(credit_id,item_id,created_by) values(p_credit_id,i.id,v_uid);
 exception when unique_violation then raise exception using errcode='JT809',message='netWorthLinkNotAllowed';
 end;
 update juntia_data.net_worth_items set version=i.version+1,updated_by=v_uid,updated_at=clock_timestamp() where id=i.id;
 get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 return juntia_private.net_worth_finish('link_credit_to_item',p_idempotency_key,i,'link','{}'::jsonb,jsonb_build_object('credit_id',p_credit_id));
end $$;

-- Desvincular: borra la fila del vínculo (auditado); no es dinero. Un vínculo que no existe (o un crédito que no se ve)
-- da JT811. Se permite también sobre un elemento ARCHIVADO (versión + 1, auditado): si no, el crédito quedaría atado
-- para siempre a un bien archivado, porque link da JT809 mientras el crédito tenga vínculo (revisión del PR #186, M1).
create function juntia_private.unlink_credit_from_item(p_idempotency_key text,p_item_id uuid,p_expected_version integer,p_credit_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_saved jsonb; i juntia_data.net_worth_items; n integer; v_uid uuid:=juntia_private.current_uid();
begin
 v_saved:=juntia_private.begin_write('unlink_credit_from_item',p_idempotency_key,jsonb_build_object('item_id',p_item_id,'expected_version',p_expected_version,'credit_id',p_credit_id));
 if v_saved is not null then return v_saved||jsonb_build_object('status','completed'); end if;
 i:=juntia_private.net_worth_lock(p_item_id,p_expected_version);
 delete from juntia_data.net_worth_credit_links l where l.credit_id=p_credit_id and l.item_id=i.id;
 get diagnostics n=row_count; if n<>1 then raise exception using errcode='JT811',message='netWorthCreditNotFound'; end if;
 update juntia_data.net_worth_items set version=i.version+1,updated_by=v_uid,updated_at=clock_timestamp() where id=i.id;
 get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 return juntia_private.net_worth_finish('unlink_credit_from_item',p_idempotency_key,i,'unlink',jsonb_build_object('credit_id',p_credit_id),'{}'::jsonb);
end $$;

alter function juntia_private.create_net_worth_item(text,text,text,text,text,text,text,text,date,text,text,text,date) owner to juntia_writer;
alter function juntia_private.update_net_worth_item(text,uuid,integer,text,text,text,text,text,date,text,text) owner to juntia_writer;
alter function juntia_private.archive_net_worth_item(text,uuid,integer) owner to juntia_writer;
alter function juntia_private.set_net_worth_item_shares(text,uuid,integer,jsonb) owner to juntia_writer;
alter function juntia_private.record_net_worth_snapshots(text,jsonb) owner to juntia_writer;
alter function juntia_private.void_net_worth_snapshot(text,uuid) owner to juntia_writer;
alter function juntia_private.link_credit_to_item(text,uuid,integer,uuid) owner to juntia_writer;
alter function juntia_private.unlink_credit_from_item(text,uuid,integer,uuid) owner to juntia_writer;
revoke all on function juntia_private.create_net_worth_item(text,text,text,text,text,text,text,text,date,text,text,text,date),
 juntia_private.update_net_worth_item(text,uuid,integer,text,text,text,text,text,date,text,text),
 juntia_private.archive_net_worth_item(text,uuid,integer),
 juntia_private.set_net_worth_item_shares(text,uuid,integer,jsonb),
 juntia_private.record_net_worth_snapshots(text,jsonb),
 juntia_private.void_net_worth_snapshot(text,uuid),
 juntia_private.link_credit_to_item(text,uuid,integer,uuid),
 juntia_private.unlink_credit_from_item(text,uuid,integer,uuid) from public,anon,authenticated;
grant execute on function juntia_private.create_net_worth_item(text,text,text,text,text,text,text,text,date,text,text,text,date),
 juntia_private.update_net_worth_item(text,uuid,integer,text,text,text,text,text,date,text,text),
 juntia_private.archive_net_worth_item(text,uuid,integer),
 juntia_private.set_net_worth_item_shares(text,uuid,integer,jsonb),
 juntia_private.record_net_worth_snapshots(text,jsonb),
 juntia_private.void_net_worth_snapshot(text,uuid),
 juntia_private.link_credit_to_item(text,uuid,integer,uuid),
 juntia_private.unlink_credit_from_item(text,uuid,integer,uuid) to authenticated;

-- Los envoltorios public (invoker). Son la API: todo lo que llega se trata como no validado (FR-090).
create function public.create_net_worth_item(p_idempotency_key text,p_context text,p_item_class text,p_item_type text,p_name text,
 p_note text default null,p_legal_holder text default null,p_availability text default null,p_maturity_date date default null,
 p_final_price_minor text default null,p_acquisition_minor text default null,p_first_amount_minor text default null,p_first_as_of_date date default null) returns jsonb
language sql security invoker set search_path=''
return juntia_private.create_net_worth_item(p_idempotency_key,p_context,p_item_class,p_item_type,p_name,p_note,p_legal_holder,p_availability,
 p_maturity_date,p_final_price_minor,p_acquisition_minor,p_first_amount_minor,p_first_as_of_date);
create function public.update_net_worth_item(p_idempotency_key text,p_item_id uuid,p_expected_version integer,p_item_type text,p_name text,
 p_note text default null,p_legal_holder text default null,p_availability text default null,p_maturity_date date default null,
 p_final_price_minor text default null,p_acquisition_minor text default null) returns jsonb
language sql security invoker set search_path=''
return juntia_private.update_net_worth_item(p_idempotency_key,p_item_id,p_expected_version,p_item_type,p_name,p_note,p_legal_holder,p_availability,
 p_maturity_date,p_final_price_minor,p_acquisition_minor);
create function public.archive_net_worth_item(p_idempotency_key text,p_item_id uuid,p_expected_version integer) returns jsonb
language sql security invoker set search_path=''
return juntia_private.archive_net_worth_item(p_idempotency_key,p_item_id,p_expected_version);
create function public.set_net_worth_item_shares(p_idempotency_key text,p_item_id uuid,p_expected_version integer,p_shares jsonb) returns jsonb
language sql security invoker set search_path=''
return juntia_private.set_net_worth_item_shares(p_idempotency_key,p_item_id,p_expected_version,p_shares);
create function public.record_net_worth_snapshots(p_idempotency_key text,p_snapshots jsonb) returns jsonb
language sql security invoker set search_path=''
return juntia_private.record_net_worth_snapshots(p_idempotency_key,p_snapshots);
create function public.void_net_worth_snapshot(p_idempotency_key text,p_snapshot_id uuid) returns jsonb
language sql security invoker set search_path=''
return juntia_private.void_net_worth_snapshot(p_idempotency_key,p_snapshot_id);
create function public.link_credit_to_item(p_idempotency_key text,p_item_id uuid,p_expected_version integer,p_credit_id uuid) returns jsonb
language sql security invoker set search_path=''
return juntia_private.link_credit_to_item(p_idempotency_key,p_item_id,p_expected_version,p_credit_id);
create function public.unlink_credit_from_item(p_idempotency_key text,p_item_id uuid,p_expected_version integer,p_credit_id uuid) returns jsonb
language sql security invoker set search_path=''
return juntia_private.unlink_credit_from_item(p_idempotency_key,p_item_id,p_expected_version,p_credit_id);
revoke all on function public.create_net_worth_item(text,text,text,text,text,text,text,text,date,text,text,text,date),
 public.update_net_worth_item(text,uuid,integer,text,text,text,text,text,date,text,text),
 public.archive_net_worth_item(text,uuid,integer),
 public.set_net_worth_item_shares(text,uuid,integer,jsonb),
 public.record_net_worth_snapshots(text,jsonb),
 public.void_net_worth_snapshot(text,uuid),
 public.link_credit_to_item(text,uuid,integer,uuid),
 public.unlink_credit_from_item(text,uuid,integer,uuid) from public,anon,authenticated;
grant execute on function public.create_net_worth_item(text,text,text,text,text,text,text,text,date,text,text,text,date),
 public.update_net_worth_item(text,uuid,integer,text,text,text,text,text,date,text,text),
 public.archive_net_worth_item(text,uuid,integer),
 public.set_net_worth_item_shares(text,uuid,integer,jsonb),
 public.record_net_worth_snapshots(text,jsonb),
 public.void_net_worth_snapshot(text,uuid),
 public.link_credit_to_item(text,uuid,integer,uuid),
 public.unlink_credit_from_item(text,uuid,integer,uuid) to authenticated;

revoke create on schema juntia_private from juntia_writer;

-- =====================================================================================================================
-- Parte 3 · Lecturas (data-model, «Lecturas»). Invoker: leen con la RLS de quien llama. Importes como TEXTO; el
-- created_at de las fotos, en UTC con ancho fijo, para que el dominio lo compare como texto (FR-021).
-- =====================================================================================================================
create function juntia_private.net_worth_item_json(i juntia_data.net_worth_items) returns jsonb
language sql stable security invoker set search_path=''
return jsonb_build_object('id',i.id,'context',case when i.group_id is null then 'me' else 'us' end,'item_class',i.item_class,'item_type',i.item_type,
 'name',i.name,'note',i.note,'legal_holder',i.legal_holder,'availability',i.availability,'maturity_date',i.maturity_date,
 'final_price_minor',i.final_price_minor::text,'acquisition_minor',i.acquisition_minor::text,'status',i.status,'version',i.version,
 'created_at',i.created_at,'updated_at',i.updated_at);
create function juntia_private.net_worth_snapshot_json(s juntia_data.net_worth_snapshots) returns jsonb
language sql stable security invoker set search_path=''
return jsonb_build_object('id',s.id,'as_of_date',s.as_of_date,'amount_minor',s.amount_minor::text,
 'author',case when s.author_user_id=(select auth.uid()) then 'me' else 'partner' end,'confirms_snapshot_id',s.confirms_snapshot_id,
 'created_at',to_char(s.created_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'voided_at',s.voided_at);
create function juntia_private.net_worth_shares_json(p_item_id uuid) returns jsonb
language sql stable security invoker set search_path=''
return (select coalesce(jsonb_agg(jsonb_build_object('person',case when s.user_id=(select auth.uid()) then 'me' else 'partner' end,
  'percent',s.percent,'join_order',m.join_order) order by m.join_order),'[]'::jsonb)
 from juntia_data.net_worth_item_shares s join juntia_data.net_worth_items i on i.id=s.item_id
 left join juntia_data.group_members m on m.group_id=i.group_id and m.user_id=s.user_id
 where s.item_id=p_item_id);
-- Un elemento de la lista: sus fotos NO anuladas (el dominio elige la vigente), su participación y sus vínculos.
create function juntia_private.net_worth_list_item_json(i juntia_data.net_worth_items) returns jsonb
language sql stable security invoker set search_path=''
return juntia_private.net_worth_item_json(i)||jsonb_build_object(
 'snapshots',(select coalesce(jsonb_agg(juntia_private.net_worth_snapshot_json(s) order by s.as_of_date,s.created_at,s.id),'[]'::jsonb)
   from juntia_data.net_worth_snapshots s where s.item_id=i.id and s.voided_at is null),
 'shares',case when i.group_id is null then null else juntia_private.net_worth_shares_json(i.id) end,
 'credit_ids',(select coalesce(jsonb_agg(l.credit_id order by l.created_at,l.credit_id),'[]'::jsonb)
   from juntia_data.net_worth_credit_links l where l.item_id=i.id));
revoke all on function juntia_private.net_worth_item_json(juntia_data.net_worth_items),juntia_private.net_worth_snapshot_json(juntia_data.net_worth_snapshots),
 juntia_private.net_worth_shares_json(uuid),juntia_private.net_worth_list_item_json(juntia_data.net_worth_items) from public,anon;
grant execute on function juntia_private.net_worth_item_json(juntia_data.net_worth_items),juntia_private.net_worth_snapshot_json(juntia_data.net_worth_snapshots),
 juntia_private.net_worth_shares_json(uuid),juntia_private.net_worth_list_item_json(juntia_data.net_worth_items) to authenticated;

-- Los errores de las lecturas, con una lista cerrada (como credit_read_raise de la 009).
create function juntia_private.net_worth_read_raise(p_code text,p_message text,p_detail text) returns jsonb
language plpgsql volatile security invoker set search_path='' as $$
begin
 if not coalesce((p_code,p_message) in (('JT001','notAuthenticated'),('JT801','netWorthItemNotFound'),('JT804','netWorthInvalid')),false) then
  raise exception using errcode='22023',message='netWorthRaiseNotAllowed';
 end if;
 if p_detail is null then raise exception using errcode=p_code,message=p_message;
 else raise exception using errcode=p_code,message=p_message,detail=p_detail;
 end if;
end $$;
revoke all on function juntia_private.net_worth_read_raise(text,text,text) from public,anon,authenticated;
grant execute on function juntia_private.net_worth_read_raise(text,text,text) to authenticated;

-- La lista (R4): en me, los elementos propios y, aparte, los de Nosotros con su participación, para «tu parte» (nunca
-- sumados, FR-053); en us, solo los de Nosotros. Los créditos NO se duplican aquí: se leen con credits_screen. Nada del
-- Yo del otro: la RLS no lo deja ver y ningún recuento lo menciona. Sin cifras de patrimonio: las calcula el dominio.
create function public.net_worth_screen(p_context text) returns jsonb
language sql stable security invoker set search_path=''
begin atomic
 select juntia_private.net_worth_read_raise('JT001','notAuthenticated',null) where (select auth.uid()) is null;
 select juntia_private.net_worth_read_raise('JT804','netWorthInvalid','context') where p_context is null or p_context not in ('me','us');
 select jsonb_build_object('context',p_context,'today',(statement_timestamp() at time zone 'America/Bogota')::date,
  'items',(select coalesce(jsonb_agg(juntia_private.net_worth_list_item_json(i) order by i.status='archived',i.created_at,i.id),'[]'::jsonb)
   from juntia_data.net_worth_items i
   where (p_context='me' and i.owner_user_id=(select auth.uid())) or (p_context='us' and i.group_id is not null)),
  'shared_items',case when p_context='me' then (select coalesce(jsonb_agg(juntia_private.net_worth_list_item_json(i) order by i.status='archived',i.created_at,i.id),'[]'::jsonb)
   from juntia_data.net_worth_items i where i.group_id is not null) end);
end;

-- El detalle: un elemento, todas sus fotos (también las anuladas: el historial, FR-055), su participación y los créditos
-- vinculados que quien llama ve. Uno ajeno o inexistente: el mismo JT801 (FR-080).
create function public.net_worth_item_detail(p_item_id uuid) returns jsonb
language sql stable security invoker set search_path=''
begin atomic
 select juntia_private.net_worth_read_raise('JT001','notAuthenticated',null) where (select auth.uid()) is null;
 select juntia_private.net_worth_read_raise('JT801','netWorthItemNotFound',null)
  where not exists(select 1 from juntia_data.net_worth_items x where x.id=p_item_id);
 select jsonb_build_object('today',(statement_timestamp() at time zone 'America/Bogota')::date,
  'item',juntia_private.net_worth_item_json(i),
  'snapshots',(select coalesce(jsonb_agg(juntia_private.net_worth_snapshot_json(s) order by s.as_of_date,s.created_at,s.id),'[]'::jsonb)
    from juntia_data.net_worth_snapshots s where s.item_id=i.id),
  'shares',case when i.group_id is null then null else juntia_private.net_worth_shares_json(i.id) end,
  'credit_ids',(select coalesce(jsonb_agg(l.credit_id order by l.created_at,l.credit_id),'[]'::jsonb)
    from juntia_data.net_worth_credit_links l where l.item_id=i.id))
 from juntia_data.net_worth_items i where i.id=p_item_id;
end;
revoke all on function public.net_worth_screen(text),public.net_worth_item_detail(uuid) from public,anon;
grant execute on function public.net_worth_screen(text),public.net_worth_item_detail(uuid) to authenticated;
