// 008 · T030 y T031 · Siembra del dataset de la Distribución mensual (contracts/dataset.md) en la base de pruebas. Las
// escrituras de la distribución van por los envoltorios public con el reloj real (las de `dayOffset` o `dayMonthStart`
// solo son posibles por los núcleos `…_at`, T034); los hechos de dinero, por las funciones de siempre, como cada persona.
// Las metas y sus fondos se preparan por SQL, como seedGoal (support/planning.ts): los fondos van fechados en M−3 para
// que no entren en ningún mes que se compare. Solo construye entradas: ningún esperado sale de aquí.
import { randomUUID } from "node:crypto";
import {
  minor, monthAt, toDbPayload,
  type FactChange, type FixtureFact, type FixtureGoal, type FixtureRule, type FixtureWrite, type GoalKey, type PersonKey, type RuleKey,
} from "../../fixtures/distribution/dataset";
import { rpc, type Account } from "./couple";
import { runnerSql } from "./sql";

export type Cast = { ana: Account; bruno: Account; carla?: Account; groupId: string | null };
const key = () => randomUUID();
const pad2 = (n: number) => String(n).padStart(2, "0");

/** El mes en curso de Bogotá ('YYYY-MM-01'): M0 de la integración. */
export const bogotaMonth = () => runnerSql(`select date_trunc('month',now() at time zone 'America/Bogota')::date::text;`);
export const bogotaToday = () => runnerSql(`select (now() at time zone 'America/Bogota')::date::text;`);

export function person(cast: Cast, who: PersonKey): Account {
  const a = cast[who];
  if (!a) throw new Error(`persona sin cuenta en este caso: ${who}`);
  return a;
}

/** La versión confirmada de la raíz, leída por el runner (`authenticated` no lee juntia_data); null si no existe. */
export function rootVersion(cast: Cast, who: PersonKey, context: "me" | "us"): number | null {
  const where = context === "me" ? `owner_user_id='${person(cast, who).id}'` : `group_id='${cast.groupId}'`;
  const v = runnerSql(`select version from juntia_data.distributions where ${where};`);
  return v === "" ? null : Number(v);
}

/** Borra la distribución de estas personas (y de sus parejas): cada caso reutiliza las cuentas de su archivo. */
export function resetDistributions(ids: readonly string[]) {
  if (!ids.length) return;
  const list = `array[${ids.map((id) => `'${id}'::uuid`).join(",")}]`;
  runnerSql(`begin; set local session_replication_role='replica';
delete from juntia_data.distribution_shared_figures where user_id=any(${list});
delete from juntia_data.distribution_allocations where revision_id in(select id from juntia_data.distribution_revisions where created_by=any(${list}));
delete from juntia_data.distribution_provision_marks where revision_id in(select id from juntia_data.distribution_revisions where created_by=any(${list}));
delete from juntia_data.distribution_revisions where created_by=any(${list});
delete from juntia_data.distributions where created_by=any(${list}) or owner_user_id=any(${list});
commit;`);
}

export type RpcOutcome = { data: unknown; error: { code?: string; message?: string; details?: string | null } | null };

/**
 * Una escritura del dataset por su envoltorio public, con la versión confirmada y el mes en curso. `dayMonthStart` no se
 * admite; `dayOffset` solo con `ignoreDay` (la escritura va con el día real: el caso lo dice en su comentario).
 */
export async function writeDistribution(cast: Cast, w: FixtureWrite, m0: string, goals: Readonly<Record<GoalKey, string>>,
  opts: { ignoreDay?: boolean; key?: string } = {}): Promise<RpcOutcome> {
  if (w.dayMonthStart !== undefined || (w.dayOffset !== undefined && w.dayOffset !== 0 && !opts.ignoreDay)) {
    throw new Error(`${w.id}: su día solo es posible por los núcleos …_at`);
  }
  const goalId = (k: GoalKey) => {
    const id = goals[k];
    if (!id) throw new Error(`meta desconocida: ${k}`);
    return id;
  };
  const common = {
    p_idempotency_key: opts.key ?? key(), p_context: w.context, p_expected_version: rootVersion(cast, w.who, w.context), p_seen_month: m0,
  };
  const payload = w.reviewBase || w.call === "clear_distribution_adjustment" ? null : toDbPayload(w.payload!, w.context, goalId);
  const client = person(cast, w.who).client;
  if (w.call === "save_distribution_standing") {
    return client.rpc(w.call, { ...common, p_payload: payload, p_review_base: w.reviewBase ?? false,
      p_review_month: w.reviewBase ? (w.reviewMonth === "current" || w.reviewMonth === undefined ? m0 : monthAt(m0, w.reviewMonth)) : null });
  }
  if (w.call === "save_distribution_adjustment") {
    return client.rpc(w.call, { ...common, p_month: monthAt(m0, w.month!), p_payload: payload, p_review_base: w.reviewBase ?? false });
  }
  return client.rpc(w.call, { ...common, p_month: monthAt(m0, w.month!) });
}

