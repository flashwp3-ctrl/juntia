// 007 PR A2a · T054 — capa: componentes (Vitest + RTL).
// Criterio literal (tasks.md, T054): «Componentes de la lista (07·1): sin el segmentado «Calendario · Recurrentes» ni enlaces
// a «Por confirmar» o al calendario, que llegan con B (F142-9) […]; el selector Yo/Nosotros de P0; estados derivados; «7 de 24»
// solo con N; la ausencia en Nosotros dicha como ausencia, nunca $0». Cumple: FR-002, FR-040, FR-062; P-7.
// Datos de contracts/dataset.md (D-1, D-2, D-4), ficticios: Sara y Tomás, en pesos colombianos.
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { copy } from "@/lib/copy/es";
import type { RuleView } from "./model";
import { firstShownId, frequencyText } from "./model";
import { RecurrencesList } from "./recurrences-list";

// Gate de #161: el segmentado navega con el router mientras pinta el esqueleto de la vista pedida.
const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", async (original) => ({ ...(await original<typeof import("next/navigation")>()), useRouter: () => ({ push, refresh: vi.fn(), replace: vi.fn(), prefetch: vi.fn(), back: vi.fn() }) }));

const minor = (pesos: number) => String(pesos * 100);
let seq = 0;
const rule = (over: Partial<RuleView>): RuleView => ({
  id: `00000000-0000-4000-8000-${String(++seq).padStart(12, "0")}`, kind: "expense", context: "me", name: "Regla", state: "active",
  unit: "month", interval: 1, amount: { kind: "fixed", minor: minor(100_000) }, conditional: false, condition: null, categoryId: "home",
  goalId: null, startDate: "2026-01-05", endDate: null, total: null, nextDate: "2026-12-05", nextPosition: null, version: 1,
  day: { ref_day: 5, weekday: null, semimonth_days: null, once_date: null }, incomeType: null, certainty: null, payerId: null,
  responsibleId: null, splitMode: null, splitPercents: null, parts: null, fundingMode: null, endedOn: null, archivedAt: null,
  createdAt: "2026-01-01T12:00:00-05:00", ...over,
});

const arriendo = rule({ name: "Arriendo", amount: { kind: "fixed", minor: minor(1_800_000) } });
const servicios = rule({ name: "Servicios públicos", amount: { kind: "range", min: minor(180_000), max: minor(240_000) }, categoryId: "services",
  day: { ref_day: 20, weekday: null, semimonth_days: null, once_date: null }, nextDate: "2026-11-20" });
const cuota = rule({ name: "Cuota inicial del apartamento", amount: { kind: "fixed", minor: minor(2_000_000) }, total: 24, nextPosition: 7,
  nextDate: "2026-12-10", day: { ref_day: 10, weekday: null, semimonth_days: null, once_date: null } });
const salario = rule({ name: "Salario", kind: "income", unit: "semimonth", categoryId: null, certainty: "fixed", incomeType: "usual",
  amount: { kind: "fixed", minor: minor(2_600_000) }, day: { ref_day: null, weekday: null, semimonth_days: [15, 31], once_date: null } });
const local = rule({ name: "Arriendo del local", kind: "income", categoryId: null, certainty: "conditional", conditional: true,
  condition: "Si se arrienda el local", amount: { kind: "unknown" } });
const aporte = rule({ name: "Aporte a Fondo de emergencia", kind: "goal_contribution", categoryId: null, goalId: "g1", state: "paused",
  amount: { kind: "fixed", minor: minor(300_000) } });
const viejo = rule({ name: "Curso de inglés", state: "ended_auto", total: 6, nextDate: null, nextPosition: null });
const archivada = rule({ name: "Mantenimiento de bicicleta", state: "archived", archivedAt: "2026-10-01T12:00:00-05:00", nextDate: null });
const couple = ["Internet", "Plan de celular", "Mercado", "Seguro del carro", "Arriendo compartido"].map((name, i) =>
  rule({ name, context: "us", amount: { kind: "fixed", minor: minor(95_000 + i * 1000) }, categoryId: "services" }));
const all = [arriendo, servicios, cuota, salario, local, aporte, viejo, archivada, ...couple];

const headings = () => screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
const text = () => document.body.textContent ?? "";

