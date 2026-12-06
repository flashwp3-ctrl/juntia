// 007 PR A2a · Pareja con recurrencias para la accesibilidad (T077) y las capturas (T079) de Recurrentes: por la función real
// `create_recurring_rule`, con las sesiones de Sara y Tomás. Cifras ficticias, en pesos colombianos. Fechas relativas a hoy en
// Bogotá: las reglas que empezaron hace meses dejan fechas por confirmar (C-8), que A2a muestra sin acciones.
import { randomUUID } from "node:crypto";
import { todayInBogota } from "../../src/domain/transactions";
import { createRecurringRule, type NewRule } from "../../src/lib/db/recurrences";
import type { SeededCouple, SeededUser } from "./seed";

export const monthsAgo = (n: number, day: number) => {
  const [y, m] = todayInBogota().split("-").map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 - n, day));
  return d.toISOString().slice(0, 10);
};
const minor = (pesos: number) => String(pesos * 100);
const EMPTY = { amount_minor: null, amount_min_minor: null, amount_max_minor: null, income_type: null, certainty: null, condition_text: null,
  category_id: null, payer_user_id: null, split_mode: null, parts: null, responsible_user_id: null, funding_mode: null };

/** El nombre de 60 caracteres de 07·15 y la condición de 140. */
export const LONG_NAME = "Cuota de administración del conjunto residencial Las Acacias";
export const LONG_CONDITION = "Solo si el inquilino del local renueva el contrato en enero y no pide rebaja por las obras de la calle, que siguen sin fecha de terminación.";

/** T079 (F155-4): `private: false` siembra solo la compartida, para ver a Tomás antes de que existan las privadas de Sara; `shared:
 *  false`, solo las privadas. Lo que no se siembra vuelve como cadena vacía. */
export async function seedRecurrences(pair: SeededCouple, { shared = true, private: mine = true }: { shared?: boolean; private?: boolean } = {}) {
  const { sara, tomas } = pair;
  const create = async (who: SeededUser, rule: Omit<NewRule, "goalId" | "interval" | "endDate" | "occurrenceCount"> & Partial<NewRule>) => {
    const out = await createRecurringRule(who.client, { idempotencyKey: randomUUID(), goalId: null, interval: 1, endDate: null, occurrenceCount: null, ...rule,
      version: { ...EMPTY, ...rule.version } });
    return out.rule_id;
  };
  const monthly = (day: number) => ({ ref_day: day });
  const skip = async () => "";
  const arriendo = !mine ? await skip() : await create(sara, { kind: "expense", context: "me", unit: "month", startDate: monthsAgo(2, 5), day: monthly(5),
    version: { name: "Arriendo", amount_kind: "fixed", amount_minor: minor(1_800_000), category_id: "home" } });
  const servicios = !mine ? await skip() : await create(sara, { kind: "expense", context: "me", unit: "month", startDate: monthsAgo(1, 20), day: monthly(20),
    version: { name: "Servicios públicos", amount_kind: "range", amount_min_minor: minor(180_000), amount_max_minor: minor(240_000), category_id: "services" } });
  const cuota = !mine ? await skip() : await create(sara, { kind: "expense", context: "me", unit: "month", startDate: monthsAgo(6, 10), day: monthly(10), occurrenceCount: 24,
    version: { name: LONG_NAME, amount_kind: "fixed", amount_minor: minor(2_000_000), category_id: "home" } });
  const local = !mine ? await skip() : await create(sara, { kind: "income", context: "me", unit: "month", startDate: monthsAgo(0, 28), day: monthly(28),
    version: { name: "Arriendo del local", amount_kind: "unknown", income_type: "extraordinary", certainty: "conditional", condition_text: LONG_CONDITION } });
  const salario = !mine ? await skip() : await create(sara, { kind: "income", context: "me", unit: "semimonth", startDate: monthsAgo(1, 15), day: { semimonth_days: [15, 31] },
    version: { name: "Salario", amount_kind: "fixed", amount_minor: minor(3_100_000), income_type: "usual", certainty: "fixed" } });
  const half = minor(45_000);
  const internet = !shared ? await skip() : await create(tomas, { kind: "expense", context: "us", unit: "month", startDate: monthsAgo(1, 12), day: monthly(12),
    version: { name: "Internet", amount_kind: "fixed", amount_minor: minor(90_000), category_id: "services", payer_user_id: tomas.id,
      responsible_user_id: sara.id, split_mode: "equal", parts: { [sara.id]: half, [tomas.id]: half } } });
  return { arriendo, servicios, cuota, local, salario, internet };
}
