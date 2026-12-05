// ADR-020 (revisión del PR #144, medianoche) — capa: unidad (Vitest, proyecto components). La meta pudo pintarse a las 23:59:50
// y servirse desde la caché de cliente hasta 30 s después. Al abrir «Aportar» o «Retirar» a las 00:00:20, la fecha
// predeterminada y el máximo son los del día nuevo, no los de la pantalla cacheada (openedToday). Equivalente a
// settle-opened-today.test.tsx.
import { render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { copy } from "@/lib/copy/es";
import { ContributeSheet } from "./contribute-sheet";
import type { GoalActions, GoalView } from "./types";
import { WithdrawSheet } from "./withdraw-sheet";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn(), back: vi.fn() }), usePathname: () => "/metas" }));
afterEach(() => vi.useRealTimers());

const KEY = "33333333-3333-4333-8333-333333333333";
const goal: GoalView = {
  id: "55555555-5555-4555-8555-555555555555", name: "Bicicleta de ruta", goalType: "other", scope: "personal", status: "active", version: 2,
  targetMinor: "300000000", balanceMinor: "105000000", progressPercent: 35, myAvailableMinor: "105000000",
  hasPendingRequest: false, targetMonth: null, createdAt: "2026-08-01T17:00:00.000Z", lastContributionDate: null, lastContributionCreatedAt: null,
};
const actions = { create: vi.fn(), update: vi.fn(), complete: vi.fn(), archive: vi.fn(), contribute: vi.fn(), withdraw: vi.fn(), voidEntry: vi.fn(), check: vi.fn() } as unknown as GoalActions;

function afterMidnight() {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-05T05:00:20Z")); // 00:00:20 en Bogotá
}

it("Aportar: pantalla de antes de medianoche, hoja abierta después: fecha y máximo del día nuevo", () => {
  afterMidnight();
  render(<ContributeSheet open onClose={vi.fn()} goal={goal} context="me" today="2026-12-04" idempotencyKey={KEY} actions={actions} onDone={vi.fn()} />);
  const date = within(screen.getByRole("dialog", { name: copy.goals.contribute.title })).getByLabelText(copy.goals.contribute.date) as HTMLInputElement;
  expect(date.value).toBe("2026-12-05");
  expect(date.max).toBe("2026-12-05");
});

it("Retirar: pantalla de antes de medianoche, hoja abierta después: fecha y máximo del día nuevo", () => {
  afterMidnight();
  render(<WithdrawSheet open onClose={vi.fn()} goal={goal} available="105000000" today="2026-12-04" idempotencyKey={KEY} actions={actions} onDone={vi.fn()} />);
  const date = within(screen.getByRole("dialog", { name: copy.goals.withdrawSheet.title })).getByLabelText(copy.goals.withdrawSheet.date) as HTMLInputElement;
  expect(date.value).toBe("2026-12-05");
  expect(date.max).toBe("2026-12-05");
});
