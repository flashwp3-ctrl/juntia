import type { CategoryId, TransactionDraft, TransactionType } from "@/domain/transactions";
import type { Money } from "@/domain/money";
import type { Allocation, SplitMode } from "@/domain/allocations";
import type { SharedExpense } from "@/domain/balances";
export type CoupleTransport={group_id:string;status:"provisional"|"active";role:"owner"|"member";join_order:1|2;version:number;
 invitation_id:string|null;invitation_email:string|null;invitation_expires_at:string|null;invitation_expired:boolean|null};
export type CoupleMemberTransport={user_id:string;display_name:string;role:"owner"|"member";join_order:1|2};
export type SharedExpenseInput = { idempotencyKey:string; amount:Money; categoryId:CategoryId; transactionDate:string; description:string|null;
  payerUserId:string; splitMode:SplitMode; splitPercents:readonly number[]|null; allocations:readonly Allocation[];
  /** 006: con plan, el alta va por la función compuesta (research R8); sin él, por la de P0, sin cambios. Solo en el alta. */
  outingId?:string|null };
export type SharedExpenseTransport = { id:string; transaction_date:string; created_at:string; updated_at:string; category_id:CategoryId; description:string|null;
 amount_minor:string; payer_user_id:string; split_mode:SplitMode; split_percents:number[]|null; parts:Record<string,string>; created_by:string; updated_by:string|null; version:number; moved_from_me:boolean };
export type SharedTransaction = SharedExpense & { id:string; transactionDate:string; createdAt:string; updatedAt:string; categoryId:CategoryId; description:string|null;
 splitMode:SplitMode; splitPercents:readonly number[]|null; version:number; createdBy:string; updatedBy:string|null; movedFromMe:boolean };
export type SettlementTransport = {id:string;settlement_date:string;from_user_id:string;to_user_id:string;amount_minor:string;note:string|null;status:"active"|"voided";version:number;created_at:string;created_by?:string;voided_by?:string|null;voided_at?:string|null;pending_before?:string;pending_after?:string};
export type TransactionTransport = {
  id: string; type: TransactionType; category_id: CategoryId; transaction_date: string;
  description: string | null; amount_minor: string; currency: "COP"; version: number;
  created_at: string; updated_at: string;
};
export type CreateTransactionInput = TransactionDraft & { idempotencyKey: string; /** 006: alta con plan (research R8). */ outingId?: string | null };
export type UpdateTransactionInput = Omit<CreateTransactionInput, "type" | "outingId"> & { transactionId: string; expectedVersion: number };
export type VoidTransactionInput = { idempotencyKey: string; transactionId: string; expectedVersion: number; reason: "delete" | "undo" };
export type VoidResult = { id: string; status: "voided"; version: number; reactivated_goals?:ReactivatedGoal[] };
export type Profile = { displayName: string; theme: "light" | "dark" | "system"; firstEntryCompleted: boolean };

// 004: frontera monetaria pública. Solo texto; conversión a bigint en dominio.
export type PlanningContext="me"|"us";
export type GoalScope="personal"|"shared";
export type GoalType="travel"|"home"|"wedding"|"vehicle"|"education"|"emergency"|"other";
export type BudgetResult={budget_id:string;version:number;effective_month:string};
export type BudgetMonthTransport={context:PlanningContext;month:string;category_id:CategoryId;budget_id:string|null;version:number|null;limit_minor:string|null;consumed_minor:string;remaining_minor:string|null;state:"none"|"within"|"near"|"over"};
export type BudgetHistoryTransport={id:string;budget_id:string;effective_month:string;previous_limit_minor:string|null;limit_minor:string|null;changed_by:string;changed_at:string};
export type GoalResult={id:string;name:string;goal_type:GoalType;target_minor:string;target_month:string|null;status:"active"|"completed"|"archived";version:number};
export type GoalTransport=GoalResult&{goal_scope:GoalScope;balance_minor:string;progress_percent:number;has_pending_request:boolean;my_available_minor:string;created_at:string;
 /** 004 PR C (migración 20261110120000): el último aporte no anulado, o null sin aportes. */
 last_contribution_date:string|null;last_contribution_created_at:string|null};
export type GoalTotalTransport={goal_scope:GoalScope;balance_minor:string;my_available_minor:string;goal_count:number};
export type GoalMemberTransport={goal_id:string;user_id:string;contributed_minor:string;withdrawn_minor:string;used_minor:string;available_minor:string;contribution_count:number};
export type GoalEntryTransport={id:string;goal_id:string;kind:"contribution"|"withdrawal"|"usage";member_user_id:string|null;amount_minor:string;effective_date:string;funding_mode:"reserved"|"transferred_declared"|null;reason:string|null;transaction_id:string|null;transaction_description:string|null;voided:boolean;voided_reason:string|null;created_by:string;created_at:string};
export type GoalActivityTransport=GoalEntryTransport&{context:PlanningContext;month:string};
export type UsageRequestTransport={id:string;goal_id:string;goal_name:string;transaction_id:string;transaction_description:string|null;transaction_amount_minor:string;requested_by:string;member_user_id:string;amount_minor:string;status:"pending"|"approved"|"rejected"|"cancelled";version:number;created_at:string;resolved_at:string|null};
export type ExpenseFundingTransport={transaction_id:string;goal_id:string;goal_name:string;used_minor:string;pending_minor:string;funded:boolean};
export type MetricMonthTransport={context:PlanningContext;month:string;gasto_consumo:string;aporte_a_metas:string;retiro_de_metas:string;gasto_financiado_con_meta:string;total_destinado_neto:string};
export type ReactivatedGoal={goal_id:string;name:string;returned_minor:string};
