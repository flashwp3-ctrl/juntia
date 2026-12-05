// 007 PR A2a · T077 (FR-081; SC-008). Accesibilidad de Recurrentes: la lista (Yo y Nosotros), crear y el detalle, con editar
// y cambiar frecuencia, en claro y en oscuro. WCAG AA con axe (también el contorno punteado de lo previsto, el importe
// secundario y el rótulo «Estimado»); texto al 200 % sin romper filas a 390; movimiento reducido (las hojas no animan más de
// un fundido); sin scroll horizontal a 360, 390, 430, 1024 y 1440. Como Planes, necesita una pareja con reglas sembradas por la
// función real, que el registro de una sola cuenta no siembra: va aquí, solo con A11Y_JOB=e2e, y cada título termina en
// «con sesión». El vacío, crear sin reglas y la regla no encontrada están en el registro (route-registry.ts, área recurrentes).
import { expect, test, type Page } from "@playwright/test";
import { copy } from "../../src/lib/copy/es";
import { axe, largeText, overflow, signedContext } from "../support/a11y";
import { LONG_CONDITION, LONG_NAME, seedRecurrences } from "../support/recurrences";
import { captureRsc } from "../support/rsc-capture";
import { seedCouple } from "../support/seed";
import { THEMES } from "./route-registry";

const JOB = process.env.A11Y_JOB === "e2e" ? "e2e" : "app";
const WIDTHS = [360, 390, 430, 1024, 1440] as const;
const r = copy.recurrences;

async function noHorizontalScroll(page: Page, label: string) {
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    const result = await overflow(page);
    expect.soft(result.scrollWidth, `${label} · ${width}px: scroll horizontal (${result.wide.join(", ")})`).toBeLessThanOrEqual(result.clientWidth);
  }
  await page.setViewportSize({ width: 390, height: 900 });
}

/** Con movimiento reducido, lo que anima al abrir una hoja es como mucho un fundido corto. */
async function reducedMotion(page: Page, label: string) {
  const longest = await page.evaluate(() => Math.max(0, ...document.getAnimations().map((a) => Number(a.effect?.getComputedTiming().duration ?? 0))));
  expect.soft(longest, `${label}: con movimiento reducido, nada anima más de 200 ms`).toBeLessThanOrEqual(200);
}

