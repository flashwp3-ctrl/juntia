// ConfirmDialog sobre una hoja — capa: componentes. PR #207 (fundadores, 15 dic 2026: «cuando le doy descartar se cierra por
// detras la modal de anotar y despues la modal de descartar»): la confirmación sale primero y, cuando ya no está, se cierra la
// capa de debajo (useCloseThen).
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { MotionProvider } from "@/components/motion-provider";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, useCloseThen } from "./confirm-dialog";

function Harness({ onClose }: { onClose: () => void }) {
  const [open, setOpen] = useState(true);
  const after = useCloseThen();
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={setOpen}
      title="¿Descartar este gasto?"
      description="Lo que escribiste no se guardará."
      cancel={(ref) => <Button ref={ref} variant="ghost" onClick={() => setOpen(false)}>Seguir editando</Button>}
      confirm={<Button variant="danger" onClick={() => after.closeThen(() => setOpen(false), onClose)}>Descartar</Button>}
      onClosed={after.onClosed}
    />
  );
}

describe("useCloseThen", () => {
  it("la capa de debajo se cierra después de que la confirmación salió, nunca antes", async () => {
    const seen: (HTMLElement | null)[] = [];
    const onClose = vi.fn(() => { seen.push(screen.queryByRole("alertdialog")); });
    render(<MotionProvider><Harness onClose={onClose} /></MotionProvider>);
    await userEvent.setup().click(await screen.findByRole("button", { name: "Descartar" }));
    expect(onClose).not.toHaveBeenCalled();
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(seen).toEqual([null]);
  });

  it("cerrar con «Seguir editando» no cierra la capa de debajo", async () => {
    const onClose = vi.fn();
    render(<MotionProvider><Harness onClose={onClose} /></MotionProvider>);
    await userEvent.setup().click(await screen.findByRole("button", { name: "Seguir editando" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(onClose).not.toHaveBeenCalled();
  });
});
