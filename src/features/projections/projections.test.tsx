// 012 PR B · T021 a T029 — capa: componentes (RTL). La pantalla de Proyecciones pintada con los casos sintéticos (ficticios,
// de Ana y Beto; hoy, el 20 de diciembre de 2026): los dos extremos sin punto medio, los supuestos a la vista, cada cifra
// con «Proyectado», «tu parte» aparte, Nosotros sin saldo, el editor con la validación del dominio, el conflicto de edición,
// el reintento con la misma clave (F178-02) y la comparación sin veredicto (FR-065, DEC-R17).
import { cleanup, render, screen as page, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Adjustment, ProjectionInput, Scenario } from "@/domain/projections";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn(), back: vi.fn() }), usePathname: () => "/plan/proyecciones", useSearchParams: () => new URLSearchParams() }));
vi.mock("@/components/shell/context-selector", () => ({ ContextSelector: () => null, useOptionalContextChoice: () => null }));
type Outcome = { status: "ok"; value: unknown } | { status: "rejected"; error: string; currentVersion?: number } | { status: "unknown" };
const deleteScenarioAction = vi.fn(async () => ({ status: "ok" as const, value: { kind: "scenarioDeleted" as const, scenarioId: "s" } }));
const saveScenarioAction = vi.fn<(p: Record<string, unknown>) => Promise<Outcome>>();
type SnapshotOutcome = { status: "ok"; snapshot: { input: ProjectionInput; horizonMonths: number } } | { status: "error" };
const projectionSnapshotAction = vi.fn<(p: { context: "me" | "us"; horizonMonths: number }) => Promise<SnapshotOutcome>>();
vi.mock("./actions", () => ({
  saveScenarioAction, projectionSnapshotAction, declareBaseAssumptionsAction: vi.fn(), setAssetPaymentMarkAction: vi.fn(), deleteScenarioAction,
  checkProjectionWriteAction: vi.fn(async () => ({ state: "not_found" as const })),
}));

const { compare } = await import("@/domain/projections");
const { copy } = await import("@/lib/copy/es");
const { cop } = await import("@/features/credits/format");
const { adjustmentNames, projectionView } = await import("./model");
const { decodeAdjustment, encodeAdjustment } = await import("./adjustment");
const { ProjectionsView } = await import("./projections-screen");
const { differenceText, sameOutflow } = await import("./scenarios-section");
const { ProjectionsEntry } = await import("./entry");
const { carryToScenarioHref, compareFromParam, horizonFromParam } = await import("./paths");
const cases = await import("@/domain/golden/projections");
const { ADJ, anaWorld, betoWorld, scenario, E1, E2 } = cases;
type Screen = import("./model").ProjectionScreen;

const c = copy.projections;
const MEMBERS = { [cases.ANA]: "Ana", [cases.BETO]: "Beto" };

function namesOf(world: ProjectionInput) {
  const by = <T,>(list: readonly T[], id: (x: T) => string, name: (x: T) => string) => Object.fromEntries(list.map((x) => [id(x), name(x)]));
  return {
    rules: by(world.occurrences, (o) => o.ruleId, (o) => o.name),
    credits: by(world.credits, (x) => x.id, (x) => x.name),
    goals: by(world.goals, (x) => x.id, (x) => x.name),
    items: by(world.items, (x) => x.id, (x) => x.name),
    adjustments: {}, members: MEMBERS,
  };
}

function catalogOf(world: ProjectionInput): Screen["catalog"] {
  const rules = new Map(world.occurrences.map((o) => [o.ruleId, { id: o.ruleId, name: o.name, context: o.context, kind: o.kind, open: o.certainty === "conditional" }]));
  const ref = (x: { id: string; name: string; context: "me" | "us" }) => ({ id: x.id, name: x.name, context: x.context });
  return { rules: [...rules.values()], credits: world.credits.map(ref), goals: world.goals.map(ref), items: world.items.map(ref) };
}