describe("07·1 · lista de recurrencias", () => {
  it("sin el segmentado «Calendario · Recurrentes» ni enlaces a «Por confirmar» o al calendario (F142-9)", () => {
    render(<RecurrencesList context="me" rules={all} />);
    expect(screen.queryByRole("tablist")).toBeNull();
    expect(screen.queryByRole("radiogroup")).toBeNull();
    expect(screen.queryByText(/calendario/i)).toBeNull();
    expect(text()).not.toMatch(/por confirmar/i);
    for (const link of screen.getAllByRole("link")) expect(link.getAttribute("href")).toMatch(/^\/plan\/recurrentes(\/|$)/);
  });

  it("en Yo: lo tuyo por tipo y, aparte, lo de la pareja (tres y «Ver las N»), sin un total que sume las listas", () => {
    render(<RecurrencesList context="me" rules={all} />);
    const s = copy.recurrences.list.sections;
    expect(headings()).toEqual([s.expense, s.income, s.contribution, s.couple]);
    const coupleSection = screen.getByRole("region", { name: s.couple });
    expect(within(coupleSection).getAllByRole("listitem")).toHaveLength(3);
    expect(within(coupleSection).getByRole("button", { name: copy.recurrences.list.seeCouple(5) })).toBeTruthy();
    expect(within(screen.getByRole("region", { name: s.expense })).queryByText("Internet")).toBeNull();
    // 1.800.000 + 2.000.000 + 100.000… ningún total común.
    expect(text()).not.toMatch(/total/i);
  });

  it("en Nosotros: solo lo compartido, con su nota; nada privado", () => {
    render(<RecurrencesList context="us" rules={all} />);
    expect(headings()).toEqual([copy.recurrences.list.sections.coupleUs]);
    expect(screen.getAllByRole("listitem")).toHaveLength(5);
    expect(screen.queryByText("Arriendo")).toBeNull();
    expect(screen.queryByText("Salario")).toBeNull();
    expect(screen.getByText(copy.recurrences.list.usNote)).toBeTruthy();
    expect(screen.getByRole("link", { name: copy.recurrences.list.createUs }).getAttribute("href")).toBe("/plan/recurrentes/nueva");
  });

  it("estados derivados: la pausada lo dice; terminadas y archivadas van aparte", () => {
    render(<RecurrencesList context="me" rules={all} />);
    const row = screen.getByRole("link", { name: /Aporte a Fondo de emergencia/ });
    expect(within(row).getByText(copy.recurrences.ruleState.paused)).toBeTruthy();
    const ended = screen.getByText(copy.recurrences.list.sections.ended(2)).closest("details")!;
    expect(within(ended).getByText("Curso de inglés")).toBeTruthy();
    expect(within(ended).getByText(copy.recurrences.ruleState.ended_auto)).toBeTruthy();
    expect(within(ended).getByText(copy.recurrences.ruleState.archived)).toBeTruthy();
    // Una activa no lleva insignia: «Activa» no se repite en cada fila.
    expect(within(screen.getByRole("link", { name: /^Arriendo(?! del)/ })).queryByText(copy.recurrences.ruleState.active)).toBeNull();
  });

  it("«7 de 24» solo con N; sin N no se inventa", () => {
    render(<RecurrencesList context="me" rules={all} />);
    expect(screen.getByRole("link", { name: /Cuota inicial/ }).textContent).toContain(copy.recurrences.position(7, 24));
    expect(screen.getByRole("link", { name: /^Arriendo(?! del)/ }).textContent).not.toMatch(/\bde\s+\d+/);
  });

  it("los importes previstos: rango con su rótulo, desconocido como texto y la condición en la fila", () => {
    render(<RecurrencesList context="me" rules={all} />);
    const s = screen.getByRole("link", { name: /Servicios públicos/ });
    expect(s.textContent).toContain(copy.recurrences.amount.range("$180.000", "$240.000"));
    const l = screen.getByRole("link", { name: /Arriendo del local/ });
    expect(l.textContent).toContain(copy.recurrences.amount.unknown);
    expect(l.textContent).toContain("Si se arrienda el local");
    expect(l.textContent).not.toMatch(/\$\s*0(?![0-9.])/);
  });

  it("cada fila lleva al detalle, y la seleccionada lo dice", () => {
    render(<RecurrencesList context="me" rules={all} selectedId={cuota.id} />);
    const row = screen.getByRole("link", { name: /Cuota inicial/ });
    expect(row.getAttribute("href")).toBe(`/plan/recurrentes/${cuota.id}`);
    expect(row.getAttribute("aria-current")).toBe("page");
  });

  // F147-8 (comparación con 07·1c): a 1440, en la lista, la regla del panel derecho es la primera que se ve y su fila va
  // resaltada; no es `aria-current`, porque la página sigue siendo la lista.
  it("la vista previa de escritorio: la primera regla en el orden que se ve, resaltada sin aria-current", () => {
    expect(firstShownId([salario, aporte, servicios, arriendo], "me")).toBe(servicios.id);
    expect(firstShownId([viejo, salario], "me")).toBe(salario.id);
    expect(firstShownId([viejo], "me")).toBe(viejo.id);
    expect(firstShownId([salario, ...couple], "us")).toBe(couple[0]!.id);
    expect(firstShownId([], "me")).toBeUndefined();
    render(<RecurrencesList context="me" rules={all} previewId={arriendo.id} />);
    const row = document.querySelector(`a[href="/plan/recurrentes/${arriendo.id}"]`)!;
    expect(row.hasAttribute("data-preview")).toBe(true);
    expect(row.getAttribute("aria-current")).toBeNull();
    expect(document.querySelectorAll("[data-preview]")).toHaveLength(1);
  });

  it("vacío en Yo y en Nosotros: la ausencia dicha como ausencia, nunca $0", () => {
    const { unmount } = render(<RecurrencesList context="me" rules={[]} />);
    expect(screen.getByText(copy.recurrences.empty.me.title)).toBeTruthy();
    expect(text()).not.toMatch(/\$\s*0(?![0-9.])/);
    expect(screen.getByRole("link", { name: copy.recurrences.list.create })).toBeTruthy();
    unmount();
    render(<RecurrencesList context="us" rules={[arriendo, salario]} />);
    expect(screen.getByText(copy.recurrences.empty.us.title)).toBeTruthy();
    expect(text()).not.toMatch(/\$\s*0(?![0-9.])/);
    expect(screen.queryByText("Arriendo")).toBeNull();
  });
});

