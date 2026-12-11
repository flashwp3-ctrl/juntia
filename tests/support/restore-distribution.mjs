// 008 · T039/T040 (ADR-021 §7.4; research R11): fixture sintética de la distribución para la integración y el ensayo
// de restauración. Filas de las cinco tablas como las dejaría el respaldo, escritas por el camino administrativo (como
// dueño, con el indicador de la carga), nunca desde la app: revisiones de meses anteriores al real, ajustes retirados
// por «Quitar ajuste» y por «Desde este mes», una operación de dos revisiones, cifras declaradas en meses pasados y una
// escrita sin pareja. Cifras hipotéticas; nunca datos reales.
import {randomUUID} from 'node:crypto';

const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export function distributionRestoreFixture({owner,member,group,privateGoal,sharedGoal}) {
 for(const id of [owner,member,group,privateGoal,sharedGoal])if(!uuid.test(id))throw new Error('Synthetic UUID required');
 const ids=Object.fromEntries(['anaRoot','usRoot','brunoRoot','a1','a2','a3','a4','a5a','a5b','u1','u2','b1'].map(k=>[k,randomUUID()]));
 const rows=[];const add=(key,table,values)=>rows.push({key,table:'juntia_data.'+table,values});
 const at=day=>day+'T15:00:00Z'; // 10:00 en Bogotá: lejos del cambio de mes.
 // Las tres raíces: Yo de Ana (cinco operaciones), Nosotros (dos) y Yo de Bruno (una).
 add('anaRoot','distributions',{id:ids.anaRoot,owner_user_id:owner,group_id:null,version:5,created_by:owner,updated_by:owner,created_at:at('2026-09-02'),updated_at:at('2026-10-20')});
 add('usRoot','distributions',{id:ids.usRoot,owner_user_id:null,group_id:group,version:2,created_by:owner,updated_by:member,created_at:at('2026-09-03'),updated_at:at('2026-11-04')});
 add('brunoRoot','distributions',{id:ids.brunoRoot,owner_user_id:member,group_id:null,version:1,created_by:member,updated_by:member,created_at:at('2026-10-01'),updated_at:at('2026-10-01')});
 const revision=(key,root,seq,part,op,kind,written,month,day,base,actor)=>add(key,'distribution_revisions',{id:ids[key],distribution_id:ids[root],seq,part,op,kind,
  written_month:written,recorded_at:at(day),month,base_mode:base.mode,base_minor:base.minor??null,base_written_on:base.on??null,created_by:actor,created_at:at(day)});
 const figure=(key,user,withCouple,amount,changes,day)=>{
  const r=rows.find(x=>x.key===key).values;
  add('figure-'+key,'distribution_shared_figures',{revision_id:r.id,user_id:user,group_id:withCouple?group:null,kind:r.kind,month:r.month,seq:r.seq,part:r.part,
   recorded_at:r.recorded_at,amount_minor:amount,changes_figure:changes,written_on:day,created_at:r.recorded_at});
 };
 const allocation=(key,destination,amount,extra={})=>add('allocation-'+key+'-'+(extra.goal_id?'goal':destination),'distribution_allocations',
  {revision_id:ids[key],destination,goal_id:extra.goal_id??null,label:extra.label??null,amount_minor:amount});
 const own=(minor,on)=>({mode:'own',minor,on});
 // Ana · seq 1: crea en septiembre, con base propia, las cuatro clases de destino y una marca; la cifra, sin pareja.
 revision('a1','anaRoot',1,1,'create','standing','2026-09-01','2026-09-01','2026-09-02',own(300000000,'2026-09-02'),owner);
 allocation('a1','day_to_day',100000000);allocation('a1','commitments',50000000);
 allocation('a1','goal',20000000,{goal_id:privateGoal});allocation('a1','other',10000000,{label:'Imprevistos'});
 add('mark-a1','distribution_provision_marks',{revision_id:ids.a1,goal_id:privateGoal});
 figure('a1',owner,false,null,false,'2026-09-02');
 // Ana · seq 2: un ajuste futuro (octubre) que hereda la base; seq 3: «Quitar ajuste» de ese mes.
 revision('a2','anaRoot',2,1,'future_adjustment','adjustment','2026-09-01','2026-10-01','2026-09-10',{mode:'inherit'},owner);
 allocation('a2','day_to_day',120000000);
 figure('a2',owner,true,90000000,true,'2026-09-10');
 revision('a3','anaRoot',3,1,'clear_adjustment','adjustment_cleared','2026-09-01','2026-10-01','2026-09-20',{mode:'none'},owner);
 figure('a3',owner,true,null,true,'2026-09-20');
 // Ana · seq 4: «Solo este mes» en octubre, con base propia; seq 5: «Desde este mes», que retira ese ajuste (part 1) y
 // guarda la vigente (part 2) en una sola operación.
 revision('a4','anaRoot',4,1,'only_this_month','adjustment','2026-10-01','2026-10-01','2026-10-05',own(250000000,'2026-10-05'),owner);
 allocation('a4','day_to_day',90000000);
 figure('a4',owner,true,70000000,true,'2026-10-05');
 revision('a5a','anaRoot',5,1,'from_this_month','adjustment_cleared','2026-10-01','2026-10-01','2026-10-20',{mode:'none'},owner);
 revision('a5b','anaRoot',5,2,'from_this_month','standing','2026-10-01','2026-10-01','2026-10-20',own(300000000,'2026-09-02'),owner);
 allocation('a5b','day_to_day',110000000);allocation('a5b','goal',30000000,{goal_id:privateGoal});
 figure('a5a',owner,true,null,true,'2026-10-20');figure('a5b',owner,true,85000000,true,'2026-10-20');
 // Nosotros · seq 1 en septiembre (Ana) y seq 2 en noviembre (Bruno). Sin base ni cifra: la cifra es de Yo.
 revision('u1','usRoot',1,1,'create','standing','2026-09-01','2026-09-01','2026-09-03',{mode:'none'},owner);
 allocation('u1','day_to_day',200000000);allocation('u1','goal',50000000,{goal_id:sharedGoal});
 add('mark-u1','distribution_provision_marks',{revision_id:ids.u1,goal_id:sharedGoal});
 revision('u2','usRoot',2,1,'from_this_month','standing','2026-11-01','2026-11-01','2026-11-04',{mode:'none'},member);
 allocation('u2','commitments',100000000);
 // Bruno · seq 1 en octubre, escrita sin pareja.
 revision('b1','brunoRoot',1,1,'create','standing','2026-10-01','2026-10-01','2026-10-01',{mode:'none'},member);
 allocation('b1','day_to_day',50000000);
 figure('b1',member,false,null,false,'2026-10-01');
 return {ids,rows,owner,member,group,privateGoal,sharedGoal};
}

