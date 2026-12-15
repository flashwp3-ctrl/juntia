// Retorno del foco al cerrar una hoja o un diálogo abierto desde fuera (sin `trigger`) — capa: componentes (Vitest + RTL).
// Verificación por agentes, 15 dic 2026: Radix solo devuelve el foco a su `Dialog.Trigger`; sin él caía en <body>.
import { cleanup, configure, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { BottomSheet } from "./bottom-sheet";
import { Modal } from "./modal";

configure({ asyncUtilTimeout: 5000 });
afterEach(cleanup);

function Opener({ kind, own }: { kind: "modal" | "sheet"; own?: (event: Event) => void }) {
  const [open, setOpen] = useState(false);
  const Frame = kind === "modal" ? Modal : BottomSheet;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>Omitir · 8 dic</button>
      <button type="button" id="otro">Otro</button>
      <Frame open={open} onOpenChange={setOpen} title="¿Omitir esta vez?" onCloseAutoFocus={own}>
        <p>No se crea nada.</p>
      </Frame>
    </>
  );
}

describe("retorno del foco sin trigger", () => {
  for (const kind of ["modal", "sheet"] as const) {
    it(`${kind}: al cerrar con Escape el foco vuelve al botón que la abrió`, async () => {
      const user = userEvent.setup();
      render(<Opener kind={kind} />);
      const opener = screen.getByRole("button", { name: "Omitir · 8 dic" });
      await user.click(opener);
      await screen.findByRole("dialog");
      await user.keyboard("{Escape}");
      await waitFor(() => expect(document.activeElement).toBe(opener));
    });
  }

  it("quien abre la hoja puede decidir otro destino con preventDefault", async () => {
    const user = userEvent.setup();
    const own = (event: Event) => { event.preventDefault(); document.getElementById("otro")!.focus(); };
    render(<Opener kind="modal" own={own} />);
    await user.click(screen.getByRole("button", { name: "Omitir · 8 dic" }));
    await screen.findByRole("dialog");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(document.activeElement?.id).toBe("otro"));
  });
});
