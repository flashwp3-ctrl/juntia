// 008 PR B · T051 — capa: componentes (RTL). US2: lo asignado frente a lo ejecutado (08·4). Lo ejecutado y «Pagado con meta»
// llegan de `destinations`; la pantalla no los recalcula (F173-6). Datos ficticios.
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import "./test-matchers";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }), usePathname: () => "/plan/distribucion", useSearchParams: () => new URLSearchParams() }));
vi.mock("./actions", () => ({ saveDistributionAction: vi.fn(), checkDistributionWriteAction: vi.fn(), readDistributionAction: vi.fn(), readDistributionHistoryAction: vi.fn() }));

const { DistributionView } = await import("./distribution-view");
const { data, meScreen } = await import("./test-fixtures");
type Row = ReturnType<typeof meScreen>["destinations"][number];

const row = (name: string) => screen.getByRole("listitem", { name });
const withRows = (rows: Row[], over = {}) => data(meScreen({ destinations: rows, ...over }));
const day = (over: Partial<Row>): Row => ({ shown_as: "day_to_day", goal_id: null, label: null, assigned_minor: "100000000", executed_minor: "45000000", paid_with_goal_minor: null, ...over });

describe("T051 · US2 · asignado frente a ejecutado", () => {
  // «asignado y ejecutado en dos columnas con barra solo con asignación (role="img" con sus cifras; D-4)».
  it("asignado y ejecutado en dos columnas, con la barra solo cuando hay asignación", () => {
    render(<DistributionView data={withRows([day({}), { ...day({ assigned_minor: null, executed_minor: "38000000" }), shown_as: "commitments" }])} />);
    const dayRow = row("Día a día");
    expect(within(dayRow).getByText("Asignado")).toBeInTheDocument();
    expect(within(dayRow).getByText("$1.000.000")).toBeInTheDocument();
    expect(within(dayRow).getByText("$450.000")).toBeInTheDocument();
    expect(within(dayRow).getByRole("img", { name: "Asignado $1.000.000, ejecutado $450.000" })).toBeInTheDocument();
    const commitments = row("Compromisos recurrentes");
    expect(within(commitments).getByText("Sin asignación")).toBeInTheDocument();
    expect(within(commitments).getByText("$380.000")).toBeInTheDocument();
    expect(within(commitments).queryByRole("img")).toBeNull();
  });

  // «asignado de más con barra rayada y "Ejecutado: $X por encima de lo asignado", sin rojo (D-5)».
  it("ejecutado por encima de lo asignado: barra rayada y la frase, sin rojo", () => {
    render(<DistributionView data={withRows([day({ executed_minor: "130000000" })])} />);
    const dayRow = row("Día a día");
    expect(within(dayRow).getByText("Ejecutado: $300.000 por encima de lo asignado")).toBeInTheDocument();
    expect(dayRow.querySelector("[data-over]")).not.toBeNull();
    expect(dayRow.innerHTML).not.toMatch(/danger/);
  });

  // «negativo con "−", ícono y línea explicativa, "menos … pesos" en el aria-label (D-6)».
  it("ejecutado negativo: «−», ícono, línea explicativa y «menos … pesos» para el lector", () => {
    render(<DistributionView data={withRows([{ ...day({ assigned_minor: "150000000", executed_minor: "-30000000" }), shown_as: "shared" }])} />);
    const shared = row("Lo de Nosotros");
    expect(within(shared).getByText("−$300.000")).toBeInTheDocument();
    expect(within(shared).getByLabelText("Ejecutado: menos 300.000 pesos")).toBeInTheDocument();
    expect(shared.querySelector('[data-icon="minus-circle"]')).not.toBeNull();
    expect(within(shared).getByText(/Lo ejecutado es negativo/)).toBeInTheDocument();
  });

  // «"Pagado con meta · $X" bajo su destino y en ningún otro sitio, sin total (D-7)».
  it("«Pagado con meta» sale bajo su destino y en ningún otro sitio, sin total", () => {
    render(<DistributionView data={data(meScreen())} />);
    // La línea con cifra; «Cómo se lee esta vista» nombra el término sin cifra (verificación por agentes, M2).
    const lines = screen.getAllByText(/Pagado con meta ·/);
    expect(lines).toHaveLength(1);
    expect(row("Día a día")).toContainElement(lines[0]);
    expect(lines[0].closest("li")).toHaveTextContent("Pagado con meta · $400.000");
    expect(screen.getByText(/Ya está descontado de lo ejecutado: es informativo, no se suma ni se compara con lo asignado\./)).toBeInTheDocument();
  });

  // «"Otro" con "No ejecuta" (FR-036)».
  it("«Otro» lleva su nombre, la marca y «No ejecuta»", () => {
    render(<DistributionView data={data(meScreen())} />);
    const other = row("Abonos a la tarjeta");
    expect(within(other).getByText("No ejecuta")).toBeInTheDocument();
    expect(within(other).getByText("Otro")).toBeInTheDocument();
  });

  // «enlace a Recurrentes sin recuento (FR-044; R18)».
  it("enlaza a Recurrentes sin ningún recuento", () => {
    render(<DistributionView data={data(meScreen())} />);
    const link = screen.getByRole("link", { name: "Lo que está por confirmar está en Recurrentes" });
    expect(link).toHaveAttribute("href", "/plan/recurrentes/por-confirmar");
    expect(link.textContent).not.toMatch(/[0-9]/);
  });

  // «las notas fijas en "Cómo se lee esta vista" (D-21: …)».
  it("las notas fijas van en «Cómo se lee esta vista»", () => {
    render(<DistributionView data={data(meScreen())} />);
    const disclosure = screen.getByText(/Cómo se lee esta vista/).closest("details")!;
    fireEvent.click(within(disclosure).getByText(/Cómo se lee esta vista/));
    for (const note of [/«Otro» no ejecuta/, /reembolso anotado como ingreso no se descuenta/, /cuota de crédito entra completa/, /por confirmar está en Recurrentes/]) {
      expect(within(disclosure).getByText(note)).toBeInTheDocument();
    }
  });

  // «mes futuro solo con lo asignado (FR-056)».
  it("un mes futuro muestra solo lo asignado", () => {
    const future = meScreen({ month: "2027-02-01", destinations: meScreen().destinations.map((d) => ({ ...d, executed_minor: null, paid_with_goal_minor: null })) });
    render(<DistributionView data={data(future)} />);
    expect(screen.queryByText("Ejecutado")).toBeNull();
    expect(screen.queryByRole("img", { name: /ejecutado/ })).toBeNull();
    expect(screen.getAllByText("Asignado").length).toBeGreaterThan(0);
  });

  // «El cliente no recalcula lo ejecutado ni "Pagado con meta": los muestra desde destinations».
  it("muestra lo ejecutado tal como llega, sin recalcularlo", () => {
    render(<DistributionView data={withRows([day({ executed_minor: "12345600", paid_with_goal_minor: "7700" })])} />);
    expect(within(row("Día a día")).getByText("$123.456")).toBeInTheDocument();
    expect(within(row("Día a día")).getByText(/Pagado con meta · \$77/)).toBeInTheDocument();
  });

  // Verificación por agentes (15 dic 2026): con todo el gasto pagado con meta, lo ejecutado es $0; «Sin movimientos»
  // contradecía la línea «Pagado con meta» que va debajo.
  it("ejecutado $0 porque una meta pagó todo: muestra $0, no «Sin movimientos»", () => {
    render(<DistributionView data={withRows([day({ executed_minor: "0", paid_with_goal_minor: "100000000" })])} />);
    expect(within(row("Día a día")).getByText("$0")).toBeInTheDocument();
    expect(within(row("Día a día")).queryByText("Sin movimientos")).toBeNull();
    expect(within(row("Día a día")).getByText(/Pagado con meta · \$1\.000\.000/)).toBeInTheDocument();
  });

  it("ejecutado $0 sin pagos con meta: «Sin movimientos»", () => {
    render(<DistributionView data={withRows([day({ executed_minor: "0", paid_with_goal_minor: null })])} />);
    expect(within(row("Día a día")).getByText("Sin movimientos")).toBeInTheDocument();
  });
});
