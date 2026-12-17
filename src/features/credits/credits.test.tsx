// 009 PR B · T022 a T027, T031 — capa: componentes (RTL). La lista vacía sin cifras, el alta que rechaza una cuota que no
// cubre el interés, el detalle (nunca «pagada» por la tabla, «Terminado según la tabla», «Sin seguros declarados»), la
// hoja del abono (sin modo preseleccionado, sin importes mayores que el saldo ni fechas futuras), el aviso de FR-053, la
// tabla, el simulador (no guarda nada; «Registrar como abono real» lleva importe y fecha) y el barrido del copy prohibido.
// Datos ficticios.
import { act, cleanup, fireEvent, render, renderHook, screen as view, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn(), back: vi.fn() }), usePathname: () => "/plan/creditos", useSearchParams: () => new URLSearchParams() }));
vi.mock("@/components/shell/context-selector", () => ({ ContextSelector: () => null }));
const createCreditAction = vi.fn(async () => ({ status: "ok", value: { creditId: "x", version: 1, creditStatus: "active" } }));
type Outcome = { status: "ok"; value: { creditId: string; version: number; creditStatus: "active" | "paid" | "archived" } } | { status: "rejected"; error: string; currentVersion?: number } | { status: "unknown" };
const OK: Outcome = { status: "ok", value: { creditId: "x", version: 4, creditStatus: "active" } };
const recordCreditEventAction = vi.fn<(payload: Record<string, unknown>) => Promise<Outcome>>(async () => OK);
const updateCreditAction = vi.fn<(payload: Record<string, unknown>) => Promise<Outcome>>(async () => OK);
const setCreditSharesAction = vi.fn<(payload: Record<string, unknown>) => Promise<Outcome>>(async () => OK);
const checkCreditWriteAction = vi.fn<(input: { action: string; idempotencyKey: string }) => Promise<{ state: "not_found" }>>(async () => ({ state: "not_found" }));
vi.mock("./actions", () => ({
  createCreditAction, recordCreditEventAction, updateCreditAction, voidCreditEventAction: vi.fn(), archiveCreditAction: vi.fn(),
  setCreditSharesAction, checkCreditWriteAction,
}));

const { copy } = await import("@/lib/copy/es");
const { creditBalanceAt, lastInstallmentCause, buildSchedule, monthlyRateE18 } = await import("@/domain/credits");
const { creditTerms, creditEvents } = await import("@/lib/db/credits");
const { CreditsList, CreditsEntry } = await import("./credits-list");
const { CreditForm, CreditFormSheet, NewCreditForm, validateDraft, emptyDraft } = await import("./credit-form");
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

