"use client";
// 006 PR B · T052 · Pantalla /actividad/planes (06·1, 06·6). Como el resto de destinos, el servidor pinta según la cookie de
// contexto (ContextView; F44-1): en Yo trae todos los planes visibles y en Nosotros solo los de la pareja, sin leer nada
// personal. Sin pareja activa, Nosotros explica dónde viven los planes de la pareja (06·6d); un fallo de lectura es el
// error con Reintentar (06·6f). «Crear plan» abre la hoja de 06·2 con el alcance del contexto ([P]).
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { PageHeader } from "@/components/shell/app-shell";
import { UnavailableState } from "@/components/shell/provisional-state";
import { AppIcon } from "@/components/ui/app-icon";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ActivitySegment } from "@/features/activity/activity-segment";
import { ContextView } from "@/features/context/context-view";
import { copy } from "@/lib/copy/es";
import type { ContextChoice } from "@/lib/context-preference";
import type { OutingSummary } from "./model";
import { OutingsList } from "./outings-list";
import { OutingFormSheet } from "./outing-form-sheet";

const action = "relative inline-flex h-11 items-center gap-2 rounded-[var(--radius-md)] bg-raised px-4 text-[length:var(--label-m-size)] font-semibold text-ink shadow-raised";
type Data = { ok: true; value: OutingSummary[] } | { ok: false };

function ListError() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
      <AppIcon name="wifi-slash" size={28} className="text-ink-secondary" />
      <p className="font-serif text-[length:var(--title-l-size)] font-medium text-ink">{copy.outings.list.errorTitle}</p>
      <p className="max-w-[36ch] text-[length:var(--body-m-size)] text-ink-secondary">{copy.outings.list.errorBody}</p>
      <Button variant="secondary" loading={pending} onClick={() => start(() => router.refresh())}>{copy.outings.list.retry}</Button>
    </div>
  );
}

/** 06·6e: la carga con las medidas de la tarjeta (116 px de portada), para no saltar. */
export function OutingsSkeleton() {
  return (
    <div className="flex flex-col gap-3 pt-5" aria-hidden="true">
      <Skeleton width="7rem" height="1.75rem" />
      {[0, 1].map((i) => <Skeleton key={i} height="214px" radius="var(--radius-xl)" />)}
    </div>
  );
}

export function OutingsScreen({ server, data, couple }: { server: ContextChoice | null; data: Data | null; couple: boolean }) {
  const [creating, setCreating] = useState<"me" | "couple" | null>(null);
  const view = (context: "me" | "us") => !data ? null : !data.ok ? <ListError />
    : <OutingsList plans={data.value} context={context} onCreate={() => setCreating(context === "us" ? "couple" : "me")} />;
  const noCouple = (
    <UnavailableState icon="users-three" title={copy.outings.list.usUnavailableTitle} description={copy.outings.list.usUnavailableBody}
      actions={<Link href="/cuenta/pareja?invitar=1" className={action}><AppIcon name="user-plus" weight="bold" size={17} />{copy.outings.list.invite}</Link>} />
  );
  return (
    <>
      <PageHeader title={copy.nav.activity} />
      <ActivitySegment />
      <ContextView server={server} pending={<OutingsSkeleton />} me={server === "me" ? view("me") : null} us={server === "us" ? (couple ? view("us") : noCouple) : undefined} />
      {creating ? <OutingFormSheet mode={{ kind: "create", scope: creating }} onClose={() => setCreating(null)} /> : null}
    </>
  );
}
