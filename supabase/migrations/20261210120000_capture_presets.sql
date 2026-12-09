-- 007 · Recurrentes · migración de C (PR C; T106). Los Atajos de captura (presets): ADR-019 (Aceptado el 9 dic 2026,
-- con P1–P7); data-model §9; contracts/db-api.md, «B y C»; research R13 y R14; FR-070–FR-075, FR-092.
--
-- Un atajo es una plantilla de Anotar: no es dinero. No genera obligaciones, instancias, compromisos de presupuesto ni
-- ninguna cifra (FR-070, FR-072; ADR-019 §7). Ninguna lectura de recurrencias lee esta tabla y ninguna lectura de atajos
-- lee recurrencias. Ninguna escritura de dinero conoce los atajos: el movimiento no guarda de qué atajo salió (§6).
--
-- No redefine ninguna función de MVP-1, de Planes ni de A1/B (regla 7). Solo amplía, borrando y creando de nuevo con la
-- lista ampliada, dos restricciones existentes (ADR-019, «Consecuencias»):
--  - idempotency_records_action_check, con las dos altas (P6);
--  - audit_events_entity_type_check, con capture_preset (P5, P7). La de action no cambia: create, update y delete ya están.
--
-- Errores nuevos (serie JT5xx libre; texto en src/lib/copy/es.ts, clase en src/lib/db/errors.ts):
--   JT501 presetNotFound · JT502 presetLimitReached (detail: 'me' o 'couple', el tope alcanzado; nunca un recuento)
--   JT503 presetInvalid
-- y los de P0 que ya existen: JT001, JT008, JT009, JT010 (el movimiento de origen no visible), JT011 versionConflict,
-- JT105 coupleNotActive, JT110 invalidSplit, JT111 notCoupleMember, JT118 invalidSplitMode.

-- Permiso temporal para transferir la propiedad a juntia_writer (regla 11: se revoca al final de esta migración).
grant create on schema juntia_private to juntia_writer;

-- =====================================================================================================================
-- Tabla (data-model §9; ADR-019 §1 y §2).
-- =====================================================================================================================
create table juntia_data.capture_presets (
 id uuid primary key default gen_random_uuid(),
 owner_user_id uuid references auth.users(id),
 group_id uuid references juntia_data.groups(id),
 kind text not null check(kind in ('expense','income')),
 name text not null check(name=btrim(name) and char_length(name) between 1 and 40),
 category_id text not null,
 amount_minor bigint check(amount_minor>0 and amount_minor%100=0 and amount_minor<=99999999900),
 payer_user_id uuid references auth.users(id),
 split_mode text check(split_mode in ('equal','percent','amount')),
 split_percents smallint[],
 parts jsonb,
 note text check(note=btrim(note) and char_length(note) between 1 and 140),
 version integer not null default 1 check(version>=1),
 created_by uuid not null references auth.users(id),
 updated_by uuid not null references auth.users(id),
 created_at timestamptz not null default clock_timestamp(),
 updated_at timestamptz not null default clock_timestamp(),
 -- La categoría es de su mismo tipo (categories tiene unique(id, kind)).
 foreign key(category_id,kind) references juntia_data.categories(id,kind),
 -- §2: privado XOR de la pareja; el ingreso, solo privado (28.9; como transactions_income_private).
 constraint capture_presets_context check((owner_user_id is not null)<>(group_id is not null)),
 constraint capture_presets_income_private check(kind<>'income' or group_id is null),
 -- §1: el pagador y el reparto solo en un atajo de la pareja; en uno privado van vacíos.
 constraint capture_presets_split_couple check(group_id is not null or (payer_user_id is null and split_mode is null and split_percents is null and parts is null)),
 -- Un reparto lleva siempre pagador. Un atajo de la pareja puede llevar el pagador sin reparto (decisión de Alejandro
 -- del 9 dic 2026 sobre §5, «Copiar pagador, no el reparto»: copiado de un gasto por importe) o ninguno de los dos
 -- (desde un movimiento privado con «La pareja»: no hay nada que copiar). Sin reparto, Anotar usa su reparto inicial.
 constraint capture_presets_split_pair check(split_mode is null or payer_user_id is not null),
 -- Los porcentajes solo en «percent»; las partes solo en «amount» (en «equal» y «percent» las partes se derivan del
 -- importe al guardar, con ADR-002, igual que en Anotar).
 constraint capture_presets_split_percents check((split_percents is not null)=(split_mode is not distinct from 'percent')),
 constraint capture_presets_split_parts check((parts is not null)=(split_mode is not distinct from 'amount') and (parts is null or jsonb_typeof(parts)='object'))
);
comment on table juntia_data.capture_presets is
 'Atajos de captura (ADR-019): plantillas de Anotar. No son dinero ni se prevén; rellenan el borrador y nunca guardan.';
