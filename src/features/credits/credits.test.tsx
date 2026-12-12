// 009 PR B · T022 a T027, T031 — capa: componentes (RTL). La lista vacía sin cifras, el alta que rechaza una cuota que no
// cubre el interés, el detalle (nunca «pagada» por la tabla, «Terminado según la tabla», «Sin seguros declarados»), la
// hoja del abono (sin modo preseleccionado, sin importes mayores que el saldo ni fechas futuras), el aviso de FR-053, la
// tabla, el simulador (no guarda nada; «Registrar como abono real» lleva importe y fecha) y el barrido del copy prohibido.
// Datos ficticios.
import { cleanup, fireEvent, render, screen as view, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn(), back: vi.fn() }), usePathname: () => "/plan/creditos", useSearchParams: () => new URLSearchParams() }));
vi.mock("@/components/shell/context-selector", () => ({ ContextSelector: () => null }));
const createCreditAction = vi.fn(async () => ({ status: "ok", value: { creditId: "x", version: 1, creditStatus: "active" } }));
const recordCreditEventAction = vi.fn(async () => ({ status: "ok", value: { creditId: "x", version: 4, creditStatus: "active" } }));
vi.mock("./actions", () => ({
  createCreditAction, recordCreditEventAction, updateCreditAction: vi.fn(), voidCreditEventAction: vi.fn(), archiveCreditAction: vi.fn(),
  setCreditSharesAction: vi.fn(), checkCreditWriteAction: vi.fn(),
}));

const { copy } = await import("@/lib/copy/es");
const { creditBalanceAt } = await import("@/domain/credits");
const { creditTerms } = await import("@/lib/db/credits");
const { CreditsList, CreditsEntry } = await import("./credits-list");
const { CreditForm, validateDraft, emptyDraft } = await import("./credit-form");
const { CreditDetailView } = await import("./credit-detail");
const { CreditTableView } = await import("./credit-table");
const { CreditSimulatorView } = await import("./credit-simulator");
const { RULE, TODAY, detail, event, members, screen, PARTNER, ME, INSTALLMENT: INSTALLMENT_FIXTURE } = await import("./test-fixtures");

const c = copy.credits;
afterEach(cleanup);

// DEC-R17, FR-085 y la regla del PR B: ni «te alcanza», ni «disponible», ni «puedes pagarlo»; nada de «Total gastado».
const FORBIDDEN = [/te alcanza/i, /disponible/i, /puedes pagarlo/i, /total gastado/i, /pagada/i];
function rendered(node: HTMLElement) {
  const labels = [...node.querySelectorAll("[aria-label]")].map((el) => el.getAttribute("aria-label")).join(" · ");
  return `${node.textContent ?? ""} · ${labels}`;
}
function sweep(node: HTMLElement, state: string) {
  for (const p of FORBIDDEN) expect(rendered(node), `${state}: ${p}`).not.toMatch(p);
}

describe("lista y entrada", () => {
  it("vacía, sin cifras, con el llamado a registrar (T022)", () => {
    const { container } = render(<CreditsList screen={screen({ credits: [], sharedCredits: [] })} />);
    expect(view.getByText(c.empty.title)).toBeTruthy();
    expect(view.getByText(c.empty.bodyMe)).toBeTruthy();
    expect(container.textContent).not.toMatch(/\$\s?\d/);
    sweep(container, "lista vacía");
  });

  it("en Yo, los de Nosotros van aparte y con tu parte acordada; nunca sumados", () => {
    const shared = { ...screen().credits[0]!, id: "cccccccc-0000-4000-8000-000000000009", context: "us" as const, name: "Carro", shares: [{ person: "me" as const, percent: 60, joinOrder: 1 }, { person: "partner" as const, percent: 40, joinOrder: 2 }] };
    const { container } = render(<CreditsList screen={screen({ sharedCredits: [shared] })} />);
    const section = view.getByRole("region", { name: c.list.shared });
    expect(within(section).getByText(/tu parte acordada \$/)).toBeTruthy();
    expect(view.getByRole("region", { name: c.list.own }).textContent).not.toMatch(/Carro/);
    sweep(container, "lista con Nosotros");
  });

  it("la entrada desde Plan no lleva cifras", () => {
    const { container } = render(<CreditsEntry context="us" />);
    expect(container.textContent).toContain(c.entry.labelUs);
    expect(container.textContent).not.toMatch(/\$/);
  });
});

