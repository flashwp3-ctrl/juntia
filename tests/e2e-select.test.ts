// @vitest-environment node
// 004 PR B · T032 — capa: unidad de scripts/ (como la prueba del guardia), proyecto `components`.
// Criterio literal (tasks.md, T032): «las fixtures de contracts/ci.md (PR B con y sin selector, C, D, E, exportación aislada,
// Anotar aislado, `src/components/`, solo documentación, sin clasificar, base ausente) y la regla de specs que todavía no
// existen (no se pasan; el resumen las anota)». Cumple: F64-5.
// Si un PR real no da lo que su fixture espera, se corrige el mapa del selector o el fixture, nunca a mano en el workflow.
// 007 PR B1 · T092a (F142-3): la spec 6 (Recurrentes). Los fixtures históricos se reescriben con las seis (ninguno pierde una
// spec que pedía); los nuevos, abajo, con el conjunto completo; y dos guardias: el snapshot inmutable de 0b1fb13 (cada archivo
// histórico pide al menos lo de antes) y el cierre de imports de las rutas que recorre la spec 6 (todo pide la 6 o todas).
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { changedFiles, selectSpecs, SPECS, summary } from "../scripts/e2e-select.mjs";
import { selectSpecs as selectAt0b1fb13 } from "./fixtures/e2e-select-0b1fb13.mjs";
import { importSpecifiers, resolveImport, unfollowableImports } from "./support/import-graph.mjs";

type Selection = { specs: number[]; run: string[]; missing: number[]; all: boolean; reasons: string[] };
const select = selectSpecs as (changed: string[] | null, exists?: (path: string) => boolean) => Selection;
const files = SPECS as Record<number, string>;
// Hoy (PR B): existen las specs 1, 2, 3 y 5; la 4 nace en el PR C.
const beforeC = (path: string) => path !== files[4];
const afterC = () => true;

const PR_B = ["src/app/(app)/plan/(resumen)/page.tsx", "src/features/plan/plan-screen.tsx", "src/features/plan/budget-sheet.tsx", "src/domain/budgets/index.ts",
  "src/lib/db/budgets.ts", "src/lib/copy/es.ts", "src/lib/db/errors.ts", "tests/e2e/budgets.e2e.ts"];
const PR_C = ["src/app/(app)/metas/page.tsx", "src/app/(app)/metas/[id]/page.tsx", "src/features/goals/goal-card.tsx", "src/domain/goals/index.ts",
  "src/lib/db/goals.ts", "src/features/home/home-view.tsx", "src/features/activity/activity-view.tsx", "src/lib/copy/es.ts", "tests/e2e/goals.e2e.ts"];
const PR_D = ["src/features/expenses/goal-funding/funding-ledger.tsx", "src/features/expenses/annotate-sheet.tsx", "src/lib/db/goal-usage.ts",
  "src/lib/db/errors.ts", "src/lib/copy/es.ts", "tests/e2e/goals.e2e.ts"];
const PR_E = ["src/app/(app)/plan/analisis/page.tsx", "src/features/analysis/analysis-screen.tsx", "src/domain/analysis/index.ts",
  "src/domain/metrics/index.ts", "src/lib/db/export.ts", "src/lib/copy/es.ts", "tests/e2e/budgets.e2e.ts"];
const SIX = [1, 2, 3, 4, 5, 6];

