// La anatomía de las hojas — capa: componentes (Vitest + RTL). PR 2 de anatomía: decisión de los fundadores (Alejandro, 16 dic
// 2026, literal: «voy con lo q me recomiendas») sobre la auditoría de UX:
// - C, opción 1: la acción principal de toda hoja con formulario va en un pie fijo, como Guardar en Anotar;
// - «×», opción (a): la × en el encabezado de las hojas sin `bare`, como en los marcos `bare`, sin «Cerrar» al final;
// - descartar: con cambios sin guardar, cerrar por cualquier vía (Escape, la ×, el scrim, el arrastre) pide confirmación, con
//   el texto de Anotar;
// - K: «Reintentar» de 44 px visibles en flujo de caja, crédito, patrimonio y proyecciones.
// Todas fallan con dd62fd79 (main antes de este PR).
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ConflictReload } from "@/features/credits/guarded-sheet";
import { GoalFormSheet } from "@/features/goals/goal-form-sheet";
import { OutingSheetFrame } from "@/features/outings/outing-sheet-frame";
import { BudgetSheet } from "@/features/plan/budget-sheet";
import { copy } from "@/lib/copy/es";
import { BottomSheet } from "./bottom-sheet";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }), usePathname: () => "/", useSearchParams: () => new URLSearchParams() }));
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const KEY = "33333333-3333-4333-8333-333333333333";
const never = () => new Promise<never>(() => {});
const discardTitle = copy.annotate.discard.edit;

function Plain({ onOpenChange = vi.fn() }: { onOpenChange?: (open: boolean) => void }) {
  return (
    <BottomSheet open onOpenChange={onOpenChange} title="Agregar a Patrimonio">
      <form onSubmit={(event) => event.preventDefault()}>
        <label htmlFor="nombre">Nombre</label><input id="nombre" />
        <div role="radiogroup" aria-label="Clase"><button type="button" role="radio" aria-checked="false">Activo</button></div>
        <button type="submit">Guardar</button>
      </form>
    </BottomSheet>
  );
}

