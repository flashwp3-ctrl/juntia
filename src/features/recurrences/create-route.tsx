"use client";
// 007 PR A2a · T058: la hoja de crear como ruta (/plan/recurrentes/nueva), sobre la lista. Cerrarla vuelve a la lista. «Hoy»
// llega del servidor para que la entrada directa hidrate con la misma fecha (F147-8).
import { useRouter } from "next/navigation";
import { RecurrenceFormSheet, type CoupleMember, type GoalOption } from "./recurrence-form";

export function CreateRecurrenceRoute({ context, members, goals, today }: { context: "me" | "us"; members: CoupleMember[] | null; goals: GoalOption[]; today: string }) {
  const router = useRouter();
  return <RecurrenceFormSheet context={context} members={members} goals={goals} today={today} onClose={() => router.push("/plan/recurrentes")} />;
}
