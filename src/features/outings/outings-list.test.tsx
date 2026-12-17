// 006 · T049 · Lista de planes (06·1; FR-040, FR-041; decisión 27.5). Criterio literal de tasks.md: «activos primero y después
// "Histórico"; en Yo, los personales y, aparte, "De la pareja", sin un total común, y cada plan de la pareja con su total
// compartido (27.5); en Nosotros, solo los de la pareja; siempre con el fallback».
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { copy } from "@/lib/copy/es";
import { todayInBogota } from "@/domain/transactions";
import type { OutingSummary } from "./model";
import { OutingsList } from "./outings-list";

const plan = (over: Partial<OutingSummary>): OutingSummary => ({ id: "p", scope: "couple", name: "Plan", startsOn: null, endsOn: null, budgetMinor: null,
  outingType: null, status: "active", version: 1, totalMinor: 0n, createdAt: "2026-11-01T12:00:00-05:00", ...over });
const plans = [
  plan({ id: "ctg", name: "Cartagena", outingType: "trip", startsOn: "2026-12-05", endsOn: "2026-12-09", budgetMinor: 300_000_000n, totalMinor: 240_000_000n, createdAt: "2026-11-03T12:00:00-05:00" }),
  plan({ id: "boda", name: "Boda de Ana", outingType: "event", startsOn: "2027-02-14", endsOn: "2027-02-14", budgetMinor: 80_000_000n, totalMinor: 86_000_000n }),
  plan({ id: "pueblo", scope: "me", name: "Ir al pueblo", outingType: "outing", totalMinor: 31_000_000n }),
  plan({ id: "ctg24", name: "Cartagena 2024", outingType: "trip", status: "closed", startsOn: "2024-08-18", endsOn: "2024-08-22", totalMinor: 215_000_000n }),
  plan({ id: "ceramica", scope: "me", name: "Curso de cerámica", status: "closed", startsOn: "2026-02-01", endsOn: "2026-04-30", totalMinor: 38_000_000n }),
];
const headings = () => screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);

