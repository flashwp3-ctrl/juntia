// T019 / ADR-013 [V] 2: escritura directa imposible con JWT real en cada tabla;
// «las vistas no admiten POST/PATCH/DELETE; Tomás no ve filas de Sara» (tasks.md).
import { beforeAll, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { createTestUser } from "./support/users";
import { runnerSql } from "./support/sql";
import { runnerEnv } from "./support/env";
let sara: Awaited<ReturnType<typeof createTestUser>>;
let tomas: Awaited<ReturnType<typeof createTestUser>>;
const id = randomUUID();
beforeAll(async () => {
  sara = await createTestUser("Sara tablas"); tomas = await createTestUser("Tomás tablas");
  runnerSql(`insert into juntia_data.transactions(id,type,created_by,owner_user_id,amount_minor,category_id,transaction_date)
    values('${id}','expense','${sara.id}','${sara.id}',4500000,'transport','2026-10-03');`);
});
it("[V8] vistas propias, importes de texto y ninguna fila ajena", async () => {
  const own = await sara.client.from("my_transactions").select("*");
  expect(own.error).toBeNull();
  expect(own.data).toHaveLength(1);
  expect(own.data?.[0].amount_minor).toBe("4500000");
  for (const view of ["my_transactions", "my_transaction_months", "my_recent_categories"]) {
    const other = await tomas.client.from(view).select("*");
    expect(other.error).toBeNull(); expect(other.data).toEqual([]);
  }
});
it("[V2] cada tabla controlada rechaza escrituras directas, también propias", async () => {
  const { apiUrl, publishableKey } = runnerEnv();
  for (const table of ["transactions", "audit_events", "idempotency_records"]) {
    for (const schema of ["public", "juntia_data"]) {
      for (const method of ["POST", "PATCH", "DELETE"]) {
        const response = await fetch(`${apiUrl}/rest/v1/${table}?owner_user_id=eq.${sara.id}`, { method,
          headers: { apikey: publishableKey, Authorization: `Bearer ${sara.token}`, "Content-Type": "application/json", "Content-Profile": schema, "Accept-Profile": schema },
          ...(method === "DELETE" ? {} : { body: "{}" }) });
        expect(response.ok).toBe(false);
        expect(["PGRST205", "PGRST106", "42501"]).toContain((await response.json()).code);
      }
    }
  }
});
it("[V2] ninguna de las tres vistas admite mutaciones", async () => {
  const { apiUrl, publishableKey } = runnerEnv();
  for (const [view, filter, body] of [
    ["my_transactions", `id=eq.${id}`, { description: "Intrusión" }],
    ["my_transaction_months", "month=eq.2026-10-01", { count: 0 }],
    ["my_recent_categories", "category_id=eq.transport", { category_id: "market" }],
  ] as const) {
    for (const method of ["POST", "PATCH", "DELETE"]) {
      const response = await fetch(`${apiUrl}/rest/v1/${view}?${filter}`, { method,
        headers: { apikey: publishableKey, Authorization: `Bearer ${sara.token}`, "Content-Type": "application/json" },
        ...(method === "DELETE" ? {} : { body: JSON.stringify(body) }) });
      const result = await response.json();
      expect(response.ok, `${method} ${view}`).toBe(false);
      expect(["42501", "55000"], `${method} ${view}: ${result.message}`).toContain(result.code);
    }
  }
  const unchanged = await sara.client.from("my_transactions").select("id,amount_minor,description");
  expect(unchanged.data).toEqual([{ id, amount_minor: "4500000", description: null }]);
});
// 009 · T016 (ADR-022 §11; plan R9): las tres tablas de Créditos y deudas tampoco admiten escrituras directas con un JWT
// real, por ningún esquema: solo las seis funciones de escritura las tocan.
it("[V2] 009: credits, credit_events y credit_shares rechazan escrituras directas", async () => {
  const { apiUrl, publishableKey } = runnerEnv();
  for (const table of ["credits", "credit_events", "credit_shares"]) {
    for (const schema of ["public", "juntia_data"]) {
      for (const method of ["POST", "PATCH", "DELETE"]) {
        const response = await fetch(`${apiUrl}/rest/v1/${table}?credit_id=eq.${randomUUID()}`, { method,
          headers: { apikey: publishableKey, Authorization: `Bearer ${sara.token}`, "Content-Type": "application/json", "Content-Profile": schema, "Accept-Profile": schema },
          ...(method === "DELETE" ? {} : { body: "{}" }) });
        expect(response.ok, `${method} ${schema}.${table}`).toBe(false);
        expect(["PGRST205", "PGRST106", "42501"], `${method} ${schema}.${table}`).toContain((await response.json()).code);
      }
    }
  }
  expect(Number(runnerSql(`select count(*) from juntia_data.credits where created_by='${sara.id}'`))).toBe(0);
});
// 010 · T015 (ADR-023 §6 y §9): las cuatro tablas de Patrimonio tampoco admiten escrituras directas con un JWT real, por
// ningún esquema: solo las ocho funciones de escritura las tocan.
it("[V2] 010: net_worth_items, net_worth_snapshots, net_worth_item_shares y net_worth_credit_links rechazan escrituras directas", async () => {
  const { apiUrl, publishableKey } = runnerEnv();
  for (const table of ["net_worth_items", "net_worth_snapshots", "net_worth_item_shares", "net_worth_credit_links"]) {
    for (const schema of ["public", "juntia_data"]) {
      for (const method of ["POST", "PATCH", "DELETE"]) {
        const response = await fetch(`${apiUrl}/rest/v1/${table}?item_id=eq.${randomUUID()}`, { method,
          headers: { apikey: publishableKey, Authorization: `Bearer ${sara.token}`, "Content-Type": "application/json", "Content-Profile": schema, "Accept-Profile": schema },
          ...(method === "DELETE" ? {} : { body: "{}" }) });
        expect(response.ok, `${method} ${schema}.${table}`).toBe(false);
        expect(["PGRST205", "PGRST106", "42501"], `${method} ${schema}.${table}`).toContain((await response.json()).code);
      }
    }
  }
  expect(Number(runnerSql(`select count(*) from juntia_data.net_worth_items where created_by='${sara.id}'`))).toBe(0);
});
// 011 · T015 (ADR-024 §6): las dos tablas de Flujo y liquidez tampoco admiten escrituras directas con un JWT real, por
// ningún esquema: solo las tres funciones de escritura las tocan.
it("[V2] 011: goal_account_links y essential_expense_declarations rechazan escrituras directas", async () => {
  const { apiUrl, publishableKey } = runnerEnv();
  for (const table of ["goal_account_links", "essential_expense_declarations"]) {
    const filter = table === "goal_account_links" ? "goal_id" : "id";
    for (const schema of ["public", "juntia_data"]) {
      for (const method of ["POST", "PATCH", "DELETE"]) {
        const response = await fetch(`${apiUrl}/rest/v1/${table}?${filter}=eq.${randomUUID()}`, { method,
          headers: { apikey: publishableKey, Authorization: `Bearer ${sara.token}`, "Content-Type": "application/json", "Content-Profile": schema, "Accept-Profile": schema },
          ...(method === "DELETE" ? {} : { body: "{}" }) });
        expect(response.ok, `${method} ${schema}.${table}`).toBe(false);
        expect(["PGRST205", "PGRST106", "42501"], `${method} ${schema}.${table}`).toContain((await response.json()).code);
      }
    }
  }
  expect(Number(runnerSql(`select count(*) from juntia_data.essential_expense_declarations where author_user_id='${sara.id}'`))).toBe(0);
});
// 012 · T015 (ADR-025): las cuatro tablas de Proyecciones y escenarios tampoco admiten escrituras directas con un JWT real,
// por ningún esquema: solo las cuatro funciones de escritura las tocan.
it("[V2] 012: las cuatro tablas de Proyecciones rechazan escrituras directas", async () => {
  const { apiUrl, publishableKey } = runnerEnv();
  const tables = ["projection_base_assumptions", "projection_asset_payment_marks", "projection_scenarios", "projection_adjustments"];
  for (const table of tables) {
    for (const schema of ["public", "juntia_data"]) {
      for (const method of ["POST", "PATCH", "DELETE"]) {
        const response = await fetch(`${apiUrl}/rest/v1/${table}?id=eq.${randomUUID()}`, { method,
          headers: { apikey: publishableKey, Authorization: `Bearer ${sara.token}`, "Content-Type": "application/json", "Content-Profile": schema, "Accept-Profile": schema },
          ...(method === "DELETE" ? {} : { body: "{}" }) });
        expect(response.ok, `${method} ${schema}.${table}`).toBe(false);
        expect(["PGRST205", "PGRST106", "42501"], `${method} ${schema}.${table}`).toContain((await response.json()).code);
      }
    }
  }
  expect(Number(runnerSql(`select (select count(*) from juntia_data.projection_scenarios where created_by='${sara.id}')
    +(select count(*) from juntia_data.projection_base_assumptions where author_user_id='${sara.id}')`))).toBe(0);
});
