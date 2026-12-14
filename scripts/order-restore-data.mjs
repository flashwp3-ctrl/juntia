// T026b: orden de importación, no cambia el archivo respaldado ni sus valores.
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

/** Recorre solo caracteres fuera de literales/comentarios; admite E'', '' y "". */
function walk(sql,plain) {
  let quote='',escape=false,dollar='',comment=0;
  for(let i=0;i<sql.length;i++) {
    const c=sql[i],next=sql[i+1];
    if(comment) {if(c==='/'&&next==='*'){comment++;i++;}else if(c==='*'&&next==='/'){comment--;i++;}continue;}
    if(dollar) {if(sql.startsWith(dollar,i)){i+=dollar.length-1;dollar='';}continue;}
    if(quote) {
      if(escape&&c==='\\'){i++;continue;}
      if(c===quote){if(next===quote)i++;else quote='';}continue;
    }
    if(c==='-'&&next==='-'){const end=sql.indexOf('\n',i);i=end<0?sql.length:end;continue;}
    if(c==='/'&&next==='*'){comment=1;i++;continue;}
    if(c==="'"||c==='"'){quote=c;escape=c==="'"&&/[eE]/.test(sql[i-1]??'')&&!/[\w$]/.test(sql[i-2]??'');continue;}
    if(c==='$'){const match=sql.slice(i).match(/^\$(?:[A-Za-z_][A-Za-z_0-9]*)?\$/);if(match){dollar=match[0];i+=dollar.length-1;continue;}}
    const stop=plain(c,i);if(stop===false)return;
  }
  if(quote||dollar||comment)throw new Error('Dump SQL incompleto');
}
const code=sql=>sql.replace(/^(?:\s+|--[^\n]*(?:\n|$)|\/\*[\s\S]*?\*\/)*/,'').trim();
function statements(sql) {
  const items=[];let start=0,skipUntil=0;
  walk(sql,(c,i)=>{
    if(i<skipUntil)return;
    if(c==='\\'&&/^\s*$/.test(sql.slice(sql.lastIndexOf('\n',i-1)+1,i))) {
      const end=sql.indexOf('\n',i);skipUntil=end<0?sql.length:end+1;
      items.push(sql.slice(start,skipUntil));start=skipUntil;
    }else if(c===';'){items.push(sql.slice(start,i+1));start=i+1;}
  });
  const tail=sql.slice(start);if(code(tail))throw new Error('Dump SQL sin terminador');
  return {items,tail};
}
function values(sql) {
  const atoms=[];let start=0,depth=0,ended=false,suffix='';
  walk(sql,(c,i)=>{
    if(c==='(')depth++;
    if(c===')'){if(depth===0){atoms.push(sql.slice(start,i).trim());ended=true;suffix=sql.slice(i+1).trim();return false;}depth--;}
    if(c===','&&depth===0){atoms.push(sql.slice(start,i).trim());start=i+1;}
  });
  if(!ended)throw new Error('VALUES incompleto');return {atoms,suffix};
}
const tableOrder=['auth.users','auth.identities','juntia_data.profiles',
  // 007 · PR B (D4): el descarte del módulo de Inicio solo apunta a auth.users; sin triggers.
  'juntia_data.home_dismissals','juntia_data.categories','juntia_data.signup_allowlist','juntia_data.groups','juntia_data.group_members','juntia_data.group_invitations','juntia_data.transactions','juntia_data.transaction_allocations','juntia_data.settlements','juntia_data.budgets','juntia_data.budget_versions','juntia_data.savings_goals','juntia_data.goal_ledger_entries','juntia_data.goal_usage_allocations','juntia_data.goal_usage_confirmations','juntia_data.outings','juntia_data.outing_transactions',
  // 007 (research R14): la historia de estados tras metas y asientos; reglas, versiones, pausas e instancias tras las metas;
  // los vínculos tras movimientos y asientos. Todas antes de audit_events.
  'juntia_data.goal_status_events','juntia_data.recurring_rules','juntia_data.recurring_rule_versions','juntia_data.recurring_rule_pauses',
  'juntia_data.recurring_occurrences','juntia_data.recurring_occurrence_links',
  // 007 · PR C (research R14; ADR-019 §10): los Atajos, después de categories y de groups, antes de audit_events. Sin triggers.
  'juntia_data.capture_presets',
  // 008 (ADR-021 §7.4; research R11): las cinco tablas de la distribución, después de groups, group_members y
  // savings_goals (sus claves foráneas) y después de Recurrentes y Atajos, para no mover ningún rango existente; la raíz
  // antes que las revisiones y estas antes que sus hijas. Todas antes de audit_events.
  'juntia_data.distributions','juntia_data.distribution_revisions','juntia_data.distribution_allocations',
  'juntia_data.distribution_provision_marks','juntia_data.distribution_shared_figures',
  // 009 (ADR-022 §11; plan R9): las tres tablas de Créditos y deudas, después de groups, group_members y recurring_rules
  // (sus claves foráneas) y después de la distribución, para no mover ningún rango existente; el crédito antes que sus
  // eventos y su responsabilidad. Sin protocolo propio: sus guardias y el trigger diferido exceptúan al dueño de la tabla,
  // y las reglas de la fila (tasa exacta, primera cuota) son checks que la carga cumple igual. Antes de audit_events.
  'juntia_data.credits','juntia_data.credit_events','juntia_data.credit_shares',
  // 010 (ADR-023 §9; plan R8): las cuatro tablas de Patrimonio, después de groups y de los créditos (el vínculo apunta al
  // crédito), para no mover ningún rango existente; el elemento antes que sus fotos, su participación y sus vínculos. Sin
  // protocolo propio ni triggers suspendidos: sus guardias, el chequeo de la foto y del vínculo y el trigger diferido de
  // la participación exceptúan al dueño de la tabla. La foto que confirma otra (`confirms_snapshot_id`) puede venir antes
  // que la confirmada en el volcado (anular mueve la fila): esa clave foránea es diferible y se difiere al principio de la
  // carga (NET_WORTH_DEFER), así que se comprueba al final, con SET CONSTRAINTS ALL IMMEDIATE. Antes de audit_events.
  'juntia_data.net_worth_items','juntia_data.net_worth_snapshots','juntia_data.net_worth_item_shares','juntia_data.net_worth_credit_links',
  // 011 (ADR-024 §6; plan R9): las dos tablas de Flujo, después de las metas y de Patrimonio (el vínculo apunta a la meta y
  // a la cuenta) y de groups (la declaración de la pareja). Sin protocolo propio ni triggers suspendidos: el guardián del
  // vínculo y el del gasto esencial exceptúan al dueño de la tabla, y check-invariants.sql mira lo que ellos comprobarían.
  'juntia_data.goal_account_links','juntia_data.essential_expense_declarations',
  // 012 (ADR-025; plan R8): las cuatro tablas de Proyecciones, después de groups. Los ajustes, después de su escenario (la
  // única clave foránea). Sin triggers suspendidos: los tres guardianes exceptúan al dueño de la tabla.
  'juntia_data.projection_base_assumptions','juntia_data.projection_asset_payment_marks','juntia_data.projection_scenarios',
  'juntia_data.projection_adjustments',
  'juntia_data.audit_events','juntia_data.idempotency_records'];