type Options = { world?: ProjectionInput; context?: "me" | "us"; months?: number; section?: "base" | "scenarios"; compared?: Scenario[]; open?: Scenario & { version: number } };
function screenOf(o: Options = {}): Screen {
  const world = o.world ?? anaWorld();
  const context = o.context ?? "me";
  const months = o.months ?? 4;
  const names = namesOf(world);
  const list = o.open ? [o.open] : o.compared ?? [];
  const comparison = compare(world, { context, horizonMonths: months, scenarios: list.map((s) => ({ ...s, horizonMonths: months })) });
  const compared = comparison.scenarios.map((s, i) => ({
    id: s.scenarioId, name: s.name, difference: s.difference,
    projection: projectionView(s.projection, { ...names, adjustments: adjustmentNames(list[i]!.adjustments, names) }, list[i]!.adjustments),
  }));
  return {
    context, today: world.today, section: o.section ?? "base", horizonMonths: months, defaultHorizonMonths: 12,
    scenarios: list.map((s) => ({ id: s.id, name: s.name, horizonMonths: months, version: 1 })),
    base: projectionView(comparison.base, names),
    compareIds: o.open ? [] : compared.map((x) => x.id), compare: compared.length ? comparison : null, compared,
    open: o.open ? { id: o.open.id, name: o.open.name, horizonMonths: months, version: o.open.version, adjustments: o.open.adjustments, result: compared[0]!.projection } : null,
    catalog: catalogOf(world), assumptions: null, marks: [], markOptions: [], prefill: null,
    names: { me: "Ana", partner: "Beto", viewerId: cases.ANA, first: "Ana" }, empty: false,
    snapshot: o.section === "scenarios" ? { input: world, horizonMonths: months } : null,
  };
}

afterEach(cleanup);
beforeEach(() => {
  saveScenarioAction.mockReset();
  saveScenarioAction.mockResolvedValue({ status: "ok", value: { kind: "scenario", scenarioId: "s", version: 2 } });
  projectionSnapshotAction.mockReset();
  projectionSnapshotAction.mockImplementation(async (p) => ({ status: "ok", snapshot: { input: anaWorld(), horizonMonths: p.horizonMonths } }));
});

// DEC-R17, FR-101: nada que suene a dinero «libre», a promesa ni a consejo. «Libre inversión» es el nombre de un crédito.
const FORBIDDEN = [/\bdisponible\b/i, /\blibre\b(?! inversión)/i, /te alcanza/i, /puedes gastar/i, /tienes para/i, /\bmargen\b/i, /excedente/i, /sobrante/i, /déficit/i, /faltante/i, /te conviene/i, /\bmejor\b/i, /deber[íi]as/i, /recomend/i, /llegar[áa]\b/i, /terminar[áa]\b/i, /ganador/i, /total gastado/i];
function sweep(node: HTMLElement, state: string) {
  const labels = [...node.querySelectorAll("[aria-label]")].map((el) => el.getAttribute("aria-label")).join(" · ");
  for (const p of FORBIDDEN) expect(`${node.textContent} · ${labels}`, `${state}: ${p}`).not.toMatch(p);
}
const region = (name: string) => page.getByRole("region", { name });
const both = (pair: readonly [bigint, bigint]) => c.chart.range(cop(pair[0]), cop(pair[1]));

