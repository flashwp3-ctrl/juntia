import { randomUUID, createHash } from "node:crypto";
import { beforeAll, beforeEach, expect } from "vitest";
import { createTestUser } from "./users";
import { runnerSql } from "./sql";
import type { SupabaseClient } from "@supabase/supabase-js";
export type Account = Awaited<ReturnType<typeof createTestUser>>;
export async function rpc(client: SupabaseClient, name: string, args: Record<string, unknown>) {
  const { data, error } = await client.rpc(name,args);
  if (error) throw error;
  return data;
}
export const hash = () => createHash("sha256").update(randomUUID()).digest("hex");
async function newAccounts() {
  const [sara,tomas] = await Promise.all([createTestUser("Sara compartido"),createTestUser("Tomás compartido")]);
  await Promise.all([rpc(sara.client,"ensure_profile",{}),rpc(tomas.client,"ensure_profile",{})]);
  const email = (await tomas.client.auth.getUser()).data.user!.email!;
  return { sara,tomas,email };
}
async function activate(pair:Awaited<ReturnType<typeof newAccounts>>) {
  const tokenHash = hash();
  const invitation = await rpc(pair.sara.client,"create_invitation",{ p_idempotency_key:randomUUID(),p_email:pair.email,p_token_hash:tokenHash });
  const accepted = await rpc(pair.tomas.client,"accept_invitation",{p_idempotency_key:randomUUID(),p_token_hash:tokenHash});
  expect(accepted.status).toBe("active");
  return {...pair,groupId:invitation.group_id};
}
/** Sesiones por archivo; los casos reutilizan JWT y solo reinician sus datos sintéticos. */
export function setupCoupleFixtures(slots=1) {
  const pool:Awaited<ReturnType<typeof newAccounts>>[]=[];
  let next=0;
  beforeAll(async()=>{for(let i=0;i<slots;i++) pool.push(await newAccounts());});
  beforeEach(()=>{
    next=0;
    const ids=pool.flatMap(p=>[p.sara.id,p.tomas.id]);
    if(!ids.length || ids.some(id=>!/^[0-9a-f-]{36}$/.test(id))) throw new Error("Fixture sin identidades válidas");
    const actors=`array[${ids.map(id=>`'${id}'::uuid`).join(",")}]`;
    // Solo el SQL de preparación, en su conexión y transacción. No cambia triggers
    // ni políticas globales; las peticiones bajo prueba siguen con RLS y triggers.
    // Los usuarios/perfiles/sesiones persisten. Otros archivos tienen otros UUID.
    runnerSql(`begin; set local session_replication_role='replica';
      do $$ begin
        -- 012: los supuestos, marcas y escenarios del propio archivo, antes que las parejas (en replica no hay cascada).
        if to_regclass('juntia_data.projection_scenarios') is not null then
          delete from juntia_data.projection_adjustments where created_by=any(${actors})
            or scenario_id in(select id from juntia_data.projection_scenarios where created_by=any(${actors}) or updated_by=any(${actors}));
          delete from juntia_data.projection_scenarios where created_by=any(${actors}) or updated_by=any(${actors});
          delete from juntia_data.projection_asset_payment_marks where created_by=any(${actors}) or updated_by=any(${actors});
          delete from juntia_data.projection_base_assumptions where author_user_id=any(${actors}) or owner_user_id=any(${actors});
        end if;
        -- 011: los vínculos meta–cuenta y las declaraciones del gasto esencial del propio archivo, antes que las metas, el
        -- patrimonio y las parejas a los que apuntan (en replica no hay FK ni los triggers de solo inserción).
        if to_regclass('juntia_data.goal_account_links') is not null then
          delete from juntia_data.goal_account_links where created_by=any(${actors}) or updated_by=any(${actors})
            or goal_id in(select id from juntia_data.savings_goals where created_by=any(${actors}));
          delete from juntia_data.essential_expense_declarations where author_user_id=any(${actors}) or owner_user_id=any(${actors})
            or group_id in(select id from juntia_data.groups where owner_user_id=any(${actors}));
        end if;
        -- 010: el patrimonio del propio archivo (de Yo de sus personas y de sus parejas), antes que los créditos a los que
        -- se vincula y que las parejas (en replica no hay FK ni los triggers de solo inserción).
        if to_regclass('juntia_data.net_worth_items') is not null then
          delete from juntia_data.net_worth_credit_links where item_id in(select id from juntia_data.net_worth_items where created_by=any(${actors}) or owner_user_id=any(${actors})
            or group_id in(select id from juntia_data.groups where owner_user_id=any(${actors})));
          delete from juntia_data.net_worth_item_shares where item_id in(select id from juntia_data.net_worth_items where created_by=any(${actors}) or owner_user_id=any(${actors})
            or group_id in(select id from juntia_data.groups where owner_user_id=any(${actors})));
          delete from juntia_data.net_worth_snapshots where item_id in(select id from juntia_data.net_worth_items where created_by=any(${actors}) or owner_user_id=any(${actors})
            or group_id in(select id from juntia_data.groups where owner_user_id=any(${actors})));
          delete from juntia_data.net_worth_items where created_by=any(${actors}) or owner_user_id=any(${actors})
            or group_id in(select id from juntia_data.groups where owner_user_id=any(${actors}));
        end if;
        -- 009: los créditos del propio archivo (de Yo de sus personas y de sus parejas), antes que las recurrencias a
        -- las que se vinculan y que las parejas.
        if to_regclass('juntia_data.credits') is not null then
          delete from juntia_data.credit_shares where credit_id in(select id from juntia_data.credits where created_by=any(${actors}) or owner_user_id=any(${actors})
            or group_id in(select id from juntia_data.groups where owner_user_id=any(${actors})));
          delete from juntia_data.credit_events where credit_id in(select id from juntia_data.credits where created_by=any(${actors}) or owner_user_id=any(${actors})
            or group_id in(select id from juntia_data.groups where owner_user_id=any(${actors})));
          delete from juntia_data.credits where created_by=any(${actors}) or owner_user_id=any(${actors})
            or group_id in(select id from juntia_data.groups where owner_user_id=any(${actors}));
        end if;
        -- 004: limpiar primero los agregados nuevos del propio archivo. replica
        -- es solo preparación de fixtures; las RPC bajo prueba conservan triggers/RLS.
        -- 007: las recurrencias del propio archivo y la historia de estados de sus metas, antes que las metas y los
        -- movimientos a los que apuntan (en replica no hay FK ni los triggers de solo inserción).
        if to_regclass('juntia_data.recurring_rules') is not null then
          delete from juntia_data.recurring_occurrence_links where occurrence_id in(select o.id from juntia_data.recurring_occurrences o join juntia_data.recurring_rules r on r.id=o.rule_id where r.created_by=any(${actors}));
          delete from juntia_data.recurring_occurrences where rule_id in(select id from juntia_data.recurring_rules where created_by=any(${actors}));
          delete from juntia_data.recurring_rule_pauses where rule_id in(select id from juntia_data.recurring_rules where created_by=any(${actors}));
          delete from juntia_data.recurring_rule_versions where rule_id in(select id from juntia_data.recurring_rules where created_by=any(${actors}));
          delete from juntia_data.recurring_rules where created_by=any(${actors});
          delete from juntia_data.goal_status_events where goal_id in(select id from juntia_data.savings_goals where created_by=any(${actors}));
        end if;
        if to_regclass('juntia_data.savings_goals') is not null then
          delete from juntia_data.goal_usage_allocations where entry_id in(select id from juntia_data.goal_ledger_entries where goal_id in(select id from juntia_data.savings_goals where created_by=any(${actors})));
          delete from juntia_data.goal_usage_confirmations where goal_id in(select id from juntia_data.savings_goals where created_by=any(${actors}));
          delete from juntia_data.goal_ledger_entries where goal_id in(select id from juntia_data.savings_goals where created_by=any(${actors}));
          delete from juntia_data.savings_goals where created_by=any(${actors});
          delete from juntia_data.budget_versions where budget_id in(select id from juntia_data.budgets where created_by=any(${actors}));
          delete from juntia_data.budgets where created_by=any(${actors});
        end if;
        -- 006: los planes y sus etiquetas del propio archivo, antes que los gastos a los que apuntan (en replica no hay FK).
        if to_regclass('juntia_data.outings') is not null then
          delete from juntia_data.outing_transactions where outing_id in(select id from juntia_data.outings where created_by=any(${actors})) or tagged_by=any(${actors});
          delete from juntia_data.outings where created_by=any(${actors});
        end if;
        -- 007 PR C: los atajos del propio archivo (privados de sus personas y de sus parejas), antes que las parejas.
        if to_regclass('juntia_data.capture_presets') is not null then
          delete from juntia_data.capture_presets where created_by=any(${actors}) or owner_user_id=any(${actors})
            or group_id in(select id from juntia_data.groups where owner_user_id=any(${actors}));
        end if;
        if to_regclass('juntia_data.transaction_allocations') is not null then
          delete from juntia_data.transaction_allocations where transaction_id in(select id from juntia_data.transactions where created_by=any(${actors}));
        end if;
        if to_regclass('juntia_data.settlements') is not null then delete from juntia_data.settlements where group_id in(select id from juntia_data.groups where owner_user_id=any(${actors})); end if;
        delete from juntia_data.audit_events where actor_user_id=any(${actors});
        delete from juntia_data.idempotency_records where actor_user_id=any(${actors});
        delete from juntia_data.transactions where created_by=any(${actors});
        if to_regclass('juntia_data.group_invitations') is not null then delete from juntia_data.group_invitations where group_id in(select id from juntia_data.groups where owner_user_id=any(${actors})); end if;
        if to_regclass('juntia_data.group_members') is not null then delete from juntia_data.group_members where group_id in(select id from juntia_data.groups where owner_user_id=any(${actors})); end if;
        if to_regclass('juntia_data.groups') is not null then delete from juntia_data.groups where owner_user_id=any(${actors}); end if;
      end $$; commit;`);
  });
  const accounts=async()=>{
    const pair=pool[next++];
    if(!pair) throw new Error("El caso excede las parejas reservadas para su archivo");
    return pair;
  };
  return {accounts,couple:async()=>activate(await accounts())};
}
export function expense(pair: {sara:Account;tomas:Account}, patch: Record<string,unknown> = {}) {
  return { p_idempotency_key:randomUUID(),p_amount_minor:"10000",p_category_id:"transport",p_transaction_date:"2026-10-03",p_description:null,
    p_payer_user_id:pair.sara.id,p_split_mode:"equal",p_split_percents:null,p_parts:{[pair.sara.id]:"5000",[pair.tomas.id]:"5000"},...patch };
}
// Estado completo para comprobar que un perdedor no escribe ni una parte ni una auditoría.
export function snapshot(groupId: string) {
  return runnerSql(`select jsonb_build_object('group',(select to_jsonb(g) from juntia_data.groups g where id='${groupId}'),
    'members',(select jsonb_agg(m order by user_id) from juntia_data.group_members m where group_id='${groupId}'),
    'invites',(select jsonb_agg(i order by id) from juntia_data.group_invitations i where group_id='${groupId}'),
    'transactions',(select jsonb_agg(t order by id) from juntia_data.transactions t where group_id='${groupId}' or created_by in(select user_id from juntia_data.group_members where group_id='${groupId}')),
    'parts',(select jsonb_agg(a order by transaction_id,user_id) from juntia_data.transaction_allocations a join juntia_data.transactions t on t.id=a.transaction_id where t.group_id='${groupId}'),
    'settlements',(select jsonb_agg(s order by id) from juntia_data.settlements s where group_id='${groupId}'),
    'audit',(select jsonb_agg(e order by id) from juntia_data.audit_events e where entity_id='${groupId}' or actor_user_id in(select user_id from juntia_data.group_members where group_id='${groupId}')))::text`);
}