create index capture_presets_owner on juntia_data.capture_presets(owner_user_id,created_at,id) where owner_user_id is not null;
create index capture_presets_group on juntia_data.capture_presets(group_id,created_at,id) where group_id is not null;
-- El borrado de cuenta busca por las otras referencias a personas (ADR-019 §10).
create index capture_presets_payer on juntia_data.capture_presets(payer_user_id) where payer_user_id is not null;

alter table juntia_data.capture_presets enable row level security;
revoke all on juntia_data.capture_presets from public,anon,authenticated;
-- authenticated no tiene usage sobre juntia_data (C3): solo la lee a través de la vista invoker capture_presets_list.
grant select on juntia_data.capture_presets to authenticated;
grant select,insert,delete on juntia_data.capture_presets to juntia_writer;
-- El contexto (owner_user_id, group_id) y el tipo no se editan (P6): writer no tiene update sobre esas columnas.
grant update(name,category_id,amount_minor,payer_user_id,split_mode,split_percents,parts,note,version,updated_by,updated_at)
 on juntia_data.capture_presets to juntia_writer;

-- §2, visibilidad: uno privado, solo su dueña; uno de la pareja, los dos miembros activos de esa pareja activa. Ana,
-- sin pareja, no ve ninguno ajeno. Escritura solo de juntia_writer, acotada igual (P5: cualquiera de los dos edita o
-- borra uno de la pareja; uno privado, solo su dueña).
create policy capture_presets_read on juntia_data.capture_presets for select to authenticated,juntia_writer
 using(owner_user_id=(select auth.uid()) or (group_id is not null and juntia_private.is_couple_member(group_id)));
create policy capture_presets_insert on juntia_data.capture_presets for insert to juntia_writer
 with check(created_by=(select auth.uid()) and updated_by=(select auth.uid())
  and ((group_id is null and owner_user_id=(select auth.uid())) or (owner_user_id is null and juntia_private.is_couple_member(group_id))));
create policy capture_presets_update on juntia_data.capture_presets for update to juntia_writer
 using((group_id is null and owner_user_id=(select auth.uid())) or (group_id is not null and juntia_private.is_couple_member(group_id)))
 with check(updated_by=(select auth.uid())
  and ((group_id is null and owner_user_id=(select auth.uid())) or (group_id is not null and juntia_private.is_couple_member(group_id))));
create policy capture_presets_delete on juntia_data.capture_presets for delete to juntia_writer
 using((group_id is null and owner_user_id=(select auth.uid())) or (group_id is not null and juntia_private.is_couple_member(group_id)));

-- =====================================================================================================================
-- Auditoría e idempotencia ampliadas (ADR-019 §8 y «Consecuencias»). Las listas son las de la migración de A1
-- (20261203120000_recurring_tables.sql) más lo nuevo, al final.
-- =====================================================================================================================
alter table juntia_data.audit_events drop constraint audit_events_entity_type_check;
alter table juntia_data.audit_events add constraint audit_events_entity_type_check check(entity_type in ('transaction','settlement','group','invitation','budget','goal','goal_entry','usage_request',
 'outing','outing_tag','cover_photo','recurring_rule','recurring_occurrence','capture_preset'));
