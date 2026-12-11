// 008 · T034 · DS-10, el ciclo mensual completo (FR-013, FR-054, FR-056, FR-111, FR-114; SC-009; ADR-021 §3.7, §8 y
// `[V]` 7 y 9; research R6 puntos 6 a 8; contracts/dataset.md, DS-10). Toda la prueba corre en UNA transacción que siempre
// se deshace (support/distribution-cycle-clock.ts): en ella, distribution_today() devuelve el día simulado D, las
// escrituras de la distribución van por los núcleos `…_at` con p_today = D (claims de la persona y juntia_writer) y las
// lecturas y los hechos de dinero por las funciones públicas como authenticated. Una segunda conexión lee la definición
// confirmada de distribution_today durante la prueba y obtiene la expresión canónica. Corre en `integration-locks` (T029)
// para no sostener la sustitución mientras corren otras pruebas.
//
// Los esperados son los escritos a mano en el dataset (DS10); el oráculo del dominio solo da el detalle por hecho para
// «sin solapes» (cada hecho en un solo destino, y el reparto hecho por hecho suma lo que muestra la pantalla).
// Desviación de la siembra: el aporte C3 está fechado en M+1 y contribute_to_goal (y el trigger de goal_ledger_entries)
// rechazan una fecha posterior al día real (JT208), así que se inserta como dueño, solo esa fila, dentro de la transacción.
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { choiceFromOp, classify, isBaseStale, unassignedMe, type ClassifyContext, type ResolvedBase } from "../../src/domain/distribution";
import {
  applyChanges, buildFacts, COUPLE, dayAt, DS10, isWriteError, minor, monthAt, toDbPayload, writeDay, yearMonthAt,
  type Checkpoint, type ContextKey, type ExpectedRows, type FactChange, type FixtureFact, type FixtureWrite, type Op, type PersonKey,
} from "../fixtures/distribution/dataset";
import { setupCoupleFixtures } from "./support/couple";
import { CycleClock, type SqlValue } from "./support/distribution-cycle-clock";
import { PsqlClient } from "./support/psql-client";
import { runnerSql } from "./support/sql";

const CLOCK_FILE = "tests/integration/support/distribution-cycle-clock.ts";
const CYCLE_TIMEOUT = 600_000;
const fixtures = setupCoupleFixtures();

type Destination = { shown_as: string; goal_id: string | null; label: string | null; assigned_minor: string | null; executed_minor: string | null;
  paid_with_goal_minor: string | null };
type Screen = {
  today: string; current_month: string; effective_revision_id: string | null;
  rule: { kind: string; month: string; base: { state: "none" | "own" | "inherited"; amount_minor: string | null; written_on: string | null } } | null;
  allocations: { destination: string; goal_id?: string; label?: string; amount_minor: string }[];
  provision_goal_ids: string[]; shared_figure_minor: string | null; destinations: Destination[];
};
type HistoryEntry = { kind: string; operation: { choice: string } | null; segments: { from: string; to: string | null; before_minor: string | null; after_minor: string | null }[] | null };