// 010 (T016): solo esta clave foránea, y solo si la copia trae fotos. Nunca suspende un trigger ni otra restricción.
export const NET_WORTH_DEFER='SET CONSTRAINTS juntia_data.net_worth_snapshots_confirms_snapshot_id_fkey DEFERRED;';

export function orderRestoreData(sql) {
  const {items,tail}=statements(sql);const before=[],inserts=[],after=[];let seen=false;
  for(const [index,item] of items.entries()) {
    const text=code(item);
    if(/^INSERT\s/i.test(text)) {
      const match=text.match(/^INSERT INTO\s+"?(\w+)"?\."?(\w+)"?\s*\(([^)]*)\)\s*VALUES\s*\(/i);
      if(!match)throw new Error('INSERT fuera del formato de pg_dump --column-inserts');
      const table=`${match[1]}.${match[2]}`,rank=tableOrder.indexOf(table);
      if(rank<0)throw new Error('Tabla no prevista en el restaurador');
      const {atoms,suffix}=values(text.slice(match[0].length));
      if(!/^(?:ON\s+CONFLICT\s+DO\s+NOTHING\s*)?;$/i.test(suffix))throw new Error('Sufijo INSERT fuera del formato de pg_dump');
      const columns=match[3].split(',').map(s=>s.trim().replaceAll('"',''));
      if(atoms.length!==columns.length)throw new Error('Columnas/valores incoherentes');
      let joinOrder=0;
      if(table==='juntia_data.goal_ledger_entries') joinOrder=atoms[columns.indexOf('kind')]==="'void'"?1:0;
      if(table==='juntia_data.group_members') {
        const raw=atoms[columns.indexOf('join_order')];
        if(!raw||!/^'?([12])'?$/.test(raw))throw new Error('join_order no válido');
        joinOrder=Number(raw.replaceAll("'",''));
      }
      inserts.push({item,rank,joinOrder,index});seen=true;
    }else {
      if(/^SET\s+(?:(?:LOCAL|SESSION)\s+)?"?session_replication_role"?(?:\s|=|TO\b)/i.test(text))throw new Error('SET de replicación no permitido');
      if(/^SELECT\s+pg_catalog\.set_config\b/i.test(text)&&!/^SELECT\s+pg_catalog\.set_config\s*\(\s*'search_path'\s*,\s*''\s*,\s*false\s*\)\s*;$/i.test(text))throw new Error('set_config fuera del formato de pg_dump');
      if(text&&!/^(?:SET\s|SELECT pg_catalog\.(?:set_config|setval)\s*\(|\\(?:un)?restrict\s)/i.test(text))throw new Error('Sentencia fuera del formato data-only');
      // pg_dump usa off para no ocultar filas al exportar. Al cargar, los
      // triggers definer de membership necesitan aplicar sus políticas RLS;
      // off provoca un error aun cuando esas políticas permiten la lectura.
      // Solo cambia la copia de carga, nunca el respaldo ni sus valores.
      const loadItem=/^SET\s+row_security\s*=\s*off\s*;$/i.test(text)
        ? item.replace(/off(\s*;)\s*$/i,'on$1') : item;
      (seen?after:before).push(loadItem);
    }
  }
  inserts.sort((a,b)=>a.rank-b.rank||a.joinOrder-b.joinOrder||a.index-b.index);
  const planning=inserts.some(i=>i.rank>=tableOrder.indexOf('juntia_data.budgets')&&i.rank<=tableOrder.indexOf('juntia_data.goal_usage_confirmations'));
  const protocol=part=>planning?readFileSync(new URL('../supabase/restore/planning-load-'+part+'.sql',import.meta.url),'utf8'):'';
  // 006 · T041 (AGENTS §17; autorizado el 30 nov 2026, «autoriza»): solo si hay etiquetas de Planes.
  const outings=inserts.some(i=>i.rank===tableOrder.indexOf('juntia_data.outing_transactions'));
  const outingProtocol=part=>outings?readFileSync(new URL('../supabase/restore/outings-load-'+part+'.sql',import.meta.url),'utf8'):'';
  // 007 · T042 (F142-5): el indicador del ancla histórica, solo si hay reglas, dentro de la misma carga y antes de ellas;
  // se apaga antes de check-invariants.sql, que los dos caminos corren a continuación en la misma transacción.
  const recurring=inserts.some(i=>i.rank===tableOrder.indexOf('juntia_data.recurring_rules'));
  const recurringProtocol=part=>recurring?readFileSync(new URL('../supabase/restore/recurring-load-'+part+'.sql',import.meta.url),'utf8'):'';
  // 008 (ADR-021 §7.4; research R11; autorizado por F-2, «Sí, ya lo autoriza (Recomendado)», 10 dic 2026): su propio
  // indicador, solo si hay revisiones. Inicio al final de los inicios y final al principio de los finales: drena su
  // restricción diferida con el indicador encendido antes de que planning-load-end.sql o el cierre de los dos caminos
  // hagan SET CONSTRAINTS ALL IMMEDIATE. No suspende ningún trigger.
  const distribution=inserts.some(i=>i.rank===tableOrder.indexOf('juntia_data.distribution_revisions'));
  const distributionProtocol=part=>distribution?readFileSync(new URL('../supabase/restore/distribution-load-'+part+'.sql',import.meta.url),'utf8'):'';
  const netWorthDefer=inserts.some(i=>i.rank===tableOrder.indexOf('juntia_data.net_worth_snapshots'))?NET_WORTH_DEFER:'';
  return [...before,protocol('start'),outingProtocol('start'),recurringProtocol('start'),distributionProtocol('start'),netWorthDefer,...inserts.map(i=>i.item),...after,
    distributionProtocol('end'),recurringProtocol('end'),outingProtocol('end'),protocol('end'),tail].join('\n');
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url) {
  const [input,output]=process.argv.slice(2);if(!input||!output)throw new Error('Faltan rutas de entrada/salida');
  writeFileSync(output,orderRestoreData(readFileSync(input,'utf8')),{mode:0o600});
}