describe("selector de specs E2E por área (contracts/ci.md, F64-5)", () => {
  // 007 B1: donde se esperaban «todas», ahora son las seis. Inicio, Actividad, Anotar, goal-funding, la copy, errors.ts y la
  // tarjeta de /plan están en el cierre de imports de la spec 6 y suman la 6 a lo que ya pedían (RECURRENCES_DEPS).
  it.each([
    ["PR B con el selector (toca scripts/ y .github/): las existentes por la regla 6, la 4 anotada", [...PR_B, "scripts/e2e-select.mjs", ".github/workflows/ci.yml"], beforeC, SIX, [4], true],
    ["PR B sin el selector (una corrección posterior del área)", PR_B, beforeC, [1, 2, 3, 5, 6], [], false],
    ["PR C (Inicio y Actividad suman la 6)", PR_C, afterC, [1, 2, 3, 4, 6], [], false],
    ["PR D (Anotar y goal-funding suman la 6)", PR_D, afterC, [1, 2, 3, 4, 6], [], false],
    ["PR E (métricas: las dos áreas; export.ts, sin clasificar, pide todas)", PR_E, afterC, SIX, [], true],
    ["un cambio en src/components/ dentro de un PR de área", [...PR_C, "src/components/ui/button.tsx"], afterC, SIX, [], true],
    ["exportación aislada", ["src/lib/db/export.ts"], afterC, SIX, [], true],
    ["un archivo de axe (decisión del gestor, PR #69)", ["tests/a11y/goal-expense.a11y.ts", "tests/a11y/goals.a11y.ts"], afterC, [1, 2, 3], [], false],
    ["PR D con su archivo de axe", [...PR_D, "tests/a11y/goal-expense.a11y.ts"], afterC, [1, 2, 3, 4, 6], [], false],
    ["tests/support/ sigue siendo compartido", ["tests/support/rsc-capture.ts"], afterC, SIX, [], true],
    ["Anotar aislado", ["src/features/expenses/annotate-sheet.tsx"], afterC, [1, 2, 3, 4, 6], [], false],
    ["solo documentación", ["docs/TESTING.md", "specs/004-presupuestos-y-metas/evidence.md", "README.md"], afterC, [1, 2, 3], [], false],
    ["Balance (neutro) y la copy: los importa Inicio, así que suman la 6", ["src/features/balance/balance-panel.tsx", "src/lib/copy/es.ts"], afterC, [1, 2, 3, 6], [], false],
    ["un archivo sin clasificar", ["src/features/nueva-cosa/rara.tsx"], afterC, SIX, [], true],
    ["migración y prueba SQL de presupuestos", ["supabase/migrations/20261120000100_budget_fix.sql", "supabase/tests/12_budgets.test.sql"], afterC, [1, 2, 3, 5], [], false],
    ["migración y prueba SQL de metas", ["supabase/migrations/20261120000200_goal_fix.sql", "supabase/tests/13_goals.test.sql"], afterC, [1, 2, 3, 4], [], false],
    ["una migración que no es de metas ni de presupuestos", ["supabase/migrations/20261120000300_couple_fix.sql"], afterC, SIX, [], true],
    ["la meta inmersiva", ["src/app/(app)/metas/[id]/page.tsx"], afterC, [1, 2, 3, 4], [], false],
  ] as const)("%s", (_name, changed, exists, specs, missing, all) => {
    const result = select([...changed], exists);
    expect(result.specs).toEqual(specs);
    expect(result.missing).toEqual(missing);
    expect(result.all).toBe(all);
    expect(result.run).toEqual(specs.filter((spec) => !missing.includes(spec as never)).map((spec) => files[spec]));
    expect(result.reasons.length).toBeGreaterThan(0);
  });

  it("base ausente (clon superficial, evento sin PR o fallo de git): todas las existentes, con la 4 anotada", () => {
    expect(changedFiles(null, () => "")).toBeNull();
    expect(changedFiles("origin/main", () => { throw new Error("fatal: bad revision"); })).toBeNull();
    expect(changedFiles("origin/main", () => "src/lib/db/budgets.ts\n\nREADME.md\n")).toEqual(["src/lib/db/budgets.ts", "README.md"]);
    const result = select(null, beforeC);
    expect(result).toMatchObject({ specs: SIX, missing: [4], all: true });
    expect(result.run).toEqual([files[1], files[2], files[3], files[5], files[6]]);
  });

  it("una spec prevista que todavía no existe nunca se pasa a Playwright ni se da por aprobada: el resumen la anota", () => {
    const result = select(PR_C, beforeC);
    expect(result.run).not.toContain(files[4]);
    expect(result.missing).toEqual([4]);
    const text = summary(result) as string;
    expect(text).toContain("Spec 4: todavía no existe");
    for (const spec of [1, 2, 3]) expect(text).toContain(files[spec]);
    // 007 B1: la spec 6 prevista sin archivo en el commit tampoco se pasa, y «todas» sigue siendo «todas».
    const without6 = select(null, (path) => path !== files[6]);
    expect(without6).toMatchObject({ specs: SIX, missing: [6], all: true });
    expect(summary(without6) as string).toContain("Spec 6: todavía no existe");
  });

  it("las rutas de Windows se normalizan antes de clasificar", () => {
    expect(select(["src\\features\\plan\\plan-screen.tsx"], afterC).specs).toEqual([1, 2, 3, 5]);
    expect(select(["src\\features\\recurrences\\pending-list.tsx"], afterC).specs).toEqual([1, 2, 3, 6]);
  });

  // Revisión del gestor del PR #67 (5): una spec que no esté en el mapa no correría nunca, en silencio. Cada archivo
  // tests/e2e/*.e2e.ts del repositorio tiene que estar en SPECS (y SPECS no nombra rutas fuera de tests/e2e).
  it("SPECS cubre todas las specs E2E del repositorio", () => {
    // Recursivo (F67-3): una spec en un subdirectorio que no esté en SPECS también hace fallar la prueba.
    const onDisk = readdirSync("tests/e2e", { recursive: true, encoding: "utf8" }).map((name) => name.replace(/\\/g, "/"))
      .filter((name) => name.endsWith(".e2e.ts")).map((name) => `tests/e2e/${name}`);
    const mapped = Object.values(files);
    expect(onDisk.filter((path) => !mapped.includes(path))).toEqual([]);
    expect(mapped.every((path) => path.startsWith("tests/e2e/") && path.endsWith(".e2e.ts"))).toBe(true);
    // D3: el tope de seis specs E2E no cambia.
    expect(mapped).toHaveLength(6);
  });
});

