// 010 PR B · T021 a T030 — capa: componentes (RTL). El vacío sin cifras; «sin saldo» no suma; las sumas dicen «saldos
// declarados» y cada dato lleva su fecha; «Tu parte de lo de Nosotros» aparte; el alta con el tope de Patrimonio (R11);
// «Revisar saldos» en una sola escritura y F182-02 (JT808); anular explica que los «sin cambio» siguen (FR-021); archivar
// conserva el vínculo (M1); «Valor menos lo que se debe» rotulado como estimado y el caso pagado (P-9); el barrido del
// copy prohibido. Datos ficticios.
import { cleanup, fireEvent, render, screen as view, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn(), back: vi.fn() }), usePathname: () => "/plan/patrimonio", useSearchParams: () => new URLSearchParams() }));
vi.mock("@/components/shell/context-selector", () => ({ ContextSelector: () => null, useOptionalContextChoice: () => null }));
type Outcome = { status: "ok"; value: { itemId: string | null; version: number | null } } | { status: "rejected"; error: string; currentVersion?: number; staleConfirms?: unknown[] } | { status: "unknown" };
const OK: Outcome = { status: "ok", value: { itemId: "x", version: 2 } };
const createNetWorthItemAction = vi.fn<(p: Record<string, unknown>) => Promise<Outcome>>(async () => OK);
const recordNetWorthSnapshotsAction = vi.fn<(p: Record<string, unknown>) => Promise<Outcome>>(async () => OK);
const netWorthWarningsAction = vi.fn(async () => [] as string[]);
vi.mock("./actions", () => ({
  createNetWorthItemAction, recordNetWorthSnapshotsAction, netWorthWarningsAction,
  updateNetWorthItemAction: vi.fn(async () => OK), archiveNetWorthItemAction: vi.fn(async () => OK), setNetWorthSharesAction: vi.fn(async () => OK),
  voidNetWorthSnapshotAction: vi.fn(async () => OK), linkCreditAction: vi.fn(async () => OK), unlinkCreditAction: vi.fn(async () => OK),
  checkNetWorthWriteAction: vi.fn(async () => ({ state: "not_found" })),
}));

const { copy } = await import("@/lib/copy/es");
const { dateLabel } = await import("@/features/credits/format");
const { AmountInput } = await import("@/components/ui/amount-input");
const { buildDetail, buildSummary } = await import("./model");
const { NetWorthSummary } = await import("./summary");
const { NetWorthItemView } = await import("./item-detail");
const { ItemForm } = await import("./item-form");
const { ReviewForm, reviewPayload } = await import("./review-sheet");
const { NetWorthEntry } = await import("./entry");
const { ArchiveSheet, VoidSheet } = await import("./sheets");
const { TODAY, credit, detailOf, item, members, overview, scenario, snap } = await import("./test-fixtures");

const c = copy.netWorth;
afterEach(cleanup);
beforeEach(() => { createNetWorthItemAction.mockClear(); recordNetWorthSnapshotsAction.mockClear(); });

// DEC-R17, FR-085, FR-087: ni «disponible», ni «te alcanza», ni «Activos» o «Pasivos» en pantalla.
const FORBIDDEN = [/\bdisponible\b/i, /te alcanza/i, /puedes gastar/i, /tienes para/i, /\bactivos\b/i, /\bpasivos\b/i, /total gastado/i];
function rendered(node: HTMLElement) {
  const labels = [...node.querySelectorAll("[aria-label]")].map((el) => el.getAttribute("aria-label")).join(" · ");
  return `${node.textContent ?? ""} · ${labels}`;
}
function sweep(node: HTMLElement, state: string) {
  for (const p of FORBIDDEN) expect(rendered(node), `${state}: ${p}`).not.toMatch(p);
}

