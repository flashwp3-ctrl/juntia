// La anatomía de las hojas — capa: componentes (Vitest + RTL). PR 2 de anatomía: decisión de los fundadores (Alejandro, 16 dic
// 2026, literal: «voy con lo q me recomiendas») sobre la auditoría de UX:
// - C, opción 1: la acción principal de toda hoja con formulario va en un pie fijo, como Guardar en Anotar;
// - «×», opción (a): la × en el encabezado de las hojas sin `bare`, como en los marcos `bare`, sin «Cerrar» al final;
// - descartar: con cambios sin guardar, cerrar por cualquier vía (Escape, la ×, el scrim, el arrastre) pide confirmación, con
//   el texto de Anotar;
// - y, aparte (corrección de accesibilidad K de la auditoría), «Reintentar» de 44 px en flujo de caja, crédito, patrimonio y
//   proyecciones.
// Con dd62fd79 (main antes de este PR) fallan las que prueban lo nuevo; pasan también con la base las que protegen límites (sin
// cambios cierra, sin formulario cierra, `closeGuarded`, guardar con éxito cierra sin preguntar).
import { readFileSync } from "node:fs";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ConflictReload } from "@/features/credits/guarded-sheet";
import { GoalFormSheet } from "@/features/goals/goal-form-sheet";
import { OutingSheetFrame } from "@/features/outings/outing-sheet-frame";
import { BudgetSheet } from "@/features/plan/budget-sheet";
import { copy } from "@/lib/copy/es";
import { BottomSheet, DISCARD_IGNORE, SheetCloseButton, SHEET_DOCK } from "./bottom-sheet";
import { Modal } from "./modal";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }), usePathname: () => "/", useSearchParams: () => new URLSearchParams() }));
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
const wideScreen = () => vi.stubGlobal("matchMedia", (query: string) => ({ matches: query === "(min-width: 768px)", media: query, addEventListener: () => {}, removeEventListener: () => {} }));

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