// 007 PR B1 · T092a (F142-3): los archivos nuevos y exclusivos de Recurrentes piden 1–3 y la 6 por su regla de área
// (RECURRENCES_AREA, antes del fallback); los históricos que usa Recurrentes suman la 6 a lo que ya pedían (RECURRENCES_DEPS).
describe("spec 6 · Recurrentes (T092a; F142-3)", () => {
  it.each([
    ["src/features/recurrences/** (área nueva)", ["src/features/recurrences/pending-list.tsx", "src/features/recurrences/confirm-sheet.tsx"]],
    ["src/domain/recurrences/**", ["src/domain/recurrences/state.ts"]],
    ["la capa de datos", ["src/lib/db/recurrences.ts"]],
    ["las migraciones y pruebas *_recurring*", ["supabase/migrations/20261203120200_recurring_functions.sql", "supabase/tests/15a_recurring_tables.test.sql"]],
    ["las migraciones y pruebas *_home_dismissals*", ["supabase/migrations/20261208120000_home_dismissals.sql", "supabase/tests/15f_home_dismissals.test.sql"]],
    ["la propia spec", ["tests/e2e/recurrences.e2e.ts"]],
  ] as const)("%s → 1, 2, 3 y 6 por la regla explícita, no por el fallback", (_name, changed) => {
    const result = select([...changed], afterC);
    expect(result.specs).toEqual([1, 2, 3, 6]);
    expect(result.all).toBe(false);
    expect(result.reasons.some((reason) => reason.includes("área de Recurrentes"))).toBe(true);
  });

  it.each([
    ["las páginas bajo /plan/recurrentes/** (BUDGETS se conserva)", ["src/app/(app)/plan/recurrentes/page.tsx", "src/app/(app)/plan/recurrentes/por-confirmar/page.tsx", "src/app/(app)/plan/recurrentes/[id]/page.tsx"], [1, 2, 3, 5, 6]],
    ["Anotar (sigue en Metas y suma la 6)", ["src/features/expenses/annotate-sheet.tsx"], [1, 2, 3, 4, 6]],
    ["las escrituras y anulaciones de MVP-1 que usan las hojas (gastos)", ["src/features/expenses/actions.ts"], [1, 2, 3, 6]],
    ["las escrituras y anulaciones de MVP-1 que usan las hojas (metas)", ["src/features/expenses/goal-funding/funding-ledger.tsx"], [1, 2, 3, 4, 6]],
    ["la tarjeta de /plan", ["src/app/(app)/plan/(resumen)/page.tsx"], [1, 2, 3, 5, 6]],
    ["la tarjeta de /plan (su componente)", ["src/features/plan/plan-recurrences-card.tsx"], [1, 2, 3, 5, 6]],
    ["las migraciones compartidas *_goal_status_events.sql", ["supabase/migrations/20261203120100_goal_status_events.sql"], [1, 2, 3, 4, 6]],
    ["el módulo de Inicio (base neutra)", ["src/features/home/home-pending-module.tsx"], [1, 2, 3, 6]],
    ["Inicio (base neutra)", ["src/features/home/home-view.tsx"], [1, 2, 3, 6]],
    ["/actividad/[id], que ya caía en el fallback: sigue pidiendo las seis", ["src/app/(app)/actividad/[id]/page.tsx"], SIX],
    ["lo compartido (src/components/)", ["src/components/ui/button.tsx"], SIX],
    ["lo desconocido", ["src/features/nueva-cosa/rara.tsx"], SIX],
  ] as const)("%s", (_name, changed, specs) => {
    expect(select([...changed], afterC).specs).toEqual(specs);
  });

  it("un fallo del script o una base que no se calcula: las seis", () => {
    expect(select(null, afterC)).toMatchObject({ specs: SIX, all: true });
  });
});

