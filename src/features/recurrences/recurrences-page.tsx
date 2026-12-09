import "server-only";
// 007 PR A2a · Las cuatro rutas de Recurrentes (lista, nueva, detalle y editar) comparten la pantalla: el servidor pinta según
// la cookie de contexto (ContextView; F44-1). En Yo, lo propio y aparte lo de la pareja; en Nosotros, solo lo compartido, y solo
// con la pareja activa (FR-085): una regla privada abierta en Nosotros es «No encontramos», igual que una ajena o inexistente.
// Desde 1024, la lista a la izquierda y el detalle a la derecha (07·1c [P]); por debajo, una de las dos según la ruta.
import type { ReactNode } from "react";
import { PageHeader } from "@/components/shell/app-shell";
import { ContextView } from "@/features/context/context-view";
import { today } from "@/features/activity/load";
import { activeCouple } from "@/features/couple/shared-load";
import { copy } from "@/lib/copy/es";
import { serverContext } from "@/lib/server-context";
import { Calendar } from "./calendar/calendar";
import { loadCalendar } from "./calendar/calendar-load";
import { calendarHref } from "./calendar/calendar-model";
import { CalendarSkeleton } from "./calendar/calendar-skeleton";
import { CreateRecurrenceRoute } from "./create-route";
import { EditRecurrenceRoute } from "./edit-route";
import { forContext, loadActiveGoals, loadChangePreview, loadRecurrenceDetail, loadRecurrences } from "./load";
import { firstShownId } from "./model";
import { loadPendingCounts } from "./pending-load";
import { RecurrenceDetail } from "./recurrence-detail";
import { RecurrencesList } from "./recurrences-list";
import { RecurrencesSegmented, RecurrencesViews } from "./recurrences-segmented";
import { RecurrenceNotFound, RecurrencesLayout, RecurrencesLoadError, RecurrencesNoCouple, RecurrencesSkeleton } from "./recurrences-states";

// 007 PR B2 (T087): el calendario es la otra vista de /plan/recurrentes (`?vista=calendario&mes=AAAA-MM`; FR-041), con el segmentado.
export type RecurrencesRoute = { kind: "calendar"; month: string } | { kind: "list" } | { kind: "new" } | { kind: "detail"; id: string } | { kind: "edit"; id: string; view: "edit" | "frequency" };

const pathOf = (r: RecurrencesRoute) => r.kind === "calendar" ? calendarHref(r.month) : r.kind === "list" ? "/plan/recurrentes" : r.kind === "new" ? "/plan/recurrentes/nueva"
  : r.kind === "detail" ? `/plan/recurrentes/${r.id}` : `/plan/recurrentes/${r.id}/editar${r.view === "frequency" ? "?vista=frecuencia" : ""}`;

type Rules = Awaited<ReturnType<typeof loadRecurrences>>;

async function body(c: "me" | "us", route: RecurrencesRoute, members: Awaited<ReturnType<typeof activeCouple>>, loaded: Rules): Promise<ReactNode> {
  const volver = pathOf(route);
  if (!loaded.ok) return <RecurrencesLoadError headingLevel={route.kind === "detail" || route.kind === "edit" ? 1 : 2} />;
  const rules = forContext(loaded.value, c);
  // En la lista, el detalle de la derecha es el de la primera regla que se ve en ella (solo desde 1024; F147-8, 07·1c).
  const selected = route.kind === "detail" || route.kind === "edit" ? route.id : route.kind === "list" ? firstShownId(rules, c) : undefined;
  // Diagnóstico de la ronda 2 del PR #147: la lista del contexto (la misma vista recurring_rules_overview que lee el detalle) ya
  // dice qué reglas se ven. Una que no trae (la privada propia en Nosotros, una ajena, una inexistente) es «No encontramos» sin
  // cargar su detalle, por el mismo camino para las tres; antes, la privada propia en Nosotros cargaba regla, instancias y metas
  // para descartarlas, y un fallo de esas lecturas pintaba «No pudimos cargar» donde una inexistente pintaba «No encontramos».
  const listed = selected !== undefined && rules.some((r) => r.id === selected);
  // 007 PR B1 (T089): el recuento de «Por confirmar» del contexto para la entrada de la lista (en Yo, solo lo tuyo; FR-050).
  const [detail, goals, preview, pending] = await Promise.all([
    listed ? loadRecurrenceDetail(selected, volver, members) : null,
    route.kind === "new" && c === "me" ? loadActiveGoals(volver) : null,
    listed && route.kind === "edit" && route.view === "frequency" ? loadChangePreview(route.id, volver) : null,
    loadPendingCounts(c, volver),
  ]);
  const pendingCount = pending === null ? undefined : c === "me" ? pending.own ?? 0 : pending.couple;
  const visible = detail?.ok && detail.value && (c === "me" || detail.value.rule.context === "us") ? detail.value : null;
  const focus = route.kind === "detail" || route.kind === "edit" ? "detail" : "list";
  const missing = focus === "detail" ? <RecurrenceNotFound /> : null;
  const detailNode = !detail ? missing : !detail.ok ? <RecurrencesLoadError headingLevel={focus === "detail" ? 1 : 2} /> : visible ? <RecurrenceDetail data={visible} headingLevel={focus === "list" ? 2 : 1} /> : missing;
  const editable = visible && (visible.rule.state === "active" || visible.rule.state === "paused");
  const goalInactive = Boolean(visible && visible.rule.kind === "goal_contribution" && visible.rule.state === "paused");
  return (
    <>
      <RecurrencesLayout focus={focus} list={<RecurrencesList context={c} rules={rules} selectedId={focus === "detail" ? selected : undefined} previewId={route.kind === "list" ? selected : undefined} pending={pendingCount} />} detail={detailNode} />
      {route.kind === "new" ? <CreateRecurrenceRoute context={c} members={members} goals={goals?.ok ? goals.value : []} today={today()} /> : null}
      {route.kind === "edit" && visible && editable && (route.view === "edit" || (preview?.ok && preview.value)) ? (
        <EditRecurrenceRoute data={visible} view={route.view} preview={preview?.ok ? preview.value : null} goalInactive={goalInactive} />
      ) : null}
    </>
  );
}

