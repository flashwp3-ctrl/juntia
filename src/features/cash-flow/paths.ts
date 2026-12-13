// 011 PR B · T020 (FR-003): las rutas de Flujo, sin "use client". Las usan componentes de servidor (la página, su loading y
// la entrada de Plan) y de cliente. Lección de la 009 (CI de f4179d8): un valor de un módulo "use client" llega al servidor
// como referencia de cliente, y llamarlo o leerlo revienta el render.
export { linkStyles } from "@/features/distribution/link-styles";

export const CASH_FLOW_PATH = "/plan/flujo";
export type FlowSection = "month" | "money";
/** `?seccion=dinero` abre «Dónde está el dinero»; sin él, «Entra y sale». */
export const SECTION_PARAM = { money: "dinero" } as const;

const MONTH_RE = /^[0-9]{4}-(?:0[1-9]|1[0-2])$/;

/** El mes de `?mes=AAAA-MM`, o null si falta o no es un mes. */
export function monthFromParam(value: string | null | undefined): string | null {
  return typeof value === "string" && MONTH_RE.test(value) ? value : null;
}
export const sectionFromParam = (value: string | null | undefined): FlowSection => (value === SECTION_PARAM.money ? "money" : "month");

export function cashFlowHref(o: { month?: string | null; section?: FlowSection } = {}): string {
  const query = new URLSearchParams();
  if (o.month) query.set("mes", o.month);
  if (o.section === "money") query.set("seccion", SECTION_PARAM.money);
  const text = query.toString();
  return text ? `${CASH_FLOW_PATH}?${text}` : CASH_FLOW_PATH;
}