// 007 PR C · T110a (F142-3): los Atajos. La fila y sus dependencias de interfaz piden 1–3, la 4 y la 6 (PRESETS_ROW), como
// annotate-sheet.tsx, que la renderiza; los datos los cubre la spec de Anotar (PRESETS_DATA), y el dominio y la capa de datos
// suman la 6 porque están en el cierre de imports de la spec 6. Lo nuevo sin regla cae en el fallback. Cada fixture fija su
// conjunto completo.
describe("Atajos (T110a; F142-3)", () => {
  it.each([
    ["la fila de Atajos", ["src/features/expenses/preset-row.tsx"], [1, 2, 3, 4, 6]],
    ["sus dependencias de interfaz (model)", ["src/features/presets/model.ts"], [1, 2, 3, 4, 6]],
    ["sus dependencias de interfaz (la lectura del layout)", ["src/features/presets/load.ts"], [1, 2, 3, 4, 6]],
    ["Anotar con la fila: lo mismo de antes", ["src/features/expenses/annotate-sheet.tsx"], [1, 2, 3, 4, 6]],
    ["el dominio (en el cierre de la spec 6)", ["src/domain/presets/index.ts"], [1, 2, 3, 6]],
    ["la capa de datos (en el cierre de la spec 6)", ["src/lib/db/presets.ts"], [1, 2, 3, 6]],
    ["la migración *_capture_presets*", ["supabase/migrations/20261210120000_capture_presets.sql"], [1, 2, 3]],
    ["la prueba pgTAP *_capture_presets*", ["supabase/tests/16_capture_presets.test.sql"], [1, 2, 3]],
    ["la hoja del atajo (sin regla: fallback)", ["src/features/presets/preset-form-sheet.tsx"], SIX],
    ["Mi cuenta › Atajos (sin regla: fallback)", ["src/app/(app)/cuenta/atajos/page.tsx"], SIX],
  ] as const)("%s", (_name, changed, specs) => {
    const result = select([...changed], afterC);
    expect(result.specs).toEqual(specs);
    expect(result.run).toHaveLength(specs.length);
  });

  it("la fila y los datos se piden por su regla, no por el fallback", () => {
    expect(select(["src/features/expenses/preset-row.tsx"], afterC).reasons.some((reason) => reason.includes("fila de Atajos"))).toBe(true);
    expect(select(["supabase/migrations/20261210120000_capture_presets.sql"], afterC).all).toBe(false);
  });
});