/** Las metas del dataset, por SQL (como seedGoal), con fondos de cada integrante fechados en M−3. */
export function seedGoals(cast: Cast, goals: readonly FixtureGoal[], m0: string, funds: Readonly<Partial<Record<GoalKey, Partial<Record<PersonKey, bigint>>>>> = {}) {
  const ids: Record<GoalKey, string> = {};
  for (const g of goals) {
    const id = randomUUID();
    ids[g.key] = id;
    const owner = g.scope === "private" ? `'${person(cast, g.owner!).id}'` : "null";
    const group = g.scope === "shared" ? `'${cast.groupId}'` : "null";
    const creator = person(cast, g.owner ?? "ana").id;
    const entries = Object.entries(funds[g.key] ?? {}).map(([who, pesos]) =>
      `('${id}','contribution','${person(cast, who as PersonKey).id}',${minor(pesos as bigint)},'${monthAt(m0, -3)}','reserved','${person(cast, who as PersonKey).id}')`);
    runnerSql(`insert into juntia_data.savings_goals(id,owner_user_id,group_id,name,goal_type,target_minor,target_month,created_by,created_at)
      values('${id}',${owner},${group},'${g.name.replaceAll("'", "''")}','other',${minor(g.targetPesos)},${g.targetMonth === null ? "null" : `'${monthAt(m0, g.targetMonth)}'`},'${creator}','2025-12-01');
      ${entries.length ? `insert into juntia_data.goal_ledger_entries(goal_id,kind,member_user_id,amount_minor,entry_date,funding_mode,created_by) values ${entries.join(",")};` : ""}`);
  }
  return ids;
}

/** Las reglas recurrentes del dataset (diarias desde hoy): su primera instancia se vincula a un gasto (ADR-016 §7.5). */
export async function seedRules(cast: Cast, rules: readonly FixtureRule[], today: string) {
  const ids: Record<RuleKey, string> = {};
  for (const r of rules) {
    const author = r.scope === "private" ? person(cast, r.owner!) : cast.ana;
    const version: Record<string, unknown> = { name: r.name, amount_kind: "fixed", amount_minor: String(minor(r.pesos)), category_id: "services" };
    if (r.scope === "shared") Object.assign(version, { payer_user_id: cast.ana.id, split_mode: "equal", parts: { [cast.ana.id]: String(minor(r.pesos) / 2n), [cast.bruno.id]: String(minor(r.pesos) / 2n) } });
    const res = await rpc(author.client, "create_recurring_rule", { p_idempotency_key: key(), p_kind: "expense", p_context: r.scope === "private" ? "me" : "us", p_goal_id: null,
      p_unit: "day", p_interval: 1, p_start_date: today, p_day: null, p_end_date: null, p_occurrence_count: null, p_version: version }) as { rule_id: string };
    ids[r.key] = res.rule_id;
  }
  return ids;
}

/** Lo sembrado de un hecho, para sus correcciones. */
export type Seeded = { fact: FixtureFact; txId?: string; entryId?: string };
const factDate = (m0: string, f: FixtureFact) => `${monthAt(m0, f.month).slice(0, 8)}${pad2(f.day)}`;
const txVersion = (id: string) => Number(runnerSql(`select version from juntia_data.transactions where id='${id}';`));

function sharedParts(cast: Cast, shares: Readonly<Partial<Record<PersonKey, bigint>>>) {
  const parts: Record<string, string> = {};
  for (const who of ["ana", "bruno"] as const) parts[person(cast, who).id] = String(minor(shares[who] ?? 0n));
  return parts;
}

