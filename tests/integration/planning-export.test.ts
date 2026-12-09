// 004 FR-080/081: «todo lo autorizado ... nunca privados del otro ... ningún gasto compartido dos veces».
import {expect,it} from "vitest";
import {randomUUID} from "node:crypto";
import {rpc,setupCoupleFixtures,expense} from "./support/couple";
import {seedGoal,pendingExpense} from "./support/planning";
import {runnerSql} from "./support/sql";
import {exportTransactions} from "../../src/lib/db/export";
const fixtures=setupCoupleFixtures();
it("T016: JSON/CSV globales, autorización bidireccional y sin duplicados",async()=>{
  const p=await fixtures.couple(),shared=seedGoal(p),personal=seedGoal(p,true),tomasGoal=randomUUID();
  runnerSql(`update juntia_data.savings_goals set name='Solo Sara' where id='${personal.id}';
    insert into juntia_data.savings_goals(id,owner_user_id,name,goal_type,target_minor,created_by) values('${tomasGoal}','${p.tomas.id}','Solo Tomás','other',100000,'${p.tomas.id}');`);
  const budget=await rpc(p.sara.client,"create_budget",{p_idempotency_key:randomUUID(),p_context:"me",p_category_id:"restaurants",p_limit_minor:"1234500"});
  await rpc(p.tomas.client,"create_budget",{p_idempotency_key:randomUUID(),p_context:"me",p_category_id:"health",p_limit_minor:"6789000"});
  await rpc(p.sara.client,"create_shared_expense",expense(p,{p_description:"Compartido único"}));
  await pendingExpense(p,shared.id);
  const sara=JSON.parse((await exportTransactions(p.sara.client,"json")).body);
  expect(sara.goals).toHaveLength(2);expect(sara.goal_entries.length).toBeGreaterThanOrEqual(4);
  expect(sara.usage_requests).toHaveLength(1);expect(sara.budgets).toHaveLength(1);
  expect(sara.transactions.filter((r:{description:string})=>r.description==="Compartido único")).toHaveLength(1);
  for(const collection of ["transactions","settlements","goals","goal_entries","usage_requests","budgets"]){for(const record of sara[collection]){expect(["me","us"]).toContain(record.context);for(const field of ["id","version","created_by","owner_user_id","group_id","budget_id","goal_id","transaction_id"])expect(record).not.toHaveProperty(field);}}
  const exportedShared=sara.transactions.find((r:{description:string})=>r.description==="Compartido único");
  expect(exportedShared.context).toBe("us");expect(exportedShared.parts).toHaveLength(2);
  expect(exportedShared.parts.reduce((sum:bigint,p:{amount_minor:string})=>sum+BigInt(p.amount_minor),0n)).toBe(BigInt(exportedShared.amount_minor));
  const text=JSON.stringify(sara);expect(text).toContain("Solo Sara");expect(text).not.toContain("Solo Tomás");expect(text).not.toContain("6789000");
  expect(text).not.toContain("idempotency");expect(text).not.toContain("token_hash");
  expect(sara.budgets[0]).toHaveProperty("context","me");
  expect(sara.budgets[0]).not.toHaveProperty("budget_id",budget.budget_id);
  const tomas=(await exportTransactions(p.tomas.client,"json")).body;expect(tomas).toContain("Solo Tomás");expect(tomas).not.toContain("Solo Sara");expect(tomas).not.toContain("1234500");
  const csv=(await exportTransactions(p.sara.client,"csv")).body;expect(csv).toContain("Solo Sara");expect(csv).not.toContain("Solo Tomás");expect(csv).toContain("context");
});