describe("El área desplazable de la hoja solo se desplaza en vertical (regresión del 16 dic 2026, PWA del iPhone)", () => {
  // Con `overflow-y: auto` sola, `overflow-x` computa `auto` y el iPhone dejaba arrastrar la hoja de lado (rebote elástico),
  // con el título y la ×. `touch-pan-y touch-pinch-zoom` compone `touch-action: pan-y pinch-zoom` (conserva el zoom).
  // jsdom no calcula Tailwind: se comprueban las clases del área; la geometría real está en `tests/a11y/routes.a11y.ts`.
  const area = () => document.querySelector<HTMLElement>("[data-sheet-body]");
  it.each([["sin `bare`", false], ["`bare`", true]])("hoja %s: el eje x está cerrado y sin rebote", (_label, bare) => {
    render(<BottomSheet open onOpenChange={vi.fn()} title="Nueva recurrencia de la pareja" bare={bare}><p>Contenido</p></BottomSheet>);
    expect(area(), "la hoja tiene su área desplazable").not.toBeNull();
    const classes = area()!.className.split(/\s+/);
    expect(classes).toEqual(expect.arrayContaining(["overflow-y-auto", "overflow-x-clip", "overscroll-contain", "overscroll-x-none", "touch-pan-y", "touch-pinch-zoom"]));
  });
  it("como diálogo (768 px) no hay área propia: el panel es el que se desplaza", () => {
    wideScreen();
    render(<BottomSheet open onOpenChange={vi.fn()} title="Nueva meta" adaptive><p>Contenido</p></BottomSheet>);
    expect(area()).toBeNull();
  });
});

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

  it("el foco inicial va al primer control del contenido, no a la ×", async () => {
    render(<Plain />);
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText("Nombre")));
  });

  it("como Radix en la base: salta enlaces y selecciona el monto precargado de una edición", async () => {
    render(<BottomSheet open onOpenChange={() => {}} title="Editar presupuesto"><a href="/plan">Ver plan</a><input aria-label="Monto" defaultValue="500000" /></BottomSheet>);
    const amount = screen.getByLabelText("Monto") as HTMLInputElement;
    await waitFor(() => expect(document.activeElement).toBe(amount));
    expect([amount.selectionStart, amount.selectionEnd]).toEqual([0, 6]);
  });

  it("la × deshabilitada (Invitar mientras envía) se ve deshabilitada", () => {
    render(<BottomSheet open onOpenChange={() => {}} title="Invitar" bare><SheetCloseButton busy /></BottomSheet>);
    const close = screen.getByRole("button", { name: copy.primitives.close });
    expect(close.getAttribute("aria-disabled")).toBe("true");
    expect(close.className).toContain("aria-disabled:bg-sunken");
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

  it("guardar con éxito cierra sin preguntar: la cierra quien la abrió, con `open`", async () => {
    const onOpenChange = vi.fn();
    const user = userEvent.setup();
    const sheet = (open: boolean) => <BottomSheet open={open} onOpenChange={onOpenChange} title="Agregar a Patrimonio"><input aria-label="Nombre" /></BottomSheet>;
    const { rerender } = render(sheet(true));
    await user.type(screen.getByLabelText("Nombre"), "CDT");
    rerender(sheet(false));
    await waitFor(() => expect(screen.queryByLabelText("Nombre")).toBeNull());
    expect(screen.queryByRole("alertdialog", { name: discardTitle })).toBeNull();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("un buscador que no se guarda (Vincular, `DISCARD_IGNORE`) no cuenta como un cambio", async () => {
    const onOpenChange = vi.fn();
    render(<BottomSheet open onOpenChange={onOpenChange} title="Vincular"><form {...DISCARD_IGNORE}><input aria-label="Buscar" /></form></BottomSheet>);
    await userEvent.setup().type(screen.getByLabelText("Buscar"), "arriendo");
    fireEvent.keyDown(screen.getByLabelText("Buscar"), { key: "Escape" });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("«Cargar lo vigente» (`resetKey`) descarta lo escrito: después, cerrar no pregunta", async () => {
    const onOpenChange = vi.fn();
    const sheet = (key: number) => <BottomSheet open onOpenChange={onOpenChange} title="Crédito" resetKey={key}><input key={key} aria-label="Saldo" /></BottomSheet>;
    const { rerender } = render(sheet(0));
    await userEvent.setup().type(screen.getByLabelText("Saldo"), "100");
    rerender(sheet(1));
    fireEvent.keyDown(screen.getByLabelText("Saldo"), { key: "Escape" });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("si la hoja se cierra desde fuera con la confirmación abierta, al reabrirla no reaparece", async () => {
    const sheet = (open: boolean) => <BottomSheet open={open} onOpenChange={() => {}} title="Crédito"><input aria-label="Saldo" /></BottomSheet>;
    const { rerender } = render(sheet(true));
    await userEvent.setup().type(screen.getByLabelText("Saldo"), "100");
    fireEvent.keyDown(screen.getByLabelText("Saldo"), { key: "Escape" });
    expect(await screen.findByRole("alertdialog", { name: discardTitle })).toBeTruthy();
    rerender(sheet(false));
    await waitFor(() => expect(screen.queryByLabelText("Saldo")).toBeNull());
    rerender(sheet(true));
    await screen.findByLabelText("Saldo");
    expect(screen.queryByRole("alertdialog", { name: discardTitle })).toBeNull();
  });

  it("como diálogo (768 px): la × se llama «Cerrar» y, con cambios, Escape pide confirmar", async () => {
    wideScreen();
    const onOpenChange = vi.fn();
    render(<BottomSheet open onOpenChange={onOpenChange} title="Agregar a Patrimonio" adaptive><input aria-label="Nombre" /></BottomSheet>);
    expect(document.querySelector("[data-modal]")).not.toBeNull();
    expect(screen.getByRole("button", { name: copy.primitives.close })).toBeTruthy();
    await userEvent.setup().type(screen.getByLabelText("Nombre"), "CDT");
    fireEvent.keyDown(screen.getByLabelText("Nombre"), { key: "Escape" });
    expect(await screen.findByRole("alertdialog", { name: discardTitle })).toBeTruthy();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("Modal de escritorio (Registrar liquidación, Mover) con `confirmDiscard`: la × y Escape piden confirmar", async () => {
    const onOpenChange = vi.fn();
    const user = userEvent.setup();
    render(<Modal open onOpenChange={onOpenChange} title="Registrar liquidación" bare confirmDiscard><SheetCloseButton /><input aria-label="Monto" /></Modal>);
    await user.type(screen.getByLabelText("Monto"), "200000");
    await user.click(screen.getByRole("button", { name: copy.primitives.close }));
    expect(await screen.findByRole("alertdialog", { name: discardTitle })).toBeTruthy();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("un `onClose` explícito en la × gana sobre la petición de la hoja", async () => {
    const onOpenChange = vi.fn();
    const onClose = vi.fn();
    render(<BottomSheet open onOpenChange={onOpenChange} title="Mi cuenta" bare><SheetCloseButton onClose={onClose} /></BottomSheet>);
    await userEvent.setup().click(screen.getByRole("button", { name: copy.primitives.close }));
    expect(onClose).toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalled();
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

  // Lista explícita (revisión del #211: el escaneo por `type="submit"` no veía Mover). Una hoja con formulario nueva se añade aquí.
  const FORM_SHEETS = [
    "src/features/account/account-controls.tsx", "src/features/balance/settle-sheet.tsx", "src/features/cash-flow/sheets.tsx",
    "src/features/couple/partner-screen.tsx", "src/features/credits/credit-form.tsx", "src/features/credits/credit-sheets.tsx",
    "src/features/distribution/distribution-editor.tsx", "src/features/expenses/reclassify-dialog.tsx",
    "src/features/goals/contribute-sheet.tsx", "src/features/goals/goal-form-sheet.tsx", "src/features/goals/withdraw-sheet.tsx",
    "src/features/net-worth/item-form.tsx", "src/features/net-worth/review-sheet.tsx", "src/features/net-worth/sheets.tsx",
    "src/features/outings/outing-expense-picker.tsx", "src/features/outings/outing-form-sheet.tsx", "src/features/plan/budget-sheet.tsx",
    "src/features/presets/preset-form-sheet.tsx", "src/features/projections/sheets.tsx", "src/features/recurrences/confirm-sheet.tsx",
    "src/features/recurrences/frequency-change.tsx", "src/features/recurrences/recurrence-edit.tsx",
    "src/features/recurrences/recurrence-form.tsx", "src/features/recurrences/skip-sheet.tsx",
  ];
  // Sin pie, con su razón: Vincular (cada candidato trae su «Vincular») y Anotar (su propio pie, con `data-sheet-dock`).
  // Por archivo, tantos pies como hojas (revisión del #211). Las vistas sin formulario dentro de un archivo, con su razón:
  // frecuencia con la meta inactiva (solo un aviso) y Nueva recurrente ya creada (el resultado, con «Cerrar»).
  const NO_FORM_VIEWS: Record<string, number> = { "src/features/recurrences/frequency-change.tsx": 1, "src/features/recurrences/recurrence-form.tsx": 1 };
  it.each(FORM_SHEETS)("%s: cada hoja con formulario pone su acción principal en el pie fijo", (file) => {
    const text = readFileSync(file, "utf8");
    const sheets = text.match(/<(BottomSheet|GuardedSheet|GoalSheetFrame|OutingSheetFrame|Container)\b/g)?.length ?? 0;
    const docks = text.match(/<(SheetDock|SheetActions)\b/g)?.length ?? 0;
    expect(sheets).toBeGreaterThan(0);
    expect(docks).toBeGreaterThanOrEqual(sheets - (NO_FORM_VIEWS[file] ?? 0));
  });

  // Tamaño de las acciones del pie de las hojas (elegido por Alejandro entre opciones del gestor y confirmado por él el 17 dic 2026,
  // «Sí, 52 px en todos»; COMPONENT_SPECIFICATIONS «Button»): `lg`, 52 px, en el primario, el `danger` y el `secondary` de todos
  // los pies; el `ghost` (Cancelar) conserva su tamaño. Excepción con nombre: «Reintentar» (`arrow-clockwise`) dentro del aviso de
  // una escritura, que va en `md` (K, auditoría de UX). Un pie sin ninguna de esas acciones: solo el selector de tipo de ajuste
  // de Proyecciones, cuyas opciones son la lista.
  const tagAt = (text: string, at: number) => {
    let depth = 0;
    for (let i = at; i < text.length; i++) {
      if (text[i] === "{") depth++;
      else if (text[i] === "}") depth--;
      else if (text[i] === ">" && depth === 0) return text.slice(at, i + 1);
    }
    return text.slice(at);
  };
  it.each([...FORM_SHEETS, "src/features/recurrences/lifecycle.tsx"])("%s: el primario, el danger y el secundario de cada pie fijo son lg (52 px)", (file) => {
    const text = readFileSync(file, "utf8");
    const docks = [...text.matchAll(/<(SheetDock|SheetActions)\b[\s\S]*?<\/\1>/g)];
    expect(docks.length).toBeGreaterThan(0);
    for (const dock of docks) {
      const buttons = [...dock[0].matchAll(/<Button\b/g)].map((match) => tagAt(dock[0], match.index!));
      const variant = (tag: string) => tag.match(/\bvariant="(\w+)"/)?.[1] ?? "primary";
      const actions = buttons.filter((tag) => variant(tag) !== "ghost" && !tag.includes(`icon="arrow-clockwise"`));
      if (actions.length === 0) {
        expect(file, "un pie sin acción solo en el selector de tipo de Proyecciones").toBe("src/features/projections/sheets.tsx");
        continue;
      }
      for (const tag of actions) expect(tag, `${file}: ${tag.slice(0, 90)}`).toMatch(/\bsize="lg"/);
    }
  });

  it("Mover: «Revisar» y «Mover a Nosotros» van en el pie fijo (los dos pasos)", () => {
    const text = readFileSync("src/features/expenses/reclassify-dialog.tsx", "utf8");
    expect(text.match(/<SheetDock\b/g)?.length).toBe(2);
  });

  it("pausar, reanudar y terminar una recurrente (lifecycle.tsx) también", () => {
    expect(readFileSync("src/features/recurrences/lifecycle.tsx", "utf8").match(/<SheetDock>/g)?.length).toBe(3);
  });

  it("con el texto ampliado (área de 16 rem o menos), el pie vuelve al flujo, como el de Anotar (M4 del PR 207)", () => {
    render(<BottomSheet open onOpenChange={() => {}} title="Agregar a Patrimonio"><input aria-label="Nombre" /></BottomSheet>);
    // jsdom no evalúa consultas de contenedor: se comprueba el par contenedor (el área) y consulta (el pie).
    const area = screen.getByLabelText("Nombre").closest<HTMLElement>(".overflow-y-auto")!;
    expect(area.className).toContain("@container/sheet");
    expect(SHEET_DOCK).toContain("@max-[16rem]/sheet:!static");
  });

  it("GoalsSheet (distribución): «Listo» sigue visible al final y la × se llama «Cerrar»", () => {
    const text = readFileSync("src/features/distribution/distribution-editor.tsx", "utf8");
    expect(text).toMatch(/<SheetDock><Button[^\n]*>\{c\.editor\.done\}<\/Button><\/SheetDock>/);
    expect(text).not.toContain("closeLabel={c.editor.done}");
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