describe("revisión adversarial del gestor (PR B)", () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- la carga es JSON libre de la acción; las pruebas la leen por campo.
  const payloadOf = (fn: typeof recordCreditEventAction) => fn.mock.calls.at(-1)![0] as Record<string, any>;

  async function sendPrepayment(user: ReturnType<typeof userEvent.setup>) {
    await user.click(view.getAllByRole("button", { name: c.actions.prepayment })[0]!);
    const dialog = await view.findByRole("dialog");
    await user.type(within(dialog).getByLabelText(c.prepaymentSheet.amount), "5000000");
    await user.click(within(dialog).getAllByRole("radio")[0]!);
    await user.click(within(dialog).getByRole("button", { name: c.prepaymentSheet.save }));
    return dialog;
  }

  it("1 · conflicto: con otra versión la vista no se remonta; la hoja sigue abierta con su borrador y el aviso (FR-074)", async () => {
    recordCreditEventAction.mockResolvedValueOnce({ status: "rejected", error: "creditVersionConflict", currentVersion: 4 });
    const user = userEvent.setup();
    const { rerender } = render(<CreditDetailView detail={detail()} members={null} linkOptions={[]} />);
    await sendPrepayment(user);
    expect((await view.findAllByText(c.notices.conflict)).length).toBeGreaterThan(0);
    // router.refresh() trae la versión 4: la página la vuelve a pintar con la misma key (el id).
    rerender(<CreditDetailView detail={detail({}, { version: 4 })} members={null} linkOptions={[]} />);
    const dialog = view.getByRole("dialog");
    expect((within(dialog).getByLabelText(c.prepaymentSheet.amount) as HTMLInputElement).value).toMatch(/5\.000\.000/);
    expect(view.getAllByText(c.notices.conflict).length).toBeGreaterThan(0);
    // El reenvío lleva la versión nueva.
    await user.click(within(dialog).getByRole("button", { name: c.prepaymentSheet.save }));
    expect(payloadOf(recordCreditEventAction).expectedVersion).toBe(4);
  });

  it("1 · éxito: «Abono registrado.» sigue visible cuando llega la versión nueva", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<CreditDetailView detail={detail()} members={null} linkOptions={[]} />);
    await sendPrepayment(user);
    // B11: el aviso lleva el saldo tras el abono que la hoja ya mostraba.
    const saved = /^Abono registrado\. Saldo después del abono: \$/;
    expect(await view.findByText(saved)).toBeTruthy();
    rerender(<CreditDetailView detail={detail({}, { version: 4 })} members={null} linkOptions={[]} />);
    expect(view.getByText(saved)).toBeTruthy();
  });

  it("2 · «Quitar vínculo» dice «Vínculo quitado.» y manda el vínculo nulo con el seguro guardado", async () => {
    const user = userEvent.setup();
    const d = detail({}, { recurringRuleId: RULE, insuranceMinor: 118_400n * 100n, installmentMinor: (INSTALLMENT_FIXTURE + 118_400n) * 100n });
    render(<CreditDetailView detail={d} members={null} linkOptions={[{ id: RULE, name: "Cuota del apartamento", amountMinor: null, linked: true }]} />);
    await user.click(view.getByRole("button", { name: c.registered.change }));
    const dialog = await view.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: c.linkSheet.unlink }));
    expect(await view.findByText(c.linkSheet.removed)).toBeTruthy();
    expect(view.queryByText(c.linkSheet.saved)).toBeNull();
    expect(payloadOf(updateCreditAction).terms).toMatchObject({ recurringRuleId: null, insurance: "118400" });
  });

  it("3 · extracto en $0: el ancla va siempre y la hoja dice que salda el crédito (K-1)", async () => {
    const user = userEvent.setup();
    render(<CreditDetailView detail={detail()} members={null} linkOptions={[]} />);
    await user.click(view.getAllByRole("button", { name: c.actions.statement })[0]!);
    const dialog = await view.findByRole("dialog");
    await user.type(within(dialog).getByLabelText(c.statementSheet.amount), "0");
    const box = within(dialog).getByRole("checkbox", { name: new RegExp(c.statementSheet.anchor) }) as HTMLInputElement;
    expect(box.checked).toBe(true);
    expect(box.disabled).toBe(true);
    expect(within(dialog).getByText(c.statementSheet.zero)).toBeTruthy();
    await user.click(within(dialog).getByRole("button", { name: c.statementSheet.save }));
    const event = payloadOf(recordCreditEventAction).event;
    expect(event).toMatchObject({ kind: "statement", amount: "0", isAnchor: true });
    expect(event.remainingMonths).toBeGreaterThanOrEqual(1);
  });

  it("4 · tras un abono «plazo», el encabezado muestra el plazo vigente y el original", () => {
    const d = detail({ events: [event({ kind: "prepayment", effectiveDate: "2026-06-10", amountMinor: 8_000_000n * 100n, prepaymentMode: "term" })] });
    render(<CreditDetailView detail={d} members={null} linkOptions={[]} />);
    expect(view.getByText(/162 cuotas · plazo original 180 cuotas/)).toBeTruthy();
    expect(view.queryByText(/E\.A\. · 180 cuotas/)).toBeNull();
  });

  it("5 · editar manda los seguros y el vínculo guardados (la base los borraría si llegan nulos)", async () => {
    const user = userEvent.setup();
    const { credit } = detail({}, { recurringRuleId: RULE, insuranceMinor: 118_400n * 100n, installmentMinor: (INSTALLMENT_FIXTURE + 118_400n) * 100n });
    render(<CreditForm context="me" today={TODAY} credit={credit} onSaved={() => {}} />);
    await user.click(view.getByRole("button", { name: c.form.saveEdit }));
    expect(updateCreditAction).toHaveBeenCalled();
    expect(payloadOf(updateCreditAction)).toMatchObject({ creditId: credit.id, expectedVersion: credit.version });
    expect(payloadOf(updateCreditAction).terms).toMatchObject({ insurance: "118400", recurringRuleId: RULE });
  });

  it("5 · useCreditWrite: desconocido → «Reintentar» con la misma idempotencyKey y la misma carga", async () => {
    const { useCreditWrite } = await import("./use-credit-write");
    const run = vi.fn<(p: Record<string, unknown>) => Promise<Outcome>>().mockResolvedValueOnce({ status: "unknown" }).mockResolvedValueOnce(OK);
    const { result } = renderHook(() => useCreditWrite({ action: "record_credit_event", run: run as never, check: vi.fn() }));
    const payload = { idempotencyKey: "0b8f4c3e-1111-4222-8333-444455556666", creditId: "x", expectedVersion: 3 };
    await act(() => result.current.submit(payload));
    expect(result.current.state.phase).toBe("unknown");
    expect(result.current.locked).toBe(true);
    await act(() => result.current.retry());
    expect(run).toHaveBeenCalledTimes(2);
    expect(run.mock.calls[1]![0]).toEqual(run.mock.calls[0]![0]);
    expect((run.mock.calls[1]![0] as { idempotencyKey: string }).idempotencyKey).toBe(payload.idempotencyKey);
    expect(result.current.state.phase).toBe("ok");
  });
});