// N12: una copia alterada por cada invariante nuevo de check-invariants.sql. null = la rechaza un check, un único o un
// trigger que se aplica igual durante la carga (ADR-021 §7.4: solo se exceptúan el reloj y la pareja).
export const distributionCorruptions={
 'root-version':'distribution-root','seq-gap':'distribution-seq','part-shape':'distribution-part',
 'written-month':'distribution-written-month','recorded-at':'distribution-recorded-at','figure-operation':'distribution-shared-figure',
 'revision-shape':null,'goal-context':null,'duplicate-destination':null,
};
export function corruptDistributionFixture(fixture,kind){
 const f=structuredClone(fixture),v=key=>f.rows.find(r=>r.key===key).values;
 switch(kind){
 // La versión de la raíz no es el mayor seq de sus revisiones.
 case 'root-version':v('anaRoot').version=6;break;
 // Un hueco en seq: la única revisión de Bruno pasa a seq 2 (y su copia y la versión, para aislar el hueco).
 case 'seq-gap':v('b1').seq=2;v('figure-b1').seq=2;v('brunoRoot').version=2;break;
 // Dos revisiones en una operación que no son la adjustment_cleared y la standing de «Desde este mes».
 case 'part-shape':v('a5a').kind='standing';v('figure-a5a').kind='standing';break;
 // written_month distinto de month_bogota(recorded_at) (su copia, igual a la revisión).
 case 'written-month':for(const k of ['b1','figure-b1'])v(k).recorded_at='2026-11-02T15:00:00Z';break;
 // recorded_at no crece con seq en la raíz (mismo mes de escritura).
 case 'recorded-at':for(const k of ['a3','figure-a3'])v(k).recorded_at='2026-09-08T15:00:00Z';break;
 // changes_figure distinto dentro de una operación de dos revisiones.
 case 'figure-operation':v('figure-a5b').changes_figure=false;break;
 // Un mes que no es día 1: el check de la tabla.
 case 'revision-shape':v('u2').month='2026-11-02';break;
 // Una meta compartida en una asignación de Yo: el trigger de contexto (no exceptuado).
 case 'goal-context':v('allocation-a1-goal').goal_id=f.sharedGoal;break;
 // Dos asignaciones al mismo destino en una revisión: el único.
 case 'duplicate-destination':f.rows.push({key:'duplicate-allocation',table:'juntia_data.distribution_allocations',values:{...v('allocation-a1-day_to_day')}});break;
 default:throw new Error('Unknown synthetic corruption');
 }
 return f;
}
const literal=v=>v===null?'NULL':typeof v==='number'||typeof v==='boolean'?String(v):"'"+v.replaceAll("'","''")+"'";
export const distributionRowSql=row=>'INSERT INTO '+row.table+' ('+Object.keys(row.values).map(k=>'"'+k+'"').join(',')+') VALUES ('+Object.values(row.values).map(literal).join(',')+');';
// Al revés: el ordenador tiene que poner cada tabla en su sitio.
export const distributionDump=f=>[...f.rows].reverse().map(distributionRowSql).join('\n');
// Los literales que identifican la fila en un dump de pg_dump --column-inserts (sin depender del orden de columnas).
const identity=row=>{
 const v=row.values;
 if(v.id)return [v.id];
 if(row.table.endsWith('distribution_allocations'))return [v.revision_id,"'"+v.destination+"'",...(v.goal_id?[v.goal_id]:[])];
 if(row.table.endsWith('distribution_provision_marks'))return [v.revision_id,v.goal_id];
 return [v.revision_id];
};
// Reemplaza solo filas del fixture sintético conocido; el resto del dump sigue opaco.
export function corruptDistributionDump(sql,fixture,kind){
 const changed=corruptDistributionFixture(fixture,kind),lines=sql.split('\n');
 const find=row=>{
  const marks=identity(row);
  const matches=lines.map((line,i)=>line.startsWith('INSERT INTO '+row.table+' ')&&marks.every(m=>line.includes(m))?i:-1).filter(i=>i>=0);
  if(matches.length!==1)throw new Error('Expected one synthetic restore row');
  return matches[0];
 };
 for(const row of changed.rows){
  const old=fixture.rows.find(r=>r.key===row.key);
  if(old&&JSON.stringify(old)===JSON.stringify(row))continue;
  if(!old){lines.push(distributionRowSql(row));continue;}
  lines[find(old)]=distributionRowSql(row);
 }
 return lines.join('\n');
}