/** Un hecho de dinero por las funciones de siempre, como la persona que lo escribe. */
export async function seedFact(cast: Cast, f: FixtureFact, m0: string, today: string, goals: Readonly<Record<GoalKey, string>>,
  rules: Readonly<Record<RuleKey, string>>): Promise<Seeded> {
  const date = factDate(m0, f);
  const desc = f.note ? f.note.slice(0, 140) : null;
  if (f.type === "expense") {
    let txId: string;
    const payer = f.scope === "private" ? person(cast, f.owner) : person(cast, f.payer);
    if (f.scope === "private") {
      if (f.usages?.length) throw new Error(`${f.key}: gasto privado con meta no soportado por la siembra`);
      if (f.plan) {
        const outing = await rpc(payer.client, "create_outing", { p_idempotency_key: key(), p_scope: "me", p_name: f.plan, p_starts_on: null, p_ends_on: null,
          p_budget: null, p_outing_type: null }) as { id: string };
        txId = (await rpc(payer.client, "create_transaction_in_outing", { p_idempotency_key: key(), p_type: "expense", p_amount_minor: String(minor(f.pesos)),
          p_category_id: "transport", p_transaction_date: date, p_description: desc, p_outing_id: outing.id }) as { id: string }).id;
      } else {
        txId = (await rpc(payer.client, "create_transaction", { p_idempotency_key: key(), p_type: "expense", p_amount_minor: String(minor(f.pesos)),
          p_category_id: "transport", p_transaction_date: date, p_description: desc }) as { id: string }).id;
      }
    } else if (!f.usages?.length) {
      txId = (await rpc(payer.client, "create_shared_expense", { p_idempotency_key: key(), p_amount_minor: String(minor(f.pesos)), p_category_id: "transport",
        p_transaction_date: date, p_description: desc, p_payer_user_id: payer.id, p_split_mode: "amount", p_split_percents: null, p_parts: sharedParts(cast, f.shares) }) as { id: string }).id;
    } else {
      const goal = f.usages[0].goal;
      if (f.usages.some((u) => u.goal !== goal)) throw new Error(`${f.key}: un gasto usa una sola meta`);
      const own = f.usages.filter((u) => u.member === f.payer).reduce((s, u) => s + u.pesos, 0n);
      const requested = f.usages.filter((u) => u.member !== f.payer).reduce((s, u) => s + u.pesos, 0n);
      txId = (await rpc(payer.client, "create_expense_with_goal", { p_idempotency_key: key(), p_context: "us", p_amount_minor: String(minor(f.pesos)), p_category_id: "transport",
        p_transaction_date: date, p_description: desc, p_payer_user_id: payer.id, p_split_mode: "amount", p_split_percents: null, p_parts: sharedParts(cast, f.shares),
        p_goal_id: goals[goal], p_own_minor: String(minor(own)), p_requested_minor: String(minor(requested)) }) as { id: string }).id;
      for (const u of f.usages.filter((x) => x.member !== f.payer)) {
        if (u.status === "pending") continue;
        const { data, error } = await payer.client.from("usage_requests").select("id,version").eq("transaction_id", txId).single();
        if (error) throw error;
        const action = u.status === "approved" ? "approve_usage_request" : u.status === "rejected" ? "reject_usage_request" : u.status === "cancelled" ? "cancel_usage_request" : null;
        if (!action) throw new Error(`${f.key}: estado de uso no soportado: ${u.status}`);
        const actor = action === "cancel_usage_request" ? payer : person(cast, u.member);
        await rpc(actor.client, action, { p_idempotency_key: key(), p_request_id: data!.id, p_expected_version: data!.version ?? 1 });
      }
    }
    if (f.link) {
      await rpc(payer.client, "link_occurrence", { p_idempotency_key: key(), p_rule_id: rules[f.link], p_position: 1, p_planned_date: today, p_version_no: 1,
        p_transaction_id: txId, p_goal_entry_id: null });
    }
    if (f.status === "voided") await voidExpense(cast, f, txId);
    return { fact: f, txId };
  }
  if (f.type === "contribution" || f.type === "withdrawal") {
    const who = person(cast, f.member);
    const entry = f.type === "contribution"
      ? await rpc(who.client, "contribute_to_goal", { p_idempotency_key: key(), p_goal_id: goals[f.goal], p_amount_minor: String(minor(f.pesos)), p_entry_date: date, p_funding_mode: "reserved" })
      : await rpc(who.client, "withdraw_from_goal", { p_idempotency_key: key(), p_goal_id: goals[f.goal], p_amount_minor: String(minor(f.pesos)), p_entry_date: date, p_reason: "reasignar" });
    const entryId = (entry as { id: string }).id;
    if (f.voided) await rpc(who.client, "void_goal_entry", { p_idempotency_key: key(), p_entry_id: entryId, p_reason: "void" });
    return { fact: f, entryId };
  }
  if (f.type === "income") {
    const txId = (await rpc(person(cast, f.who).client, "create_transaction", { p_idempotency_key: key(), p_type: "income", p_amount_minor: String(minor(f.pesos)),
      p_category_id: "income", p_transaction_date: date, p_description: desc }) as { id: string }).id;
    return { fact: f, txId };
  }
  // La liquidación: quien debe se calcula en el servidor (register_settlement); la registra quien paga.
  if (f.type !== "settlement") throw new Error(`${f.key}: hecho no soportado por la siembra`);
  await rpc(person(cast, f.from).client, "register_settlement", { p_idempotency_key: key(), p_amount_minor: String(minor(f.pesos)), p_settlement_date: date, p_note: null });
  return { fact: f };
}

