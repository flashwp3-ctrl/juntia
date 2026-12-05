// 007 PR A2a · F147-2 (revisión del PR #147) — capa: unidad (Vitest, proyecto components). Lo que llega a la RPC, no lo que
// arma la hoja: la Server Action normaliza la versión de la sucesora de «Cambiar frecuencia» igual que al crear. Sin
// porcentajes, `split_percents` no viaja (un null de JSON falla con 22023 en create_recurring_rule); cualquier otro valor viaja
// tal cual y lo valida la base. Se simula la frontera de planning.ts para leer los argumentos reales de la RPC. Datos ficticios.
import { beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.hoisted(() => ({ calls: [] as { name: string; args: Record<string, unknown> }[] }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn(async () => ({})) }));
vi.mock("@/lib/db/planning", async (original) => ({
  ...(await original<object>()),
  planningWrite: vi.fn(async (_client: unknown, name: string, args: Record<string, unknown>) => {
    rpc.calls.push({ name, args });
    return { rule_id: RULE, disposition: "ended", new_rule_id: NEW, past_pending_count: 0, version: 2 };
  }),
}));

const RULE = "11111111-1111-4111-8111-111111111111";
const NEW = "22222222-2222-4222-8222-222222222222";
const KEY = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const SARA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const TOMAS = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const { changeFrequencyAction } = await import("./actions");

const version = (over: Record<string, unknown>) => ({
  name: "Internet", amount_kind: "fixed", amount_minor: "9000000", amount_min_minor: null, amount_max_minor: null, income_type: null, certainty: null,
  condition_text: null, category_id: "services", payer_user_id: TOMAS, split_mode: "equal", parts: { [SARA]: "4500000", [TOMAS]: "4500000" },
  responsible_user_id: SARA, funding_mode: null, ...over,
});
const input = (v: Record<string, unknown>, allowNoSuccessor = false) => ({
  idempotencyKey: KEY, ruleId: RULE, expectedVersion: 3, expected: [{ position: 4, planned_date: "2026-12-12", version_no: 1 }], allowNoSuccessor,
  newRule: { unit: "week", interval: 1, start_date: "2026-12-07", day: { weekday: 1 }, end_date: null, occurrence_count: null, version: v },
});
const sent = () => rpc.calls.at(-1)!;

describe("changeFrequencyAction: los argumentos reales de change_recurring_frequency", () => {
  beforeEach(() => { rpc.calls.length = 0; });

  it("a partes iguales, con `split_percents: null` desde el navegador: la clave no llega a p_new_rule.version", async () => {
    const outcome = await changeFrequencyAction(input(version({ split_percents: null })));
    expect(outcome).toEqual({ status: "ok", value: { disposition: "ended", newRuleId: NEW, pastPendingCount: 0 } });
    expect(sent().name).toBe("change_recurring_frequency");
    const v = (sent().args.p_new_rule as { version: Record<string, unknown> }).version;
    expect("split_percents" in v).toBe(false);
    // El resto de la versión viaja intacta, con los demás nulos (la base los lee como ausentes donde corresponde).
    expect(v).toMatchObject({ split_mode: "equal", payer_user_id: TOMAS, responsible_user_id: SARA, funding_mode: null, parts: { [SARA]: "4500000" } });
    expect(sent().args).toMatchObject({ p_idempotency_key: KEY, p_rule_id: RULE, p_expected_version: 3, p_allow_no_successor: false,
      p_expected_cancellations: [{ position: 4, planned_date: "2026-12-12", version_no: 1 }] });
  });

  it("por porcentaje: los porcentajes viajan tal cual", async () => {
    await changeFrequencyAction(input(version({ split_mode: "percent", split_percents: [60, 40] })));
    expect((sent().args.p_new_rule as { version: Record<string, unknown> }).version.split_percents).toEqual([60, 40]);
  });

  it("no limpia valores inválidos: un `split_percents` que no es un null exacto llega a la base, que lo rechaza (JT407)", async () => {
    for (const bad of ["60,40", [150], {}]) {
      await changeFrequencyAction(input(version({ split_mode: "percent", split_percents: bad })));
      expect((sent().args.p_new_rule as { version: Record<string, unknown> }).version.split_percents).toEqual(bad);
    }
  });

  it("«Finalizar sin regla nueva» viaja como p_allow_no_successor = true", async () => {
    await changeFrequencyAction(input(version({ split_percents: null }), true));
    expect(sent().args.p_allow_no_successor).toBe(true);
  });

  it("una carga sin la forma esperada no llega a la RPC", async () => {
    expect(await changeFrequencyAction({ ...input(version({})), allowNoSuccessor: "sí" })).toEqual({ status: "rejected", error: "invalid" });
    expect(rpc.calls).toHaveLength(0);
  });
});
