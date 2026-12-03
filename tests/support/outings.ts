// 006 PR B · Pareja con planes y gastos para las capturas (T073) y la accesibilidad (T070) de Planes: por las funciones
// reales, con las sesiones de Sara y Tomás. Cifras hipotéticas. Fechas relativas a hoy en Bogotá: Cartagena siempre en curso.
import { randomUUID } from "node:crypto";
import { moneyFromPesos } from "../../src/domain/money";
import { todayInBogota } from "../../src/domain/transactions";
import { createTransaction } from "../../src/lib/db/transactions";
import { createSharedExpense } from "../../src/lib/db/shared-expenses";
import { closeOuting, createOuting, tagExpenses } from "../../src/lib/db/outings";
import type { SeededCouple, SeededUser } from "./seed";

const day = (offset: number) => { const d = new Date(`${todayInBogota()}T12:00:00-05:00`); d.setDate(d.getDate() + offset); return d.toISOString().slice(0, 10); };

export async function seedPlans(pair: SeededCouple) {
  const { sara, tomas } = pair;
  const plan = (who: SeededUser, scope: "me" | "couple", name: string, extra: { startsOn?: string | null; endsOn?: string | null; budget?: bigint | null; outingType?: "trip" | "outing" | "event" | "other" | null }) =>
    createOuting(who.client, { idempotencyKey: randomUUID(), scope, name, startsOn: extra.startsOn ?? null, endsOn: extra.endsOn ?? null,
      budget: extra.budget ? moneyFromPesos(extra.budget) : null, outingType: extra.outingType ?? null });
  const cartagena = await plan(sara, "couple", "Cartagena", { startsOn: day(-2), endsOn: day(2), budget: 3_000_000n, outingType: "trip" });
  const boda = await plan(sara, "couple", "Boda de Ana", { startsOn: day(60), endsOn: day(60), budget: 800_000n, outingType: "event" });
  const pueblo = await plan(sara, "me", "Ir al pueblo", { outingType: "outing" });
  const santa = await plan(tomas, "couple", "Santa Marta", { startsOn: day(-170), endsOn: day(-167), outingType: "trip" });
  const shared = async (who: SeededUser, pesos: bigint, categoryId: "restaurants" | "transport" | "home" | "entertainment" | "shopping" | "clothing", description: string, date: string, outingId?: string) => {
    const half = moneyFromPesos(pesos / 2n);
    return createSharedExpense(who.client, { idempotencyKey: randomUUID(), amount: moneyFromPesos(pesos), categoryId, transactionDate: date, description, payerUserId: who.id,
      splitMode: "equal", splitPercents: null, allocations: [{ userId: sara.id, amount: half }, { userId: tomas.id, amount: half }], outingId });
  };
  for (const [who, pesos, cat, text, offset] of [
    [sara, 290_000n, "restaurants", "Cena en Celele", 0], [sara, 35_000n, "transport", "Taxi al centro", 0], [tomas, 140_000n, "restaurants", "Almuerzo en Bocagrande", -1],
    [tomas, 180_000n, "transport", "Lancha a Barú", -2], [sara, 112_000n, "restaurants", "Almuerzo en Playa Blanca", -2], [tomas, 520_000n, "home", "Hotel", -2],
    [sara, 1_063_000n, "transport", "Vuelos", -2], [tomas, 60_000n, "entertainment", "Castillo San Felipe", -1],
  ] as const) await shared(who, pesos, cat, text, day(offset), cartagena.id);
  for (const [who, pesos, cat, text] of [[tomas, 290_000n, "clothing", "Traje"], [sara, 570_000n, "shopping", "Regalo de bodas"]] as const) await shared(who, pesos, cat, text, day(-5), boda.id);
  await shared(tomas, 1_840_000n, "home", "Hotel en Santa Marta", day(-168), santa.id);
  // Candidatos de «Añadir gastos» y el privado de Sara en un plan de la pareja (Q6).
  await shared(sara, 30_000n, "restaurants", "Propinas", day(1));
  await shared(tomas, 86_000n, "shopping", "Mercado en D1", day(-6));
  const vestido = await createTransaction(sara.client, { idempotencyKey: randomUUID(), type: "expense", amount: moneyFromPesos(150_000n), categoryId: "clothing", transactionDate: day(-1), description: "Vestido de baño" });
  await tagExpenses(sara.client, { idempotencyKey: randomUUID(), outingId: cartagena.id, transactionIds: [vestido.id] });
  for (const [pesos, text, cat] of [[120_000n, "Mercado para la finca", "shopping"], [68_000n, "Bus a Jardín", "transport"]] as const)
    await createTransaction(sara.client, { idempotencyKey: randomUUID(), type: "expense", amount: moneyFromPesos(pesos), categoryId: cat, transactionDate: day(-20), description: text, outingId: pueblo.id });
  await closeOuting(tomas.client, { idempotencyKey: randomUUID(), outingId: santa.id, expectedVersion: santa.version });
  return { cartagena: cartagena.id, boda: boda.id, pueblo: pueblo.id, santa: santa.id, vestido: vestido.id };
}