alter table juntia_data.idempotency_records drop constraint idempotency_records_action_check;
alter table juntia_data.idempotency_records add constraint idempotency_records_action_check check(action in (
 'create_transaction','update_transaction','void_transaction','create_shared_expense','update_shared_expense','void_shared_expense',
 'reclassify_to_shared','undo_reclassify_to_shared','register_settlement','void_settlement','create_invitation','regenerate_invitation','cancel_invitation','accept_invitation',
 'create_budget','update_budget','create_goal','update_goal','complete_goal','archive_goal','contribute_to_goal','withdraw_from_goal','void_goal_entry',
 'create_expense_with_goal','approve_usage_request','reject_usage_request','cancel_usage_request','remove_goal_usage',
 'create_outing','update_outing','close_outing','reopen_outing','delete_outing','tag_expenses','set_expense_outing','tag_expense',
 'create_transaction_in_outing','create_shared_expense_in_outing','create_expense_with_goal_in_outing',
 'create_recurring_rule','update_recurring_rule','change_recurring_frequency','pause_recurring_rule','resume_recurring_rule','end_recurring_rule',
 'delete_recurring_rule','confirm_expense_occurrence','confirm_income_occurrence','confirm_contribution_occurrence','link_occurrence',
 'skip_occurrence','unskip_occurrence',
 'create_capture_preset','create_capture_preset_from_transaction'));

-- =====================================================================================================================
-- Lectura: los atajos visibles para quien llama (ADR-019 §3; contracts/db-api.md). La regla por contexto la aplica el
-- adaptador sobre `scope`: en Yo, los privados propios y los de la pareja (P4); en Nosotros, solo los de la pareja.
-- La RLS de quien lee es la única fuente: nunca aparece un privado de la otra persona.
-- =====================================================================================================================
create view public.capture_presets_list with(security_invoker=true) as
 select p.id,case when p.group_id is null then 'me' else 'couple' end as scope,p.kind,p.name,p.category_id,p.amount_minor::text as amount_minor,
  p.payer_user_id,p.split_mode,p.split_percents,p.parts,p.note,p.version,p.created_at,p.updated_at
 from juntia_data.capture_presets p;
revoke all on public.capture_presets_list from public,anon,authenticated;
grant select on public.capture_presets_list to authenticated;

-- =====================================================================================================================
-- Base de las escrituras (invoker; solo para juntia_writer, que las llama desde las cuatro definer).
-- =====================================================================================================================
-- Lo que devuelve una escritura: la fila tal como la da la vista (importe como texto).
create function juntia_private.capture_preset_payload(p juntia_data.capture_presets) returns jsonb language sql stable security invoker set search_path=''
return jsonb_build_object('id',p.id,'scope',case when p.group_id is null then 'me' else 'couple' end,'kind',p.kind,'name',p.name,
 'category_id',p.category_id,'amount_minor',p.amount_minor::text,'payer_user_id',p.payer_user_id,'split_mode',p.split_mode,
 'split_percents',to_jsonb(p.split_percents),'parts',p.parts,'note',p.note,'version',p.version,'created_at',p.created_at,'updated_at',p.updated_at);

-- Lo que el evento de auditoría guarda (§8): la entidad, la acción, el actor y la fecha. Para que el borrado y la
-- auditoría no copien datos de un atajo, el evento solo lleva el contexto y la versión, nunca sus campos.
create function juntia_private.capture_preset_event(p juntia_data.capture_presets,p_action text) returns void language plpgsql security invoker set search_path='' as $$
declare n integer;
begin
 insert into juntia_data.audit_events(actor_user_id,entity_type,entity_id,action,"after",visible_to_user_id)
  values(juntia_private.current_uid(),'capture_preset',p.id,p_action,
   jsonb_build_object('scope',case when p.group_id is null then 'me' else 'couple' end,'version',p.version),
   -- P7: los eventos de un atajo privado llevan su dueña como clasificación (ADR-015 §1; data-model §7).
   p.owner_user_id);
 get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
end $$;

