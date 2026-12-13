import "server-only";
// 010 PR B · T020 y T033 (FR-001, FR-003, FR-053, FR-054, FR-080 a FR-082, FR-113; R4, R6). Las lecturas de
// /plan/patrimonio con el cliente de la petición: `netWorthOverview` (net_worth_screen + credits_screen, con el dominio) para
// el resumen y `net_worth_item_detail` para el detalle (src/lib/db/net-worth.ts, del PR A). En Nosotros, la pareja se
// comprueba antes de leer nada del grupo. Un elemento de Yo abierto en Nosotros es «No encontramos», igual que uno ajeno o
// inexistente (FR-080): Nosotros nunca enseña nada del Yo de nadie. Un fallo de lectura es el estado de error, nunca un
// vacío ni un cero. El modelo de la pantalla se arma aquí, en el servidor, con el dominio (R6).
import { redirect } from "next/navigation";
import { personShare } from "@/domain/net-worth";
import { loadCouple } from "@/features/couple/load";
import { creditsScreen } from "@/lib/db/credits";
import { DbError, mapDbError } from "@/lib/db/errors";
import { netWorthItemDetail, netWorthOverview, netWorthScreen, toDomainCredit, toDomainItem, type NetWorthContext } from "@/lib/db/net-worth";
import { timed, type P95Alert } from "@/lib/perf/p95-alert";
import { createClient } from "@/lib/supabase/server";
import { buildDetail, buildSummary, eachShareOf, type DetailModel, type Member, type SummaryModel } from "./model";

export type NetWorthLoad =
  | { status: "ok"; model: SummaryModel; members: Member[] | null }
  | { status: "noCouple" }
  | { status: "error" };
export type NetWorthItemLoad =
  | { status: "ok"; model: DetailModel; members: Member[] | null }
  | { status: "notFound" }
  | { status: "noCouple" }
  | { status: "error" };

/** T033 (FR-113): la alerta simple de p95 de la ruta, sobre las lecturas del servidor. Umbral de 800 ms, ventana de 50. */
const P95: P95Alert = { route: "/plan/patrimonio", thresholdMs: 800, window: 50, cooldownMs: 600_000 };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const kindOf = (error: unknown) => (error instanceof DbError ? error : mapDbError(error)).kind;

/** La pareja activa, o null sin pareja. Un fallo de la lectura es un error de carga, no «sin pareja». */
async function couple(): Promise<{ ok: true; members: Member[] | null } | { ok: false }> {
  try {
    const c = await loadCouple();
    return { ok: true, members: c.status === "active" ? c.members.map(({ userId, name, joinOrder, isMe }) => ({ userId, name, joinOrder, isMe })) : null };
  } catch {
    return { ok: false };
  }
}

export async function loadNetWorth(context: NetWorthContext, volver: string): Promise<NetWorthLoad> {
  const pair = await couple();
  if (!pair.ok) return { status: "error" };
  if (context === "us" && !pair.members) return { status: "noCouple" };
  try {
    const overview = await timed(P95, async () => netWorthOverview(await createClient(), { context }));
    // Nosotros (decisión 39.5): el neto de la parte de cada uno, con `personShare` del dominio sobre lo de Nosotros.
    const each = context === "us" ? eachShareOf(pair.members, (person) => {
      try {
        return personShare({ items: overview.items.map(toDomainItem), credits: overview.credits.map(toDomainCredit), today: overview.today, userId: person }).net;
      } catch {
        return null;
      }
    }) : null;
    return { status: "ok", model: buildSummary(overview, each), members: pair.members };
  } catch (error) {
    if (kindOf(error) === "notAuthenticated") redirect(`/entrar?volver=${encodeURIComponent(volver)}`);
    return { status: "error" };
  }
}

export async function loadNetWorthItem(context: NetWorthContext, id: string, volver: string): Promise<NetWorthItemLoad> {
  if (!UUID.test(id)) return { status: "notFound" };
  const pair = await couple();
  if (!pair.ok) return { status: "error" };
  if (context === "us" && !pair.members) return { status: "noCouple" };
  try {
    const model = await timed(P95, async () => {
      const client = await createClient();
      const detail = await netWorthItemDetail(client, { itemId: id });
      // En Nosotros, solo lo de Nosotros (FR-080): un elemento propio de Yo se responde como uno inexistente.
      if (context === "us" && detail.item.context !== "us") return null;
      // Los créditos y los demás elementos del MISMO contexto que el elemento (FR-081): el vínculo vigente y las opciones.
      const [credits, screen] = await Promise.all([creditsScreen(client, { context: detail.item.context }), netWorthScreen(client, { context: detail.item.context })]);
      return buildDetail(detail, credits.credits, screen.items, pair.members);
    });
    if (model === null) return { status: "notFound" };
    return { status: "ok", model, members: pair.members };
  } catch (error) {
    const kind = kindOf(error);
    if (kind === "notAuthenticated") redirect(`/entrar?volver=${encodeURIComponent(volver)}`);
    if (kind === "netWorthItemNotFound") return { status: "notFound" };
    return { status: "error" };
  }
}
