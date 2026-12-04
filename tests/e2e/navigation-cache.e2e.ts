// ADR-020 (decisión de los fundadores, 4 dic 2026): caché de cliente del router de 30 s (`experimental.staleTimes.dynamic`).
// Fija lo que gana y las garantías que el ADR exige:
// 1. volver a una pestaña ya vista no pasa por el servidor ni enseña Skeleton (`aria-busy`);
// 2. una escritura propia invalida la caché en el acto: la pestaña ya vista trae el dato nuevo;
// 3. cerrar sesión y entrar con otra cuenta no deja ver nada de la anterior;
// 4. cambiar Yo → Nosotros no reutiliza nada construido para Yo (F44-1);
// 5. al unirse a una pareja, Nosotros enseña la pareja, no el «todavía no disponible» de antes.
import type { Browser, BrowserContext, Page } from "@playwright/test";
import { copy } from "../../src/lib/copy/es";
import { seedCouple, seedInvitation, seedMovements, seedUser, type SeededUser } from "../support/seed";
import { expect, test } from "./fixtures";

const anonymous = { cookies: [], origins: [] };
test.use({ storageState: anonymous });

// Marcadores de los privados de Sara (seedMovements «recent»), como en couple-settle.e2e.ts.
const PRIVATE = ["Taxi a la oficina", "Reembolso EPS", "Regalo de cumpleaños", "Almuerzo con el equipo"];

async function open(browser: Browser, baseURL: string, user: SeededUser | null, context: "me" | "us" = "me"): Promise<{ context: BrowserContext; page: Page }> {
  const browserContext = await browser.newContext({ baseURL, reducedMotion: "reduce", viewport: { width: 1440, height: 900 } });
  if (user) {
    await browserContext.addCookies(user.cookies);
    await browserContext.addCookies([{ name: "juntia_context", value: context, domain: new URL(baseURL).hostname, path: "/" }]);
  }
  await browserContext.addInitScript((value) => window.localStorage.setItem("juntia:context", value), context);
  const page = await browserContext.newPage();
  // Desde antes de cualquier clic: si algún cuadro de <main> llega a tener `aria-busy` o a contener un marcador privado.
  await page.addInitScript((markers: string[]) => {
    const w = window as unknown as { __busy: number; __leaks: string[] };
    w.__busy = 0;
    w.__leaks = [];
    new MutationObserver(() => {
      const main = document.querySelector("main");
      if (!main) return;
      if (main.querySelector("[aria-busy=true]")) w.__busy++;
      for (const marker of markers) if (main.textContent?.includes(marker) && !w.__leaks.includes(marker)) w.__leaks.push(marker);
    }).observe(document, { subtree: true, childList: true, characterData: true, attributes: true });
  }, PRIVATE);
  return { context: browserContext, page };
}

/** Peticiones RSC de navegación (no las de prefetch), para saber si una vuelta pasó por el servidor. */
function rscRequests(page: Page) {
  const seen: string[] = [];
  page.on("request", (request) => {
    const headers = request.headers();
    if (headers["rsc"] === "1" && !headers["next-router-prefetch"] && !headers["next-router-segment-prefetch"]) seen.push(request.url());
  });
  return seen;
}

const navLink = (page: Page, name: string) => page.locator("aside").getByRole("link", { name, exact: true });
const settled = (page: Page) => expect(page.locator("main [aria-busy=true]")).toHaveCount(0);
const resetBusy = (page: Page) => page.evaluate(() => { (window as unknown as { __busy: number }).__busy = 0; });
const busyCount = (page: Page) => page.evaluate(() => (window as unknown as { __busy: number }).__busy);
const leaks = (page: Page) => page.evaluate(() => (window as unknown as { __leaks: string[] }).__leaks);

async function goTab(page: Page, name: string, path: string) {
  await navLink(page, name).click();
  await expect(page).toHaveURL((url) => url.pathname === path);
  await settled(page);
}

test("volver a una pestaña ya vista: sin petición al servidor y sin Skeleton", async ({ browser, baseURL }, testInfo) => {
  const user = await seedUser({ role: "cache-vuelta", index: testInfo.parallelIndex });
  await seedMovements(user, "recent");
  const { context, page } = await open(browser, baseURL!, user);
  await page.goto("/");
  await settled(page);
  await goTab(page, copy.nav.activity, "/actividad");
  await goTab(page, copy.nav.goals, "/metas");
  await goTab(page, copy.nav.home, "/");

  const requests = rscRequests(page);
  await resetBusy(page);
  await goTab(page, copy.nav.activity, "/actividad");
  await goTab(page, copy.nav.goals, "/metas");
  expect(requests, "la vuelta no pide la página otra vez").toEqual([]);
  expect(await busyCount(page), "la vuelta no enseña Skeleton").toBe(0);
  await expect(page.getByText(PRIVATE[0]).filter({ visible: true })).toHaveCount(0); // Metas no lista movimientos
  await context.close();
});

