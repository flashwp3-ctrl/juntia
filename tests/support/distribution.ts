// 008 PR B (T064–T066): la siembra de la Distribución mensual para axe, las capturas y el arnés de CLS. Escribe por las
// funciones reales (save_distribution_standing y save_distribution_adjustment con la sesión de cada persona, create_goal y
// create_transaction), con las cifras ficticias de los comps (enero de 2027 → el mes en curso). Solo la base desactualizada
// (08·8) se fecha por SQL de pruebas: ninguna función escribe una base de hace más de 90 días.
import { randomUUID } from "node:crypto";
import { moneyFromPesos } from "../../src/domain/money";
import { addMonths } from "../../src/domain/distribution";
import { todayInBogota } from "../../src/domain/transactions";
import { saveDistributionAdjustment, saveDistributionStanding, type DistributionPayload } from "../../src/lib/db/distribution";
import { createGoal } from "../../src/lib/db/goals";
import { createTransaction } from "../../src/lib/db/transactions";
import { runnerSql } from "../integration/support/sql";
import type { SeededCouple, SeededUser } from "./seed";

export const currentMonth = () => `${todayInBogota().slice(0, 7)}-01`;
const minor = (pesos: number) => String(BigInt(pesos) * 100n);
const key = () => randomUUID();

export type DistributionSeed = { trip: string; car: string; laptop: string; fund: string; month: string };

async function goal(user: SeededUser, context: "me" | "us", name: string, goalType: "travel" | "vehicle" | "other" | "emergency", targetMonth: string | null) {
  const created = await createGoal(user.client, { idempotencyKey: key(), context, name, goalType, target: moneyFromPesos(5_000_000n), targetMonth });
  return created.id;
}

/**
 * Sara en Yo: base de $4.000.000, día a día, compromisos, dos metas (una como provisión), «Otro» y lo de Nosotros, con un
 * gasto del día a día; un ajuste del mes +2. Tomás en Yo: lo de Nosotros. Nosotros: compromisos, día a día y una meta
 * compartida, creada por Tomás. Devuelve las metas y el mes en curso.
 */
export async function seedDistribution(pair: SeededCouple): Promise<DistributionSeed> {
  const month = currentMonth();
  const { sara, tomas } = pair;
  const [trip, car, laptop, fund] = await Promise.all([
    goal(sara, "me", "Viaje a Cartagena", "travel", addMonths(month, 4)),
    goal(sara, "me", "Revisión del carro", "vehicle", addMonths(month, 6)),
    goal(sara, "me", "Portátil nuevo", "other", null),
    goal(tomas, "us", "Fondo de emergencia", "emergency", null),
  ]);
  const saraPayload: DistributionPayload = {
    base: { mode: "own", amount_minor: minor(4_000_000) },
    allocations: [
      { destination: "day_to_day", amount_minor: minor(1_000_000) },
      { destination: "commitments", amount_minor: minor(800_000) },
      { destination: "goal", goal_id: trip, amount_minor: minor(300_000) },
      { destination: "goal", goal_id: car, amount_minor: minor(200_000) },
      { destination: "other", label: "Abonos a la tarjeta", amount_minor: minor(50_000) },
    ],
    provision_goal_ids: [car],
    shared_figure_minor: minor(1_500_000),
  };
  await saveDistributionStanding(sara.client, { idempotencyKey: key(), context: "me", expectedVersion: null, seenMonth: month, payload: saraPayload });
  await saveDistributionAdjustment(sara.client, {
    idempotencyKey: key(), context: "me", expectedVersion: 1, seenMonth: month, month: addMonths(month, 2),
    payload: { ...saraPayload, base: { mode: "inherit" }, allocations: [...saraPayload.allocations.filter((a) => a.destination !== "day_to_day"), { destination: "day_to_day", amount_minor: minor(1_200_000) }] },
  });
  await saveDistributionStanding(tomas.client, {
    idempotencyKey: key(), context: "me", expectedVersion: null, seenMonth: month,
    payload: { base: { mode: "own", amount_minor: minor(3_000_000) }, allocations: [{ destination: "day_to_day", amount_minor: minor(900_000) }], provision_goal_ids: [], shared_figure_minor: minor(1_000_000) },
  });
  await saveDistributionStanding(tomas.client, {
    idempotencyKey: key(), context: "us", expectedVersion: null, seenMonth: month,
    payload: {
      base: { mode: "none" },
      allocations: [
        { destination: "commitments", amount_minor: minor(1_200_000) },
        { destination: "day_to_day", amount_minor: minor(800_000) },
        { destination: "goal", goal_id: fund, amount_minor: minor(200_000) },
      ],
      provision_goal_ids: [],
    },
  });
  await createTransaction(sara.client, { idempotencyKey: key(), type: "expense", amount: moneyFromPesos(450_000n), categoryId: "market", transactionDate: todayInBogota(), description: "Mercado del mes" });
  return { trip, car, laptop, fund, month };
}

/** 08·8: la base de Yo de esta persona, escrita hace 120 días (solo SQL de pruebas: ninguna función fecha una base atrás). */
export function backdateBase(user: SeededUser) {
  runnerSql(`begin; set local session_replication_role='replica';
update juntia_data.distribution_revisions set base_written_on=base_written_on-120 where created_by='${user.id}' and base_mode='own';
commit;`);
}
