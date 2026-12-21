// 006 PR B · T073 · Capturas de Planes para compararlas con los comps 10a y 10b (06·1–06·9), a 390 y 1440, en claro y
// oscuro. Laboratorio, no gate: en juntia-dev es iteración (e2e:dev con este archivo); la evidencia del PR sale del CI.
// Siembra una pareja con planes y gastos por las funciones reales (sesiones de Sara y Tomás), cifras hipotéticas.
// Las capturas van a test-results/evidence/planes/{pantalla}--{ancho}--{claro|oscuro}.png.
import { mkdir } from "node:fs/promises";
import { test, type Browser, type Page } from "@playwright/test";
import { seedPlans } from "../support/outings";
import { seedCouple, type SeededUser } from "../support/seed";

const OUT = "test-results/evidence/planes";
const WIDTHS = [390, 1440] as const;
const THEMES = ["light", "dark"] as const;
async function contextFor(browser: Browser, baseURL: string, user: SeededUser, theme: "light" | "dark", width: number, view: "me" | "us", height?: number) {
  await user.client.rpc("set_theme", { p_theme: theme });
  const context = await browser.newContext({ baseURL, serviceWorkers: "block", viewport: { width, height: height ?? (width === 390 ? 844 : 960) }, colorScheme: theme, reducedMotion: "reduce" });
  const host = new URL(baseURL).hostname;
  const cookie = (name: string, value: string) => ({ name, value, domain: host, path: "/", sameSite: "Lax" as const });
  await context.addCookies([...user.cookies.map((c) => ({ ...c, domain: host })), cookie("juntia_theme", theme), cookie("juntia_context", view)]);
  await context.addInitScript((value) => window.localStorage.setItem("juntia:context", value), view);
  return context;
}
const shot = (page: Page, name: string, width: number, theme: string, fullPage = true) =>
  page.screenshot({ path: `${OUT}/${name}--${width}--${theme === "light" ? "claro" : "oscuro"}.png`, fullPage, animations: "disabled" });

