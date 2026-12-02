import type {SupabaseClient} from "@supabase/supabase-js";
import {serializeAmountMinor,type Money} from "@/domain/money";
import type {SharedExpenseInput,CreateTransactionInput,UsageRequestTransport,ExpenseFundingTransport,ReactivatedGoal,TransactionTransport,SharedExpenseTransport,SharedTransaction} from "./types";
import {planningWrite,planningRows,planningPages,planningMoney} from "./planning";
import {withRetry} from "./retry";
import {sharedSplitArgs,sharedTransaction} from "./shared-expenses";
import {requireClaims} from "./session";
import type {PageOptions} from "./paginate";
type Funding={goalId:string;own:Money;requested:Money};
type FundedInput=({context:"us"}&SharedExpenseInput|{context:"me"}&CreateTransactionInput)&Funding;
export type FundedExpense=(TransactionTransport|SharedExpenseTransport)&{goal_id:string;own_usage_entry_id:string|null;request_id:string|null};
export async function createExpenseWithGoal(c:SupabaseClient,i:FundedInput){
 await requireClaims(c);const split=i.context==="us"?{p_payer_user_id:i.payerUserId,...await sharedSplitArgs(c,i)}:{p_payer_user_id:null,p_split_mode:null,p_split_percents:null,p_parts:null};
 const args={p_idempotency_key:i.idempotencyKey,p_context:i.context,p_type:i.context==="me"?i.type:"expense",p_amount_minor:serializeAmountMinor(i.amount),p_category_id:i.categoryId,p_transaction_date:i.transactionDate,p_description:i.description,...split,p_goal_id:i.goalId,p_own_minor:serializeAmountMinor(i.own),p_requested_minor:serializeAmountMinor(i.requested)};
 // 006: con plan, la función compuesta (research R8); sin él, la de P0 tal cual.
 return i.outingId?planningWrite<FundedExpense>(c,"create_expense_with_goal_in_outing",{...args,p_outing_id:i.outingId}):planningWrite<FundedExpense>(c,"create_expense_with_goal",args);
}
export type RequestResult={request_id:string;status:"approved"|"rejected"|"cancelled";usage_entry_id?:string};
export function approveUsageRequest(c:SupabaseClient,i:{idempotencyKey:string;requestId:string;expectedVersion:number}){return planningWrite<RequestResult>(c,"approve_usage_request",{p_idempotency_key:i.idempotencyKey,p_request_id:i.requestId,p_expected_version:i.expectedVersion});}
export function rejectUsageRequest(c:SupabaseClient,i:{idempotencyKey:string;requestId:string;expectedVersion:number}){return planningWrite<RequestResult>(c,"reject_usage_request",{p_idempotency_key:i.idempotencyKey,p_request_id:i.requestId,p_expected_version:i.expectedVersion});}
export function cancelUsageRequest(c:SupabaseClient,i:{idempotencyKey:string;requestId:string;expectedVersion:number}){return planningWrite<RequestResult>(c,"cancel_usage_request",{p_idempotency_key:i.idempotencyKey,p_request_id:i.requestId,p_expected_version:i.expectedVersion});}
export function removeGoalUsage(c:SupabaseClient,i:{idempotencyKey:string;transactionId:string;expectedVersion:number}){return planningWrite<{transaction_id:string;version:number;voided_usages:number;cancelled_request:boolean;reactivated_goals:ReactivatedGoal[]}>(c,"remove_goal_usage",{p_idempotency_key:i.idempotencyKey,p_transaction_id:i.transactionId,p_expected_version:i.expectedVersion});}
export function usageRequests(c:SupabaseClient,filters:{goalId?:string;status?:UsageRequestTransport["status"]}={},options:PageOptions={}){return planningPages<UsageRequestTransport>(c,"usage_requests",{...(filters.goalId?{goal_id:filters.goalId}:{}),...(filters.status?{status:filters.status}:{})},["created_at"],options);}
export function expenseGoalFunding(c:SupabaseClient,transactionId:string){return planningRows<ExpenseFundingTransport>(c,"expense_goal_funding",{transaction_id:transactionId});}
/** 006 F130-15: lotes acotados del filtro `in` (va en la URL de PostgREST); un plan o un mes pueden tener cientos de gastos. */
export const FUNDING_IDS_BATCH=100;
/** 004 PR D (T062, T064): el uso de metas de varios gastos (`expense_goal_funding`), en lotes de FUNDING_IDS_BATCH (006 F130-15). */
export async function expenseGoalFundingFor(c:SupabaseClient,transactionIds:readonly string[]):Promise<ExpenseFundingTransport[]>{
  const unique=[...new Set(transactionIds)];
  if(unique.length===0)return [];
  await requireClaims(c);
  const rows:ExpenseFundingTransport[]=[];
  for(let start=0;start<unique.length;start+=FUNDING_IDS_BATCH){
    const batch=unique.slice(start,start+FUNDING_IDS_BATCH);
    rows.push(...await withRetry<ExpenseFundingTransport[]>(()=>c.from("expense_goal_funding").select("*").in("transaction_id",batch)));
  }
  return planningMoney(rows);
}
/** 004 PR D (T062): los gastos compartidos de unas solicitudes, para decir su reparto en B5. Solo Nosotros (`couple_expenses`). */
export async function fundedSharedExpenses(c:SupabaseClient,transactionIds:readonly string[]):Promise<SharedTransaction[]>{if(transactionIds.length===0)return [];await requireClaims(c);const rows=await withRetry<SharedExpenseTransport[]>(()=>c.from("couple_expenses").select("*").in("id",[...transactionIds]));return rows.map(sharedTransaction);}
