// Ronda 2 del PR #147 · diagnóstico del fallo de privacidad a 1440 (capa: página del servidor, Vitest, sin DOM). Una regla
// que la lista del contexto no trae (la privada propia en Nosotros, una ajena o una inexistente) es «No encontramos» sin
// cargar su detalle: el mismo camino y el mismo resultado para las tres (ADR-016 §11.4). Antes, la privada propia en
// Nosotros cargaba el detalle completo (regla, instancias y metas) para descartarlo al final, así que un fallo de esas
// lecturas pintaba «No pudimos cargar» donde una inexistente pintaba «No encontramos».
import type { ReactElement, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { RuleView } from "./model";

vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({
  context: vi.fn(async (): Promise<"me" | "us" | null> => "us"),
  rules: vi.fn(),
  detail: vi.fn(),
  preview: vi.fn(),
}));
vi.mock("@/lib/server-context", () => ({ serverContext: mocks.context }));
vi.mock("@/features/activity/load", () => ({ today: () => "2026-12-05" }));
vi.mock("@/features/couple/shared-load", () => ({
  activeCouple: vi.fn(async () => [{ userId: "sara", name: "Sara", isMe: true, joinOrder: 1 }, { userId: "tomas", name: "Tomás", isMe: false, joinOrder: 2 }]),
}));
vi.mock("./load", () => ({
  loadRecurrences: mocks.rules,
  loadRecurrenceDetail: mocks.detail,
  loadChangePreview: mocks.preview,
  loadActiveGoals: vi.fn(async () => ({ ok: true, value: [] })),
  forContext: (rules: RuleView[], c: "me" | "us") => (c === "us" ? rules.filter((r) => r.context === "us") : rules),
}));
// 007 PR B1 (T089): la lista lee además el recuento de «Por confirmar»; aquí no importa.
vi.mock("./pending-load", () => ({ loadPendingCounts: vi.fn(async () => null) }));
const { RecurrencesPage } = await import("./recurrences-page");
const { RecurrenceNotFound, RecurrencesLoadError } = await import("./recurrences-states");

const rule = (id: string, context: "me" | "us") => ({ id, context, kind: "expense", state: "active", name: id }) as unknown as RuleView;
const PRIVATE = "11111111-1111-4111-8111-111111111111";
const SHARED = "22222222-2222-4222-8222-222222222222";
const MISSING = "00000000-0000-4000-8000-000000000000";

/** El nodo del detalle que la página entrega a RecurrencesLayout, en el contexto que pintó el servidor. */
async function detailNode(id: string, kind: "detail" | "edit" = "detail") {
  const page = (await RecurrencesPage({ route: kind === "detail" ? { kind, id } : { kind, id, view: "frequency" } })) as ReactElement<{ children: ReactElement[] }>;
  const view = page.props.children[1]!.props as { me: ReactNode; us: ReactNode };
  const body = (mocks.context.mock.results.at(-1) && (await mocks.context.mock.results.at(-1)!.value) === "us" ? view.us : view.me) as ReactElement<{ children: ReactElement[] }>;
  return (body.props.children[0]!.props as { detail: ReactElement | null }).detail;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.context.mockResolvedValue("us");
  mocks.rules.mockResolvedValue({ ok: true, value: [rule(PRIVATE, "me"), rule(SHARED, "us")] });
  // Si se cargara el detalle de la privada y una de sus lecturas fallara (la corrida final del 5 dic 2026, con juntia-dev
  // devolviendo errores), el resultado sería el estado de error.
  mocks.detail.mockResolvedValue({ ok: false });
  mocks.preview.mockResolvedValue({ ok: true, value: null });
});

describe("Recurrentes · una regla que el contexto no trae es «No encontramos», sin cargar su detalle", () => {
  it("en Nosotros, la privada propia: igual que una inexistente, aunque su detalle fallara", async () => {
    const own = await detailNode(PRIVATE);
    expect(own?.type).toBe(RecurrenceNotFound);
    expect(own?.type).not.toBe(RecurrencesLoadError);
    expect((await detailNode(MISSING))?.type).toBe(RecurrenceNotFound);
    expect(mocks.detail).not.toHaveBeenCalled();
  });

  it("en Nosotros, editar y cambiar frecuencia de la privada propia: tampoco cargan el detalle ni la vista previa", async () => {
    expect((await detailNode(PRIVATE, "edit"))?.type).toBe(RecurrenceNotFound);
    expect(mocks.detail).not.toHaveBeenCalled();
    expect(mocks.preview).not.toHaveBeenCalled();
  });

  it("en Yo, una ajena o inexistente: no está en la lista y no se carga", async () => {
    mocks.context.mockResolvedValue("me");
    expect((await detailNode(MISSING))?.type).toBe(RecurrenceNotFound);
    expect(mocks.detail).not.toHaveBeenCalled();
  });

  // Ronda 4 del PR #147 (diagnóstico de rendimiento): la pareja y la lista no dependen una de otra; la lista no espera a la
  // pareja para salir.
  it("la lista se pide sin esperar a la pareja", async () => {
    const { activeCouple } = await import("@/features/couple/shared-load");
    let release!: () => void;
    vi.mocked(activeCouple).mockImplementationOnce(() => new Promise((done) => { release = () => done(null); }));
    const page = RecurrencesPage({ route: { kind: "list" } });
    await vi.waitFor(() => expect(activeCouple).toHaveBeenCalled());
    await Promise.resolve();
    expect(mocks.rules).toHaveBeenCalled();
    release();
    await page;
  });

  it("una regla que la lista sí trae se carga, y un fallo de esa carga sigue siendo el estado de error", async () => {
    expect((await detailNode(SHARED))?.type).toBe(RecurrencesLoadError);
    expect(mocks.detail).toHaveBeenCalledWith(SHARED, `/plan/recurrentes/${SHARED}`, expect.anything());
  });
});
