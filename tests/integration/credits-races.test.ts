// 009 · T013 · Carreras de Créditos y deudas (V4; ADR-022 §5; FR-033, FR-034, FR-074; F178-02). Dos escrituras de verdad
// en paralelo sobre la misma versión: la base bloquea la fila del crédito, compara la versión y recalcula la tabla, así
// que una gana y la otra recibe el conflicto con la versión actual sin escribir; repetida con la versión nueva, se
// rechaza si juntas dejarían un abono por encima del saldo. Y la respuesta perdida del abono que salda el crédito: el
// reintento con la misma clave, por el recorrido completo de la acción del servidor (src/lib/db/credits.ts → RPC),
// recibe el resultado original y no un rechazo por saldo cero. Todo ficticio.
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { createCredit, recordCreditEvent, type CreditEventInput, type CreditTermsInput } from "../../src/lib/db/credits";
import { caseDayAfterDue, FULL_TABLE, S1 } from "../fixtures/credits/cases";
import { setupCoupleFixtures } from "./support/couple";
import { runnerSql } from "./support/sql";

const CASE_TIMEOUT = 60_000;
const fixtures = setupCoupleFixtures();
const minor = (pesos: bigint) => pesos * 100n;
const S1_INPUT: CreditTermsInput = {
  name: "Hipoteca", startKind: "disbursement", startDate: "2010-01-10", principalMinor: minor(S1.principal), rateEaMillionths: 108_000,
  installmentMinor: minor(S1.installment), termMonths: S1.termMonths, firstDueDate: "2010-02-10", payDay: 10,
};
const prepayment = (afterInstallment: number, pesos: bigint): CreditEventInput =>
  ({ kind: "prepayment", effectiveDate: caseDayAfterDue(afterInstallment), amountMinor: minor(pesos), mode: "term" });
const events = (id: string) => Number(runnerSql(`select count(*) from juntia_data.credit_events where credit_id='${id}'`));
const version = (id: string) => Number(runnerSql(`select version from juntia_data.credits where id='${id}'`));

/** Gana una, pierde la otra con el conflicto y la versión actual; ninguna escribe a medias. */
async function race(writes: readonly (() => Promise<unknown>)[]) {
  const settled = await Promise.allSettled(writes.map((w) => w()));
  const lost = settled.flatMap((s, i) => (s.status === "rejected" ? [i] : []));
  expect(lost).toHaveLength(1);
  expect((settled[lost[0]!] as PromiseRejectedResult).reason).toMatchObject({ kind: "creditVersionConflict", detail: { currentVersion: 2 } });
  return lost[0]!;
}

describe("009 · carreras (V4)", () => {
  it("dos abonos con la misma versión no suman más que el saldo: el segundo se rechaza sin escribir", async () => {
    const { sara } = await fixtures.accounts();
    const { creditId } = await createCredit(sara.client, { idempotencyKey: randomUUID(), context: "me", ...S1_INPUT });
    const big = (FULL_TABLE.payoffAmount * 6n) / 10n; // 60 % del saldo tras la cuota 30: juntos lo superan
    const writes = [0, 1].map(() => () => recordCreditEvent(sara.client, { idempotencyKey: randomUUID(), creditId, expectedVersion: 1, event: prepayment(30, big) }));
    await race(writes);
    expect(events(creditId)).toBe(1);
    await expect(recordCreditEvent(sara.client, { idempotencyKey: randomUUID(), creditId, expectedVersion: 2, event: prepayment(30, big) }))
      .rejects.toMatchObject({ kind: "creditPrepaymentExceedsBalance" });
    expect(events(creditId)).toBe(1);
    expect(version(creditId)).toBe(2);
  }, CASE_TIMEOUT);

  it("un abono con fecha pasada concurrente con uno posterior: si juntos dejarían saldo negativo, uno de los dos se rechaza (FR-034)", async () => {
    const { sara } = await fixtures.accounts();
    const { creditId } = await createCredit(sara.client, { idempotencyKey: randomUUID(), context: "me", ...S1_INPUT });
    const later = prepayment(30, (FULL_TABLE.payoffAmount * 6n) / 10n);
    const backdated = prepayment(24, 40_000_000n);
    const both = [later, backdated];
    const loser = await race(both.map((event) => () => recordCreditEvent(sara.client, { idempotencyKey: randomUUID(), creditId, expectedVersion: 1, event })));
    await expect(recordCreditEvent(sara.client, { idempotencyKey: randomUUID(), creditId, expectedVersion: 2, event: both[loser]! }))
      .rejects.toMatchObject({ kind: "creditPrepaymentExceedsBalance" });
    expect(events(creditId)).toBe(1);
  }, CASE_TIMEOUT);

  it("edición concurrente en Nosotros: quien pierde recibe el aviso con la versión actual (FR-033, FR-074)", async () => {
    const p = await fixtures.couple();
    const { creditId } = await createCredit(p.sara.client, { idempotencyKey: randomUUID(), context: "us", ...S1_INPUT });
    await race([
      () => recordCreditEvent(p.sara.client, { idempotencyKey: randomUUID(), creditId, expectedVersion: 1, event: prepayment(24, 1_000_000n) }),
      () => recordCreditEvent(p.tomas.client, { idempotencyKey: randomUUID(), creditId, expectedVersion: 1,
        event: { kind: "insurance", effectiveDate: caseDayAfterDue(24), amountMinor: minor(50_000n) } }),
    ]);
    expect(events(creditId)).toBe(1);
  }, CASE_TIMEOUT);
});

describe("009 · idempotencia primero (R5; F178-02)", () => {
  it("un reintento con la clave ya aplicada devuelve el resultado, no un conflicto de versión", async () => {
    const { sara } = await fixtures.accounts();
    const { creditId } = await createCredit(sara.client, { idempotencyKey: randomUUID(), context: "me", ...S1_INPUT });
    const key = randomUUID();
    const input = { idempotencyKey: key, creditId, expectedVersion: 1, event: prepayment(24, 4_000_000n) };
    const first = await recordCreditEvent(sara.client, input);
    const again = await recordCreditEvent(sara.client, input);
    expect(again).toEqual({ ...first, status: "completed" });
    expect(events(creditId)).toBe(1);
  }, CASE_TIMEOUT);

  it("el abono que salda el crédito con la respuesta perdida: el reintento por la acción recibe el resultado original", async () => {
    const { sara } = await fixtures.accounts();
    const { creditId } = await createCredit(sara.client, { idempotencyKey: randomUUID(), context: "me", ...S1_INPUT });
    const input = { idempotencyKey: randomUUID(), creditId, expectedVersion: 1, event: prepayment(FULL_TABLE.payoffAfterInstallment, FULL_TABLE.payoffAmount) };
    // La primera llamada llega a la base y se confirma, pero la respuesta se pierde en el camino.
    await expect(recordCreditEvent(losingFirstResponse(sara.client, "credit_record_event"), input)).rejects.toMatchObject({ kind: "network" });
    expect(runnerSql(`select status from juntia_data.credits where id='${creditId}'`)).toBe("paid");
    // El reintento con la misma clave y la misma carga: la acción no valida (el saldo ya es cero) y la RPC devuelve lo guardado.
    const retried = await recordCreditEvent(sara.client, input);
    expect(retried).toMatchObject({ status: "completed", creditId, version: 2, creditStatus: "paid" });
    expect(events(creditId)).toBe(1);
    expect(version(creditId)).toBe(2);
  }, CASE_TIMEOUT);
});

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
