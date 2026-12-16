// VI3 (pasada visual del 16 dic 2026) — capa: componentes (Vitest + RTL). Balance vacío era una tarjeta con un ícono suelto
// de 24 px y sin acción, y decía tres veces que no había gastos (la tarjeta, «Desglose» y «Liquidaciones»). Ahora es el
// estado vacío de Inicio y Actividad (handoff: ficha de 88 y texto útil; COMPONENT_SPECIFICATIONS §SharedBalance, «sin
// gastos compartidos (vacío con explicación)»), con una sola acción. El copy es el que ya existía.
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { computeBalance } from "@/domain/balances";
import { AnnotateProvider } from "@/features/expenses/annotate-provider";
import { copy } from "@/lib/copy/es";
import { BalanceScreen } from "./balance-screen";

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(), useRouter: () => router, usePathname: () => "/balance" }));
const idle = { create: vi.fn(), update: vi.fn(), voidTransaction: vi.fn() };
const members = [{ userId: "sara", name: "Sara", joinOrder: 1 as const, isMe: true }, { userId: "tomas", name: "Tomás", joinOrder: 2 as const, isMe: false }];

describe("VI3: Balance sin ningún gasto compartido", () => {
  it("un solo estado vacío, con la ficha de 88, su explicación y «Anotar el primero»; sin desglose ni liquidaciones vacíos", () => {
    const data = { balance: computeBalance([], [], members), month: "2026-10", navigation: { previous: null, next: null }, expenses: [], totalMinor: "0", settlements: [] };
    const { container } = render(<AnnotateProvider actions={idle}><BalanceScreen data={data} members={members} today="2026-10-31" /></AnnotateProvider>);
    const state = container.querySelector<HTMLElement>("[data-provisional-state]")!;
    expect(state.querySelector("[data-state-chip]")?.className).toContain("size-[88px]");
    expect(screen.getByRole("heading", { name: copy.balance.empty.title })).toBeTruthy();
    expect(screen.getByText(copy.balance.empty.description)).toBeTruthy();
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.getByRole("button", { name: copy.couple.home.empty.action })).toBeTruthy();
    // Lo dice una vez: ni «Desglose de octubre» con su «no hay gastos», ni «Liquidaciones de octubre» con su «no registraron».
    expect(screen.getAllByRole("heading")).toHaveLength(1);
    expect(screen.queryByText(copy.balance.breakdown.empty("octubre"))).toBeNull();
    expect(screen.queryByText(copy.balance.settlements.empty("octubre"))).toBeNull();
    expect(container.querySelector("[data-shared-balance]")).toBeNull();
  });
});