describe("DS-10 · ciclo mensual (FR-114; SC-009)", () => {
  it("estático: el soporte del reloj no contiene commit (la sustitución nunca se confirma)", () => {
    expect(readFileSync(CLOCK_FILE, "utf8")).not.toMatch(/commit/i);
  });

  it("pasos 1 a 7 en una transacción que siempre se deshace, con distribution_today() = D", async () => {
    const p = await fixtures.couple();
    const people: Readonly<Partial<Record<PersonKey, string>>> = { ana: p.sara.id, bruno: p.tomas.id };
    const id = (who: PersonKey) => { const value = people[who]; if (!value) throw new Error(`persona fuera del ciclo: ${who}`); return value; };
    const day0 = runnerSql("select (now() at time zone 'America/Bogota')::date;");
    const m0 = `${day0.slice(0, 8)}01`;
    const M = (k: number) => monthAt(m0, k);
    const monthOf = (day: string) => `${day.slice(0, 8)}01`;
    const clock = await CycleClock.open();
    const witness = await new PsqlClient("Testigo").open();
    try {
      // -------------------------------------------------------------------------------------------------------------
      // El día simulado y la segunda conexión.
      // -------------------------------------------------------------------------------------------------------------
      let D = day0;
      const goTo = async (day: string) => {
        D = day;
        await clock.setDay(day);
        expect(await clock.read(id("ana"), "juntia_private.distribution_today()")).toBe(day);
        // La segunda conexión ve la definición confirmada: la expresión canónica, nunca el día simulado.
        const definition = (await witness.run("select pg_get_functiondef('juntia_private.distribution_today()'::regprocedure);")).rows.join("\n");
        expect(definition).toMatch(/statement_timestamp\(\) AT TIME ZONE 'America\/Bogota'/i);
        expect(definition).not.toMatch(/clock_timestamp|now\(\)|'\d{4}-\d{2}-\d{2}'::date/);
        expect(await witness.value("select juntia_private.distribution_today()=(statement_timestamp() at time zone 'America/Bogota')::date;")).toBe("t");
      };
      const screen = async (who: PersonKey, context: "me" | "us", month: string) => {
        const s = JSON.parse(await clock.read(id(who), `public.distribution_screen('${context}','${month}')`)) as Screen;
        // Una sola referencia (F173-4): la pantalla devuelve D como hoy y su mes como el mes en curso.
        expect(s.today).toBe(D);
        expect(s.current_month).toBe(monthOf(D));
        return s;
      };
      await goTo(day0);

      // -------------------------------------------------------------------------------------------------------------
      // Metas (como dueño, creadas en M−1 para admitir los aportes del mes) y fondos de M−1 para los usos de M0 y M+1.
      // -------------------------------------------------------------------------------------------------------------
      const goalId: Record<string, string> = {};
      for (const g of DS10.goals) {
        goalId[g.key] = randomUUID();
        await clock.owner(`insert into juntia_data.savings_goals(id,owner_user_id,group_id,name,goal_type,target_minor,target_month,created_by,created_at)
          values('${goalId[g.key]}',${g.scope === "private" ? `'${id(g.owner!)}'` : "null"},${g.scope === "shared" ? `'${p.groupId}'` : "null"},'${g.name}','other',
          ${minor(g.targetPesos)},${g.targetMonth === null ? "null" : `'${M(g.targetMonth)}'`},'${id("ana")}','${M(-1)} 00:00:00-05'); select 'ok';`);
      }
      const goalKey = (uuid: string | null) => (uuid === null ? "" : Object.keys(goalId).find((k) => goalId[k] === uuid) ?? uuid);
      for (const who of ["ana", "bruno"] as const) {
        await clock.rpc(id(who), "contribute_to_goal", { p_idempotency_key: randomUUID(), p_goal_id: goalId.comun, p_amount_minor: String(minor(500_000n)),
          p_entry_date: M(-1), p_funding_mode: "reserved" });
      }

      // -------------------------------------------------------------------------------------------------------------
      // Escrituras de la distribución por los núcleos, con p_today = D.
      // -------------------------------------------------------------------------------------------------------------
      const byId = new Map<string, FixtureWrite>(DS10.writes.map((w) => [w.id, w]));
      const revIds: Record<string, string[]> = {};
      const write = async (writeId: string) => {
        const w = byId.get(writeId)!;
        expect(writeDay(w, day0, m0), `${writeId}: el día de la escritura es D`).toBe(D);
        const who = id(w.who);
        const where = w.context === "me" ? `owner_user_id='${who}'` : `group_id='${p.groupId}'`;
        const version = await clock.owner(`select coalesce((select version::text from juntia_data.distributions where ${where}),'null');`);
        const common: Record<string, SqlValue> = { p_today: D, p_idempotency_key: randomUUID(), p_context: w.context,
          p_expected_version: version === "null" ? null : Number(version), p_seen_month: monthOf(D) };
        const payload = w.payload ? toDbPayload(w.payload, w.context, (k) => goalId[k]) : null;
        const reviewMonth = w.reviewMonth === undefined ? null : w.reviewMonth === "current" ? monthOf(D) : M(w.reviewMonth);
        const out = w.call === "save_distribution_standing"
          ? await clock.core(who, "save_distribution_standing_at", { ...common, p_payload: payload, p_review_base: w.reviewBase ?? false, p_review_month: reviewMonth })
          : w.call === "save_distribution_adjustment"
            ? await clock.core(who, "save_distribution_adjustment_at", { ...common, p_month: M(w.month!), p_payload: payload, p_review_base: w.reviewBase ?? false })
            : await clock.core(who, "clear_distribution_adjustment_at", { ...common, p_month: M(w.month!) });
        if (isWriteError(w.expect)) {
          expect("error" in out ? out.error.code : "sin error", writeId).toBe(w.expect.error);
          return;
        }
        if ("error" in out) throw new Error(`${writeId}: ${out.error.code} ${out.error.message}`);
        const okExpect = w.expect;
        const result = out.value as { status: string; revision_ids: string[] };
        expect(result.status, writeId).toBe("ok");
        revIds[writeId] = result.revision_ids;
        // La operación y sus revisiones, como dice el esperado escrito a mano.
        const rows = JSON.parse(await clock.owner(`select jsonb_agg(jsonb_build_object('op',op,'kind',kind,'month',month) order by part)::text
          from juntia_data.distribution_revisions where id=any(array[${result.revision_ids.map((r) => `'${r}'::uuid`).join(",")}]);`)) as { op: Op; kind: string; month: string }[];
        expect(rows, writeId).toEqual(okExpect.revisions.map((r) => ({ op: okExpect.op, kind: r.kind, month: r.month === "current" ? monthOf(D) : M(r.month) })));
      };

      // -------------------------------------------------------------------------------------------------------------
      // Hechos de dinero por las funciones de siempre, como authenticated.
      // -------------------------------------------------------------------------------------------------------------
      const txOf: Record<string, string> = {};
      const entryOf: Record<string, string> = {};
      const factDate = (f: FixtureFact) => `${M(f.month).slice(0, 8)}${String(f.day).padStart(2, "0")}`;
      const parts = (shares: Readonly<Partial<Record<PersonKey, bigint>>>) =>
        Object.fromEntries(Object.entries(shares).map(([k, v]) => [id(k as PersonKey), String(minor(v as bigint))]));
      const usageRequest = async (who: PersonKey, tx: string) =>
        JSON.parse(await clock.read(id(who), `(select jsonb_build_object('id',u.id,'version',u.version) from public.usage_requests u where u.transaction_id='${tx}')`)) as { id: string; version: number };
      const link = async (f: FixtureFact & { type: "expense" }, tx: string, who: PersonKey) => {
        const rule = DS10.rules.find((r) => r.key === f.link)!;
        const version: Record<string, unknown> = { name: rule.name, amount_kind: "fixed", amount_minor: String(minor(rule.pesos)), category_id: "services" };
        if (f.scope === "shared") Object.assign(version, { payer_user_id: id(f.payer), split_mode: "amount", parts: parts(f.shares) });
        const created = await clock.rpc<{ rule_id: string }>(id(who), "create_recurring_rule", { p_idempotency_key: randomUUID(), p_kind: "expense",
          p_context: rule.scope === "private" ? "me" : "us", p_goal_id: null, p_unit: "day", p_interval: 1, p_start_date: factDate(f), p_day: null, p_end_date: null,
          p_occurrence_count: null, p_version: version });
        await clock.rpc(id(who), "link_occurrence", { p_idempotency_key: randomUUID(), p_rule_id: created.rule_id, p_position: 1, p_planned_date: factDate(f),
          p_version_no: 1, p_transaction_id: tx, p_goal_entry_id: null });
      };
      const seed = async (f: FixtureFact) => {
        const key = randomUUID();
        if (f.type === "expense" && f.scope === "private") {
          const tx = await clock.rpc<{ id: string }>(id(f.owner), "create_transaction", { p_idempotency_key: key, p_type: "expense", p_amount_minor: String(minor(f.pesos)),
            p_category_id: "market", p_transaction_date: factDate(f), p_description: `Ciclo ${f.key}` });
          txOf[f.key] = tx.id;
          if (f.link) await link(f, tx.id, f.owner);
        } else if (f.type === "expense") {
          const common = { p_idempotency_key: key, p_amount_minor: String(minor(f.pesos)), p_category_id: "market", p_transaction_date: factDate(f),
            p_description: `Ciclo ${f.key}`, p_payer_user_id: id(f.payer), p_split_mode: "equal", p_split_percents: null, p_parts: parts(f.shares) };
          if (f.usages?.length) {
            const own = f.usages.filter((u) => u.member === f.payer).reduce((s, u) => s + u.pesos, 0n);
            const requested = f.usages.filter((u) => u.member !== f.payer).reduce((s, u) => s + u.pesos, 0n);
            const tx = await clock.rpc<{ id: string }>(id(f.payer), "create_expense_with_goal", { ...common, p_context: "us", p_goal_id: goalId[f.usages[0].goal],
              p_own_minor: String(minor(own)), p_requested_minor: String(minor(requested)) });
            txOf[f.key] = tx.id;
            for (const u of f.usages.filter((x) => x.member !== f.payer)) {
              const request = await usageRequest(f.payer, tx.id);
              const [who, action] = u.status === "approved" ? [u.member, "approve_usage_request"] : u.status === "rejected" ? [u.member, "reject_usage_request"]
                : u.status === "cancelled" ? [f.payer, "cancel_usage_request"] : [null, null];
              if (!who || !action) throw new Error(`${f.key}: estado de uso sin siembra: ${u.status}`);
              await clock.rpc(id(who), action, { p_idempotency_key: randomUUID(), p_request_id: request.id, p_expected_version: request.version });
            }
          } else {
            txOf[f.key] = (await clock.rpc<{ id: string }>(id(f.payer), "create_shared_expense", common)).id;
          }
          if (f.link) await link(f, txOf[f.key], f.payer);
        } else if (f.type === "contribution" && factDate(f) > day0) {
          // C3: fecha futura respecto del día real (ver la cabecera). Solo esta fila, como dueño.
          entryOf[f.key] = randomUUID();
          await clock.owner(`set local session_replication_role='replica';
insert into juntia_data.goal_ledger_entries(id,goal_id,kind,member_user_id,amount_minor,entry_date,funding_mode,created_by)
values('${entryOf[f.key]}','${goalId[f.goal]}','contribution','${id(f.member)}',${minor(f.pesos)},'${factDate(f)}','reserved','${id(f.member)}');
set local session_replication_role='origin'; select 'ok';`);
        } else if (f.type === "contribution") {
          entryOf[f.key] = (await clock.rpc<{ id: string }>(id(f.member), "contribute_to_goal", { p_idempotency_key: key, p_goal_id: goalId[f.goal],
            p_amount_minor: String(minor(f.pesos)), p_entry_date: factDate(f), p_funding_mode: "reserved" })).id;
        } else if (f.type === "withdrawal") {
          entryOf[f.key] = (await clock.rpc<{ id: string }>(id(f.member), "withdraw_from_goal", { p_idempotency_key: key, p_goal_id: goalId[f.goal],
            p_amount_minor: String(minor(f.pesos)), p_entry_date: factDate(f), p_reason: "Retiro del ciclo" })).id;
        } else if (f.type === "income") {
          await clock.rpc(id(f.who), "create_transaction", { p_idempotency_key: key, p_type: "income", p_amount_minor: String(minor(f.pesos)), p_category_id: "income",
            p_transaction_date: factDate(f), p_description: `Ciclo ${f.key}` });
        } else if (f.type === "settlement") {
          const settled = await clock.rpc<{ from_user_id: string; to_user_id: string }>(id(f.from), "register_settlement", { p_idempotency_key: key,
            p_amount_minor: String(minor(f.pesos)), p_settlement_date: factDate(f), p_note: null });
          expect(settled).toMatchObject({ from_user_id: id(f.from), to_user_id: id(f.to) });
        } else {
          throw new Error(`${f.key}: hecho sin siembra`);
        }
      };
      let facts: FixtureFact[] = [];
      const correct = async (key: string) => {
        const z = DS10.corrections.find((c) => c.key === key)!;
        for (const change of z.changes as readonly FactChange[]) {
          if ("add" in change) { await seed(change.add); continue; }
          const f = facts.find((x) => x.key === change.fact)!;
          const version = async (tx: string) => Number(await clock.owner(`select version from juntia_data.transactions where id='${tx}';`));
          if (f.type === "expense" && change.set.status === "voided") {
            const who = f.scope === "private" ? f.owner : f.payer;
            await clock.rpc(id(who), f.scope === "private" ? "void_transaction" : "void_shared_expense", { p_idempotency_key: randomUUID(), p_transaction_id: txOf[f.key],
              p_expected_version: await version(txOf[f.key]), p_reason: "delete" });
          } else if (f.type === "expense" && f.scope === "shared" && "pesos" in change.set) {
            const edited = { ...f, ...change.set } as typeof f;
            await clock.rpc(id(f.payer), "update_shared_expense", { p_idempotency_key: randomUUID(), p_transaction_id: txOf[f.key], p_expected_version: await version(txOf[f.key]),
              p_amount_minor: String(minor(edited.pesos)), p_category_id: "market", p_transaction_date: factDate(f), p_description: `Ciclo ${f.key}`,
              p_payer_user_id: id(f.payer), p_split_mode: "equal", p_split_percents: null, p_parts: parts(edited.shares) });
          } else if (f.type === "contribution" && change.set.voided === true) {
            await clock.rpc(id(f.member), "void_goal_entry", { p_idempotency_key: randomUUID(), p_entry_id: entryOf[f.key], p_reason: "void" });
          } else {
            throw new Error(`${key}: corrección sin siembra`);
          }
        }
        facts = applyChanges(facts, z.changes);
        return z;
      };

      // -------------------------------------------------------------------------------------------------------------
      // Comprobaciones: lo ejecutado escrito a mano, Σ = total_destinado_neto y sin solapes; lo que rige cada mes.
      // -------------------------------------------------------------------------------------------------------------
      const CONTEXTS: readonly ContextKey[] = ["ana", "bruno", "us"];
      const row = (shownAs: string, goal: string, executed: string, paid: string | null) => `${shownAs}|${goal}|${executed}|${paid ?? ""}`;
      const verifyExecuted = async (label: string, k: number, expected: ExpectedRows) => {
        const month = M(k);
        for (const ctx of CONTEXTS) {
          const who: PersonKey = ctx === "us" ? "ana" : ctx;
          const context = ctx === "us" ? "us" : "me";
          const s = await screen(who, context, month);
          const shown = s.destinations.filter((d) => d.executed_minor !== null && d.executed_minor !== "0")
            .map((d) => row(d.shown_as, goalKey(d.goal_id), d.executed_minor!, d.paid_with_goal_minor)).sort();
          const want = (expected[ctx] ?? []).map((e) => row(e.shownAs, e.goal ?? "", String(minor(e.pesos)), e.paidPesos === undefined ? null : String(minor(e.paidPesos)))).sort();
          expect(shown, `${label} · ${ctx} · M${k} · lo ejecutado escrito a mano`).toEqual(want);
          const total = BigInt(await clock.read(id(who),
            `coalesce((select m.total_destinado_neto from public.metric_months m where m.context='${context}' and m.month='${month}'),'0')`));
          const sum = s.destinations.reduce((acc, d) => acc + (d.executed_minor === null ? 0n : BigInt(d.executed_minor)), 0n);
          expect(sum, `${label} · ${ctx} · M${k} · Σ = total_destinado_neto`).toBe(total);
          // Sin solapes: cada hecho en un solo destino, y el reparto hecho por hecho es lo que muestra la pantalla.
          const inputs = DS10.classifyInputs[ctx]!;
          const target: ClassifyContext = ctx === "us" ? { scope: "us", groupId: COUPLE, month } : { scope: "me", userId: ctx, month };
          const { detail } = classify(buildFacts(facts, DS10.goals, DS10.rules, m0), target, inputs.marks, inputs.hasShared);
          expect(new Set(detail.map((d) => d.factId)).size, `${label} · ${ctx} · M${k} · un hecho, un destino`).toBe(detail.length);
          const byDestination = new Map<string, { executed: bigint; paid: bigint }>();
          for (const d of detail) {
            const keyOf = `${d.shownAs}|${d.goalId ?? ""}`;
            const acc = byDestination.get(keyOf) ?? { executed: 0n, paid: 0n };
            byDestination.set(keyOf, { executed: acc.executed + d.executedMinor, paid: acc.paid + (d.paidWithGoalMinor ?? 0n) });
          }
          const fromFacts = [...byDestination].filter(([, v]) => v.executed !== 0n)
            .map(([keyOf, v]) => `${keyOf}|${v.executed}|${v.paid === 0n ? "" : v.paid}`).sort();
          expect(fromFacts, `${label} · ${ctx} · M${k} · el reparto hecho por hecho`).toEqual(shown);
          expect(detail.reduce((acc, d) => acc + d.executedMinor, 0n), `${label} · ${ctx} · M${k} · Σ por hecho`).toBe(total);
        }
      };
      const verifyFuture = async (k: number) => {
        for (const ctx of CONTEXTS) {
          const s = await screen(ctx === "us" ? "ana" : ctx, ctx === "us" ? "us" : "me", M(k));
          for (const d of s.destinations) expect([d.executed_minor, d.paid_with_goal_minor], `${ctx} · M${k} futuro`).toEqual([null, null]);
        }
      };
      const verifyChecks = async (after: string) => {
        for (const m of (DS10.checks as readonly Checkpoint[]).find((c) => c.after === after)!.months) {
          const label = `${after} · ${m.who} ${m.context} M${m.month}`;
          const s = await screen(m.who, m.context, M(m.month));
          expect(s.effective_revision_id, label).toBe(m.rules ? revIds[m.rules.write][(m.rules.part ?? 1) - 1] : null);
          if (m.base) {
            expect(s.rule?.base, label).toEqual(m.base.state === "none" ? { state: "none", amount_minor: null, written_on: null }
              : { state: m.base.state, amount_minor: String(minor(m.base.pesos)), written_on: writeDay(byId.get(m.base.writtenBy)!, day0, m0) });
          }
          if (m.unassigned !== undefined) {
            const b = s.rule!.base;
            const base: ResolvedBase = b.state === "none" ? { state: "none", amountMinor: null, writtenOn: null }
              : { state: b.state, amountMinor: BigInt(b.amount_minor!), writtenOn: b.written_on! };
            const unassigned = unassignedMe(base, s.allocations.map((a) => ({ amountMinor: BigInt(a.amount_minor) })),
              s.shared_figure_minor === null ? null : BigInt(s.shared_figure_minor));
            expect(unassigned, `${label} · Sin asignar`).toBe(m.unassigned === null ? null : minor(m.unassigned));
          }
          if (m.sharedFigure !== undefined) expect(s.shared_figure_minor, label).toBe(m.sharedFigure === null ? null : String(minor(m.sharedFigure)));
        }
      };
      /** Lo asignado de M0, campo por campo, en los tres contextos (FR-054). */
      const assignedM0 = async () => Promise.all(CONTEXTS.map(async (ctx) => {
        const s = await screen(ctx === "us" ? "ana" : ctx, ctx === "us" ? "us" : "me", M(0));
        return { ctx, effective: s.effective_revision_id, rule: s.rule, allocations: s.allocations, marks: s.provision_goal_ids, shared: s.shared_figure_minor,
          assigned: s.destinations.filter((d) => d.assigned_minor !== null).map((d) => [d.shown_as, d.goal_id, d.label, d.assigned_minor]) };
      }));

      // 1. M0 · distribución y base.
      for (const w of ["ds10-ana-yo", "ds10-bruno-yo", "ds10-nosotros"]) await write(w);

      // 2. M0 · todos los hechos.
      const month0 = DS10.facts.filter((f) => f.month === 0);
      for (const f of month0) await seed(f);
      facts = [...month0];
      let expected: Record<number, ExpectedRows> = { 0: DS10.rowsAfterFacts[0] };
      await verifyExecuted("hechos de M0", 0, expected[0]);

      // 3. M0 · las correcciones de FR-048, cada una con su esperado; Σ y sin solapes después de cada una.
      const merge = (k: number, rows: ExpectedRows | undefined) => ({ ...expected[k], ...rows });
      for (const key of ["Z1", "Z2", "Z3", "Z4", "Z5"]) {
        const z = await correct(key);
        expected = { ...expected, 0: merge(0, z.rows[0]) };
        await verifyExecuted(`${key} (${z.description})`, 0, expected[0]);
      }

      // Los hechos de M+1 (fechados en M+1) ya existen; con D en M0, la pantalla de M+1 trae lo ejecutado nulo (FR-056).
      const month1 = DS10.facts.filter((f) => f.month === 1);
      for (const f of month1) await seed(f);
      facts = [...facts, ...month1];
      await verifyFuture(1);

      // 4. Cierre de M0: D pasa a M+1. Lo asignado de M0 queda como al cerrar; escribir sobre M0 da JT603; una corrección
      // posterior de un gasto de M0 cambia lo ejecutado de M0 y nada de lo asignado (FR-054).
      await goTo(M(1));
      const closed = await assignedM0();
      await write("ds10-escribe-m0-cerrado");
      const z6 = await correct("Z6");
      expected = { ...expected, 0: merge(0, z6.rows[0]) };
      await verifyExecuted("Z6 con D en M+1", 0, expected[0]);
      expect(await assignedM0()).toEqual(closed);

      // 5. M+1: la vigente rige sin escribir; lo ejecutado de M+1 es el escrito a mano; ajuste de M+2, «Solo este mes»,
      // «Desde este mes» (reemplaza el ajuste del mes en curso y conserva el de M+2) y «Quitar ajuste» de M+2.
      expect((await screen("ana", "me", M(1))).effective_revision_id).toBe(revIds["ds10-ana-yo"][0]);
      expect((await screen("bruno", "me", M(1))).effective_revision_id).toBe(revIds["ds10-bruno-yo"][0]);
      expect((await screen("ana", "us", M(1))).effective_revision_id).toBe(revIds["ds10-nosotros"][0]);
      await verifyExecuted("M+1 con la vigente", 1, DS10.rowsMonth1[1]);
      for (const w of ["ds10-m2", "ds10-solo-m1", "ds10-desde-m1"]) await write(w);
      await verifyChecks("ds10-desde-m1");
      await write("ds10-quita-m2");
      await verifyChecks("ds10-quita-m2");
      await verifyExecuted("M+1 después de las operaciones", 1, DS10.rowsMonth1[1]);
      expect(await assignedM0(), "lo asignado de M0, campo por campo, después de M+1").toEqual(closed);
      await verifyExecuted("M0 después de M+1", 0, expected[0]);

      // 6. A los 91 días de la base: desactualizada; su revisión la quita (34.22).
      await goTo(dayAt(day0, 91));
      const [stale, fresh] = DS10.staleness;
      const beforeReview = await screen("ana", "me", monthOf(D));
      expect(beforeReview.rule?.base.written_on).toBe(dayAt(day0, stale.writtenAt));
      expect(isBaseStale(beforeReview.rule!.base.written_on!, beforeReview.today), stale.description).toBe(stale.stale);
      await write("ds10-revisa");
      const afterReview = await screen("ana", "me", monthOf(D));
      expect(afterReview.effective_revision_id).toBe(revIds["ds10-revisa"][0]);
      expect(afterReview.rule?.base).toEqual({ state: "own", amount_minor: String(minor(4_000_000n)), written_on: dayAt(day0, fresh.writtenAt) });
      expect(isBaseStale(afterReview.rule!.base.written_on!, afterReview.today), fresh.description).toBe(fresh.stale);

      // 7. Negativo: un día anterior al último de la raíz → JT612.
      await goTo(dayAt(day0, 90));
      await write("ds10-dia-atras");

      // El historial, como authenticated: las operaciones de Yo de Ana en orden y un solo cambio de cifra en Nosotros.
      const mine = JSON.parse(await clock.read(id("ana"), "public.distribution_history('me',null,50)")) as { entries: HistoryEntry[] };
      const ops = ["ds10-ana-yo", "ds10-m2", "ds10-solo-m1", "ds10-desde-m1", "ds10-quita-m2", "ds10-revisa"]
        .map((w) => { const e = byId.get(w)!.expect; if (isWriteError(e)) throw new Error(w); return choiceFromOp(e.op); }).reverse();
      expect(mine.entries.map((e) => e.operation?.choice)).toEqual(ops);
      const common = JSON.parse(await clock.read(id("bruno"), "public.distribution_history('us',null,50)")) as { entries: HistoryEntry[] };
      const changes = common.entries.filter((e) => e.kind === "figure_change");
      expect(changes).toHaveLength(1);
      expect(changes[0].segments).toHaveLength(1);
      const [segment] = changes[0].segments!;
      expect(segment.from.startsWith(yearMonthAt(m0, 0))).toBe(true);
      expect([segment.to, segment.before_minor, segment.after_minor]).toEqual([null, null, String(minor(600_000n))]);
    } finally {
      await clock.end();
      await witness.close();
    }
    // Nada del ciclo quedó en la base: ninguna raíz de las dos personas.
    expect(runnerSql(`select count(*) from juntia_data.distributions where owner_user_id in('${p.sara.id}','${p.tomas.id}') or group_id='${p.groupId}';`)).toBe("0");
  }, CYCLE_TIMEOUT);
});
