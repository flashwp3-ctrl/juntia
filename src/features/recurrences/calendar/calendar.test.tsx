// 007 PR B2 · T086 — capa: componentes (Vitest, proyecto components). El calendario de lo previsto (07·6; FR-040–FR-044; P-6).
// En móvil, lista por fecha con flechas de mes, sin cuadrícula; en escritorio, lista ancha con panel. El mes actual y el
// siguiente por defecto, con `?vista=calendario&mes=AAAA-MM`. Cada instancia con su fecha, nombre, importe, estado y «7 de 24»
// solo con N (C-5). Confirmar, vincular u omitir con las hojas de A2b; lo real no aparece (FR-044). En Yo, lo de la pareja en una
// línea aparte, nunca sumado. Datos ficticios de contracts/dataset.md.
import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/lib/copy/es";
import { members, minor, TODAY } from "../occurrence-fixtures";
import type { RuleView } from "../model";
import { row, rule, totalRaw } from "./calendar-fixtures";
import { calendarHref, calendarMonthsOf, expenseTotalView, firstMonth, lastDay, rulesNeedingHistory, versionConditionsOf, type CalendarMonth } from "./calendar-model";

const choose = vi.fn();
vi.mock("@/components/shell/context-selector", () => ({ useOptionalContextChoice: () => ({ choose }) }));
vi.mock("../confirm-sheet", () => ({ ConfirmSheet: ({ target }: { target: { name: string; position: number } }) => <div role="dialog" aria-label={`Hoja confirmar ${target.name} ${target.position}`} /> }));
vi.mock("../link-sheet", () => ({ LinkSheet: ({ target }: { target: { name: string; position: number } }) => <div role="dialog" aria-label={`Hoja vincular ${target.name} ${target.position}`} /> }));
vi.mock("../skip-sheet", () => ({ SkipSheet: ({ target }: { target: { name: string; position: number } }) => <div role="dialog" aria-label={`Hoja omitir ${target.name} ${target.position}`} /> }));

const { Calendar } = await import("./calendar");

const c = copy.recurrences.calendar;
const a = copy.recurrences.occurrence.actions;

// 07·6b: noviembre de Sara en Yo (D-1 y D-2 de contracts/dataset.md, importes hipotéticos).
const gimnasio = rule({ name: "Gimnasio", amount: { kind: "fixed", minor: minor(120_000) }, nextPosition: 12 });
const cuota = rule({ name: "Cuota inicial del apartamento", total: 24, amount: { kind: "fixed", minor: minor(2_000_000) }, nextPosition: 8 });
const celular = rule({ name: "Plan de celular", amount: { kind: "fixed", minor: minor(65_000) }, nextPosition: 9 });
const peluqueria = rule({ name: "Peluquería", amount: { kind: "range", min: minor(60_000), max: minor(90_000) }, nextPosition: 4 });
const salario = rule({ name: "Salario", kind: "income", categoryId: null, certainty: "fixed", incomeType: "usual", amount: { kind: "fixed", minor: minor(2_600_000) }, nextPosition: 21 });
const viejo = rule({ name: "Arriendo del local", currentVersionNo: 2, nextPosition: 3 });
const rules = new Map<string, RuleView>([gimnasio, cuota, celular, peluqueria, salario, viejo].map((r) => [r.id, r]));
const rows = [
  row(gimnasio, { planned_date: "2026-11-01", position: 11, state: "pending" }),
  row(celular, { planned_date: "2026-11-08", position: 8, state: "confirmed", effective_transaction_id: "99999999-9999-4999-8999-999999999999" }),
  row(cuota, { planned_date: "2026-11-10", position: 7, state: "pending" }),
  row(viejo, { planned_date: "2026-11-12", position: 2, version_no: 1, state: "pending" }),
  row(salario, { planned_date: "2026-11-15", position: 21, state: "forecast" }),
  row(peluqueria, { planned_date: "2026-11-28", position: 4, state: "forecast" }),
  row(salario, { planned_date: "2026-11-30", position: 22, state: "forecast" }),
  row(gimnasio, { planned_date: "2026-12-01", position: 12, state: "forecast" }),
];
const totals = [expenseTotalView(totalRaw({ fixed: [3, 2_158_900], range: [1, 60_000, 90_000] })), expenseTotalView(totalRaw({ fixed: [1, 120_000] }))];
const months = (over: { couple?: number | null; totals?: typeof totals } = {}) =>
  calendarMonthsOf("2026-11", rows, rules, new Map(), over.totals ?? totals, over.couple === null ? null : [...Array(over.couple ?? 4).keys()].map(() => row(rule({ context: "us" }), { planned_date: "2026-11-05" })));
