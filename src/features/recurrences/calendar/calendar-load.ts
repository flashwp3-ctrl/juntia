import "server-only";
// 007 PR B2 · T087 · Las lecturas del calendario (07·6) con el cliente de la petición (RLS de quien lee; src/lib/db/recurrences.ts).
// Los dos meses en una sola lectura de recurring_occurrences_between del contexto, las reglas visibles (recurring_rules_overview)
// para la regla de acción y las hojas, el estado de las metas de los aportes y el total de cada mes (recurring_expense_total).
// La condición de una instancia condicional de otra versión sale del detalle de su regla (F161-1), una lectura por regla.
// En Yo con la pareja activa, además, las instancias compartidas de los dos meses, solo para contarlas aparte (FR-050). Un fallo
// del total no tumba el calendario: su tarjeta no se pinta (Q15 (a)); un fallo de la pareja deja el recuento fuera.
import { getGoal } from "@/lib/db/goals";
import { listRecurringRules, occurrencesBetween, recurringExpenseTotal, recurringRuleDetail } from "@/lib/db/recurrences";
import { createClient } from "@/lib/supabase/server";
import { guard, type Loaded } from "../load";
import { ruleView } from "../model";
import { calendarHref, calendarMonths, calendarMonthsOf, expenseTotalView, lastDay, rulesNeedingHistory, versionConditionsOf, type CalendarMonth } from "./calendar-model";

export async function loadCalendar(context: "me" | "us", first: string, withCouple: boolean): Promise<Loaded<CalendarMonth[]>> {
  const [m1, m2] = calendarMonths(first);
  const range = { from: `${m1}-01`, to: lastDay(m2) };
  return guard(async () => {
    const client = await createClient();
    const total = (month: string) => recurringExpenseTotal(client, { month: `${month}-01`, context }).then(expenseTotalView, () => null);
    const [rows, rules, t1, t2, couple] = await Promise.all([
      occurrencesBetween(client, { ...range, context }),
      listRecurringRules(client),
      total(m1),
      total(m2),
      context === "me" && withCouple ? occurrencesBetween(client, { ...range, context: "us" }).catch(() => null) : null,
    ]);
    const views = new Map(rules.map((r) => [r.id, ruleView(r)]));
    const goalIds = [...new Set(rows.flatMap((o) => (o.kind === "goal_contribution" && o.goal_id ? [o.goal_id] : [])))];
    // F161-1: la condición de una instancia de otra versión, del detalle de su regla; solo las reglas que lo necesitan, en paralelo.
    const [goals, history] = await Promise.all([
      Promise.all(goalIds.map(async (id): Promise<[string, string | undefined]> => [id, (await getGoal(client, id))?.status])),
      Promise.all(rulesNeedingHistory(rows, views).map(async (id) => [id, versionConditionsOf((await recurringRuleDetail(client, id)).versions)] as const)),
    ]);
    return calendarMonthsOf(first, rows, views,
      new Map(goals.filter((g): g is [string, string] => typeof g[1] === "string")), [t1, t2], couple, new Map(history));
  }, calendarHref(first));
}
