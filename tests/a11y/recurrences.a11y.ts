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
      // Ronda 4 de GPT sobre c33351e: también al 200 %, con el título de 60 caracteres, el resumen «Frecuencia nueva», N′ y la
      // lista de lo que se cancela. Las filas con importe solo salen con una ocurrencia que se cancela sola (una por confirmar),
      // y A2a no siembra instancias: ese caso lo cubren las pruebas de componentes (recurrences-t080.test.tsx).
      await largeText(page, label("hoja de cambiar frecuencia"));
      await me.context.close();

      // En Nosotros: solo lo compartido, con su nota; crear de la pareja y el detalle con pagador, reparto y autoría.
      const us = await signedContext(browser, baseURL!, pair.sara, colorScheme, "us");
      await us.page.goto("/plan/recurrentes");
      // Gate de CI de 6d13953: en CI el texto resolvió a dos nodos, el primero oculto. La nota se exige visible y una sola vez
      // visible; y se registra dónde está cada copia (con sus ancestros ocultos) para identificar la segunda.
      const notes = us.page.getByText(r.list.usNote);
      await expect(notes.filter({ visible: true })).toHaveCount(1);
      console.log(`${label("lista en Nosotros")}: copias de la nota ${JSON.stringify(await notes.evaluateAll((nodes) => nodes.map((node) => {
        const hidden = node.closest("[hidden],[aria-hidden=true],[inert],details:not([open])");
        return { visible: node.getClientRects().length > 0, nav: node.closest("nav")?.getAttribute("aria-label") ?? null,
          hiddenBy: hidden ? `${hidden.tagName.toLowerCase()}${hidden.id ? "#" + hidden.id : ""}[${[...hidden.attributes].map((x) => x.name).join(" ")}]` : null };
      })))}`);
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