describe("alta (T022)", () => {
  it("rechaza una cuota que no cubre el interés del primer mes, sin enviar", async () => {
    const user = userEvent.setup();
    render(<CreditForm context="me" today={TODAY} onSaved={vi.fn()} />);
    await user.type(view.getByLabelText(c.form.name), "Moto");
    await user.click(view.getByRole("radio", { name: c.form.startDisbursement }));
    await user.type(view.getByLabelText(c.form.principal), "10000000");
    fireEvent.change(view.getByLabelText(c.form.principalDate), { target: { value: "2026-11-01" } });
    await user.type(view.getByLabelText(c.form.rate), "24");
    await user.type(view.getByLabelText(c.form.installment), "50000");
    fireEvent.change(view.getByLabelText(c.form.firstDue), { target: { value: "2026-12-01" } });
    await user.click(view.getByRole("button", { name: c.form.save }));
    expect(await view.findByText(c.form.neverEnds)).toBeTruthy();
    expect(createCreditAction).not.toHaveBeenCalled();
  });

  it("acepta un alta desde el saldo de hoy y calcula el plazo con la cuota", () => {
    const r = validateDraft({ ...emptyDraft(), name: "Apartamento", principal: 120_000_000, startDate: "2026-12-01", rate: "10,8", installment: 1_500_000, firstDue: "2027-01-05" }, TODAY);
    expect(r.ok).toBe(true);
    if (r.ok) { expect(r.terms.startKind).toBe("anchor"); expect(r.terms.termMonths).toBeGreaterThan(100); expect(r.terms.payDay).toBe(5); }
  });

  it("pide la cuota o el plazo, y no acepta una fecha futura", () => {
    const r = validateDraft({ ...emptyDraft(), name: "X", principal: 1_000_000, startDate: "2027-01-01", rate: "12", firstDue: "2027-02-01" }, TODAY);
    expect(r.ok).toBe(false);
    if (!r.ok) { expect(r.errors.installment).toBe(c.form.oneOf); expect(r.errors.startDate).toBe(c.form.futureStart); }
  });

  it("JT706 con una sola cuota: si la cuota no cubre el interés, el formulario lo dice con su propio texto (F180-01)", () => {
    // $10.000.000 al 12 % E.A.: el interés del mes ronda $94.900; una cuota de $50.000 en 1 cuota no lo cubre.
    const r = validateDraft({ ...emptyDraft(), name: "Moto", principal: 10_000_000, startDate: "2026-12-01", rate: "12", installment: 50_000, term: "1", firstDue: "2027-01-05" }, TODAY);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.installment).toBe(c.form.neverEnds);
  });

  it("JT706 al editar con 1 cuota restante tras un ancla: valida con los eventos del crédito, como la base", async () => {
    const { creditEvents } = await import("@/lib/db/credits");
    const anchorEvent = event({ kind: "statement", effectiveDate: "2026-11-15", amountMinor: 10_000_000n * 100n, isAnchor: true, remainingMonths: 1 });
    // Sin el ancla, $1.000.000 con cuota de $50.000 es válido; el extracto deja $10.000.000 en 1 cuota, cuyo interés
    // (≈ $85.800) supera la cuota: la última ya no absorbe el saldo.
    const draft = { ...emptyDraft(), name: "Apartamento", startKind: "disbursement" as const, principal: 1_000_000, startDate: "2025-01-05", rate: "10,8", installment: 50_000, term: "180", firstDue: "2025-02-05", payDay: "5" };
    expect(validateDraft(draft, TODAY).ok).toBe(true);
    const r = validateDraft(draft, TODAY, creditEvents([anchorEvent]));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.installment).toBe(c.form.neverEnds);
  });

  it("JT706 del servidor sale con el copy del PR A, sin «no alcanza» ni «disponible»", async () => {
    const { mapDbError } = await import("@/lib/db/errors");
    const { creditOutcomeFromError, creditErrorText } = await import("./outcome");
    const outcome = creditOutcomeFromError(mapDbError({ code: "JT706", message: "installment below interest" }));
    expect(outcome).toEqual({ status: "rejected", error: "creditInstallmentBelowInterest" });
    if (outcome.status === "rejected") expect(creditErrorText(outcome.error)).toBe("Esa cuota es menor que el interés del mes.");
    for (const text of Object.values(c.errors)) expect(text).not.toMatch(/no alcanza|disponible/i);
  });
});

