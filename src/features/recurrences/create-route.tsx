"use client";
// 007 PR A2a · T058: la hoja de crear como ruta (/plan/recurrentes/nueva), sobre la lista. Cerrarla vuelve a la lista.
import { useRouter } from "next/navigation";
import { RecurrenceFormSheet, type CoupleMember, type GoalOption } from "./recurrence-form";

export function CreateRecurrenceRoute({ context, members, goals }: { context: "me" | "us"; members: CoupleMember[] | null; goals: GoalOption[] }) {
  const router = useRouter();
  return <RecurrenceFormSheet context={context} members={members} goals={goals} onClose={() => router.push("/plan/recurrentes")} />;
}
