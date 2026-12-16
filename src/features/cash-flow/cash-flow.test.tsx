// 011 PR B · T021 a T029 — capa: componentes (RTL). La pantalla de Flujo pintada con los casos sintéticos F1 a F11 (ficticios,
// de Ana y Beto; hoy, el 20 de diciembre de 2026): lo real y lo previsto por separado y sin combinar; Yo y Nosotros
// separados; los abonos y las cuotas de la tabla en su propia línea; los compromisos con fin sin total; los grupos de
// saldos declarados sin total ni resta; la cobertura teórica con sus supuestos; DB-B1 (pendiente frente a futura); y las
// hojas con la versión de apertura (F181-01) y el reintento con la misma clave y la misma carga (F178-02, F181-02). Más el
// barrido de términos prohibidos (DEC-R17, FR-090) en pantalla y en el copy.
import { act, cleanup, render, screen as view, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn(), back: vi.fn() }), usePathname: () => "/plan/flujo", useSearchParams: () => new URLSearchParams() }));
vi.mock("@/components/shell/context-selector", () => ({ ContextSelector: () => null, useOptionalContextChoice: () => null }));
type Outcome = { status: "ok"; value: unknown } | { status: "rejected"; error: string; currentVersion?: number; currentDeclarationId?: string | null } | { status: "unknown" };
const linkGoalAction = vi.fn<(p: Record<string, unknown>) => Promise<Outcome>>();
const unlinkGoalAction = vi.fn<(p: Record<string, unknown>) => Promise<Outcome>>();
const declareEssentialAction = vi.fn<(p: Record<string, unknown>) => Promise<Outcome>>();
const checkCashFlowWriteAction = vi.fn(async () => ({ state: "not_found" as const }));
vi.mock("./actions", () => ({ linkGoalAction, unlinkGoalAction, declareEssentialAction, checkCashFlowWriteAction }));

const { cashFlow } = await import("@/domain/cash-flow");
const { copy } = await import("@/lib/copy/es");
const { cop } = await import("@/features/credits/format");
const { buildFlowModel } = await import("./model");
const { CashFlowView } = await import("./cash-flow-view");
const { CashFlowEntry } = await import("./entry");
const cases = await import("@/domain/golden/cash-flow");
const { anaWorld, usWorld, f11World, declaration, F1, F1B, F2, F4, F5, F6, F8 } = cases;
type Input = ReturnType<typeof anaWorld>;

const c = copy.cashFlow;
const NAMES = { ana: "Ana", beto: "Beto" };
const modelOf = (input: Input) => buildFlowModel(input, cashFlow(input), NAMES, (id) => id);
const OK = { status: "ok" as const, value: { kind: "essential", declarationId: "d" } };

afterEach(cleanup);
beforeEach(() => {
  for (const f of [linkGoalAction, unlinkGoalAction, declareEssentialAction]) { f.mockReset(); f.mockResolvedValue(OK); }
  checkCashFlowWriteAction.mockClear();
});

// DEC-R17, FR-090, DEC-G04: nada que suene a dinero «libre» ni a «Total gastado».
const FORBIDDEN = [/\bdisponible\b/i, /\blibre\b(?! inversión)/i, /te alcanza/i, /puedes gastar/i, /tienes para/i, /\bmargen\b/i, /excedente/i, /sobrante/i, /est[áa]s cubiert/i, /total gastado/i];
function rendered(node: HTMLElement) {
  const labels = [...node.querySelectorAll("[aria-label]")].map((el) => el.getAttribute("aria-label")).join(" · ");
  return `${node.textContent ?? ""} · ${labels}`;
}
function sweep(node: HTMLElement, state: string) {
  for (const p of FORBIDDEN) expect(rendered(node), `${state}: ${p}`).not.toMatch(p);
}
const pane = (name: string) => view.getByRole("region", { name });
const money = (v: bigint) => cop(v);