describe("detalle (T023 a T025)", () => {
  it("seguros en las condiciones del alta (PR A): se ven en la cuota sin eventos de seguros, y editar los conserva", async () => {
    const d = detail({}, { insuranceMinor: 118_400n * 100n, installmentMinor: (INSTALLMENT_FIXTURE + 118_400n) * 100n });
    render(<CreditDetailView detail={d} members={null} linkOptions={[]} />);
    expect(view.queryByText(c.parts.noInsurance)).toBeNull();
    expect(view.getAllByText("$118.400").length).toBeGreaterThan(0);
    const { termsPayload } = await import("./credit-sheets");
    expect(termsPayload(d.credit).insurance).toBe("118400");
  });

  it("activo: saldo, próxima cuota en sus partes, sin seguros declarados y lo pagado como supuesto", () => {
    const { container } = render(<CreditDetailView detail={detail()} members={null} linkOptions={[]} />);
    expect(view.getAllByText(c.detail.balance).length).toBeGreaterThan(0);
    expect(view.getAllByText(c.parts.noInsurance).length).toBeGreaterThan(0);
    expect(view.getByText(c.paid.title)).toBeTruthy();
    expect(container.textContent).toMatch(/No es un registro de lo que pagaste/);
    expect(view.queryByText(c.status.paid)).toBeNull();
    sweep(container, "detalle activo");
  });

  it("al terminar la tabla sin evento: «Terminado según la tabla», nunca PAGADO (K-1)", () => {
    const { container } = render(<CreditDetailView detail={{ ...detail(), today: "2041-01-01" }} members={null} linkOptions={[]} />);
    expect(view.getByText(c.status.finished)).toBeTruthy();
    expect(view.queryByText(c.status.paid)).toBeNull();
    sweep(container, "detalle terminado");
  });

  it("un abono que salda el crédito sí lo deja PAGADO (K-1)", () => {
    const owed = creditBalanceAt(creditTerms(detail().credit), [], "2026-12-01").balance;
    const d = detail({ events: [event({ kind: "prepayment", effectiveDate: "2026-12-01", amountMinor: owed * 100n, prepaymentMode: "term" })] });
    render(<CreditDetailView detail={d} members={null} linkOptions={[]} />);
    expect(view.getByText(c.status.paid)).toBeTruthy();
  });

  it("la hoja del abono no preselecciona el modo y rechaza importes mayores que el saldo y fechas futuras (T024)", async () => {
    const user = userEvent.setup();
    render(<CreditDetailView detail={detail()} members={null} linkOptions={[]} />);
    await user.click(view.getAllByRole("button", { name: c.actions.prepayment })[0]!);
    const dialog = await view.findByRole("dialog");
    const radios = within(dialog).getAllByRole("radio");
    expect(radios.every((r) => !(r as HTMLInputElement).checked)).toBe(true);
    await user.type(within(dialog).getByLabelText(c.prepaymentSheet.amount), "999999999");
    expect(within(dialog).getByText(/supera lo que se debe/)).toBeTruthy();
    fireEvent.change(within(dialog).getByLabelText(c.prepaymentSheet.date), { target: { value: "2027-01-01" } });
    expect(within(dialog).getByText(copy.credits.errors.creditEventInFuture)).toBeTruthy();
    await user.click(within(dialog).getByRole("button", { name: c.prepaymentSheet.save }));
    expect(recordCreditEventAction).not.toHaveBeenCalled();
  });

  it("desde el simulador, la hoja abre con importe y fecha, sin modo (K-4)", async () => {
    render(<CreditDetailView detail={detail()} members={null} linkOptions={[]} prefill={{ amount: 5_000_000n, date: "2026-12-10" }} />);
    const dialog = await view.findByRole("dialog");
    expect((within(dialog).getByLabelText(c.prepaymentSheet.date) as HTMLInputElement).value).toBe("2026-12-10");
    expect(within(dialog).getAllByRole("radio").every((r) => !(r as HTMLInputElement).checked)).toBe(true);
  });

  it("tras un abono «cuota», avisa que la recurrencia sigue en otro importe y ofrece revisarla (FR-053, T025)", () => {
    const d = detail(
      { events: [event({ kind: "prepayment", effectiveDate: "2026-11-20", amountMinor: 20_000_000n * 100n, prepaymentMode: "installment" })],
        recurring: { id: RULE, lifecycle: "open", endDate: null, name: "Cuota del apartamento", amountKind: "fixed", amountMinor: (detail().credit.installmentMinor), paused: false, registered: [] } },
      { recurringRuleId: RULE },
    );
    render(<CreditDetailView detail={d} members={null} linkOptions={[]} />);
    const link = view.getByRole("link", { name: c.notices.reviewRule });
    expect(link.getAttribute("href")).toBe(`/plan/recurrentes/${RULE}`);
    expect(view.getByText(/Juntia no la cambia sola/)).toBeTruthy();
  });

  it("en Nosotros: responsabilidad acordada informativa y el autor del abono (T030)", () => {
    const d = detail(
      { shares: [{ person: "me", percent: 50, joinOrder: 1 }, { person: "partner", percent: 50, joinOrder: 2 }],
        events: [event({ kind: "prepayment", effectiveDate: "2026-10-01", amountMinor: 3_000_000n * 100n, prepaymentMode: "term", author: "partner" })] },
      { context: "us" },
    );
    const { container } = render(<CreditDetailView detail={d} members={members} linkOptions={[]} />);
    expect(view.getByText(c.shares.title)).toBeTruthy();
    expect(view.getByText(c.shares.note)).toBeTruthy();
    expect(container.textContent).toContain(c.prepayments.byPartner("Beto"));
    expect(container.textContent).toMatch(/No es un registro de lo que pagaron/);
    sweep(container, "detalle Nosotros");
    void PARTNER; void ME;
  });
});

