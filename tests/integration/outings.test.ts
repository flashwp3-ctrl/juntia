// 006 · T012–T015 · Integración de Planes contra la base (research R8, R18; contracts/dataset.md D-1 y D-3; ADR-015 V4 y V8).
// En rojo hasta T030–T032. Importes en unidades menores (pesos × 100). Cifras hipotéticas.
import { randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
// F130-15: el cargador completo del detalle (loadOutingDetailPage) con el cliente de la sesión de la prueba.
const requestClient = vi.hoisted(() => ({ current: null as unknown }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => requestClient.current }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
import { expense, rpc, setupCoupleFixtures, type Account } from "./support/couple";
import { runnerSql } from "./support/sql";
import { seedGoal, fundedArgs, type PlanningPair } from "./support/planning";
import { planFigures } from "../../src/domain/outings/figures";
import { D3, D3_A } from "../fixtures/outings/dataset";

const fixtures = setupCoupleFixtures(2);
const minor = (pesos: bigint) => (pesos * 100n).toString();

/** Lee como una persona, con su JWT y RLS, en una sola sentencia. */
function readAs(viewer: string, sql: string) {
  return runnerSql(`begin; set local role authenticated; set local "request.jwt.claims"='{"sub":"${viewer}","role":"authenticated"}';
    ${sql}; rollback;`);
}
async function outing(who: Account, scope: "me" | "couple", name = "Cartagena") {
  return rpc(who.client, "create_outing", { p_idempotency_key: randomUUID(), p_scope: scope, p_name: name, p_starts_on: null, p_ends_on: null,
    p_budget: null, p_outing_type: null }) as Promise<{ id: string; version: number }>;
}
const countTx = (pair: PlanningPair) => Number(runnerSql(`select count(*) from juntia_data.transactions where created_by in('${pair.sara.id}','${pair.tomas.id}')`));
const countIdem = (actor: string) => Number(runnerSql(`select count(*) from juntia_data.idempotency_records where actor_user_id='${actor}'`));

/**
 * Métricas canónicas de una pareja, sin ids, para comparar escenarios: total del grupo y desglose (Inicio · Nosotros),
 * pagado, parte y neto de cada persona (Balance), consumo propio (Yo), las métricas de DEC-G04 de cada contexto y las
 * asignaciones guardadas. Si el plan cambia alguna, la prueba lo ve.
 */
function canonical(pair: PlanningPair) {
  const as = (who: Account, sql: string) => readAs(who.id, `select coalesce((${sql})::text,'null')`);
  const roles = { [pair.sara.id]: "sara", [pair.tomas.id]: "tomas" } as Record<string, string>;
  const byRole = (json: string) => JSON.parse(json.replace(new RegExp(Object.keys(roles).join("|"), "g"), (m) => roles[m]));
  return {
    couple: JSON.parse(as(pair.sara, `select jsonb_agg(to_jsonb(s) order by month) from public.couple_month_summary s`)),
    balance: byRole(as(pair.sara, `select jsonb_object_agg(user_id,jsonb_build_object('paid',paid_minor,'share',share_minor,'net',net_minor)) from public.couple_balance`)),
    meSara: JSON.parse(as(pair.sara, `select jsonb_agg(to_jsonb(m) order by month) from public.me_month_summary m`)),
    meTomas: JSON.parse(as(pair.tomas, `select jsonb_agg(to_jsonb(m) order by month) from public.me_month_summary m`)),
    metricsSara: JSON.parse(as(pair.sara, `select jsonb_agg(to_jsonb(m) order by m.context,m.month) from public.metric_months m`)),
    metricsTomas: JSON.parse(as(pair.tomas, `select jsonb_agg(to_jsonb(m) order by m.context,m.month) from public.metric_months m`)),
    allocations: byRole(runnerSql(`select coalesce(jsonb_agg(jsonb_build_object('user',a.user_id,'amount',a.amount_minor::text)),'[]')::text
      from juntia_data.transaction_allocations a join juntia_data.transactions t on t.id=a.transaction_id where t.group_id='${pair.groupId}'`))
      // Orden por rol DESPUÉS de traducir los ids: los UUID de cada pareja son aleatorios y no sirven para ordenar.
      .sort((x: { amount: string; user: string }, y: { amount: string; user: string }) => (BigInt(x.amount) === BigInt(y.amount) ? x.user.localeCompare(y.user) : BigInt(x.amount) < BigInt(y.amount) ? -1 : 1)),
  };
}

describe("T012 · Anotar con plan: idempotencia del conjunto (research R8; F125-1)", { timeout: 120_000 }, () => {
  const variants = {
    privado: (p: PlanningPair, plan: string, key = randomUUID()) => ({ name: "create_transaction_in_outing", who: p.sara, args: {
      p_idempotency_key: key, p_type: "expense", p_amount_minor: minor(40_000n), p_category_id: "restaurants", p_transaction_date: "2026-12-06",
      p_description: null, p_outing_id: plan } }),
    compartido: (p: PlanningPair, plan: string, key = randomUUID()) => ({ name: "create_shared_expense_in_outing", who: p.sara,
      args: { ...expense(p, { p_idempotency_key: key, p_amount_minor: minor(180_000n), p_parts: { [p.sara.id]: minor(90_000n), [p.tomas.id]: minor(90_000n) } }), p_outing_id: plan } }),
    "con meta": (p: PlanningPair, plan: string, key = randomUUID(), goal = seedGoal(p).id) => ({ name: "create_expense_with_goal_in_outing", who: p.sara,
      args: { ...fundedArgs(p, goal, { p_idempotency_key: key }), p_outing_id: plan } }),
  } as const;
  for (const [label, build] of Object.entries(variants)) {
    it(`${label}: repetición idéntica, misma clave con otro plan, respuesta perdida, fallo de la etiqueta y concurrencia`, async () => {
      const p = await fixtures.couple();
      const plan = (await outing(p.sara, label === "privado" ? "me" : "couple")).id;
      const other = (await outing(p.sara, label === "privado" ? "me" : "couple", "Otro")).id;
      const key = randomUUID();
      const call = build(p, plan, key);
      // Repetición idéntica: un solo gasto y una sola etiqueta.
      const first = await rpc(call.who.client, call.name, call.args);
      const before = countTx(p);
      // Respuesta perdida después del commit: el reintento devuelve el resultado completo guardado.
      expect(await rpc(call.who.client, call.name, call.args)).toEqual(first);
      expect(countTx(p)).toBe(before);
      expect(first.outing).toMatchObject({ id: plan });
      expect(Number(runnerSql(`select count(*) from juntia_data.outing_transactions where transaction_id='${first.id}'`))).toBe(1);
      // Misma clave con otro plan: idempotencyKeyReused, sin escribir.
      await expect(rpc(call.who.client, call.name, { ...call.args, p_outing_id: other })).rejects.toMatchObject({ code: "JT008" });
      expect(countTx(p)).toBe(before);
      // Fallo de la etiqueta después de crear el gasto (plan cerrado): no queda ni el gasto ni ningún registro.
      await rpc(p.sara.client, "close_outing", { p_idempotency_key: randomUUID(), p_outing_id: other, p_expected_version: 1 });
      const idem = countIdem(p.sara.id);
      const failing = build(p, other);
      await expect(rpc(failing.who.client, failing.name, failing.args)).rejects.toMatchObject({ message: "outingClosed" });
      expect(countTx(p)).toBe(before);
      expect(countIdem(p.sara.id)).toBe(idem);
      // Dos envíos concurrentes con la misma clave: el segundo devuelve el resultado del primero.
      const twin = build(p, plan);
      const [a, b] = await Promise.all([rpc(twin.who.client, twin.name, twin.args), rpc(twin.who.client, twin.name, twin.args)]);
      expect(a).toEqual(b);
      expect(countTx(p)).toBe(before + 1);
      // F128-7 · misma clave y mismo plan con OTRO importe: idempotencyKeyReused, sin escribir.
      await expect(rpc(call.who.client, call.name, { ...call.args, p_amount_minor: (BigInt(call.args.p_amount_minor as string) + 10_000n).toString() }))
        .rejects.toMatchObject({ code: "JT008" });
      expect(countTx(p)).toBe(before + 1);
      // F128-7 · la asociación falla por incompatibilidad (un ingreso, o un compartido en un plan privado): se revierte todo,
      // y con meta también el ledger, las confirmaciones, el saldo de la meta y la auditoría.
      const mine = (await outing(p.sara, "me", "Privado de Sara")).id;
      const wrong = label === "privado" ? { ...build(p, plan), args: { ...build(p, plan).args, p_type: "income", p_category_id: "income" } } : build(p, mine);
      const goalId = (wrong.args as { p_goal_id?: string }).p_goal_id;
      const state = () => runnerSql(`select jsonb_build_object(
        'tx',(select count(*) from juntia_data.transactions where created_by in('${p.sara.id}','${p.tomas.id}')),
        'idem',(select count(*) from juntia_data.idempotency_records where actor_user_id='${p.sara.id}'),
        'audit',(select count(*) from juntia_data.audit_events where actor_user_id='${p.sara.id}'),
        'ledger',(select count(*) from juntia_data.goal_ledger_entries where goal_id=${goalId ? `'${goalId}'` : "null"}),
        'confirmations',(select count(*) from juntia_data.goal_usage_confirmations where goal_id=${goalId ? `'${goalId}'` : "null"}),
        'balance',(select coalesce(sum(case when kind='contribution' then amount_minor when kind in('withdrawal','usage') then -amount_minor else 0 end),0)::text
          from juntia_data.goal_ledger_entries e where goal_id=${goalId ? `'${goalId}'` : "null"} and kind<>'void'
          and not exists(select 1 from juntia_data.goal_ledger_entries v where v.voids_entry_id=e.id)))::text`);
      const snapshot = state();
      await expect(rpc(wrong.who.client, wrong.name, wrong.args)).rejects.toMatchObject({ code: "JT306" });
      expect(state()).toBe(snapshot);
    });
  }
});

describe("T013 · Invariancia por etiqueta con D-1 (SC-001; FR-011; ADR-015 V4)", { timeout: 120_000 }, () => {
  it("Inicio, Balance, Yo, DEC-G04 y las asignaciones son idénticos con y sin etiquetas", async () => {
    const p = await fixtures.couple();
    const plan = (await outing(p.sara, "couple")).id;
    const rows: [Account, bigint, string, Record<string, bigint>, string][] = [
      [p.sara, 900_000n, "transport", { s: 450_000n, t: 450_000n }, "equal"], [p.tomas, 800_000n, "other", { s: 400_000n, t: 400_000n }, "equal"],
      [p.sara, 180_000n, "restaurants", { s: 90_000n, t: 90_000n }, "equal"], [p.tomas, 220_000n, "restaurants", { s: 110_000n, t: 110_000n }, "equal"],
      [p.sara, 200_000n, "entertainment", { s: 140_000n, t: 60_000n }, "amount"], [p.tomas, 100_000n, "market", { s: 40_000n, t: 60_000n }, "amount"],
    ];
    const ids: string[] = [];
    for (const [who, amount, category, parts, mode] of rows) {
      ids.push((await rpc(who.client, "create_shared_expense", expense(p, { p_amount_minor: minor(amount), p_category_id: category, p_transaction_date: "2026-12-06",
        p_payer_user_id: who.id, p_split_mode: mode, p_parts: { [p.sara.id]: minor(parts.s), [p.tomas.id]: minor(parts.t) } }))).id);
    }
    const p1 = await rpc(p.sara.client, "create_transaction", { p_idempotency_key: randomUUID(), p_type: "expense", p_amount_minor: minor(150_000n),
      p_category_id: "shopping", p_transaction_date: "2026-12-07", p_description: null });
    const before = canonical(p);
    await rpc(p.sara.client, "tag_expenses", { p_idempotency_key: randomUUID(), p_outing_id: plan, p_transaction_ids: [...ids, p1.id] });
    expect(canonical(p)).toEqual(before);
    expect(Number(runnerSql(`select sum(amount_minor) from juntia_data.transactions where id in(${ids.map((i) => `'${i}'`).join(",")})`))).toBe(240_000_000);
  });
});

describe("T014 · Matriz de Q24 (D-3; FR-033, FR-080; ADR-015 V8)", { timeout: 180_000 }, () => {
  /** Un gasto compartido de A = 400.000 pagado por Sara, 50/50, en el plan (o sin él), con la meta compartida «Regalos». */
  async function scenario(p: PlanningPair, tagged: boolean) {
    const goal = seedGoal(p, false, minor(500_000n), minor(500_000n)).id;
    runnerSql(`update juntia_data.savings_goals set name='Regalos' where id='${goal}'`);
    const plan = (await outing(p.sara, "couple", tagged ? "Boda" : "Sin etiqueta")).id;
    return { goal, plan };
  }
  /** Las cifras del plan según el dominio, y las sumas de la SQL de outing_detail. */
  function planRead(viewer: string, plan: string) {
    const detail = JSON.parse(readAs(viewer, `select public.outing_detail('${plan}')::text`));
    return { detail, figures: planFigures(detail) };
  }
  const operations = {
    "uso parcial de fondos propios": { own: 150_000n, requested: 0n, then: [] as string[] },
    "solicitud pendiente sin fondos propios": { own: 0n, requested: 150_000n, then: [] },
    "solicitud pendiente con 100.000 propios": { own: 100_000n, requested: 150_000n, then: [] },
    "solicitud aprobada (dos asientos vivos)": { own: 100_000n, requested: 150_000n, then: ["approve"] },
    "solicitud rechazada o cancelada": { own: 100_000n, requested: 150_000n, then: ["reject"] },
    "quitar el uso desde un solo uso": { own: 150_000n, requested: 0n, then: ["remove"] },
    "quitar el uso desde la aprobada": { own: 100_000n, requested: 150_000n, then: ["approve", "remove"] },
    "anular el gasto desde la aprobada": { own: 100_000n, requested: 150_000n, then: ["approve", "void"] },
    "editar el gasto con un uso vivo": { own: 150_000n, requested: 0n, then: ["edit"] },
  } as const;
  for (const row of D3) {
    it(row.name, async () => {
      const op = operations[row.name];
      const tagged = await fixtures.couple();
      const twin = await fixtures.couple();
      const results: ReturnType<typeof canonical>[][] = [[], []];
      for (const [index, p] of [tagged, twin].entries()) {
        const s = await scenario(p, index === 0);
        const args = { ...fundedArgs(p, s.goal, { p_amount_minor: minor(D3_A), p_payer_user_id: p.sara.id, p_category_id: "shopping",
          p_parts: { [p.sara.id]: minor(D3_A / 2n), [p.tomas.id]: minor(D3_A / 2n) }, p_own_minor: minor(op.own), p_requested_minor: minor(op.requested) }) };
        const tx = index === 0 ? await rpc(p.sara.client, "create_expense_with_goal_in_outing", { ...args, p_outing_id: s.plan })
          : await rpc(p.sara.client, "create_expense_with_goal", args);
        results[index].push(canonical(p));
        let version = 1;
        for (const step of op.then) {
          const request = runnerSql(`select coalesce((select id::text from juntia_data.goal_usage_confirmations where transaction_id='${tx.id}' and status='pending'),'')`);
          if (step === "approve") await rpc(p.tomas.client, "approve_usage_request", { p_idempotency_key: randomUUID(), p_request_id: request, p_expected_version: 1 });
          if (step === "reject") await rpc(p.tomas.client, "reject_usage_request", { p_idempotency_key: randomUUID(), p_request_id: request, p_expected_version: 1 });
          if (step === "remove") version = (await rpc(p.sara.client, "remove_goal_usage", { p_idempotency_key: randomUUID(), p_transaction_id: tx.id, p_expected_version: version })).version ?? version + 1;
          if (step === "void") await rpc(p.sara.client, "void_shared_expense", { p_idempotency_key: randomUUID(), p_transaction_id: tx.id, p_expected_version: version, p_reason: "delete" });
          if (step === "edit") await rpc(p.sara.client, "update_shared_expense", { p_idempotency_key: randomUUID(), p_transaction_id: tx.id, p_expected_version: version,
            p_amount_minor: minor(D3_A + 100_000n), p_category_id: "shopping", p_transaction_date: "2026-11-03", p_description: null, p_payer_user_id: p.sara.id,
            p_split_mode: "equal", p_split_percents: null, p_parts: { [p.sara.id]: minor((D3_A + 100_000n) / 2n), [p.tomas.id]: minor((D3_A + 100_000n) / 2n) } });
          results[index].push(canonical(p));
        }
        if (index === 0 && row.goalLine !== null && op.then.at(-1) !== "edit") {
          const { detail, figures } = planRead(p.sara.id, s.plan);
          expect(BigInt(detail.total_minor)).toBe(D3_A * 100n);
          expect(figures.goalLines[0]?.amountMinor).toBe(row.goalLine * 100n);
          expect(figures.paid[p.sara.id]).toBe(row.paidSara! * 100n);
          expect([figures.share[p.sara.id], figures.share[p.tomas.id]]).toEqual(row.share!.map((v) => v * 100n));
        }
        if (index === 0 && op.then.at(-1) === "void") {
          const { detail } = planRead(p.sara.id, s.plan);
          expect(BigInt(detail.total_minor)).toBe(0n);
          expect(detail.payer_inputs).toEqual([]);
        }
        if (index === 0 && row.goalLine === null && op.then.at(-1) !== "void") {
          const { figures } = planRead(p.sara.id, s.plan);
          expect(figures.goalLines).toEqual([]);
          expect(figures.paid[p.sara.id]).toBe(row.paidSara! * 100n);
        }
      }
      // Invariancia por etiqueta y transición de financiación: el mismo escenario, con y sin plan, da las mismas
      // métricas canónicas en cada paso, y por tanto los mismos cambios entre pasos.
      expect(results[0]).toEqual(results[1]);
    });
  }
});

describe("T015 · Compatibilidad de despliegue (research R18; F125-11)", { timeout: 60_000 }, () => {
  it("el adaptador de main sigue leyendo Mover a Pareja y su Deshacer: los campos nuevos son aditivos", async () => {
    const p = await fixtures.couple();
    const own = await rpc(p.sara.client, "create_transaction", { p_idempotency_key: randomUUID(), p_type: "expense", p_amount_minor: minor(20_000n),
      p_category_id: "market", p_transaction_date: "2026-12-06", p_description: null });
    const moved = await rpc(p.sara.client, "reclassify_to_shared", { p_idempotency_key: randomUUID(), p_transaction_id: own.id, p_expected_version: 1,
      p_split_mode: "equal", p_split_percents: null, p_parts: { [p.sara.id]: minor(10_000n), [p.tomas.id]: minor(10_000n) } });
    // Lo que lee el adaptador de main (src/lib/db/reclassify.ts): estas claves conservan su forma.
    expect(moved).toMatchObject({ voided_private_id: own.id, shared: { id: expect.any(String) } });
    const undone = await rpc(p.sara.client, "undo_reclassify_to_shared", { p_idempotency_key: randomUUID(), p_shared_transaction_id: moved.shared.id,
      p_expected_version: 1 });
    expect(undone).toMatchObject({ restored_private_id: expect.any(String) });
  });
});

describe("006 PR B · adaptadores de alta con plan (src/lib/db; research R8)", { timeout: 60_000 }, () => {
  it("con outingId, el alta va por la función compuesta y queda en el plan; sin él, por la de P0, sin plan", async () => {
    const { createTransaction } = await import("../../src/lib/db/transactions");
    const { createSharedExpense } = await import("../../src/lib/db/shared-expenses");
    const { moneyFromPesos } = await import("../../src/domain/money");
    const p = await fixtures.couple();
    const plan = (await outing(p.sara, "couple")).id;
    const draft = { type: "expense" as const, amount: moneyFromPesos(30_000n), categoryId: "market" as const, transactionDate: "2026-12-06", description: null };
    const tagged = await createTransaction(p.sara.client, { ...draft, idempotencyKey: randomUUID(), outingId: plan });
    const loose = await createTransaction(p.sara.client, { ...draft, idempotencyKey: randomUUID() });
    const shared = await createSharedExpense(p.sara.client, { idempotencyKey: randomUUID(), amount: moneyFromPesos(40_000n), categoryId: "restaurants",
      transactionDate: "2026-12-06", description: null, payerUserId: p.sara.id, splitMode: "equal", splitPercents: null,
      allocations: [{ userId: p.sara.id, amount: moneyFromPesos(20_000n) }, { userId: p.tomas.id, amount: moneyFromPesos(20_000n) }], outingId: plan });
    const planOf = (id: string) => runnerSql(`select coalesce((select outing_id::text from juntia_data.outing_transactions where transaction_id='${id}'),'')`);
    expect(planOf(tagged.id)).toBe(plan);
    expect(planOf(shared.id)).toBe(plan);
    expect(planOf(loose.id)).toBe("");
  });
});

describe("006 PR B · «Añadir gastos»: JT305 llega con los ids que cambiaron (06·4; contracts/db-api.md)", { timeout: 60_000 }, () => {
  it("con un gasto ya en otro plan, tagExpenses no aplica ninguno y el error trae su id", async () => {
    const { createTransaction } = await import("../../src/lib/db/transactions");
    const { tagExpenses } = await import("../../src/lib/db/outings");
    const { mapDbError } = await import("../../src/lib/db/errors");
    const { moneyFromPesos } = await import("../../src/domain/money");
    const p = await fixtures.couple();
    const [first, other] = [(await outing(p.sara, "me", "Finca")).id, (await outing(p.sara, "me", "Pueblo")).id];
    const draft = { type: "expense" as const, amount: moneyFromPesos(30_000n), categoryId: "market" as const, transactionDate: "2026-12-06", description: null };
    const free = await createTransaction(p.sara.client, { ...draft, idempotencyKey: randomUUID() });
    const taken = await createTransaction(p.sara.client, { ...draft, idempotencyKey: randomUUID(), outingId: other });
    const error = await tagExpenses(p.sara.client, { idempotencyKey: randomUUID(), outingId: first, transactionIds: [free.id, taken.id] }).then(() => null, (e: unknown) => mapDbError(e));
    expect(error).toMatchObject({ kind: "outingSelectionChanged", detail: { transactionIds: [taken.id] } });
    expect(runnerSql(`select count(*) from juntia_data.outing_transactions where outing_id='${first}'`)).toBe("0");
  });
});

describe("006 PR B · F130-1 · respuesta perdida de un alta con plan: «Comprobar estado» y el reintento", { timeout: 90_000 }, () => {
  it("compartido y con meta: la intención consta como «…_in_outing», el reintento devuelve el mismo gasto y hay exactamente uno", async () => {
    const { createSharedExpense } = await import("../../src/lib/db/shared-expenses");
    const { createExpenseWithGoal } = await import("../../src/lib/db/goal-usage");
    const { writeStatus } = await import("../../src/lib/db/write-status");
    const { moneyFromPesos } = await import("../../src/domain/money");
    const p = await fixtures.couple();
    const plan = (await outing(p.sara, "couple")).id;
    const half = [{ userId: p.sara.id, amount: moneyFromPesos(20_000n) }, { userId: p.tomas.id, amount: moneyFromPesos(20_000n) }];
    const sharedInput = { idempotencyKey: randomUUID(), amount: moneyFromPesos(40_000n), categoryId: "restaurants" as const, transactionDate: "2026-12-06",
      description: "Respuesta perdida", payerUserId: p.sara.id, splitMode: "equal" as const, splitPercents: null, allocations: half, outingId: plan };
    // La escritura llega y se confirma; el navegador no ve la respuesta.
    const first = await createSharedExpense(p.sara.client, sharedInput);
    expect((await writeStatus(p.sara.client, "create_shared_expense_in_outing", sharedInput.idempotencyKey)).state).toBe("completed");
    // La acción sin plan no la encuentra: el defecto de F130-1.
    expect((await writeStatus(p.sara.client, "create_shared_expense", sharedInput.idempotencyKey)).state).toBe("not_found");
    const again = await createSharedExpense(p.sara.client, sharedInput);
    expect(again.id).toBe(first.id);
    expect(runnerSql(`select count(*) from juntia_data.transactions where description='Respuesta perdida' and created_by='${p.sara.id}'`)).toBe("1");

    const goal = seedGoal(p, false).id;
    const goalInput = { context: "us" as const, idempotencyKey: randomUUID(), amount: moneyFromPesos(30_000n), categoryId: "transport" as const, transactionDate: "2026-12-06",
      description: "Respuesta perdida con meta", payerUserId: p.sara.id, splitMode: "equal" as const, splitPercents: null,
      allocations: [{ userId: p.sara.id, amount: moneyFromPesos(15_000n) }, { userId: p.tomas.id, amount: moneyFromPesos(15_000n) }],
      goalId: goal, own: moneyFromPesos(10_000n), requested: moneyFromPesos(0n), outingId: plan };
    const funded = await createExpenseWithGoal(p.sara.client, goalInput);
    const status = await writeStatus(p.sara.client, "create_expense_with_goal_in_outing", goalInput.idempotencyKey);
    expect(status.state).toBe("completed");
    expect((status as { result: { id: string } }).result.id).toBe(funded.id);
    expect((await writeStatus(p.sara.client, "create_expense_with_goal", goalInput.idempotencyKey)).state).toBe("not_found");
    expect((await createExpenseWithGoal(p.sara.client, goalInput)).id).toBe(funded.id);
    expect(runnerSql(`select count(*) from juntia_data.transactions where description='Respuesta perdida con meta' and created_by='${p.sara.id}'`)).toBe("1");
  });
});

describe("006 PR B · F130-5 · los planes de Anotar, Editar y Mover a Pareja, filtrados en el servidor (3 cuentas)", { timeout: 90_000 }, () => {
  it("en Yo solo los personales propios; en Nosotros solo los de la pareja; nada de otra cuenta; según la finalidad del gasto", async () => {
    const { activePickerPlans, expensePlan } = await import("../../src/features/outings/picker-load");
    const { createTransaction } = await import("../../src/lib/db/transactions");
    const { moneyFromPesos } = await import("../../src/domain/money");
    const p = await fixtures.couple();
    const other = (await fixtures.couple()).sara; // tercera cuenta, de otra pareja
    const ours = (await outing(p.sara, "couple", "Cartagena")).id;
    const saraOwn = (await outing(p.sara, "me", "Ir al pueblo")).id;
    const tomasOwn = (await outing(p.tomas, "me", "Bicicleta")).id;
    const foreign = (await outing(other, "me", "Plan ajeno")).id;
    const ids = (plans: { id: string }[]) => plans.map((plan) => plan.id).sort();
    expect(ids(await activePickerPlans(p.sara.client, "me"))).toEqual([saraOwn]);
    expect(ids(await activePickerPlans(p.sara.client, "us"))).toEqual([ours]);
    expect(ids(await activePickerPlans(p.tomas.client, "me"))).toEqual([tomasOwn]);
    expect(ids(await activePickerPlans(p.tomas.client, "us"))).toEqual([ours]);
    expect(ids(await activePickerPlans(other.client, "me"))).toEqual([foreign]);
    expect(await activePickerPlans(other.client, "us")).toEqual([]);
    const draft = { type: "expense" as const, amount: moneyFromPesos(30_000n), categoryId: "market" as const, transactionDate: "2026-12-06", description: null };
    const tx = await createTransaction(p.sara.client, { ...draft, idempotencyKey: randomUUID(), outingId: saraOwn });
    const privateField = await expensePlan(p.sara.client, tx.id, "private");
    expect(privateField.current?.id).toBe(saraOwn);
    expect(ids(privateField.plans)).toEqual([ours, saraOwn].sort());
    expect(ids((await expensePlan(p.sara.client, tx.id, "shared")).plans)).toEqual([ours]);
    const move = await expensePlan(p.sara.client, tx.id, "move");
    expect(move.current?.id).toBe(saraOwn);
    expect(move.plans).toEqual([]);
    // La RLS, defensa adicional: el gasto de Sara no tiene plan visible para la otra cuenta.
    expect((await expensePlan(other.client, tx.id, "private")).current).toBeNull();
  });
});

describe("006 PR B · F130-13 y F130-15 · cientos de gastos compartidos en un plan", { timeout: 300_000 }, () => {
  it("con 250 compartidos, el plan los lista todos y sharedExpensesByIds los lee todos en lotes", async () => {
    const { outingExpenses } = await import("../../src/lib/db/outings");
    const { sharedExpensesByIds, SHARED_IDS_BATCH } = await import("../../src/lib/db/shared-expenses");
    const p = await fixtures.couple();
    const plan = (await outing(p.sara, "couple", "Cientos")).id;
    const total = 250;
    // Por SQL, como la siembra de datos largos: el gasto, su reparto y su etiqueta (la escritura no se prueba aquí).
    runnerSql(`begin;
      insert into juntia_data.transactions(id,type,created_by,group_id,payer_user_id,amount_minor,category_id,transaction_date,description,split_mode)
        select gen_random_uuid(),'expense','${p.sara.id}','${p.groupId}','${p.sara.id}',200000,'market','2026-12-06','Lote '||g,'equal' from generate_series(1,${total}) g;
      insert into juntia_data.transaction_allocations(transaction_id,user_id,amount_minor)
        select t.id,u.id,100000 from juntia_data.transactions t cross join (values('${p.sara.id}'::uuid),('${p.tomas.id}'::uuid)) u(id) where t.group_id='${p.groupId}' and t.description like 'Lote %';
      insert into juntia_data.outing_transactions(outing_id,transaction_id,tagged_by)
        select '${plan}',t.id,'${p.sara.id}' from juntia_data.transactions t where t.group_id='${p.groupId}' and t.description like 'Lote %';
      commit;`);
    const rows = await outingExpenses(p.sara.client, plan);
    expect(rows).toHaveLength(total);
    expect(total).toBeGreaterThan(SHARED_IDS_BATCH * 2);
    const shared = await sharedExpensesByIds(p.sara.client, rows.map((row) => row.id));
    expect(new Set(shared.map((row) => row.id))).toEqual(new Set(rows.map((row) => row.id)));
    // F130-15: el cargador completo del detalle (gastos por cursor, uso de metas y compartidos, los dos en lotes) los da
    // todos, como compartidos, sin error: en Nosotros y en Yo.
    const { loadOutingDetailPage } = await import("../../src/features/outings/load");
    requestClient.current = p.sara.client;
    for (const context of ["us", "me"] as const) {
      const loaded = await loadOutingDetailPage(plan, context, "/actividad/planes/x");
      expect(loaded.ok).toBe(true);
      const page = (loaded as unknown as { ok: true; value: { expenses: { shared: unknown; ownPrivate: boolean }[]; outing: { totalMinor: bigint } } }).value;
      expect(page.expenses).toHaveLength(total);
      expect(page.expenses.every((expense) => expense.shared !== null && !expense.ownPrivate)).toBe(true);
      expect(page.outing.totalMinor).toBe(BigInt(total) * 200000n);
    }
  });
});
