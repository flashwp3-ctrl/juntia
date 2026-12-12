// 009 PR B · T034 (FR-113; maestro 34.27.5): la alerta simple de p95 de una ruta, el único control de rendimiento de la
// spec. No es una medición estadística ni bloquea nada: guarda en memoria las últimas duraciones de la lectura del servidor
// de la ruta (por instancia), y cuando el p95 de esa ventana pasa del umbral deja UN aviso en los registros del servidor
// (Vercel → Logs), como mucho uno cada diez minutos. El aviso lleva solo la ruta, el p95, el umbral y el tamaño de la
// ventana: ningún dato del usuario ni del crédito. Si se dispara, se revisa (SC-009).
export type P95Alert = Readonly<{ route: string; thresholdMs: number; window: number; cooldownMs: number }>;
type State = { samples: number[]; lastAlertAt: number | null };

const states = new Map<string, State>();

/** El percentil 95 por rango más cercano de una lista de duraciones (vacía: null). */
export function p95(samples: readonly number[]): number | null {
  if (samples.length === 0) return null;
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(0.95 * sorted.length) - 1)]!;
}

/**
 * Registra una duración y devuelve el aviso si toca darlo. Hace falta la ventana llena para opinar (con pocas medidas, el
 * p95 es una sola carga lenta). `now` y `log` se inyectan en las pruebas.
 */
export function recordDuration(alert: P95Alert, ms: number, now = Date.now(), log: (line: string) => void = (line) => console.warn(line)): string | null {
  const state = states.get(alert.route) ?? { samples: [], lastAlertAt: null };
  states.set(alert.route, state);
  state.samples.push(ms);
  if (state.samples.length > alert.window) state.samples.shift();
  if (state.samples.length < alert.window) return null;
  const value = p95(state.samples)!;
  if (value <= alert.thresholdMs) return null;
  if (state.lastAlertAt !== null && now - state.lastAlertAt < alert.cooldownMs) return null;
  state.lastAlertAt = now;
  const line = `[p95-alert] ${alert.route} p95=${Math.round(value)}ms umbral=${alert.thresholdMs}ms ventana=${alert.window}`;
  log(line);
  return line;
}

/** Mide una lectura del servidor y la registra; el resultado y los errores pasan intactos. */
export async function timed<T>(alert: P95Alert, read: () => Promise<T>): Promise<T> {
  const start = performance.now();
  try {
    return await read();
  } finally {
    recordDuration(alert, performance.now() - start);
  }
}

/** Solo para las pruebas: vacía las ventanas. */
export function resetP95ForTests() {
  states.clear();
}
