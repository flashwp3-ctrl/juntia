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
import { CreateRecurrenceRoute } from "./create-route";
import { EditRecurrenceRoute } from "./edit-route";
import { forContext, loadActiveGoals, loadChangePreview, loadRecurrenceDetail, loadRecurrences } from "./load";
import { isClosedRule } from "./model";
import { RecurrenceDetail } from "./recurrence-detail";
import { RecurrencesList } from "./recurrences-list";
import { RecurrenceNotFound, RecurrencesLayout, RecurrencesLoadError, RecurrencesNoCouple, RecurrencesSkeleton } from "./recurrences-states";

export type RecurrencesRoute = { kind: "list" } | { kind: "new" } | { kind: "detail"; id: string } | { kind: "edit"; id: string; view: "edit" | "frequency" };

const pathOf = (r: RecurrencesRoute) => r.kind === "list" ? "/plan/recurrentes" : r.kind === "new" ? "/plan/recurrentes/nueva"
  : r.kind === "detail" ? `/plan/recurrentes/${r.id}` : `/plan/recurrentes/${r.id}/editar${r.view === "frequency" ? "?vista=frecuencia" : ""}`;

async function body(c: "me" | "us", route: RecurrencesRoute, members: Awaited<ReturnType<typeof activeCouple>>): Promise<ReactNode> {
  const volver = pathOf(route);
  const loaded = await loadRecurrences(volver);
  if (!loaded.ok) return <RecurrencesLoadError headingLevel={route.kind === "detail" || route.kind === "edit" ? 1 : 2} />;
  const rules = forContext(loaded.value, c);
  const own = rules.filter((r) => r.context === c);
  // En la lista, el detalle de la derecha es el de la primera regla abierta del contexto (solo desde 1024).
  const selected = route.kind === "detail" || route.kind === "edit" ? route.id : route.kind === "list" ? (own.find((r) => !isClosedRule(r)) ?? own[0])?.id : undefined;
  const [detail, goals, preview] = await Promise.all([
    selected ? loadRecurrenceDetail(selected, volver, members) : null,
    route.kind === "new" && c === "me" ? loadActiveGoals(volver) : null,
    route.kind === "edit" && route.view === "frequency" ? loadChangePreview(route.id, volver) : null,
  ]);
  const visible = detail?.ok && detail.value && (c === "me" || detail.value.rule.context === "us") ? detail.value : null;
  const focus = route.kind === "detail" || route.kind === "edit" ? "detail" : "list";
  const detailNode = !detail ? null : !detail.ok ? <RecurrencesLoadError headingLevel={focus === "detail" ? 1 : 2} /> : visible ? <RecurrenceDetail data={visible} headingLevel={focus === "list" ? 2 : 1} /> : focus === "detail" ? <RecurrenceNotFound /> : null;
  const editable = visible && (visible.rule.state === "active" || visible.rule.state === "paused");
  const goalInactive = Boolean(visible && visible.rule.kind === "goal_contribution" && visible.rule.state === "paused");
  return (
    <>
      <RecurrencesLayout focus={focus} list={<RecurrencesList context={c} rules={rules} selectedId={focus === "detail" ? selected : undefined} />} detail={detailNode} />
      {route.kind === "new" ? <CreateRecurrenceRoute context={c} members={members} goals={goals?.ok ? goals.value : []} today={today()} /> : null}
      {route.kind === "edit" && visible && editable && (route.view === "edit" || (preview?.ok && preview.value)) ? (
        <EditRecurrenceRoute data={visible} view={route.view} preview={preview?.ok ? preview.value : null} goalInactive={goalInactive} />
      ) : null}
    </>
  );
}

export async function RecurrencesPage({ route }: { route: RecurrencesRoute }) {
  const context = await serverContext();
  const members = context ? await activeCouple() : null;
  const me = context === "me" ? await body("me", route, members) : null;
  const us = context === "us" ? (members ? await body("us", route, members) : <RecurrencesNoCouple />) : undefined;
  return (
    <>
      {/* En el detalle, el `h1` es el nombre de la regla (07·3): el encabezado solo lleva «Volver» y el selector. */}
      <PageHeader title={route.kind === "detail" || route.kind === "edit" ? undefined : copy.recurrences.title} variant="back" backHref={route.kind === "detail" || route.kind === "edit" ? "/plan/recurrentes" : "/plan"} />
      <ContextView server={context} pending={<RecurrencesSkeleton />} me={me} us={us} />
    </>
  );
}
