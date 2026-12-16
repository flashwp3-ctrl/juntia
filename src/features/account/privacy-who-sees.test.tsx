// V3 antes de los datos reales (FR-055, FR-057), capa: componentes (Vitest + RTL), con la lectura de la pareja simulada.
// Criterio: «Privacidad y datos» dice la verdad según el estado de la pareja. Sin pareja (o con la invitación vencida o
// cancelada) queda como en P0-1; con la invitación pendiente, el nombre visible sale de «Solo tú» (aprobado el 15 dic
// 2026); con la pareja activa no dice «cuando invites a tu pareja», «Solo tú» describe lo de Yo y un bloque
// «Con {nombre}» dice qué ven los dos. Nombres ficticios.
import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CoupleSummary } from "@/features/couple/load";
import { copy } from "@/lib/copy/es";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }), usePathname: () => "/cuenta/privacidad" }));
const mocks = vi.hoisted(() => ({ couple: vi.fn<() => Promise<CoupleSummary>>() }));
vi.mock("@/features/couple/load", async (original) => ({ ...(await original<object>()), loadCouple: mocks.couple }));
const { default: PrivacyPage } = await import("@/app/(app)/cuenta/privacidad/page");

const text = copy.account.privacy;
const active: CoupleSummary = {
  status: "active", groupId: "g1", version: 2, joinOrder: 1,
  members: [
    { userId: "u1", name: "Ana", role: "owner", joinOrder: 1, isMe: true },
    { userId: "u2", name: "Bruno", role: "member", joinOrder: 2, isMe: false },
  ],
};
const pending: CoupleSummary = { status: "provisional", groupId: "g1", version: 1, invitation: { email: "pareja@example.test", expiresAt: "2026-12-20T00:00:00Z", expired: false } };

const card = (title: string) => screen.getByText(title).closest("div")!;
const items = (title: string) => within(card(title)).getAllByRole("listitem").map((item) => item.textContent);

beforeEach(() => { mocks.couple.mockReset(); });

describe("Privacidad · qué ve cada uno según la pareja", () => {
  it("con la invitación pendiente: el nombre visible sale de «Solo tú» y una nota dice que quien la recibe lo ve", async () => {
    mocks.couple.mockResolvedValue(pending);
    render(await PrivacyPage());
    expect(items(text.onlyYou)).toEqual([...text.onlyYouItemsPending]);
    const note = screen.getByText(text.invitationSeesName);
    const later = screen.getByText(text.partnerLater);
    // La nota nueva va antes de «Cuando invites…», con la misma forma (párrafo con ícono).
    expect(note.tagName).toBe("P");
    expect(note.querySelector("[data-icon]")?.getAttribute("data-icon")).toBe(later.querySelector("[data-icon]")?.getAttribute("data-icon"));
    expect(note.compareDocumentPosition(later) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByText(/^Con /)).toBeNull();
  });

  const expired: CoupleSummary = { ...pending, invitation: { email: "pareja@example.test", expiresAt: "2026-12-01T00:00:00Z", expired: true } } as CoupleSummary;
  const cancelled: CoupleSummary = { ...pending, invitation: null } as CoupleSummary;
  it.each([["sin pareja", { status: "none" } as CoupleSummary], ["con la invitación vencida", expired], ["sin invitación vigente", cancelled]])("%s queda como en P0-1", async (_, couple) => {
    mocks.couple.mockResolvedValue(couple);
    render(await PrivacyPage());
    expect(items(text.onlyYou)).toEqual([...text.onlyYouItems]);
    expect(screen.getByText(text.partnerLater)).toBeTruthy();
    expect(screen.queryByText(text.invitationSeesName)).toBeNull();
    expect(screen.queryByText(/^Con /)).toBeNull();
  });

  it("con la pareja activa: sin «cuando invites», «Solo tú» es lo de Yo y «Con Bruno» lo que ven los dos", async () => {
    mocks.couple.mockResolvedValue(active);
    render(await PrivacyPage());
    expect(screen.queryByText(text.partnerLater)).toBeNull();
    expect(items(text.onlyYou)).toEqual([...text.onlyYouItemsWithPartner]);
    expect(items(text.withPartner("Bruno"))).toEqual([...text.withPartnerItems]);
    // Lo que con pareja ya no es cierto no se promete en «Solo tú».
    for (const old of text.onlyYouItems) expect(screen.queryByText(old)).toBeNull();
    // Exportar y la nota de eliminar siguen con la pareja activa.
    expect(screen.getByRole("button", { name: new RegExp(text.export) })).toBeTruthy();
    expect(screen.getByText(text.deleteHowTo)).toBeTruthy();
  });

  it("con la pareja activa y sin el nombre del otro, decide el estado: «Con tu pareja» y nunca «cuando invites»", async () => {
    mocks.couple.mockResolvedValue({ ...active, members: active.status === "active" ? active.members.filter((member) => member.isMe) : [] });
    render(await PrivacyPage());
    expect(screen.queryByText(text.partnerLater)).toBeNull();
    expect(items(text.onlyYou)).toEqual([...text.onlyYouItemsWithPartner]);
    expect(items(text.withPartnerFallback)).toEqual([...text.withPartnerItems]);
  });

  it("si la lectura de la pareja falla, la página no afirma nada: va a su error", async () => {
    mocks.couple.mockRejectedValue(new Error("lectura"));
    await expect(PrivacyPage()).rejects.toThrow("lectura");
  });
});
