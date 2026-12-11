import "server-only";
// 008 PR B · T045, T050, T057 (contracts/ui.md, «Ruta y navegación»; contracts/db-api.md, «Lecturas expuestas»). La lectura
// del servidor para la pantalla y para la entrada de Plan: una sola `distribution_screen` (FR-061), las metas del contexto
// (FR-031: privadas en Yo, compartidas en Nosotros) y si hay pareja activa (34.19). En Nosotros, la pareja se comprueba
// antes de leer nada del grupo (FR-038 de la 003). Un mes más allá del horizonte llega como JT604 y su último mes.
import { today } from "@/features/activity/load";
import { loadCouple } from "@/features/couple/load";
import { distributionScreen, type DistributionScreen } from "@/lib/db/distribution";
import { DbError, mapDbError } from "@/lib/db/errors";
import { listGoalsByScope } from "@/lib/db/goals";
import { createClient } from "@/lib/supabase/server";
import type { DistributionContext, DistributionData } from "./model";

export type DistributionLoad =
  | { status: "ok"; data: DistributionData }
  | { status: "beyond"; lastMonth: string }
  | { status: "noCouple" }
  | { status: "error" };

/** El mes en curso de Bogotá, 'AAAA-MM-01': lo que se pide cuando la ruta no trae `?mes` (el servidor decide el mes). */
export const currentMonth = () => `${today().slice(0, 7)}-01`;

export async function loadDistribution(context: DistributionContext, month: string | null): Promise<DistributionLoad> {
  // Pre-revisión del PR #176 (hallazgo 1): si la lectura de la pareja falla, la pantalla es un error de carga. Tomarlo
  // como «sin pareja» ocultaba «Lo de Nosotros» en la edición y el guardado borraba la cifra en silencio.
  let coupleActive: boolean;
  try {
    coupleActive = (await loadCouple()).status === "active";
  } catch {
    return { status: "error" };
  }
  if (context === "us" && !coupleActive) return { status: "noCouple" };
  try {
    const client = await createClient();
    const [screen, goals] = await Promise.all([
      distributionScreen(client, { context, month: month ?? currentMonth() }),
      listGoalsByScope(client, context === "me" ? "personal" : "shared"),
    ]);
    return {
      status: "ok",
      data: {
        screen,
        goals: goals.map((goal) => ({ id: goal.id, name: goal.name, status: goal.status, targetMonth: goal.target_month })),
        coupleActive,
      },
    };
  } catch (error) {
    const mapped = error instanceof DbError ? error : mapDbError(error);
    if (mapped.kind === "distributionBeyondHorizon" && mapped.detail?.lastMonth) return { status: "beyond", lastMonth: mapped.detail.lastMonth };
    return { status: "error" };
  }
}

/** La entrada de Plan (D-2; US1.4): solo la lectura propia del contexto, del mes en curso. Un fallo deja la tarjeta sin estado. */
export async function loadDistributionEntry(context: DistributionContext): Promise<DistributionScreen | null> {
  try {
    const client = await createClient();
    return await distributionScreen(client, { context, month: currentMonth() });
  } catch {
    return null;
  }
}
