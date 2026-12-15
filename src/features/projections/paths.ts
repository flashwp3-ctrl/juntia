// 012 PR B · T020 (FR-003, FR-023): las rutas de Proyecciones, sin "use client". Las usan componentes de servidor
// (la página, su loading y la entrada de Plan) y de cliente. La sección («Base» o «Escenarios») vive en `?seccion=`;
// el horizonte en `?meses=`; el escenario abierto en `?escenario=` y los comparados en `?compara=id,id`.
export { linkStyles } from "@/features/distribution/link-styles";

export const PROJECTIONS_PATH = "/plan/proyecciones";
export type ProjectionSection = "base" | "scenarios";
export const SECTION_PARAM = { scenarios: "escenarios" } as const;

const MONTH_RE = /^[0-9]{4}-(?:0[1-9]|1[0-2])$/;
const NUMBER_RE = /^[0-9]{1,3}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** `?seccion=escenarios` abre «Escenarios»; sin él, «Base». */
export const sectionFromParam = (value: string | null | undefined): ProjectionSection =>
  (value === SECTION_PARAM.scenarios ? "scenarios" : "base");

/** Los meses de `?meses=`, entre 1 y 60, o null si falta o no es un número válido. */
export function horizonFromParam(value: string | null | undefined, max: number): number | null {
  if (typeof value !== "string" || !NUMBER_RE.test(value)) return null;
  const months = Number(value);
  return Number.isInteger(months) && months >= 1 && months <= max ? months : null;
}

/** Un id de escenario de `?escenario=` o `?compara=`; cualquier otra cosa devuelve null. */
export const idFromParam = (value: string | null | undefined): string | null =>
  (typeof value === "string" && UUID_RE.test(value) ? value : null);

/** Los ids de `?compara=`, sin repetir y como mucho dos. */
export function compareFromParam(value: string | null | undefined): string[] {
  if (typeof value !== "string") return [];
  return [...new Set(value.split(",").map((part) => idFromParam(part.trim())).filter((id): id is string => id !== null))].slice(0, 2);
}

export function projectionsHref(o: {
  section?: ProjectionSection; months?: number | null; scenario?: string | null; compare?: readonly string[];
} = {}): string {
  const query = new URLSearchParams();
  if (o.section === "scenarios") query.set("seccion", SECTION_PARAM.scenarios);
  if (o.months != null) query.set("meses", String(o.months));
  if (o.scenario) query.set("escenario", o.scenario);
  if (o.compare && o.compare.length > 0) query.set("compara", o.compare.join(","));
  const text = query.toString();
  return text ? `${PROJECTIONS_PATH}?${text}` : PROJECTIONS_PATH;
}

/** Los atajos de horizonte que dibujan los comps (P-4a). */
export const HORIZON_SHORTCUTS = [3, 6, 12, 36, 60] as const;

/** `AAAA-MM` del mes en curso más `months`. */
export function monthAt(today: string, months: number): string {
  const [year, month] = today.slice(0, 7).split("-").map(Number);
  const index = year * 12 + (month - 1) + months;
  const y = Math.floor(index / 12);
  const m = (index % 12) + 1;
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}`;
}

/** La diferencia en meses entre dos `AAAA-MM` (b menos a). */
export function monthsBetween(a: string, b: string): number {
  const [ya, ma] = a.split("-").map(Number);
  const [yb, mb] = b.split("-").map(Number);
  return yb * 12 + (mb - 1) - (ya * 12 + (ma - 1));
}

export type Prefill = Readonly<{ creditId: string; amount: string; date: string; mode: "term" | "payment"; frequency: "once" | "monthly" }>;

/** T025 (C-16): del simulador de Créditos a un escenario nuevo. Solo navega con los datos del abono; no escribe. */
export const carryToScenarioHref = (p: Prefill) =>
  `${PROJECTIONS_PATH}?seccion=${SECTION_PARAM.scenarios}&escenario=nuevo&abono=${[p.creditId, p.amount, p.date, p.mode, p.frequency].join(",")}`;

export { MONTH_RE };