describe("Base (T021, T022)", () => {
  it("E1 · los dos extremos del saldo, marcados como proyectados y sin punto medio", () => {
    const { container } = render(<ProjectionsView screen={screenOf()} editing={null} />);
    const main = region(c.base.final.title("Abril 2027"));
    expect(main.textContent).toContain(both(E1.balance[4]!));
    expect(within(main).getByText(c.mark.projected)).toBeTruthy();
    const middle = (E1.balance[4]![0] + E1.balance[4]![1]) / 2n;
    expect(container.textContent).not.toContain(cop(middle));
    sweep(container, "base");
  });

  it("los supuestos están a la vista y la gráfica tiene su tabla con un renglón por mes", () => {
    render(<ProjectionsView screen={screenOf()} editing={null} />);
    const assumptions = region(c.assumptions.title);
    for (const text of [c.assumptions.point, c.assumptions.noInflation, c.assumptions.monthly]) expect(within(assumptions).getByText(text)).toBeTruthy();
    const monthly = region(c.base.monthly);
    expect(within(monthly).getAllByRole("row")).toHaveLength(1 + 5);
    expect(region(c.chart.title).querySelector("[aria-hidden='true'] svg")).toBeTruthy();
    expect(page.getByText(c.horizon.note)).toBeTruthy();
  });

  it("«Lo que entra y sale» dice a qué mes corresponden sus cifras", () => {
    render(<ProjectionsView screen={screenOf()} editing={null} />);
    expect(within(region(c.base.income)).getByText(c.base.incomeNote("Diciembre 2026"))).toBeTruthy();
  });

  it("la gráfica reparte los puntos en el alto: meses y series distintas no quedan en la misma línea", () => {
    render(<ProjectionsView screen={screenOf()} editing={null} />);
    const circles = [...region(c.chart.title).querySelectorAll("figure > div[aria-hidden] circle")];
    const heights = circles.map((el) => Number(el.getAttribute("cy")));
    expect(circles.length).toBeGreaterThanOrEqual(10);
    // El saldo de E1 va de 7,6 a 18,6 millones: tiene que ocupar buena parte de los 180 del dibujo.
    expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(40);
    const top = [...Array(5).keys()].map((i) => heights[i]!);
    expect(new Set(top).size).toBe(5);
  });

  it("las etiquetas del eje caben a la izquierda, también con cientos de millones", () => {
    render(<ProjectionsView screen={screenOf({ months: 60 })} editing={null} />);
    const labels = [...region(c.chart.title).querySelectorAll("figure > div[aria-hidden] svg text")].filter((el) => el.textContent!.includes("$"));
    expect(labels.some((el) => el.textContent!.length >= 8)).toBe(true);
    // Alineadas por su final en x: con letra de 10 ocupan hasta unas 6 unidades por carácter.
    for (const el of labels) expect(Number(el.getAttribute("x"))).toBeGreaterThanOrEqual(el.textContent!.length * 6);
  });

  it("el enlace de cada escenario se llama con todo lo que muestra (axe: el nombre contiene el texto visible)", () => {
    render(<ProjectionsView screen={screenOf({ section: "scenarios", compared: [scenario("Viaje", 4, [ADJ.trip])] })} editing={null} />);
    const link = page.getByRole("link", { name: new RegExp(`^${c.scenarios.open("Viaje")} `) });
    expect(link.getAttribute("aria-label")).toContain(c.scenarios.where(c.horizon.months(4)));
  });

  // Verificación por agentes (15 dic 2026), M5 y B6: la cifra de cada meta dice de qué mes es, «no llegaría» dice hasta
  // cuándo se mira, y si los aportes la pasan del objetivo se dice que siguen hasta darla por lograda (spec 004 (a)).
  it("las metas dicen de qué mes es su cifra y hasta cuándo se mira", () => {
    render(<ProjectionsView screen={screenOf()} editing={null} />);
    const goals = region(c.base.goals.title);
    // Fondo de emergencia: $2.600.000 + 5 aportes de $300.000 (dic a abr).
    expect(within(goals).getByText(c.base.goals.balanceAt("Abril 2027", cop(4_100_000n)), { exact: false })).toBeTruthy();
    expect(within(goals).getAllByText(c.base.goals.notReached(c.horizon.months(4), "Abril 2027")).length).toBeGreaterThan(0);
    expect(within(goals).getByText(c.base.goals.sumNote)).toBeTruthy();
    expect(within(goals).queryByText(c.base.goals.passTarget)).toBeNull();
  });

  it("M5 · con aportes que pasan el objetivo, se dice que siguen hasta darla por lograda", () => {
    render(<ProjectionsView screen={screenOf({ months: 60 })} editing={null} />);
    const goals = region(c.base.goals.title);
    // El Fondo ($10.000.000) llegaría en diciembre de 2028 (E7) y sigue con $300.000 al mes: al cierre de 2031 pasa del objetivo.
    expect(within(goals).getAllByText(c.base.goals.passTarget)).toHaveLength(1);
  });

  it("«tu parte» va en su bloque aparte y no tiene un total sumado a lo propio", () => {
    render(<ProjectionsView screen={screenOf()} editing={null} />);
    const share = region(c.yourShare.title);
    expect(within(share).getByText(c.yourShare.note)).toBeTruthy();
    expect(within(share).queryByText(c.yourShare.total)).toBeNull();
  });

  it("E1g · sin punto de partida no hay saldo proyectado", () => {
    render(<ProjectionsView screen={screenOf({ world: anaWorld({ noStart: true }) })} editing={null} />);
    const main = region(c.base.final.title("Abril 2027"));
    expect(main.textContent).toContain(c.base.noStartPoint);
    expect(page.getByText(c.alerts.noStart)).toBeTruthy();
  });

  it("Nosotros no tiene saldo y dice que los pagos salen de las cuentas de Yo (FR-080)", () => {
    const { container } = render(<ProjectionsView screen={screenOf({ world: betoWorld(), context: "us" })} editing={null} />);
    expect(page.queryByText(c.base.final.balance)).toBeNull();
    expect(page.getByText(c.base.us.noBalance, { exact: false })).toBeTruthy();
    sweep(container, "nosotros");
  });
});

