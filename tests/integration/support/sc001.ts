// 007 · SC-001: el comparador completo de las cifras de Juntia (Inicio, Actividad, Balance, presupuestos, Análisis, Metas y
// DEC-G04). Extraído de la sección SC-001 de recurrences.test.ts (T014) para reutilizarlo en presets.test.ts (T103, F142-10)
// sin importar un .test.ts desde otro. Cada vista se lee con la identidad de cada persona, ordenada por su JSON.
import type { PsqlClient } from "./psql-client";

export const SC001_VIEWS = ["me_month_summary", "couple_month_summary", "couple_balance", "couple_expenses", "couple_settlements", "my_transactions",
  "my_transaction_months", "couple_transaction_months", "my_shared_parts", "budget_months", "budget_history", "metric_months", "goals_overview", "goals_totals",
  "goal_entries", "goal_activity", "goal_member_balances", "expense_goal_funding"] as const;

/** La foto de todas las cifras de SC-001, persona por persona. */
export async function figuresSnapshot(people: readonly (readonly [id: string, client: PsqlClient])[]) {
  const out: Record<string, string> = {};
  for (const [who, client] of people) {
    await client.as(who);
    for (const view of SC001_VIEWS) out[`${who}:${view}`] = await client.value(`select coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)::text),'[]')::text from public.${view} x;`);
  }
  return out;
}