describe("resumen (T021, T022, T029)", () => {
  it("vacío: sin cifras y con las tres formas de empezar (FR-082)", () => {
    const { container } = render(<NetWorthSummary model={buildSummary(overview(), null)} members={null} />);
    expect(view.getByText(c.empty.me.title)).toBeTruthy();
    for (const a of [c.empty.me.account, c.empty.me.asset, c.empty.me.liability]) expect(view.getByRole("button", { name: a })).toBeTruthy();
    expect(container.textContent).not.toMatch(/\$\s?\d/);
    sweep(container, "vacío");
  });

  it("«sin saldo» no suma ni es $0; las cuentas dicen «saldos declarados» y cada dato lleva su fecha", () => {
    const s = scenario();
    const model = buildSummary(overview({ items: s.items, credits: s.credits }), null);
    const { container } = render(<NetWorthSummary model={model} members={null} />);
    const accounts = view.getByRole("region", { name: c.sections.accounts });
    // 8.420.000 + 20.000.000; Efectivo no suma.
    expect(within(accounts).getByText("$28.420.000")).toBeTruthy();
    expect(within(accounts).getByText(c.sections.accountsSum)).toBeTruthy();
    expect(within(accounts).getByText(c.row.noBalance)).toBeTruthy();
    expect(within(accounts).getByText("15 dic 2026")).toBeTruthy();
    expect(view.getByText(c.hero.declared, { exact: false })).toBeTruthy();
    expect(view.getByText(c.hero.noBalance(1), { exact: false })).toBeTruthy();
    // El CDT (90 días) y el apartamento están desactualizados: ícono y texto, no solo color.
    expect(view.getByText(c.stale.notice(model.totals.staleCount))).toBeTruthy();
    expect(within(accounts).getAllByText(/Desactualizado · \d+ días/).length).toBeGreaterThan(0);
    // Los créditos de la 009 restan en Deudas y llevan a Créditos.
    const debts = view.getByRole("region", { name: c.sections.debts });
    expect(within(debts).getByRole("link", { name: "Crédito hipotecario" }).getAttribute("href")).toMatch(/^\/plan\/creditos\//);
    expect(view.getByText(c.goals.me)).toBeTruthy();
    sweep(container, "resumen");
  });

  it("en Yo, «Tu parte de lo de Nosotros» va aparte y nunca se suma a lo propio (FR-053)", () => {
    const own = item({ name: "Ahorros", itemClass: "account", itemType: "savings", snapshots: [snap(1_000_000n, "2026-12-18")] });
    const shared = item({ name: "Casa", context: "us", itemClass: "asset", itemType: "home", snapshots: [snap(100_000_000n, "2026-12-01")], shares: [{ person: "me", percent: 50, joinOrder: 1 }, { person: "partner", percent: 50, joinOrder: 2 }] });
    const model = buildSummary(overview({ items: [own], sharedItems: [shared] }), null);
    render(<NetWorthSummary model={model} members={members} />);
    const hero = view.getByRole("region", { name: c.hero.net("20 dic 2026") });
    expect(within(hero).getAllByText("$1.000.000").length).toBeGreaterThan(0);
    expect(within(hero).queryByText(/51\.000\.000/)).toBeNull();
    const yours = view.getByRole("region", { name: c.yourShare.title });
    expect(within(yours).getAllByText("$50.000.000").length).toBeGreaterThan(0);
    expect(within(yours).getByText(c.yourShare.eyebrow)).toBeTruthy();
  });

  it("la entrada desde Plan no lleva cifras", () => {
    const { container } = render(<NetWorthEntry context="us" />);
    expect(container.textContent).toContain(c.entry.labelUs);
    expect(container.textContent).not.toMatch(/\$/);
  });
});

describe("alta (T021, R11)", () => {
  it("guarda $1.234.567.891 exacto con el tope de Patrimonio", async () => {
    const user = userEvent.setup();
    render(<ItemForm context="me" today={TODAY} onSaved={vi.fn()} />);
    await user.type(view.getByLabelText(c.form.name), "Fondo");
    await user.type(view.getByLabelText(c.form.firstAmount.account), "1234567891");
    expect((view.getByLabelText(c.form.firstAmount.account) as HTMLInputElement).value).toBe("1.234.567.891");
    await user.click(view.getByRole("button", { name: c.form.save }));
    expect(createNetWorthItemAction).toHaveBeenCalledTimes(1);
    const payload = createNetWorthItemAction.mock.calls[0]![0];
    expect(payload.firstSnapshot).toEqual({ amount: "1234567891", asOfDate: TODAY });
    expect(payload.itemClass).toBe("account");
  });

  it("«Disponibilidad» se llama solo así; su ayuda es la descripción", () => {
    render(<ItemForm context="me" today={TODAY} onSaved={vi.fn()} />);
    const field = view.getByRole("combobox", { name: c.form.availability });
    expect(document.getElementById(field.getAttribute("aria-describedby")!)?.textContent).toBe(c.form.availabilityHelp);
  });

  it("sin saldo, el alta no manda foto (queda «sin saldo», no $0)", async () => {
    const user = userEvent.setup();
    render(<ItemForm context="us" today={TODAY} initialClass="asset" onSaved={vi.fn()} />);
    await user.type(view.getByLabelText(c.form.name), "Moto");
    await user.click(view.getByRole("button", { name: c.form.save }));
    expect(createNetWorthItemAction.mock.calls[0]![0].firstSnapshot).toBeNull();
    expect(createNetWorthItemAction.mock.calls[0]![0].context).toBe("us");
  });

  it("la entrada de siempre sigue sin aceptar más de $999.999.999", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<AmountInput label="Monto" onValueChange={onValueChange} />);
    await user.type(view.getByLabelText("Monto"), "1234567891");
    expect((view.getByLabelText("Monto") as HTMLInputElement).value).toBe("123.456.789");
  });
});