async function voidExpense(cast: Cast, f: FixtureFact & { type: "expense" }, txId: string) {
  const actor = f.scope === "private" ? person(cast, f.owner) : person(cast, f.payer);
  await rpc(actor.client, f.scope === "private" ? "void_transaction" : "void_shared_expense",
    { p_idempotency_key: key(), p_transaction_id: txId, p_expected_version: txVersion(txId), p_reason: "delete" });
}

/** Una corrección de FR-048 (contracts/dataset.md) por las funciones de siempre; devuelve el estado sembrado nuevo. */
export async function applyCorrection(cast: Cast, seeded: Map<string, Seeded>, changes: readonly FactChange[], m0: string, today: string,
  goals: Readonly<Record<GoalKey, string>>, rules: Readonly<Record<RuleKey, string>>) {
  for (const c of changes) {
    if ("add" in c) { seeded.set(c.add.key, await seedFact(cast, c.add, m0, today, goals, rules)); continue; }
    const s = seeded.get(c.fact);
    if (!s) throw new Error(`hecho desconocido: ${c.fact}`);
    const next = { ...s.fact, ...c.set } as FixtureFact;
    const keys = Object.keys(c.set).sort().join(",");
    if (s.fact.type === "expense" && next.type === "expense") {
      const id = s.txId!;
      if (keys === "status" && next.status === "voided") {
        await voidExpense(cast, next, id);
      } else if (keys === "month" && next.scope === "private") {
        await rpc(person(cast, next.owner).client, "update_transaction", { p_idempotency_key: key(), p_transaction_id: id, p_expected_version: txVersion(id),
          p_amount_minor: String(minor(next.pesos)), p_category_id: "transport", p_transaction_date: factDate(m0, next), p_description: next.note ?? null });
      } else if (keys === "pesos,shares" && next.scope === "shared") {
        await rpc(person(cast, next.payer).client, "update_shared_expense", { p_idempotency_key: key(), p_transaction_id: id, p_expected_version: txVersion(id),
          p_amount_minor: String(minor(next.pesos)), p_category_id: "transport", p_transaction_date: factDate(m0, next), p_description: next.note ? next.note.slice(0, 140) : null,
          p_payer_user_id: person(cast, next.payer).id, p_split_mode: "amount", p_split_percents: null, p_parts: sharedParts(cast, next.shares) });
      } else if (keys === "usages" && next.scope === "shared" && next.usages?.every((u) => u.status === "removed")) {
        await rpc(person(cast, next.payer).client, "remove_goal_usage", { p_idempotency_key: key(), p_transaction_id: id, p_expected_version: txVersion(id) });
      } else {
        throw new Error(`${c.fact}: corrección no soportada por la siembra (${keys})`);
      }
    } else if ((s.fact.type === "contribution" || s.fact.type === "withdrawal") && keys === "voided") {
      await rpc(person(cast, s.fact.member).client, "void_goal_entry", { p_idempotency_key: key(), p_entry_id: s.entryId!, p_reason: "void" });
    } else {
      throw new Error(`${c.fact}: corrección no soportada por la siembra (${keys})`);
    }
    seeded.set(c.fact, { ...s, fact: next });
  }
}