const view = (m: CalendarMonth[] = months(), context: "me" | "us" = "me") =>
  render(<Calendar context={context} first="2026-11" months={m} today={TODAY} members={members} />);
// WCAG 2.5.3 (gate de #161): el nombre de una fila elegible sale de su contenido y EMPIEZA con «{nombre} · {fecha}».
const chosen = (name: string, date: string) => new RegExp(`^${c.choose(name, date).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`);
const panel = () => screen.getByRole("region", { name: c.selected });

beforeEach(() => choose.mockReset());

describe("07·6 · mes y navegación (FR-041)", () => {
  it("por defecto, el mes actual y el siguiente; ?mes elige el primero y uno inválido vuelve al actual", () => {
    expect(firstMonth(null, TODAY)).toBe("2026-11");
    expect(firstMonth("2027-02", TODAY)).toBe("2027-02");
    expect(firstMonth("2027-13", TODAY)).toBe("2026-11");
    expect(lastDay("2026-02")).toBe("2026-02-28");
    view();
    expect(screen.getByRole("heading", { name: "Noviembre 2026" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Diciembre 2026" })).toBeTruthy();
  });

  it("las flechas de mes cambian el primer mes por la URL (?vista=calendario&mes=AAAA-MM)", () => {
    view();
    expect(screen.getByRole("link", { name: c.prev }).getAttribute("href")).toBe(calendarHref("2026-10"));
    expect(screen.getByRole("link", { name: c.next }).getAttribute("href")).toBe(calendarHref("2026-12"));
    expect(calendarHref("2026-12")).toBe("/plan/recurrentes?vista=calendario&mes=2026-12");
  });

  it("es una lista por fecha, sin cuadrícula: ningún grid ni table", () => {
    view();
    expect(screen.queryByRole("grid")).toBeNull();
    expect(screen.queryByRole("table")).toBeNull();
    const days = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(days.slice(0, 2)).toEqual(["Dom 1 nov", "Dom 8 nov"]);
  });
});

describe("07·6 · cada instancia (FR-042)", () => {
  it("nombre, importe según su forma y estado; «7 de 24» solo con N y sin «cuota» en el indicador (C-5)", () => {
    view();
    const list = screen.getByRole("region", { name: "Noviembre 2026" });
    expect(within(list).getAllByText("Cuota inicial del apartamento").length).toBeGreaterThan(0);
    expect(within(list).getByText(copy.recurrences.position(7, 24))).toBeTruthy();
    expect(list.textContent).not.toMatch(/cuota 7 de 24/i);
    expect(list.textContent).toContain("$2.000.000");
    expect(list.textContent?.replace(/ /g, " ")).toMatch(/Entre \$60\.000 y \$90\.000/);
    expect(within(list).getAllByText(copy.recurrences.occurrenceState.forecast).length).toBeGreaterThan(0);
  });

  it("lo confirmado enlaza a Actividad; el calendario no pinta movimientos reales sin instancia (FR-044)", () => {
    view();
    const list = screen.getByRole("region", { name: "Noviembre 2026" });
    // B10: el enlace dice de qué fila es, tras el texto visible.
    expect(within(list).getByRole("link", { name: `${copy.recurrences.detail.seeActivity} ${c.of("Plan de celular", "8 nov")}` }).getAttribute("href")).toBe("/actividad/99999999-9999-4999-8999-999999999999");
    // Solo las 7 instancias de noviembre; ninguna fila sale de otro lado.
    expect(within(list).getAllByRole("listitem")).toHaveLength(7);
  });
});

// Verificación por agentes (15 dic 2026): M1, M1b, B1 y B10 sobre 07·6a.
describe("07·6a · tipo de la fila, resumen del mes y nombres accesibles", () => {
  const goal = rule({ name: "Aporte a Fondo de emergencia", kind: "goal_contribution", categoryId: null, goalId: "g1", nextPosition: 3 });
  const extra = [row(goal, { planned_date: "2026-11-01", position: 2, state: "pending" })];
  const withGoal = () => calendarMonthsOf("2026-11", [...extra, ...rows], new Map([...rules, [goal.id, goal]]), new Map(), totals, null);

  it("M1: el ingreso dice «Ingreso habitual», el aporte «Solo tú lo ves» y el gasto «Gasto» solo para el lector de pantalla", () => {
    view(withGoal());
    const k = c.kindLine;
    const salario15 = screen.getByRole("button", { name: chosen("Salario", "15 nov") });
    expect(within(salario15).getByText(k.income.usual)).toBeTruthy();
    expect(salario15.textContent).toContain(k.income.usual);
    const aporte = screen.getByRole("button", { name: chosen("Aporte a Fondo de emergencia", "1 nov") });
    expect(within(aporte).getByText(k.onlyYou)).toBeTruthy();
    expect(aporte.textContent).toContain(k.goal_contribution);
    const gym = screen.getByRole("button", { name: chosen("Gimnasio", "1 nov") });
    const hidden = within(gym).getByText(k.expense, { exact: false });
    expect(hidden.className).toContain("sr-only");
  });

  it("M1: el tipo está en el nombre accesible de la fila, y la fecha va una sola vez", () => {
    view();
    const salario = screen.getByRole("button", { name: chosen("Salario", "15 nov") });
    const name = (salario.textContent ?? "").replace(/ /g, " ");
    expect(name).toContain(c.kindLine.income.usual);
    expect(name.match(/15 nov/g)).toHaveLength(1);
    const gym = screen.getByRole("button", { name: chosen("Gimnasio", "1 nov") });
    expect(gym.textContent).toContain(c.kindLine.expense);
    expect(gym.textContent?.match(/1 nov/g)).toHaveLength(1);
  });

  it("M1: lo no confirmado lleva el glifo de su categoría dentro de la ficha punteada, no el mismo ícono para todo", () => {
    const { container } = view(withGoal());
    const glyphs = [...container.querySelectorAll("[data-forecast-mark]")].map((el) => el.getAttribute("data-glyph"));
    expect(glyphs).toContain("piggy-bank");
    expect(glyphs).toContain("arrow-down-left");
    expect(glyphs).toContain("house-line");
    expect(glyphs).not.toContain("repeat");
  });

  it("M1b: bajo el título de cada mes, el resumen por estado, sin importes", () => {
    view();
    const nov = screen.getByRole("region", { name: "Noviembre 2026" });
    expect(within(nov).getByText("3 por confirmar · 3 previstas · 1 confirmada")).toBeTruthy();
    const dic = screen.getByRole("region", { name: "Diciembre 2026" });
    expect(within(dic).getByText("1 prevista")).toBeTruthy();
  });

  it("M1b: un mes vacío no lleva resumen (lo dice su vacío)", () => {
    view(calendarMonthsOf("2026-11", [], rules, new Map(), [null, null], null), "us");
    expect(screen.queryByText(/por confirmar ·|prevista/)).toBeNull();
  });

  it("B10: Confirmar, Vincular y Omitir nombran el pago y la fecha", () => {
    view();
    const p = panel();
    expect(within(p).getByRole("button", { name: `${a.confirm} ${c.of("Gimnasio", "1 nov")}` })).toBeTruthy();
    expect(within(p).getByRole("button", { name: `${a.link} ${c.of("Gimnasio", "1 nov")}` })).toBeTruthy();
    expect(within(p).getByRole("button", { name: `${a.skip} ${c.of("Gimnasio", "1 nov")}` })).toBeTruthy();
  });

  it("B1: lo por confirmar elegido dice que llegó su fecha y que Juntia no sabe si se pagó; lo omitido dice qué es", () => {
    const skipped = row(peluqueria, { planned_date: "2026-11-02", position: 3, state: "skipped" });
    view(calendarMonthsOf("2026-11", [skipped, ...rows], rules, new Map(), totals, null));
    expect(within(panel()).getByText(c.pendingHelp.expense)).toBeTruthy();
    expect(screen.getByText(c.skippedRow)).toBeTruthy();
  });

  it("B1: la línea de la pareja lleva su unidad", () => {
    expect(c.couple(4)).toBe("De la pareja este mes · 4 gastos");
    expect(c.couple(1)).toBe("De la pareja este mes · 1 gasto");
  });
});

describe("07·6 · confirmar, vincular u omitir con las hojas de A2b (FR-043)", () => {
  it("en escritorio, el panel muestra la primera instancia que se puede resolver, con sus acciones (P-6)", () => {
    view();
    const p = panel();
    expect(within(p).getByText("Gimnasio")).toBeTruthy();
    fireEvent.click(within(p).getByRole("button", { name: new RegExp(`^${a.confirm}`) }));
    expect(screen.getByRole("dialog", { name: "Hoja confirmar Gimnasio 11" })).toBeTruthy();
    expect(within(p).getByRole("link", { name: c.seeRule }).getAttribute("href")).toBe(`/plan/recurrentes/${gimnasio.id}`);
  });

  it("elegir otra fila la lleva al panel y, en móvil, abre sus acciones debajo de ella", () => {
    view();
    const choice = screen.getByRole("button", { name: chosen("Cuota inicial del apartamento", "10 nov") });
    fireEvent.click(choice);
    expect(choice.getAttribute("aria-pressed")).toBe("true");
    expect(within(panel()).getByText("Cuota inicial del apartamento")).toBeTruthy();
    const item = choice.closest("li")!;
    fireEvent.click(within(item).getByRole("button", { name: new RegExp(`^${a.skip}`) }));
    expect(screen.getByRole("dialog", { name: "Hoja omitir Cuota inicial del apartamento 7" })).toBeTruthy();
  });

  it("de lo previsto, solo la siguiente de una regla activa se resuelve; las demás son solo lectura", () => {
    view();
    expect(screen.getByRole("button", { name: chosen("Salario", "15 nov") })).toBeTruthy();
    expect(screen.queryByRole("button", { name: chosen("Salario", "30 nov") })).toBeNull();
    expect(screen.queryByRole("button", { name: chosen("Plan de celular", "8 nov") })).toBeNull();
  });

  it("una instancia fijada en otra versión se resuelve en su detalle (FR-012a)", () => {
    view();
    fireEvent.click(screen.getByRole("button", { name: chosen("Arriendo del local", "12 nov") }));
    const p = panel();
    expect(within(p).getByText(c.inDetail)).toBeTruthy();
    expect(within(p).queryByRole("button", { name: new RegExp(`^${a.confirm}`) })).toBeNull();
    expect(within(p).getByRole("link", { name: c.seeRule }).getAttribute("href")).toBe(`/plan/recurrentes/${viejo.id}`);
  });
});

describe("07·6 · total, pareja y ausencias", () => {
  it("cada mes lleva su total b2, solo en el calendario", () => {
    view();
    expect(screen.getByText(copy.recurrences.total.label.me("noviembre"))).toBeTruthy();
    expect(screen.getByText(copy.recurrences.total.label.me("diciembre"))).toBeTruthy();
  });

  it("sin la tarjeta del total (su lectura falló), el calendario sigue completo y usable (Q15 (a), [V])", () => {
    view(months({ totals: [] }));
    expect(screen.queryByText(copy.recurrences.total.label.me("noviembre"))).toBeNull();
    expect(screen.getAllByRole("listitem").length).toBeGreaterThan(0);
    expect(within(panel()).getByRole("button", { name: new RegExp(`^${a.confirm}`) })).toBeTruthy();
  });

  it("en Yo, lo de la pareja va aparte con su recuento y el cambio a Nosotros, nunca sumado", () => {
    view();
    expect(screen.getAllByText(c.couple(4)).length).toBeGreaterThan(0);
    fireEvent.click(screen.getAllByRole("button", { name: c.seeUs })[0]!);
    expect(choose).toHaveBeenCalledWith("us");
  });

  it("en Nosotros no hay línea de la pareja; un mes vacío lo dice sin cifra", () => {
    const empty = calendarMonthsOf("2026-11", [], rules, new Map(), [expenseTotalView(totalRaw({})), null], null);
    view(empty, "us");
    expect(screen.queryByRole("button", { name: c.seeUs })).toBeNull();
    expect(screen.getAllByText(c.emptyUs)).toHaveLength(2);
    expect(screen.getByText(copy.recurrences.total.absence)).toBeTruthy();
  });

  it("en Yo, un mes sin recurrencias propias lo dice y sigue la línea de la pareja (07·6k)", () => {
    view(calendarMonthsOf("2026-11", [], rules, new Map(), [expenseTotalView(totalRaw({})), null], [row(rule({ context: "us" }), { planned_date: "2026-11-05" })]));
    expect(screen.getAllByText(c.emptyMe).length).toBeGreaterThan(0);
    expect(screen.getByText(c.couple(1))).toBeTruthy();
  });
});

// F161-1 (revisión de #161): una instancia de otra versión muestra la condición de SU versión, no la de la vigente.
describe("07·6 · condición de la versión efectiva (F161-1)", () => {
  const bono = rule({ name: "Bono", kind: "income", categoryId: null, certainty: "conditional", incomeType: "extraordinary", conditional: true,
    condition: "Si se renueva el contrato", currentVersionNo: 2, amount: { kind: "fixed", minor: minor(500_000) }, nextPosition: 3 });
  const fijo = rule({ name: "Arriendo", currentVersionNo: 2, nextPosition: 3 });
  const both = new Map<string, RuleView>([bono, fijo].map((r) => [r.id, r]));
  const historic = [
    row(bono, { planned_date: "2026-11-03", position: 1, version_no: 1, state: "pending", certainty: "conditional", income_type: "extraordinary" }),
    row(bono, { planned_date: "2026-11-20", position: 2, version_no: 2, state: "forecast", certainty: "conditional", income_type: "extraordinary" }),
    row(fijo, { planned_date: "2026-11-05", position: 1, version_no: 1, state: "pending" }),
  ];

  it("solo se lee el detalle de las reglas con alguna instancia condicional de otra versión (una lectura por regla)", () => {
    expect(rulesNeedingHistory(historic, both)).toEqual([bono.id]);
    expect(rulesNeedingHistory([historic[1]!], both)).toEqual([]);
    expect(versionConditionsOf([{ version_no: 1, condition_text: "Si hay utilidades" }, { version_no: 2, condition_text: "Si se renueva el contrato" }, { version_no: 3, condition_text: null }]))
      .toEqual(new Map([[1, "Si hay utilidades"], [2, "Si se renueva el contrato"], [3, null]]));
  });

  it("con dos versiones de condiciones distintas, cada instancia muestra la de su versión", () => {
    const history = new Map([[bono.id, new Map([[1, "Si hay utilidades"], [2, "Si se renueva el contrato"]])]]);
    const m = calendarMonthsOf("2026-11", historic, both, new Map(), [null, null], null, history);
    const [old, current] = m[0]!.items.filter((i) => i.view.ruleId === bono.id);
    expect(old!.view.condition).toBe("Si hay utilidades");
    expect(current!.view.condition).toBe("Si se renueva el contrato");
    view(m);
    const list = screen.getByRole("region", { name: "Noviembre 2026" });
    expect(within(list).getAllByText(copy.recurrences.detail.condition("Si hay utilidades")).length).toBeGreaterThan(0);
    expect(within(list).getAllByText(copy.recurrences.detail.condition("Si se renueva el contrato")).length).toBeGreaterThan(0);
  });

  it("sin la condición de su versión, una instancia antigua no hereda la de la vigente", () => {
    const m = calendarMonthsOf("2026-11", historic, both, new Map(), [null, null], null);
    const old = m[0]!.items.find((i) => i.view.ruleId === bono.id && i.view.versionNo === 1)!;
    expect(old.view.condition).toBeNull();
  });
});

// V3 de Alejandro en el iPhone (17 dic 2026): la fila del mes tocaba el segmentado «Calendario | Recurrentes». El calendario
// lleva el relleno superior de la vista hermana (la lista, RecurrencesLayout: pt-4, y pt-6 desde lg), y su esqueleto el mismo,
// para que no salte al cargar.
describe("V3 · separación entre el segmentado y la fila del mes", () => {
  it("el calendario y su esqueleto llevan el relleno superior de la lista", async () => {
    const { container } = view();
    const root = container.querySelector<HTMLElement>("[data-calendar]")!;
    expect(root.className).toMatch(/(^| )pt-4( |$)/);
    expect(root.className).toMatch(/(^| )lg:pt-6( |$)/);
    const { CalendarSkeleton } = await import("./calendar-skeleton");
    const skeleton = render(<CalendarSkeleton />).container.querySelector<HTMLElement>("[data-skeleton-of='recurrentes-calendario'] > [aria-hidden]")!;
    expect(skeleton.className).toMatch(/(^| )pt-4( |$)/);
    expect(skeleton.className).toMatch(/(^| )lg:pt-6( |$)/);
  });
});
