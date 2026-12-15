
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            "budget_history": {
                  Row: {
                    "budget_id": string | null,"changed_at": string | null,"changed_by": string | null,"effective_month": string | null,"id": string | null,"limit_minor": string | null,"previous_limit_minor": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"budget_months": {
                  Row: {
                    "budget_id": string | null,"category_id": string | null,"consumed_minor": string | null,"context": string | null,"limit_minor": string | null,"month": string | null,"remaining_minor": string | null,"state": string | null,"version": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"capture_presets_list": {
                  Row: {
                    "amount_minor": string | null,"category_id": string | null,"created_at": string | null,"id": string | null,"kind": string | null,"name": string | null,"note": string | null,"parts": Json | null,"payer_user_id": string | null,"scope": string | null,"split_mode": string | null,"split_percents": (number)[] | null,"updated_at": string | null,"version": number | null
                  }
                  ComputedFields: never
                  Insert: {
                           "amount_minor"?: never,"category_id"?: string | null,"created_at"?: string | null,"id"?: string | null,"kind"?: string | null,"name"?: string | null,"note"?: string | null,"parts"?: Json | null,"payer_user_id"?: string | null,"scope"?: never,"split_mode"?: string | null,"split_percents"?: (number)[] | null,"updated_at"?: string | null,"version"?: number | null
                         }
                        Update: {
                           "amount_minor"?: never,"category_id"?: string | null,"created_at"?: string | null,"id"?: string | null,"kind"?: string | null,"name"?: string | null,"note"?: string | null,"parts"?: Json | null,"payer_user_id"?: string | null,"scope"?: never,"split_mode"?: string | null,"split_percents"?: (number)[] | null,"updated_at"?: string | null,"version"?: number | null
                         }
                        Relationships: [
                    
                  ]
                },"couple_balance": {
                  Row: {
                    "net_minor": string | null,"paid_minor": string | null,"settled_in_minor": string | null,"settled_out_minor": string | null,"share_minor": string | null,"user_id": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"couple_expenses": {
                  Row: {
                    "amount_minor": string | null,"category_id": string | null,"created_at": string | null,"created_by": string | null,"description": string | null,"id": string | null,"moved_from_me": boolean | null,"parts": Json | null,"payer_user_id": string | null,"split_mode": string | null,"split_percents": (number)[] | null,"transaction_date": string | null,"updated_at": string | null,"updated_by": string | null,"version": number | null
                  }
                  ComputedFields: never
                  Insert: {
                           "amount_minor"?: never,"category_id"?: string | null,"created_at"?: string | null,"created_by"?: string | null,"description"?: string | null,"id"?: string | null,"moved_from_me"?: never,"parts"?: never,"payer_user_id"?: string | null,"split_mode"?: string | null,"split_percents"?: (number)[] | null,"transaction_date"?: string | null,"updated_at"?: string | null,"updated_by"?: string | null,"version"?: number | null
                         }
                        Update: {
                           "amount_minor"?: never,"category_id"?: string | null,"created_at"?: string | null,"created_by"?: string | null,"description"?: string | null,"id"?: string | null,"moved_from_me"?: never,"parts"?: never,"payer_user_id"?: string | null,"split_mode"?: string | null,"split_percents"?: (number)[] | null,"transaction_date"?: string | null,"updated_at"?: string | null,"updated_by"?: string | null,"version"?: number | null
                         }
                        Relationships: [
                    
                  ]
                },"couple_members": {
                  Row: {
                    "display_name": string | null,"join_order": number | null,"role": string | null,"user_id": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"couple_month_summary": {
                  Row: {
                    "by_category": Json | null,"count": number | null,"month": string | null,"total_minor": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"couple_settlements": {
                  Row: {
                    "amount_minor": string | null,"created_at": string | null,"created_by": string | null,"from_user_id": string | null,"id": string | null,"note": string | null,"settlement_date": string | null,"status": string | null,"to_user_id": string | null,"version": number | null,"voided_at": string | null,"voided_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                           "amount_minor"?: never,"created_at"?: string | null,"created_by"?: string | null,"from_user_id"?: string | null,"id"?: string | null,"note"?: string | null,"settlement_date"?: string | null,"status"?: string | null,"to_user_id"?: string | null,"version"?: number | null,"voided_at"?: string | null,"voided_by"?: string | null
                         }
                        Update: {
                           "amount_minor"?: never,"created_at"?: string | null,"created_by"?: string | null,"from_user_id"?: string | null,"id"?: string | null,"note"?: string | null,"settlement_date"?: string | null,"status"?: string | null,"to_user_id"?: string | null,"version"?: number | null,"voided_at"?: string | null,"voided_by"?: string | null
                         }
                        Relationships: [
                    
                  ]
                },"couple_transaction_months": {
                  Row: {
                    "count": number | null,"month": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"expense_goal_funding": {
                  Row: {
                    "funded": boolean | null,"goal_id": string | null,"goal_name": string | null,"pending_minor": string | null,"transaction_id": string | null,"used_minor": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"expense_outings": {
                  Row: {
                    "outing_id": string | null,"outing_name": string | null,"outing_scope": string | null,"outing_status": string | null,"transaction_id": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"goal_activity": {
                  Row: {
                    "amount_minor": string | null,"context": string | null,"created_at": string | null,"created_by": string | null,"effective_date": string | null,"funding_mode": string | null,"goal_id": string | null,"id": string | null,"kind": string | null,"member_user_id": string | null,"month": string | null,"reason": string | null,"transaction_description": string | null,"transaction_id": string | null,"voided": boolean | null,"voided_reason": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"goal_entries": {
                  Row: {
                    "amount_minor": string | null,"created_at": string | null,"created_by": string | null,"effective_date": string | null,"funding_mode": string | null,"goal_id": string | null,"id": string | null,"kind": string | null,"member_user_id": string | null,"reason": string | null,"transaction_description": string | null,"transaction_id": string | null,"voided": boolean | null,"voided_reason": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"goal_member_balances": {
                  Row: {
                    "available_minor": string | null,"contributed_minor": string | null,"contribution_count": number | null,"goal_id": string | null,"used_minor": string | null,"user_id": string | null,"withdrawn_minor": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"goals_overview": {
                  Row: {
                    "balance_minor": string | null,"created_at": string | null,"goal_scope": string | null,"goal_type": string | null,"has_pending_request": boolean | null,"id": string | null,"last_contribution_created_at": string | null,"last_contribution_date": string | null,"my_available_minor": string | null,"name": string | null,"progress_percent": number | null,"status": string | null,"target_minor": string | null,"target_month": string | null,"version": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"goals_totals": {
                  Row: {
                    "balance_minor": string | null,"goal_count": number | null,"goal_scope": string | null,"my_available_minor": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"me_month_summary": {
                  Row: {
                    "by_category": Json | null,"consumption_minor": string | null,"month": string | null,"private_minor": string | null,"shared_part_minor": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"metric_months": {
                  Row: {
                    "aporte_a_metas": string | null,"context": string | null,"gasto_consumo": string | null,"gasto_financiado_con_meta": string | null,"month": string | null,"retiro_de_metas": string | null,"total_destinado_neto": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"my_couple": {
                  Row: {
                    "group_id": string | null,"invitation_email": string | null,"invitation_expired": boolean | null,"invitation_expires_at": string | null,"invitation_id": string | null,"join_order": number | null,"role": string | null,"status": string | null,"version": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"my_profile": {
                  Row: {
                    "display_name": string | null,"first_entry_completed": boolean | null,"theme": string | null
                  }
                  ComputedFields: never
                  Insert: {
                           "display_name"?: string | null,"first_entry_completed"?: never,"theme"?: string | null
                         }
                        Update: {
                           "display_name"?: string | null,"first_entry_completed"?: never,"theme"?: string | null
                         }
                        Relationships: [
                    
                  ]
                },"my_recent_categories": {
                  Row: {
                    "category_id": string | null,"last_used_at": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"my_shared_parts": {
                  Row: {
                    "amount_minor": string | null,"category_id": string | null,"description": string | null,"id": string | null,"my_part_minor": string | null,"payer_user_id": string | null,"transaction_date": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"my_transaction_months": {
                  Row: {
                    "count": number | null,"month": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"my_transactions": {
                  Row: {
                    "amount_minor": string | null,"category_id": string | null,"created_at": string | null,"currency": string | null,"description": string | null,"id": string | null,"moved_to_transaction_id": string | null,"transaction_date": string | null,"type": string | null,"updated_at": string | null,"version": number | null
                  }
                  ComputedFields: never
                  Insert: {
                           "amount_minor"?: never,"category_id"?: string | null,"created_at"?: string | null,"currency"?: string | null,"description"?: string | null,"id"?: string | null,"moved_to_transaction_id"?: string | null,"transaction_date"?: string | null,"type"?: string | null,"updated_at"?: string | null,"version"?: number | null
                         }
                        Update: {
                           "amount_minor"?: never,"category_id"?: string | null,"created_at"?: string | null,"currency"?: string | null,"description"?: string | null,"id"?: string | null,"moved_to_transaction_id"?: string | null,"transaction_date"?: string | null,"type"?: string | null,"updated_at"?: string | null,"version"?: number | null
                         }
                        Relationships: [
                    
                  ]
                },"occurrence_links": {
                  Row: {
                    "context": string | null,"created_at": string | null,"goal_entry_id": string | null,"mode": string | null,"planned_date": string | null,"position": number | null,"rule_id": string | null,"rule_name": string | null,"transaction_id": string | null,"version_no": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"outing_expenses": {
                  Row: {
                    "amount_minor": string | null,"category_id": string | null,"context": string | null,"created_at": string | null,"currency": string | null,"description": string | null,"id": string | null,"is_own_private": boolean | null,"outing_id": string | null,"payer_user_id": string | null,"transaction_date": string | null,"type": string | null,"updated_at": string | null,"version": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"outings_list": {
                  Row: {
                    "budget_minor": string | null,"created_at": string | null,"ends_on": string | null,"id": string | null,"name": string | null,"outing_type": string | null,"scope": string | null,"starts_on": string | null,"status": string | null,"total_minor": string | null,"version": number | null
                  }
                  ComputedFields: never
                  Insert: {
                           "budget_minor"?: never,"created_at"?: string | null,"ends_on"?: string | null,"id"?: string | null,"name"?: string | null,"outing_type"?: string | null,"scope"?: never,"starts_on"?: string | null,"status"?: string | null,"total_minor"?: never,"version"?: number | null
                         }
                        Update: {
                           "budget_minor"?: never,"created_at"?: string | null,"ends_on"?: string | null,"id"?: string | null,"name"?: string | null,"outing_type"?: string | null,"scope"?: never,"starts_on"?: string | null,"status"?: string | null,"total_minor"?: never,"version"?: number | null
                         }
                        Relationships: [
                    
                  ]
                },"recurring_link_history": {
                  Row: {
                    "context": string | null,"created_at": string | null,"goal_entry_id": string | null,"link_id": string | null,"mode": string | null,"movement_active": boolean | null,"movement_amount_minor": string | null,"movement_date": string | null,"movement_type": string | null,"planned_date": string | null,"position": number | null,"rule_id": string | null,"superseded_at": string | null,"transaction_id": string | null,"version_no": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"recurring_rules_overview": {
                  Row: {
                    "amount_kind": string | null,"amount_max_minor": string | null,"amount_min_minor": string | null,"amount_minor": string | null,"archived_at": string | null,"category_id": string | null,"certainty": string | null,"condition_text": string | null,"context": string | null,"created_at": string | null,"current_version_no": number | null,"end_date": string | null,"ended_on": string | null,"funding_mode": string | null,"goal_id": string | null,"id": string | null,"income_type": string | null,"interval": number | null,"kind": string | null,"last_fact_date": string | null,"lifecycle": string | null,"name": string | null,"next_date": string | null,"next_position": number | null,"occurrence_count": number | null,"once_date": string | null,"parts": Json | null,"payer_user_id": string | null,"ref_day": number | null,"responsible_user_id": string | null,"semimonth_days": (number)[] | null,"split_mode": string | null,"split_percents": (number)[] | null,"start_date": string | null,"state": string | null,"unit": string | null,"version": number | null,"weekday": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"usage_requests": {
                  Row: {
                    "amount_minor": string | null,"created_at": string | null,"goal_id": string | null,"goal_name": string | null,"id": string | null,"member_user_id": string | null,"requested_by": string | null,"resolved_at": string | null,"status": string | null,"transaction_amount_minor": string | null,"transaction_description": string | null,"transaction_id": string | null,"version": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "accept_invitation":
{ Args: { "p_idempotency_key": string,"p_token_hash": string }; Returns: Json
                           },
"approve_usage_request":
{ Args: { "p_expected_version": number,"p_idempotency_key": string,"p_request_id": string }; Returns: Json
                           },
"archive_credit":
{ Args: { "p_credit_id": string,"p_expected_version": number,"p_idempotency_key": string }; Returns: Json
                           },
"archive_goal":
{ Args: { "p_expected_version": number,"p_goal_id": string,"p_idempotency_key": string }; Returns: Json
                           },
"archive_net_worth_item":
{ Args: { "p_expected_version": number,"p_idempotency_key": string,"p_item_id": string }; Returns: Json
                           },
"cancel_invitation":
{ Args: { "p_expected_version": number,"p_group_id": string,"p_idempotency_key": string }; Returns: Json
                           },
"cancel_usage_request":
{ Args: { "p_expected_version": number,"p_idempotency_key": string,"p_request_id": string }; Returns: Json
                           },
"cash_flow_export":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"cash_flow_month":
{ Args: { "p_context": string,"p_month": string }; Returns: Json
                           },
"change_recurring_frequency":
{ Args: { "p_allow_no_successor"?: boolean,"p_expected_cancellations": Json,"p_expected_version": number,"p_idempotency_key": string,"p_new_rule": Json,"p_rule_id": string }; Returns: Json
                           },
"clear_distribution_adjustment":
{ Args: { "p_context": string,"p_expected_version": number,"p_idempotency_key": string,"p_month": string,"p_seen_month": string }; Returns: Json
                           },
"close_outing":
{ Args: { "p_expected_version": number,"p_idempotency_key": string,"p_outing_id": string }; Returns: Json
                           },
"complete_first_entry":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"complete_goal":
{ Args: { "p_expected_version": number,"p_goal_id": string,"p_idempotency_key": string }; Returns: Json
                           },
"confirm_contribution_occurrence":
{ Args: { "p_draft"?: Json,"p_effective_date": string,"p_idempotency_key": string,"p_planned_date": string,"p_position": number,"p_rule_id": string,"p_version_no": number }; Returns: Json
                           },
"confirm_expense_occurrence":
{ Args: { "p_draft"?: Json,"p_effective_date": string,"p_idempotency_key": string,"p_planned_date": string,"p_position": number,"p_rule_id": string,"p_version_no": number }; Returns: Json
                           },
"confirm_income_occurrence":
{ Args: { "p_draft"?: Json,"p_effective_date": string,"p_idempotency_key": string,"p_planned_date": string,"p_position": number,"p_rule_id": string,"p_shown_amount_minor"?: string,"p_version_no": number }; Returns: Json
                           },
"contribute_to_goal":
{ Args: { "p_amount_minor": string,"p_entry_date": string,"p_funding_mode": string,"p_goal_id": string,"p_idempotency_key": string }; Returns: Json
                           },
"create_budget":
{ Args: { "p_category_id": string,"p_context": string,"p_idempotency_key": string,"p_limit_minor": string }; Returns: Json
                           },
"create_capture_preset":
{ Args: { "p_amount_minor": string,"p_category_id": string,"p_context": string,"p_idempotency_key": string,"p_kind": string,"p_name": string,"p_note": string,"p_parts": Json,"p_payer_user_id": string,"p_split_mode": string,"p_split_percents": (number)[] }; Returns: Json
                           },
"create_capture_preset_from_transaction":
{ Args: { "p_amount_minor": string,"p_context": string,"p_idempotency_key": string,"p_name": string,"p_transaction_id": string }; Returns: Json
                           },
"create_credit":
{ Args: { "p_context": string,"p_first_due_date": string,"p_idempotency_key": string,"p_installment_minor": string,"p_insurance_minor"?: string,"p_legal_holder": string,"p_name": string,"p_pay_day": number,"p_principal_minor": string,"p_rate_ea_millionths": number,"p_rate_monthly_e18": string,"p_recurring_rule_id"?: string,"p_start_date": string,"p_start_kind": string,"p_term_months": number }; Returns: Json
                           },
"create_expense_with_goal":
{ Args: { "p_amount_minor": string,"p_category_id": string,"p_context": string,"p_description": string,"p_goal_id": string,"p_idempotency_key": string,"p_own_minor": string,"p_parts": Json,"p_payer_user_id": string,"p_requested_minor": string,"p_split_mode": string,"p_split_percents": (number)[],"p_transaction_date": string,"p_type"?: string }; Returns: Json
                           },
"create_expense_with_goal_in_outing":
{ Args: { "p_amount_minor": string,"p_category_id": string,"p_context": string,"p_description": string,"p_goal_id": string,"p_idempotency_key": string,"p_outing_id": string,"p_own_minor": string,"p_parts": Json,"p_payer_user_id": string,"p_requested_minor": string,"p_split_mode": string,"p_split_percents": (number)[],"p_transaction_date": string,"p_type"?: string }; Returns: Json
                           },
"create_goal":
{ Args: { "p_context": string,"p_goal_type": string,"p_idempotency_key": string,"p_name": string,"p_target_minor": string,"p_target_month": string }; Returns: Json
                           },
"create_invitation":
{ Args: { "p_email": string,"p_idempotency_key": string,"p_token_hash": string }; Returns: Json
                           },
"create_net_worth_item":
{ Args: { "p_acquisition_minor"?: string,"p_availability"?: string,"p_context": string,"p_final_price_minor"?: string,"p_first_amount_minor"?: string,"p_first_as_of_date"?: string,"p_idempotency_key": string,"p_item_class": string,"p_item_type": string,"p_legal_holder"?: string,"p_maturity_date"?: string,"p_name": string,"p_note"?: string }; Returns: Json
                           },
"create_outing":
{ Args: { "p_budget": string,"p_ends_on": string,"p_idempotency_key": string,"p_name": string,"p_outing_type": string,"p_scope": string,"p_starts_on": string }; Returns: Json
                           },
"create_recurring_rule":
{ Args: { "p_context": string,"p_day": Json,"p_end_date": string,"p_goal_id": string,"p_idempotency_key": string,"p_interval": number,"p_kind": string,"p_occurrence_count": number,"p_start_date": string,"p_unit": string,"p_version": Json }; Returns: Json
                           },
"create_shared_expense":
{ Args: { "p_amount_minor": string,"p_category_id": string,"p_description": string,"p_idempotency_key": string,"p_parts": Json,"p_payer_user_id": string,"p_split_mode": string,"p_split_percents": (number)[],"p_transaction_date": string }; Returns: Json
                           },
"create_shared_expense_in_outing":
{ Args: { "p_amount_minor": string,"p_category_id": string,"p_description": string,"p_idempotency_key": string,"p_outing_id": string,"p_parts": Json,"p_payer_user_id": string,"p_split_mode": string,"p_split_percents": (number)[],"p_transaction_date": string }; Returns: Json
                           },
"create_transaction":
{ Args: { "p_amount_minor": string,"p_category_id": string,"p_description": string,"p_idempotency_key": string,"p_transaction_date": string,"p_type": string }; Returns: Json
                           },
"create_transaction_in_outing":
{ Args: { "p_amount_minor": string,"p_category_id": string,"p_description": string,"p_idempotency_key": string,"p_outing_id": string,"p_transaction_date": string,"p_type": string }; Returns: Json
                           },
"credit_detail":
{ Args: { "p_credit_id": string }; Returns: Json
                           },
"credit_record_event":
{ Args: { "p_amount_minor": string,"p_credit_id": string,"p_effective_date": string,"p_expected_version": number,"p_idempotency_key": string,"p_is_anchor"?: boolean,"p_kind": string,"p_prepayment_mode"?: string,"p_remaining_months"?: number }; Returns: Json
                           },
"credits_screen":
{ Args: { "p_context": string }; Returns: Json
                           },
"declare_essential_expense":
{ Args: { "p_amount_minor": string,"p_context": string,"p_declared_on"?: string,"p_expected_current_id"?: string,"p_idempotency_key": string }; Returns: Json
                           },
"delete_capture_preset":
{ Args: { "p_expected_version": number,"p_preset_id": string }; Returns: Json
                           },
"delete_outing":
{ Args: { "p_expected_version": number,"p_idempotency_key": string,"p_outing_id": string }; Returns: Json
                           },
"delete_recurring_rule":
{ Args: { "p_expected_cancellations": Json,"p_expected_version": number,"p_idempotency_key": string,"p_rule_id": string }; Returns: Json
                           },
"dismiss_home_pending":
{ Args: { "p_context": string,"p_entries": Json }; Returns: Json
                           },
"distribution_history":
{ Args: { "p_context": string,"p_cursor"?: string,"p_limit"?: number }; Returns: Json
                           },
"distribution_screen":
{ Args: { "p_context": string,"p_month": string }; Returns: Json
                           },
"end_recurring_rule":
{ Args: { "p_expected_cancellations": Json,"p_expected_version": number,"p_idempotency_key": string,"p_rule_id": string }; Returns: Json
                           },
"ensure_profile":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"home_pending_module":
{ Args: { "p_context": string }; Returns: Json
                           },
"link_credit_to_item":
{ Args: { "p_credit_id": string,"p_expected_version": number,"p_idempotency_key": string,"p_item_id": string }; Returns: Json
                           },
"link_goal_to_account":
{ Args: { "p_expected_version"?: number,"p_goal_id": string,"p_idempotency_key": string,"p_item_id": string }; Returns: Json
                           },
"link_occurrence":
{ Args: { "p_goal_entry_id"?: string,"p_idempotency_key": string,"p_planned_date": string,"p_position": number,"p_rule_id": string,"p_transaction_id"?: string,"p_version_no": number }; Returns: Json
                           },
"net_worth_item_detail":
{ Args: { "p_item_id": string }; Returns: Json
                           },
"net_worth_screen":
{ Args: { "p_context": string }; Returns: Json
                           },
"outing_candidates":
{ Args: { "p_outing_id": string }; Returns: {
              "amount_minor": string,"category_id": string,"context": string,"created_at": string,"description": string,"id": string,"in_dates": boolean,"payer_user_id": string,"transaction_date": string
            }[]
                           },
"outing_delete_preview":
{ Args: { "p_outing_id": string }; Returns: Json
                           },
"outing_detail":
{ Args: { "p_outing_id": string }; Returns: Json
                           },
"pause_recurring_rule":
{ Args: { "p_expected_version": number,"p_idempotency_key": string,"p_rule_id": string }; Returns: Json
                           },
"preview_invitation":
{ Args: { "p_token_hash": string }; Returns: Json
                           },
"projection_declare_base_assumptions":
{ Args: { "p_context": string,"p_default_horizon_months": number,"p_expected_current_id"?: string,"p_idempotency_key": string,"p_include_partner_share"?: boolean,"p_other_expenses_kind": string,"p_other_expenses_max_minor"?: string,"p_other_expenses_min_minor"?: string,"p_other_expenses_minor"?: string,"p_start_groups"?: (string)[] }; Returns: Json
                           },
"projection_delete_scenario":
{ Args: { "p_expected_version": number,"p_idempotency_key": string,"p_scenario_id": string }; Returns: Json
                           },
"projection_export":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"projection_inputs":
{ Args: { "p_context": string,"p_horizon_months"?: number,"p_scenario_ids"?: (string)[] }; Returns: Json
                           },
"projection_save_scenario":
{ Args: { "p_adjustments": Json,"p_context": string,"p_expected_version"?: number,"p_horizon_months": number,"p_idempotency_key": string,"p_name": string,"p_scenario_id"?: string }; Returns: Json
                           },
"projection_set_asset_mark":
{ Args: { "p_expected_version"?: number,"p_idempotency_key": string,"p_item_id"?: string,"p_rule_id": string }; Returns: Json
                           },
"reclassify_to_shared":
{ Args: { "p_expected_version": number,"p_idempotency_key": string,"p_parts": Json,"p_split_mode": string,"p_split_percents": (number)[],"p_transaction_id": string }; Returns: Json
                           },
"record_net_worth_snapshots":
{ Args: { "p_idempotency_key": string,"p_snapshots": Json }; Returns: Json
                           },
"recurring_end_preview":
{ Args: { "p_mode": string,"p_new_rule"?: Json,"p_rule_id": string }; Returns: Json
                           },
"recurring_expense_total":
{ Args: { "p_context": string,"p_month": string }; Returns: Json
                           },
"recurring_link_search":
{ Args: { "p_after_date"?: string,"p_after_id"?: string,"p_limit"?: number,"p_position": number,"p_query"?: string,"p_rule_id": string }; Returns: {
              "amount_minor": string,"category_id": string,"created_at": string,"description": string,"goal_entry_id": string,"movement_date": string,"planned_date": string,"position": number,"rule_id": string,"transaction_id": string,"version_no": number
            }[]
                           },
"recurring_link_suggestions":
{ Args: { "p_position": number,"p_rule_id": string }; Returns: {
              "amount_minor": string,"category_id": string,"created_at": string,"description": string,"goal_entry_id": string,"movement_date": string,"planned_date": string,"position": number,"rule_id": string,"transaction_id": string,"version_no": number
            }[]
                           },
"recurring_occurrences_between":
{ Args: { "p_context": string,"p_from": string,"p_position"?: number,"p_rule_id"?: string,"p_to": string }; Returns: {
              "amount_kind": string,"amount_max_minor": string,"amount_min_minor": string,"amount_minor": string,"category_id": string,"certainty": string,"context": string,"effective_goal_entry_id": string,"effective_transaction_id": string,"effective_voided_at": string,"goal_id": string,"income_type": string,"kind": string,"link_id": string,"link_mode": string,"linked_goal_entry_id": string,"linked_transaction_id": string,"name": string,"occurrence_count": number,"occurrence_id": string,"planned_date": string,"position": number,"reopened": boolean,"rule_created_at": string,"rule_id": string,"state": string,"unskipped_at": string,"version_no": number
            }[]
                           },
"recurring_pending":
{ Args: { "p_after_date"?: string,"p_after_position"?: number,"p_after_rule"?: string,"p_context": string,"p_limit"?: number }; Returns: {
              "amount_kind": string,"amount_max_minor": string,"amount_min_minor": string,"amount_minor": string,"category_id": string,"certainty": string,"context": string,"effective_goal_entry_id": string,"effective_transaction_id": string,"effective_voided_at": string,"goal_id": string,"income_type": string,"kind": string,"link_id": string,"link_mode": string,"linked_goal_entry_id": string,"linked_transaction_id": string,"name": string,"occurrence_count": number,"occurrence_id": string,"planned_date": string,"position": number,"reopened": boolean,"rule_created_at": string,"rule_id": string,"state": string,"unskipped_at": string,"version_no": number
            }[]
                           },
"recurring_pending_counts":
{ Args: { "p_context": string }; Returns: Json
                           },
"recurring_rule_detail":
{ Args: { "p_rule_id": string }; Returns: Json
                           },
"regenerate_invitation":
{ Args: { "p_expected_version": number,"p_group_id": string,"p_idempotency_key": string,"p_token_hash": string }; Returns: Json
                           },
"register_settlement":
{ Args: { "p_amount_minor": string,"p_idempotency_key": string,"p_note": string,"p_settlement_date": string }; Returns: Json
                           },
"reject_usage_request":
{ Args: { "p_expected_version": number,"p_idempotency_key": string,"p_request_id": string }; Returns: Json
                           },
"remove_goal_usage":
{ Args: { "p_expected_version": number,"p_idempotency_key": string,"p_transaction_id": string }; Returns: Json
                           },
"reopen_outing":
{ Args: { "p_expected_version": number,"p_idempotency_key": string,"p_outing_id": string }; Returns: Json
                           },
"resume_recurring_rule":
{ Args: { "p_expected_version": number,"p_idempotency_key": string,"p_rule_id": string }; Returns: Json
                           },
"save_distribution_adjustment":
{ Args: { "p_context": string,"p_expected_version": number,"p_idempotency_key": string,"p_month": string,"p_payload": Json,"p_review_base"?: boolean,"p_seen_month": string }; Returns: Json
                           },
"save_distribution_standing":
{ Args: { "p_context": string,"p_expected_version": number,"p_idempotency_key": string,"p_payload": Json,"p_review_base"?: boolean,"p_review_month"?: string,"p_seen_month": string }; Returns: Json
                           },
"set_credit_shares":
{ Args: { "p_credit_id": string,"p_expected_version": number,"p_idempotency_key": string,"p_shares": Json }; Returns: Json
                           },
"set_expense_outing":
{ Args: { "p_idempotency_key": string,"p_outing_id": string,"p_transaction_id": string }; Returns: Json
                           },
"set_net_worth_item_shares":
{ Args: { "p_expected_version": number,"p_idempotency_key": string,"p_item_id": string,"p_shares": Json }; Returns: Json
                           },
"set_theme":
{ Args: { "p_theme": string }; Returns: Json
                           },
"skip_occurrence":
{ Args: { "p_idempotency_key": string,"p_planned_date": string,"p_position": number,"p_rule_id": string,"p_version_no": number }; Returns: Json
                           },
"tag_expenses":
{ Args: { "p_idempotency_key": string,"p_outing_id": string,"p_transaction_ids": (string)[] }; Returns: Json
                           },
"undo_reclassify_to_shared":
{ Args: { "p_expected_version": number,"p_idempotency_key": string,"p_shared_transaction_id": string }; Returns: Json
                           },
"unlink_credit_from_item":
{ Args: { "p_credit_id": string,"p_expected_version": number,"p_idempotency_key": string,"p_item_id": string }; Returns: Json
                           },
"unlink_goal_from_account":
{ Args: { "p_expected_version": number,"p_goal_id": string,"p_idempotency_key": string }; Returns: Json
                           },
"unskip_occurrence":
{ Args: { "p_idempotency_key": string,"p_planned_date": string,"p_position": number,"p_rule_id": string,"p_version_no": number }; Returns: Json
                           },
"update_budget":
{ Args: { "p_budget_id": string,"p_expected_version": number,"p_idempotency_key": string,"p_limit_minor": string }; Returns: Json
                           },
"update_capture_preset":
{ Args: { "p_amount_minor": string,"p_category_id": string,"p_expected_version": number,"p_name": string,"p_note": string,"p_parts": Json,"p_payer_user_id": string,"p_preset_id": string,"p_split_mode": string,"p_split_percents": (number)[] }; Returns: Json
                           },
"update_credit":
{ Args: { "p_clear_insurance"?: boolean,"p_clear_recurring_rule"?: boolean,"p_credit_id": string,"p_expected_version": number,"p_first_due_date": string,"p_idempotency_key": string,"p_installment_minor": string,"p_insurance_minor"?: string,"p_legal_holder": string,"p_name": string,"p_pay_day": number,"p_principal_minor": string,"p_rate_ea_millionths": number,"p_rate_monthly_e18": string,"p_recurring_rule_id"?: string,"p_start_date": string,"p_start_kind": string,"p_term_months": number }; Returns: Json
                           },
"update_display_name":
{ Args: { "p_display_name": string }; Returns: Json
                           },
"update_goal":
{ Args: { "p_expected_version": number,"p_goal_id": string,"p_goal_type": string,"p_idempotency_key": string,"p_name": string,"p_target_minor": string,"p_target_month": string }; Returns: Json
                           },
"update_net_worth_item":
{ Args: { "p_acquisition_minor"?: string,"p_availability"?: string,"p_expected_version": number,"p_final_price_minor"?: string,"p_idempotency_key": string,"p_item_id": string,"p_item_type": string,"p_legal_holder"?: string,"p_maturity_date"?: string,"p_name": string,"p_note"?: string }; Returns: Json
                           },
"update_outing":
{ Args: { "p_budget": string,"p_ends_on": string,"p_expected_version": number,"p_idempotency_key": string,"p_name": string,"p_outing_id": string,"p_outing_type": string,"p_starts_on": string }; Returns: Json
                           },
"update_recurring_rule":
{ Args: { "p_changes": Json,"p_expected_version": number,"p_idempotency_key": string,"p_rule_id": string }; Returns: Json
                           },
"update_shared_expense":
{ Args: { "p_amount_minor": string,"p_category_id": string,"p_description": string,"p_expected_version": number,"p_idempotency_key": string,"p_parts": Json,"p_payer_user_id": string,"p_split_mode": string,"p_split_percents": (number)[],"p_transaction_date": string,"p_transaction_id": string }; Returns: Json
                           },
"update_transaction":
{ Args: { "p_amount_minor": string,"p_category_id": string,"p_description": string,"p_expected_version": number,"p_idempotency_key": string,"p_transaction_date": string,"p_transaction_id": string }; Returns: Json
                           },
"void_credit_event":
{ Args: { "p_credit_id": string,"p_event_id": string,"p_expected_version": number,"p_idempotency_key": string }; Returns: Json
                           },
"void_goal_entry":
{ Args: { "p_entry_id": string,"p_idempotency_key": string,"p_reason": string }; Returns: Json
                           },
"void_net_worth_snapshot":
{ Args: { "p_idempotency_key": string,"p_snapshot_id": string }; Returns: Json
                           },
"void_settlement":
{ Args: { "p_expected_version": number,"p_idempotency_key": string,"p_reason": string,"p_settlement_id": string }; Returns: Json
                           },
"void_shared_expense":
{ Args: { "p_expected_version": number,"p_idempotency_key": string,"p_reason": string,"p_transaction_id": string }; Returns: Json
                           },
"void_transaction":
{ Args: { "p_expected_version": number,"p_idempotency_key": string,"p_reason": string,"p_transaction_id": string }; Returns: Json
                           },
"withdraw_from_goal":
{ Args: { "p_amount_minor": string,"p_entry_date": string,"p_goal_id": string,"p_idempotency_key": string,"p_reason": string }; Returns: Json
                           },
"write_status":
{ Args: { "p_action": string,"p_idempotency_key": string }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            
          }
        }
} as const