test("Planes · capturas a 390 y 1440, claro y oscuro (06·1–06·9)", async ({ browser, baseURL }) => {
  test.setTimeout(900_000);
  await mkdir(OUT, { recursive: true });
  const pair = await seedCouple({ index: test.info().parallelIndex });
  const ids = await seedPlans(pair);
  const screens: { name: string; path: string; view: "me" | "us"; who?: "sara" | "tomas"; height?: number; fullPage?: boolean; act?: (page: Page) => Promise<void> }[] = [
    // 006-T068 (comp 12): Inicio con «Cartagena» en curso; en Yo, solo su total compartido. A 390×667, la variante de menos de
    // 740 px de alto (la [V] del comp), capturada solo la primera pantalla.
    { name: "12-2-inicio-nosotros", path: "/", view: "us" },
    { name: "12-3-inicio-yo", path: "/", view: "me" },
    { name: "12-inicio-nosotros-667", path: "/", view: "us", height: 667, fullPage: false },
    { name: "12-inicio-yo-667", path: "/", view: "me", height: 667, fullPage: false },
    { name: "06-1-lista-nosotros", path: "/actividad/planes", view: "us" },
    { name: "06-1-lista-yo", path: "/actividad/planes", view: "me" },
    { name: "06-3-cartagena-yo-sara", path: `/actividad/planes/${ids.cartagena}`, view: "me" },
    { name: "06-3-cartagena-nosotros", path: `/actividad/planes/${ids.cartagena}`, view: "us" },
    { name: "06-3-cartagena-tomas", path: `/actividad/planes/${ids.cartagena}`, view: "us", who: "tomas" },
    { name: "06-3c-boda-excedido", path: `/actividad/planes/${ids.boda}`, view: "us" },
    { name: "06-3d-pueblo-personal", path: `/actividad/planes/${ids.pueblo}`, view: "me" },
    { name: "06-9-santa-marta-cerrado", path: `/actividad/planes/${ids.santa}`, view: "us" },
    { name: "06-2-crear-plan", path: "/actividad/planes", view: "us", act: async (page) => { await page.getByRole("button", { name: "Crear plan" }).first().click(); await page.getByRole("dialog").waitFor(); } },
    { name: "06-4-anadir-gastos", path: `/actividad/planes/${ids.cartagena}`, view: "us", act: async (page) => { await page.getByRole("button", { name: "Añadir gastos" }).first().click(); await page.getByRole("dialog").getByText("Propinas").waitFor(); } },
    { name: "06-8-cerrar", path: `/actividad/planes/${ids.cartagena}`, view: "us", act: async (page) => { await page.getByRole("button", { name: "Cerrar plan" }).first().click(); await page.getByRole("alertdialog").waitFor(); } },
    { name: "06-5-anotar-sugerencia", path: "/actividad/planes", view: "us", act: async (page) => {
      await page.locator("body").focus(); await page.keyboard.press("n");
      const suggestion = page.getByRole("button", { name: /^¿Es de Cartagena\?/ }); await suggestion.waitFor();
      // F130-8: en la vista inicial, sin foco, la sugerencia debe quedar entera visible o entera fuera, nunca a medias.
      const [chip, save] = await Promise.all([suggestion.boundingBox(), page.getByRole("button", { name: /^Guardar/ }).boundingBox()]);
      const footerTop = await page.getByRole("button", { name: /^Guardar/ }).evaluate((node) => (node.closest("form > div:last-child") ?? node).getBoundingClientRect().top);
      console.log(`F130-8 ${page.viewportSize()?.width}px: sugerencia ${Math.round(chip!.y)}–${Math.round(chip!.y + chip!.height)}, pie desde ${Math.round(footerTop)}, Guardar desde ${Math.round(save!.y)}`);
    } },
    { name: "06-5g-actividad", path: "/actividad", view: "us" },
    // F130-8: Anotar a 390 con los chips de «Plan» en la fila de «Dinero del mes»; en Yo (un plan personal, sin sugerencia) y
    // sin planes compatibles (Tomás en Yo no tiene planes personales: Anotar exactamente como hoy).
    { name: "06-5-anotar-sugerencia-foco", path: "/actividad/planes", view: "us", act: async (page) => {
      await page.locator("body").focus(); await page.keyboard.press("n");
      const suggestion = page.getByRole("button", { name: /^¿Es de Cartagena\?/ }); await suggestion.waitFor();
      for (let step = 0; step < 60 && !(await suggestion.evaluate((node) => node === document.activeElement)); step++) await page.keyboard.press("Tab");
    } },
    { name: "06-5-anotar-yo", path: "/actividad/planes", view: "me", act: async (page) => { await page.locator("body").focus(); await page.keyboard.press("n"); await page.getByRole("button", { name: /^Plan: / }).waitFor(); } },
    { name: "06-5a-anotar-sin-planes", path: "/actividad", view: "me", who: "tomas", act: async (page) => { await page.locator("body").focus(); await page.keyboard.press("n"); await page.getByRole("dialog").waitFor(); await page.waitForLoadState("networkidle"); } },
  ];
  for (const theme of THEMES) for (const width of WIDTHS) for (const screen of screens) {
    const user = screen.who === "tomas" ? pair.tomas : pair.sara;
    if (screen.height && width !== 390) continue;
    const context = await contextFor(browser, baseURL!, user, theme, width, screen.view, screen.height);
    const page = await context.newPage();
    page.setDefaultTimeout(15_000);
    try {
      await page.goto(screen.path);
      await page.waitForLoadState("networkidle");
      if (screen.act) await screen.act(page);
      await page.evaluate(() => document.fonts.ready);
      await shot(page, screen.name, width, theme, screen.fullPage);
    } catch (error) {
      console.log(`no se capturó ${screen.name} ${width} ${theme}: ${(error as Error).message.split("\n")[0]}`);
    } finally {
      await context.close();
    }
  }
});