describe("revisión de GPT (F181-01 y F181-02)", () => {
  const CONFLICT: Outcome = { status: "rejected", error: "creditVersionConflict", currentVersion: 4 };
  const last = (fn: typeof updateCreditAction) => fn.mock.calls.at(-1)![0] as { expectedVersion: number; terms?: Record<string, unknown>; shares?: Record<string, number>; idempotencyKey: string };
  const withInsurance = { insuranceMinor: 118_400n * 100n, installmentMinor: (INSTALLMENT_FIXTURE + 118_400n) * 100n };

  it("F181-01 · editar: el borrador de la versión 3 no puede pisar el seguro que la pareja puso en la 4", async () => {
    const user = userEvent.setup();
    const v3 = detail({}, { version: 3 }).credit;
    const v4 = detail({}, { version: 4, ...withInsurance }).credit;
    const sheet = (credit: typeof v3) => <CreditFormSheet open onOpenChange={() => {}} context="me" credit={credit} today={TODAY} onSaved={() => {}} onConflict={() => {}} />;
    const { rerender } = render(sheet(v3));
    const dialog = await view.findByRole("dialog");
    const name = within(dialog).getByLabelText(c.form.name);
    await user.clear(name);
    await user.type(name, "Apartamento nuevo");
    updateCreditAction.mockResolvedValueOnce(CONFLICT).mockResolvedValueOnce(CONFLICT);
    await user.click(within(dialog).getByRole("button", { name: c.form.saveEdit }));
    expect(last(updateCreditAction)).toMatchObject({ expectedVersion: 3, terms: { name: "Apartamento nuevo", insurance: "0" } });
    expect(await within(dialog).findByText(c.notices.conflictDraft)).toBeTruthy();
    // JT702: router.refresh() trae la versión 4 con el seguro de la pareja.
    rerender(sheet(v4));
    await user.click(within(dialog).getByRole("button", { name: c.form.saveEdit }));
    // El borrador viejo sigue yendo con la versión de apertura: la base lo rechaza y el seguro nuevo no se pisa.
    expect(last(updateCreditAction).expectedVersion).toBe(3);
    expect(updateCreditAction.mock.calls.every(([p]) => (p as { expectedVersion: number }).expectedVersion === 3)).toBe(true);
    // «Cargar lo vigente» descarta el borrador y abre la versión 4, con su seguro.
    await user.click(within(view.getByRole("dialog")).getByRole("button", { name: c.notices.reload }));
    const fresh = view.getByRole("dialog");
    expect((within(fresh).getByLabelText(c.form.name) as HTMLInputElement).value).toBe("Apartamento");
    await user.click(within(fresh).getByRole("button", { name: c.form.saveEdit }));
    expect(last(updateCreditAction)).toMatchObject({ expectedVersion: 4, terms: { insurance: "118400" } });
  });

  it("F181-01 · responsabilidad acordada: el borrador de la versión 3 no se reenvía con la 4", async () => {
    const user = userEvent.setup();
    const shares = [{ person: "me" as const, percent: 50, joinOrder: 1 }, { person: "partner" as const, percent: 50, joinOrder: 2 }];
    const at = (version: number, partner: number) => detail({ shares: [shares[0]!, { ...shares[1]!, percent: partner }].map((x, i) => (i === 0 ? { ...x, percent: 100 - partner } : x)) }, { context: "us", version });
    const { rerender } = render(<CreditDetailView detail={at(3, 50)} members={members} linkOptions={[]} />);
    await user.click(view.getByRole("button", { name: c.shares.edit }));
    const dialog = await view.findByRole("dialog");
    const mine = within(dialog).getByLabelText(c.shares.percentLabel("Ana"));
    const theirs = within(dialog).getByLabelText(c.shares.percentLabel("Beto"));
    await user.clear(mine); await user.type(mine, "70");
    await user.clear(theirs); await user.type(theirs, "30");
    setCreditSharesAction.mockResolvedValueOnce(CONFLICT).mockResolvedValueOnce(CONFLICT);
    await user.click(within(dialog).getByRole("button", { name: c.shares.save }));
    expect(last(setCreditSharesAction).expectedVersion).toBe(3);
    // La pareja dejó 40/60 en la versión 4.
    rerender(<CreditDetailView detail={at(4, 60)} members={members} linkOptions={[]} />);
    await user.click(within(view.getByRole("dialog")).getByRole("button", { name: c.shares.save }));
    expect(last(setCreditSharesAction).expectedVersion).toBe(3);
    await user.click(within(view.getByRole("dialog")).getByRole("button", { name: c.notices.reload }));
    const fresh = view.getByRole("dialog");
    expect((within(fresh).getByLabelText(c.shares.percentLabel("Beto")) as HTMLInputElement).value).toBe("60");
    await user.click(within(fresh).getByRole("button", { name: c.shares.save }));
    expect(last(setCreditSharesAction)).toMatchObject({ expectedVersion: 4, shares: { [ME]: 40, [PARTNER]: 60 } });
  });

  it("F181-02 · con el resultado desconocido la hoja del abono no se cierra por ninguna vía, y reintentar y comprobar usan la misma clave", async () => {
    const user = userEvent.setup();
    render(<CreditDetailView detail={detail()} members={null} linkOptions={[]} />);
    await user.click(view.getAllByRole("button", { name: c.actions.prepayment })[0]!);
    let dialog = await view.findByRole("dialog");
    await user.type(within(dialog).getByLabelText(c.prepaymentSheet.amount), "5000000");
    await user.click(within(dialog).getAllByRole("radio")[0]!);
    recordCreditEventAction.mockResolvedValueOnce({ status: "unknown" }).mockResolvedValueOnce({ status: "unknown" });
    await user.click(within(dialog).getByRole("button", { name: c.prepaymentSheet.save }));
    expect(await within(dialog).findByRole("button", { name: copy.writes.retry })).toBeTruthy();
    const key = last(recordCreditEventAction).idempotencyKey;

    // Cancelar, la X, Escape y el clic fuera: la hoja sigue abierta.
    const cancel = within(dialog).getByRole("button", { name: c.confirm.cancel });
    expect(cancel.getAttribute("aria-disabled")).toBe("true");
    await user.click(cancel);
    expect(view.getByRole("dialog")).toBeTruthy();
    await user.click(within(dialog).getByRole("button", { name: copy.primitives.close }));
    expect(view.getByRole("dialog")).toBeTruthy();
    await user.keyboard("{Escape}");
    expect(view.getByRole("dialog")).toBeTruthy();
    fireEvent.pointerDown(document.body);
    fireEvent.click(document.body);
    dialog = view.getByRole("dialog");
    expect(within(dialog).getByRole("button", { name: copy.writes.retry })).toBeTruthy();

    // «Reintentar» y «Comprobar estado» van con la misma clave y la misma carga.
    await user.click(within(dialog).getByRole("button", { name: copy.writes.retry }));
    expect(recordCreditEventAction).toHaveBeenCalledTimes(2);
    expect(last(recordCreditEventAction).idempotencyKey).toBe(key);
    expect(recordCreditEventAction.mock.calls[1]![0]).toEqual(recordCreditEventAction.mock.calls[0]![0]);
    await user.click(within(view.getByRole("dialog")).getByRole("button", { name: copy.writes.check }));
    expect(checkCreditWriteAction).toHaveBeenLastCalledWith({ action: "record_credit_event", idempotencyKey: key });
    expect(view.getByRole("dialog")).toBeTruthy();
  });
});