describe("06·1 · lista e histórico", () => {
  it("en Nosotros, la tarjeta ancha (la primera) es la del plan en curso aunque haya otro más nuevo (06·1 [P])", () => {
    const today = todayInBogota();
    const current = plan({ id: "ahora", name: "En curso", startsOn: today, endsOn: today, createdAt: "2026-01-01T12:00:00-05:00" });
    const newer = plan({ id: "nuevo", name: "Más nuevo", createdAt: "2026-11-30T12:00:00-05:00" });
    render(<OutingsList plans={[newer, current]} context="us" />);
    const active = screen.getByRole("region", { name: copy.outings.list.active });
    expect(within(active).getAllByRole("link")[0]!.getAttribute("href")).toBe("/actividad/planes/ahora");
  });

  it("en Nosotros: activos de la pareja primero, después el Histórico; nada personal", () => {
    render(<OutingsList plans={plans} context="us" />);
    expect(headings()).toEqual([copy.outings.list.active, copy.outings.list.history]);
    expect(screen.queryByText("Ir al pueblo")).toBeNull();
    expect(screen.queryByText("Curso de cerámica")).toBeNull();
    const active = screen.getByRole("region", { name: copy.outings.list.active });
    expect(within(active).getAllByRole("link").map((l) => l.getAttribute("href"))).toEqual(["/actividad/planes/ctg", "/actividad/planes/boda"]);
  });
  it("en Yo: «Tuyos» y, aparte, «De la pareja», sin un total que sume las dos listas", () => {
    render(<OutingsList plans={plans} context="me" />);
    expect(headings()).toEqual([copy.outings.list.mine, copy.outings.list.ours, copy.outings.list.history]);
    expect(within(screen.getByRole("region", { name: copy.outings.list.mine })).getByText("Ir al pueblo")).toBeTruthy();
    expect(within(screen.getByRole("region", { name: copy.outings.list.ours })).getByText("Cartagena")).toBeTruthy();
    // 2.400.000 + 860.000 + 310.000 = 3.570.000: ese total común no existe.
    expect(screen.queryByText(/3\.570\.000/)).toBeNull();
  });
  it("cada plan de la pareja lleva su total compartido, con «Gastaron»; uno personal, «Gastaste»", () => {
    render(<OutingsList plans={plans} context="me" />);
    const card = screen.getByRole("link", { name: /^Cartagena5–9 dic 2026/ });
    expect(within(card).getByText("Gastaron")).toBeTruthy();
    expect(within(card).getByText("$2.400.000")).toBeTruthy();
    expect(within(screen.getByRole("link", { name: /Ir al pueblo/ })).getByText("Gastaste")).toBeTruthy();
  });
  it("presupuesto con texto y forma: «Quedan» o «Se pasaron por»; sin presupuesto, nada (DEC-R01)", () => {
    render(<OutingsList plans={plans} context="us" />);
    expect(screen.getByText("Quedan $600.000")).toBeTruthy();
    expect(screen.getByText("de $3.000.000")).toBeTruthy();
    expect(screen.getByText("Se pasaron por $60.000")).toBeTruthy();
    expect(screen.queryByText(/\$0\b/)).toBeNull();
  });
  it("siempre con el fallback: tinte por tipo e inicial, nunca una foto", () => {
    const { container } = render(<OutingsList plans={plans} context="me" />);
    const fallbacks = container.querySelectorAll("[data-outing-fallback]");
    expect(fallbacks.length).toBe(3);
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector('[data-goal-tint="travel"]')).toBeTruthy();
  });
  it("el Histórico va del más reciente al más antiguo y, en Yo, dice de quién es cada fila", () => {
    render(<OutingsList plans={plans} context="me" />);
    const history = screen.getByRole("region", { name: copy.outings.list.history });
    const rows = within(history).getAllByRole("link");
    expect(rows.map((r) => r.textContent)).toEqual([expect.stringContaining("Curso de cerámica"), expect.stringContaining("Cartagena 2024")]);
    expect(rows[0].textContent).toContain("tuyo");
    expect(rows[1].textContent).toContain("pareja");
  });
  it("sin planes: el vacío que explica qué es un plan, con «Crear plan»", () => {
    render(<OutingsList plans={[]} context="us" />);
    expect(screen.getByText(copy.outings.list.emptyTitle)).toBeTruthy();
    expect(screen.getByText(copy.outings.list.empty)).toBeTruthy();
  });
  // Vacíos añadidos (pasada visual del 16 dic 2026; «Inclúyelos también»): el vacío común, con la ficha de 88 y el ícono de plan que la
  // app ya usa (`bookmark-simple`), el título como encabezado y «Crear plan» como única acción.
  it("vacíos añadidos (Inclúyelos también) · sin planes: la ficha de 88 con el ícono de plan, el título como encabezado y una sola acción", () => {
    const { container } = render(<OutingsList plans={[]} context="us" />);
    const block = container.querySelector<HTMLElement>("[data-outings-empty]")!;
    const chip = block.querySelector<HTMLElement>("[data-state-chip]")!;
    expect(chip.className).toContain("size-[88px]");
    expect(chip.querySelector("[data-icon]")?.getAttribute("data-icon")).toBe("bookmark-simple");
    expect(within(block).getByRole("heading", { name: copy.outings.list.emptyTitle })).toBeTruthy();
    // Una sola acción, por su nombre accesible: el Button del sistema lleva en su marcado la cara de carga (oculta), que `textContent` también lee.
    expect(within(block).getAllByRole("button")).toHaveLength(1);
    expect(within(block).getByRole("button", { name: copy.outings.list.create })).toBeTruthy();
  });
  // Pedido de Alejandro (16 dic 2026): «ese boton no es consistente todos los otros son verdes». El vacío lleva la acción primaria
  // del sistema (Button `primary`, bosque lleno, `md` de 44 px), no la píldora oscura de 40 px de la cabecera de sección.
  it("sin planes: «Crear plan» es el Button primario del sistema, de 44 px, no la píldora de la cabecera", () => {
    const { container } = render(<OutingsList plans={[]} context="us" />);
    const button = within(container.querySelector<HTMLElement>("[data-outings-empty]")!).getByRole("button", { name: copy.outings.list.create });
    expect(button.className).toContain("bg-[var(--comp-button-primary-bg)]");
    expect(button.className).toContain("h-11");
    expect(button.className).not.toContain("bg-sunken");
    expect(button.className).not.toContain("rounded-full");
  });
});