if (JOB === "e2e") test.describe("Recurrentes · lista, crear, detalle, editar y cambiar frecuencia (PR A2a de la 007)", () => {
  for (const colorScheme of THEMES) {
    test(`Recurrentes · axe de la lista, crear, el detalle y sus hojas · ${colorScheme} · con sesión`, async ({ browser, baseURL }, testInfo) => {
      test.slow();
      const label = (state: string) => `${colorScheme} · ${state}`;
      const pair = await seedCouple({ index: testInfo.parallelIndex });
      const ids = await seedRecurrences(pair);

      const me = await signedContext(browser, baseURL!, pair.sara, colorScheme, "me");
      const page = me.page;
      // F147-8: la entrada directa a las URL de las tres hojas (crear, editar y cambiar frecuencia) hidrata sin errores.
      const hydration: string[] = [];
      page.on("console", (message) => { if (message.type() === "error" && /hydrat|#418|#423|#425/i.test(message.text())) hydration.push(message.text()); });
      page.on("pageerror", (error) => { if (/hydrat|#418|#423|#425/i.test(error.message)) hydration.push(error.message); });
      await page.goto("/plan/recurrentes/nueva");
      await expect(page.getByRole("dialog", { name: r.form.createTitle })).toBeVisible();
      await page.goto(`/plan/recurrentes/${ids.arriendo}/editar`);
      await expect(page.getByRole("dialog", { name: r.edit.title("Arriendo") })).toBeVisible();
      await page.goto(`/plan/recurrentes/${ids.cuota}/editar?vista=frecuencia`);
      await expect(page.getByRole("dialog", { name: r.change.title(LONG_NAME) })).toBeVisible();
      expect(hydration, `${colorScheme} · entrada directa a las tres hojas sin errores de hidratación`).toEqual([]);
      await page.goto("/plan/recurrentes");
      await expect(page.getByRole("heading", { name: r.list.sections.expense })).toBeVisible();
      await axe(page, label("lista en Yo"));
      await noHorizontalScroll(page, label("lista en Yo"));
      await largeText(page, label("lista en Yo"));

      await page.getByRole("link", { name: r.list.create }).filter({ visible: true }).first().click();
      await expect(page.getByRole("dialog", { name: r.form.createTitle })).toBeVisible();
      await reducedMotion(page, label("hoja de crear"));
      await axe(page, label("hoja de crear"));
      await page.keyboard.press("Escape");

      for (const [id, state] of [[ids.cuota, "detalle con N y nombre de 60"], [ids.servicios, "detalle con rango"], [ids.local, "detalle de ingreso condicional sin importe"]] as const) {
        await page.goto(`/plan/recurrentes/${id}`);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await axe(page, label(state));
        await noHorizontalScroll(page, label(state));
      }
      await page.goto(`/plan/recurrentes/${ids.cuota}`);
      await expect(page.getByRole("heading", { level: 1, name: LONG_NAME })).toBeVisible();
      await largeText(page, label("detalle con N y nombre de 60"));

      await page.goto(`/plan/recurrentes/${ids.arriendo}/editar`);
      await expect(page.getByRole("dialog", { name: r.edit.title("Arriendo") })).toBeVisible();
      await reducedMotion(page, label("hoja de editar"));
      await axe(page, label("hoja de editar"));
      await page.goto(`/plan/recurrentes/${ids.cuota}/editar?vista=frecuencia`);
      await expect(page.getByRole("dialog", { name: r.change.title(LONG_NAME) })).toBeVisible();
      await axe(page, label("hoja de cambiar frecuencia"));
      await noHorizontalScroll(page, label("hoja de cambiar frecuencia"));
      await me.context.close();

      // En Nosotros: solo lo compartido, con su nota; crear de la pareja y el detalle con pagador, reparto y autoría.
      const us = await signedContext(browser, baseURL!, pair.sara, colorScheme, "us");
      await us.page.goto("/plan/recurrentes");
      await expect(us.page.getByText(r.list.usNote)).toBeVisible();
      await axe(us.page, label("lista en Nosotros"));
      await noHorizontalScroll(us.page, label("lista en Nosotros"));
      await us.page.getByRole("link", { name: r.list.createUs }).filter({ visible: true }).first().click();
      await expect(us.page.getByRole("dialog", { name: r.form.createTitleUs })).toBeVisible();
      await axe(us.page, label("hoja de crear de la pareja"));
      await us.page.goto(`/plan/recurrentes/${ids.internet}`);
      await expect(us.page.getByRole("heading", { level: 1, name: "Internet" })).toBeVisible();
      await axe(us.page, label("detalle compartido"));
      await us.context.close();
    });
  }
});

// F147-6 (revisión del PR #147): controles negativos de privacidad con el patrón de Planes (D-10c, home-plan.a11y.ts) y de
// Metas (goals.e2e.ts; captureRsc, ADR-020). Las reglas privadas de Sara (Arriendo, Servicios públicos, la cuota, el arriendo
// del local y el salario) no viajan nunca fuera de su Yo: ni en el HTML (con su carga RSC) ni en la carga RSC de una
// navegación, para Sara en Nosotros ni para Tomás en ningún contexto. Abrir el detalle o «Editar» de una de ellas sin poder
// verla da lo mismo que una regla inexistente. El cambio Yo → Nosotros no reutiliza contenido privado, y la tarjeta de Plan de
// Tomás es la misma con y sin esas reglas. Va en este archivo, con A11Y_JOB=e2e: no es una spec nueva.
if (JOB === "e2e") test.describe("Recurrentes · privacidad de las reglas privadas en HTML y RSC (F147-6)", () => {
  test("Sara en Yo y en Nosotros, Tomás en los dos, acceso directo, cambio Yo → Nosotros y tarjeta de Plan · con sesión", async ({ browser, baseURL }, testInfo) => {
    // Unas 90 peticiones HTML y RSC y dos anchos por contexto: más de lo que da test.slow() (90 s).
    test.setTimeout(480_000);
    const pair = await seedCouple({ index: testInfo.parallelIndex });
    const missing = "00000000-0000-4000-8000-000000000000";

    // Tarjeta de Plan de Tomás, antes de que existan las reglas privadas de Sara.
    const card = async (page: Page) => {
      await page.goto("/plan");
      const link = page.locator('main a[href="/plan/recurrentes"]').filter({ visible: true });
      await expect(link).toHaveCount(1);
      return { html: await link.evaluate((node) => node.outerHTML), text: await page.locator("main").innerText() };
    };
    const tomasBefore = await signedContext(browser, baseURL!, pair.tomas, "light", "me");
    const before = await card(tomasBefore.page);
    await tomasBefore.context.close();

    const ids = await seedRecurrences(pair);
    const privateIds = [ids.arriendo, ids.servicios, ids.cuota, ids.local, ids.salario];
    // Nombres, condición, importes formateados e ids de las privadas de Sara. «Arriendo» a secas no: es prefijo de «Arriendo del
    // local» y bastan los nombres completos; los importes con su signo, para no chocar con los de Internet ($90.000 y $45.000).
    const PRIVATE = ["Servicios públicos", LONG_NAME, "Arriendo del local", LONG_CONDITION.slice(0, 40), "Salario", "$1.800.000", "$3.100.000", "$2.000.000", "$180.000", ...privateIds];
    // Al pedir /plan/recurrentes/{id privado}, la propia URL vuelve en el payload del router: ahí el id no es un dato filtrado
    // (como en goals.e2e.ts); lo que se comprueba es que no salgan ni el nombre ni los importes de esa ni de ninguna otra.
    const leaks = (text: string, path = "") => PRIVATE.filter((needle) => text.includes(needle) && !(privateIds.includes(needle) && path.includes(needle)));
    const routes = ["/plan", "/plan/recurrentes", "/plan/recurrentes/nueva", `/plan/recurrentes/${ids.internet}`, `/plan/recurrentes/${ids.internet}/editar`,
      ...[ids.arriendo, ids.cuota, ids.salario].flatMap((id) => [`/plan/recurrentes/${id}`, `/plan/recurrentes/${id}/editar`, `/plan/recurrentes/${id}/editar?vista=frecuencia`])];
    const fetchBoth = async (page: Page, path: string) => {
      const out: { label: string; status: number; body: string }[] = [];
      for (const rsc of [false, true]) {
        const response = await page.request.get(path, { headers: rsc ? { RSC: "1" } : {} });
        out.push({ label: `${path} ${rsc ? "RSC" : "HTML"}`, status: response.status(), body: await response.text() });
      }
      return out;
    };
    const notFound = r.notFound.title;

    // Sara en Yo: control positivo, el servidor sí trae sus privadas y la compartida.
    {
      const { context, page } = await signedContext(browser, baseURL!, pair.sara, "light", "me");
      for (const entry of await fetchBoth(page, "/plan/recurrentes")) {
        expect(entry.status, entry.label).toBe(200);
        for (const name of ["Servicios públicos", "Salario", "Internet"]) expect(entry.body.includes(name), `Sara · Yo · ${entry.label} trae «${name}»`).toBe(true);
      }
      await page.goto(`/plan/recurrentes/${ids.arriendo}`);
      await expect(page.getByRole("heading", { level: 1, name: "Arriendo" })).toBeVisible();
      await context.close();
    }

    // Sara en Nosotros y Tomás en Yo y en Nosotros: ninguna privada de Sara en ninguna respuesta; el acceso directo al detalle
    // y a «Editar» de una privada da lo mismo que una inexistente.
    for (const [who, c] of [["sara", "us"], ["tomas", "me"], ["tomas", "us"]] as const) {
      const label = `${who} · ${c}`;
      const { context, page } = await signedContext(browser, baseURL!, pair[who], "light", c);
      for (const path of routes) {
        for (const entry of await fetchBoth(page, path)) {
          expect([200, 404], `${label} · ${entry.label}`).toContain(entry.status);
          expect(leaks(entry.body, path), `${label} · ${entry.label}`).toEqual([]);
        }
      }
      // Control positivo: la compartida sí llega.
      expect(await (await page.request.get("/plan/recurrentes")).text(), `${label}: la lista trae «Internet»`).toContain("Internet");
      await page.goto("/plan/recurrentes");
      await expect(page.getByRole("link", { name: /Internet/ }).filter({ visible: true }).first()).toBeVisible();
      expect(leaks(await page.locator("main").innerText()), `${label}: lista pintada`).toEqual([]);

      // Igual que inexistente: mismo estado HTTP y mismo contenido pintado, a 390 y a 1440.
      for (const suffix of ["", "/editar", "/editar?vista=frecuencia"]) {
        const ghost = await page.request.get(`/plan/recurrentes/${missing}${suffix}`);
        const other = await page.request.get(`/plan/recurrentes/${ids.servicios}${suffix}`);
        expect(other.status(), `${label} · ${suffix || "detalle"}: mismo estado HTTP que una inexistente`).toBe(ghost.status());
        for (const width of [390, 1440]) {
          await page.setViewportSize({ width, height: 900 });
          await page.goto(`/plan/recurrentes/${missing}${suffix}`);
          await expect(page.getByRole("heading", { level: 1, name: notFound })).toBeVisible();
          const ghostText = await page.locator("main").innerText();
          const ghostDialogs = await page.getByRole("dialog").count();
          await page.goto(`/plan/recurrentes/${ids.servicios}${suffix}`);
          await expect(page.getByRole("heading", { level: 1, name: notFound })).toBeVisible();
          expect(await page.locator("main").innerText(), `${label} · ${suffix || "detalle"} · ${width}px: igual que una inexistente`).toBe(ghostText);
          expect(await page.getByRole("dialog").count(), `${label} · ${suffix || "detalle"} · ${width}px: sin hoja`).toBe(ghostDialogs);
          expect(leaks(await page.content(), `/plan/recurrentes/${ids.servicios}`), `${label} · ${suffix || "detalle"} · ${width}px: documento`).toEqual([]);
        }
        await page.setViewportSize({ width: 390, height: 900 });
      }
      await context.close();
    }

    // Tarjeta de Plan de Tomás: la misma con y sin las reglas privadas de Sara.
    const tomasAfter = await signedContext(browser, baseURL!, pair.tomas, "light", "me");
    const after = await card(tomasAfter.page);
    expect(after.html, "tarjeta de Plan de Tomás: mismo marcado").toBe(before.html);
    expect(after.text, "Plan de Tomás: mismo texto").toBe(before.text);
    await tomasAfter.context.close();

    // Cambio Yo → Nosotros: Sara abre el detalle de una privada en Yo (control positivo de la captura) y cambia a Nosotros:
    // ningún RSC pedido con la cookie de Nosotros trae contenido privado y el detalle queda como el de una inexistente.
    {
      const { context, page } = await signedContext(browser, baseURL!, pair.sara, "light", "me");
      await page.setViewportSize({ width: 1440, height: 900 });
      const rsc = await captureRsc(page);
      await page.goto("/plan/recurrentes");
      await page.getByRole("link", { name: /Servicios públicos/ }).filter({ visible: true }).first().click();
      await expect(page.getByRole("heading", { level: 1, name: "Servicios públicos" })).toBeVisible();
      const inMe = await rsc.read((item) => !item.underUs);
      expect(inMe.some(({ body }) => body.includes(ids.servicios) && body.includes("Servicios públicos")), "el RSC en Yo trae la privada (control de la captura)").toBe(true);
      await page.locator("[data-context-selector]:visible").getByRole("radio", { name: copy.context.us }).click();
      await expect(page.getByRole("heading", { level: 1, name: notFound })).toBeVisible();
      expect(leaks(await page.locator("main").innerText(), page.url()), "detalle tras el cambio, pintado").toEqual([]);
      await expect(page.getByRole("link", { name: /Internet/ }).filter({ visible: true }).first()).toBeVisible();
      expect(leaks(await page.locator("main").innerText(), page.url()), "lista junto al detalle tras el cambio, pintada").toEqual([]);
      const inUs = await rsc.read((item) => item.underUs);
      expect(inUs.length, `RSC iniciados en Nosotros: ${inUs.map((item) => item.path).join(", ")}`).toBeGreaterThan(0);
      for (const { path, body } of inUs) expect(leaks(body, path), `RSC de ${path} pedido en Nosotros`).toEqual([]);
      // Control positivo: el RSC del cambio es de Nosotros de verdad (trae la compartida, en la lista de la izquierda a 1440).
      expect(inUs.some(({ body }) => body.includes(ids.internet)), "un RSC de Nosotros trae la compartida").toBe(true);
      await context.close();
    }
  });
});