describe("La × en el encabezado de las hojas sin `bare` (opción (a))", () => {
  it("la × está en el encabezado, junto al título, y ya no hay «Cerrar» al final", () => {
    render(<Plain />);
    const title = screen.getByRole("heading", { name: "Agregar a Patrimonio" });
    const close = screen.getByRole("button", { name: copy.primitives.close });
    // Con dd62fd79, «Cerrar» era un botón de texto al final, debajo del contenido.
    expect(close.parentElement).toBe(title.parentElement);
    expect(close.textContent).toBe("");
    expect(screen.queryAllByRole("button").filter((button) => button.textContent === copy.primitives.close)).toHaveLength(0);
  });

  it("sin cambios, la × cierra sin preguntar", async () => {
    const onOpenChange = vi.fn();
    render(<Plain onOpenChange={onOpenChange} />);
    await userEvent.setup().click(screen.getByRole("button", { name: copy.primitives.close }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(screen.queryByRole("alertdialog", { name: discardTitle })).toBeNull();
  });
});

describe("Descartar cambios: confirmación en todas las hojas con formulario, como en Anotar", () => {
  it.each([
    ["Escape", async () => { fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" }); }],
    ["la ×", async () => { await userEvent.setup().click(screen.getByRole("button", { name: copy.primitives.close })); }],
  ])("con algo escrito, %s pide confirmar; «Seguir editando» se queda y «Descartar» cierra", async (_, close) => {
    const onOpenChange = vi.fn();
    const user = userEvent.setup();
    render(<Plain onOpenChange={onOpenChange} />);
    await user.type(screen.getByLabelText("Nombre"), "CDT");
    await close();
    // Con dd62fd79 se cerraba enseguida y se perdía lo escrito.
    const dialog = await screen.findByRole("alertdialog", { name: discardTitle });
    expect(dialog.textContent).toContain(copy.annotate.discard.description);
    expect(onOpenChange).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: copy.annotate.discard.keep }));
    await waitFor(() => expect(screen.queryByRole("alertdialog", { name: discardTitle })).toBeNull());
    expect(onOpenChange).not.toHaveBeenCalled();
    await close();
    await user.click(await screen.findByRole("button", { name: copy.annotate.discard.confirm }));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });

  it("elegir una opción (radio, segmentado) también cuenta como un cambio", async () => {
    const onOpenChange = vi.fn();
    render(<Plain onOpenChange={onOpenChange} />);
    await userEvent.setup().click(screen.getByRole("radio", { name: "Activo" }));
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
    expect(await screen.findByRole("alertdialog", { name: discardTitle })).toBeTruthy();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("un envío rechazado (validación o servidor) no deja la hoja limpia: cerrar sigue preguntando", async () => {
    const onOpenChange = vi.fn();
    const user = userEvent.setup();
    render(<Plain onOpenChange={onOpenChange} />);
    await user.type(screen.getByLabelText("Nombre"), "CDT");
    // El formulario de prueba no hace nada al enviar: como un rechazo, la hoja sigue abierta con lo escrito.
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    await user.click(screen.getByRole("button", { name: copy.primitives.close }));
    expect(await screen.findByRole("alertdialog", { name: discardTitle })).toBeTruthy();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("con la escritura en curso o desconocida (`closeGuarded`), manda la protección del marco y no la de descartar", async () => {
    const onOpenChange = vi.fn();
    const user = userEvent.setup();
    const { rerender } = render(<BottomSheet open onOpenChange={onOpenChange} title="Agregar a Patrimonio"><input aria-label="Nombre" /></BottomSheet>);
    await user.type(screen.getByLabelText("Nombre"), "CDT");
    rerender(<BottomSheet open onOpenChange={onOpenChange} title="Agregar a Patrimonio" closeGuarded><input aria-label="Nombre" /></BottomSheet>);
    await user.click(screen.getByRole("button", { name: copy.primitives.close }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(screen.queryByRole("alertdialog", { name: discardTitle })).toBeNull();
  });

  it("Nueva meta con la escritura en curso: la × no muestra «¿Descartar los cambios?» (el marco no deja cerrar)", async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(<GoalFormSheet open onClose={onClose} context={"me" as never} today="2026-12-17" idempotencyKey={KEY} actions={{ create: never, update: never, check: never } as never} onDone={() => {}} />);
    await user.type(screen.getByLabelText(copy.goals.sheet.name), "Viaje");
    await user.type(screen.getByLabelText(copy.goals.sheet.target), "1000000");
    await user.click(screen.getByRole("button", { name: copy.goals.sheet.submitCreate }));
    await user.click(screen.getByRole("button", { name: copy.primitives.close }));
    expect(screen.queryByRole("alertdialog", { name: discardTitle })).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("Nueva meta (GoalSheetFrame, `bare`): con un nombre escrito, la × del marco pide confirmar", async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(<GoalFormSheet open onClose={onClose} context={"me" as never} today="2026-12-17" idempotencyKey={KEY} actions={{ create: never, update: never, check: never } as never} onDone={() => {}} />);
    await user.type(screen.getByLabelText(copy.goals.sheet.name), "Viaje");
    await user.click(screen.getByRole("button", { name: copy.primitives.close }));
    expect(await screen.findByRole("alertdialog", { name: discardTitle })).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("presupuesto (`bare`): con un monto escrito, Escape pide confirmar", async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(<BudgetSheet open onClose={onClose} context="me" row={null} rows={[]} month="2026-12" idempotencyKey={KEY} actions={{ create: vi.fn(), update: vi.fn(), check: vi.fn() }} onDone={() => {}} />);
    const amount = screen.getAllByRole("textbox")[0];
    await user.type(amount, "500000");
    fireEvent.keyDown(amount, { key: "Escape" });
    expect(await screen.findByRole("alertdialog", { name: discardTitle })).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("una hoja sin formulario (una confirmación) cierra sin preguntar", async () => {
    const onOpenChange = vi.fn();
    render(<BottomSheet open onOpenChange={onOpenChange} title="¿Archivar?"><p>Se archiva.</p></BottomSheet>);
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});

describe("El pie fijo con la acción principal (C, opción 1)", () => {
  it("OutingSheetFrame: el botón principal va en el pie fijo y el contenido no suma otro relleno inferior", () => {
    render(<OutingSheetFrame title="Nuevo plan" onClose={() => {}} phase="idle" onRetry={() => {}}><form><input aria-label="Nombre" />{/* el pie lo pone cada hoja */}</form></OutingSheetFrame>);
    const content = document.querySelector<HTMLElement>("[data-bottom-sheet] .overflow-y-auto > div")!;
    expect(content.className).toContain("max-md:has-[[data-sheet-dock]]:!pb-0");
  });

  it("Nueva meta: «Crear meta» está en el pie fijo (sticky, con el área segura)", () => {
    render(<GoalFormSheet open onClose={() => {}} context={"me" as never} today="2026-12-17" idempotencyKey={KEY} actions={{ create: never, update: never, check: never } as never} onDone={() => {}} />);
    const dock = screen.getByRole("button", { name: copy.goals.sheet.submitCreate }).closest<HTMLElement>("[data-sheet-dock]");
    // Con dd62fd79 el botón iba al final del contenido desplazable: con el teclado abierto quedaba debajo de él.
    expect(dock).not.toBeNull();
    expect(dock!.className).toContain("max-md:sticky");
    expect(dock!.className).toContain("max-md:bottom-0");
    expect(dock!.className).toContain("var(--sheet-safe-bottom,env(safe-area-inset-bottom))");
  });

  it("presupuesto: «Guardar» está en el pie fijo", () => {
    render(<BudgetSheet open onClose={() => {}} context="me" row={null} rows={[]} month="2026-12" idempotencyKey={KEY} actions={{ create: vi.fn(), update: vi.fn(), check: vi.fn() }} onDone={() => {}} />);
    expect(screen.getByRole("button", { name: copy.plan.sheet.save }).closest("[data-sheet-dock]")).not.toBeNull();
  });

  it("toda hoja con formulario de src pone su envío en el pie fijo (SheetDock, SheetActions o el pie de Anotar)", () => {
    const files = execSync("git ls-files src/features", { encoding: "utf8" }).split("\n").filter((file) => /\.tsx$/.test(file) && !/\.test\.tsx$/.test(file));
    const sheets = files.filter((file) => {
      const text = readFileSync(file, "utf8");
      return /<(BottomSheet|GuardedSheet|GoalSheetFrame|OutingSheetFrame)\b/.test(text) && /type="submit"|variant="primary"/.test(text);
    });
    // Excepciones: el envío de la búsqueda de Vincular (no es la acción principal: cada fila trae su «Vincular») y el editor
    // de distribución (una página; su hoja solo elige metas).
    const exempt = ["src/features/recurrences/link-sheet.tsx", "src/features/distribution/distribution-editor.tsx", "src/features/recurrences/lifecycle.tsx"];
    const missing = sheets.filter((file) => !exempt.includes(file) && !/SheetDock|SheetActions|data-sheet-dock/.test(readFileSync(file, "utf8")));
    expect(missing).toEqual([]);
    // Y las acciones de pausar, reanudar y terminar una recurrente (lifecycle.tsx) también.
    expect(readFileSync("src/features/recurrences/lifecycle.tsx", "utf8").match(/<SheetDock>/g)?.length).toBe(3);
  });
});

describe("K: «Reintentar» de 44 px visibles en flujo de caja, crédito, patrimonio y proyecciones", () => {
  it("«Cargar lo vigente» (crédito) usa el tamaño normal de botón, de 44 px", () => {
    render(<ConflictReload onReload={() => {}} />);
    const button = screen.getByRole("button", { name: copy.credits.notices.reload });
    // Con dd62fd79 era `size="sm"`: 36 px visibles (h-9).
    expect(button.className).toContain("h-11");
    expect(button.className).not.toContain("h-9");
  });

  it("ningún «Reintentar» de esas hojas queda en `size=\"sm\"`", () => {
    for (const file of ["src/features/cash-flow/sheets.tsx", "src/features/credits/guarded-sheet.tsx", "src/features/net-worth/sheets.tsx", "src/features/projections/sheets.tsx"]) {
      expect(readFileSync(file, "utf8")).not.toMatch(/size="sm"[^>]*arrow-clockwise|arrow-clockwise[^>]*size="sm"/);
    }
  });
});
