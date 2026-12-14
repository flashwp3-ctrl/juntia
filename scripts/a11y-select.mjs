// Decisión de los fundadores del 11 nov 2026 (maestro §15.10, decisión 21); specs/004-presupuestos-y-metas/contracts/ci.md,
// «Selector de accesibilidad por área». Determinista, con el mismo criterio que scripts/e2e-select.mjs: recibe los archivos
// cambiados del PR (`git diff --name-only <base>...HEAD`) y devuelve los archivos `tests/a11y/*.a11y.ts` del NIVEL LIGERO que
// corren en el paso de axe del job `a11y-session` (hasta el 17 nov 2026, en el job `e2e`), y las áreas del registro que recorre routes.a11y.ts (`A11Y_ROUTE_AREAS`, opción C
// del gestor). Reglas, en orden: (1) un archivo a11y cambiado → ese archivo (routes.a11y.ts, el registro completo); (2) un
// archivo de código de un área → los archivos y las áreas del registro de esa área; (3) neutros, nada; (4) lo compartido, lo
// desconocido, una base que no se puede calcular o un fallo del script → todos, con el registro completo. El barrido `@sweep`
// (A11Y_LEVEL=sweep) no pasa por aquí: corre entero. Solo se pasan a Playwright los archivos que EXISTEN en el commit; uno
// previsto que aún no existe se anota y no se pasa.
// Uso en CI: `node scripts/a11y-select.mjs --base <sha>` escribe `files`, `route_areas` y `skip` en $GITHUB_OUTPUT y el resumen en
// $GITHUB_STEP_SUMMARY. Si el mapa no da lo que espera un fixture de su prueba (tests/a11y-select.test.ts), se corrige aquí o
// el fixture, nunca a mano en el workflow.
import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync } from "node:fs";
import { pathToFileURL } from "node:url";

/** Cada archivo del nivel ligero y su área. Una prueba exige que cubra todos los tests/a11y/**\/*.a11y.ts. */
export const FILES = {
  "tests/a11y/routes.a11y.ts": "registro",
  "tests/a11y/couple.a11y.ts": "pareja",
  "tests/a11y/couple-shared.a11y.ts": "compartidos",
  "tests/a11y/balance.a11y.ts": "balance",
  "tests/a11y/goals.a11y.ts": "metas",
  "tests/a11y/goal-expense.a11y.ts": "gasto con meta",
  "tests/a11y/plan.a11y.ts": "presupuestos",
  // 004 PR E (T072): Análisis es del área de presupuestos (contracts/ci.md, «Selector de accesibilidad por área»).
  "tests/a11y/analysis.a11y.ts": "presupuestos",
  // 008 PR A · T002 (M-8): la Distribución mensual, en el área de presupuestos (su ruta es /plan/distribucion). El archivo lo
  // crea el PR B (T061); hasta entonces el selector lo anota como «todavía no existe» y no lo pasa a Playwright.
  "tests/a11y/distribution.a11y.ts": "presupuestos",
  // 009 PR B · T032: Créditos y deudas, en el área de presupuestos (su ruta es /plan/creditos).
  "tests/a11y/credits.a11y.ts": "presupuestos",
  // 010 PR B · T031: Patrimonio, en el área de presupuestos (su ruta es /plan/patrimonio).
  "tests/a11y/net-worth.a11y.ts": "presupuestos",
  // 011 PR B · T030: Flujo y liquidez, en el área de presupuestos (su ruta es /plan/flujo).
  "tests/a11y/cash-flow.a11y.ts": "presupuestos",
  // 012 PR B · T031: Proyecciones, en el área de presupuestos (su ruta es /plan/proyecciones).
  "tests/a11y/projections.a11y.ts": "presupuestos",
  // 006 PR B (T070; research R16): Planes, con su área.
  "tests/a11y/outings.a11y.ts": "planes",
  // 006-T068 (FR-040a): la tarjeta del plan en curso en Inicio, del área de planes.
  "tests/a11y/home-plan.a11y.ts": "planes",
  // 007 T077a (F142-3): Recurrentes, con su área.
  "tests/a11y/recurrences.a11y.ts": "recurrentes",
  // 007 PR C (menor 7 de la revisión del PR #167): los Atajos con datos (la lista, el tope y Anotar con la fila).
  "tests/a11y/presets.a11y.ts": "atajos",
};
export const ROUTES_FILE = "tests/a11y/routes.a11y.ts";
/**
 * Las áreas del registro (tests/a11y/route-registry.ts, `ROUTE_AREAS` y `routeArea`), que routes.a11y.ts filtra con
 * `A11Y_ROUTE_AREAS`. Opción C del gestor: los casos de /metas, /plan, /balance y /cuenta/pareja (e /invitacion) van con su
 * área; el núcleo (acceso, Inicio, Actividad, detalle, Anotar, /cuenta, exportación) solo con lo compartido o el núcleo.
 */
