// 008 PR B · T053 — capa: componentes (RTL). US3: lo común declarado en Yo y la vista de Nosotros (08·5). La cifra propia en
// segunda persona y la del otro en tercera, nunca sumadas (US3.1; FR-024). Datos ficticios.
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import "./test-matchers";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }), usePathname: () => "/plan/distribucion", useSearchParams: () => new URLSearchParams() }));
vi.mock("./actions", () => ({ saveDistributionAction: vi.fn(), checkDistributionWriteAction: vi.fn(), readDistributionAction: vi.fn(), readDistributionHistoryAction: vi.fn() }));

const { DistributionView } = await import("./distribution-view");
const { DistributionEditor } = await import("./distribution-editor");
const { data, meScreen, usScreen } = await import("./test-fixtures");

const figures = (mine: string | null, partner: string | null) => [
  { person: "me" as const, rank: 2 as const, name: "Tomás", amount_minor: mine },
  { person: "partner" as const, rank: 1 as const, name: "Sara", amount_minor: partner },
];
const emptyUs = (mine: string | null, partner: string | null) => usScreen({ rule: null, version: null, allocations: [], destinations: [], goals: [], figures: figures(mine, partner) });

describe("T053 · US3 · Nosotros", () => {
  // «"Lo de Nosotros" en Yo solo con pareja activa (34.19)».
  it("«Lo de Nosotros» en Yo solo con pareja activa", () => {
    const { unmount } = render(<DistributionEditor data={data(meScreen({ shared_figure_minor: null }), { coupleActive: false })} variant="page" />);
    expect(screen.queryByRole("group", { name: "Lo de Nosotros" })).toBeNull();
    unmount();
    render(<DistributionEditor data={data(meScreen())} variant="page" />);
    expect(screen.getByRole("group", { name: "Lo de Nosotros" })).toHaveTextContent("Tu pareja verá esta cifra, no tu base.");
  });

  // «tarjeta "Intención" con la cifra propia en segunda persona y la del otro en tercera, sin total (D-15; US3.1)».
  it("la tarjeta «Intención»: lo tuyo en segunda persona, lo del otro en tercera, sin total", () => {
    const { container } = render(<DistributionView data={data(usScreen())} />);
    const card = screen.getByRole("region", { name: "Intención" });
    expect(within(card).getByText("Lo que planeas destinar a lo común")).toBeInTheDocument();
    expect(within(card).getByText("$1.000.000")).toBeInTheDocument();
    expect(within(card).getByText("Lo que Sara planea destinar a lo común")).toBeInTheDocument();
    expect(within(card).getByText("$1.500.000")).toBeInTheDocument();
    expect(container.textContent).not.toContain("$2.500.000");
  });

  // «"No indicó nada" frente a "indicó $0" (C-3)».
  it("«no indicó nada» no es lo mismo que «indicó $0»", () => {
    const { unmount } = render(<DistributionView data={data(emptyUs("100000000", null))} />);
    expect(screen.getByText("Sara no indicó nada para enero")).toBeInTheDocument();
    unmount();
    render(<DistributionView data={data(emptyUs("100000000", "0"))} />);
    expect(screen.queryByText(/Sara no indicó nada/)).toBeNull();
    expect(within(screen.getByRole("region", { name: "Intención" })).getByText("$0")).toBeInTheDocument();
  });

  // «"Sin asignar · parcial" nombrando a quien no indicó, y sin "Sin asignar" ni $0 si nadie declaró (FR-025; D-15)».
  it("«Sin asignar · parcial» nombra a quien no indicó", () => {
    render(<DistributionView data={data(usScreen({ figures: figures("300000000", null) }))} />);
    const card = screen.getByRole("region", { name: "Sin asignar · parcial" });
    expect(card).toHaveTextContent("Sara no indicó nada para este mes: solo cuenta lo tuyo.");
  });
  it("si nadie declaró, ni «Sin asignar» ni $0", () => {
    const { container } = render(<DistributionView data={data(usScreen({ figures: figures(null, null) }))} />);
    expect(screen.queryByRole("region", { name: /Sin asignar/ })).toBeNull();
    expect(screen.getByText("Sin cifras declaradas")).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/\$0(?![0-9.])/);
  });

  // «asignado de más en Nosotros (D-10)».
  it("asignado de más en Nosotros, en tono neutro", () => {
    render(<DistributionView data={data(usScreen({ figures: figures("100000000", "50000000") }))} />);
    const over = screen.getByText("Asignado de más").closest("[data-unassigned]")!;
    expect(over).toHaveTextContent("Asignaron $700.000 más de lo que indicaron");
    expect(over).not.toHaveAttribute("role", "alert");
  });

  // «vacío de Nosotros con las cifras por persona (34.21)».
  it("Nosotros vacío muestra las cifras por persona y el llamado", () => {
    render(<DistributionView data={data(emptyUs(null, "150000000"))} />);
    expect(screen.getByText("No indicaste nada para enero")).toBeInTheDocument();
    expect(screen.getByText("$1.500.000")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Nosotros puede repartir enero" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Crear la distribución de Nosotros" })).toHaveAttribute("href", "/plan/distribucion/editar?contexto=us&mes=2027-01");
  });

  // «la cifra del otro solo lectura con "Solo … la cambia, desde su Yo" (FR-027)».
  it("en la edición de Nosotros, la cifra del otro es de solo lectura", () => {
    render(<DistributionEditor data={data(usScreen())} variant="page" />);
    expect(screen.getByText("Solo Sara la cambia, desde su Yo.")).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: /Sara/ })).toBeNull();
    expect(screen.queryByRole("group", { name: "Lo de Nosotros" })).toBeNull();
  });

  // «ninguna marca de desactualizada en Nosotros».
  it("Nosotros nunca muestra la base desactualizada", () => {
    render(<DistributionView data={data(usScreen({ today: "2027-06-30" }))} />);
    expect(screen.queryByText(/¿Sigue igual\?/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Sigue igual" })).toBeNull();
  });
});