test("escritura propia: la pestaña ya vista trae el gasto nuevo en la vuelta siguiente", async ({ browser, baseURL }, testInfo) => {
  const user = await seedUser({ role: "cache-escritura", index: testInfo.parallelIndex });
  await seedMovements(user, "recent");
  const { context, page } = await open(browser, baseURL!, user);
  await page.goto("/");
  await settled(page);
  await goTab(page, copy.nav.activity, "/actividad");
  await goTab(page, copy.nav.home, "/");
  await expect(page.locator("[data-context-selector][data-hydrated]").first()).toBeAttached();

  await page.locator("body").focus();
  await page.keyboard.press("n");
  const sheet = page.getByRole("dialog", { name: copy.annotate.title.expense });
  await expect(sheet.getByRole("textbox", { name: copy.annotate.amount })).toBeFocused();
  await page.keyboard.type("73519");
  await sheet.getByRole("radiogroup", { name: copy.annotate.category }).getByRole("radio").first().click();
  await sheet.getByRole("button", { name: /^Guardar/ }).click();
  await expect(sheet).toBeHidden();
  await expect(page.getByRole("status").filter({ hasText: copy.annotate.saved.expense })).toBeVisible();

  // Dentro de los 30 s de la caché: la Server Action llamó a revalidatePath y la vuelta va al servidor.
  await goTab(page, copy.nav.activity, "/actividad");
  await expect(page.locator("main").getByText("73.519").filter({ visible: true }).first()).toBeVisible();
  await context.close();
});

test("cerrar sesión y entrar con otra cuenta: nada de la cuenta anterior, ni de la caché", async ({ browser, baseURL }, testInfo) => {
  const first = await seedUser({ role: "cache-sesion-a", index: testInfo.parallelIndex });
  await seedMovements(first, "recent");
  const second = await seedUser({ role: "cache-sesion-b", index: testInfo.parallelIndex, displayName: "Tomás" });
  const { context, page } = await open(browser, baseURL!, first);
  await page.goto("/");
  await settled(page);
  await goTab(page, copy.nav.activity, "/actividad");
  await expect(page.getByText(PRIVATE[0]).filter({ visible: true }).first()).toBeVisible();
  await goTab(page, copy.nav.home, "/");

  await page.locator("aside").getByRole("link", { name: new RegExp(copy.nav.account) }).first().click();
  // En escritorio, la columna de Mi cuenta tiene la fila «Cerrar sesión», con su ayuda en el nombre (access-account.e2e.ts).
  await page.getByRole("button", { name: new RegExp(`^${copy.account.signOut.label}`) }).first().click();
  await expect(page).toHaveURL(/\/entrar\?aviso=sesion-cerrada$/);
  await page.evaluate(() => { (window as unknown as { __leaks: string[] }).__leaks = []; });

  await page.getByRole("textbox", { name: copy.auth.fields.email }).fill(second.email);
  await page.locator('input[name="password"]').fill(second.password);
  await page.locator('button[type="submit"]').click();
  await expect(page).toHaveURL((url) => url.pathname === "/");
  await settled(page);
  await goTab(page, copy.nav.activity, "/actividad");
  await goTab(page, copy.nav.home, "/");
  await goTab(page, copy.nav.activity, "/actividad");
  expect(await leaks(page), "ningún privado de la cuenta anterior en ningún cuadro").toEqual([]);
  await context.close();
});

test("Yo → Nosotros: la pestaña vista en Yo no se reutiliza bajo Nosotros (F44-1)", async ({ browser, baseURL }, testInfo) => {
  const pair = await seedCouple({ index: testInfo.parallelIndex });
  await seedMovements(pair.sara, "recent");
  const { context, page } = await open(browser, baseURL!, pair.sara, "me");
  await page.goto("/");
  await settled(page);
  await goTab(page, copy.nav.activity, "/actividad");
  await expect(page.getByText(PRIVATE[0]).filter({ visible: true }).first()).toBeVisible();
  await goTab(page, copy.nav.home, "/");

  await page.getByRole("radio", { name: copy.context.us }).filter({ visible: true }).first().click();
  await expect(page.locator("main [data-context-view='me']")).toHaveCount(0);
  await settled(page);
  await page.evaluate(() => { (window as unknown as { __leaks: string[] }).__leaks = []; });
  const requests = rscRequests(page);
  await goTab(page, copy.nav.activity, "/actividad");
  expect(requests.length, "la pestaña vista en Yo se pide otra vez en Nosotros").toBeGreaterThan(0);
  expect(await leaks(page), "ningún privado de Yo bajo Nosotros, ni un cuadro").toEqual([]);
  await context.close();
});

test("unirse a una pareja: Nosotros enseña la pareja, no el «todavía no disponible» de antes", async ({ browser, baseURL }, testInfo) => {
  const inviter = await seedUser({ role: "cache-invita", index: testInfo.parallelIndex, displayName: "Tomás" });
  const invitee = await seedUser({ role: "cache-invitada", index: testInfo.parallelIndex });
  const { context, page } = await open(browser, baseURL!, invitee, "us");
  await page.goto("/");
  await settled(page);
  await expect(page.getByText(copy.us.title).filter({ visible: true })).toBeVisible();
  await goTab(page, copy.nav.goals, "/metas");
  await goTab(page, copy.nav.home, "/");

  const { token } = await seedInvitation(inviter, invitee.email);
  await page.goto(`/invitacion#t=${token}`);
  await page.getByRole("button", { name: copy.couple.invitation.valid.accept }).click();
  await expect(page).toHaveURL((url) => url.pathname === "/cuenta/pareja");
  await goTab(page, copy.nav.home, "/");
  await expect(page.getByText(copy.us.title).filter({ visible: true })).toHaveCount(0);
  await goTab(page, copy.nav.goals, "/metas");
  await expect(page.getByText(copy.us.title).filter({ visible: true })).toHaveCount(0);
  await context.close();
});