describe("Entra y sale (T021, T022, T025, T028)", () => {
  it("F1 · Yo de Ana en diciembre: lo real y lo previsto por separado, sin ninguna cifra combinada", () => {
    const { container } = render(<CashFlowView model={modelOf(anaWorld("2026-12"))} initialSection="month" />);
    const real = pane(c.real.title);
    expect(within(real).getByText(money(F1.real.income))).toBeTruthy();
    expect(within(real).getByText(money(F1.real.expenses))).toBeTruthy();
    expect(within(real).getByText(money(F1.real.difference))).toBeTruthy();
    expect(within(real).getByText(c.real.difference.scope, { exact: false })).toBeTruthy();
    expect(within(real).getByText(money(F1.real.contributions))).toBeTruthy();
    const forecast = pane(c.forecast.title);
    expect(within(forecast).getByText(money(F1.forecast.incomeFixed))).toBeTruthy();
    expect(within(forecast).getByText(money(F1.forecast.expensesFixed))).toBeTruthy();
    expect(within(forecast).getAllByText(c.forecast.range(money(F1.forecast.expensesRange.min), money(F1.forecast.expensesRange.max))).length).toBeGreaterThan(0);
    expect(within(forecast).getByText(c.forecast.conditional("r-bono"))).toBeTruthy();
    expect(within(forecast).getByText(c.tags.apart)).toBeTruthy();
    expect(within(forecast).getAllByText(money(F1.forecast.scheduledContributions)).length).toBeGreaterThan(0);
    // Lo previsto no se cuela en lo real ni al revés.
    expect(within(real).queryByText(money(F1.forecast.incomeFixed))).toBeNull();
    for (const n of F1.forbidden) expect(container.textContent).not.toContain(money(n).slice(1));
    sweep(container, "F1");
  });

  it("F1b · un abono va en su propia fila, fuera de «Salió», y no cambia la diferencia", () => {
    const input = anaWorld("2026-12", { freeEvents: [{ id: "ev-abono", kind: "prepayment", date: F1B.prepaymentDate, createdAt: "2026-12-15T10:00:00.000000Z", amount: F1B.prepayment, mode: "term", author: "ana" }] });
    render(<CashFlowView model={modelOf(input)} initialSection="month" />);
    const real = pane(c.real.title);
    expect(within(real).getByText(c.real.prepayments.title)).toBeTruthy();
    expect(within(real).getByText(money(F1.real.expenses))).toBeTruthy();
    expect(within(real).getByText(money(F1B.prepayment))).toBeTruthy();
    expect(real.textContent).not.toContain(money(F1B.forbiddenDifference).slice(1));
  });

  it("F2 · «Tu parte de lo de Nosotros» va aparte y nunca sumada a lo tuyo", () => {
    const { container } = render(<CashFlowView model={modelOf(anaWorld("2026-12"))} initialSection="month" />);
    const share = view.getByRole("region", { name: c.yourShare.title });
    expect(within(share).getByText(c.yourShare.tag)).toBeTruthy();
    expect(within(share).getByText(money(F2.share.ana.real))).toBeTruthy();
    expect(container.textContent).not.toContain(money(F2.forbiddenCombined).slice(1));
  });

  it("F2 · Nosotros: sin ingresos compartidos, los gastos de la pareja y nada del Yo de nadie", () => {
    const { container } = render(<CashFlowView model={modelOf(usWorld("2026-12"))} initialSection="month" />);
    const real = pane(c.real.title);
    expect(within(real).getByText(c.real.noShared)).toBeTruthy();
    expect(within(real).getByText(money(F2.real.expenses))).toBeTruthy();
    expect(container.textContent).not.toContain(money(F1.real.income).slice(1));
    expect(view.queryByRole("region", { name: c.yourShare.title })).toBeNull();
    sweep(container, "F2 us");
  });

  it("F4 · enero: la cuota según la tabla del crédito en su propia línea, sin sumarse a «Sale», y el vencimiento como aviso", () => {
    const { container } = render(<CashFlowView model={modelOf(anaWorld("2027-01"))} initialSection="month" />);
    const forecast = pane(c.forecast.futureTitle("enero"));
    expect(within(forecast).getByText(c.forecast.table.title)).toBeTruthy();
    expect(within(forecast).getByText(money(F4.me.table))).toBeTruthy();
    expect(within(forecast).getByText(money(F4.me.expensesFixed))).toBeTruthy();
    expect(container.textContent).not.toContain(money(F4.me.expensesFixed + F4.me.table).slice(1));
    expect(view.getByText(c.forecast.maturity.body, { exact: false })).toBeTruthy();
    expect(view.queryByRole("region", { name: c.real.title })).toBeNull();
    sweep(container, "F4");
  });

  it("F3b · Nosotros en enero con la recurrencia desvinculada y activa: posible doble registro, sin combinar", () => {
    const { container } = render(<CashFlowView model={modelOf(usWorld("2027-01", "ana", { housingRule: "active" }))} initialSection="month" />);
    expect(view.getByText(c.forecast.possibleDouble.title)).toBeTruthy();
    expect(view.getByRole("link", { name: c.forecast.possibleDouble.action })).toBeTruthy();
    expect(container.textContent).not.toContain("4.826.716");
  });

  it("F5 · noviembre (mes pasado): solo lo real y cuántas quedaron por confirmar, sin importes", () => {
    render(<CashFlowView model={modelOf(anaWorld("2026-11"))} initialSection="month" />);
    expect(within(pane(c.real.title)).getByText(money(F5.income))).toBeTruthy();
    expect(view.getByText(c.forecast.pastCount(F5.unresolved, "noviembre"))).toBeTruthy();
    expect(view.getByText(c.month.past)).toBeTruthy();
  });

  it("DB-B1 · una instancia cuya fecha ya llegó se ve pendiente; una posterior a hoy, no", () => {
    render(<CashFlowView model={modelOf(anaWorld("2026-12"))} initialSection="month" />);
    const list = view.getByRole("list", { name: c.forecast.instances });
    const prima = within(list).getByText("r-prima").closest("li")!;
    expect(prima.querySelector("[data-pending]")?.textContent).toBe(c.forecast.instance.pendingToday);
    const internet = within(list).getAllByRole("listitem").find((li) => li.textContent?.includes("22 dic"))!;
    expect(internet.querySelector("[data-pending]")).toBeNull();
  });

  it("F11 · compromisos con fin: una línea por compromiso, desde este mes, y las cuotas pasadas sin resolver aparte", () => {
    const { container } = render(<CashFlowView model={modelOf(f11World("2026-12", "ana", "us", "g"))} initialSection="month" />);
    const card = view.getByRole("region", { name: c.commitments.title });
    expect(within(card).getByText(c.commitments.remaining(12))).toBeTruthy();
    expect(within(card).getByText(money(18_000_000n))).toBeTruthy();
    expect(within(card).getByText(c.commitments.past)).toBeTruthy();
    sweep(container, "F11g");
  });

  it("el selector de mes llega hasta el mes en curso + 12 y explica el tope", () => {
    render(<CashFlowView model={modelOf(anaWorld(F4.lastOpenable))} initialSection="month" />);
    expect(view.getByRole("button", { name: c.month.nextNone }).getAttribute("aria-disabled")).toBe("true");
    expect(view.getByText(c.month.future(12))).toBeTruthy();
  });

  it("11·1i · vacío: qué es Flujo, el camino a Recurrentes y que solo lee", () => {
    const base = anaWorld("2026-12");
    const empty = { ...base, movements: [], occurrences: [], versions: [], credits: [], goals: [], accounts: [], links: [], essential: [] };
    const { container } = render(<CashFlowView model={modelOf(empty)} initialSection="month" />);
    expect(view.getByRole("heading", { name: c.empty.title })).toBeTruthy();
    expect(view.getByRole("link", { name: c.empty.recurrence })).toBeTruthy();
    expect(view.getByText(c.empty.readOnly)).toBeTruthy();
    expect(container.textContent).not.toMatch(/\$0\b/);
  });

  // Vacíos añadidos (pasada visual del 16 dic 2026; decisión de los fundadores, «Inclúyelos también»): sustituye lo que dibujaba 11·1i
  // (ficha de 56, tarjeta y dos botones) por la regla general de los vacíos: ficha de 88, sin tarjeta y una sola acción
  // principal; «Crear una recurrencia» queda como enlace de texto.
  it("vacíos añadidos (Inclúyelos también) · vacío: la ficha de 88 sin tarjeta, «Anotar un movimiento» como única acción y Recurrentes como enlace de texto", async () => {
    const { AnnotateProvider } = await import("@/features/expenses/annotate-provider");
    const base = anaWorld("2026-12");
    const empty = { ...base, movements: [], occurrences: [], versions: [], credits: [], goals: [], accounts: [], links: [], essential: [] };
    const { container } = render(<AnnotateProvider actions={{ create: vi.fn(), update: vi.fn(), voidTransaction: vi.fn() }}><CashFlowView model={modelOf(empty)} initialSection="month" /></AnnotateProvider>);
    const block = container.querySelector<HTMLElement>("[data-flow-empty]")!;
    expect(block.className).not.toMatch(/bg-|rounded|shadow|border/);
    const chip = block.querySelector<HTMLElement>("[data-state-chip]")!;
    expect(chip.className).toContain("size-[88px]");
    expect(chip.className).toContain("rounded-[28px]");
    expect(within(block).getAllByRole("button").map((button) => button.getAttribute("data-variant"))).toEqual(["primary"]);
    expect(within(block).getByRole("button", { name: c.empty.annotate })).toBeTruthy();
    const recurrence = within(block).getByRole("link", { name: c.empty.recurrence });
    expect(recurrence.className).toContain("underline");
    expect(recurrence.className).not.toMatch(/shadow|bg-raised/);
  });

  // Revisión temprana del PR #208: el vacío es la ausencia de datos, no la de movimientos reales. Con recurrentes, créditos o
  // compromisos previstos y ningún movimiento real, Flujo muestra lo previsto y no el vacío (model.ts, «Vacío (11·1i)»).
  // Son guardas de comportamiento existente: `model.empty` ya lo decidía así antes de este PR; no detectan el cambio.
  const NO_DATA = { movements: [], occurrences: [], versions: [], credits: [], goals: [], accounts: [], links: [], essential: [], commitments: [] };
  const expectNotEmpty = (input: Input) => {
    const model = modelOf(input);
    expect(model.empty).toBe(false);
    const { container } = render(<CashFlowView model={model} initialSection="month" />);
    expect(container.querySelector("[data-flow-empty]")).toBeNull();
    expect(view.queryByRole("heading", { name: c.empty.title })).toBeNull();
    return container;
  };
  it("vacíos añadidos (Inclúyelos también) · guarda de comportamiento existente · solo recurrentes previstas, sin ningún movimiento real: no es el vacío", () => {
    const base = anaWorld("2026-12");
    expectNotEmpty({ ...base, ...NO_DATA, occurrences: base.occurrences, versions: base.versions });
  });
  it("vacíos añadidos (Inclúyelos también) · guarda de comportamiento existente · solo un crédito con su cuota de la tabla por venir (enero), sin ningún movimiento real: no es el vacío", () => {
    // En diciembre la cuota del crédito libre ya venció antes de hoy (el 20): ahí no hay nada que mostrar y el vacío es correcto.
    const base = anaWorld("2027-01");
    expectNotEmpty({ ...base, ...NO_DATA, credits: base.credits });
  });
  it("vacíos añadidos (Inclúyelos también) · guarda de comportamiento existente · solo un compromiso por cuotas, sin el movimiento confirmado: no es el vacío", () => {
    const base = f11World("2026-12", "ana", "us", "c");
    expect(base.movements).toEqual([]);
    expectNotEmpty(base);
  });
});

