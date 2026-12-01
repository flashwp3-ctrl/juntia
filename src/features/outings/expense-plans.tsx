"use client";
// 006 PR B · T061 · El plan en la fila de Actividad (06·5g; FR-053): va en la línea secundaria («bookmark · Cartagena») y la
// fila mide lo mismo con y sin plan. El servidor da el plan de cada gasto del mes (expense_outings, con la RLS de quien lee;
// en Nosotros solo se piden los compartidos, F44-1); las filas lo leen de este contexto, como la marca de meta.
import { createContext, useContext, type ReactNode } from "react";
import { AppIcon } from "@/components/ui/app-icon";
import { copy } from "@/lib/copy/es";

const ExpensePlansContext = createContext<Readonly<Record<string, string>>>({});

export function ExpensePlansProvider({ byTransaction, children }: { byTransaction: Readonly<Record<string, string>>; children: ReactNode }) {
  return <ExpensePlansContext.Provider value={byTransaction}>{children}</ExpensePlansContext.Provider>;
}

/** El nombre del plan del gasto, o null. */
export function usePlanName(transactionId: string): string | null {
  return useContext(ExpensePlansContext)[transactionId] ?? null;
}

/** «· [bookmark] Cartagena» para la línea secundaria; recortable, nunca baja de línea. */
export function PlanTag({ name }: { name: string }) {
  return (
    <span data-plan-tag="" className="inline-flex max-w-[55%] shrink-0 items-center gap-1">
      <span aria-hidden="true">·</span>
      <AppIcon name="bookmark-simple" size={12} className="shrink-0" />
      <span className="truncate">{name}</span>
    </span>
  );
}

/** Lo que el nombre accesible de la fila añade: «, en Cartagena». */
export const planLabel = (name: string | null) => (name ? `, ${copy.outings.rowPlan(name)}` : "");

/** Para listas: una función que da el plan de cada gasto. */
export function usePlanLookup() {
  const byTransaction = useContext(ExpensePlansContext);
  return (transactionId: string): string | null => byTransaction[transactionId] ?? null;
}