// Verificación por agentes (15 dic 2026): M3, M4, M9, el foco al llegar y los bajos B11 de Créditos. Datos ficticios.
describe("verificación por agentes (M3, M4, M9, B11)", () => {
  // El caso del arnés «abono-plazo», reconstruido: $95.000.000 al 10,8 % E.A., 180 cuotas de $1.038.358 desde el 5 ene 2025,
  // y un abono de $4.000.000 que reduce el plazo el 10 dic 2026.
  const S1 = { principalMinor: 95_000_000n * 100n, rateEaMillionths: 108_000, rateMonthlyE18: monthlyRateE18(108_000), installmentMinor: 1_038_358n * 100n, termMonths: 180, startDate: "2024-12-05", firstDueDate: "2025-01-05", payDay: 5 };
  const abonoPlazo = () => detail({ today: "2026-12-15", events: [event({ kind: "prepayment", effectiveDate: "2026-12-10", amountMinor: 4_000_000n * 100n, prepaymentMode: "term" })] }, S1);

  it("M4 · tras un abono a plazo, la última cuota ($856.459 menos) lleva la nota del abono, no la del redondeo", () => {
    const d = abonoPlazo();
    const rows = buildSchedule(creditTerms(d.credit), creditEvents(d.events)).rows.filter((r) => r.kind === "installment");
    const last = rows.at(-1)!, prev = rows.at(-2)!;
    expect(prev.payment - last.payment).toBe(856_459n);
    const { container } = render(<CreditTableView detail={d} members={null} />);
    expect(container.textContent).toContain("menos que las demás: tras el abono que redujo el plazo");
    expect(container.textContent).not.toContain("redondeo");
    expect(view.getAllByText(c.table.marks.lastRest).length).toBeGreaterThan(0);
    expect(view.queryAllByText(c.table.marks.last)).toHaveLength(0);
  });

  it("M4 · con la cuota teórica y sin abonos, la diferencia es de redondeo y conserva su nota", () => {
    const d = detail();
    expect(lastInstallmentCause(buildSchedule(creditTerms(d.credit), creditEvents(d.events)))).toBe("rounding");
    const { container } = render(<CreditTableView detail={d} members={null} />);
    expect(container.textContent).toContain("$149 más que las demás: absorbe el redondeo al peso");
    expect(view.getAllByText(c.table.marks.last).length).toBeGreaterThan(0);
  });

  it("B11 · los botones que despliegan cuotas plegadas dicen que están cerrados", () => {
    render(<CreditTableView detail={detail()} members={null} />);
    const buttons = view.getAllByRole("button", { name: /Mostrar las cuotas/ });
    expect(buttons.length).toBeGreaterThan(0);
    for (const b of buttons) expect(b.getAttribute("aria-expanded")).toBe("false");
  });

  it("M9 · guardar vacío lleva el foco al primer campo con error, y el día de pago vacío no da error", async () => {
    const user = userEvent.setup();
    render(<CreditForm context="me" today={TODAY} onSaved={vi.fn()} />);
    await user.click(view.getByRole("button", { name: c.form.save }));
    expect(document.activeElement).toBe(view.getByLabelText(c.form.name));
    expect(view.queryByText(c.form.payDayInvalid)).toBeNull();
    expect(validateDraft({ ...emptyDraft(), name: "Moto", principal: 10_000_000, startDate: "2026-11-01", rate: "12", term: "24", firstDue: "2026-12-05" }, TODAY).ok).toBe(true);
    // Corregido el nombre, el foco va al siguiente inválido.
    await user.type(view.getByLabelText(c.form.name), "Moto");
    await user.click(view.getByRole("button", { name: c.form.save }));
    expect(document.activeElement).toBe(view.getByLabelText(c.form.balance));
  });

  it("M3 · cada forma de registrar dice cuándo elegirla; la nota de la cuota se entiende", async () => {
    const user = userEvent.setup();
    render(<CreditForm context="me" today={TODAY} onSaved={vi.fn()} />);
    expect(view.getByText(c.form.startAnchorHelp)).toBeTruthy();
    await user.click(view.getByRole("radio", { name: c.form.startDisbursement }));
    expect(view.getByText(c.form.startDisbursementHelp)).toBeTruthy();
    expect(c.paid.limitation).toMatch(/la cuota completa cuenta como gasto del mes/);
    expect(c.paid.limitation).not.toMatch(/capital incluido/);
  });

  it("M3 · la nota corta de la cuota va junto al desglose de la próxima cuota", () => {
    render(<CreditDetailView detail={detail()} members={null} linkOptions={[]} />);
    const next = view.getByRole("region", { name: c.detail.next });
    expect(next.textContent).toContain(c.paid.limitationShort);
  });

  it("foco al llegar · tras «Registrar el crédito», el detalle enfoca su título", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<NewCreditForm context="me" today={TODAY} />);
    await user.type(view.getByLabelText(c.form.name), "Moto");
    await user.type(view.getByLabelText(c.form.balance), "10000000");
    fireEvent.change(view.getByLabelText(c.form.balanceDate), { target: { value: "2026-11-01" } });
    await user.type(view.getByLabelText(c.form.rate), "12");
    await user.type(view.getByLabelText(c.form.termRemaining), "24");
    fireEvent.change(view.getByLabelText(c.form.nextDue), { target: { value: "2026-12-05" } });
    await user.click(view.getByRole("button", { name: c.form.save }));
    await vi.waitFor(() => expect(createCreditAction).toHaveBeenCalled());
    await act(async () => {});
    unmount();
    render(<CreditDetailView detail={detail()} members={null} linkOptions={[]} />);
    expect(document.activeElement).toBe(view.getByRole("heading", { level: 1, name: "Apartamento" }));
  });

  it("sin guardar antes, entrar al detalle no mueve el foco", () => {
    render(<CreditDetailView detail={detail()} members={null} linkOptions={[]} />);
    expect(document.activeElement).not.toBe(view.getByRole("heading", { level: 1, name: "Apartamento" }));
  });

  it("B11 · el diálogo de anular dice el importe y la fecha del abono", async () => {
    const user = userEvent.setup();
    render(<CreditDetailView detail={detail({ events: [event({ kind: "prepayment", effectiveDate: "2026-06-10", amountMinor: 5_000_000n * 100n, prepaymentMode: "term" })] })} members={null} linkOptions={[]} />);
    await user.click(view.getAllByRole("button", { name: /^Anular el abono del/ })[0]!);
    const dialog = await view.findByRole("dialog");
    expect(within(dialog).getByText(/^Abono de \$.*5\.000\.000 del .*\. El crédito se vuelve a calcular sin él/)).toBeTruthy();
  });
});

