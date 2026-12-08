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
import { monthTitle } from "../../src/lib/format";
import { archiveGoal, completeGoal, contributeToGoal, createGoal, getGoal } from "../../src/lib/db/goals";
import { reclassifyToShared, undoReclassifyToShared } from "../../src/lib/db/reclassify";
import { confirmExpenseOccurrence, createRecurringRule, occurrencesBetween, pauseRecurringRule, recurringRuleDetail, resumeRecurringRule, skipOccurrence } from "../../src/lib/db/recurrences";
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

// 007 PR B1 · T092 (FR-081; SC-008; F142-8): «Por confirmar» en Yo y en Nosotros, su entrada en la lista y el módulo de Inicio,
// en claro y en oscuro: axe, sin scroll horizontal a 360–1440 y texto al 200 % sin cortar fechas ni nombres. Las reglas sembradas
// empiezan meses atrás, así que hay instancias por confirmar en los dos contextos. «Todo confirmado» (sin reglas) va en el
// registro (route-registry.ts).
if (JOB === "e2e") test.describe("Recurrentes · «Por confirmar» y el módulo de Inicio (PR B1 de la 007)", () => {
  const p = r.pending;
  for (const colorScheme of THEMES) {
    test(`Recurrentes · axe de «Por confirmar», su entrada y el módulo de Inicio · ${colorScheme} · con sesión`, async ({ browser, baseURL }, testInfo) => {
      test.slow();
      const label = (state: string) => `${colorScheme} · ${state}`;
      const pair = await seedCouple({ index: testInfo.parallelIndex });
      await seedRecurrences(pair);

      const me = await signedContext(browser, baseURL!, pair.sara, colorScheme, "me");
      const page = me.page;
      await page.goto("/");
      const homeModule = page.getByRole("region", { name: r.home.label });
      await expect(homeModule).toBeVisible();
      await axe(page, label("Inicio con el módulo «Por confirmar» en Yo"));
      await noHorizontalScroll(page, label("Inicio con el módulo en Yo"));
      await largeText(page, label("Inicio con el módulo en Yo"));

      await page.goto("/plan/recurrentes");
      // La entrada lleva el recuento del contexto («N por confirmar», p.entry), no el título.
      await expect(page.getByRole("link", { name: /^\d+ por confirmar$/ }).first()).toBeVisible();
      await axe(page, label("lista con la entrada a «Por confirmar»"));

      await page.goto("/plan/recurrentes/por-confirmar");
      await expect(page.getByRole("heading", { level: 1, name: p.title })).toBeVisible();
      await expect(page.getByTestId("pending-name").first()).toBeVisible();
      await axe(page, label("«Por confirmar» en Yo"));
      await noHorizontalScroll(page, label("«Por confirmar» en Yo"));
      await largeText(page, label("«Por confirmar» en Yo"));
      await me.context.close();

      const us = await signedContext(browser, baseURL!, pair.sara, colorScheme, "us");
      await us.page.goto("/plan/recurrentes/por-confirmar");
      await expect(us.page.getByRole("heading", { level: 1, name: p.title })).toBeVisible();
      await axe(us.page, label("«Por confirmar» en Nosotros"));
      await noHorizontalScroll(us.page, label("«Por confirmar» en Nosotros"));
      await largeText(us.page, label("«Por confirmar» en Nosotros"));
      await us.page.goto("/");
      await expect(us.page.getByRole("region", { name: r.home.label })).toBeVisible();
      await axe(us.page, label("Inicio con el módulo en Nosotros"));
      await largeText(us.page, label("Inicio con el módulo en Nosotros"));
      await us.context.close();
    });
  }
});

// 007 PR B2 · T092 (FR-081; SC-008): el calendario (07·6) en Yo y en Nosotros, en claro y en oscuro: axe a 390 (lista con las
// acciones bajo la fila elegida) y a 1440 (lista ancha con el panel), sin scroll horizontal a 360–1440 y texto al 200 % sin cortar
// fechas, nombres ni el total b2. Las reglas sembradas tienen instancias en el mes en curso, así que el primer mes nunca está vacío.
const CALENDAR = "/plan/recurrentes?vista=calendario";
if (JOB === "e2e") test.describe("Recurrentes · el calendario y su total (PR B2 de la 007)", () => {
  const c = r.calendar;
  for (const colorScheme of THEMES) {
    test(`Recurrentes · axe del calendario en Yo y en Nosotros · ${colorScheme} · con sesión`, async ({ browser, baseURL }, testInfo) => {
      test.slow();
      const label = (state: string) => `${colorScheme} · ${state}`;
      const pair = await seedCouple({ index: testInfo.parallelIndex });
      await seedRecurrences(pair);
      const month = monthTitle(todayInBogota().slice(0, 7));
      for (const view of ["me", "us"] as const) {
        const { page, context } = await signedContext(browser, baseURL!, pair.sara, colorScheme, view);
        const name = view === "me" ? "Yo" : "Nosotros";
        await page.goto("/plan/recurrentes");
        await page.getByRole("navigation", { name: r.segment.label }).getByRole("link", { name: r.segment.calendar }).click();
        await expect(page.getByRole("region", { name: month })).toBeVisible();
        await axe(page, label(`calendario en ${name} · 390`));
        await page.setViewportSize({ width: 1440, height: 900 });
        await expect(page.getByRole("region", { name: c.selected })).toBeVisible();
        await axe(page, label(`calendario en ${name} · 1440 con el panel`));
        await page.setViewportSize({ width: 390, height: 900 });
        await noHorizontalScroll(page, label(`calendario en ${name}`));
        await largeText(page, label(`calendario en ${name}`));
        await context.close();
      }
    });
  }
});

