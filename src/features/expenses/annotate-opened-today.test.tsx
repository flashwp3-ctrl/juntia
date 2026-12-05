// ADR-020 (revisión del PR #144, medianoche) — capa: unidad (Vitest, proyecto components). El layout entrega a Anotar la
// fecha del servidor y pudo pintarse a las 23:59:50 (o salir de la caché de cliente hasta 30 s después). Al abrir Anotar a
// las 00:00:20, la fecha predeterminada del gasto es la del día nuevo (openedToday). Equivalente a settle-opened-today.test.tsx.
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { copy } from "@/lib/copy/es";
import { AnnotateProvider, useAnnotate } from "./annotate-provider";
import type { ExpenseActions } from "./types";

vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(), useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }), usePathname: () => "/" }));
afterEach(() => vi.useRealTimers());

function Trigger() {
  const { openFrom } = useAnnotate();
  return <button type="button" onClick={(event) => openFrom(event.currentTarget)}>{copy.nav.annotate}</button>;
}

it("Anotar: pantalla de antes de medianoche, hoja abierta después: la fecha del gasto es la del día nuevo", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-05T05:00:20Z")); // 00:00:20 en Bogotá
  const actions = { create: vi.fn(), update: vi.fn(), voidTransaction: vi.fn() } as unknown as ExpenseActions;
  render(<AnnotateProvider actions={actions} today="2026-12-04"><Trigger /></AnnotateProvider>);
  await userEvent.setup().click(screen.getByRole("button", { name: copy.nav.annotate }));
  const dialog = await screen.findByRole("dialog", { name: copy.annotate.title.expense }, { timeout: 5000 });
  const date = within(dialog).getByLabelText(copy.annotate.date) as HTMLInputElement;
  expect(date.value).toBe("2026-12-05");
  expect(date.closest("label")!.textContent).toContain(copy.dates.today);
});