describe("Dónde está el dinero y cobertura (T024, T026, T027)", () => {
  it("F6 · cuatro grupos con sus saldos declarados, sin total de los grupos ni resta de lo previsto", () => {
    const { container } = render(<CashFlowView model={modelOf(anaWorld("2026-12"))} initialSection="money" />);
    for (const g of F6.groups) {
      const region = view.getByRole("region", { name: c.money.groups[g.key] });
      expect(within(region).getAllByText(money(g.total)).length).toBeGreaterThan(0);
    }
    for (const n of F6.forbidden) expect(container.textContent).not.toContain(money(n).slice(1));
    expect(view.getByText(c.money.noBalance)).toBeTruthy();
    expect(view.getAllByText(c.money.noSum).length).toBeGreaterThan(0);
    sweep(container, "F6");
  });

  it("F8a · cobertura teórica: la cifra, la marca «Teórica» y los dos supuestos", () => {
    render(<CashFlowView model={modelOf(anaWorld("2026-12"))} initialSection="money" />);
    const card = view.getByRole("region", { name: c.coverage.title });
    expect(within(card).getByText(c.coverage.months("1", "3"))).toBeTruthy();
    expect(within(card).getByText(c.coverage.tag)).toBeTruthy();
    expect(within(card).getByText(c.coverage.assumptions)).toBeTruthy();
    expect(within(card).getByText(c.coverage.explain)).toBeTruthy();
  });

  it("F8c · sin gasto esencial: «Sin cobertura» y el camino para declararlo", () => {
    render(<CashFlowView model={modelOf(anaWorld("2026-12", { essential: [] }))} initialSection="money" />);
    expect(view.getByText(c.coverage.noDeclaration.title)).toBeTruthy();
    expect(view.getByRole("button", { name: c.coverage.noDeclaration.action })).toBeTruthy();
  });

  it("F8f · sin metas de emergencia: «Sin cobertura» y el camino a Metas", () => {
    render(<CashFlowView model={modelOf(anaWorld("2026-12", { goals: [] }))} initialSection="money" />);
    expect(view.getByText(c.coverage.noGoal.title)).toBeTruthy();
    expect(view.getByRole("link", { name: c.coverage.noGoal.action })).toBeTruthy();
  });

  it("F6b · Yo de Ana: «tu parte» de las cuentas de Nosotros va aparte", () => {
    render(<CashFlowView model={modelOf(anaWorld("2026-12"))} initialSection="money" />);
    const share = view.getByRole("region", { name: c.yourShare.title });
    expect(within(share).getByText(money(cases.F6B.ana.term))).toBeTruthy();
  });

  it("11·2d · sin cuentas: lleva a Patrimonio y la cobertura sigue", () => {
    const base = anaWorld("2026-12");
    render(<CashFlowView model={modelOf({ ...base, accounts: [] })} initialSection="money" />);
    expect(view.getByText(c.money.noAccounts.title)).toBeTruthy();
    expect(view.getByRole("region", { name: c.coverage.title })).toBeTruthy();
  });
});