// 007 PR A2b · T077 (FR-081; SC-008): las hojas de una instancia (confirmar con su toque único y su borrador, vincular con la
// búsqueda, omitir) y el enlace de Actividad (07·13), en claro y en oscuro: axe, movimiento reducido, sin scroll horizontal y
// texto al 200 %. Las reglas sembradas empiezan meses atrás, así que tienen instancias por confirmar sin movimientos que vincular.
// Al final se confirma de verdad una de Arriendo para ver el enlace en el detalle del movimiento.
if (JOB === "e2e") test.describe("Recurrentes · confirmar, vincular, omitir y el enlace de Actividad (PR A2b de la 007)", () => {
  const o = r.occurrence;
  const fromRule = r.activityLink.from; // FR-010 vigila las llamadas a `.from(`.
  // Gate de #155 sobre c51eb8f: la primera fila es la siguiente prevista, de fecha futura, y su toque único está deshabilitado
  // (07·8g). Por eso el clic de la confirmación real esperaba hasta agotar los 90 s. Las acciones se toman de la primera fila
  // en el estado pedido: «Por confirmar» por defecto.
  const rowButton = (page: Page, verb: string, state: "pending" | "forecast" = "pending") => page.getByRole("listitem")
    .filter({ has: page.getByText(r.occurrenceState[state], { exact: true }) }).first()
    .getByRole("button", { name: new RegExp(`^${verb} · `) });
  /** La hoja de confirmar de un gasto fijo, ya leídas las sugerencias. Si la cuenta tiene un movimiento compatible (la misma pareja
   *  sembrada en otra corrida), las sugerencias van antes (07·8a) y, descartadas, se confirma por borrador (F155-1): `suggested`. */
  async function openConfirm(page: Page) {
    const sheet = page.getByRole("dialog", { name: o.confirm.title });
    const tap = sheet.getByRole("button", { name: new RegExp(`^${o.confirm.oneTap.expense("")}`) });
    const notThis = sheet.getByRole("button", { name: o.confirm.notThis });
    await expect(tap.or(notThis)).toBeVisible();
    return { sheet, tap, notThis, suggested: await notThis.isVisible() };
  }
  for (const colorScheme of THEMES) {
    test(`Recurrentes · axe de las hojas de una instancia y del enlace de Actividad · ${colorScheme} · con sesión`, async ({ browser, baseURL }, testInfo) => {
      test.slow();
      const label = (state: string) => `${colorScheme} · ${state}`;
      const pair = await seedCouple({ index: testInfo.parallelIndex });
      const ids = await seedRecurrences(pair);

      const me = await signedContext(browser, baseURL!, pair.sara, colorScheme, "me");
      const page = me.page;
      await page.goto(`/plan/recurrentes/${ids.arriendo}`);
      await expect(page.getByRole("heading", { level: 1, name: "Arriendo" })).toBeVisible();
      await axe(page, label("detalle con acciones de instancia"));
      await largeText(page, label("detalle con acciones de instancia"));

      await rowButton(page, o.actions.confirm).click();
      const first = await openConfirm(page);
      const opening = first.suggested ? "confirmar · sugerencias" : "confirmar · toque único";
      await reducedMotion(page, label(opening));
      await axe(page, label(opening));
      const confirm = first.sheet;
      await (first.suggested ? first.notThis : confirm.getByRole("button", { name: o.confirm.changeFirst })).click();
      await expect(confirm.getByLabel(o.confirm.amount)).toBeVisible();
      await axe(page, label("confirmar · borrador"));
      await noHorizontalScroll(page, label("confirmar · borrador"));
      await largeText(page, label("confirmar · borrador"));
      await page.keyboard.press("Escape");

      await rowButton(page, o.actions.link).click();
      const link = page.getByRole("dialog", { name: o.link.title });
      await expect(link.getByText(o.confirm.loadingSuggestions)).toHaveCount(0);
      await link.getByRole("button", { name: o.link.search }).click();
      await expect(link.getByLabel(o.link.searchLabel)).toBeVisible();
      await axe(page, label("vincular · búsqueda"));
      await noHorizontalScroll(page, label("vincular · búsqueda"));
      await page.keyboard.press("Escape");

      await rowButton(page, o.actions.skip).click();
      await expect(page.getByRole("dialog", { name: o.skip.title })).toBeVisible();
      await axe(page, label("omitir"));
      await largeText(page, label("omitir"));
      await page.keyboard.press("Escape");

      // Un ingreso condicional sin importe: el borrador con «¿Cuánto recibiste?» obligatorio. F155-5: el escenario no se salta.
      // La regla empieza el 28 de este mes (seedRecurrences), así que siempre tiene una siguiente prevista con sus acciones; ahí
      // la hoja abre el borrador (un condicional no tiene toque único), sea cual sea la fecha del CI.
      await page.goto(`/plan/recurrentes/${ids.local}`);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await rowButton(page, o.actions.confirm, "forecast").click();
      await expect(page.getByRole("dialog", { name: o.confirm.title }).getByLabel(o.confirm.received)).toBeVisible();
      await axe(page, label("confirmar un ingreso condicional"));
      await page.keyboard.press("Escape");

      // Confirmar de verdad y ver el enlace en el detalle del movimiento (07·13).
      await page.goto(`/plan/recurrentes/${ids.arriendo}`);
      await rowButton(page, o.actions.confirm).click();
      const real = await openConfirm(page);
      if (real.suggested) {
        await real.notThis.click();
        await real.sheet.getByRole("button", { name: o.confirm.save }).click();
      } else await real.tap.click();
      await expect(page.getByRole("status").filter({ hasText: o.confirm.doneNoAmount("Arriendo").slice(0, -1) })).toBeVisible();
      await axe(page, label("aviso de confirmada con Deshacer"));
      await page.getByRole("link", { name: r.detail.seeActivity }).first().click();
      await expect(page.getByRole("link", { name: new RegExp(`^${fromRule("Arriendo", "")}`) }).filter({ visible: true }).first()).toBeVisible();
      await axe(page, label("enlace de Actividad"));
      await noHorizontalScroll(page, label("enlace de Actividad"));
      await me.context.close();

      // En Nosotros: el borrador con pagador y reparto.
      const us = await signedContext(browser, baseURL!, pair.sara, colorScheme, "us");
      await us.page.goto(`/plan/recurrentes/${ids.internet}`);
      await expect(us.page.getByRole("heading", { level: 1, name: "Internet" })).toBeVisible();
      await rowButton(us.page, o.actions.confirm).click();
      const shared = us.page.getByRole("dialog", { name: o.confirm.title });
      await shared.getByRole("button", { name: o.confirm.changeFirst }).click();
      await expect(shared.getByLabel(o.confirm.payer)).toBeVisible();
      await shared.getByRole("radio", { name: o.confirm.splitPercent }).check();
      await axe(us.page, label("confirmar en Nosotros · borrador con reparto"));
      await noHorizontalScroll(us.page, label("confirmar en Nosotros · borrador con reparto"));
      await largeText(us.page, label("confirmar en Nosotros · borrador con reparto"));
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
    // Ronda 3 del PR #147: unas 62 cargas (antes, unas 150). Una sola privada en el acceso directo, cinco rutas por identidad,
    // HTML y RSC de cada una en una pasada con una sola aserción, y la comparación con una inexistente a 1440, el ancho del
    // fallo de F147. Más de lo que da test.slow() (90 s) cuando juntia-dev va cargado.
    test.setTimeout(240_000);
    const pair = await seedCouple({ index: testInfo.parallelIndex });
    const missing = "00000000-0000-4000-8000-000000000000";

    // Tarjeta de Plan de Tomás, en Yo y en Nosotros (T079; ronda 3), antes de que existan las reglas privadas de Sara.
    const card = async (page: Page) => {
      await page.goto("/plan");
      const link = page.locator('main a[href="/plan/recurrentes"]').filter({ visible: true });
      await expect(link).toHaveCount(1);
      return { html: await link.evaluate((node) => node.outerHTML), text: await page.locator("main").innerText() };
    };
    const cards = async () => {
      const out: Partial<Record<"me" | "us", { html: string; text: string }>> = {};
      for (const c of ["me", "us"] as const) {
        const tomas = await signedContext(browser, baseURL!, pair.tomas, "light", c);
        out[c] = await card(tomas.page);
        await tomas.context.close();
      }
      return out;
    };
    const before = await cards();

    const ids = await seedRecurrences(pair);
    const privateIds = [ids.arriendo, ids.servicios, ids.cuota, ids.local, ids.salario];
    // Nombres, condición, importes formateados e ids de las privadas de Sara. «Arriendo» a secas no: es prefijo de «Arriendo del
    // local» y bastan los nombres completos; los importes con su signo, para no chocar con los de Internet ($90.000 y $45.000).
    const PRIVATE = ["Servicios públicos", LONG_NAME, "Arriendo del local", LONG_CONDITION.slice(0, 40), "Salario", "$1.800.000", "$3.100.000", "$2.000.000", "$180.000", ...privateIds];
    // Al pedir /plan/recurrentes/{id privado}, la propia URL vuelve en el payload del router: ahí el id no es un dato filtrado
    // (como en goals.e2e.ts); lo que se comprueba es que no salgan ni el nombre ni los importes de esa ni de ninguna otra.
    const leaks = (text: string, path = "") => PRIVATE.filter((needle) => text.includes(needle) && !(privateIds.includes(needle) && path.includes(needle)));
    // Cada ruta del servidor pinta la lista entera del contexto (también el detalle y sus hojas, con la lista a su izquierda): la
    // lista, Plan y las tres rutas de una privada cubren lo que viaja. El acceso directo usa una sola privada, Servicios.
    const SUFFIXES = ["", "/editar", "/editar?vista=frecuencia"];
    const routes = ["/plan", "/plan/recurrentes", ...SUFFIXES.map((s) => `/plan/recurrentes/${ids.servicios}${s}`)];
    /** HTML y RSC de las rutas, en serie: qué filtra cada respuesta y su estado HTTP. */
    const sweep = async (page: Page, paths: string[]) => {
      const out: { label: string; path: string; status: number; body: string }[] = [];
      for (const path of paths) for (const rsc of [false, true]) {
        const response = await page.request.get(path, { headers: rsc ? { RSC: "1" } : {} });
        out.push({ label: `${path} ${rsc ? "RSC" : "HTML"}`, path, status: response.status(), body: await response.text() });
      }
      return out;
    };
    const notFound = r.notFound.title;

    // Sara en Yo: control positivo, el servidor sí trae sus privadas y la compartida.
    {
      const { context, page } = await signedContext(browser, baseURL!, pair.sara, "light", "me");
      for (const entry of await sweep(page, ["/plan/recurrentes"])) {
        expect(entry.status, entry.label).toBe(200);
        for (const name of ["Servicios públicos", "Salario", "Internet"]) expect(entry.body.includes(name), `Sara · Yo · ${entry.label} trae «${name}»`).toBe(true);
      }
      await context.close();
    }

    // Sara en Nosotros y Tomás en Yo y en Nosotros: ninguna privada de Sara en ninguna respuesta; el acceso directo al detalle,
    // a «Editar» y a «Cambiar frecuencia» de una privada da lo mismo que una inexistente.
    for (const [who, c] of [["sara", "us"], ["tomas", "me"], ["tomas", "us"]] as const) {
      const label = `${who} · ${c}`;
      const { context, page } = await signedContext(browser, baseURL!, pair[who], "light", c);
      const entries = await sweep(page, routes);
      const ghosts = await sweep(page, SUFFIXES.map((s) => `/plan/recurrentes/${missing}${s}`));
      // Una sola aserción por identidad: cada respuesta con su estado y lo que filtra.
      const found = entries.map((e) => ({ label: e.label, status: e.status, leaks: leaks(e.body, e.path) }));
      expect(found, `${label}: ninguna privada de Sara en HTML ni RSC`).toEqual(found.map((e) => ({ ...e, status: e.status === 404 ? 404 : 200, leaks: [] })));
      // Mismo estado HTTP que una inexistente, en HTML y en RSC.
      expect(entries.slice(-ghosts.length).map((e) => e.status), `${label}: mismo estado HTTP que una inexistente`).toEqual(ghosts.map((g) => g.status));
      // Control positivo: la compartida sí llega.
      expect(entries.find((e) => e.label === "/plan/recurrentes HTML")?.body, `${label}: la lista trae «Internet»`).toContain("Internet");

      // Igual que inexistente, pintado a 1440 (lista y detalle lado a lado): mismo texto y ninguna hoja.
      await page.setViewportSize({ width: 1440, height: 900 });
      for (const suffix of SUFFIXES) {
        await page.goto(`/plan/recurrentes/${missing}${suffix}`);
        await expect(page.getByRole("heading", { level: 1, name: notFound })).toBeVisible();
        const ghostText = await page.locator("main").innerText();
        const ghostDialogs = await page.getByRole("dialog").count();
        await page.goto(`/plan/recurrentes/${ids.servicios}${suffix}`);
        await expect(page.getByRole("heading", { level: 1, name: notFound })).toBeVisible();
        expect(await page.locator("main").innerText(), `${label} · ${suffix || "detalle"}: igual que una inexistente`).toBe(ghostText);
        expect(await page.getByRole("dialog").count(), `${label} · ${suffix || "detalle"}: sin hoja`).toBe(ghostDialogs);
      }
      expect(leaks(await page.locator("main").innerText()), `${label}: pintado`).toEqual([]);
      await context.close();
    }

    // Tarjeta de Plan de Tomás: la misma con y sin las reglas privadas de Sara, en Yo y en Nosotros.
    const after = await cards();
    for (const c of ["me", "us"] as const) {
      expect(after[c]!.html, `tarjeta de Plan de Tomás · ${c}: mismo marcado`).toBe(before[c]!.html);
      expect(after[c]!.text, `Plan de Tomás · ${c}: mismo texto`).toBe(before[c]!.text);
    }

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
