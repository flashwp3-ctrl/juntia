import "server-only";
// 011 PR B · T020 y T032 (FR-001 a FR-005, FR-070, FR-080, FR-113; R4, R6). La lectura de /plan/flujo con el cliente de la
// petición: `cashFlowOverview` (cash_flow_month + el dominio, del PR A). En Nosotros, la pareja se comprueba antes de leer
// nada del grupo. Un mes fuera del horizonte no se pide al servidor: es su propio estado. Un fallo de lectura, o una
// lectura que no casa (`cashFlowIncoherent`), es el estado de error, nunca un vacío ni un cero. El modelo se arma aquí,
// en el servidor, con lo que ya calculó el dominio (R6).
import { redirect } from "next/navigation";
import { addMonths, HORIZON_MONTHS } from "@/domain/cash-flow";
import { todayInBogota } from "@/domain/transactions";
import { loadCouple } from "@/features/couple/load";
import { copy } from "@/lib/copy/es";
import { cashFlowOverview, type CashFlowContext } from "@/lib/db/cash-flow";
import { DbError, mapDbError } from "@/lib/db/errors";
import { timed, type P95Alert } from "@/lib/perf/p95-alert";
import { createClient } from "@/lib/supabase/server";
import { buildFlowModel, type FlowModel, type Names } from "./model";

export type CashFlowLoad =
  | { status: "ok"; model: FlowModel }
  | { status: "beyond"; last: string }
  | { status: "noCouple" }
  | { status: "error"; incoherent: boolean };

/** T032 (FR-113): la alerta simple de p95 de la ruta, sobre la lectura del servidor. Umbral de 800 ms, ventana de 50. */
const P95: P95Alert = { route: "/plan/flujo", thresholdMs: 800, window: 50, cooldownMs: 600_000 };

const kindOf = (error: unknown) => (error instanceof DbError ? error : mapDbError(error)).kind;
const categories = copy.categories as Readonly<Record<string, string>>;
const categoryName = (id: string) => categories[id] ?? copy.categories.other;

/** Los nombres visibles de la pareja, por la persona de la frontera («me» quien lee, «partner» la otra). */
async function couple(): Promise<{ ok: true; names: Names | null } | { ok: false }> {
  try {
    const c = await loadCouple();
    if (c.status !== "active") return { ok: true, names: null };
    const me = c.members.find((m) => m.isMe)?.name ?? "";
    const partner = c.members.find((m) => !m.isMe)?.name ?? "";
    return { ok: true, names: { me, partner } };
  } catch {
    return { ok: false };
  }
}

export async function loadCashFlow(context: CashFlowContext, requested: string | null, volver: string): Promise<CashFlowLoad> {
  const current = todayInBogota().slice(0, 7);
  const last = addMonths(current, HORIZON_MONTHS);
  const month = requested ?? current;
  if (month > last) return { status: "beyond", last };
  const pair = await couple();
  if (!pair.ok) return { status: "error", incoherent: false };
  if (context === "us" && !pair.names) return { status: "noCouple" };
  try {
    const { input, flow } = await timed(P95, async () => cashFlowOverview(await createClient(), { context, month }));
    return { status: "ok", model: buildFlowModel(input, flow, pair.names ?? {}, categoryName) };
  } catch (error) {
    const kind = kindOf(error);
    if (kind === "notAuthenticated") redirect(`/entrar?volver=${encodeURIComponent(volver)}`);
    if (kind === "coupleNotActive") return { status: "noCouple" };
    return { status: "error", incoherent: kind === "cashFlowIncoherent" };
  }
}
