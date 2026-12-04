// 004 FR-112: «en los dos órdenes ... ningún uso ... gasto anulado ... disponible ≥0».
import {expect,it} from "vitest";
import {randomUUID} from "node:crypto";
import {rpc,setupCoupleFixtures} from "./support/couple";
import {raceUnderLock,type Contender} from "./support/locked-race";
import {seedGoal,pendingExpense,assertGoalInvariant,fundedArgs} from "./support/planning";
import {runnerSql} from "./support/sql";
const fixtures=setupCoupleFixtures();
// Cada carrera declara su límite (no los 5 s por defecto de Vitest de la CI): raceUnderLock espera hasta 15 s a que el
// primer contendiente quede bloqueado y otros 15 s al segundo, más la pareja de fixture y el cierre de la barrera.
const RACE_TIMEOUT=60_000;
for(const operation of ["cancel_usage_request","withdraw_from_goal","remove_goal_usage","void_shared_expense"] as const) {
  it.each([false,true])(`T016: aprobar contra ${operation}, invertir=%s`,async(reverse)=>{
    const p=await fixtures.couple(),g=seedGoal(p,false,"10000","10000");const {tx,request}=await pendingExpense(p,g.id);
    const approve:Contender={name:"approve_usage_request",wait:{row:"groups"},run:()=>rpc(p.tomas.client,"approve_usage_request",{p_idempotency_key:randomUUID(),p_request_id:request.id,p_expected_version:1})};
    const patch=operation==="cancel_usage_request"?{p_request_id:request.id,p_expected_version:1}:operation==="withdraw_from_goal"?{p_goal_id:g.id,p_amount_minor:"10000",p_entry_date:"2026-11-03",p_reason:"reasignar"}:{p_transaction_id:tx.id,p_expected_version:1,...(operation==="void_shared_expense"?{p_reason:"delete"}:{})};
    const other:Contender={name:operation,wait:{row:"groups"},run:()=>rpc((operation==="withdraw_from_goal"?p.tomas:p.sara).client,operation,{p_idempotency_key:randomUUID(),...patch})};
    const results=await raceUnderLock({row:"groups",id:p.groupId},reverse?other:approve,reverse?approve:other);
    expect(results[0].status).toBe("fulfilled");
    for(const result of results) if(result.status==="rejected") expect(["JT204","JT212","JT012"]).toContain(result.reason.code);
    expect(JSON.parse(assertGoalInvariant(g.id))).toEqual({negative:0,orphan:0});
  },RACE_TIMEOUT);
}
it.each([false,true])("T016: dos anulaciones del mismo aporte, invertir=%s",async(reverse)=>{
  const p=await fixtures.couple(),g=seedGoal(p);
  const call=():Contender=>({name:"void_goal_entry",wait:{row:"groups"},run:()=>rpc(p.sara.client,"void_goal_entry",{p_idempotency_key:randomUUID(),p_entry_id:g.saraEntry,p_reason:"void"})});
  const calls=[call(),call()];if(reverse)calls.reverse();
  const results=await raceUnderLock({row:"groups",id:p.groupId},calls[0],calls[1]);
  expect(results.filter(r=>r.status==="fulfilled")).toHaveLength(1);
  expect(results.find(r=>r.status==="rejected")).toMatchObject({reason:{code:"JT207"}});
  expect(JSON.parse(assertGoalInvariant(g.id))).toEqual({negative:0,orphan:0});
},RACE_TIMEOUT);
for(const kind of ["two_usages","two_approvals","two_contribution_voids","void_against_withdrawal"] as const) {
  it.each([false,true])(`T016: ${kind}, invertir=%s`,async(reverse)=>{
    const p=await fixtures.couple(),g=seedGoal(p,false,"10000","10000");
    let a:Contender,b:Contender;
    const contender=(name:string,run:()=>Promise<unknown>):Contender=>({name,wait:{row:"groups"},run});
    if(kind==="two_usages") {
      const use=()=>rpc(p.sara.client,"create_expense_with_goal",fundedArgs(p,g.id,{p_requested_minor:"0"}));
      a=contender("create_expense_with_goal",use);b=contender("create_expense_with_goal",use);
    } else if(kind==="two_approvals") {
      const {request}=await pendingExpense(p,g.id);
      const approve=()=>rpc(p.tomas.client,"approve_usage_request",{p_idempotency_key:randomUUID(),p_request_id:request.id,p_expected_version:1});
      a=contender("approve_usage_request",approve);b=contender("approve_usage_request",approve);
    } else {
      const voidEntry=(id:string)=>contender("void_goal_entry",()=>rpc(p.sara.client,"void_goal_entry",{p_idempotency_key:randomUUID(),p_entry_id:id,p_reason:"void"}));
      a=voidEntry(g.saraEntry);
      if(kind==="two_contribution_voids") {
        const extra=await rpc(p.sara.client,"contribute_to_goal",{p_idempotency_key:randomUUID(),p_goal_id:g.id,p_amount_minor:"10000",p_entry_date:"2026-11-03",p_funding_mode:"reserved"});
        await rpc(p.sara.client,"create_expense_with_goal",fundedArgs(p,g.id,{p_requested_minor:"0"}));
        b=voidEntry(extra.id);
      } else b=contender("withdraw_from_goal",()=>rpc(p.sara.client,"withdraw_from_goal",{p_idempotency_key:randomUUID(),p_goal_id:g.id,p_amount_minor:"10000",p_entry_date:"2026-11-03",p_reason:"reasignar"}));
    }
    const results=await raceUnderLock({row:"groups",id:p.groupId},reverse?b:a,reverse?a:b);
    expect(results[0].status).toBe("fulfilled");expect(results[1]).toMatchObject({status:"rejected",reason:{code:kind==="two_approvals"?"JT212":"JT204"}});
    expect(JSON.parse(assertGoalInvariant(g.id))).toEqual({negative:0,orphan:0});
  },RACE_TIMEOUT);
}
// 007 · ADR-018 §4 (T018): una operación sobre una regla de aporte bloquea pareja → meta → regla → instancias, el mismo
// orden que Metas; contra cada escritura de MVP-1 sobre la misma meta no hay interbloqueo y el saldo nunca queda negativo.
const todayBogota=()=>runnerSql("select (now() at time zone 'America/Bogota')::date;");
for(const operation of ["withdraw_from_goal","void_goal_entry","contribute_to_goal","complete_goal"] as const) {
  it.each([false,true])(`007: confirmar un aporte programado contra ${operation}, invertir=%s`,async(reverse)=>{
    const p=await fixtures.couple(),g=seedGoal(p),today=todayBogota(),start=runnerSql(`select '${today}'::date-2;`);
    const rule=(await rpc(p.sara.client,"create_recurring_rule",{p_idempotency_key:randomUUID(),p_kind:"goal_contribution",p_context:"me",p_goal_id:g.id,p_unit:"day",p_interval:1,
      p_start_date:start,p_day:null,p_end_date:null,p_occurrence_count:null,p_version:{name:"Aporte programado",amount_kind:"fixed",amount_minor:"10000",funding_mode:"reserved"}})).rule_id;
    const confirm:Contender={name:"confirm_contribution_occurrence",wait:{row:"groups"},run:()=>rpc(p.sara.client,"confirm_contribution_occurrence",{p_idempotency_key:randomUUID(),
      p_rule_id:rule,p_position:1,p_planned_date:start,p_version_no:1,p_effective_date:today,p_draft:{funding_mode:"reserved"}})};
    const args=operation==="withdraw_from_goal"?{p_goal_id:g.id,p_amount_minor:"10000",p_entry_date:today,p_reason:"reasignar"}
      :operation==="void_goal_entry"?{p_entry_id:g.tomasEntry,p_reason:"void"}
      :operation==="contribute_to_goal"?{p_goal_id:g.id,p_amount_minor:"10000",p_entry_date:today,p_funding_mode:"reserved"}
      :{p_goal_id:g.id,p_expected_version:1};
    const other:Contender={name:operation,wait:{row:"groups"},run:()=>rpc(p.tomas.client,operation,{p_idempotency_key:randomUUID(),...args})};
    const results=await raceUnderLock({row:"groups",id:p.groupId},reverse?other:confirm,reverse?confirm:other);
    expect(results[0].status).toBe("fulfilled");
    for(const result of results) if(result.status==="rejected") {
      expect(result.reason.code).not.toBe("40P01");
      expect(operation==="complete_goal"&&reverse?"JT202":"ninguno").toBe(result.reason.code);
    }
    if(operation!=="complete_goal"||!reverse) expect(results[1].status).toBe("fulfilled");
    expect(JSON.parse(assertGoalInvariant(g.id))).toEqual({negative:0,orphan:0});
  },RACE_TIMEOUT);
}
