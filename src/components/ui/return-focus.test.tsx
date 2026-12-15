// Retorno del foco al cerrar una hoja o un diálogo abierto desde fuera (sin `trigger`) — capa: componentes (Vitest + RTL).
// Verificación por agentes, 15 dic 2026: Radix solo devuelve el foco a su `Dialog.Trigger`; sin él caía en <body>.
// Pre-revisión del #200 (D7): StrictMode, montaje condicional, destino que desaparece, cierre propio sin preventDefault, hojas
// anidadas y encadenadas, con Modal y con BottomSheet.
import { act, cleanup, configure, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode, useState, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BottomSheet } from "./bottom-sheet";
import { Modal } from "./modal";

configure({ asyncUtilTimeout: 5000 });
afterEach(cleanup);

type Kind = "modal" | "sheet";
function Frame({ kind, ...props }: { kind: Kind; open: boolean; onOpenChange: (open: boolean) => void; title: string; onCloseAutoFocus?: (event: Event) => void; children?: ReactNode }) {
  return kind === "modal" ? <Modal {...props} /> : <BottomSheet {...props} />;
}
const active = () => document.activeElement as HTMLElement | null;

function Opener({ kind, own }: { kind: Kind; own?: (event: Event) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>Omitir · 8 dic</button>
      <button type="button" id="otro">Otro</button>
      <Frame kind={kind} open={open} onOpenChange={setOpen} title="¿Omitir esta vez?" onCloseAutoFocus={own}>
        <p>No se crea nada.</p>
      </Frame>
    </>
  );
}

async function openAndEscape(name = "Omitir · 8 dic") {
  const user = userEvent.setup();
  const opener = screen.getByRole("button", { name });
  await user.click(opener);
  await screen.findByRole("dialog");
  await user.keyboard("{Escape}");
  return { user, opener };
}

describe.each(["modal", "sheet"] as const)("retorno del foco sin trigger · %s", (kind) => {
  it("al cerrar con Escape el foco vuelve al botón que la abrió", async () => {
    render(<Opener kind={kind} />);
    const { opener } = await openAndEscape();
    await waitFor(() => expect(active()).toBe(opener));
  });

  it("con StrictMode: no salta al botón con la hoja abierta y vuelve a él al cerrar", async () => {
    render(<StrictMode><Opener kind={kind} /></StrictMode>);
    const user = userEvent.setup();
    const opener = screen.getByRole("button", { name: "Omitir · 8 dic" });
    await user.click(opener);
    const dialog = await screen.findByRole("dialog");
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(dialog.contains(active())).toBe(true);
    await user.keyboard("{Escape}");
    await waitFor(() => expect(active()).toBe(opener));
  });

  it("un onCloseAutoFocus propio sin preventDefault no impide el retorno", async () => {
    const own = vi.fn();
    render(<Opener kind={kind} own={own} />);
    const { opener } = await openAndEscape();
    await waitFor(() => expect(active()).toBe(opener));
    expect(own).toHaveBeenCalled();
  });

  it("montada ya abierta (montaje condicional): el foco vuelve al botón que la mostró", async () => {
    function Conditional() {
      const [show, setShow] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setShow(true)}>Ver la versión 5</button>
          {show ? <Frame kind={kind} open onOpenChange={(next) => { if (!next) setShow(false); }} title="La versión 5"><p>Importes</p></Frame> : null}
        </>
      );
    }
    render(<Conditional />);
    const { opener } = await openAndEscape("Ver la versión 5");
    await waitFor(() => expect(active()).toBe(opener));
  });

  it("si el botón ya no está al cerrar, el foco va al título de la pantalla, no a <body>", async () => {
    function Vanishing() {
      const [open, setOpen] = useState(false);
      return (
        <main>
          <h1>Recurrentes</h1>
          {open ? null : <button type="button" onClick={() => setOpen(true)}>Confirmar · 8 dic</button>}
          <Frame kind={kind} open={open} onOpenChange={setOpen} title="Confirmar"><p>Internet</p></Frame>
        </main>
      );
    }
    render(<Vanishing />);
    await openAndEscape("Confirmar · 8 dic");
    await waitFor(() => expect(active()).toBe(screen.getByRole("heading", { name: "Recurrentes" })));
  });

  it("si el botón desaparece después de cerrar (la lista se refresca), el foco va a la fila siguiente", async () => {
    function Refreshing() {
      const [open, setOpen] = useState(false);
      const [rows, setRows] = useState(["Internet", "Celular"]);
      const close = (next: boolean) => {
        setOpen(next);
        if (!next) setTimeout(() => setRows(["Celular"]), 80);
      };
      return (
        <main>
          <h1>Recurrentes</h1>
          <ul>{rows.map((row) => <li key={row}><button type="button" onClick={() => setOpen(true)}>{`Confirmar ${row}`}</button></li>)}</ul>
          <Frame kind={kind} open={open} onOpenChange={close} title="Confirmar"><p>Pago</p></Frame>
        </main>
      );
    }
    render(<Refreshing />);
    await openAndEscape("Confirmar Internet");
    await waitFor(() => expect(active()).toBe(screen.getByRole("button", { name: "Confirmar Celular" })));
  });
});

describe("hojas anidadas y encadenadas", () => {
  it("una confirmación sobre una hoja devuelve el foco al botón de la hoja, que sigue abierta", async () => {
    function Nested() {
      const [sheet, setSheet] = useState(false);
      const [confirm, setConfirm] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setSheet(true)}>Editar</button>
          <BottomSheet open={sheet} onOpenChange={setSheet} title="Editar">
            <button type="button" onClick={() => setConfirm(true)}>Descartar</button>
          </BottomSheet>
          <Modal open={confirm} onOpenChange={setConfirm} title="¿Descartar los cambios?" size="confirm"><p>Se pierde lo escrito.</p></Modal>
        </>
      );
    }
    render(<Nested />);
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Editar" }));
    const inner = await screen.findByRole("button", { name: "Descartar" });
    await user.click(inner);
    await screen.findByRole("dialog", { name: "¿Descartar los cambios?" });
    await user.keyboard("{Escape}");
    await waitFor(() => expect(active()).toBe(screen.getByRole("button", { name: "Descartar" })));
    expect(screen.getByRole("dialog", { name: "Editar" })).toBeTruthy();
  });

  it("de una hoja a otra (Confirmar → Vincular): la segunda hereda el destino de la primera", async () => {
    function Chained() {
      const [step, setStep] = useState<"none" | "confirm" | "link">("none");
      return (
        <>
          <button type="button" onClick={() => setStep("confirm")}>Confirmar · 8 dic</button>
          <BottomSheet open={step === "confirm"} onOpenChange={(next) => setStep(next ? "confirm" : "none")} title="Confirmar">
            <button type="button" onClick={() => setStep("link")}>Vincular otro movimiento</button>
          </BottomSheet>
          <BottomSheet open={step === "link"} onOpenChange={(next) => setStep(next ? "link" : "none")} title="Vincular"><p>Movimientos</p></BottomSheet>
        </>
      );
    }
    render(<Chained />);
    const user = userEvent.setup();
    const opener = screen.getByRole("button", { name: "Confirmar · 8 dic" });
    await user.click(opener);
    await user.click(await screen.findByRole("button", { name: "Vincular otro movimiento" }));
    const link = await screen.findByRole("dialog", { name: "Vincular" });
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Confirmar" })).toBeNull());
    expect(link.contains(active()) || active() === document.body).toBe(true);
    await user.keyboard("{Escape}");
    await waitFor(() => expect(active()).toBe(opener));
  }, 20000);
});