// T019 crea las programaciones de una pareja y hace cinco exportaciones completas (3,7 s en la CI del gate de 8eda220): declara
// su límite en lugar de depender de los 5 s por defecto de Vitest.
const EXPORT_TIMEOUT=60_000;
// 007 · T019 (FR-078; ADR-016 §13, P4; research R14; D6; F141-11): las cuatro colecciones de Recurrentes, al final.
it("T019: Recurrentes en la exportación; la de Tomás es idéntica byte a byte con y sin lo privado de Sara",async()=>{
  const p=await fixtures.couple(),now=new Date(),key=()=>randomUUID();
  const today=runnerSql(`select (now() at time zone 'America/Bogota')::date;`),ago=(n:number)=>runnerSql(`select '${today}'::date-${n};`);
  const parts={[p.sara.id]:"1500000",[p.tomas.id]:"1500000"};
  // Lo compartido: una meta con saldo, una programación compartida vinculada a T2 y el Deshacer de Sara (T3, privado suyo).
  const goal=(await rpc(p.sara.client,"create_goal",{p_idempotency_key:key(),p_context:"us",p_name:"Viaje a la costa",p_goal_type:"travel",p_target_minor:"900000000",p_target_month:null})).id;
  await rpc(p.tomas.client,"contribute_to_goal",{p_idempotency_key:key(),p_goal_id:goal,p_amount_minor:"100000",p_entry_date:today,p_funding_mode:"reserved"});
  const market=(await rpc(p.sara.client,"create_recurring_rule",{p_idempotency_key:key(),p_kind:"expense",p_context:"us",p_goal_id:null,p_unit:"day",p_interval:1,
    p_start_date:ago(1),p_day:null,p_end_date:null,p_occurrence_count:null,p_version:{name:"Mercado de la semana",amount_kind:"fixed",amount_minor:"3000000",category_id:"market",
    payer_user_id:p.sara.id,split_mode:"amount",parts}})).rule_id;
  const t1=(await rpc(p.sara.client,"create_transaction",{p_idempotency_key:key(),p_type:"expense",p_amount_minor:"3000000",p_category_id:"market",p_transaction_date:ago(1),p_description:"Mercado"})).id;
  const t2=(await rpc(p.sara.client,"reclassify_to_shared",{p_idempotency_key:key(),p_transaction_id:t1,p_expected_version:1,p_split_mode:"amount",p_split_percents:null,p_parts:parts})).shared.id;
  await rpc(p.sara.client,"link_occurrence",{p_idempotency_key:key(),p_rule_id:market,p_position:1,p_planned_date:ago(1),p_version_no:1,p_transaction_id:t2});
  await rpc(p.sara.client,"undo_reclassify_to_shared",{p_idempotency_key:key(),p_shared_transaction_id:t2,p_expected_version:1});
  // Lo privado de Sara: un gasto vinculado, una omisión deshecha y un aporte programado a la meta compartida, que después se logra.
  const gym=(await rpc(p.sara.client,"create_recurring_rule",{p_idempotency_key:key(),p_kind:"expense",p_context:"me",p_goal_id:null,p_unit:"day",p_interval:1,
    p_start_date:ago(3),p_day:null,p_end_date:null,p_occurrence_count:null,p_version:{name:"Gimnasio",amount_kind:"fixed",amount_minor:"5000000",category_id:"entertainment"}})).rule_id;
  const gymTx=(await rpc(p.sara.client,"create_transaction",{p_idempotency_key:key(),p_type:"expense",p_amount_minor:"5000000",p_category_id:"entertainment",p_transaction_date:ago(3),p_description:"Gimnasio"})).id;
  await rpc(p.sara.client,"link_occurrence",{p_idempotency_key:key(),p_rule_id:gym,p_position:1,p_planned_date:ago(3),p_version_no:1,p_transaction_id:gymTx});
  await rpc(p.sara.client,"skip_occurrence",{p_idempotency_key:key(),p_rule_id:gym,p_position:2,p_planned_date:ago(2),p_version_no:1});
  await rpc(p.sara.client,"unskip_occurrence",{p_idempotency_key:key(),p_rule_id:gym,p_position:2,p_planned_date:ago(2),p_version_no:1});
  await rpc(p.sara.client,"create_recurring_rule",{p_idempotency_key:key(),p_kind:"goal_contribution",p_context:"me",p_goal_id:goal,p_unit:"day",p_interval:1,
    p_start_date:ago(2),p_day:null,p_end_date:null,p_occurrence_count:null,p_version:{name:"Aporte al viaje",amount_kind:"fixed",amount_minor:"2000000",funding_mode:"reserved"}});
  await rpc(p.sara.client,"complete_goal",{p_idempotency_key:key(),p_goal_id:goal,p_expected_version:Number(runnerSql(`select version from juntia_data.savings_goals where id='${goal}';`))});

  const sara=JSON.parse((await exportTransactions(p.sara.client,"json",now)).body);
  expect(Object.keys(sara).slice(-12)).toEqual(["transactions","settlements","goals","goal_entries","usage_requests","budgets","outings",
    "recurrences","recurrence_pauses","recurrence_occurrences","recurrence_link_history","capture_presets"]);
  const text=JSON.stringify(sara);
  expect(text).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/);
  expect(text).not.toContain("goal_status");
  const csv=(await exportTransactions(p.sara.client,"csv",now)).body;
  expect(csv).toContain("recurrence_occurrences");expect(csv).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}/);
  type Rule={recurrence_ref:number;versions:{name:string}[]};
  const refOf=(name:string)=>(sara.recurrences as Rule[]).find(r=>r.versions[0].name===name)!.recurrence_ref;
  expect((sara.recurrences as Rule[]).map(r=>r.versions[0].name)).toEqual(["Mercado de la semana","Gimnasio","Aporte al viaje"]);
  expect((sara.recurrences as Rule[]).find(r=>r.recurrence_ref===refOf("Aporte al viaje"))).toMatchObject({context:"me",kind:"goal_contribution",state:"paused",goal_name:"Viaje a la costa"});
  // La pausa derivada que todavía no tiene fila: abierta y marcada.
  expect(sara.recurrence_pauses).toEqual([{recurrence_ref:refOf("Aporte al viaje"),reason:"goal_inactive",started_on:today,ended_on:null,derived:true}]);
  type Occ={recurrence_ref:number;position:number;planned_date:string;version_no:number;state:string;unskipped:boolean;movement_ref:{collection:string;index:number}|null};
  const occurrences=sara.recurrence_occurrences as Occ[];
  const occ=(name:string,position:number)=>occurrences.find(o=>o.recurrence_ref===refOf(name)&&o.position===position)!;
  const linked=occ("Gimnasio",1);
  expect(linked).toMatchObject({state:"confirmed",planned_date:ago(3),version_no:1,movement_ref:{collection:"transactions"}});
  expect(sara.transactions[linked.movement_ref!.index-1]).toMatchObject({description:"Gimnasio",amount_minor:"5000000",transaction_date:ago(3)});
  expect(occ("Gimnasio",2)).toMatchObject({planned_date:ago(2),version_no:1,unskipped:true,movement_ref:null});
  // Las previstas llegan hasta el último día del mes siguiente, y no más allá.
  const [y,m]=today.split("-").map(Number),horizon=new Date(Date.UTC(y,m+1,0)).toISOString().slice(0,10);
  expect(occurrences.filter(o=>o.recurrence_ref===refOf("Gimnasio")).at(-1)!.planned_date).toBe(horizon);
  // D1: T2 ya no está activo; el vínculo va a la colección histórica, que en lo compartido no depende de T3.
  const reopened=occ("Mercado de la semana",1);
  expect(reopened).toMatchObject({state:"pending",movement_ref:{collection:"recurrence_link_history"}});
  expect(sara.recurrence_link_history[reopened.movement_ref!.index-1]).toMatchObject({context:"us",movement_type:"expense",movement_date:ago(1),
    amount_minor:"3000000",status:"anulado en este contexto",superseded_at:null});

  // P4 byte a byte: la exportación de Tomás con lo privado de Sara y después sin él, con la misma fecha de exportación.
  const withPrivate=(await exportTransactions(p.tomas.client,"json",now)).body;
  const tomas=JSON.parse(withPrivate);
  expect(tomas.recurrences).toHaveLength(1);expect(tomas.recurrence_pauses).toEqual([]);
  expect(tomas.recurrence_link_history).toHaveLength(1);expect(tomas.recurrence_link_history[0].status).toBe("anulado en este contexto");
  const dropRules=(filter:string)=>runnerSql(`begin; set local session_replication_role='replica';
    delete from juntia_data.recurring_occurrence_links where occurrence_id in(select o.id from juntia_data.recurring_occurrences o join juntia_data.recurring_rules r on r.id=o.rule_id where ${filter});
    delete from juntia_data.recurring_occurrences where rule_id in(select r.id from juntia_data.recurring_rules r where ${filter});
    delete from juntia_data.recurring_rule_pauses where rule_id in(select r.id from juntia_data.recurring_rules r where ${filter});
    delete from juntia_data.recurring_rule_versions where rule_id in(select r.id from juntia_data.recurring_rules r where ${filter});
    delete from juntia_data.recurring_rules r where ${filter}; commit;`);
  dropRules(`r.owner_user_id='${p.sara.id}' and r.group_id is null`);
  expect((await exportTransactions(p.tomas.client,"json",now)).body).toBe(withPrivate);
  // Las colecciones existentes no cambian ni de filas ni de orden, con programaciones o sin ellas.
  dropRules(`r.created_by in('${p.sara.id}','${p.tomas.id}')`);
  const without=JSON.parse((await exportTransactions(p.sara.client,"json",now)).body);
  for(const collection of ["transactions","settlements","goals","goal_entries","usage_requests","budgets","outings"])expect(without[collection]).toEqual(sara[collection]);
  expect([without.recurrences,without.recurrence_pauses,without.recurrence_occurrences,without.recurrence_link_history]).toEqual([[],[],[],[]]);
},EXPORT_TIMEOUT);
