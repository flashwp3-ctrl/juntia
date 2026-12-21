// 007 PR B1 · T091 / FR-093; Q19; D3; 28.13. Spec E2E 6 «Recurrentes: confirmar en un toque» (el sexto hueco, tope 6 de 6).
// Criterio literal (tasks.md, T091): «crear una recurrencia mensual de gasto fijo con fecha inicial pasada, confirmarla en un
// toque desde «Por confirmar», ver el gasto en Actividad y deshacer (C-3). Con fechas relativas al día real (research R18)».
// El Deshacer de 6 s vive en la sesión que confirmó (research R9): por eso se deshace en «Por confirmar», justo después de
// confirmar, y se confirma otra vez para verlo en Actividad, donde el gasto se queda. Cada test siembra su propia pareja por la
// base y las funciones reales (FR-117). Solo Chromium, ninguna espera fija, movimiento reducido (ADR-011 §6). Datos ficticios.
import type { Browser, Page } from "@playwright/test";
import { todayInBogota } from "../../src/domain/transactions";
import { copy } from "../../src/lib/copy/es";
import { shortDate } from "../../src/lib/format";
import { occurrencesBetween } from "../../src/lib/db/recurrences";
import { seedCouple, type SeededUser } from "../support/seed";
import { expect, test } from "./fixtures";

const anonymous = { cookies: [], origins: [] };
test.use({ storageState: anonymous });

const r = copy.recurrences;
const o = r.occurrence;
const p = r.pending;
const NAME = "Gimnasio del barrio";

/** El día 1 del mes anterior (R18): siempre en el pasado, así que la regla nace con instancias por confirmar. */
function lastMonthFirst() {
  const [y, m] = todayInBogota().split("-").map(Number) as [number, number];
  return new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 10);
}

async function open(browser: Browser, baseURL: string, user: SeededUser): Promise<Page> {
  const context = await browser.newContext({ baseURL, serviceWorkers: "block", reducedMotion: "reduce", viewport: { width: 390, height: 900 } });
  await context.addCookies(user.cookies);
  await context.addCookies([{ name: "juntia_context", value: "me", domain: new URL(baseURL).hostname, path: "/" }]);
  await context.addInitScript(() => window.localStorage.setItem("juntia:context", "me"));
  return context.newPage();
}

const confirmButtons = (page: Page) => page.getByRole("button", { name: new RegExp(`^Confirmar ${NAME} · `) });

/** Confirma la más antigua desde «Por confirmar» con el toque único de 07·8 y deja el aviso de 6 s quieto (con el puntero encima). */
async function confirmOldest(page: Page, date: string) {
  await page.getByRole("button", { name: p.confirmRow(NAME, shortDate(date)) }).click();
  const sheet = page.getByRole("dialog", { name: o.confirm.title });
  await sheet.getByRole("button", { name: new RegExp(`^${o.confirm.oneTap.expense("")}`) }).click();
  const toast = page.getByRole("status").filter({ hasText: `${NAME} confirmado` });
  await expect(toast).toBeVisible();
  await toast.getByRole("button", { name: copy.annotate.undo }).hover();
  return toast;
}

test("recurrencia mensual con fecha pasada: confirmar en un toque desde «Por confirmar», deshacer y verla en Actividad", async ({ browser, baseURL }, testInfo) => {
  // Crear, confirmar, deshacer, confirmar otra vez y Actividad: más que el límite por defecto de 30 s.
  test.slow();
  const pair = await seedCouple({ index: testInfo.parallelIndex });
  const page = await open(browser, baseURL!, pair.sara);
  const start = lastMonthFirst();

  // Crear (07·2) desde la lista: gasto fijo, cada mes el día 1, desde el 1 del mes pasado.
  await page.goto("/plan/recurrentes");
  await page.getByRole("link", { name: r.list.create }).first().click();
  const form = page.getByRole("dialog", { name: r.form.createTitle });
  await form.getByLabel(r.form.name).fill(NAME);
  await form.getByRole("textbox", { name: r.form.amount }).fill("120000");
  await form.getByLabel(r.form.dayOfMonth).fill("1");
  await form.getByLabel(r.form.start).fill(start);
  await form.getByRole("button", { name: r.form.submit }).click();
  const created = form.getByRole("status");
  await expect(created).toContainText(r.form.createdPast(NAME, 0).replace(/0\.$/, ""));
  // El «Cerrar» primario de la confirmación de creación, no la X de la hoja (los dos se llaman igual).
  await created.getByRole("button", { name: copy.primitives.close }).click();
  await expect(form).toBeHidden();

  // Lo que la base dice que quedó por confirmar (C-8): las fechas del día 1 que ya llegaron, la más antigua primero.
  const pending = (await occurrencesBetween(pair.sara.client, { from: null, to: todayInBogota(), context: "me" }))
    .filter((x) => x.name === NAME && x.state === "pending").sort((a, b) => a.planned_date.localeCompare(b.planned_date));
  expect(pending.length, "la regla nace con instancias por confirmar").toBeGreaterThan(0);
  const oldest = pending[0]!.planned_date;

  // La entrada de la lista lleva a «Por confirmar» con el recuento del contexto (T089).
  await page.goto("/plan/recurrentes");
  await page.getByRole("link", { name: p.entry(pending.length) }).click();
  await expect(page).toHaveURL(/\/plan\/recurrentes\/por-confirmar$/);
  await expect(confirmButtons(page)).toHaveCount(pending.length);

  // Confirmar en un toque y deshacer (C-3): la instancia vuelve a «Por confirmar» (D1).
  const toast = await confirmOldest(page, oldest);
  await expect(confirmButtons(page)).toHaveCount(pending.length - 1);
  await toast.getByRole("button", { name: copy.annotate.undo }).click();
  await expect(page.getByRole("status").filter({ hasText: o.confirm.undone })).toBeVisible();
  await expect(confirmButtons(page)).toHaveCount(pending.length);

  // Confirmar otra vez; el gasto se queda y aparece en Actividad con su importe real.
  await confirmOldest(page, oldest);
  await expect(confirmButtons(page)).toHaveCount(pending.length - 1);
  await page.goto(`/actividad?mes=${oldest.slice(0, 7)}`);
  await expect(page.getByRole("link", { name: new RegExp(NAME) }).first()).toBeVisible();
  await expect(page.locator("main")).toContainText("$120.000");
});