describe("Escenarios (T023)", () => {
  const trip = () => ({ ...scenario("Viaje", 4, [ADJ.trip]), version: 1 });

  it("un resultado desconocido reintenta con la misma clave y la misma carga (F178-02)", async () => {
    saveScenarioAction.mockResolvedValue({ status: "unknown" });
    const user = userEvent.setup();
    render(<ProjectionsView screen={screenOf({ section: "scenarios", open: trip() })} editing={trip().id} />);
    await user.click(page.getByRole("button", { name: c.editor.save }));
    await user.click(await page.findByRole("button", { name: /reintentar/i }));
    await waitFor(() => expect(saveScenarioAction).toHaveBeenCalledTimes(2));
    expect(saveScenarioAction.mock.calls[1]![0]).toEqual(saveScenarioAction.mock.calls[0]![0]);
    expect(saveScenarioAction.mock.calls[0]![0]).toMatchObject({ expectedVersion: 1, name: "Viaje", context: "me" });
  });

  it("P-7a · tras un conflicto se ve lo guardado y lo propio queda para volver a añadirlo", async () => {
    saveScenarioAction.mockResolvedValue({ status: "rejected", error: "projectionVersionConflict", currentVersion: 2 });
    const user = userEvent.setup();
    const { rerender } = render(<ProjectionsView screen={screenOf({ section: "scenarios", open: trip() })} editing={trip().id} />);
    const name = page.getByLabelText(c.editor.name);
    await user.clear(name);
    await user.type(name, "Viaje largo");
    await user.click(page.getByRole("button", { name: c.editor.save }));
    await page.findByText(c.scenarios.conflict);
    rerender(<ProjectionsView screen={screenOf({ section: "scenarios", open: { ...trip(), version: 2 } })} editing={trip().id} />);
    expect((page.getByLabelText(c.editor.name) as HTMLInputElement).value).toBe("Viaje");
    expect(page.getByText(c.scenarios.pendingName("Viaje largo"))).toBeTruthy();
    expect(saveScenarioAction).toHaveBeenCalledTimes(1);
  });

  it("E1f · un segundo ajuste sobre la misma recurrencia en las mismas fechas se rechaza antes de guardar", async () => {
    const user = userEvent.setup();
    const open = { ...scenario("Gimnasio", 4, [ADJ.gym200]), version: 1 };
    render(<ProjectionsView screen={screenOf({ section: "scenarios", open })} editing={open.id} />);
    await user.click(page.getByRole("button", { name: c.editor.add }));
    await user.click(page.getByRole("button", { name: new RegExp(c.kinds.expense_monthly) }));
    await user.selectOptions(page.getByLabelText(c.editor.rule), "r-gym");
    await user.type(page.getByLabelText(c.editor.amount, { selector: "input:not([type=radio])" }), "90000");
    await user.click(page.getByRole("button", { name: c.editor.saveAdjustment }));
    expect(await page.findByText(c.editor.errors.overlap)).toBeTruthy();
    expect(saveScenarioAction).not.toHaveBeenCalled();
  });

  it("borrar pide la confirmación, manda la versión vista y deja el aviso", async () => {
    const user = userEvent.setup();
    render(<ProjectionsView screen={screenOf({ section: "scenarios", open: trip() })} editing={trip().id} />);
    await user.click(page.getByRole("button", { name: c.scenarios.deleteAction }));
    await user.click(within(page.getByRole("dialog", { name: c.scenarios.deleteTitle })).getByRole("button", { name: c.scenarios.deleteAction }));
    expect(deleteScenarioAction).toHaveBeenCalledWith(expect.objectContaining({ scenarioId: trip().id, expectedVersion: 1 }));
    expect(await page.findByText(c.scenarios.deleted)).toBeTruthy();
  });

  it("el enlace de comparar lleva en su nombre el texto que se ve (WCAG 2.5.3)", () => {
    const screen = screenOf({ section: "scenarios" });
    render(<ProjectionsView screen={{ ...screen, scenarios: [{ id: "s1", name: "Viaje", horizonMonths: 4, version: 1 }] }} editing={null} />);
    const link = page.getByRole("link", { name: c.scenarios.compare("Viaje") });
    expect(link.getAttribute("aria-label")!.startsWith(link.textContent!)).toBe(true);
  });

  it("con 10 escenarios no hay botón apagado: se explica el tope", () => {
    const screen = screenOf({ section: "scenarios" });
    const full = { ...screen, scenarios: [...Array(10).keys()].map((i) => ({ id: `s${i}`, name: `E${i}`, horizonMonths: 4, version: 1 })) };
    render(<ProjectionsView screen={full} editing={null} />);
    expect(page.getByText(c.scenarios.limit)).toBeTruthy();
    expect(page.queryByRole("link", { name: c.scenarios.create })).toBeNull();
  });
});