// 008 PR A · T001 (M-8; specs/008-presupuesto-integral/contracts/ci.md, «Selectores»). Criterio literal (tasks.md, T001):
// «cada ruta nueva selecciona solo la spec 5; [...] los archivos compartidos que el PR A tocará siguen pidiendo las seis (un
// caso lo afirma con src/lib/db/export.ts)». Cumple: M-8; FR-113.
describe("Distribución mensual (008 · T001; M-8)", () => {
  it.each([
    ["src/features/distribution/**", "src/features/distribution/distribution-view.tsx"],
    ["src/domain/distribution/**", "src/domain/distribution/resolve.ts"],
    ["la capa de datos", "src/lib/db/distribution.ts"],
    ["la migración *_distribution*", "supabase/migrations/20261211120000_distribution_tables.sql"],
    ["una prueba pgTAP *_distribution*", "supabase/tests/17_distribution.test.sql"],
    ["las pruebas pgTAP 17*_distribution*", "supabase/tests/17b_distribution_privacy.test.sql"],
    ["una prueba de integración *distribution*", "tests/integration/distribution-races.test.ts"],
    ["la restauración de la distribución (integración)", "tests/integration/restore-distribution.test.ts"],
    ["el soporte de integración distribution-*", "tests/integration/support/distribution-wrappers.ts"],
    ["el dataset", "tests/fixtures/distribution/dataset.ts"],
    ["la medición de F-1", "tests/perf/distribution/measure.mjs"],
  ] as const)("%s → solo la spec 5 (con las tres de siempre)", (_name, path) => {
    const result = select([path], afterC);
    expect(result.specs).toEqual([1, 2, 3, 5]);
    expect(result.all).toBe(false);
    expect(result.reasons.some((reason) => reason.includes("área de presupuestos"))).toBe(true);
  });

  it.each([
    ["la exportación (compartida)", "src/lib/db/export.ts", SIX],
    ["el ordenador de la restauración", "scripts/order-restore-data.mjs", SIX],
    ["vitest.config.mts", "vitest.config.mts", SIX],
    ["el soporte de integración que no es de la distribución", "tests/integration/support/locked-race.ts", SIX],
    ["una prueba de integración existente", "tests/integration/export.test.ts", SIX],
    ["la copy (neutra, la usa Recurrentes)", "src/lib/copy/es.ts", [1, 2, 3, 6]],
    ["errors.ts (neutro, lo usa Recurrentes)", "src/lib/db/errors.ts", [1, 2, 3, 6]],
  ] as const)("lo compartido que toca el PR A no cambia: %s", (_name, path, specs) => {
    expect(select([path], afterC).specs).toEqual(specs);
  });
});

// F142-3 · no regresión contra una referencia independiente: el snapshot de cada ruta del árbol de 0b1fb13 con el selector de
// ese commit, congelado en tests/fixtures/e2e-select-0b1fb13.mjs (copia byte a byte de `git show 0b1fb13:scripts/e2e-select.mjs`,
// comprobada por su hash de blob). Nunca se regenera desde el selector nuevo.
describe("no regresión: 0b1fb13 ⊆ hoy (F142-3)", () => {
  type Baseline = { commit: string; selector_blob: string; count: number; files: [string, number[]][] };
  const baseline = JSON.parse(readFileSync("tests/fixtures/e2e-select-baseline-0b1fb13.json", "utf8")) as Baseline;
  const SELECTOR_BLOB = "82e769bdeeb75f693a0326f17f68595b45275140";
  const blob = (bytes: Buffer) => createHash("sha1").update(`blob ${bytes.length}\0`).update(bytes).digest("hex");
  // El árbol de 0b1fb13 solo está con la historia completa: en local, o en un checkout con fetch-depth 0.
  const git = (args: string[]) => { try { return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }); } catch { return null; } };
  const tree = git(["ls-tree", "-r", "--name-only", "-z", "0b1fb13"]);

  it("el snapshot no está vacío, es de 0b1fb13 y su selector congelado es el de ese commit (hash del blob)", () => {
    expect(baseline.commit).toBe("0b1fb13");
    expect(baseline.count).toBe(2609);
    expect(baseline.files).toHaveLength(baseline.count);
    expect(baseline.selector_blob).toBe(SELECTOR_BLOB);
    expect(blob(readFileSync("tests/fixtures/e2e-select-0b1fb13.mjs"))).toBe(SELECTOR_BLOB);
  });

  it("sus selecciones salen del selector original de 0b1fb13, ruta por ruta", () => {
    const original = selectAt0b1fb13 as (changed: string[], exists: () => boolean) => Selection;
    const drift = baseline.files.filter(([path, specs]) => JSON.stringify(original([path], () => true).specs) !== JSON.stringify(specs));
    expect(drift).toEqual([]);
  });

  it.runIf(tree !== null)("contiene exactamente las rutas de `git ls-tree -r --name-only -z 0b1fb13` (con la historia disponible)", () => {
    const paths = tree!.split("\0").filter(Boolean);
    expect(paths.length).toBeGreaterThan(0);
    expect(baseline.files.map(([path]) => path)).toEqual(paths);
    expect(git(["rev-parse", "0b1fb13:scripts/e2e-select.mjs"])?.trim()).toBe(SELECTOR_BLOB);
  });

  it("cada archivo histórico pide hoy al menos lo que pedía (también los del fallback: las cinco ⊆ las seis)", () => {
    const lost = baseline.files.flatMap(([path, before]) => {
      const now = select([path], afterC).specs;
      const missing = before.filter((spec) => !now.includes(spec));
      return missing.length > 0 ? [`${path}: pierde ${missing.join(", ")}`] : [];
    });
    expect(lost).toEqual([]);
  });
});

