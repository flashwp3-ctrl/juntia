// ADR-020 (revisión del PR #144, medianoche) — capa: unidad (Vitest, proyecto components). Balance pudo pintarse a las
// 23:59:50 y servirse desde la caché de cliente hasta 30 s después. Al abrir «Registrar pago» a las 00:00:20, la fecha
// predeterminada y el máximo son los del día nuevo, no los de la pantalla cacheada. Lo mismo hacen Anotar, aportar y retirar
// (openedToday, probado en el dominio).
import { render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { moneyFromPesos } from "@/domain/money";
import type { SharedActions } from "@/features/expenses/shared-types";
import { copy } from "@/lib/copy/es";
import { SettleSheet } from "./settle-sheet";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }), usePathname: () => "/balance" }));
afterEach(() => vi.useRealTimers());

const members = [{ userId: "11111111-1111-4111-8111-111111111111", name: "Sara", joinOrder: 1 as const, isMe: true }, { userId: "22222222-2222-4222-8222-222222222222", name: "Tomás", joinOrder: 2 as const, isMe: false }];
const actions = { create: vi.fn(), update: vi.fn(), voidShared: vi.fn(), check: vi.fn(), settle: vi.fn(), voidSettlement: vi.fn() } as unknown as SharedActions;

it("pantalla de antes de medianoche, hoja abierta después: fecha y máximo del día nuevo", () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-05T05:00:20Z")); // 00:00:20 en Bogotá
  render(<SettleSheet open onClose={vi.fn()} debtor={members[1]} creditor={members[0]} pending={moneyFromPesos(1000n)} today="2026-12-04" idempotencyKey="33333333-3333-4333-8333-333333333333" actions={actions} onDone={vi.fn()} />);
  const date = within(screen.getByRole("dialog", { name: copy.balance.settle.title })).getByLabelText(copy.balance.settle.date) as HTMLInputElement;
  expect(date.value).toBe("2026-12-05");
  expect(date.max).toBe("2026-12-05");
});
