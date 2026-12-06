// 007 PR A2a · T077 (FR-081; SC-008). Accesibilidad de Recurrentes: la lista (Yo y Nosotros), crear y el detalle, con editar
// y cambiar frecuencia, en claro y en oscuro. WCAG AA con axe (también el contorno punteado de lo previsto, el importe
// secundario y el rótulo «Estimado»); texto al 200 % sin romper filas a 390; movimiento reducido (las hojas no animan más de
// un fundido); sin scroll horizontal a 360, 390, 430, 1024 y 1440. Como Planes, necesita una pareja con reglas sembradas por la
// función real, que el registro de una sola cuenta no siembra: va aquí, solo con A11Y_JOB=e2e, y cada título termina en
// «con sesión». El vacío, crear sin reglas y la regla no encontrada están en el registro (route-registry.ts, área recurrentes).
import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { moneyFromPesos } from "../../src/domain/money";
import { todayInBogota } from "../../src/domain/transactions";
import { copy } from "../../src/lib/copy/es";
import { archiveGoal, contributeToGoal, createGoal, getGoal } from "../../src/lib/db/goals";
import { reclassifyToShared, undoReclassifyToShared } from "../../src/lib/db/reclassify";
import { confirmExpenseOccurrence, createRecurringRule, occurrencesBetween } from "../../src/lib/db/recurrences";
import { voidSharedExpense } from "../../src/lib/db/shared-expenses";
import { voidTransaction } from "../../src/lib/db/transactions";
import { axe, largeText, overflow, signedContext } from "../support/a11y";
import { LONG_CONDITION, LONG_NAME, monthsAgo, seedRecurrences } from "../support/recurrences";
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