describe("tabla (T026)", () => {
  it("marca lo vencido según la tabla, sin «pagada»; sin seguros, oculta la columna", () => {
    const { container } = render(<CreditTableView detail={detail()} members={null} />);
    expect(view.getAllByText(c.table.marks.overdue).length).toBeGreaterThan(0);
    expect(view.getAllByText(c.table.marks.next).length).toBeGreaterThan(0);
    expect(view.queryByRole("columnheader", { name: new RegExp(c.table.cols.insurance) })).toBeNull();
    expect(view.getByText(c.table.noInsurance)).toBeTruthy();
    sweep(container, "tabla");
  });

  it("un abono va como fila propia, registrado en Juntia", () => {
    const d = detail({ events: [event({ kind: "prepayment", effectiveDate: "2026-06-10", amountMinor: 5_000_000n * 100n, prepaymentMode: "term" })] });
    render(<CreditTableView detail={d} members={null} />);
    expect(view.getAllByText(c.table.prepayment).length).toBeGreaterThan(0);
  });
});

describe("simulador (T027)", () => {
  it("no se guarda, muestra las dos alternativas y lleva importe y fecha a «Registrar como abono real»", async () => {
    const user = userEvent.setup();
    const { container } = render(<CreditSimulatorView detail={detail()} members={null} />);
    expect(view.getByText(c.simulator.notSaved)).toBeTruthy();
    await user.type(view.getByLabelText(c.simulator.amount), "10000000");
    expect(view.getByRole("heading", { name: c.simulator.term })).toBeTruthy();
    expect(view.getByRole("heading", { name: c.simulator.installment })).toBeTruthy();
    const link = view.getByRole("link", { name: c.simulator.register });
    expect(link.getAttribute("href")).toBe(`/plan/creditos/${detail().credit.id}?abono=10000000&fecha=${TODAY}`);
    expect(recordCreditEventAction).not.toHaveBeenCalled();
    sweep(container, "simulador");
  });
});

describe("copy (T031)", () => {
  it("ningún texto de la interfaz de Créditos dice «disponible», «te alcanza» ni «puedes pagarlo»", () => {
    const ui = Object.fromEntries(Object.entries(c).filter(([key]) => key !== "errors"));
    const strings: string[] = [];
    const walk = (v: unknown) => {
      if (typeof v === "string") strings.push(v);
      else if (typeof v === "function") strings.push(String((v as (...a: unknown[]) => string)("X", "Y", "Z", "W")));
      else if (v && typeof v === "object") Object.values(v).forEach(walk);
    };
    walk(ui);
    for (const s of strings) for (const p of [/te alcanza/i, /disponible/i, /puedes pagarlo/i, /total gastado/i]) expect(s, s).not.toMatch(p);
  });
});