export const ROUTE_AREAS = ["nucleo", "metas", "presupuestos", "balance", "pareja", "planes", "recurrentes"];
const ALL = Object.keys(FILES);
const ofArea = (...areas) => ALL.filter((file) => areas.includes(FILES[file]));

/**
 * Compartidos dentro de una carpeta de área (revisión del PR #70, F70-1..3). Los importa el layout, el shell, Inicio, Actividad,
 * Anotar, la exportación u otra área, así que un cambio en ellos cambia pantallas fuera de su área: corren todo. Salen de la
 * guardia de imports de tests/a11y-select.test.ts, que falla y dice qué archivo añadir aquí cuando un archivo de área lo importa
 * otra área, el layout o un archivo compartido. Van antes que las áreas.
 */
const SHARED = [
  // F70-1: cargas de pareja que consumen el layout global, Inicio, Actividad, Balance, Plan, Metas y Anotar.
  /^src\/features\/couple\/(?:shared-load|load|invitation-return|intent|sensitive-confirmation)\.tsx?$/, /^src\/lib\/db\/couple\.ts$/,
  // F70-2: lecturas y escrituras de gastos compartidos (alimentan loadBalance, Inicio y Actividad). Sin fila propia: todo
  // src/features/expenses/ (también goal-funding/) es compartido por defecto, porque lo importan Anotar y Actividad.
  /^src\/lib\/db\/(?:shared-expenses|couple-reads|reclassify)\.ts$/, /^src\/domain\/allocations\//,
  // F70-4: errors.ts no es como la copy: tiene lógica (mapDbError, detailOf, DbError: 401, red, conflictos) que decide el
  // estado de pantallas de todas las áreas, como la redirección a iniciar sesión de goals/load.ts y couple/shared-load.ts.
  /^src\/lib\/db\/errors\.ts$/,
  // F70-3: el tema y la cuenta que aplica el layout (AccountProvider, ThemeController) y el botón de cuenta del shell.
  /^src\/features\/account\/(?:account-context|theme-controller|account-button|account-ui|limit-note|load-account)\.tsx?$/,
  /^src\/lib\/db\/profile\.ts$/, /^src\/features\/auth\/auth-frame\.tsx$/,
  // Balance: acciones registradas en el layout, el panel de Inicio, el detalle de liquidación de Actividad y su dominio.
  /^src\/features\/balance\/(?:actions|saved|balance-panel|settle-sheet|settlement-detail|shared-balance|bar-geometry)\.tsx?$/,
  /^src\/domain\/balances\//, /^src\/lib\/db\/settlements\.ts$/,
  // Metas: la pila y las tarjetas de Inicio, las filas y el formato de Actividad, las cargas de Inicio y las acciones del
  // layout; con ellas, su dominio y su capa de datos (y las migraciones de metas, que la alimentan). La exportación y
  // planning.ts, que la importa, también.
  /^src\/features\/goals\/(?:actions|goal-actions|format|goal-entry-row|goal-stack|goal-card|goal-journey|goal-ribbon|goal-sheet-frame|load|funding-load|members|types)\.tsx?$/,
  /^src\/domain\/goals\//, /^src\/lib\/db\/(?:goals|goal-usage|metrics|planning|export)\.ts$/, /^supabase\/migrations\/[^/]*_goal[^/]*\.sql$/,
  // 006 PR B: Planes en el layout (la fila «Plan» de Anotar y el campo de Editar gasto), en Actividad (el plan de cada fila)
  // y en Mover a Pareja, con lo que esos archivos importan (formato, hoja de crear, lecturas y escrituras, dominio).
  /^src\/features\/outings\/(?:actions|expense-plans|plans-load|http-sources|model|outing-picker|format|outing-form-sheet|outing-sheet-frame)\.tsx?$/,
  /^src\/domain\/outings\/suggest\.ts$/, /^src\/lib\/db\/outings\.ts$/,
  // 006-T068 (FR-040a): la tarjeta del plan en curso en Inicio, con su carga y el estado del presupuesto que pinta (como el
  // dominio de metas, que pinta la pila de Inicio).
  /^src\/features\/outings\/home-load\.ts$/, /^src\/domain\/budgets\//,
  // D4: la continuidad `plan-photo-{id}`, que también envuelve la franja de la tarjeta de Inicio.
  /^src\/features\/outings\/plan-morph\.tsx$/,
  // D9: el origen recordado de la tarjeta de Inicio (su enlace) y el «Volver» del detalle.
  /^src\/features\/outings\/plan-journey\.tsx$/,
  // 007 PR A2b (T077a; T075): el detalle de Actividad lee qué instancia cumple un movimiento (07·13) con la capa de datos de
  // Recurrentes. Su cambio puede romper Actividad: pide todo, como las demás lecturas compartidas.
  /^src\/lib\/db\/recurrences\.ts$/,
  // 007 PR B1 (T090; T092a): el módulo «Por confirmar» de Inicio y los recuentos de la tarjeta de /plan leen y descartan con
  // pending-load y pending-actions, que Inicio y /plan importan, con lo que ellos importan (load, model, rule-payload,
  // rule-input y el dominio de Recurrentes).
  /^src\/features\/recurrences\/(?:pending-load|pending-actions|pending-model|load|model|rule-payload|rule-input)\.ts$/,
  /^src\/domain\/recurrences\//,
  // 007 PR C (T110a): los Atajos viven en Anotar, que es compartida. La fila (src/features/expenses/, ya compartido por
  // defecto), lo que importa (model, load), la hoja del atajo que abre el detalle de Actividad, el dominio, la capa de
  // datos y la migración piden el registro completo.
  /^src\/features\/presets\//, /^src\/domain\/presets\//, /^src\/lib\/db\/presets\.ts$/, /^supabase\/migrations\/[^/]*_capture_presets[^/]*\.sql$/,
];