describe("La vista previa no vuelve a leer por cada cambio (P-5a)", () => {
  const trip = () => ({ ...scenario("Viaje", 4, [ADJ.trip, ADJ.gym200]), version: 1 });
  const editor = () => render(<ProjectionsView screen={screenOf({ section: "scenarios", open: trip() })} editing={trip().id} />);
  const horizon = (user: ReturnType<typeof userEvent.setup>, months: number) => user.selectOptions(page.getByLabelText(c.editor.horizon), String(months));
  const removeFirst = (user: ReturnType<typeof userEvent.setup>) => user.click(page.getAllByRole("button", { name: new RegExp(`^${c.editor.remove}:`) })[0]!);

  it("ajustes sucesivos y horizontes menores se calculan en memoria: cero llamadas", async () => {
    const user = userEvent.setup();
    editor();
    await removeFirst(user);
    await removeFirst(user);
    expect(region(c.scenarios.resultAt("Abril 2027")).textContent).toContain(both(E1.balance[4]!));
    await horizon(user, 2);
    expect(region(c.scenarios.resultAt("Febrero 2027")).textContent).toContain(both(E1.balance[2]!));
    await horizon(user, 4);
    expect(projectionSnapshotAction).not.toHaveBeenCalled();
  });

  it("un horizonte mayor lee una sola vez, y lo leído sirve para los cambios siguientes", async () => {
    const user = userEvent.setup();
    editor();
    await horizon(user, 12);
    await waitFor(() => expect(region(c.scenarios.resultAt("Diciembre 2027"))).toBeTruthy());
    expect(projectionSnapshotAction.mock.calls).toEqual([[{ context: "me", horizonMonths: 12 }]]);
    await removeFirst(user);
    await horizon(user, 7);
    await horizon(user, 12);
    expect(projectionSnapshotAction).toHaveBeenCalledTimes(1);
  });

  it("con una lectura en curso no se lanza otra; al terminar, solo la que falte", async () => {
    const pending: ((horizonMonths: number) => void)[] = [];
    projectionSnapshotAction.mockImplementation(() => new Promise((resolve) => {
      pending.push((horizonMonths) => resolve({ status: "ok", snapshot: { input: anaWorld(), horizonMonths } }));
    }));
    const user = userEvent.setup();
    editor();
    await horizon(user, 6);
    await horizon(user, 9);
    await horizon(user, 12);
    await removeFirst(user);
    expect(projectionSnapshotAction).toHaveBeenCalledTimes(1);
    expect(page.getByText(c.scenarios.previewLoading)).toBeTruthy();
    pending[0]!(6);
    await waitFor(() => expect(projectionSnapshotAction).toHaveBeenCalledTimes(2));
    expect(projectionSnapshotAction.mock.calls[1]).toEqual([{ context: "me", horizonMonths: 12 }]);
    pending[1]!(12);
    await waitFor(() => expect(page.queryByText(c.scenarios.previewLoading)).toBeNull());
    expect(projectionSnapshotAction).toHaveBeenCalledTimes(2);
  });

  it("F198-02 · una recurrencia que solo aparece al ampliar el horizonte se puede elegir, ajustar y calcular", async () => {
    // Como en la base: cada lectura trae las instancias de su horizonte y ni un día más. «Curso» empieza en el sexto mes.
    const read = (until: string): ProjectionInput => {
      const world = anaWorld();
      const gym = world.occurrences.filter((o) => o.ruleId === "r-gym" && o.plannedDate >= "2027-06-01");
      const version = world.versions.find((v) => v.ruleId === "r-gym")!;
      return {
        ...world,
        occurrences: [...world.occurrences, ...gym.map((o) => ({ ...o, ruleId: "r-curso", name: "Curso" }))].filter((o) => o.plannedDate <= until),
        versions: [...world.versions, { ...version, ruleId: "r-curso" }],
      };
    };
    const wide = read("2027-12-31");
    projectionSnapshotAction.mockImplementation(async (p) => ({ status: "ok", snapshot: { input: wide, horizonMonths: p.horizonMonths } }));
    const open = { ...scenario("Curso corto", 3, []), version: 1 };
    const user = userEvent.setup();
    render(<ProjectionsView screen={screenOf({ world: read("2027-03-31"), months: 3, section: "scenarios", open })} editing={open.id} />);
    const openSheet = async () => {
      await user.click(page.getByRole("button", { name: c.editor.add }));
      await user.click(page.getByRole("button", { name: new RegExp(c.kinds.expense_monthly) }));
      return within(page.getByLabelText(c.editor.rule));
    };
    expect((await openSheet()).queryByRole("option", { name: "Curso" })).toBeNull();
    await user.click(page.getByRole("button", { name: c.editor.cancel }));

    await horizon(user, 12);
    await waitFor(() => expect(region(c.scenarios.resultAt("Diciembre 2027"))).toBeTruthy());
    expect((await openSheet()).getByRole("option", { name: "Curso" })).toBeTruthy();
    await user.selectOptions(page.getByLabelText(c.editor.rule), "r-curso");
    await user.type(page.getByLabelText(c.editor.amount, { selector: "input:not([type=radio])" }), "900000");
    await user.click(page.getByRole("button", { name: c.editor.saveAdjustment }));

    expect(page.getAllByText(/Curso/, { selector: "li > span" }).length).toBeGreaterThan(0);
    const adjustment: Adjustment = { id: "a", position: 1, kind: "expense_monthly", ruleId: "r-curso", label: null, amount: { kind: "fixed", amount: 900_000n }, startsOn: wide.today, endsOn: null, installments: null, shareFirstMemberBp: null };
    const expected = compare(wide, { context: "me", horizonMonths: 12, scenarios: [{ ...scenario("x", 12, [adjustment]) }] }).scenarios[0]!;
    const last = expected.projection.months.at(-1)!.balance!;
    expect(expected.difference.balance).not.toEqual({ low: 0n, high: 0n });
    expect(region(c.scenarios.resultAt("Diciembre 2027")).textContent).toContain(both([last.low, last.high]));

    await user.click(page.getByRole("button", { name: c.editor.save }));
    expect(saveScenarioAction.mock.calls[0]![0]).toMatchObject({ horizonMonths: 12, adjustments: [{ kind: "expense_monthly", ruleId: "r-curso" }] });
    expect(projectionSnapshotAction.mock.calls).toEqual([[{ context: "me", horizonMonths: 12 }]]);
  });

  it("si la lectura falla no reintenta sola", async () => {
    projectionSnapshotAction.mockResolvedValue({ status: "error" });
    const user = userEvent.setup();
    editor();
    await horizon(user, 12);
    await page.findByText(c.scenarios.previewFailed);
    await removeFirst(user);
    expect(projectionSnapshotAction).toHaveBeenCalledTimes(1);
    await user.click(page.getByRole("button", { name: c.scenarios.previewRetry }));
    await waitFor(() => expect(projectionSnapshotAction).toHaveBeenCalledTimes(2));
  });
});

