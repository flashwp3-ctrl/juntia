// 007 PR C · T112 · Capturas de los Atajos para compararlas con los comps 07·14 (la fila en Anotar, la hoja a mano y
// desde un movimiento, Mi cuenta › Atajos y el tope), a 390 y 1440, en claro y oscuro. Laboratorio, no gate: en juntia-dev
// es iteración (e2e:dev con este archivo); la evidencia del PR sale del CI. Siembra una pareja con atajos por las funciones
// reales (sesiones de Sara y Tomás), con cifras ficticias en pesos colombianos. Las capturas van a
// test-results/evidence/atajos/{pantalla}--{ancho}--{claro|oscuro}.png.
import { randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { copy } from "../../src/lib/copy/es";
import { seedCouple, type SeededUser } from "../support/seed";
import { runnerSql } from "../integration/support/sql";

const OUT = "test-results/evidence/atajos";
const WIDTHS = [390, 1440] as const;
const THEMES = ["light", "dark"] as const;
async function contextFor(browser: Browser, baseURL: string, user: SeededUser, theme: "light" | "dark", width: number, view: "me" | "us") {
  await user.client.rpc("set_theme", { p_theme: theme });
  const context = await browser.newContext({ baseURL, serviceWorkers: "block", viewport: { width, height: width === 390 ? 844 : 960 }, colorScheme: theme, reducedMotion: "reduce" });
  const host = new URL(baseURL).hostname;
  const cookie = (name: string, value: string) => ({ name, value, domain: host, path: "/", sameSite: "Lax" as const });
  await context.addCookies([...user.cookies.map((c) => ({ ...c, domain: host })), cookie("juntia_theme", theme), cookie("juntia_context", view)]);
  await context.addInitScript((value) => window.localStorage.setItem("juntia:context", value), view);
  return context;
}
const shot = (page: Page, name: string, width: number, theme: string, fullPage = true) =>
  page.screenshot({ path: `${OUT}/${name}--${width}--${theme === "light" ? "claro" : "oscuro"}.png`, fullPage, animations: "disabled" });
async function annotate(page: Page) {
  await page.locator("[data-context-selector][data-hydrated]").first().waitFor({ state: "attached" });
  await page.locator("body").focus();
  await page.keyboard.press("n");
  await page.getByRole("dialog", { name: copy.annotate.title.expense }).waitFor();
  await page.getByRole("button", { name: copy.presets.row.use("Mercado de la semana") }).or(page.getByRole("button", { name: copy.presets.row.use("Arriendo") })).first().waitFor();
}

test("Atajos · capturas a 390 y 1440, claro y oscuro (07·14)", async ({ browser, baseURL }) => {
  test.setTimeout(900_000);
  await mkdir(OUT, { recursive: true });
  const pair = await seedCouple({ index: test.info().parallelIndex });
  const rpc = async (user: SeededUser, name: string, args: Record<string, unknown>) => {
    const { data, error } = await user.client.rpc(name, args);
    if (error) throw new Error(`${name}: ${error.message}`);
    return data;
  };
  const blank = { p_amount_minor: null, p_note: null, p_payer_user_id: null, p_split_mode: null, p_split_percents: null, p_parts: null };
  const preset = (user: SeededUser, context: "me" | "couple", name: string, category: string, extra: Record<string, unknown> = {}, kind = "expense") =>
    rpc(user, "create_capture_preset", { p_idempotency_key: randomUUID(), p_context: context, p_kind: kind, p_name: name, p_category_id: category, ...blank, ...extra });
  await preset(pair.sara, "me", "Mercado de la semana", "market", { p_amount_minor: "18000000" });
  await preset(pair.sara, "me", "Taxi al trabajo", "transport", { p_note: "Ida y vuelta" });
  await preset(pair.sara, "me", "Salario", "income", { p_amount_minor: "450000000" }, "income");
  await preset(pair.sara, "couple", "Arriendo", "home", { p_amount_minor: "160000000", p_payer_user_id: pair.sara.id, p_split_mode: "percent", p_split_percents: [60, 40] });
  await preset(pair.tomas, "couple", "Internet", "services", { p_payer_user_id: pair.tomas.id, p_split_mode: "equal" });
  // Tomás, en el tope privado (P1).
  for (let i = 1; i <= 10; i++) await preset(pair.tomas, "me", `Atajo ${i}`, "transport");
  // I4 (ADR-019 §4; [V]5): la fila de Yo con 20 atajos (10 privados y 10 de la pareja) a 390, con Guardar a la vista.
  const full = await seedCouple({ index: test.info().parallelIndex + 50 });
  for (let i = 1; i <= 10; i++) await preset(full.sara, "me", `Privado ${i}`, i % 2 ? "market" : "transport", i % 3 ? {} : { p_amount_minor: "2500000" });
  for (let i = 1; i <= 10; i++) await preset(i % 2 ? full.sara : full.tomas, "couple", `Pareja ${i}`, "home", { p_payer_user_id: full.sara.id, p_split_mode: "equal" });
  const today = runnerSql(`select (now() at time zone 'America/Bogota')::date;`);
  const tx = await rpc(pair.sara, "create_transaction", { p_idempotency_key: randomUUID(), p_type: "expense", p_amount_minor: "3500000", p_category_id: "restaurants",
    p_transaction_date: today, p_description: "Almuerzo con el equipo" });

  const t = copy.presets;
  const screens: { name: string; path: string; view: "me" | "us"; who?: "sara" | "tomas" | "full"; widths?: readonly number[]; act?: (page: Page) => Promise<void> }[] = [
    { name: "07-14a-anotar-20-atajos", path: "/", view: "me", who: "full", widths: [390], act: async (page) => {
      await page.locator("[data-context-selector][data-hydrated]").first().waitFor({ state: "attached" });
      await page.locator("body").focus();
      await page.keyboard.press("n");
      const sheet = page.getByRole("dialog", { name: copy.annotate.title.expense });
      await expect(sheet.getByRole("toolbar", { name: t.row.label }).getByRole("button")).toHaveCount(20);
      const save = sheet.getByRole("button", { name: /^Guardar/ });
      await expect(save).toBeInViewport();
      // Guardar va en el pie fijo, así que estar a la vista no basta (revisión del PR #167, menor 7): la descripción, que va
      // después de la fila, tiene que poder alcanzarse por encima del pie, y la fila no puede ocupar más de media pantalla.
      const row = await sheet.getByRole("toolbar", { name: t.row.label }).boundingBox();
      expect(row!.height, "la fila de 20 atajos ocupa como mucho media pantalla a 390").toBeLessThanOrEqual(844 / 2);
      const description = sheet.getByRole("textbox", { name: copy.annotate.description });
      await description.scrollIntoViewIfNeeded();
      await expect(description).toBeInViewport();
      const [field, footer] = [await description.boundingBox(), await save.boundingBox()];
      expect(field!.y + field!.height, "la descripción queda por encima del pie con Guardar").toBeLessThanOrEqual(footer!.y);
      console.log(`07-14a-anotar-20-atajos: 20 atajos, fila de ${Math.round(row!.height)} px, descripción alcanzable y Guardar a la vista`);
    } },
    { name: "07-14a-anotar-yo", path: "/", view: "me", act: annotate },
    { name: "07-14a-anotar-elegido", path: "/", view: "me", act: async (page) => {
      await annotate(page); await page.getByRole("button", { name: t.row.use("Mercado de la semana") }).click();
    } },
    { name: "07-14b-anotar-nosotros", path: "/", view: "us", act: annotate },
    { name: "07-14b-anotar-pareja-elegido", path: "/", view: "me", act: async (page) => {
      await annotate(page); await page.getByRole("button", { name: t.row.use("Arriendo") }).click();
    } },
    { name: "07-14e-lista", path: "/cuenta/atajos", view: "me" },
    { name: "07-14e-tope", path: "/cuenta/atajos", view: "me", who: "tomas" },
    { name: "07-14c-nuevo", path: "/cuenta/atajos", view: "me", act: async (page) => {
      await page.getByRole("button", { name: t.screen.new }).click(); await page.getByRole("dialog").waitFor();
    } },
    { name: "07-14c-editar-pareja", path: "/cuenta/atajos", view: "me", act: async (page) => {
      await page.getByRole("button", { name: new RegExp(`^${t.screen.edit}: Arriendo`) }).click(); await page.getByRole("dialog").waitFor();
    } },
    { name: "07-14d-detalle", path: `/actividad/${tx.id}`, view: "me" },
    { name: "07-14d-desde-movimiento", path: `/actividad/${tx.id}`, view: "me", act: async (page) => {
      await page.getByRole("button", { name: t.form.fromTitle }).click(); await page.getByRole("dialog").waitFor();
    } },
  ];
  for (const theme of THEMES) for (const width of WIDTHS) for (const screen of screens) {
    if (screen.widths && !screen.widths.includes(width)) continue;
    const user = screen.who === "full" ? full.sara : screen.who === "tomas" ? pair.tomas : pair.sara;
    const context = await contextFor(browser, baseURL!, user, theme, width, screen.view);
    const page = await context.newPage();
    page.setDefaultTimeout(15_000);
    try {
      await page.goto(screen.path);
      await page.waitForLoadState("networkidle");
      if (screen.act) await screen.act(page);
      await page.evaluate(() => document.fonts.ready);
      await shot(page, screen.name, width, theme, !screen.act);
    } catch (error) {
      console.log(`no se capturó ${screen.name} ${width} ${theme}: ${(error as Error).message.split("\n")[0]}`);
      // I4: la fila de 20 con Guardar a la vista es una comprobación, no solo una captura.
      if (screen.who === "full") throw error;
    } finally {
      await context.close();
    }
  }
});
