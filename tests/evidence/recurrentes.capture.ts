// 007 PR A2a · T079 · Capturas de Recurrentes para compararlas con los comps 07·1–07·5, la tarjeta de /plan (07·7) y los
// estados de 07·15 que toca A2a, a 390 y 1440, en claro y oscuro. Laboratorio, no gate: en juntia-dev es iteración (e2e:dev
// con este archivo); la evidencia del PR sale del CI. Siembra una pareja con recurrencias por la función real (sesiones de Sara
// y Tomás), con cifras ficticias en pesos colombianos. Las capturas van a
// test-results/evidence/recurrentes/{pantalla}--{ancho}--{claro|oscuro}.png.
import { mkdir } from "node:fs/promises";
import { test, type Browser, type Page } from "@playwright/test";
import { copy } from "../../src/lib/copy/es";
import { seedRecurrences } from "../support/recurrences";
import { seedCouple, type SeededUser } from "../support/seed";

const OUT = "test-results/evidence/recurrentes";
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
const shot = (page: Page, name: string, width: number, theme: string) =>
  page.screenshot({ path: `${OUT}/${name}--${width}--${theme === "light" ? "claro" : "oscuro"}.png`, fullPage: true, animations: "disabled" });
const dialog = (page: Page) => page.getByRole("dialog").waitFor();

test("Recurrentes · capturas a 390 y 1440, claro y oscuro (07·1–07·5, 07·7, 07·15)", async ({ browser, baseURL }) => {
  test.setTimeout(900_000);
  await mkdir(OUT, { recursive: true });
  const pair = await seedCouple({ index: test.info().parallelIndex });
  const ids = await seedRecurrences(pair);
  const r = copy.recurrences;
  const screens: { name: string; path: string; view: "me" | "us"; who?: "sara" | "tomas"; act?: (page: Page) => Promise<void> }[] = [
    { name: "07-7-tarjeta-plan", path: "/plan", view: "me" },
    { name: "07-1-lista-yo", path: "/plan/recurrentes", view: "me" },
    { name: "07-1-lista-nosotros", path: "/plan/recurrentes", view: "us" },
    { name: "07-15a-vacio-yo-tomas", path: "/plan/recurrentes", view: "me", who: "tomas" },
    { name: "07-2-crear-gasto", path: "/plan/recurrentes/nueva", view: "me", act: dialog },
    { name: "07-2b-crear-pareja", path: "/plan/recurrentes/nueva", view: "us", act: dialog },
    { name: "07-2c-crear-ingreso", path: "/plan/recurrentes/nueva", view: "me", act: async (page) => {
      await dialog(page); await page.getByRole("radio", { name: r.kind.income }).check();
    } },
    { name: "07-2d-crear-aporte-sin-metas", path: "/plan/recurrentes/nueva", view: "me", act: async (page) => {
      await dialog(page); await page.getByRole("radio", { name: r.kind.goal_contribution }).check();
    } },
    { name: "07-3-detalle-cuota-n", path: `/plan/recurrentes/${ids.cuota}`, view: "me" },
    { name: "07-3-detalle-rango", path: `/plan/recurrentes/${ids.servicios}`, view: "me" },
    { name: "07-3-detalle-ingreso-condicional", path: `/plan/recurrentes/${ids.local}`, view: "me" },
    { name: "07-3-detalle-arriendo-por-confirmar", path: `/plan/recurrentes/${ids.arriendo}`, view: "me" },
    { name: "07-3-detalle-pareja", path: `/plan/recurrentes/${ids.internet}`, view: "us" },
    { name: "07-4-editar", path: `/plan/recurrentes/${ids.arriendo}/editar`, view: "me", act: dialog },
    { name: "07-5-cambiar-frecuencia-n", path: `/plan/recurrentes/${ids.cuota}/editar?vista=frecuencia`, view: "me", act: dialog },
    { name: "07-5-cambiar-frecuencia-sin-n", path: `/plan/recurrentes/${ids.arriendo}/editar?vista=frecuencia`, view: "me", act: dialog },
    { name: "07-15-no-encontrada", path: "/plan/recurrentes/00000000-0000-4000-8000-000000000000", view: "me" },
  ];
  for (const theme of THEMES) for (const width of WIDTHS) for (const screen of screens) {
    const user = screen.who === "tomas" ? pair.tomas : pair.sara;
    const context = await contextFor(browser, baseURL!, user, theme, width, screen.view);
    const page = await context.newPage();
    page.setDefaultTimeout(15_000);
    try {
      await page.goto(screen.path);
      await page.waitForLoadState("networkidle");
      if (screen.act) await screen.act(page);
      await page.evaluate(() => document.fonts.ready);
      await shot(page, screen.name, width, theme);
    } catch (error) {
      console.log(`no se capturó ${screen.name} ${width} ${theme}: ${(error as Error).message.split("\n")[0]}`);
    } finally {
      await context.close();
    }
  }
});
