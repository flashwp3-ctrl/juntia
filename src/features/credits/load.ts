import "server-only";
// 009 PR B · T021 (FR-001, FR-003, FR-070 a FR-072; plan R6). Las lecturas de /plan/creditos con el cliente de la petición:
// `credits_screen` para la lista y `credit_detail` para el detalle (src/lib/db/credits.ts, del PR A). En Nosotros, la
// pareja se comprueba antes de leer nada del grupo (FR-038 de la 003). Un crédito de Yo abierto en Nosotros es «No
// encontramos», igual que uno ajeno o inexistente (FR-071): Nosotros nunca enseña nada del Yo de nadie. Un fallo de lectura
// es el estado de error, nunca un vacío ni un cero.
import { redirect } from "next/navigation";
import { loadCouple } from "@/features/couple/load";
import { listRecurringRules } from "@/lib/db/recurrences";
import { creditDetail, creditsScreen, type CreditDetail, type CreditsScreen } from "@/lib/db/credits";
import { DbError, mapDbError } from "@/lib/db/errors";
import { createClient } from "@/lib/supabase/server";
import { timed, type P95Alert } from "@/lib/perf/p95-alert";
import type { Member } from "./model";

export type CreditsLoad =
  | { status: "ok"; screen: CreditsScreen; members: Member[] | null }
  | { status: "noCouple" }
  | { status: "error" };
export type CreditLoad =
  | { status: "ok"; detail: CreditDetail; members: Member[] | null }
  | { status: "notFound" }
  | { status: "noCouple" }
  | { status: "error" };
/** Una recurrencia de gasto que se puede vincular (R7: del mismo contexto; la base lo vuelve a comprobar). */
export type LinkOption = { id: string; name: string; amountMinor: bigint | null; linked: boolean };

/** T034 (FR-113): la alerta simple de p95 de la ruta, sobre las lecturas del servidor. Umbral de 800 ms, ventana de 50. */
const P95: P95Alert = { route: "/plan/creditos", thresholdMs: 800, window: 50, cooldownMs: 600_000 };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function kindOf(error: unknown) {
  return (error instanceof DbError ? error : mapDbError(error)).kind;
}

/** La pareja activa, o null sin pareja. Un fallo de la lectura es un error de carga, no «sin pareja» (pre-revisión del #176). */
async function couple(): Promise<{ ok: true; members: Member[] | null } | { ok: false }> {
  try {
    const c = await loadCouple();
    return { ok: true, members: c.status === "active" ? c.members.map(({ userId, name, joinOrder, isMe }) => ({ userId, name, joinOrder, isMe })) : null };
  } catch {
    return { ok: false };
  }
}

export async function loadCredits(context: "me" | "us", volver: string): Promise<CreditsLoad> {
  const pair = await couple();
  if (!pair.ok) return { status: "error" };
  if (context === "us" && !pair.members) return { status: "noCouple" };
  try {
    const screen = await timed(P95, async () => creditsScreen(await createClient(), { context }));
    return { status: "ok", screen, members: pair.members };
  } catch (error) {
    if (kindOf(error) === "notAuthenticated") redirect(`/entrar?volver=${encodeURIComponent(volver)}`);
    return { status: "error" };
  }
}

export async function loadCredit(context: "me" | "us", id: string, volver: string): Promise<CreditLoad> {
  if (!UUID.test(id)) return { status: "notFound" };
  const pair = await couple();
  if (!pair.ok) return { status: "error" };
  if (context === "us" && !pair.members) return { status: "noCouple" };
  try {
    const detail = await timed(P95, async () => creditDetail(await createClient(), { creditId: id }));
    // En Nosotros, solo lo de Nosotros (FR-071, FR-072): un crédito propio de Yo se responde como uno inexistente.
    if (context === "us" && detail.credit.context !== "us") return { status: "notFound" };
    return { status: "ok", detail, members: pair.members };
  } catch (error) {
    const kind = kindOf(error);
    if (kind === "notAuthenticated") redirect(`/entrar?volver=${encodeURIComponent(volver)}`);
    if (kind === "creditNotFound") return { status: "notFound" };
    return { status: "error" };
  }
}

/**
 * Las recurrencias de gasto del mismo contexto que el crédito (FR-052; R7). En Yo, solo las privadas propias; en
 * Nosotros, solo las compartidas. La de este crédito va marcada. Un fallo deja la hoja sin opciones, no rompe el detalle.
 */
export async function loadLinkOptions(context: "me" | "us", linkedId: string | null): Promise<LinkOption[] | null> {
  try {
    const rules = await listRecurringRules(await createClient());
    return rules
      .filter((r) => r.kind === "expense" && r.context === context && (r.state === "active" || r.state === "paused" || r.id === linkedId))
      .map((r) => ({
        id: r.id, name: r.name, linked: r.id === linkedId,
        amountMinor: r.amount_kind === "fixed" && typeof r.amount_minor === "string" ? BigInt(r.amount_minor) : null,
      }));
  } catch {
    return null;
  }
}