type Members = Awaited<ReturnType<typeof activeCouple>>;

async function calendarBody(c: "me" | "us", month: string, members: Members): Promise<ReactNode> {
  const loaded = await loadCalendar(c, month, members !== null);
  if (!loaded.ok) return <RecurrencesLoadError headingLevel={2} />;
  return <Calendar context={c} first={month} months={loaded.value} today={today()} members={members} />;
}

/** 007 PR B2 · T087: el calendario (07·6). La pareja se lee también en Yo: la hoja de confirmar la necesita y cuenta lo compartido. */
async function CalendarPage({ month }: { month: string }) {
  const context = await serverContext();
  const members = context ? await activeCouple() : null;
  const me = context === "me" ? await calendarBody("me", month, members) : null;
  const us = context === "us" ? (members ? await calendarBody("us", month, members) : <RecurrencesNoCouple />) : undefined;
  return (
    <RecurrencesViews current="calendar">
      <>
        <PageHeader title={copy.recurrences.title} variant="back" backHref="/plan" />
        <RecurrencesSegmented current="calendar" />
      </>
      <ContextView server={context} pending={<CalendarSkeleton />} me={me} us={us} />
    </RecurrencesViews>
  );
}

export async function RecurrencesPage({ route }: { route: RecurrencesRoute }) {
  if (route.kind === "calendar") return <CalendarPage month={route.month} />;
  const context = await serverContext();
  // Ronda 4 del PR #147: la pareja y la lista no dependen una de otra y salen a la vez (antes, la lista esperaba a la pareja).
  const [members, loaded] = context ? await Promise.all([activeCouple(), loadRecurrences(pathOf(route))]) : [null, null];
  const me = context === "me" && loaded ? await body("me", route, members, loaded) : null;
  const us = context === "us" && loaded ? (members ? await body("us", route, members, loaded) : <RecurrencesNoCouple />) : undefined;
  // Gate de #161: RecurrencesViews pinta el esqueleto de la vista pedida mientras el segmentado navega (recurrences-segmented.tsx).
  return (
    <RecurrencesViews current="list">
      {/* En el detalle, el `h1` es el nombre de la regla (07·3): el encabezado solo lleva «Volver» y el selector. */}
      {/* B2 (F142-9): bajo el encabezado, el segmentado «Calendario · Recurrentes» en la lista (y en «nueva», que es la lista con la
          hoja abierta). Va en el mismo fragmento que el encabezado para que la pantalla siga siendo [encabezado, ContextView]. */}
      <>
        <PageHeader title={route.kind === "detail" || route.kind === "edit" ? undefined : copy.recurrences.title} variant="back" backHref={route.kind === "detail" || route.kind === "edit" ? "/plan/recurrentes" : "/plan"} />
        {route.kind === "list" || route.kind === "new" ? <RecurrencesSegmented current="list" /> : null}
      </>
      <ContextView server={context} pending={<RecurrencesSkeleton />} me={me} us={us} />
    </RecurrencesViews>
  );
}