describe("Comparación (T024)", () => {
  it("E2 · la diferencia se dice en palabras, sin veredicto ni orden", () => {
    const { container } = render(<ProjectionsView screen={screenOf({ section: "scenarios", compared: [scenario("Viaje", 4, [ADJ.trip])] })} editing={null} />);
    expect(page.getByText(differenceText("Viaje", c.compare.what.balance, { low: -E2.lower, high: -E2.lower }))).toBeTruthy();
    expect(page.getByText(c.compare.noVerdict)).toBeTruthy();
    expect(container.textContent).toContain(both(E2.april));
    sweep(container, "comparación");
  });

  // Verificación por agentes (15 dic 2026), M6: la tasa y los supuestos de cada escenario, junto a la comparación, y por qué
  // el saldo es el mismo en las dos opciones. Sin veredicto.
  const payOrInvest = () => screenOf({ world: betoWorld(), months: 60, section: "scenarios", compared: [scenario("Abonar", 60, [ADJ.payTerm]), scenario("Invertir", 60, [ADJ.invest])] });
  it("E5 · abonar o invertir: la tasa, el importe y la fecha se ven sin abrir nada, y el saldo igual se explica", () => {
    const { container } = render(<ProjectionsView screen={payOrInvest()} editing={null} />);
    expect(page.getByText(c.compare.rateFor("9 %", "Invertir"))).toBeTruthy();
    const supposed = region(c.compare.supposedTitle);
    expect(supposed.textContent).toContain(c.adjustmentText.invest(cop(4_000_000n)));
    expect(supposed.textContent).toContain(c.compare.rate("9 %"));
    expect(supposed.textContent).toContain("21 dic 2026");
    expect(page.getByText(c.compare.sameOutflow("«Abonar» y en «Invertir»", cop(4_000_000n), "21 dic 2026"))).toBeTruthy();
    sweep(container, "abonar o invertir");
  });

  // F200-02 (GPT sobre 8f0970fd): la cifra que se dice es la que salió. Un abono recortado por el motor no la acredita.
  it("F200-02 · con un abono recortado, el saldo igual no se explica con el importe solicitado", () => {
    const investSame = { ...ADJ.invest, amount: ADJ.payTooMuch.amount, startsOn: ADJ.payTooMuch.startsOn, rateEaMillionths: null };
    const screen = screenOf({ section: "scenarios", compared: [scenario("Abonar", 4, [ADJ.payTooMuch]), scenario("Invertir", 4, [investSame])] });
    expect(screen.compared[0]!.projection.alerts.some((al) => al.code === "prepayment_clipped")).toBe(true);
    expect(sameOutflow(screen.base, screen.compared, 4)).toBeNull();
    const { container } = render(<ProjectionsView screen={screen} editing={null} />);
    expect(container.textContent).not.toContain("Por eso el saldo proyectado es el mismo");
  });

  it("F200-02 · si la salida cae fuera del horizonte, no hay explicación", () => {
    const screen = payOrInvest();
    expect(sameOutflow(screen.base, screen.compared, 60)).not.toBeNull();
    const late = (x: (typeof screen.compared)[number]) => ({ ...x, projection: { ...x.projection, adjustments: x.projection.adjustments.map((ad) => ({ ...ad, startsOn: "2040-01-01" })) } });
    expect(sameOutflow(screen.base, screen.compared.map(late), 60)).toBeNull();
  });

  it("M7 · a 60 meses la tabla de la comparación va año a año, con «Ver los 60 meses»", async () => {
    render(<ProjectionsView screen={payOrInvest()} editing={null} />);
    const table = page.getByRole("group", { name: c.compare.title });
    // Diciembre de 2026 a 2031: seis cierres de año (el último mes del horizonte es diciembre de 2031).
    expect(within(table).getAllByRole("row")).toHaveLength(1 + 6);
    await userEvent.click(within(table).getByRole("button", { name: c.base.viewAll(60) }));
    expect(within(table).getAllByRole("row")).toHaveLength(1 + 61);
    expect(within(table).getByRole("button", { name: c.base.viewYears }).getAttribute("aria-expanded")).toBe("true");
  });

  it("B9 · cambiar «Qué comparar» se anuncia", async () => {
    render(<ProjectionsView screen={payOrInvest()} editing={null} />);
    expect(page.getByRole("status").textContent).toBe("");
    await userEvent.click(page.getByRole("radio", { name: c.compare.magnitude.debts }));
    expect(page.getByRole("status").textContent).toBe(c.compare.nowShowing(c.compare.magnitude.debts));
  });

  it("B6 · un escenario solo de aportes a metas explica por qué el saldo da lo mismo", () => {
    render(<ProjectionsView screen={screenOf({ section: "scenarios", compared: [scenario("Aporte", 4, [ADJ.toTrip])] })} editing={null} />);
    expect(page.getByText(c.compare.difference.sameFor("Aporte", c.compare.what.balance))).toBeTruthy();
    expect(page.getByText(c.compare.goalsNoBalance)).toBeTruthy();
  });

  it("B7 · la lista dice que se comparan hasta dos, y el nombre no se corta", () => {
    render(<ProjectionsView screen={{ ...screenOf({ section: "scenarios" }), scenarios: [{ id: "s1", name: "Sin salario desde febrero", horizonMonths: 4, version: 1 }] }} editing={null} />);
    expect(page.getByText(c.compare.nothing)).toBeTruthy();
    expect(page.getByText("Sin salario desde febrero").className).not.toContain("truncate");
  });

  it("la frase de la diferencia cubre igual, más alto, más bajo y extremos de signo distinto", () => {
    expect(differenceText("A", "el saldo", { low: 0n, high: 0n })).toBe(c.compare.difference.sameFor("A", "el saldo"));
    expect(differenceText("A", "el saldo", { low: 100n, high: 200n })).toBe(c.compare.difference.higherFor("A", "el saldo", c.chart.range(cop(100n), cop(200n))));
    expect(differenceText("A", "el saldo", { low: -200n, high: -100n })).toBe(c.compare.difference.lowerFor("A", "el saldo", c.chart.range(cop(100n), cop(200n))));
    expect(differenceText("A", "el saldo", { low: -100n, high: 200n })).toBe(c.compare.difference.mixedFor("A", "el saldo", cop(100n), cop(200n)));
    expect(differenceText("A", "el saldo", null)).toBe(c.compare.difference.noneFor("A"));
  });
});

