// 008 PR B · T048 — capa: componentes (RTL). US1: crear y editar mi distribución del mes en Yo (08·2–08·4). Cada caso copia
// el criterio literal que cubre. Datos ficticios (test-fixtures.ts).
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import "./test-matchers";

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => "/plan/distribucion", useSearchParams: () => new URLSearchParams() }));
const actions = vi.hoisted(() => ({ saveDistributionAction: vi.fn(), checkDistributionWriteAction: vi.fn(), readDistributionAction: vi.fn(), readDistributionHistoryAction: vi.fn() }));
vi.mock("./actions", () => actions);

const { DistributionView } = await import("./distribution-view");
const { DistributionEditor } = await import("./distribution-editor");
const { data, meEmpty, meScreen } = await import("./test-fixtures");

const amountIn = (group: string) => within(screen.getByRole("group", { name: group })).getAllByLabelText("Importe")[0] as HTMLInputElement;
const type = (input: HTMLElement, value: string) => fireEvent.change(input, { target: { value } });

describe("T048 · US1 · Yo", () => {
  beforeEach(() => { vi.clearAllMocks(); actions.saveDistributionAction.mockResolvedValue({ status: "ok", value: { version: 1 } }); });

  // «vacío con un único llamado, sin ceros ni barras (FR-003)».
  it("vacío: una explicación y un único llamado, sin ceros ni barras", () => {
    const { container } = render(<DistributionView data={data(meEmpty())} />);
    expect(screen.getByRole("heading", { name: "Reparte tu mes entre lo que te importa y mira cómo va" })).toBeInTheDocument();
    expect(screen.getByText("Es opcional. No cambia Inicio, Actividad ni tus presupuestos.")).toBeInTheDocument();
    const calls = [...screen.queryAllByRole("link"), ...screen.queryAllByRole("button")].filter((node) => /Crear/.test(node.textContent ?? ""));
    expect(new Set(calls.map((node) => node.textContent)).size).toBe(1);
    expect(container.textContent).not.toMatch(/\$/);
    expect(screen.queryByRole("img", { name: /Asignado/ })).toBeNull();
  });

  // «crear siempre como vigente desde el mes en curso (34.17)».
  it("crear guarda la vigente desde el mes en curso, sin preguntar, aunque se mire un mes futuro", async () => {
    render(<DistributionEditor data={data(meEmpty({ month: "2027-03-01" }))} variant="page" />);
    expect(screen.queryByRole("dialog")).toBeNull();
    type(amountIn("Día a día"), "1000000");
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Guardar distribución" })); });
    const sent = actions.saveDistributionAction.mock.calls[0][0];
    expect(sent).toMatchObject({ kind: "standing", expectedVersion: null, seenMonth: "2027-01-01", month: "2027-01-01", context: "me" });
    expect(sent.payload.allocations).toEqual([{ destination: "day_to_day", amount_minor: "100000000" }]);
    expect(sent.payload.base).toEqual({ mode: "none" });
  });
  it("desde un mes futuro sin distribución, el llamado crea la de este mes", () => {
    render(<DistributionView data={data(meEmpty({ month: "2027-03-01" }))} />);
    expect(screen.getByRole("link", { name: "Crear la distribución de enero" })).toHaveAttribute("href", "/plan/distribucion/editar?contexto=me&mes=2027-01");
  });

  // «"Sin asignar" con la nota de D-9».
  it("«Sin asignar» con la nota fija de D-9", () => {
    render(<DistributionView data={data(meScreen())} />);
    const card = screen.getByRole("region", { name: "Sin asignar" });
    expect(within(card).getByText("$150.000")).toBeInTheDocument();
    expect(within(card).getByText("Es lo que falta repartir en esta distribución, no dinero disponible.")).toBeInTheDocument();
  });

  // «asignado de más en tono neutro con el botón activo (D-10)».
  it("asignado de más: tono neutro, sin alerta, y Guardar sigue activo", () => {
    render(<DistributionEditor data={data(meScreen())} variant="page" />);
    type(amountIn("Día a día"), "1200000");
    const over = screen.getByText("Asignado de más").closest("[data-unassigned]")!;
    expect(over).toHaveTextContent("Asignaste $50.000 más de lo que indicaste");
    expect(over).not.toHaveAttribute("role", "alert");
    expect(over.className).not.toMatch(/danger/);
    expect(screen.getByRole("button", { name: "Guardar distribución" })).toBeEnabled();
  });

  // «sin base, sin "Sin asignar" y con el motivo».
  it("sin base: sin «Sin asignar» y con el motivo", () => {
    render(<DistributionView data={data(meScreen({ rule: { kind: "standing", month: "2027-01-01", base: { state: "none", amount_minor: null, written_on: null } } }))} />);
    expect(screen.queryByRole("region", { name: "Sin asignar" })).toBeNull();
    expect(screen.getByText("Sin base, sin «Sin asignar»")).toBeInTheDocument();
    expect(screen.getByText(/No escribiste una base para este mes/)).toBeInTheDocument();
  });

  // «enlace a Presupuestos sin sumarlos (FR-033)».
  it("enlaza a los presupuestos de Plan sin traer ni sumar sus límites", () => {
    render(<DistributionView data={data(meScreen())} />);
    expect(screen.getByRole("link", { name: "Presupuestos por categoría" })).toHaveAttribute("href", "/plan");
    expect(screen.queryByText(/Límite/)).toBeNull();
  });

  // «nada precargado de Recurrentes ni de aportes programados (FR-011)».
  it("crear empieza vacío: nada precargado de Recurrentes ni de aportes programados", () => {
    render(<DistributionEditor data={data(meEmpty())} variant="page" />);
    for (const group of ["Día a día", "Compromisos recurrentes"]) expect(amountIn(group).value).toBe("");
    expect(screen.getByText("Tú decides el importe: Juntia no lo llena desde Recurrentes.")).toBeInTheDocument();
  });

  // «la edición ofrece solo la lista cerrada de FR-030 (…), sin ningún destino libre más».
  it("la edición ofrece solo la lista cerrada de destinos", () => {
    render(<DistributionEditor data={data(meScreen())} variant="page" />);
    const groups = screen.getAllByRole("group").map((group) => group.getAttribute("aria-label") ?? group.querySelector("legend")?.textContent);
    expect(groups).toEqual(["Día a día", "Compromisos recurrentes", "Provisiones y metas privadas", "Lo de Nosotros", "Otro"]);
    expect(screen.queryByRole("button", { name: /Añadir destino|Agregar destino|Nuevo destino/ })).toBeNull();
  });

  // «"Otro" de 1 a 40 caracteres (R4)».
  it("«Otro» admite de 1 a 40 caracteres", async () => {
    render(<DistributionEditor data={data(meScreen())} variant="page" />);
    const name = within(screen.getByRole("group", { name: "Otro" })).getByLabelText("Nombre");
    type(name, "W".repeat(41));
    expect(screen.getByText("Escribe un nombre de 1 a 40 caracteres.")).toBeInTheDocument();
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Guardar distribución" })); });
    expect(actions.saveDistributionAction).not.toHaveBeenCalled();
    type(name, "M".repeat(40));
    expect(screen.queryByText("Escribe un nombre de 1 a 40 caracteres.")).toBeNull();
  });

  // «edición a 390 en /plan/distribucion/editar y en línea a 1440 con la misma acción (D-13)».
  it("la edición es una pantalla a 390 y en línea a 1440, con la misma acción", () => {
    render(<DistributionView data={data(meScreen())} />);
    expect(screen.getByRole("link", { name: "Editar enero" })).toHaveAttribute("href", "/plan/distribucion/editar?contexto=me&mes=2027-01");
    fireEvent.click(screen.getByRole("button", { name: "Editar enero" }));
    expect(screen.getByRole("form", { name: "Distribución de enero" })).toBeInTheDocument();
  });

  // «estados guardando (role="status", aria-busy, motivo en AA), error (role="alert", conserva lo escrito, reintenta con la
  // misma clave) y resultado».
  it("guardando: estado anunciado y ocupado, con el motivo", async () => {
    let resolve!: (value: unknown) => void;
    actions.saveDistributionAction.mockReturnValue(new Promise((r) => { resolve = r; }));
    render(<DistributionEditor data={data(meEmpty())} variant="page" />);
    type(amountIn("Día a día"), "600000");
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Guardar distribución" })); });
    const status = screen.getByText("Guardando…, no cierres esta pantalla.").closest("[role=status]");
    expect(status).toHaveAttribute("aria-busy", "true");
    expect(screen.getByText("Guardando…, no cierres esta pantalla.")).toBeInTheDocument();
    await act(async () => { resolve({ status: "ok", value: { version: 1 } }); });
  });
  it("error: alerta, conserva lo escrito y «Reintentar» repite la misma clave", async () => {
    actions.saveDistributionAction.mockResolvedValue({ status: "unknown" });
    render(<DistributionEditor data={data(meEmpty())} variant="page" />);
    type(amountIn("Día a día"), "600000");
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Guardar distribución" })); });
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(amountIn("Día a día").value).toBe("600.000");
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Reintentar" })); });
    const keys = actions.saveDistributionAction.mock.calls.map(([input]) => input.idempotencyKey);
    expect(keys).toHaveLength(2);
    expect(keys[0]).toBe(keys[1]);
  });
  it("un rechazo confirmado conserva lo escrito y un intento nuevo trae otra clave", async () => {
    actions.saveDistributionAction.mockResolvedValueOnce({ status: "rejected", error: "distributionGoalInactive" });
    render(<DistributionEditor data={data(meEmpty())} variant="page" />);
    type(amountIn("Día a día"), "600000");
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Guardar distribución" })); });
    expect(screen.getByRole("alert")).toHaveTextContent("Esta meta ya no está activa. Elige otra.");
    expect(amountIn("Día a día").value).toBe("600.000");
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Guardar distribución" })); });
    const keys = actions.saveDistributionAction.mock.calls.map(([input]) => input.idempotencyKey);
    expect(keys[0]).not.toBe(keys[1]);
  });
  it("resultado: al guardar en la pantalla de 390 vuelve a la vista con el aviso", async () => {
    render(<DistributionEditor data={data(meEmpty())} variant="page" />);
    type(amountIn("Día a día"), "600000");
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Guardar distribución" })); });
    expect(router.push).toHaveBeenCalledWith("/plan/distribucion?mes=2027-01&listo=created");
  });
  it("el aviso de resultado se anuncia en la vista", () => {
    render(<DistributionView data={data(meScreen())} saved="created" />);
    expect(screen.getByText("Distribución creada. Ya la ves en Plan.")).toBeInTheDocument();
  });
});