describe("frequencyText", () => {
  it("dice la frecuencia como 07·1", () => {
    expect(frequencyText(arriendo)).toBe("Cada mes, el 5");
    expect(frequencyText(salario)).toBe("El 15 y el último día");
    expect(frequencyText(rule({ interval: 12, startDate: "2027-03-03", day: { ref_day: 3, weekday: null, semimonth_days: null, once_date: null } }))).toBe("Cada año, el 3 de marzo");
    expect(frequencyText(rule({ unit: "week", day: { ref_day: null, weekday: 1, semimonth_days: null, once_date: null } }))).toBe("Cada semana, el lunes");
    expect(frequencyText(rule({ unit: "once", day: { ref_day: null, weekday: null, semimonth_days: null, once_date: "2026-12-20" } }))).toBe("Una sola vez, el 20 dic");
    expect(frequencyText(rule({ unit: "day", interval: 3, day: { ref_day: null, weekday: null, semimonth_days: null, once_date: null } }))).toBe("Cada 3 días");
  });
});

// 007 PR B2 · T087 (P-7; F142-9): el segmentado «Calendario · Recurrentes» de /plan/recurrentes llega con B2. Es navegación entre
// dos vistas de la misma ruta (enlaces con aria-current), no pestañas: cada vista tiene su URL (`?vista=calendario&mes=AAAA-MM`).
describe("T087 · el segmentado «Calendario · Recurrentes» (P-7)", async () => {
  const { RecurrencesSegmented } = await import("./recurrences-segmented");
  const s = copy.recurrences.segment;

  it("en la lista: los dos segmentos, con «Recurrentes» como el actual y «Calendario» hacia ?vista=calendario", () => {
    render(<RecurrencesSegmented current="list" />);
    const nav = screen.getByRole("navigation", { name: s.label });
    const [calendar, list] = within(nav).getAllByRole("link");
    expect(calendar!.textContent).toBe(s.calendar);
    expect(calendar!.getAttribute("href")).toBe("/plan/recurrentes?vista=calendario");
    expect(calendar!.getAttribute("aria-current")).toBeNull();
    expect(list!.textContent).toBe(s.list);
    expect(list!.getAttribute("href")).toBe("/plan/recurrentes");
    expect(list!.getAttribute("aria-current")).toBe("page");
  });

  it("en el calendario, «Calendario» es el actual; en la carga, ninguno", () => {
    const { unmount } = render(<RecurrencesSegmented current="calendar" />);
    expect(screen.getByRole("link", { name: s.calendar }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: s.list }).getAttribute("aria-current")).toBeNull();
    unmount();
    render(<RecurrencesSegmented current={null} />);
    for (const link of screen.getAllByRole("link")) expect(link.getAttribute("aria-current")).toBeNull();
  });
});