describe("hojas (T024, T026; F178-02, F181-01, F181-02)", () => {
  it("gasto esencial: se envía con la vigente congelada al abrir, y «Reintentar» repite la misma clave y la misma carga", async () => {
    const user = userEvent.setup();
    declareEssentialAction.mockResolvedValueOnce({ status: "unknown" }).mockResolvedValueOnce(OK);
    render(<CashFlowView model={modelOf(anaWorld("2026-12"))} initialSection="money" />);
    await user.click(view.getByRole("button", { name: c.coverage.change }));
    const dialog = await view.findByRole("dialog");
    await user.type(within(dialog).getByLabelText(c.essentialSheet.amount), "2000000");
    await user.click(within(dialog).getByRole("button", { name: c.essentialSheet.save }));
    await within(dialog).findByRole("button", { name: copy.writes.retry });
    const first = declareEssentialAction.mock.calls[0][0];
    expect(first).toMatchObject({ context: "me", amount: "2000000", expectedCurrentId: "ess-ana" });
    expect(typeof first.idempotencyKey).toBe("string");
    await user.click(within(dialog).getByRole("button", { name: copy.writes.retry }));
    await waitFor(() => expect(declareEssentialAction).toHaveBeenCalledTimes(2));
    expect(declareEssentialAction.mock.calls[1][0]).toEqual(first);
  });

  it("gasto esencial: la vigente de apertura no cambia aunque los datos se refresquen detrás de la hoja (F181-01)", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<CashFlowView model={modelOf(anaWorld("2026-12"))} initialSection="money" />);
    await user.click(view.getByRole("button", { name: c.coverage.change }));
    const newer = anaWorld("2026-12", { essential: [...cases.ESSENTIAL, declaration("ess-ana-2", "me", 2_100_000n, "2026-12-10")] });
    rerender(<CashFlowView model={modelOf(newer)} initialSection="money" />);
    const dialog = await view.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: c.essentialSheet.keep }));
    await waitFor(() => expect(declareEssentialAction).toHaveBeenCalledTimes(1));
    expect(declareEssentialAction.mock.calls[0][0]).toMatchObject({ expectedCurrentId: "ess-ana", amount: F8.a.essential.toString() });
  });

  it("gasto esencial: JT905 pide cargar el vigente; el botón espera al modelo nuevo y el envío siguiente lleva la vigente nueva (M2)", async () => {
    const user = userEvent.setup();
    declareEssentialAction.mockResolvedValueOnce({ status: "rejected", error: "cashFlowEssentialConflict", currentDeclarationId: "ess-ana-2" });
    const { rerender } = render(<CashFlowView model={modelOf(anaWorld("2026-12"))} initialSection="money" />);
    await user.click(view.getByRole("button", { name: c.coverage.change }));
    const dialog = await view.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: c.essentialSheet.keep }));
    expect(await within(dialog).findByText(c.essentialSheet.conflict)).toBeTruthy();
    // Sin modelo nuevo, «Cargar el vigente» espera: volvería a montar la hoja con lo viejo.
    expect(within(dialog).queryByRole("button", { name: c.essentialSheet.reload })).toBeNull();
    const newer = anaWorld("2026-12", { essential: [...cases.ESSENTIAL, declaration("ess-ana-2", "me", 2_100_000n, "2026-12-10")] });
    rerender(<CashFlowView model={modelOf(newer)} initialSection="money" />);
    await user.click(await within(dialog).findByRole("button", { name: c.essentialSheet.reload }));
    await user.click(await within(view.getByRole("dialog")).findByRole("button", { name: c.essentialSheet.keep }));
    await waitFor(() => expect(declareEssentialAction).toHaveBeenCalledTimes(2));
    expect(declareEssentialAction.mock.calls[1][0]).toMatchObject({ expectedCurrentId: "ess-ana-2", amount: "2100000" });
    expect(declareEssentialAction.mock.calls[1][0].idempotencyKey).not.toBe(declareEssentialAction.mock.calls[0][0].idempotencyKey);
  });

  it("gasto esencial (M1): tras «desconocido», un rechazo de sesión al reintentar no borra el desconocido ni su carga", async () => {
    const user = userEvent.setup();
    declareEssentialAction.mockResolvedValueOnce({ status: "unknown" }).mockResolvedValueOnce({ status: "rejected", error: "notAuthenticated" }).mockResolvedValueOnce(OK);
    render(<CashFlowView model={modelOf(anaWorld("2026-12"))} initialSection="money" />);
    await user.click(view.getByRole("button", { name: c.coverage.change }));
    const dialog = await view.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: c.essentialSheet.keep }));
    await user.click(await within(dialog).findByRole("button", { name: copy.writes.retry }));
    expect(await within(dialog).findByText(c.errors.notAuthenticated, { exact: false })).toBeTruthy();
    expect(within(dialog).getByRole("button", { name: copy.writes.retry })).toBeTruthy();
    await user.click(within(dialog).getByRole("button", { name: copy.writes.retry }));
    await waitFor(() => expect(declareEssentialAction).toHaveBeenCalledTimes(3));
    const [first, second, third] = declareEssentialAction.mock.calls.map((call) => call[0]);
    expect(second).toEqual(first);
    expect(third).toEqual(first);
  });

  it("«desconocido» no cierra la hoja, y «Comprobar estado» la cierra si la escritura se hizo", async () => {
    const user = userEvent.setup();
    linkGoalAction.mockResolvedValueOnce({ status: "unknown" });
    checkCashFlowWriteAction.mockResolvedValueOnce({ state: "completed", value: { kind: "link", goalId: "g-viaje", itemId: "a-ahorros", version: 1 } } as never);
    render(<CashFlowView model={modelOf(anaWorld("2026-12"))} initialSection="money" />);
    await user.click(within(view.getByRole("region", { name: c.money.groups.on_demand })).getAllByRole("button", { name: c.money.earmark.link })[0]);
    const dialog = await view.findByRole("dialog");
    await user.click(within(dialog).getByRole("radio", { name: /g-viaje/ }));
    await user.click(within(dialog).getByRole("button", { name: c.linkSheet.save }));
    await within(dialog).findByRole("button", { name: copy.writes.retry });
    await user.keyboard("{Escape}");
    expect(view.getByRole("dialog")).toBeTruthy();
    await user.click(within(dialog).getByRole("button", { name: copy.writes.check }));
    await waitFor(() => expect(checkCashFlowWriteAction).toHaveBeenCalledWith({ action: "link_goal_to_account", idempotencyKey: linkGoalAction.mock.calls[0][0].idempotencyKey }));
    expect(await view.findByText(c.linkSheet.saved)).toBeTruthy();
    await waitFor(() => expect(view.queryByRole("dialog")).toBeNull());
  });

  it("vincular una meta: «Reintentar» tras «desconocido» reenvía la misma clave y la misma carga", async () => {
    const user = userEvent.setup();
    linkGoalAction.mockResolvedValueOnce({ status: "unknown" }).mockResolvedValueOnce({ status: "ok", value: { kind: "link", goalId: "g-viaje", itemId: "a-ahorros", version: 1 } });
    render(<CashFlowView model={modelOf(anaWorld("2026-12"))} initialSection="money" />);
    await user.click(within(view.getByRole("region", { name: c.money.groups.on_demand })).getAllByRole("button", { name: c.money.earmark.link })[0]);
    const dialog = await view.findByRole("dialog");
    await user.click(within(dialog).getByRole("radio", { name: /g-viaje/ }));
    await user.click(within(dialog).getByRole("button", { name: c.linkSheet.save }));
    await user.click(await within(dialog).findByRole("button", { name: copy.writes.retry }));
    await waitFor(() => expect(linkGoalAction).toHaveBeenCalledTimes(2));
    expect(linkGoalAction.mock.calls[1][0]).toEqual(linkGoalAction.mock.calls[0][0]);
  });

  it("quitar el vínculo: «Reintentar» tras «desconocido» reenvía la misma clave y la misma carga", async () => {
    const user = userEvent.setup();
    unlinkGoalAction.mockResolvedValueOnce({ status: "unknown" }).mockResolvedValueOnce({ status: "ok", value: { kind: "link", goalId: "g-viaje", itemId: null, version: 4 } });
    render(<CashFlowView model={modelOf(anaWorld("2026-12", { links: [{ goalId: "g-viaje", itemId: "a-ahorros", version: 3 }] as never }))} initialSection="money" />);
    await user.click(view.getByRole("button", { name: c.money.earmark.unlink("g-viaje") }));
    const dialog = await view.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: c.linkSheet.unlinkAction }));
    await user.click(await within(dialog).findByRole("button", { name: copy.writes.retry }));
    await waitFor(() => expect(unlinkGoalAction).toHaveBeenCalledTimes(2));
    expect(unlinkGoalAction.mock.calls[1][0]).toEqual(unlinkGoalAction.mock.calls[0][0]);
  });

  it("quitar el vínculo (A1): JT903, el modelo nuevo y «Cargar lo vigente»: el segundo envío lleva la versión 4", async () => {
    const user = userEvent.setup();
    unlinkGoalAction.mockResolvedValueOnce({ status: "rejected", error: "cashFlowLinkConflict", currentVersion: 4 });
    const at = (version: number) => modelOf(anaWorld("2026-12", { links: [{ goalId: "g-viaje", itemId: "a-ahorros", version }] as never }));
    const { rerender } = render(<CashFlowView model={at(3)} initialSection="money" />);
    await user.click(view.getByRole("button", { name: c.money.earmark.unlink("g-viaje") }));
    const dialog = await view.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: c.linkSheet.unlinkAction }));
    expect(await within(dialog).findByText(c.linkSheet.conflict)).toBeTruthy();
    rerender(<CashFlowView model={at(4)} initialSection="money" />);
    await user.click(await within(dialog).findByRole("button", { name: c.linkSheet.reload }));
    await user.click(await within(view.getByRole("dialog")).findByRole("button", { name: c.linkSheet.unlinkAction }));
    await waitFor(() => expect(unlinkGoalAction).toHaveBeenCalledTimes(2));
    expect(unlinkGoalAction.mock.calls[0][0]).toMatchObject({ expectedVersion: 3 });
    expect(unlinkGoalAction.mock.calls[1][0]).toMatchObject({ goalId: "g-viaje", expectedVersion: 4 });
  });

  it("quitar el vínculo (A1): si la meta ya no tiene cuenta, el aviso y la hoja se cierra", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<CashFlowView model={modelOf(anaWorld("2026-12", { links: [{ goalId: "g-viaje", itemId: "a-ahorros", version: 3 }] as never }))} initialSection="money" />);
    await user.click(view.getByRole("button", { name: c.money.earmark.unlink("g-viaje") }));
    await view.findByRole("dialog");
    rerender(<CashFlowView model={modelOf(anaWorld("2026-12", { links: [{ goalId: "g-viaje", itemId: null, version: 4 }] as never }))} initialSection="money" />);
    expect(await view.findByText(c.linkSheet.gone)).toBeTruthy();
    await waitFor(() => expect(view.queryByRole("dialog")).toBeNull());
    expect(unlinkGoalAction).not.toHaveBeenCalled();
  });

  // F193-01: el modelo vivo ya sin el vínculo no desmonta una intención sin resolver.
  const linkedAt = (itemId: string | null, version: number) => modelOf(anaWorld("2026-12", { links: [{ goalId: "g-viaje", itemId, version }] as never }));
  async function unlinkToUnknown(user: ReturnType<typeof userEvent.setup>) {
    unlinkGoalAction.mockResolvedValueOnce({ status: "unknown" });
    const r = render(<CashFlowView model={linkedAt("a-ahorros", 3)} initialSection="money" />);
    await user.click(view.getByRole("button", { name: c.money.earmark.unlink("g-viaje") }));
    await user.click(within(await view.findByRole("dialog")).getByRole("button", { name: c.linkSheet.unlinkAction }));
    await within(view.getByRole("dialog")).findByRole("button", { name: copy.writes.retry });
    r.rerender(<CashFlowView model={linkedAt(null, 4)} initialSection="money" />);
  }

  it("F193-01 · desconocido y el vínculo ya ausente: la hoja sigue, y «Comprobar estado» completado la cierra", async () => {
    const user = userEvent.setup();
    checkCashFlowWriteAction.mockResolvedValueOnce({ state: "completed", value: { kind: "link", goalId: "g-viaje", itemId: null, version: 4 } } as never);
    await unlinkToUnknown(user);
    const dialog = view.getByRole("dialog");
    expect(within(dialog).getByText(c.linkSheet.unlinkTitle("g-viaje"))).toBeTruthy();
    expect(view.queryByText(c.linkSheet.gone)).toBeNull();
    await user.click(within(dialog).getByRole("button", { name: copy.writes.check }));
    await waitFor(() => expect(checkCashFlowWriteAction).toHaveBeenCalledWith({ action: "unlink_goal_from_account", idempotencyKey: unlinkGoalAction.mock.calls[0][0].idempotencyKey }));
    expect(await view.findByText(c.linkSheet.unlinked)).toBeTruthy();
    await waitFor(() => expect(view.queryByRole("dialog")).toBeNull());
  });

  it("F193-01 · desconocido y el vínculo ya ausente: «Reintentar» reenvía la misma clave y la misma carga", async () => {
    const user = userEvent.setup();
    await unlinkToUnknown(user);
    unlinkGoalAction.mockResolvedValueOnce({ status: "ok", value: { kind: "link", goalId: "g-viaje", itemId: null, version: 4 } });
    await user.click(within(view.getByRole("dialog")).getByRole("button", { name: copy.writes.retry }));
    await waitFor(() => expect(unlinkGoalAction).toHaveBeenCalledTimes(2));
    expect(unlinkGoalAction.mock.calls[1][0]).toEqual(unlinkGoalAction.mock.calls[0][0]);
    expect(await view.findByText(c.linkSheet.unlinked)).toBeTruthy();
    await waitFor(() => expect(view.queryByRole("dialog")).toBeNull());
  });

  it("F193-01 · si el reintento se rechaza con conflicto y el vínculo ya no está, ahí sí se cierra con el aviso", async () => {
    const user = userEvent.setup();
    await unlinkToUnknown(user);
    unlinkGoalAction.mockResolvedValueOnce({ status: "rejected", error: "cashFlowLinkConflict", currentVersion: 4 });
    await user.click(within(view.getByRole("dialog")).getByRole("button", { name: copy.writes.retry }));
    expect(await view.findByText(c.linkSheet.gone)).toBeTruthy();
    await waitFor(() => expect(view.queryByRole("dialog")).toBeNull());
  });

  it("F193-02 · una meta lograda o archivada que conserva el vínculo lleva su rótulo y su saldo sigue contando", () => {
    for (const status of ["completed", "archived"] as const) {
      const input = anaWorld("2026-12", { links: [{ goalId: "g-viaje", itemId: "a-ahorros", version: 3 }] as never });
      const model = modelOf({ ...input, goals: input.goals.map((g) => (g.id === "g-viaje" ? { ...g, status } : g)) });
      render(<CashFlowView model={model} initialSection="money" />);
      const account = model.liquidity.groups.flatMap((g) => g.accounts).find((a) => a.id === "a-ahorros")!;
      expect(account.earmarked).toBe(account.goals[0].balance);
      expect(view.getByText(copy.goals.status[status])).toBeTruthy();
      cleanup();
    }
    render(<CashFlowView model={linkedAt("a-ahorros", 3)} initialSection="money" />);
    expect(view.queryByText(copy.goals.status.completed)).toBeNull();
    expect(view.queryByText(copy.goals.status.archived)).toBeNull();
  });

  it("vincular una meta: se envía con la versión del vínculo vista al abrir (null si no había)", async () => {
    const user = userEvent.setup();
    linkGoalAction.mockResolvedValue({ status: "ok", value: { kind: "link", goalId: "g-viaje", itemId: "a-ahorros", version: 1 } });
    render(<CashFlowView model={modelOf(anaWorld("2026-12"))} initialSection="money" />);
    const group = view.getByRole("region", { name: c.money.groups.on_demand });
    await user.click(within(group).getAllByRole("button", { name: c.money.earmark.link })[0]);
    const dialog = await view.findByRole("dialog");
    await user.click(within(dialog).getByRole("radio", { name: /g-viaje/ }));
    await user.click(within(dialog).getByRole("button", { name: c.linkSheet.save }));
    await waitFor(() => expect(linkGoalAction).toHaveBeenCalledTimes(1));
    expect(linkGoalAction.mock.calls[0][0]).toMatchObject({ goalId: "g-viaje", itemId: "a-ahorros", expectedVersion: null });
    expect(await view.findByText(c.linkSheet.saved)).toBeTruthy();
  });

  it("quitar el vínculo: con la versión vigente al abrir", async () => {
    const user = userEvent.setup();
    const links = [{ goalId: "g-viaje", itemId: "a-ahorros", version: 3 }];
    render(<CashFlowView model={modelOf(anaWorld("2026-12", { links: links as never }))} initialSection="money" />);
    await user.click(view.getByRole("button", { name: c.money.earmark.unlink("g-viaje") }));
    const dialog = await view.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: c.linkSheet.unlinkAction }));
    await waitFor(() => expect(unlinkGoalAction).toHaveBeenCalledTimes(1));
    expect(unlinkGoalAction.mock.calls[0][0]).toMatchObject({ goalId: "g-viaje", expectedVersion: 3 });
  });
});