// 007 PR A2c · T077 (FR-081; SC-008): el ciclo de vida (07·11: pausar con la fecha hipotética, reanudar, finalizar y eliminar
// con EndPreview), la pausa de un aporte cuya meta dejó de estar activa (07·12, D7) y «Pagar con una meta» en el borrador de
// confirmar (07·8e). Claro y oscuro con axe; las hojas con movimiento reducido, texto al 200 % y sin scroll horizontal. Lecciones
// de A2b: ninguna acción se toma de una fila que cambie con la fecha (las del ciclo de vida son de la regla, no de una fila), y
// ningún escenario va dentro de un `if` que lo pueda saltar: cada regla se siembra en el estado que la prueba necesita.
if (JOB === "e2e") test.describe("Recurrentes · ciclo de vida, pausa por la meta y «Pagar con una meta» (PR A2c de la 007)", () => {
  const l = r.lifecycle;
  const o = r.occurrence;
  for (const colorScheme of THEMES) {
    test(`Recurrentes · axe de pausar, reanudar, finalizar, eliminar, la pausa por la meta y la meta del borrador · ${colorScheme} · con sesión`, async ({ browser, baseURL }, testInfo) => {
      test.slow();
      const label = (state: string) => `${colorScheme} · ${state}`;
      const pair = await seedCouple({ index: testInfo.parallelIndex });
      const ids = await seedRecurrences(pair);
      const today = todayInBogota();
      // Una meta personal con fondos (07·8e) y otra que se archiva con un aporte programado activo: la pausa derivada (07·12).
      const bike = await createGoal(pair.sara.client, { idempotencyKey: randomUUID(), context: "me", name: "Bicicleta de ruta", goalType: "other", target: moneyFromPesos(3000000n), targetMonth: null });
      await contributeToGoal(pair.sara.client, { idempotencyKey: randomUUID(), goalId: bike.id, amount: moneyFromPesos(1050000n), entryDate: today, fundingMode: "reserved" });
      const trip = await createGoal(pair.sara.client, { idempotencyKey: randomUUID(), context: "me", name: "Viaje a la costa", goalType: "travel", target: moneyFromPesos(2000000n), targetMonth: null });
      const aporte = (await createRecurringRule(pair.sara.client, { idempotencyKey: randomUUID(), kind: "goal_contribution", context: "me", goalId: trip.id, unit: "month",
        interval: 1, startDate: monthsAgo(1, 1), day: { ref_day: 1 }, endDate: null, occurrenceCount: null,
        version: { name: "Aporte al viaje", amount_kind: "fixed", amount_minor: "15000000", funding_mode: "reserved" } })).rule_id;
      const tripNow = await getGoal(pair.sara.client, trip.id);
      await archiveGoal(pair.sara.client, { idempotencyKey: randomUUID(), goalId: trip.id, expectedVersion: tripNow!.version });

      const me = await signedContext(browser, baseURL!, pair.sara, colorScheme, "me");
      const page = me.page;
      const life = page.getByRole("group", { name: l.label });

      // La cuota (N = 24, activa): pausar con la fecha hipotética y lo que se consumiría (07·11b).
      await page.goto(`/plan/recurrentes/${ids.cuota}`);
      await expect(page.getByRole("heading", { level: 1, name: LONG_NAME })).toBeVisible();
      await axe(page, label("detalle con el ciclo de vida"));
      await life.getByRole("button", { name: l.pause }).click();
      const pause = page.getByRole("dialog", { name: l.pauseTitle(LONG_NAME) });
      await expect(pause.getByLabel(l.resumeOn)).toBeVisible();
      await reducedMotion(page, label("pausar"));
      await axe(page, label("pausar con fecha hipotética"));
      await noHorizontalScroll(page, label("pausar con fecha hipotética"));
      await largeText(page, label("pausar con fecha hipotética"));
      await page.keyboard.press("Escape");

      // Finalizar: EndPreview con lo que se cancela (la lista exacta de recurring_end_preview).
      await life.getByRole("button", { name: l.end }).click();
      const end = page.getByRole("dialog", { name: l.endTitle(LONG_NAME) });
      await expect(end.getByRole("region", { name: l.cancels })).toBeVisible();
      await axe(page, label("finalizar · EndPreview"));
      await noHorizontalScroll(page, label("finalizar · EndPreview"));
      await largeText(page, label("finalizar · EndPreview"));
      await page.keyboard.press("Escape");

      // Eliminar sin historia (Servicios públicos recién sembrada: nada confirmado, vinculado ni omitido, sea cual sea la fecha
      // del CI): 07·11 la borra sin lista; sus por confirmar desaparecen con ella. Gate de #157: la prueba esperaba la lista de
      // EndPreview, que solo aparece con historia (se archiva); ese caso lo cubre lifecycle.test.tsx.
      await page.goto(`/plan/recurrentes/${ids.servicios}`);
      await expect(page.getByRole("heading", { level: 1, name: "Servicios públicos" })).toBeVisible();
      await life.getByRole("button", { name: l.remove }).click();
      const remove = page.getByRole("dialog", { name: l.removeTitle("Servicios públicos") });
      await expect(remove.getByText(l.withoutHistory)).toBeVisible();
      await expect(remove.getByText(l.disappear)).toBeVisible();
      await expect(remove.getByRole("region", { name: l.cancels })).toHaveCount(0);
      await expect(remove.getByRole("button", { name: l.remove })).toBeVisible();
      await axe(page, label("eliminar sin historia"));
      await page.keyboard.press("Escape");

      // Pausar de verdad el Arriendo (sin fin) y abrir Reanudar.
      await page.goto(`/plan/recurrentes/${ids.arriendo}`);
      await expect(page.getByRole("heading", { level: 1, name: "Arriendo" })).toBeVisible();
      await life.getByRole("button", { name: l.pause }).click();
      await page.getByRole("dialog", { name: l.pauseTitle("Arriendo") }).getByRole("button", { name: l.pause }).click();
      await expect(page.getByRole("status").filter({ hasText: l.done.pause })).toBeVisible();
      await life.getByRole("button", { name: l.resume }).click();
      await expect(page.getByRole("dialog", { name: l.resumeTitle("Arriendo") })).toBeVisible();
      await axe(page, label("reanudar"));
      await largeText(page, label("reanudar"));
      await page.keyboard.press("Escape");

      // 07·12 (pausa): la meta del aporte se archivó; el aviso dice por qué y Reanudar no se ofrece.
      await page.goto(`/plan/recurrentes/${aporte}`);
      await expect(page.getByRole("heading", { level: 1, name: "Aporte al viaje" })).toBeVisible();
      await expect(page.getByText(l.goalResumeNote)).toBeVisible();
      await expect(life.getByRole("button", { name: l.resume })).toHaveCount(0);
      await axe(page, label("aporte en pausa por la meta"));
      await noHorizontalScroll(page, label("aporte en pausa por la meta"));

      // 07·8e: «Pagar con una meta» en el borrador de un gasto con rango (sin toque único). Si hay sugerencias (07·8a), se
      // descartan: el borrador llega igual por los dos caminos.
      await page.goto(`/plan/recurrentes/${ids.servicios}`);
      await page.getByRole("listitem").filter({ has: page.getByText(r.occurrenceState.pending, { exact: true }) }).first()
        .getByRole("button", { name: new RegExp(`^${o.actions.confirm} · `) }).click();
      const confirm = page.getByRole("dialog", { name: o.confirm.title });
      const amount = confirm.getByLabel(o.confirm.amount);
      const notThis = confirm.getByRole("button", { name: o.confirm.notThis });
      await expect(amount.or(notThis)).toBeVisible();
      if (await notThis.isVisible()) await notThis.click();
      await amount.fill("200000");
      await confirm.getByRole("button", { name: o.confirm.payWithGoal }).click();
      await confirm.getByRole("radio", { name: new RegExp("^Bicicleta de ruta") }).click();
      await expect(confirm.getByLabel(copy.goalExpense.ledger.usage)).toBeVisible();
      await axe(page, label("confirmar · pagar con una meta"));
      await noHorizontalScroll(page, label("confirmar · pagar con una meta"));
      await largeText(page, label("confirmar · pagar con una meta"));
      await confirm.getByRole("button", { name: o.confirm.goalBack }).click();
      await expect(confirm.getByText(o.confirm.goalLine("Bicicleta de ruta", "$200.000"))).toBeVisible();
      await axe(page, label("confirmar · borrador con meta"));
      await me.context.close();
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

// T079 · F155-4 (ronda 1 de GPT sobre e73b0ae). Los fundadores decidieron el 6 de diciembre de 2026 acreditar con una corrida
// dirigida en juntia-dev («Corrida en juntia-dev») lo que faltaba de T079: 1) Tomás con y sin las recurrencias privadas de Sara;
// 2) el Deshacer real en gasto, ingreso y aporte, con sus fallos honestos (vencido, segundo Deshacer, de otra persona; research
// R9); 3) el recorrido de F155-3 con Mover a Pareja y su Deshacer. Solo corre con `npm run e2e:dev` (JUNTIA_TEST_TARGET=dev):
// no es evidencia de CI ni suma tiempo al gate. Las capturas, a 390 y 1440, quedan en la salida de cada prueba.
const DEV = process.env.JUNTIA_TEST_TARGET === "dev";
if (JOB === "e2e" && DEV) test.describe("Recurrentes · T079 en juntia-dev (F155-4)", () => {
  const o = r.occurrence;
  const t = r.activityLink;
  const fromRule = t.from; // FR-010 vigila las llamadas a `.from(`.
  const esc = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pendingRows = (page: Page) => page.getByRole("listitem").filter({ has: page.getByText(r.occurrenceState.pending, { exact: true }) });
  const rowButton = (page: Page, verb: string) => pendingRows(page).first().getByRole("button", { name: new RegExp(`^${verb} · `) });
  const undoButtons = (page: Page) => page.getByRole("status").getByRole("button", { name: copy.annotate.undo });
  const shot = async (page: Page, name: string, testInfo: { outputPath: (n: string) => string }) => {
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.screenshot({ path: testInfo.outputPath(`${name}--${width}.png`), fullPage: true });
    }
    await page.setViewportSize({ width: 390, height: 900 });
  };

  /** Confirma la primera «Por confirmar» de la regla desde su detalle, como la persona: toque único o, si hay sugerencias, por borrador. */
  async function confirmFromDetail(page: Page, ruleId: string, name: string, kind: "expense" | "income" | "goal_contribution") {
    await page.goto(`/plan/recurrentes/${ruleId}`);
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
    const before = await pendingRows(page).count();
    expect(before, `${name}: hay instancias por confirmar`).toBeGreaterThan(0);
    await rowButton(page, o.actions.confirm).click();
    const sheet = page.getByRole("dialog", { name: o.confirm.title });
    const tap = sheet.getByRole("button", { name: new RegExp(`^${esc(o.confirm.oneTap[kind](""))}`) });
    const notThis = sheet.getByRole("button", { name: o.confirm.notThis });
    await expect(tap.or(notThis)).toBeVisible();
    if (await notThis.isVisible()) {
      await notThis.click();
      await sheet.getByRole("button", { name: o.confirm.save }).click();
    } else await tap.click();
    await expect(page.getByRole("status").filter({ hasText: `${name} confirmado` })).toBeVisible();
    // Con el puntero encima, el aviso se detiene (toast.tsx): la recarga de juntia-dev no se come los 6 s antes de deshacer.
    await undoButtons(page).first().hover();
    await expect(pendingRows(page)).toHaveCount(before - 1);
    return before;
  }

  test("1) Tomás ve lo mismo con y sin las recurrencias privadas de Sara, sin nada privado · con sesión", async ({ browser, baseURL }, testInfo) => {
    test.setTimeout(300_000);
    const pair = await seedCouple({ index: testInfo.parallelIndex });
    const { internet } = await seedRecurrences(pair, { private: false });
    const today = todayInBogota();
    // Sara confirma una instancia de Internet (compartida): Tomás ve su detalle y el enlace de Actividad.
    const pending = (await occurrencesBetween(pair.sara.client, { from: null, to: today, context: "us", ruleId: internet })).find((x) => x.state === "pending");
    expect(pending, "Internet tiene una por confirmar").toBeTruthy();
    const confirmed = await confirmExpenseOccurrence(pair.sara.client, { idempotencyKey: randomUUID(), ruleId: internet, position: pending!.position,
      plannedDate: pending!.planned_date, versionNo: pending!.version_no, effectiveDate: today, draft: {} });
    const sharedTx = confirmed.movement.kind === "transaction" ? confirmed.movement.transaction_id : "";
    const views = [["me", "/plan/recurrentes"], ["us", "/plan/recurrentes"], ["us", `/plan/recurrentes/${internet}`], ["us", `/actividad/${sharedTx}`]] as const;
    let privateIds: string[] = [];
    const PRIVATE = () => ["Servicios públicos", LONG_NAME, "Arriendo del local", "Salario", "$1.800.000", "$3.100.000", "$2.000.000", ...privateIds];

    const look = async (stage: "sin" | "con") => {
      const seen: Record<string, { text: string; leaks: string[] }> = {};
      for (const c of ["me", "us"] as const) {
        const { context, page } = await signedContext(browser, baseURL!, pair.tomas, "light", c);
        for (const [vc, path] of views) {
          if (vc !== c) continue;
          await page.goto(path, { waitUntil: "networkidle" });
          await expect(page.locator("main")).toBeVisible();
          const text = await page.locator("main").innerText();
          const bodies = await Promise.all([false, true].map(async (rsc) => (await page.request.get(path, { headers: rsc ? { RSC: "1" } : {} })).text()));
          seen[`${c} ${path}`] = { text, leaks: PRIVATE().filter((needle) => text.includes(needle) || bodies.some((b) => b.includes(needle))) };
          await shot(page, `t079-1-tomas-${stage}-privadas--${c}-${path.split("/").filter(Boolean).slice(0, 2).join("-")}${path.includes(internet) ? "-detalle" : ""}`, testInfo);
        }
        await context.close();
      }
      return seen;
    };

    const before = await look("sin");
    const ids = await seedRecurrences(pair, { shared: false });
    privateIds = [ids.arriendo, ids.servicios, ids.cuota, ids.local, ids.salario];
    // Control positivo: Sara sí ve sus privadas en Yo.
    {
      const { context, page } = await signedContext(browser, baseURL!, pair.sara, "light", "me");
      await page.goto("/plan/recurrentes");
      await expect(page.getByRole("link", { name: /Salario/ }).filter({ visible: true }).first()).toBeVisible();
      await context.close();
    }
    const after = await look("con");
    for (const key of Object.keys(before)) {
      console.log(`T079-1 · Tomás · ${key}: filtra ${JSON.stringify(after[key]!.leaks)}; mismo texto: ${after[key]!.text === before[key]!.text}`);
      expect.soft(after[key]!.leaks, `Tomás · ${key}: nada privado de Sara en el pintado, el HTML ni el RSC`).toEqual([]);
      expect.soft(after[key]!.text, `Tomás · ${key}: el mismo texto con y sin las privadas de Sara`).toBe(before[key]!.text);
    }
    expect.soft(before[`us /actividad/${sharedTx}`]!.text, "Tomás ve el enlace de Actividad a Internet").toContain(fromRule("Internet", "").trimEnd());
  });

  test("2) el Deshacer real en gasto, ingreso y aporte, con sus fallos honestos · con sesión", async ({ browser, baseURL }, testInfo) => {
    test.setTimeout(300_000);
    const pair = await seedCouple({ index: testInfo.parallelIndex });
    const ids = await seedRecurrences(pair);
    const goal = await createGoal(pair.sara.client, { idempotencyKey: randomUUID(), context: "me", name: "Bicicleta de ruta", goalType: "other", target: moneyFromPesos(3000000n), targetMonth: null });
    const aporte = (await createRecurringRule(pair.sara.client, { idempotencyKey: randomUUID(), kind: "goal_contribution", context: "me", goalId: goal.id, unit: "month",
      interval: 1, startDate: monthsAgo(1, 1), day: { ref_day: 1 }, endDate: null, occurrenceCount: null,
      version: { name: "Aporte a la bicicleta", amount_kind: "fixed", amount_minor: "15000000", funding_mode: "reserved" } })).rule_id;
    const me = await signedContext(browser, baseURL!, pair.sara, "light", "me");
    const page = me.page;
    const done = () => page.getByRole("status").filter({ hasText: o.confirm.undone });

    // Gasto: Deshacer real; la instancia vuelve a «Por confirmar». Segundo Deshacer: el aviso ya no lo ofrece.
    let before = await confirmFromDetail(page, ids.arriendo, "Arriendo", "expense");
    await undoButtons(page).first().click();
    await expect(done()).toBeVisible();
    await expect(pendingRows(page)).toHaveCount(before);
    await expect(undoButtons(page), "gasto: tras deshacer no hay un segundo Deshacer").toHaveCount(0);
    await shot(page, "t079-2-gasto-deshecho", testInfo);
    console.log("T079-2 · gasto: Deshacer real y sin segundo Deshacer");

    // Ingreso: Deshacer real; después, uno que vence (más de 6 s): el aviso se va, la instancia sigue confirmada, también al recargar.
    before = await confirmFromDetail(page, ids.salario, "Salario", "income");
    await undoButtons(page).first().click();
    await expect(done()).toBeVisible();
    await expect(pendingRows(page)).toHaveCount(before);
    await shot(page, "t079-2-ingreso-deshecho", testInfo);
    before = await confirmFromDetail(page, ids.salario, "Salario", "income");
    await page.mouse.move(0, 0);
    await expect(undoButtons(page), "ingreso: vencidos los 6 s, ya no hay Deshacer").toHaveCount(0, { timeout: 12_000 });
    await page.reload();
    await expect(pendingRows(page), "ingreso: vencido el Deshacer, la confirmación sigue (no se convierte en eliminar)").toHaveCount(before - 1);
    await shot(page, "t079-2-ingreso-vencido", testInfo);
    console.log("T079-2 · ingreso: Deshacer real y Deshacer vencido");

    // Aporte: Deshacer real con void_goal_entry.
    before = await confirmFromDetail(page, aporte, "Aporte a la bicicleta", "goal_contribution");
    await undoButtons(page).first().click();
    await expect(done()).toBeVisible();
    await expect(pendingRows(page)).toHaveCount(before);
    await shot(page, "t079-2-aporte-deshecho", testInfo);
    console.log("T079-2 · aporte: Deshacer real");
    await me.context.close();

    // Deshacer de otra persona (Nosotros): Sara confirma Internet; con el aviso detenido (puntero encima), Tomás anula el gasto
    // compartido; el Deshacer de Sara falla con «Ya no se puede deshacer» y la pantalla se recarga. Tomás nunca ve ese Deshacer.
    const us = await signedContext(browser, baseURL!, pair.sara, "light", "us");
    before = await confirmFromDetail(us.page, ids.internet, "Internet", "expense");
    const undo = undoButtons(us.page).first();
    await undo.hover();
    const tomas = await signedContext(browser, baseURL!, pair.tomas, "light", "us");
    await tomas.page.goto(`/plan/recurrentes/${ids.internet}`);
    await expect(tomas.page.getByRole("heading", { level: 1, name: "Internet" })).toBeVisible();
    await expect(undoButtons(tomas.page), "Tomás no ve el Deshacer de Sara").toHaveCount(0);
    const confirmedNow = (await occurrencesBetween(pair.tomas.client, { from: null, to: todayInBogota(), context: "us", ruleId: ids.internet }))
      .filter((x) => x.state === "confirmed" && x.effective_transaction_id);
    expect(confirmedNow, "Tomás ve la instancia confirmada").toHaveLength(1);
    await voidSharedExpense(pair.tomas.client, { idempotencyKey: randomUUID(), transactionId: confirmedNow[0]!.effective_transaction_id!, expectedVersion: 1, reason: "delete" });
    await undo.click();
    await expect(us.page.getByText(o.confirm.undoUnavailable).filter({ visible: true }).first()).toBeVisible();
    await expect(pendingRows(us.page), "anulado por Tomás, la instancia vuelve a «Por confirmar» al recargar").toHaveCount(before);
    await shot(us.page, "t079-2-deshacer-de-otra-persona", testInfo);
    console.log("T079-2 · Nosotros: Deshacer tras la anulación de la otra persona → «Ya no se puede deshacer»");
    await tomas.context.close();
    await us.context.close();
  });

  test("3) F155-3: Mover a Pareja y su Deshacer, con el enlace en cada nodo de la cadena · con sesión", async ({ browser, baseURL }, testInfo) => {
    test.setTimeout(240_000);
    const pair = await seedCouple({ index: testInfo.parallelIndex });
    const ids = await seedRecurrences(pair);
    const today = todayInBogota();
    const pendingOf = async () => (await occurrencesBetween(pair.sara.client, { from: null, to: today, context: "me", ruleId: ids.arriendo })).filter((x) => x.state === "pending");
    const target = (await pendingOf())[0]!;
    const confirmed = await confirmExpenseOccurrence(pair.sara.client, { idempotencyKey: randomUUID(), ruleId: ids.arriendo, position: target.position,
      plannedDate: target.planned_date, versionNo: target.version_no, effectiveDate: today, draft: {} });
    if (confirmed.movement.kind !== "transaction") throw new Error("se esperaba un gasto");
    const original = confirmed.movement;
    const half = moneyFromPesos(900000n);
    const moved = await reclassifyToShared(pair.sara.client, { idempotencyKey: randomUUID(), transactionId: original.transaction_id, expectedVersion: original.version,
      splitMode: "equal", splitPercents: null, allocations: [{ userId: pair.sara.id, amount: half }, { userId: pair.tomas.id, amount: half }] });

    // Movido: en el compartido, Sara ve su tarjeta privada; Tomás, el gasto sin rastro de la regla.
    const saraUs = await signedContext(browser, baseURL!, pair.sara, "light", "us");
    await saraUs.page.goto(`/actividad/${moved.shared.id}`);
    await expect(saraUs.page.getByText(t.privateTitle("Arriendo")).filter({ visible: true }).first()).toBeVisible();
    await saraUs.page.screenshot({ path: testInfo.outputPath("t079-3-movido-sara--390.png"), fullPage: true });
    await saraUs.context.close();
    const tomas = await signedContext(browser, baseURL!, pair.tomas, "light", "us");
    await tomas.page.goto(`/actividad/${moved.shared.id}`, { waitUntil: "networkidle" });
    const tomasHtml = await (await tomas.page.request.get(`/actividad/${moved.shared.id}`)).text();
    expect.soft(await tomas.page.locator("main").innerText(), "Tomás: sin la tarjeta privada").not.toContain(t.privateBody);
    expect.soft(tomasHtml.includes(ids.arriendo), "Tomás: el HTML no trae la regla privada").toBe(false);
    await tomas.page.screenshot({ path: testInfo.outputPath("t079-3-movido-tomas--390.png"), fullPage: true });
    await tomas.context.close();

    // Deshecho Mover a Pareja (dentro de sus 60 s): el privado restaurado es otro movimiento y se enlaza como un vínculo propio.
    const restored = await undoReclassifyToShared(pair.sara.client, { idempotencyKey: randomUUID(), sharedTransactionId: moved.shared.id, expectedVersion: 1 });
    expect(restored.restored_private_id, "el privado restaurado tiene otro id (F155-3)").not.toBe(original.transaction_id);
    console.log(`T079-3 · original ${original.transaction_id.slice(0, 8)} → compartido ${moved.shared.id.slice(0, 8)} → restaurado ${restored.restored_private_id.slice(0, 8)}`);
    const saraMe = await signedContext(browser, baseURL!, pair.sara, "light", "me");
    await saraMe.page.goto(`/actividad/${restored.restored_private_id}`);
    await expect(saraMe.page.getByRole("link", { name: new RegExp(`^${fromRule("Arriendo", "")}`) }).filter({ visible: true }).first()).toBeVisible();
    await expect(saraMe.page.getByText(t.privateBody)).toHaveCount(0);
    await shot(saraMe.page, "t079-3-restaurado-sara", testInfo);

    // Anulado el restaurado: la instancia vuelve a «Por confirmar».
    await voidTransaction(pair.sara.client, { idempotencyKey: randomUUID(), transactionId: restored.restored_private_id, expectedVersion: 1, reason: "delete" });
    expect((await pendingOf()).some((x) => x.position === target.position), "anulado el restaurado, la instancia vuelve a por confirmar").toBe(true);
    await saraMe.page.goto(`/plan/recurrentes/${ids.arriendo}`);
    await expect(saraMe.page.getByRole("heading", { level: 1, name: "Arriendo" })).toBeVisible();
    await saraMe.page.screenshot({ path: testInfo.outputPath("t079-3-anulado-sara--390.png"), fullPage: true });
    console.log("T079-3 · confirmado → movido (tarjeta solo para Sara) → deshecho (enlace normal en el restaurado) → anulado (por confirmar)");
    await saraMe.context.close();
  });
});