-- Campos comunes de alta y edición. Devuelve el importe ya validado (o null). El nombre y la nota llegan sin espacios
-- sobrantes; una nota vacía es «sin nota».
create function juntia_private.capture_preset_fields(p_name text,p_amount_minor text,p_note text) returns bigint language plpgsql stable security invoker set search_path='' as $$
declare v bigint;
begin
 if p_name is null or char_length(btrim(p_name)) not between 1 and 40 then raise exception using errcode='JT503',message='presetInvalid'; end if;
 if p_note is not null and char_length(btrim(p_note))>140 then raise exception using errcode='JT503',message='presetInvalid'; end if;
 if p_amount_minor is null then return null; end if;
 v:=juntia_private.parse_amount_minor(p_amount_minor);
 if v<=0 or v%100<>0 or v>99999999900 then raise exception using errcode='JT002',message='invalidAmount'; end if;
 return v;
end $$;

-- El reparto de un atajo de la pareja (§1), con las mismas reglas que un gasto de la pareja donde aplican (ADR-002):
-- pagador miembro activo; modo conocido; en «percent», dos porcentajes de 0 a 100 que suman 100; en «amount», las
-- partes de los dos miembros activos, múltiplos de 100, con alguna positiva, y que suman el importe si el atajo lo
-- tiene. Sin importe, las partes por importe se guardan como plantilla y Anotar las contrasta con el importe que se
-- escriba al guardar, como cualquier borrador (§6).
create function juntia_private.capture_preset_split(p_group uuid,p_amount bigint,p_payer uuid,p_mode text,p_percents smallint[],p_parts jsonb) returns void
language plpgsql stable security invoker set search_path='' as $$
declare part record; total numeric:=0; positives integer:=0; n integer:=0; v bigint;
begin
 if p_payer is null and p_mode is null and p_percents is null and p_parts is null then return; end if;
 if p_payer is null or not exists(select 1 from juntia_data.group_members where group_id=p_group and user_id=p_payer and status='active') then
  raise exception using errcode='JT111',message='notCoupleMember';
 end if;
 -- Solo el pagador, sin reparto (§5 con la decisión del 9 dic 2026): válido; el reparto se elige al anotar.
 if p_mode is null and p_percents is null and p_parts is null then return; end if;
 if p_mode is null or p_mode not in ('equal','percent','amount') then raise exception using errcode='JT118',message='invalidSplitMode'; end if;
 if p_mode='percent' then
  if p_percents is null or cardinality(p_percents)<>2 or array_ndims(p_percents)<>1 or array_lower(p_percents,1)<>1 or array_position(p_percents,null) is not null
   or p_percents[1] not between 0 and 100 or p_percents[2] not between 0 and 100 or p_percents[1]+p_percents[2]<>100 then
   raise exception using errcode='JT110',message='invalidSplit';
  end if;
 elsif p_percents is not null then raise exception using errcode='JT110',message='invalidSplit';
 end if;
 if p_mode<>'amount' then
  if p_parts is not null then raise exception using errcode='JT110',message='invalidSplit'; end if;
  return;
 end if;
 if p_parts is null or jsonb_typeof(p_parts)<>'object' then raise exception using errcode='JT110',message='invalidSplit'; end if;
 for part in select e.key,e.value from jsonb_each(p_parts) e loop
  if not exists(select 1 from juntia_data.group_members where group_id=p_group and user_id::text=part.key and status='active') then
   raise exception using errcode='JT111',message='notCoupleMember';
  end if;
  if jsonb_typeof(part.value)<>'string' or (part.value#>>'{}') !~ '^[0-9]{1,19}$' then raise exception using errcode='JT110',message='invalidSplit'; end if;
  begin v:=(part.value#>>'{}')::bigint; exception when numeric_value_out_of_range then raise exception using errcode='JT110',message='invalidSplit'; end;
  if v%100<>0 then raise exception using errcode='JT110',message='invalidSplit'; end if;
  total:=total+v; n:=n+1; if v>0 then positives:=positives+1; end if;
 end loop;
 if n<>2 or positives=0 or (p_amount is not null and total<>p_amount) then raise exception using errcode='JT110',message='invalidSplit'; end if;
end $$;

-- Bloqueo de la raíz y tope (§4; research R13), en el orden de ADR-013 §3: la idempotencia ya pasó; ahora la raíz
-- (privado: el bloqueo de la dueña, el advisory por su id que usan todas las escrituras privadas de P0; pareja: la
-- fila de la pareja con lock_active_couple) y solo entonces se cuenta. Dos altas simultáneas se serializan en la
-- raíz, así que nunca superan el tope. Cada tope cuenta solo su contexto: el de la pareja, lo que ven los dos; el
-- privado, solo lo de quien escribe. El error dice qué tope se alcanzó y nunca un recuento (FR-061; T103).
create function juntia_private.capture_preset_root(p_context text) returns uuid language plpgsql security invoker set search_path='' as $$
declare uid uuid:=juntia_private.current_uid(); gid uuid; used integer;
begin
 if p_context='couple' then
  gid:=juntia_private.lock_active_couple();
  select count(*)::int into used from juntia_data.capture_presets where group_id=gid;
 else
  perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
  select count(*)::int into used from juntia_data.capture_presets where owner_user_id=uid;
 end if;
 -- P1: 10 privados por persona y 10 de la pareja por pareja.
 if used>=10 then raise exception using errcode='JT502',message='presetLimitReached',detail=p_context; end if;
 return gid;
end $$;

-- Un atajo por id, después de su raíz (pareja o dueña) y con la fila bloqueada. Uno que quien llama no ve, de otra
-- pareja o inexistente, responde igual: presetNotFound (FR-061).
create function juntia_private.lock_capture_preset(p_preset_id uuid) returns juntia_data.capture_presets language plpgsql security invoker set search_path='' as $$
declare p juntia_data.capture_presets; gid uuid;
begin
 select * into p from juntia_data.capture_presets where id=p_preset_id;
 if not found then raise exception using errcode='JT501',message='presetNotFound'; end if;
 if p.group_id is null then
  perform pg_advisory_xact_lock(hashtextextended(juntia_private.current_uid()::text,0));
 else
  gid:=juntia_private.lock_active_couple();
  if gid<>p.group_id then raise exception using errcode='JT501',message='presetNotFound'; end if;
 end if;
 select * into p from juntia_data.capture_presets where id=p_preset_id for update;
 if not found then raise exception using errcode='JT501',message='presetNotFound'; end if;
 return p;
end $$;

revoke all on function juntia_private.capture_preset_payload(juntia_data.capture_presets),juntia_private.capture_preset_event(juntia_data.capture_presets,text),
 juntia_private.capture_preset_fields(text,text,text),juntia_private.capture_preset_split(uuid,bigint,uuid,text,smallint[],jsonb),
 juntia_private.capture_preset_root(text),juntia_private.lock_capture_preset(uuid) from public,anon,authenticated;
grant execute on function juntia_private.capture_preset_payload(juntia_data.capture_presets),juntia_private.capture_preset_event(juntia_data.capture_presets,text),
 juntia_private.capture_preset_fields(text,text,text),juntia_private.capture_preset_split(uuid,bigint,uuid,text,smallint[],jsonb),
 juntia_private.capture_preset_root(text),juntia_private.lock_capture_preset(uuid) to juntia_writer;

-- =====================================================================================================================
-- Las cuatro escrituras (ADR-019 §8). Definer de juntia_writer con envoltorio invoker en public (patrón de P0).
-- =====================================================================================================================
-- Alta a mano (07·14c). p_context: 'me' (privado, el valor por defecto de la interfaz) o 'couple' (la acción explícita
-- de FR-074). Orden de ADR-013 §3: idempotencia → raíz → tope → inserción → auditoría.
create function juntia_private.create_capture_preset(p_idempotency_key text,p_context text,p_kind text,p_name text,p_category_id text,
 p_amount_minor text,p_note text,p_payer_user_id uuid,p_split_mode text,p_split_percents smallint[],p_parts jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare uid uuid:=juntia_private.current_uid(); a text:='create_capture_preset'; saved jsonb; gid uuid; v_amount bigint; p juntia_data.capture_presets; n integer;
begin
 saved:=juntia_private.begin_write(a,p_idempotency_key,jsonb_build_object('context',p_context,'kind',p_kind,'name',btrim(p_name),'category_id',p_category_id,
  'amount_minor',p_amount_minor,'note',nullif(btrim(p_note),''),'payer_user_id',p_payer_user_id,'split_mode',p_split_mode,'split_percents',p_split_percents,'parts',p_parts));
 if saved is not null then return saved; end if;
 if p_context is null or p_context not in ('me','couple') or p_kind is null or p_kind not in ('expense','income')
  or (p_context='couple' and p_kind<>'expense')
  or not exists(select 1 from juntia_data.categories c where c.id=p_category_id and c.kind=p_kind)
  or (p_context='me' and (p_payer_user_id is not null or p_split_mode is not null or p_split_percents is not null or p_parts is not null)) then
  raise exception using errcode='JT503',message='presetInvalid';
 end if;
 v_amount:=juntia_private.capture_preset_fields(p_name,p_amount_minor,p_note);
 gid:=juntia_private.capture_preset_root(p_context);
 if gid is not null then perform juntia_private.capture_preset_split(gid,v_amount,p_payer_user_id,p_split_mode,p_split_percents,p_parts); end if;
 insert into juntia_data.capture_presets(owner_user_id,group_id,kind,name,category_id,amount_minor,payer_user_id,split_mode,split_percents,parts,note,created_by,updated_by)
  values(case when gid is null then uid end,gid,p_kind,btrim(p_name),p_category_id,v_amount,p_payer_user_id,p_split_mode,p_split_percents,p_parts,
   nullif(btrim(p_note),''),uid,uid) returning * into p;
 get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 perform juntia_private.capture_preset_event(p,'create');
 return juntia_private.finish_write(a,p_idempotency_key,juntia_private.capture_preset_payload(p));
end $$;

-- Alta desde un movimiento visible (07·14d; §5). La copia la hace el servidor con una lista cerrada: el tipo, la
-- categoría y la descripción como nota; y, solo con 'couple' (la acción explícita, P3) y desde un gasto de la pareja,
-- el pagador y, si el reparto es 50/50 o por porcentaje, el modo y los porcentajes. De uno por importe, solo el pagador
-- (decisión del 9 dic 2026, «Copiar pagador, no el reparto»). Nunca vínculos financieros, liquidaciones,
-- usos de metas, plan, fecha, identificadores ni datos de una instancia recurrente. El importe NO se copia (P2): es
-- p_amount_minor, que la interfaz deja vacío al abrir. El movimiento de origen no cambia. Uno ajeno, anulado o
-- inexistente responde igual: transactionNotFound (FR-061).
create function juntia_private.create_capture_preset_from_transaction(p_idempotency_key text,p_transaction_id uuid,p_context text,p_name text,
 p_amount_minor text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare uid uuid:=juntia_private.current_uid(); a text:='create_capture_preset_from_transaction'; saved jsonb; gid uuid; v_amount bigint;
 t juntia_data.transactions; p juntia_data.capture_presets; n integer;
begin
 saved:=juntia_private.begin_write(a,p_idempotency_key,jsonb_build_object('transaction_id',p_transaction_id,'context',p_context,'name',btrim(p_name),
  'amount_minor',p_amount_minor));
 if saved is not null then return saved; end if;
 if p_context is null or p_context not in ('me','couple') then raise exception using errcode='JT503',message='presetInvalid'; end if;
 v_amount:=juntia_private.capture_preset_fields(p_name,p_amount_minor,null);
 -- ADR-013 §3: la raíz (y el tope) antes de leer el movimiento.
 gid:=juntia_private.capture_preset_root(p_context);
 -- Visible con la RLS de quien llama: uno propio, o uno compartido de su pareja activa. Solo activos.
 select * into t from juntia_data.transactions where id=p_transaction_id and status='active';
 if not found then raise exception using errcode='JT010',message='transactionNotFound'; end if;
 if t.group_id is not null and not juntia_private.is_couple_member(t.group_id) then raise exception using errcode='JT010',message='transactionNotFound'; end if;
 -- El ingreso es solo privado (§2).
 if p_context='couple' and t.type<>'expense' then raise exception using errcode='JT503',message='presetInvalid'; end if;
 if gid is not null and t.group_id is not null then
  if t.group_id<>gid then raise exception using errcode='JT010',message='transactionNotFound'; end if;
  -- Decisión de Alejandro del 9 dic 2026 sobre §5, «Copiar pagador, no el reparto»: de un gasto por importe se copia
  -- el pagador y el reparto queda vacío, para elegirlo al anotar (las partes dependen del importe, que no se copia, P2).
  -- El 50/50 y los porcentajes sí se copian.
  perform juntia_private.capture_preset_split(gid,v_amount,t.payer_user_id,case when t.split_mode<>'amount' then t.split_mode end,
   case when t.split_mode='percent' then t.split_percents end,null);
 end if;
 insert into juntia_data.capture_presets(owner_user_id,group_id,kind,name,category_id,amount_minor,payer_user_id,split_mode,split_percents,parts,note,created_by,updated_by)
  values(case when gid is null then uid end,gid,t.type,btrim(p_name),t.category_id,v_amount,
   case when gid is not null and t.group_id is not null then t.payer_user_id end,
   case when gid is not null and t.group_id is not null and t.split_mode<>'amount' then t.split_mode end,
   case when gid is not null and t.group_id is not null and t.split_mode='percent' then t.split_percents end,
   null,
   nullif(left(btrim(t.description),140),''),uid,uid) returning * into p;
 get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 perform juntia_private.capture_preset_event(p,'create');
 return juntia_private.finish_write(a,p_idempotency_key,juntia_private.capture_preset_payload(p));
end $$;

-- Edición con la versión vista (ADR-013 §3.5). Nombre, categoría, importe, nota, pagador y reparto. NO el contexto
-- ni el tipo (P6): un atajo privado no pasa a la pareja editándolo; se crea otro. Sin idempotencia: la versión ya
-- protege el reintento (§8). P5: en uno de la pareja, cualquiera de los dos.
create function juntia_private.update_capture_preset(p_preset_id uuid,p_expected_version integer,p_name text,p_category_id text,p_amount_minor text,
 p_note text,p_payer_user_id uuid,p_split_mode text,p_split_percents smallint[],p_parts jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare uid uuid:=juntia_private.current_uid(); p juntia_data.capture_presets; v_amount bigint; n integer;
begin
 if uid is null then raise exception using errcode='JT001',message='notAuthenticated'; end if;
 p:=juntia_private.lock_capture_preset(p_preset_id);
 if p.version is distinct from p_expected_version then raise exception using errcode='JT011',message='versionConflict'; end if;
 if not exists(select 1 from juntia_data.categories c where c.id=p_category_id and c.kind=p.kind)
  or (p.group_id is null and (p_payer_user_id is not null or p_split_mode is not null or p_split_percents is not null or p_parts is not null)) then
  raise exception using errcode='JT503',message='presetInvalid';
 end if;
 v_amount:=juntia_private.capture_preset_fields(p_name,p_amount_minor,p_note);
 if p.group_id is not null then perform juntia_private.capture_preset_split(p.group_id,v_amount,p_payer_user_id,p_split_mode,p_split_percents,p_parts); end if;
 update juntia_data.capture_presets set name=btrim(p_name),category_id=p_category_id,amount_minor=v_amount,payer_user_id=p_payer_user_id,
  split_mode=p_split_mode,split_percents=p_split_percents,parts=p_parts,note=nullif(btrim(p_note),''),
  version=version+1,updated_by=uid,updated_at=clock_timestamp()
  where id=p.id returning * into p;
 get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 perform juntia_private.capture_preset_event(p,'update');
 return juntia_private.capture_preset_payload(p);
end $$;

-- Borrado físico con la versión vista (§8): un atajo no es un movimiento, así que §5.4 del maestro no aplica. El
-- evento se escribe antes del borrado y no copia los campos del atajo; sobrevive al borrado (audit_events no tiene
-- clave foránea a la tabla).
create function juntia_private.delete_capture_preset(p_preset_id uuid,p_expected_version integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare uid uuid:=juntia_private.current_uid(); p juntia_data.capture_presets; n integer;
begin
 if uid is null then raise exception using errcode='JT001',message='notAuthenticated'; end if;
 p:=juntia_private.lock_capture_preset(p_preset_id);
 if p.version is distinct from p_expected_version then raise exception using errcode='JT011',message='versionConflict'; end if;
 perform juntia_private.capture_preset_event(p,'delete');
 delete from juntia_data.capture_presets where id=p.id;
 get diagnostics n=row_count; if n<>1 then raise exception using errcode='42501',message='writeDenied'; end if;
 return jsonb_build_object('deleted',p.id);
end $$;

-- Dueño, permisos y envoltorios públicos de las cuatro escrituras: entran en el inventario exacto de execute
-- (research.md:106, «En C, cuatro»; contracts/db-api.md).
do $$
declare s text;
begin
 foreach s in array array[
  'create_capture_preset(text,text,text,text,text,text,text,uuid,text,smallint[],jsonb)',
  'create_capture_preset_from_transaction(text,uuid,text,text,text)',
  'update_capture_preset(uuid,integer,text,text,text,text,uuid,text,smallint[],jsonb)',
  'delete_capture_preset(uuid,integer)'] loop
  execute format('alter function juntia_private.%s owner to juntia_writer',s);
  execute format('revoke all on function juntia_private.%s from public,anon,authenticated',s);
  execute format('grant execute on function juntia_private.%s to authenticated',s);
 end loop;
end $$;

create function public.create_capture_preset(p_idempotency_key text,p_context text,p_kind text,p_name text,p_category_id text,p_amount_minor text,
 p_note text,p_payer_user_id uuid,p_split_mode text,p_split_percents smallint[],p_parts jsonb) returns jsonb language sql security invoker set search_path=''
return juntia_private.create_capture_preset(p_idempotency_key,p_context,p_kind,p_name,p_category_id,p_amount_minor,p_note,p_payer_user_id,p_split_mode,p_split_percents,p_parts);
create function public.create_capture_preset_from_transaction(p_idempotency_key text,p_transaction_id uuid,p_context text,p_name text,p_amount_minor text)
returns jsonb language sql security invoker set search_path=''
return juntia_private.create_capture_preset_from_transaction(p_idempotency_key,p_transaction_id,p_context,p_name,p_amount_minor);
create function public.update_capture_preset(p_preset_id uuid,p_expected_version integer,p_name text,p_category_id text,p_amount_minor text,p_note text,
 p_payer_user_id uuid,p_split_mode text,p_split_percents smallint[],p_parts jsonb) returns jsonb language sql security invoker set search_path=''
return juntia_private.update_capture_preset(p_preset_id,p_expected_version,p_name,p_category_id,p_amount_minor,p_note,p_payer_user_id,p_split_mode,p_split_percents,p_parts);
create function public.delete_capture_preset(p_preset_id uuid,p_expected_version integer) returns jsonb language sql security invoker set search_path=''
return juntia_private.delete_capture_preset(p_preset_id,p_expected_version);

do $$
declare s text;
begin
 foreach s in array array[
  'create_capture_preset(text,text,text,text,text,text,text,uuid,text,smallint[],jsonb)',
  'create_capture_preset_from_transaction(text,uuid,text,text,text)',
  'update_capture_preset(uuid,integer,text,text,text,text,uuid,text,smallint[],jsonb)',
  'delete_capture_preset(uuid,integer)'] loop
  execute format('revoke all on function public.%s from public,anon,authenticated',s);
  execute format('grant execute on function public.%s to authenticated',s);
 end loop;
end $$;

-- Regla 11: el permiso temporal se revoca en la misma migración.
revoke create on schema juntia_private from juntia_writer;