describe("secciones, entrada y copy (T020, T029)", () => {
  it("B3 · fuera del horizonte, «Entra y sale» lo dice y «Dónde está el dinero» sigue funcionando", async () => {
    const user = userEvent.setup();
    render(<CashFlowView model={modelOf(anaWorld("2026-12"))} initialSection="month" beyond={{ last: "2027-12", lastLabel: "diciembre de 2027" }} />);
    expect(view.getByText(c.beyond.title)).toBeTruthy();
    expect(view.queryByRole("region", { name: c.real.title })).toBeNull();
    await act(async () => { await user.click(view.getByRole("tab", { name: c.sections.money })); });
    expect(view.getByRole("region", { name: c.coverage.title })).toBeTruthy();
    expect(view.queryByText(c.beyond.title)).toBeNull();
  });


  it("las secciones cambian sin pedir nada al servidor y quedan en la URL", async () => {
    const user = userEvent.setup();
    const replace = vi.spyOn(window.history, "replaceState");
    render(<CashFlowView model={modelOf(anaWorld("2026-12"))} initialSection="month" />);
    await act(async () => { await user.click(view.getByRole("tab", { name: c.sections.money })); });
    expect(view.getByRole("region", { name: c.coverage.title })).toBeTruthy();
    expect(String(replace.mock.calls.at(-1)?.[2])).toContain("seccion=dinero");
    replace.mockRestore();
  });

  it("la entrada de Plan no lleva cifras", () => {
    const { container } = render(<CashFlowEntry context="me" />);
    expect(view.getByRole("link", { name: new RegExp(c.entry.title) })).toBeTruthy();
    expect(container.textContent).not.toMatch(/\$/);
  });

  it("el copy de Flujo no dice «disponible», «te alcanza», «margen» ni «Total gastado» (FR-090)", () => {
    const strings: string[] = [];
    const walk = (v: unknown) => {
      if (typeof v === "string") strings.push(v);
      else if (typeof v === "function") { try { const out = (v as (...a: unknown[]) => unknown)("X", "Y", "Z"); if (typeof out === "string") strings.push(out); } catch { /* firmas numéricas */ } }
      else if (v && typeof v === "object") Object.values(v).forEach(walk);
    };
    walk(c);
    expect(strings.length).toBeGreaterThan(100);
    for (const s of strings) for (const p of FORBIDDEN) expect(s, s).not.toMatch(p);
  });
});

describe("pre-revisión del PR B (V-M2, V-M11)", () => {
  it("V-M2 · Nosotros dice por qué no hay diferencia", () => {
    render(<CashFlowView model={modelOf(usWorld("2026-12"))} initialSection="month" />);
    expect(within(pane(c.real.title)).getByText(c.real.difference.noneUs)).toBeTruthy();
  });

  it("V-M11 · en Yo, «Tu parte de lo de Nosotros» va también en un mes futuro, con «Nada registrado»", () => {
    render(<CashFlowView model={modelOf(anaWorld("2027-01"))} initialSection="month" />);
    const share = view.getByRole("region", { name: c.yourShare.title });
    expect(within(share).getByText(c.yourShare.nothingReal)).toBeTruthy();
    expect(within(share).getByText(c.yourShare.notStarted("Enero"))).toBeTruthy();
  });
});