// F142-3 · guardia de imports para E2E, como la de accesibilidad (F70-4): el cierre transitivo de los imports de las rutas que
// recorre la spec 6, con sus layout.tsx, pide la 6 (o todas). Un import que la guardia no puede seguir la hace fallar.
describe("guardia de imports de la spec 6 (T092a)", () => {
  const ENTRIES = [
    "src/app/layout.tsx", "src/app/(app)/layout.tsx",
    "src/app/(app)/plan/recurrentes/page.tsx", "src/app/(app)/plan/recurrentes/loading.tsx", "src/app/(app)/plan/recurrentes/nueva/page.tsx",
    "src/app/(app)/plan/recurrentes/por-confirmar/page.tsx", "src/app/(app)/plan/recurrentes/por-confirmar/loading.tsx",
    "src/app/(app)/(inicio)/page.tsx", "src/app/(app)/(inicio)/loading.tsx",
    "src/app/(app)/actividad/layout.tsx", "src/app/(app)/actividad/(movimientos)/page.tsx", "src/app/(app)/actividad/[id]/page.tsx",
  ];
  const seen = new Set<string>();
  const problems: string[] = [];
  const stack = [...ENTRIES];
  while (stack.length > 0) {
    const file = stack.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    const text = readFileSync(file, "utf8");
    problems.push(...(unfollowableImports(file, text) as string[]));
    for (const specifier of importSpecifiers(text) as string[]) {
      const target = resolveImport(file, specifier) as string | null;
      if (target && !seen.has(target)) stack.push(target);
    }
  }

  it("las rutas de la spec 6 existen y el cierre no está vacío", () => {
    expect(ENTRIES.filter((entry) => !seen.has(entry))).toEqual([]);
    expect(seen.size).toBeGreaterThan(100);
  });

  // 007 PR C (T110a): la guardia se amplía a la fila de Atajos. Anotar (en el layout) y el detalle de Actividad la traen al
  // cierre, con su dominio, su capa de datos y la hoja del atajo; todos piden la 6 (la prueba de abajo).
  it("el cierre incluye la fila de Atajos, su hoja, su dominio y su capa de datos", () => {
    expect(["src/features/expenses/preset-row.tsx", "src/features/presets/model.ts", "src/features/presets/load.ts", "src/features/presets/save-as-preset.tsx",
      "src/features/presets/preset-form-sheet.tsx", "src/domain/presets/index.ts", "src/lib/db/presets.ts"].filter((file) => !seen.has(file))).toEqual([]);
  });

  it("ningún import del cierre queda sin seguir", () => {
    expect(problems).toEqual([]);
  });

  it("todo el cierre pide la spec 6", () => {
    const missing = [...seen].sort().filter((file) => !select([file], afterC).specs.includes(6))
      .map((file) => `${file}: no pide la spec 6; añádelo a RECURRENCES_DEPS de scripts/e2e-select.mjs`);
    expect(missing).toEqual([]);
  });
});
