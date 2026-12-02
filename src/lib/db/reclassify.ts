import type { SupabaseClient } from "@supabase/supabase-js";
import type { Allocation,SplitMode } from "@/domain/allocations";
import type { SharedExpenseTransport } from "./types";
import { sharedTransaction,sharedSplitArgs } from "./shared-expenses";
import { requireClaims } from "./session";
import { withRetry } from "./retry";
/** 006 (research R7, R18; F125-18): campos aditivos y opcionales, para que el adaptador lea igual antes y después de la migración 2. */
export type OutingRef={id:string;name:string};
export async function reclassifyToShared(client:SupabaseClient,input:{idempotencyKey:string;transactionId:string;expectedVersion:number;splitMode:SplitMode;splitPercents:readonly number[]|null;allocations:readonly Allocation[]}) {
  await requireClaims(client);const split=await sharedSplitArgs(client,input);const result=await withRetry<{voided_private_id:string;shared:SharedExpenseTransport;outing?:OutingRef|null;outing_dropped?:boolean}>(()=>client.rpc("reclassify_to_shared",{p_idempotency_key:input.idempotencyKey,p_transaction_id:input.transactionId,p_expected_version:input.expectedVersion,...split}));
  return {voided_private_id:result.voided_private_id,shared:sharedTransaction(result.shared),outing:result.outing??null,outingDropped:result.outing_dropped??false};
}
export async function undoReclassifyToShared(client:SupabaseClient,input:{idempotencyKey:string;sharedTransactionId:string;expectedVersion:number}) {
  await requireClaims(client);return withRetry<{restored_private_id:string;outing?:OutingRef|null;outing_skipped?:OutingRef|null}>(()=>client.rpc("undo_reclassify_to_shared",{p_idempotency_key:input.idempotencyKey,p_shared_transaction_id:input.sharedTransactionId,p_expected_version:input.expectedVersion}));
}