describe("«Revisar saldos» (T024; FR-025; F182-02)", () => {
  function rows() {
    const s = scenario();
    return { s, model: buildSummary(overview({ items: s.items, credits: s.credits }), null) };
  }

  it("una sola escritura: saldos nuevos (escrito y editado, $1.234.567.891 al peso) y «sin cambio» con la fecha de hoy; las filas sin tocar no se guardan", async () => {
    const user = userEvent.setup();
    const { s, model } = rows();
    const onSaved = vi.fn();
    render(<ReviewForm rows={model.review} today={TODAY} onSaved={onSaved} onCancel={vi.fn()} />);
    await user.click(view.getByRole("radio", { name: c.review.all(model.review.length) }));
    const cdt = view.getByLabelText(c.review.newLabel("CDT Banco")) as HTMLInputElement;
    await user.type(cdt, "1234567890");
    await user.type(cdt, "{Backspace}1");
    expect(cdt.value).toBe("1.234.567.891");
    await user.click(view.getByRole("button", { name: c.review.sameLabel("Apartamento") }));
    expect(view.getByRole("button", { name: c.review.save(2) })).toBeTruthy();
    await user.click(view.getByRole("button", { name: c.review.save(2) }));
    expect(recordNetWorthSnapshotsAction).toHaveBeenCalledTimes(1);
    const sent = recordNetWorthSnapshotsAction.mock.calls[0]![0].rows as unknown[];
    expect(sent).toEqual([
      { itemId: s.cdt.id, kind: "new", amount: "1234567891", asOfDate: TODAY },
      { itemId: s.home.id, kind: "confirm", confirmsSnapshotId: s.home.snapshots[0]!.id },
    ]);
    expect(onSaved).toHaveBeenCalledWith(c.review.saved(2));
  });

  it("«sin cambio» no existe en una fila sin saldo y se desactiva al escribir un importe", async () => {
    const user = userEvent.setup();
    const { model } = rows();
    render(<ReviewForm rows={model.review} today={TODAY} onSaved={vi.fn()} onCancel={vi.fn()} />);
    await user.click(view.getByRole("radio", { name: c.review.all(model.review.length) }));
    expect(view.queryByRole("button", { name: c.review.sameLabel("Efectivo") })).toBeNull();
    await user.type(view.getByLabelText(c.review.newLabel("Tarjeta")), "900000");
    expect((view.getByRole("button", { name: c.review.sameLabel("Tarjeta") }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("F182-02 · JT808: marca la fila, muestra el saldo vigente nuevo, desmarca su «sin cambio» y conserva los demás borradores", async () => {
    const user = userEvent.setup();
    const { s, model } = rows();
    recordNetWorthSnapshotsAction.mockResolvedValueOnce({
      status: "rejected", error: "netWorthConfirmStale",
      staleConfirms: [{ itemId: s.home.id, currentSnapshotId: "aaaaaaaa-0000-4000-8000-999999999999", currentAmountMinor: String(335_000_000n * 100n), currentAsOfDate: "2026-12-19", currentAuthor: "partner" }],
    });
    render(<ReviewForm rows={model.review} today={TODAY} members={members} onSaved={vi.fn()} onCancel={vi.fn()} />);
    await user.click(view.getByRole("radio", { name: c.review.all(model.review.length) }));
    await user.type(view.getByLabelText(c.review.newLabel("CDT Banco")), "20150000");
    await user.click(view.getByRole("button", { name: c.review.sameLabel("Apartamento") }));
    await user.click(view.getByRole("button", { name: c.review.save(2) }));
    expect(await view.findByText(c.review.nothingSaved)).toBeTruthy();
    expect(view.getByText(c.review.changedBody("$320.000.000", "1 oct 2026", "$335.000.000", "19 dic 2026"), { exact: false })).toBeTruthy();
    expect(view.getByRole("button", { name: c.review.sameLabel("Apartamento") }).getAttribute("aria-pressed")).toBe("false");
    // B1: el aviso «tu borrador sigue aquí» va en la fila que conserva su borrador, no en la que cambió.
    expect(view.getAllByText(c.review.kept)).toHaveLength(1);
    expect((view.getByLabelText(c.review.newLabel("CDT Banco")) as HTMLInputElement).value).toBe("20.150.000");
    // Confirmar de nuevo la foto vigente nueva: otra carga y otra clave.
    await user.click(view.getByRole("button", { name: c.review.sameLabel("Apartamento") }));
    await user.click(view.getByRole("button", { name: c.review.save(2) }));
    const [first, second] = recordNetWorthSnapshotsAction.mock.calls.map((call) => call[0]);
    expect(second!.idempotencyKey).not.toBe(first!.idempotencyKey);
    expect((second!.rows as unknown[])[1]).toEqual({ itemId: s.home.id, kind: "confirm", confirmsSnapshotId: "aaaaaaaa-0000-4000-8000-999999999999" });
  });

  it("M3 (pre-revisión del 187): en Nosotros, la fila dice el autor real del saldo vigente nuevo tras JT808", async () => {
    const user = userEvent.setup();
    const { s, model } = rows();
    recordNetWorthSnapshotsAction.mockResolvedValueOnce({
      status: "rejected", error: "netWorthConfirmStale",
      staleConfirms: [{ itemId: s.home.id, currentSnapshotId: "aaaaaaaa-0000-4000-8000-999999999998", currentAmountMinor: String(330_000_000n * 100n), currentAsOfDate: "2026-12-19", currentAuthor: "me" }],
    });
    render(<ReviewForm rows={model.review} today={TODAY} members={members} onSaved={vi.fn()} onCancel={vi.fn()} />);
    await user.click(view.getByRole("radio", { name: c.review.all(model.review.length) }));
    await user.click(view.getByRole("button", { name: c.review.sameLabel("Apartamento") }));
    await user.click(view.getByRole("button", { name: c.review.save(1) }));
    expect(await view.findByText(c.review.nothingSaved)).toBeTruthy();
    expect(view.getAllByText(`· ${c.row.by("Ana")}`).length).toBeGreaterThan(0);
    expect(view.queryByText(`· ${c.row.by("Beto")}`)).toBeNull();
  });

  it("M1 (pre-revisión del 187): JT808 sin detalle desmarca todos los «sin cambio», muestra el aviso y conserva lo escrito", async () => {
    const user = userEvent.setup();
    const { model } = rows();
    recordNetWorthSnapshotsAction.mockResolvedValueOnce({ status: "rejected", error: "netWorthConfirmStale" });
    render(<ReviewForm rows={model.review} today={TODAY} onSaved={vi.fn()} onCancel={vi.fn()} />);
    await user.click(view.getByRole("radio", { name: c.review.all(model.review.length) }));
    await user.type(view.getByLabelText(c.review.newLabel("CDT Banco")), "20150000");
    await user.click(view.getByRole("button", { name: c.review.sameLabel("Apartamento") }));
    await user.click(view.getByRole("button", { name: c.review.sameLabel("Tarjeta") }));
    await user.click(view.getByRole("button", { name: c.review.save(3) }));
    expect(await view.findByText(c.errors.netWorthConfirmStale)).toBeTruthy();
    expect(view.getByRole("button", { name: c.review.sameLabel("Apartamento") }).getAttribute("aria-pressed")).toBe("false");
    expect(view.getByRole("button", { name: c.review.sameLabel("Tarjeta") }).getAttribute("aria-pressed")).toBe("false");
    expect((view.getByLabelText(c.review.newLabel("CDT Banco")) as HTMLInputElement).value).toBe("20.150.000");
    // Un nuevo intento solo lleva lo escrito: ningún «sin cambio» viejo vuelve a viajar.
    await user.click(view.getByRole("button", { name: c.review.save(1) }));
    expect((recordNetWorthSnapshotsAction.mock.calls[1]![0].rows as { kind: string }[]).map((x) => x.kind)).toEqual(["new"]);
  });

  it("reviewPayload: «sin cambio» sin foto vigente no se manda", () => {
    expect(reviewPayload([{ id: "a", current: null }], { a: { amount: null, same: true } }, TODAY)).toEqual([]);
  });
});

describe("detalle (T023, T025 a T028)", () => {
  it("un bien con su crédito: «Valor menos lo que se debe» rotulado como estimado", () => {
    const s = scenario();
    const model = buildDetail(detailOf(s.home), s.credits, s.items, null);
    const { container } = render(<NetWorthItemView model={model} members={null} />);
    const card = view.getByRole("region", { name: c.detail.credit.title });
    expect(within(card).getByText(c.detail.credit.equity)).toBeTruthy();
    expect(within(card).getByText(c.detail.credit.estimated)).toBeTruthy();
    expect(within(card).getByText(c.detail.credit.note.me)).toBeTruthy();
    sweep(container, "detalle");
  });

  it("P-9 · con el crédito pagado no hay resta y lo dice", () => {
    const s = scenario();
    const paid = { ...s.apto, status: "paid" as const };
    const model = buildDetail(detailOf(s.home), [paid], s.items, null);
    render(<NetWorthItemView model={model} members={null} />);
    const card = view.getByRole("region", { name: c.detail.credit.title });
    expect(within(card).getByText(c.detail.credit.paid)).toBeTruthy();
    expect(within(card).queryByText(c.detail.credit.equity)).toBeNull();
  });

  it("B3 (pre-revisión del 187): con el crédito vinculado archivado, el texto no dice «pagado»", () => {
    const s = scenario();
    const model = buildDetail(detailOf(s.home), [{ ...s.apto, status: "archived" as const }], s.items, null);
    render(<NetWorthItemView model={model} members={null} />);
    const card = view.getByRole("region", { name: c.detail.credit.title });
    expect(within(card).getByText(c.detail.credit.archivedLinked)).toBeTruthy();
    expect(within(card).queryByText(c.detail.credit.paid)).toBeNull();
  });

  it("F187-01: con solo un bien archivado, el resumen sigue vacío y sin cifras, y el archivado lleva a su detalle e historial", () => {
    const moto = item({ name: "Moto vieja", itemClass: "asset", itemType: "vehicle", status: "archived", snapshots: [snap(9_000_000n, "2026-06-01")] });
    const model = buildSummary(overview({ items: [moto] }), null);
    expect(model.empty).toBe(true);
    const { container } = render(<NetWorthSummary model={model} members={null} />);
    expect(view.getByText(c.empty.me.title)).toBeTruthy();
    expect(view.queryByRole("region", { name: c.hero.net(dateLabel(TODAY)) })).toBeNull();
    expect(view.getByText(`${c.sections.archived} (1)`)).toBeTruthy();
    const link = view.getByRole("link", { name: /Moto vieja/ });
    expect(link.getAttribute("href")).toBe(`/plan/patrimonio/${moto.id}`);
    // Ninguna cifra del patrimonio vigente: el único importe es el del archivado, dentro de su sección.
    const archivedSection = container.querySelector("details")!;
    const outside = (container.textContent ?? "").replace(archivedSection.textContent ?? "", "");
    expect(outside).not.toMatch(/\$\s?\d/);
    cleanup();
    render(<NetWorthItemView model={buildDetail(detailOf(moto), [], [moto], null)} members={null} />);
    const history = view.getByRole("region", { name: c.detail.history.title.asset });
    expect(within(history).getByText("$9.000.000")).toBeTruthy();
  });

  it("ADR-023: un bien activo con un crédito vinculado puede vincular otro elegible", async () => {
    const user = userEvent.setup();
    const { linkCreditAction } = await import("./actions");
    const s = scenario();
    const lote = credit("Crédito del parqueadero");
    const model = buildDetail(detailOf(s.home), [...s.credits, lote], s.items, null);
    expect(model.linkOptions.map((o) => o.id)).toEqual([lote.id]);
    render(<NetWorthItemView model={model} members={null} />);
    const card = view.getByRole("region", { name: c.detail.credit.title });
    await user.click(within(card).getByRole("button", { name: c.actions.link }));
    const sheet = view.getByRole("dialog", { name: c.link.sheetTitle });
    await user.click(within(sheet).getByRole("radio", { name: /Crédito del parqueadero/ }));
    await user.click(within(sheet).getByRole("button", { name: c.link.save }));
    expect(vi.mocked(linkCreditAction)).toHaveBeenCalledWith(expect.objectContaining({ itemId: s.home.id, creditId: lote.id }));
  });

  it("M1 · un bien archivado conserva el vínculo y se puede desvincular", () => {
    const s = scenario();
    const archived = { ...s.home, status: "archived" as const };
    const model = buildDetail(detailOf(archived), s.credits, s.items, null);
    render(<NetWorthItemView model={model} members={null} />);
    expect(view.getByRole("button", { name: `${c.actions.unlink}: Crédito hipotecario` })).toBeTruthy();
    expect(view.queryByRole("button", { name: c.actions.edit })).toBeNull();
  });

  it("el historial tacha la anulada y marca la vigente; anular explica que los «sin cambio» siguen (FR-021)", () => {
    const voided = snap(300_000_000n, "2026-11-01", { voidedAt: "2026-11-02T10:00:00Z" });
    const x = item({ name: "Casa", itemClass: "asset", itemType: "home", snapshots: [snap(320_000_000n, "2026-10-01"), voided] });
    const model = buildDetail(detailOf(x), [], [x], null);
    render(<NetWorthItemView model={model} members={null} />);
    const history = view.getByRole("region", { name: c.detail.history.title.asset });
    expect(within(history).getByText(c.detail.history.voided)).toBeTruthy();
    expect(within(history).getByText(c.detail.history.current)).toBeTruthy();
    cleanup();
    render(<VoidSheet open onOpenChange={vi.fn()} onSaved={vi.fn()} snapshot={{ id: "s", amount: 320_000_000n, asOfDate: "2026-10-01" }} />);
    expect(view.getByText(c.confirm.voidConfirmations)).toBeTruthy();
  });

  it("M1 · archivar un bien vinculado avisa que el vínculo se conserva", () => {
    render(<ArchiveSheet open onOpenChange={vi.fn()} onSaved={vi.fn()} linked item={{ id: "i", name: "Casa", version: 2, itemClass: "asset", itemType: "home" }} />);
    expect(view.getByText(c.confirm.archiveLinked)).toBeTruthy();
  });

  it("el inmueble sobre planos cuenta solo lo pagado; el precio final es informativo", () => {
    const x = item({ name: "Apto en planos", itemClass: "asset", itemType: "off_plan", finalPriceMinor: 450_000_000n * 100n, snapshots: [snap(90_000_000n, "2026-12-01")] });
    render(<NetWorthItemView model={buildDetail(detailOf(x), [], [x], null)} members={null} />);
    const card = view.getByRole("region", { name: c.detail.offPlan.title });
    expect(within(card).getByText("$450.000.000")).toBeTruthy();
    expect(within(card).getByText(c.detail.offPlan.finalSub)).toBeTruthy();
  });
});

describe("copy (T030)", () => {
  it("ningún texto de Patrimonio dice «disponible», «te alcanza», «Activos» ni «Pasivos»", () => {
    const strings: string[] = [];
    const walk = (v: unknown) => {
      if (typeof v === "string") strings.push(v);
      else if (typeof v === "function") { try { strings.push(String((v as (...a: unknown[]) => unknown)("X", "X", "X", "X", "X"))); } catch { /* firma distinta */ } }
      else if (v && typeof v === "object") Object.values(v).forEach(walk);
    };
    walk(c);
    for (const s of strings) for (const p of FORBIDDEN) expect(s, s).not.toMatch(p);
  });

  it("un número negativo y un credit sin bien no rompen el resumen", () => {
    const debt = item({ name: "Préstamo de Juan", itemClass: "liability", itemType: "informal_debt", snapshots: [snap(5_000_000n, "2026-12-01")] });
    const model = buildSummary(overview({ items: [debt], credits: [credit("Libre inversión")] }), null);
    render(<NetWorthSummary model={model} members={null} />);
    expect(view.getByText(c.hero.negative)).toBeTruthy();
    fireEvent.click(view.getAllByRole("button", { name: c.actions.add })[0]!);
    expect(view.getByRole("dialog", { name: c.form.createTitle })).toBeTruthy();
  });
});

// Verificación por agentes (15 dic 2026): B4 y B11 de Patrimonio. Datos ficticios.
describe("verificación por agentes (B4, B11)", () => {
  it("B4 · la ayuda del valor de un bien habla de su valor, no de un saldo", async () => {
    const user = userEvent.setup();
    render(<ItemForm context="me" today={TODAY} onSaved={vi.fn()} />);
    expect(view.getByText(c.form.firstAmountHelp.account)).toBeTruthy();
    await user.click(view.getByRole("radio", { name: c.classes.asset }));
    expect(view.getByText(c.form.firstAmountHelp.asset)).toBeTruthy();
    expect(c.form.firstAmountHelp.asset).not.toMatch(/saldo/);
  });

  it("B11 · cambiar «Qué es» y la aparición de «Fecha del dato» se anuncian", async () => {
    const user = userEvent.setup();
    const { container } = render(<ItemForm context="me" today={TODAY} onSaved={vi.fn()} />);
    const region = () => container.querySelector("[aria-live='polite'].sr-only")!;
    expect(region().textContent).toBe("");
    await user.type(view.getByLabelText(c.form.firstAmount.account), "1000");
    expect(region().textContent).toBe(c.form.firstDateShown);
    expect(view.getByLabelText(c.form.firstDate)).toBeTruthy();
    await user.click(view.getByRole("radio", { name: c.classes.liability }));
    expect(region().textContent).toBe(c.form.classChanged(c.classes.liability));
  });
});