// «Cierre de A2» (tasks.md): CLS = 0 con el esqueleto de las pantallas de Recurrentes, que A2b dejó para el PR B (T092 y T117).
// B1 cubre las que existen: la lista, el detalle, «Por confirmar» e Inicio con el módulo; B2 (T092) suma el calendario, con su
// carga y el paso lista → calendario por el segmentado (la carga es la de loading.tsx, con el segmentado ya en su sitio). Umbral
// existente: CLS = 0 (maestro §15.7; SC-008). Laboratorio como el de Planes (home-plan.a11y.ts, F136-9): `layout-shift` sin
// las de entrada reciente, desde la carga hasta 1,5 s después de las fuentes. En la navegación lista → «Por confirmar» la
// respuesta se retiene hasta ver el esqueleto (loading.tsx), así que se mide de verdad el paso del esqueleto al contenido.
const CLS_OBSERVER = () => {
  const w = window as unknown as { __cls: number };
  w.__cls = 0;
  new PerformanceObserver((list) => { for (const entry of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) if (!entry.hadRecentInput) w.__cls += entry.value; }).observe({ type: "layout-shift", buffered: true });
};
const takeCls = (page: Page) => page.evaluate(async () => {
  // Ventana de medición en la página (no una espera de sincronización): las fuentes cargadas y 1,5 s de observación.
  await document.fonts.ready;
  await new Promise((resolve) => window.setTimeout(resolve, 1500));
  const w = window as unknown as { __cls: number };
  const value = w.__cls;
  w.__cls = 0;
  return value;
});

