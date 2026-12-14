// 011 PR B · F178-02 de punta a punta (T024, T026; R7). Lo que hace el cliente de Flujo: una clave por intención y, tras un
// resultado desconocido, el mismo envío (misma clave, misma carga) a la misma Server Action. Aquí la acción real
// (src/features/cash-flow/actions.ts) llama al adaptador real con el cliente de la sesión de la prueba contra la base; la
// primera respuesta de la RPC se pierde (se ejecuta y luego falla como un corte de red). La acción responde «desconocido»
// sin inventar nada, `checkCashFlowWriteAction` encuentra la escritura por la clave, y el reintento con la misma carga
// devuelve el resultado sin escribir dos veces. La clave no la cambia la acción. Todo ficticio.
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const requestClient = vi.hoisted(() => ({ current: null as unknown }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => requestClient.current }));
import { createNetWorthItem } from "../../src/lib/db/net-worth";
import { rpc, setupCoupleFixtures } from "./support/couple";
import { runnerSql } from "./support/sql";

const CASE_TIMEOUT = 120_000;
const fixtures = setupCoupleFixtures();
const minor = (pesos: bigint) => pesos * 100n;
const today = () => runnerSql(`select (now() at time zone 'America/Bogota')::date::text`);

/** Un cliente cuya primera llamada a `name` se ejecuta de verdad y luego falla como un corte de red. */
function losingFirstResponse(client: SupabaseClient, name: string): SupabaseClient {
  let lost = false;
  return new Proxy(client, {
    get(target, property, receiver) {
      if (property === "rpc") {
        return (fn: string, args: Record<string, unknown>) => {
          const call = target.rpc(fn, args);
          if (fn !== name || lost) return call;
          lost = true;
          return Promise.resolve(call).then(() => { throw new TypeError("fetch failed"); });
        };
      }
      const value: unknown = Reflect.get(target, property, receiver);
      return typeof value === "function" ? (value as (...a: unknown[]) => unknown).bind(target) : value;
    },
  });
}

describe("011 PR B · F178-02 por la Server Action (cliente → acción → adaptador → RPC)", () => {
  it("declarar el gasto esencial con la respuesta perdida: «desconocido», la clave lo encuentra y el reintento no duplica", async () => {
    const { sara } = await fixtures.accounts();
    const { declareEssentialAction, checkCashFlowWriteAction } = await import("../../src/features/cash-flow/actions");
    const payload = { idempotencyKey: randomUUID(), context: "me" as const, amount: "1800000", expectedCurrentId: null };

    requestClient.current = losingFirstResponse(sara.client, "declare_essential_expense");
    expect(await declareEssentialAction(payload)).toEqual({ status: "unknown" });
    const written = runnerSql(`select id from juntia_data.essential_expense_declarations where owner_user_id='${sara.id}'`);
    expect(written).toMatch(/^[0-9a-f-]{36}$/);

    requestClient.current = sara.client;
    expect(await checkCashFlowWriteAction({ action: "declare_essential_expense", idempotencyKey: payload.idempotencyKey }))
      .toEqual({ state: "completed", value: { kind: "essential", declarationId: written } });
    // «Reintentar»: la misma carga, con la misma clave, aunque la vigente que se vio (null) ya no es la vigente.
    expect(await declareEssentialAction(payload)).toEqual({ status: "ok", value: { kind: "essential", declarationId: written } });
    expect(runnerSql(`select count(*) from juntia_data.essential_expense_declarations where owner_user_id='${sara.id}'`)).toBe("1");
    expect(runnerSql(`select amount_minor::text from juntia_data.essential_expense_declarations where id='${written}'`)).toBe(minor(1_800_000n).toString());
  }, CASE_TIMEOUT);

  it("vincular una meta con la respuesta perdida: «Comprobar estado» lo encuentra y el reintento con la versión vista al abrir (null) devuelve el mismo vínculo", async () => {
    const { sara } = await fixtures.accounts();
    const { linkGoalAction, checkCashFlowWriteAction } = await import("../../src/features/cash-flow/actions");
    const goalId = ((await rpc(sara.client, "create_goal", { p_idempotency_key: randomUUID(), p_context: "me", p_name: "Viaje", p_goal_type: "other",
      p_target_minor: minor(5_000_000n).toString(), p_target_month: null })) as { id: string }).id;
    const item = await createNetWorthItem(sara.client, {
      idempotencyKey: randomUUID(), context: "me", itemClass: "account", itemType: "savings", name: "Ahorros", availability: "on_demand",
      maturityDate: null, firstSnapshot: { amountMinor: minor(3_000_000n), asOfDate: today() },
    });
    const payload = { idempotencyKey: randomUUID(), goalId, itemId: item.itemId, expectedVersion: null };

    requestClient.current = losingFirstResponse(sara.client, "link_goal_to_account");
    expect(await linkGoalAction(payload)).toEqual({ status: "unknown" });
    requestClient.current = sara.client;
    // «Comprobar estado» (B4 de la pre-revisión del #193): la clave encuentra el vínculo escrito.
    expect(await checkCashFlowWriteAction({ action: "link_goal_to_account", idempotencyKey: payload.idempotencyKey }))
      .toEqual({ state: "completed", value: { kind: "link", goalId, itemId: item.itemId, version: 1 } });
    expect(await linkGoalAction(payload)).toEqual({ status: "ok", value: { kind: "link", goalId, itemId: item.itemId, version: 1 } });
    expect(runnerSql(`select version from juntia_data.goal_account_links where goal_id='${goalId}'`)).toBe("1");
  }, CASE_TIMEOUT);

  it("una clave nueva con la vigente vieja es un conflicto (JT905), no una segunda declaración", async () => {
    const { sara } = await fixtures.accounts();
    const { declareEssentialAction } = await import("../../src/features/cash-flow/actions");
    requestClient.current = sara.client;
    const first = await declareEssentialAction({ idempotencyKey: randomUUID(), context: "me", amount: "1500000", expectedCurrentId: null });
    expect(first.status).toBe("ok");
    const stale = await declareEssentialAction({ idempotencyKey: randomUUID(), context: "me", amount: "1600000", expectedCurrentId: null });
    expect(stale).toMatchObject({ status: "rejected", error: "cashFlowEssentialConflict" });
    expect(runnerSql(`select count(*) from juntia_data.essential_expense_declarations where owner_user_id='${sara.id}'`)).toBe("1");
  }, CASE_TIMEOUT);
});