describe("Frontera y entrada (T020, T025, T030)", () => {
  it("los once tipos cruzan a la acción y vuelven iguales, con los importes como texto", () => {
    for (const a of Object.values(cases.ADJ) as readonly Adjustment[]) {
      const sent = encodeAdjustment(a);
      expect(() => JSON.stringify(sent)).not.toThrow();
      expect(decodeAdjustment(sent)).toEqual(a);
    }
  });

  it("la entrada de Plan no lleva ninguna cifra (FR-004)", () => {
    const { container } = render(<ProjectionsEntry context="me" />);
    expect(container.textContent).not.toMatch(/[$0-9]/);
  });

  it("los parámetros de la URL se acotan y el abono del simulador va entero", () => {
    expect(horizonFromParam("61", 60)).toBeNull();
    expect(horizonFromParam("60", 60)).toBe(60);
    expect(compareFromParam("no-es-un-id")).toEqual([]);
    expect(carryToScenarioHref({ creditId: "c", amount: "4000000", date: "2026-12-21", mode: "term", frequency: "once" }))
      .toBe("/plan/proyecciones?seccion=escenarios&escenario=nuevo&abono=c,4000000,2026-12-21,term,once");
  });

  it("SC-005 · ninguna cadena de Proyecciones usa los términos prohibidos", () => {
    const strings: string[] = [];
    const walk = (value: unknown) => {
      if (typeof value === "string") strings.push(value);
      else if (typeof value === "function") strings.push(String((value as (...a: unknown[]) => unknown)(1, 2, 3, 4)));
      else if (value && typeof value === "object") Object.values(value).forEach(walk);
    };
    walk(c);
    for (const p of FORBIDDEN) expect(strings.filter((s) => p.test(s)), String(p)).toEqual([]);
  });
});