if (JOB === "e2e") test.describe("Recurrentes · CLS = 0 con el esqueleto (cierre de A2; PR B1 de la 007)", () => {
  test("CLS = 0 en la lista, el detalle, «Por confirmar», el calendario e Inicio, y en el paso del esqueleto al contenido · con sesión", async ({ browser, baseURL }, testInfo) => {
    test.slow();
    const pair = await seedCouple({ index: testInfo.parallelIndex });
    const ids = await seedRecurrences(pair);
    const me = await signedContext(browser, baseURL!, pair.sara, "light", "me");
    await me.context.addInitScript(CLS_OBSERVER);
    const page = me.page;
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const results: { paso: string; cls: number }[] = [];
    const PENDING = "/plan/recurrentes/por-confirmar";
    for (const size of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
      await page.setViewportSize(size);
      const at = `${size.width}×${size.height}`;
      await page.goto("/");
      await expect(page.getByRole("region", { name: r.home.label })).toBeVisible();
      results.push({ paso: `Inicio con el módulo · carga · ${at}`, cls: await takeCls(page) });

      await page.goto("/plan/recurrentes");
      await expect(page.getByRole("heading", { name: r.list.sections.expense })).toBeVisible();
      results.push({ paso: `lista · carga · ${at}`, cls: await takeCls(page) });

      let release!: () => void;
      const held = new Promise<void>((resolve) => { release = resolve; });
      await page.route((url) => url.pathname === PENDING, async (route) => { await held; await route.continue(); });
      // La entrada lleva el recuento («N por confirmar»): hay instancias sembradas, así que nunca es «Por confirmar» a secas.
      await page.getByRole("link", { name: /^\d+ por confirmar$/ }).first().click();
      // Los bloques aparecen pasados 300 ms (SkeletonGroup): se espera a verlos, no solo al contenedor.
      await expect(page.locator('[data-skeleton-of="recurrentes"][data-skeleton-visible]')).toBeAttached();
      release();
      await expect(page.getByTestId("pending-name").first()).toBeVisible();
      await page.unroute((url) => url.pathname === PENDING);
      results.push({ paso: `lista → «Por confirmar», esqueleto → contenido · ${at}`, cls: await takeCls(page) });

      await page.goto(PENDING);
      await expect(page.getByTestId("pending-name").first()).toBeVisible();
      results.push({ paso: `«Por confirmar» · carga · ${at}`, cls: await takeCls(page) });

      await page.goto(`/plan/recurrentes/${ids.arriendo}`);
      await expect(page.getByRole("heading", { level: 1, name: "Arriendo" })).toBeVisible();
      results.push({ paso: `detalle · carga · ${at}`, cls: await takeCls(page) });

      // 007 PR B2 (T092): lista → calendario por el segmentado, con la respuesta retenida hasta ver el esqueleto; y su carga.
      const month = monthTitle(todayInBogota().slice(0, 7));
      const isCalendar = (url: URL) => url.pathname === "/plan/recurrentes" && url.searchParams.get("vista") === "calendario";
      await page.goto("/plan/recurrentes");
      await expect(page.getByRole("heading", { name: r.list.sections.expense })).toBeVisible();
      let releaseCalendar!: () => void;
      const heldCalendar = new Promise<void>((resolve) => { releaseCalendar = resolve; });
      await page.route(isCalendar, async (route) => { await heldCalendar; await route.continue(); });
      await takeCls(page);
      await page.getByRole("navigation", { name: r.segment.label }).getByRole("link", { name: r.segment.calendar }).click();
      await expect(page.locator("[data-skeleton-of][data-skeleton-visible]")).toBeAttached();
      releaseCalendar();
      await expect(page.getByRole("region", { name: month })).toBeVisible();
      await page.unroute(isCalendar);
      results.push({ paso: `lista → calendario, esqueleto → contenido · ${at}`, cls: await takeCls(page) });

      await page.goto(CALENDAR);
      await expect(page.getByRole("region", { name: month })).toBeVisible();
      results.push({ paso: `calendario · carga · ${at}`, cls: await takeCls(page) });
    }
    console.table(results);
    await testInfo.attach("recurrentes-cls.json", { body: JSON.stringify(results, null, 2), contentType: "application/json" });
    for (const { paso, cls } of results) expect.soft(cls, `${paso}: CLS = 0`).toBe(0);
    await me.context.close();
  });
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
    // F161-3 (revisión de #161; T095, F142-14, D-6): el calendario (07·6) y «Por confirmar» (07·7) de Tomás, pintados: con su total
    // b2, sus ausencias y el recuento de la pareja, el texto tiene que ser el mismo con y sin las privadas de Sara.
    const CALENDAR = "/plan/recurrentes?vista=calendario";
    const PENDING = "/plan/recurrentes/por-confirmar";
    const painted = async (page: Page, path: string) => {
      await page.goto(path, { waitUntil: "networkidle" });
      await expect(page.locator("main")).toBeVisible();
      await expect(page.locator("[data-skeleton-of]")).toHaveCount(0);
      return page.locator("main").innerText();
    };
    const cards = async () => {
      const out: Partial<Record<"me" | "us", { html: string; text: string; calendar: string; pending: string }>> = {};
      for (const c of ["me", "us"] as const) {
        const tomas = await signedContext(browser, baseURL!, pair.tomas, "light", c);
        out[c] = { ...(await card(tomas.page)), calendar: await painted(tomas.page, CALENDAR), pending: await painted(tomas.page, PENDING) };
        await tomas.context.close();
      }
      return out;
    };
    // Primero la compartida (Internet), que Tomás sí ve: con B1 la tarjeta de /plan lleva su recuento por confirmar («1 de la
    // pareja»), así que tiene que estar en las dos tomas. Lo único que cambia entre «antes» y «después» son las privadas de
    // Sara, como en T079 de A2b (#160: la toma de antes, sin la compartida, daba una línea de diferencia que no era una fuga).
    const { internet } = await seedRecurrences(pair, { private: false });
    const before = await cards();

    const ids = { ...(await seedRecurrences(pair, { shared: false })), internet };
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
    // F161-3: el calendario, «Por confirmar» e Inicio (el módulo de 07·7) entran en el barrido de HTML y RSC, antes de las rutas
    // de la privada (que van al final: se comparan con las de una inexistente).
    const routes = ["/plan", "/plan/recurrentes", CALENDAR, PENDING, "/", ...SUFFIXES.map((s) => `/plan/recurrentes/${ids.servicios}${s}`)];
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

    // Tarjeta de Plan, calendario y «Por confirmar» de Tomás: los mismos con y sin las reglas privadas de Sara, en Yo y en Nosotros.
    const after = await cards();
    for (const c of ["me", "us"] as const) {
      expect(after[c]!.html, `tarjeta de Plan de Tomás · ${c}: mismo marcado`).toBe(before[c]!.html);
      expect(after[c]!.text, `Plan de Tomás · ${c}: mismo texto`).toBe(before[c]!.text);
      expect(after[c]!.calendar, `calendario de Tomás · ${c}: mismo texto, con su total y sus recuentos`).toBe(before[c]!.calendar);
      expect(after[c]!.pending, `«Por confirmar» de Tomás · ${c}: mismo texto`).toBe(before[c]!.pending);
      expect(leaks(after[c]!.calendar + after[c]!.pending), `calendario y «Por confirmar» de Tomás · ${c}: pintado`).toEqual([]);
    }
    // Control positivo (D-6): en Nosotros, el calendario de Tomás trae la compartida y su total b2; en Yo, sin programaciones
    // propias, la ausencia dicha como ausencia y la compartida solo como recuento aparte.
    expect(after.us!.calendar, "calendario de Tomás · Nosotros: la compartida").toContain("Internet");
    expect(after.me!.calendar, "calendario de Tomás · Yo: sin la compartida sumada").not.toContain("Internet");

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

// T079 de A2c (gestor, 6 dic 2026). Una corrida dirigida en juntia-dev, como la de A2b, de lo que el CI no acredita: 1) el ciclo
// de vida de verdad (pausar y reanudar; finalizar con la lista que cambia bajo el bloqueo; eliminar con historia, que archiva
// con «Se cancela», y sin historia, que borra); 2) la pausa de un aporte cuando su meta se da por lograda o se archiva, con la
// reanudación solo de la dueña y solo hacia una meta activa; 3) «Pagar con una meta» (07·8e) de punta a punta, con el tope del
// gasto en la interfaz y los rechazos honestos de la base; 4) Tomás con y sin lo privado de Sara en las pantallas de A2c. Solo
// con `JUNTIA_TEST_TARGET=dev`: no corre en el CI. Cada caso siembra su propia pareja, y ningún escenario va dentro de un `if`.
if (JOB === "e2e" && DEV) test.describe("Recurrentes · T079 de A2c en juntia-dev", () => {
  const l = r.lifecycle;
  const o = r.occurrence;
  const g = copy.goalExpense;
  const shot = async (page: Page, name: string, testInfo: { outputPath: (n: string) => string }) => {
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.screenshot({ path: testInfo.outputPath(`${name}--${width}.png`), fullPage: true });
    }
    await page.setViewportSize({ width: 390, height: 900 });
  };
  const addDays = (date: string, days: number) => new Date(Date.parse(`${date}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
  type Client = Parameters<typeof recurringRuleDetail>[0];
  const stateOf = async (client: Client, ruleId: string) => {
    const d = await recurringRuleDetail(client, ruleId);
    return { state: d.rule.state, version: d.rule.version, pauses: d.pauses };
  };
  const kindOf = async (write: Promise<unknown>) => {
    try { await write; return "ok"; } catch (error) { return String((error as { kind?: string }).kind ?? (error as Error).message); }
  };
  const contribution = async (client: Client, goalId: string, name: string) => (await createRecurringRule(client, { idempotencyKey: randomUUID(),
    kind: "goal_contribution", context: "me", goalId, unit: "month", interval: 1, startDate: monthsAgo(1, 1), day: { ref_day: 1 }, endDate: null,
    occurrenceCount: null, version: { name, amount_kind: "fixed", amount_minor: "15000000", funding_mode: "reserved" } })).rule_id;

  test("A2c-1) pausar y reanudar, finalizar con la lista que cambia, eliminar con y sin historia · con sesión", async ({ browser, baseURL }, testInfo) => {
    test.setTimeout(420_000);
    const pair = await seedCouple({ index: testInfo.parallelIndex });
    const ids = await seedRecurrences(pair, { shared: false });
    const today = todayInBogota();
    const { context, page } = await signedContext(browser, baseURL!, pair.sara, "light", "me");
    const life = page.getByRole("group", { name: l.label });
    const toast = (text: string) => page.getByRole("status").filter({ hasText: text });

    // a) Pausar y reanudar la cuota (N = 24) desde la interfaz, con la fecha hipotética de 07·11b.
    await page.goto(`/plan/recurrentes/${ids.cuota}`);
    await expect(page.getByRole("heading", { level: 1, name: LONG_NAME })).toBeVisible();
    await shot(page, "t079-a2c-1a-detalle-con-ciclo-de-vida", testInfo);
    await life.getByRole("button", { name: l.pause }).click();
    const pause = page.getByRole("dialog", { name: l.pauseTitle(LONG_NAME) });
    await expect(pause.getByLabel(l.resumeOn)).toBeVisible();
    await shot(page, "t079-a2c-1a-pausar", testInfo);
    await pause.getByRole("button", { name: l.pause }).click();
    await expect(toast(l.done.pause)).toBeVisible();
    await expect(life.getByRole("button", { name: l.resume })).toBeVisible();
    expect.soft((await stateOf(pair.sara.client, ids.cuota)).state, "1a · la base la tiene en pausa").toBe("paused");
    await shot(page, "t079-a2c-1a-en-pausa", testInfo);
    await life.getByRole("button", { name: l.resume }).click();
    const resume = page.getByRole("dialog", { name: l.resumeTitle(LONG_NAME) });
    await expect(resume).toBeVisible();
    await axe(page, "T079 A2c · reanudar · light");
    await shot(page, "t079-a2c-1a-reanudar", testInfo);
    await resume.getByRole("button", { name: l.resume }).click();
    await expect(toast(l.done.resume)).toBeVisible();
    await expect(life.getByRole("button", { name: l.pause })).toBeVisible();
    expect.soft((await stateOf(pair.sara.client, ids.cuota)).state, "1a · la base la reanudó").toBe("active");
    console.log("T079-A2c-1a · pausar y reanudar la cuota: hecho en la interfaz y en la base");

    // b) Finalizar: con la vista previa abierta, se omite por la base una prevista futura (skip_occurrence no sube la versión de
    // la regla). La lista cambió bajo el bloqueo: la base rechaza (occurrenceChanged), la hoja lo dice y recarga; el segundo
    // intento finaliza con la lista nueva.
    await page.reload();
    await life.getByRole("button", { name: l.end }).click();
    const end = page.getByRole("dialog", { name: l.endTitle(LONG_NAME) });
    await expect(end.getByRole("region", { name: l.cancels })).toBeVisible();
    await axe(page, "T079 A2c · finalizar · EndPreview · light");
    await shot(page, "t079-a2c-1b-finalizar", testInfo);
    const ahead = (await occurrencesBetween(pair.sara.client, { from: addDays(today, 1), to: addDays(today, 120), context: "me", ruleId: ids.cuota }))
      .filter((x) => x.state === "forecast");
    expect(ahead.length, "1b · la cuota tiene previstas futuras").toBeGreaterThan(0);
    const skipped = ahead[ahead.length - 1]!;
    await skipOccurrence(pair.sara.client, { idempotencyKey: randomUUID(), ruleId: ids.cuota, position: skipped.position, plannedDate: skipped.planned_date,
      versionNo: skipped.version_no });
    await end.getByRole("button", { name: l.end }).click();
    await expect(end.getByText(l.listChanged)).toBeVisible();
    await expect(end.getByRole("region", { name: l.cancels })).toBeVisible();
    await shot(page, "t079-a2c-1b-finalizar-lista-cambio", testInfo);
    await end.getByRole("button", { name: l.end }).click();
    await expect(toast(l.done.end)).toBeVisible();
    await expect.soft(life.getByRole("button"), "1b · finalizada, no se ofrece nada del ciclo de vida").toHaveCount(0);
    const ended = await stateOf(pair.sara.client, ids.cuota);
    expect.soft(ended.state, "1b · la base la finalizó").toBe("ended_manual");
    await shot(page, "t079-a2c-1b-finalizada", testInfo);
    console.log(`T079-A2c-1b · finalizar: la omisión de la posición ${skipped.position} cambió la lista → listChanged; reintento → ${ended.state}`);

    // c) Eliminar con historia: una omisión por adelantado le da historia a Servicios públicos (07·11). Archiva, con «Se cancela».
    const svc = await occurrencesBetween(pair.sara.client, { from: null, to: addDays(today, 60), context: "me", ruleId: ids.servicios });
    const svcAhead = svc.filter((x) => x.state === "forecast");
    expect(svc.filter((x) => x.state === "pending").length, "1c · Servicios tiene una por confirmar").toBeGreaterThan(0);
    expect(svcAhead.length, "1c · Servicios tiene una prevista que omitir").toBeGreaterThan(0);
    await skipOccurrence(pair.sara.client, { idempotencyKey: randomUUID(), ruleId: ids.servicios, position: svcAhead[0]!.position,
      plannedDate: svcAhead[0]!.planned_date, versionNo: svcAhead[0]!.version_no });
    await page.goto(`/plan/recurrentes/${ids.servicios}`);
    await expect(page.getByRole("heading", { level: 1, name: "Servicios públicos" })).toBeVisible();
    await life.getByRole("button", { name: l.remove }).click();
    const archive = page.getByRole("dialog", { name: l.removeTitle("Servicios públicos") });
    await expect(archive.getByText(l.withHistory)).toBeVisible();
    await expect(archive.getByRole("region", { name: l.cancels })).toBeVisible();
    await axe(page, "T079 A2c · eliminar con historia · light");
    await shot(page, "t079-a2c-1c-eliminar-con-historia", testInfo);
    await archive.getByRole("button", { name: l.archive }).click();
    await expect(toast(l.done.archive)).toBeVisible();
    const archived = await stateOf(pair.sara.client, ids.servicios);
    expect.soft(archived.state, "1c · la base la archivó, no la borró").toBe("archived");
    await shot(page, "t079-a2c-1c-archivada", testInfo);
    console.log(`T079-A2c-1c · eliminar con historia → ${archived.state}`);
    {
      // El mismo caso en oscuro, con axe: el Arriendo, con historia por una omisión de su primera por confirmar.
      const arr = (await occurrencesBetween(pair.sara.client, { from: null, to: addDays(today, 60), context: "me", ruleId: ids.arriendo }))
        .filter((x) => x.state === "pending");
      expect(arr.length, "1c · el Arriendo tiene por confirmar").toBeGreaterThan(0);
      await skipOccurrence(pair.sara.client, { idempotencyKey: randomUUID(), ruleId: ids.arriendo, position: arr[0]!.position,
        plannedDate: arr[0]!.planned_date, versionNo: arr[0]!.version_no });
      const dark = await signedContext(browser, baseURL!, pair.sara, "dark", "me");
      await dark.page.goto(`/plan/recurrentes/${ids.arriendo}`);
      await expect(dark.page.getByRole("heading", { level: 1, name: "Arriendo" })).toBeVisible();
      await dark.page.getByRole("group", { name: l.label }).getByRole("button", { name: l.remove }).click();
      const sheet = dark.page.getByRole("dialog", { name: l.removeTitle("Arriendo") });
      await expect(sheet.getByText(l.withHistory)).toBeVisible();
      await expect(sheet.getByRole("region", { name: l.cancels })).toBeVisible();
      await axe(dark.page, "T079 A2c · eliminar con historia · dark");
      await shot(dark.page, "t079-a2c-1c-eliminar-con-historia-oscuro", testInfo);
      await dark.context.close();
    }

    // d) Eliminar sin historia: el arriendo del local (nada confirmado, vinculado ni omitido) se borra y se vuelve a la lista.
    await page.goto(`/plan/recurrentes/${ids.local}`);
    await expect(page.getByRole("heading", { level: 1, name: "Arriendo del local" })).toBeVisible();
    await life.getByRole("button", { name: l.remove }).click();
    const remove = page.getByRole("dialog", { name: l.removeTitle("Arriendo del local") });
    await expect(remove.getByText(l.withoutHistory)).toBeVisible();
    await expect(remove.getByRole("region", { name: l.cancels })).toHaveCount(0);
    await shot(page, "t079-a2c-1d-eliminar-sin-historia", testInfo);
    await remove.getByRole("button", { name: l.remove }).click();
    await expect(toast(l.done.remove)).toBeVisible();
    await expect(page).toHaveURL(/\/plan\/recurrentes$/);
    expect.soft(await kindOf(recurringRuleDetail(pair.sara.client, ids.local)), "1d · la base la borró").toBe("recurrenceNotFound");
    await shot(page, "t079-a2c-1d-borrada", testInfo);
    console.log("T079-A2c-1d · eliminar sin historia → borrada");
    await context.close();
  });

  test("A2c-2) la meta se da por lograda o se archiva: el aporte se pausa, solo la dueña reanuda y solo hacia una meta activa · con sesión", async ({ browser, baseURL }, testInfo) => {
    test.setTimeout(300_000);
    const pair = await seedCouple({ index: testInfo.parallelIndex });
    const today = todayInBogota();
    const house = await createGoal(pair.sara.client, { idempotencyKey: randomUUID(), context: "us", name: "Fondo de la casa", goalType: "home", target: moneyFromPesos(6000000n), targetMonth: null });
    const bike = await createGoal(pair.sara.client, { idempotencyKey: randomUUID(), context: "me", name: "Bicicleta de ruta", goalType: "other", target: moneyFromPesos(3000000n), targetMonth: null });
    await contributeToGoal(pair.sara.client, { idempotencyKey: randomUUID(), goalId: house.id, amount: moneyFromPesos(300000n), entryDate: today, fundingMode: "reserved" });
    const toHouse = await contribution(pair.sara.client, house.id, "Aporte a la casa");
    const toBike = await contribution(pair.sara.client, bike.id, "Aporte a la bicicleta");
    const sara = await signedContext(browser, baseURL!, pair.sara, "light", "me");
    const page = sara.page;
    const life = page.getByRole("group", { name: l.label });
    const toast = (text: string) => page.getByRole("status").filter({ hasText: text });

    // a) Reanudar hacia una meta activa: la dueña pausa y reanuda el aporte a la bicicleta (resume_goal_contribution).
    await page.goto(`/plan/recurrentes/${toBike}`);
    await expect(page.getByRole("heading", { level: 1, name: "Aporte a la bicicleta" })).toBeVisible();
    await life.getByRole("button", { name: l.pause }).click();
    await page.getByRole("dialog", { name: l.pauseTitle("Aporte a la bicicleta") }).getByRole("button", { name: l.pause }).click();
    await expect(toast(l.done.pause)).toBeVisible();
    await life.getByRole("button", { name: l.resume }).click();
    await page.getByRole("dialog", { name: l.resumeTitle("Aporte a la bicicleta") }).getByRole("button", { name: l.resume }).click();
    await expect(toast(l.done.resume)).toBeVisible();
    expect.soft((await stateOf(pair.sara.client, toBike)).state, "2a · reanudado hacia la meta activa").toBe("active");
    console.log("T079-A2c-2a · la dueña pausa y reanuda un aporte hacia una meta activa");

    // b) Tomás da por lograda la meta compartida: el aporte privado de Sara queda en pausa derivada (07·12, D7).
    const houseNow = await getGoal(pair.tomas.client, house.id);
    await completeGoal(pair.tomas.client, { idempotencyKey: randomUUID(), goalId: house.id, expectedVersion: houseNow!.version });
    await page.goto(`/plan/recurrentes/${toHouse}`);
    await expect(page.getByRole("heading", { level: 1, name: "Aporte a la casa" })).toBeVisible();
    await expect(page.getByText(/Fondo de la casa se dio por lograda el/)).toBeVisible();
    await expect(page.getByText(l.goalResumeNote)).toBeVisible();
    await expect(life.getByRole("button", { name: l.resume })).toHaveCount(0);
    await expect(page.getByText(l.goalClosedRow).first()).toBeVisible();
    await axe(page, "T079 A2c · aporte en pausa por la meta lograda · light");
    await shot(page, "t079-a2c-2b-pausa-por-meta-lograda", testInfo);
    const house2 = await stateOf(pair.sara.client, toHouse);
    expect.soft(house2.state, "2b · la base lo tiene en pausa").toBe("paused");
    expect.soft(house2.pauses.some((p) => p.reason === "goal_inactive" && p.ended_on === null), "2b · la pausa abierta es por la meta").toBe(true);
    const houseKind = await kindOf(resumeRecurringRule(pair.sara.client, { idempotencyKey: randomUUID(), ruleId: toHouse, expectedVersion: house2.version }));
    expect.soft(houseKind, "2b · la base no reanuda hacia una meta lograda").toBe("goalNotOpen");
    console.log(`T079-A2c-2b · Tomás da por lograda la meta → pausa derivada; reanudar por la base: ${houseKind}`);

    // c) Sara archiva la bicicleta: el aporte se pausa con el otro motivo, y tampoco se reanuda.
    const bikeNow = await getGoal(pair.sara.client, bike.id);
    await archiveGoal(pair.sara.client, { idempotencyKey: randomUUID(), goalId: bike.id, expectedVersion: bikeNow!.version });
    await page.goto(`/plan/recurrentes/${toBike}`);
    await expect(page.getByRole("heading", { level: 1, name: "Aporte a la bicicleta" })).toBeVisible();
    await expect(page.getByText(l.goalResumeNote)).toBeVisible();
    await expect(life.getByRole("button", { name: l.resume })).toHaveCount(0);
    await shot(page, "t079-a2c-2c-pausa-por-meta-archivada", testInfo);
    const bike2 = await stateOf(pair.sara.client, toBike);
    expect.soft(bike2.state, "2c · la base lo tiene en pausa").toBe("paused");
    const bikeKind = await kindOf(resumeRecurringRule(pair.sara.client, { idempotencyKey: randomUUID(), ruleId: toBike, expectedVersion: bike2.version }));
    expect.soft(bikeKind, "2c · la base no reanuda hacia una meta archivada").toBe("goalNotOpen");
    console.log(`T079-A2c-2c · Sara archiva la meta → pausa derivada; reanudar por la base: ${bikeKind}`);
    await sara.context.close();

    // d) Tomás no ve el aporte privado de Sara ni su botón: el detalle es el de una regla inexistente, en Yo y en Nosotros, y
    // la base tampoco le deja reanudarlo.
    const tomasKind = await kindOf(resumeRecurringRule(pair.tomas.client, { idempotencyKey: randomUUID(), ruleId: toHouse, expectedVersion: house2.version }));
    expect.soft(tomasKind, "2d · Tomás no reanuda el aporte de Sara").not.toBe("ok");
    for (const c of ["me", "us"] as const) {
      const tomas = await signedContext(browser, baseURL!, pair.tomas, "light", c);
      await tomas.page.goto(`/plan/recurrentes/${toHouse}`);
      await expect(tomas.page.getByRole("heading", { level: 1, name: r.notFound.title })).toBeVisible();
      await expect(tomas.page.getByRole("group", { name: l.label })).toHaveCount(0);
      const html = await (await tomas.page.request.get(`/plan/recurrentes/${toHouse}`)).text();
      expect.soft(html.includes("Aporte a la casa"), `2d · Tomás en ${c}: nada del aporte de Sara en el HTML`).toBe(false);
      await shot(tomas.page, `t079-a2c-2d-tomas-${c}`, testInfo);
      await tomas.context.close();
    }
    console.log(`T079-A2c-2d · Tomás: detalle no encontrado en Yo y Nosotros, sin ciclo de vida; reanudar por la base: ${tomasKind}`);
  });

  test("A2c-3) «Pagar con una meta» de punta a punta en Nosotros, con el tope del gasto y los rechazos de la base · con sesión", async ({ browser, baseURL }, testInfo) => {
    test.setTimeout(300_000);
    const pair = await seedCouple({ index: testInfo.parallelIndex });
    const { internet } = await seedRecurrences(pair, { private: false });
    const today = todayInBogota();
    const house = await createGoal(pair.sara.client, { idempotencyKey: randomUUID(), context: "us", name: "Fondo de la casa", goalType: "home", target: moneyFromPesos(6000000n), targetMonth: null });
    await contributeToGoal(pair.sara.client, { idempotencyKey: randomUUID(), goalId: house.id, amount: moneyFromPesos(500000n), entryDate: today, fundingMode: "reserved" });
    await contributeToGoal(pair.tomas.client, { idempotencyKey: randomUUID(), goalId: house.id, amount: moneyFromPesos(400000n), entryDate: today, fundingMode: "reserved" });
    const pendingOf = async () => (await occurrencesBetween(pair.sara.client, { from: null, to: today, context: "us", ruleId: internet })).filter((x) => x.state === "pending");
    const before = await pendingOf();
    expect(before.length, "3 · Internet tiene una por confirmar").toBeGreaterThan(0);
    const p = before[0]!;
    const id = { ruleId: internet, position: p.position, plannedDate: p.planned_date, versionNo: p.version_no, effectiveDate: today };

    // a) Los rechazos honestos de la base, sin crear nada: el uso mayor que el gasto y los fondos propios mayores que lo disponible.
    const over = await kindOf(confirmExpenseOccurrence(pair.sara.client, { idempotencyKey: randomUUID(), ...id,
      draft: { amount_minor: "9000000", goal_id: house.id, own_minor: "9500000", requested_minor: "0" } }));
    // Corregido tras la corrida única (gestor, 6 dic 2026; no se volvió a correr en dev): el borrador original cambiaba el importe
    // sin reparto, y la base rechazaba antes con invalidSplit, porque reusa las partes guardadas de la versión (45.000 y 45.000).
    // Con un reparto válido para el nuevo importe, la base llega a la validación de fondos: 550.000 propios > 500.000 de Sara.
    const short = await kindOf(confirmExpenseOccurrence(pair.sara.client, { idempotencyKey: randomUUID(), ...id,
      draft: { amount_minor: "60000000", split_mode: "equal", parts: { [pair.sara.id]: "30000000", [pair.tomas.id]: "30000000" },
        goal_id: house.id, own_minor: "55000000", requested_minor: "0" } }));
    expect.soft(over, "3a · uso > gasto").toBe("usageExceedsExpense");
    expect.soft(short, "3a · fondos propios > lo disponible de Sara").toBe("insufficientMemberFunds");
    expect.soft((await pendingOf()).length, "3a · los rechazos no crearon nada").toBe(before.length);
    console.log(`T079-A2c-3a · rechazos de la base: uso > gasto → ${over}; propios > disponible → ${short}`);

    // b) La interfaz: el borrador con meta, el tope del gasto (Guardar no envía nada) y el registro con la solicitud a Tomás.
    // Primero se deshace (el PR dejó sin verificar que el Deshacer de un gasto con meta anule también el uso y la solicitud);
    // después se confirma otra vez y se deja.
    const { context, page } = await signedContext(browser, baseURL!, pair.sara, "light", "us");
    const undo = () => page.getByRole("status").getByRole("button", { name: copy.annotate.undo });
    const goalState = async () => { const x = await getGoal(pair.sara.client, house.id); return { balance: x!.balance_minor, pending: x!.has_pending_request }; };
    const initial = await goalState();
    const openDraftWithGoal = async () => {
      await page.goto(`/plan/recurrentes/${internet}`);
      await expect(page.getByRole("heading", { level: 1, name: "Internet" })).toBeVisible();
      await page.getByRole("listitem").filter({ has: page.getByText(r.occurrenceState.pending, { exact: true }) }).first()
        .getByRole("button", { name: new RegExp(`^${o.actions.confirm} · `) }).click();
      const sheet = page.getByRole("dialog", { name: o.confirm.title });
      const changeFirst = sheet.getByRole("button", { name: o.confirm.changeFirst });
      const notThis = sheet.getByRole("button", { name: o.confirm.notThis });
      await expect(changeFirst.or(notThis)).toBeVisible();
      // Las dos entradas llevan al mismo borrador (07·8a): con sugerencias compatibles, «No es este»; sin ellas, «Cambiar antes».
      await (await notThis.isVisible() ? notThis : changeFirst).click();
      await expect(sheet.getByLabel(o.confirm.amount)).toBeVisible();
      await sheet.getByRole("button", { name: o.confirm.payWithGoal }).click();
      await sheet.getByRole("radio", { name: /^Fondo de la casa/ }).click();
      await expect(sheet.getByLabel(g.ledger.usage)).toBeVisible();
      return sheet;
    };
    const saveWithGoal = async (sheet: ReturnType<typeof page.getByRole>) => {
      await sheet.getByRole("button", { name: o.confirm.goalBack }).click();
      await expect(sheet.getByText(o.confirm.goalLine("Fondo de la casa", "$90.000"))).toBeVisible();
      await sheet.getByRole("button", { name: o.confirm.save }).click();
      await expect(page.getByRole("status").filter({ hasText: o.confirm.goalDoneAsk("Internet", "Tomás") })).toBeVisible();
      await undo().first().hover();
      await expect.poll(async () => (await pendingOf()).length, { message: "3b · la instancia quedó confirmada" }).toBe(before.length - 1);
    };

    let sheet = await openDraftWithGoal();
    const usage = sheet.getByLabel(g.ledger.usage);
    await usage.fill("100000");
    await expect(sheet.getByText(g.ledger.exceedsExpense)).toBeVisible();
    await shot(page, "t079-a2c-3b-uso-mayor-que-el-gasto", testInfo);
    await sheet.getByRole("button", { name: o.confirm.goalBack }).click();
    await sheet.getByRole("button", { name: o.confirm.save }).click();
    await expect(sheet.getByText(o.confirm.goalChoose)).toBeVisible();
    expect.soft((await pendingOf()).length, "3b · con el uso mayor que el gasto, Guardar no envía nada").toBe(before.length);
    await shot(page, "t079-a2c-3b-guardar-bloqueado", testInfo);
    await sheet.getByRole("button", { name: o.confirm.goalChange }).click();
    await usage.fill("90000");
    await expect(sheet.getByText(g.ledger.exceedsExpense)).toHaveCount(0);
    await axe(page, "T079 A2c · pagar con una meta en Nosotros · light");
    await shot(page, "t079-a2c-3b-pagar-con-una-meta", testInfo);
    await saveWithGoal(sheet);
    const confirmed = await goalState();
    await shot(page, "t079-a2c-3b-confirmada-con-meta", testInfo);
    await undo().first().click();
    await expect(page.getByRole("status").filter({ hasText: o.confirm.undone })).toBeVisible();
    await expect.poll(async () => (await pendingOf()).length, { message: "3c · deshecho, vuelve a «Por confirmar»" }).toBe(before.length);
    const undone = await goalState();
    expect.soft(undone, "3c · deshecho, la meta queda como antes: sin uso ni solicitud").toEqual(initial);
    console.log(`T079-A2c-3c · meta antes ${JSON.stringify(initial)}; confirmada ${JSON.stringify(confirmed)}; deshecha ${JSON.stringify(undone)}`);

    sheet = await openDraftWithGoal();
    await saveWithGoal(sheet);
    await page.mouse.move(0, 0);
    await expect(undo(), "3d · vencido el Deshacer").toHaveCount(0, { timeout: 12_000 });
    const final = await goalState();
    expect.soft(final.pending, "3d · confirmada, queda la solicitud a Tomás").toBe(true);
    await page.reload();
    const activity = page.getByRole("link", { name: r.detail.seeActivity }).first();
    await expect(activity).toBeVisible();
    await activity.click();
    await expect(page.getByText(g.badge.pending("Tomás")).filter({ visible: true }).first()).toBeVisible();
    await shot(page, "t079-a2c-3d-actividad-pendiente-de-tomas", testInfo);
    console.log(`T079-A2c-3d · confirmada por borrador con meta: gasto creado y fondos pendientes de Tomás; meta ${JSON.stringify(final)}`);
    await context.close();
  });

  test("A2c-4) Tomás con y sin lo privado de Sara en las pantallas de A2c · con sesión", async ({ browser, baseURL }, testInfo) => {
    test.setTimeout(360_000);
    const pair = await seedCouple({ index: testInfo.parallelIndex });
    await seedRecurrences(pair, { private: false });
    const missing = randomUUID();
    let detail: string = missing;
    let secrets: string[] = [];
    const views = () => [["me", "/plan/recurrentes"], ["us", "/plan/recurrentes"], ["me", "/metas"], ["us", "/metas"],
      ["me", `/plan/recurrentes/${detail}`], ["us", `/plan/recurrentes/${detail}`]] as const;
    const look = async (stage: "sin" | "con") => {
      const seen: Record<string, { text: string; leaks: string[]; life: number }> = {};
      for (const c of ["me", "us"] as const) {
        const { context, page } = await signedContext(browser, baseURL!, pair.tomas, "light", c);
        for (const [vc, path] of views()) {
          if (vc !== c) continue;
          await page.goto(path, { waitUntil: "networkidle" });
          await expect(page.locator("main")).toBeVisible();
          const text = (await page.locator("main").innerText()).replaceAll(detail, "{id}");
          const bodies = await Promise.all([false, true].map(async (rsc) => (await page.request.get(path, { headers: rsc ? { RSC: "1" } : {} })).text()));
          const key = `${c} ${path.replace(detail, "{detalle}")}`;
          // El id del detalle pedido está en la URL que Tomás escribió: se busca todo lo demás.
          const needles = secrets.filter((s) => s !== detail);
          seen[key] = { text, life: await page.getByRole("group", { name: l.label }).count(),
            leaks: needles.filter((needle) => text.includes(needle) || bodies.some((b) => b.includes(needle))) };
          await shot(page, `t079-a2c-4-tomas-${stage}-privado--${key.replace(/[^a-z{}]+/gi, "-").replace(/[{}]/g, "").replace(/-+$/, "")}`, testInfo);
        }
        await context.close();
      }
      return seen;
    };

    const before = await look("sin");
    // Lo privado de Sara: sus cinco reglas (la cuota en pausa), su meta personal con fondos y un aporte programado a ella.
    const ids = await seedRecurrences(pair, { shared: false });
    const today = todayInBogota();
    const bike = await createGoal(pair.sara.client, { idempotencyKey: randomUUID(), context: "me", name: "Bicicleta de ruta", goalType: "other", target: moneyFromPesos(3000000n), targetMonth: null });
    await contributeToGoal(pair.sara.client, { idempotencyKey: randomUUID(), goalId: bike.id, amount: moneyFromPesos(1050000n), entryDate: today, fundingMode: "reserved" });
    const toBike = await contribution(pair.sara.client, bike.id, "Aporte a la bicicleta");
    await pauseRecurringRule(pair.sara.client, { idempotencyKey: randomUUID(), ruleId: ids.cuota, expectedVersion: (await stateOf(pair.sara.client, ids.cuota)).version });
    secrets = ["Servicios públicos", LONG_NAME, "Arriendo del local", "Salario", "Bicicleta de ruta", "Aporte a la bicicleta", "$1.800.000", "$3.100.000",
      "$2.000.000", "$1.050.000", ids.arriendo, ids.servicios, ids.cuota, ids.local, ids.salario, toBike, bike.id];
    {
      // Control positivo: Sara ve lo suyo, con Reanudar en su cuota en pausa y su aporte en la lista.
      const { context, page } = await signedContext(browser, baseURL!, pair.sara, "light", "me");
      await page.goto(`/plan/recurrentes/${ids.cuota}`);
      await expect(page.getByRole("group", { name: l.label }).getByRole("button", { name: l.resume })).toBeVisible();
      await page.goto("/plan/recurrentes");
      await expect(page.getByRole("link", { name: /Aporte a la bicicleta/ }).filter({ visible: true }).first()).toBeVisible();
      await context.close();
    }
    detail = ids.cuota;
    const after = await look("con");
    for (const key of Object.keys(before)) {
      const a = after[key]!; // las claves usan {detalle}: antes, un id inexistente; después, la cuota de Sara
      console.log(`T079-A2c-4 · Tomás · ${key}: filtra ${JSON.stringify(a.leaks)}; mismo texto: ${a.text === before[key]!.text}; ciclo de vida: ${a.life}`);
      expect.soft(a.leaks, `Tomás · ${key}: nada privado de Sara en el pintado, el HTML ni el RSC`).toEqual([]);
      expect.soft(a.text, `Tomás · ${key}: el mismo texto con y sin lo privado de Sara`).toBe(before[key]!.text);
      expect.soft(a.life, `Tomás · ${key}: sin ciclo de vida de lo de Sara`).toBe(0);
    }
  });
});