/**
 * Las áreas: qué archivos de código piden qué archivos a11y (files) y qué áreas del registro (routes). Gana la primera fila
 * que encaja. Lo que la guardia de imports encontró compartido está antes, en SHARED.
 */
const AREAS = [
  // Las métricas del dominio alimentan Metas y Plan/Análisis (regla 4 de e2e-select.mjs).
  { why: "métricas: metas y presupuestos", files: ofArea("metas", "gasto con meta", "presupuestos"), routes: ["metas", "presupuestos"],
    rules: [/^src\/domain\/metrics\//] },
  { why: "área de metas", files: ofArea("metas", "gasto con meta"), routes: ["metas"], rules: [/^src\/app\/\(app\)\/metas\//, /^src\/features\/goals\//] },
  // 006 PR B: las cifras de Planes usan el estado del presupuesto (budgetState, displayedPercent; Q8): su dominio pide las dos.
  { why: "estado del presupuesto: presupuestos y Planes", files: ofArea("presupuestos", "planes"), routes: ["presupuestos", "planes"],
    rules: [/^src\/domain\/budgets\//] },
  // 007 T077a (F142-3): Recurrentes. Su ruta va ANTES que la de presupuestos, que se lleva todo plan/. La tarjeta de /plan
  // (07·7) solo importa la copy, así que sigue en presupuestos. Las migraciones de metas (también goal_status_events) ya son
  // compartidas; las pruebas pgTAP de recurrencias, que serían neutras, piden el área porque cambian lo que el servidor rechaza.
  { why: "área de Recurrentes", files: ofArea("recurrentes"), routes: ["recurrentes"], rules: [
    /^src\/app\/\(app\)\/plan\/recurrentes\//, /^src\/features\/recurrences\//, /^src\/domain\/recurrences\//, /^src\/lib\/db\/recurrences\.ts$/,
    /^supabase\/migrations\/[^/]*_recurring[^/]*\.sql$/, /^supabase\/tests\/[^/]*_recurring[^/]*\.sql$/,
  ] },
  { why: "área de presupuestos", files: ofArea("presupuestos"), routes: ["presupuestos"], rules: [
    /^src\/app\/\(app\)\/plan\//, /^src\/features\/plan\//, /^src\/features\/analysis\//,
    /^src\/domain\/analysis\//, /^src\/lib\/db\/budgets\.ts$/,
    // 009 PR B · T032: la capa de pantalla de Créditos (la ruta ya cae en plan/). El dominio y el adaptador los importa la exportación, que es compartida.
    /^src\/features\/credits\//, /^supabase\/migrations\/[^/]*_budget[^/]*\.sql$/,
    // 010 PR B · T031: la capa de pantalla de Patrimonio (la ruta ya cae en plan/). Su dominio y su adaptador los importa la exportación.
    /^src\/features\/net-worth\//,
    // 011 PR B · T030: la capa de pantalla de Flujo (la ruta ya cae en plan/). Su dominio y su adaptador los importa la exportación.
    /^src\/features\/cash-flow\//,
    // 012 PR B · T031: la capa de pantalla de Proyecciones. Su dominio y su adaptador los importa la exportación.
    /^src\/features\/projections\//,
  ] },
  // 006 PR B (T070; research R16): el área de Planes. Las cifras usan budgetState y displayedPercent (Q8) de presupuestos,
  // pero un cambio en src/domain/outings solo cambia Planes.
  { why: "área de Planes", files: ofArea("planes"), routes: ["planes"], rules: [
    /^src\/app\/\(app\)\/actividad\/planes\//, /^src\/app\/api\/planes\//, /^src\/features\/outings\//, /^src\/domain\/outings\//, /^src\/lib\/db\/outings\.ts$/,
    /^supabase\/migrations\/[^/]*_outings[^/]*\.sql$/,
  ] },
  { why: "área de Balance", files: ofArea("balance"), routes: ["balance"], rules: [/^src\/app\/\(app\)\/balance\//, /^src\/features\/balance\//] },
  { why: "área de pareja", files: ofArea("pareja"), routes: ["pareja"], rules: [
    /^src\/app\/\(app\)\/cuenta\/pareja\//, /^src\/app\/invitacion\//, /^src\/features\/couple\//, /^src\/domain\/couple\//,
    /^src\/lib\/db\/invitation-token\.ts$/,
  ] },
  // Núcleo: acceso y Mi cuenta (fuera de pareja, que va antes).
  { why: "núcleo del registro", files: [], routes: ["nucleo"], rules: [
    /^src\/features\/auth\//, /^src\/app\/\(auth\)\//, /^src\/app\/auth\//, /^src\/features\/account\//, /^src\/app\/\(app\)\/cuenta\//,
  ] },
];
/**
 * Neutros: no cambian lo que audita ningún archivo a11y. `src/lib/copy/es.ts` es neutro como en E2E (decisión del gestor,
 * 11 nov 2026): todo PR lo toca. Riesgo aceptado: un cambio de copy que afecte nombres accesibles de otra área no se detecta
 * en el gate; lo cubren la revisión y el barrido completo al cerrar cada etapa. Otro archivo de src/lib/copy/ es compartido.
 * Si es.ts cambia y la selección queda vacía (sin ningún área), corre todo (ver selectA11y). `src/lib/db/errors.ts` NO tiene
 * ese trato: está en SHARED (F70-4).
 */
const NEUTRAL = [
  /\.md$/, /^docs\//, /^specs\//, /^tests\/e2e\//, /^tests\/evidence\//, /\.test\.tsx?$/, /^supabase\/tests\//,
  /^src\/lib\/copy\/es\.ts$/,
  /^scripts\/(?:backup|restore|order-restore|dev-target\/)/, /^tests\/support\/(?:corrupt-restore|restore)-[^/]+\.mjs$/,
];

/** Neutros solo junto a un área: si cambian y la selección queda vacía, corre todo. */
const NEUTRAL_WITH_AREA = ["src/lib/copy/es.ts"];
const normalize = (path) => String(path).trim().replace(/\\/g, "/").replace(/^\.\//, "");

/** Qué pide un archivo: archivos a11y y áreas del registro, nada (neutro) o todo (`all`: compartido o sin clasificar). */
export function classify(path) {
  if (path === ROUTES_FILE) return { files: [ROUTES_FILE], routes: ROUTE_AREAS, why: "cambia routes.a11y.ts: todo el registro" };
  if (path in FILES) return { files: [path], routes: [], why: "cambia el propio archivo a11y" };
  if (SHARED.some((rule) => rule.test(path))) return { files: ALL, routes: ROUTE_AREAS, why: "compartido (lo importan otras áreas o el layout)", all: true };
  for (const area of AREAS) if (area.rules.some((rule) => rule.test(path))) return { files: area.files, routes: area.routes, why: area.why };
  if (NEUTRAL.some((rule) => rule.test(path))) return { files: [], routes: [], why: "neutro" };
  return { files: ALL, routes: ROUTE_AREAS, why: "compartido o sin clasificar", all: true };
}

const label = (files, routes, all) => {
  if (all) return "Todos";
  const names = files.filter((file) => file !== ROUTES_FILE).map((file) => file.replace("tests/a11y/", ""));
  if (routes.length) names.push(`registro (${routes.length === ROUTE_AREAS.length ? "completo" : routes.join(", ")})`);
  return names.join(" y ");
};

/**
 * Los archivos a11y (y las áreas del registro) de una lista de archivos cambiados. `changed === null`: la base no se pudo
 * calcular (regla 4). `exists` dice si un archivo existe en el commit (por defecto, el disco). `routeAreas`: `null` = todo
 * el registro; si no, las áreas para `A11Y_ROUTE_AREAS`. `skip`: ningún archivo que correr (solo neutros).
 */
export function selectA11y(changed, exists = existsSync) {
  const wanted = new Set();
  const areas = new Set();
  const reasons = [];
  if (changed === null) {
    ALL.forEach((file) => wanted.add(file));
    ROUTE_AREAS.forEach((area) => areas.add(area));
    reasons.push("Todos: no se pudo calcular la base del PR (regla 4).");
  } else {
    const byReason = new Map();
    for (const path of changed.map(normalize).filter(Boolean)) {
      const { files, routes, why, all } = classify(path);
      if (files.length === 0 && routes.length === 0) continue;
      files.forEach((file) => wanted.add(file));
      routes.forEach((area) => areas.add(area));
      if (routes.length) wanted.add(ROUTES_FILE);
      const key = `${label(files, routes, all)} (${why})`;
      byReason.set(key, [...(byReason.get(key) ?? []), path]);
    }
    for (const [key, paths] of byReason) reasons.push(`${key}: ${paths.slice(0, 5).join(", ")}${paths.length > 5 ? ` y ${paths.length - 5} más` : ""}.`);
    // Revisión del gestor del PR #70: es.ts es neutro solo junto a un área. Si cambió y nada más pidió archivos (el PR solo
    // toca la copy, o la copy y neutros), corre todo: es el caso más arriesgado para los nombres accesibles.
    const conditional = NEUTRAL_WITH_AREA.filter((path) => changed.map(normalize).includes(path));
    if (byReason.size === 0 && conditional.length) {
      ALL.forEach((file) => wanted.add(file));
      ROUTE_AREAS.forEach((area) => areas.add(area));
      reasons.push(`Todos: el PR cambia ${conditional.join(" y ")} sin tocar ningún área (regla 3).`);
    } else if (byReason.size === 0) reasons.push("Ninguno: el PR solo toca archivos neutros (regla 3).");
  }
  const files = ALL.filter((file) => wanted.has(file));
  const missing = files.filter((file) => !exists(file));
  const run = files.filter((file) => !missing.includes(file));
  const routeAreas = !wanted.has(ROUTES_FILE) || ROUTE_AREAS.every((area) => areas.has(area)) ? null : ROUTE_AREAS.filter((area) => areas.has(area));
  return { files, run, missing, routeAreas, skip: run.length === 0, all: files.length === ALL.length && routeAreas === null, reasons };
}

/** Archivos cambiados respecto de la base, o `null` si no hay base o git falla (clon superficial, evento sin PR). */
export function changedFiles(base, git = (args) => execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] })) {
  if (!base) return null;
  try {
    return git(["diff", "--name-only", `${base}...HEAD`]).split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  } catch {
    return null;
  }
}

/** El resumen del job: qué archivos a11y corrieron, por qué y cuáles previstos todavía no existen. */
export function summary(result) {
  return [
    "### Accesibilidad de nivel ligero del PR (selector por área, contracts/ci.md)",
    "",
    ...(result.skip ? ["- Ninguno: el job `a11y-session` se salta Supabase, el build y axe (solo archivos neutros)"] : []),
    ...result.run.map((file) => `- Corre: \`${file}\`${file === ROUTES_FILE ? ` — registro: ${result.routeAreas ? `solo ${result.routeAreas.join(", ")}` : "completo"}` : ""}`),
    ...ALL.filter((file) => !result.files.includes(file)).map((file) => `- No corre: \`${file}\` (el PR no toca su área)`),
    ...result.missing.map((file) => `- \`${file}\`: todavía no existe; no se pasa ni se da por aprobado`),
    "",
    "Por qué:",
    ...result.reasons.map((reason) => `- ${reason}`),
    "",
  ].join("\n");
}

function main(argv) {
  const index = argv.indexOf("--base");
  const base = index >= 0 ? argv[index + 1] ?? "" : "";
  let result;
  try {
    result = selectA11y(changedFiles(base));
  } catch {
    // Un fallo del script nunca deja fuera un archivo: todos los existentes (regla 4).
    result = selectA11y(null);
    result.reasons.push("Todos: el selector falló (regla 4).");
  }
  const text = summary(result);
  process.stderr.write(`${text}\n`);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`);
  // `route_areas` vacío = todo el registro; `skip=true` = ningún archivo (el job `a11y-session` salta
  // Supabase, el build y axe).
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `files=${result.run.join(" ")}\nroute_areas=${(result.routeAreas ?? []).join(" ")}\nskip=${result.skip}\n`);
  process.stdout.write(`${result.run.join(" ")}\n`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main(process.argv.slice(2));