// Gate de #161 (T092, CLS con el esqueleto): pasar de la lista al calendario solo cambia `?vista`, así que loading.tsx no vuelve a
// salir; mientras la navegación está pendiente, el contenido es el esqueleto de la vista pedida y el encabezado no cambia.
describe("T087 · el esqueleto de la vista pedida mientras el segmentado navega", async () => {
  const { fireEvent } = await import("@testing-library/react");
  const { RecurrencesSegmented, RecurrencesViews } = await import("./recurrences-segmented");
  const s = copy.recurrences.segment;
  const screenOf = (current: "list" | "calendar") => (
    <RecurrencesViews current={current}>
      <RecurrencesSegmented current={current} />
      <p>Contenido de la vista</p>
    </RecurrencesViews>
  );

  // Un router de prueba que se comporta como el de Next: `push` dispara una actualización en la transición que la llamó, y la
  // página nueva suspende hasta que «responde el servidor» (la promesa `server`). Mientras tanto React conserva la vista anterior
  // y la transición sigue pendiente; al resolverla, llega la vista que el servidor diga (`lands`, por defecto la pedida).
  async function harness(initial: "list" | "calendar", lands?: "list" | "calendar") {
    const { act } = await import("@testing-library/react");
    const { Suspense, use, useState } = await import("react");
    let release: () => void = () => {};
    let goBack: () => void = () => {};
    const Gate = ({ server }: { server: Promise<void> | null }) => { if (server) use(server); return null; };
    function Router() {
      const [state, setState] = useState<{ current: "list" | "calendar"; server: Promise<void> | null }>({ current: initial, server: null });
      push.mockImplementation((href: string) => {
        const server = new Promise<void>((resolve) => { release = resolve; });
        setState({ current: lands ?? (href.includes("vista=calendario") ? "calendar" : "list"), server });
      });
      goBack = () => setState({ current: initial, server: null });
      return <Suspense fallback={null}><Gate server={state.server} />{screenOf(state.current)}</Suspense>;
    }
    const view = render(<Router />);
    return { ...view, respond: () => act(async () => { release(); }),
      // La actualización que suspende va dentro de un act esperado; si no, React no reintenta al resolverse la promesa.
      ask: (name: string) => act(async () => { fireEvent.click(screen.getByRole("link", { name })); }), back: () => act(() => { goBack(); }) };
  }
  const skeleton = (c: HTMLElement) => c.querySelector("[data-skeleton-of]");

  it("al pedir el calendario: su esqueleto en lugar del contenido, la navegación por el router y, al llegar, el contenido", async () => {
    const { container, respond, ask } = await harness("list");
    await ask(s.calendar);
    expect(push).toHaveBeenCalledWith("/plan/recurrentes?vista=calendario");
    expect(container.querySelector('[data-skeleton-of="recurrentes-calendario"]')).not.toBeNull();
    expect(screen.queryByText("Contenido de la vista")).toBeNull();
    expect(screen.getByRole("navigation", { name: s.label })).toBeTruthy();
    await respond();
    expect(screen.getByRole("link", { name: s.calendar }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByText("Contenido de la vista")).toBeTruthy();
    expect(skeleton(container)).toBeNull();
  });

  it("F161-2 · al volver a la vista de origen (atrás del navegador), el esqueleto del pedido ya terminado no reaparece", async () => {
    const { container, respond, back, ask } = await harness("list");
    await ask(s.calendar);
    await respond();
    back();
    expect(screen.getByRole("link", { name: s.list }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByText("Contenido de la vista")).toBeTruthy();
    expect(skeleton(container)).toBeNull();
  });

  it("F161-2 · una navegación que termina sin cambiar de vista quita el esqueleto y deja el contenido", async () => {
    const { container, respond, ask } = await harness("list", "list");
    await ask(s.calendar);
    expect(skeleton(container)).not.toBeNull();
    await respond();
    expect(screen.getByRole("link", { name: s.list }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByText("Contenido de la vista")).toBeTruthy();
    expect(skeleton(container)).toBeNull();
  });

  it("con una tecla modificadora, o sobre la vista actual, el enlace navega como siempre", () => {
    push.mockReset();
    const { container } = render(screenOf("list"));
    fireEvent.click(screen.getByRole("link", { name: s.calendar }), { ctrlKey: true });
    fireEvent.click(screen.getByRole("link", { name: s.list }));
    expect(push).not.toHaveBeenCalled();
    expect(container.querySelector("[data-skeleton-of]")).toBeNull();
  });
});