// V3 de Alejandro en el iPhone (17 dic 2026): en /plan/creditos/nuevo, «Registrar el crédito» quedaba fijo sobre la barra
// inferior y tapaba «Cuota del banco», y al final dejaba un hueco de ~100 px. El pie fijo (SheetDock) es de las hojas (decisión
// 51); en la página, las acciones van en el flujo, al final de la tarjeta.
describe("alta en su página: las acciones en el flujo, sin el pie fijo de las hojas", () => {
  it("la página no usa el pie fijo (ni sticky, ni el relleno de área segura, ni el margen negativo)", () => {
    render(<NewCreditForm context="us" today={TODAY} />);
    const submit = view.getByRole("button", { name: copy.credits.form.save });
    expect(submit.closest("[data-sheet-dock]")).toBeNull();
    const actions = submit.closest<HTMLElement>("[data-page-actions]")!;
    expect(actions).not.toBeNull();
    expect(actions.className).not.toMatch(/sticky|safe-area|-mx-5/);
  });

  it("en la hoja sigue en el pie fijo", () => {
    render(<CreditFormSheet open onOpenChange={() => {}} context="me" today={TODAY} onSaved={() => {}} />);
    expect(view.getByRole("button", { name: copy.credits.form.save }).closest("[data-sheet-dock]")).not.toBeNull();
  });
});
