// @vitest-environment node
// Decisión de los fundadores del 11 nov 2026 (maestro §15.10, decisión 21) y decisiones del gestor (opción C para
// routes.a11y.ts; es.ts neutro) — capa: unidad de scripts/, como tests/e2e-select.test.ts. El selector de accesibilidad de
// nivel ligero por área (scripts/a11y-select.mjs): fixtures por área (y PR típicos de metas, plan y análisis), compartido,
// desconocido, sin base y solo documentación; el filtro del registro por área (route-registry.ts); el comando real con
// `--list`; y que el mapa cubra todos los tests/a11y/**/*.a11y.ts. Si un PR real no da lo que su fixture espera, se corrige el
// mapa del selector o el fixture, nunca a mano en el workflow.
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { changedFiles, classify, FILES, ROUTE_AREAS, ROUTES_FILE, selectA11y, summary } from "../scripts/a11y-select.mjs";
import { importers, importSpecifiers, resolveImport, sourceFiles, unfollowableImports } from "./support/import-graph.mjs";
import { registry, ROUTE_AREAS as REGISTRY_AREAS, routeArea, routeAreaFilter } from "./a11y/route-registry";

type Selection = { files: string[]; run: string[]; missing: string[]; routeAreas: string[] | null; skip: boolean; all: boolean; reasons: string[] };
const select = selectA11y as (changed: string[] | null, exists?: (path: string) => boolean) => Selection;
const ALL = Object.keys(FILES as Record<string, string>);
const exists = () => true;
const a = (...names: string[]) => names.map((name) => `tests/a11y/${name}.a11y.ts`);
/** El orden de FILES, para comparar sin depender del orden de las áreas. */
const ordered = (files: string[]) => ALL.filter((file) => files.includes(file));
/** 008 PR A · T002: en el mapa desde el PR A; el archivo lo crea el PR B (T061). */
const PLANNED_BY_PR_B = ["tests/a11y/distribution.a11y.ts"];

// PR típicos de P0-3 (contracts/ci.md): con la copy, que todo PR toca y es neutra. Después de la guardia de imports (F70), un
// PR de metas que toca su dominio, su capa de datos o lo que muestran Inicio y Actividad corre todo (ver los casos de abajo);
// el típico de pantallas y hojas de Metas sigue en su área.
const GOALS_PR = ["src/app/(app)/metas/(lista)/page.tsx", "src/app/(app)/metas/[id]/page.tsx", "src/features/goals/goals-screen.tsx",
  "src/features/goals/goal-immersive.tsx", "src/features/goals/contribute-sheet.tsx", "src/lib/copy/es.ts", "tests/e2e/goals.e2e.ts", "tests/a11y/goals.a11y.ts"];
// 006-T068: el dominio de presupuestos ya no va en el PR típico de plan: Inicio pinta el estado del presupuesto de un plan en
// curso, así que un cambio en él corre todo (caso de abajo), como el dominio de metas.
const PLAN_PR = ["src/app/(app)/plan/(resumen)/page.tsx", "src/features/plan/plan-screen.tsx", "src/features/plan/budget-sheet.tsx",
  "src/lib/db/budgets.ts", "src/lib/copy/es.ts", "tests/e2e/budgets.e2e.ts", "tests/a11y/plan.a11y.ts"];
const ANALYSIS_PR = ["src/app/(app)/plan/analisis/page.tsx", "src/features/analysis/analysis-screen.tsx", "src/domain/analysis/index.ts",
  "src/domain/metrics/index.ts", "src/lib/copy/es.ts", "tests/e2e/budgets.e2e.ts"];

describe("selector de accesibilidad de nivel ligero por área (decisión de los fundadores del 11 nov 2026)", () => {
  // [nombre, archivos cambiados, archivos a11y esperados, áreas del registro (null = completo)]
  it.each([
    ["PR típico de metas (con es.ts)", GOALS_PR, a("routes", "goals", "goal-expense"), ["metas"]],
    ["PR típico de plan (con es.ts)", PLAN_PR, a("routes", "plan", "analysis", "distribution", "credits", "net-worth", "cash-flow", "projections"), ["presupuestos"]],
    ["006-T068: PR de plan que toca el dominio de presupuestos: todos (Inicio pinta el estado del presupuesto de un plan)", [...PLAN_PR, "src/domain/budgets/index.ts"], ALL, null],
    ["PR típico de análisis (métricas del dominio, sin exportación)", ANALYSIS_PR, a("routes", "goals", "goal-expense", "plan", "analysis", "distribution", "credits", "net-worth", "cash-flow", "projections"), ["metas", "presupuestos"]],
    ["PR de análisis que toca la exportación: todos", [...ANALYSIS_PR, "src/lib/db/export.ts"], ALL, null],
    ["PR de metas que toca su capa de datos o su dominio: todos (Inicio y Actividad los cargan)", [...GOALS_PR, "src/lib/db/goals.ts", "src/domain/goals/index.ts"], ALL, null],
    ["la tarjeta de meta (también en la pila de Inicio): todos", ["src/features/goals/goal-card.tsx"], ALL, null],
    ["gasto con meta (lo importan Anotar y Actividad): todos", ["src/features/expenses/goal-funding/funding-ledger.tsx", "src/lib/db/goal-usage.ts"], ALL, null],
    ["Balance (su pantalla)", ["src/features/balance/balance-screen.tsx", "src/app/(app)/balance/page.tsx"], a("routes", "balance"), ["balance"]],
    ["el panel de Balance (también en Inicio): todos", ["src/features/balance/balance-panel.tsx"], ALL, null],
    ["pareja", ["src/features/couple/invite-sheet.tsx", "src/app/invitacion/page.tsx"], a("routes", "couple"), ["pareja"]],
    ["gastos compartidos (los importan Anotar y Actividad): todos", ["src/features/expenses/split-editor.tsx"], ALL, null],
    // F70-1: las cargas de pareja las consumen el layout, Inicio, Actividad, Balance y Anotar.
    ["F70-1: couple/shared-load.ts es compartido", ["src/features/couple/shared-load.ts"], ALL, null],
    ["F70-1: couple/load.ts (layout global) es compartido", ["src/features/couple/load.ts"], ALL, null],
    ["F70-1: lo exclusivo de Mi pareja conserva su área", ["src/features/couple/partner-screen.tsx"], a("routes", "couple"), ["pareja"]],
    // F70-2: alimentan loadBalance, Inicio y Actividad.
    ["F70-2: lib/db/shared-expenses.ts es compartido", ["src/lib/db/shared-expenses.ts"], ALL, null],
    ["F70-2: lib/db/couple-reads.ts es compartido", ["src/lib/db/couple-reads.ts"], ALL, null],
    // F70-3: el tema que aplica el layout.
    ["F70-3: account/account-context.tsx (AccountProvider) es compartido", ["src/features/account/account-context.tsx"], ALL, null],
    ["F70-3: account/theme-controller.ts es compartido", ["src/features/account/theme-controller.ts"], ALL, null],
    ["F70-3: lo exclusivo de Mi cuenta conserva el núcleo", ["src/features/account/theme-selector.tsx"], a("routes"), ["nucleo"]],
    ["núcleo: acceso y cuenta", ["src/features/auth/sign-in-form.tsx", "src/app/(app)/cuenta/perfil/page.tsx"], a("routes"), ["nucleo"]],
    ["exportación aislada: todos (la importa la ruta de API)", ["src/lib/db/export.ts"], ALL, null],
    ["migración de metas: todos (alimenta la capa de datos que cargan Inicio y Actividad)", ["supabase/migrations/20261120000200_goal_fix.sql"], ALL, null],
    ["migración de presupuestos", ["supabase/migrations/20261120000100_budget_fix.sql"], a("routes", "plan", "analysis", "distribution", "credits", "net-worth", "cash-flow", "projections"), ["presupuestos"]],
    ["un archivo a11y de área cambiado corre solo ese archivo", ["tests/a11y/balance.a11y.ts"], a("balance"), null],
    ["routes.a11y.ts cambiado: el registro completo", ["tests/a11y/routes.a11y.ts"], a("routes"), null],
    ["dos áreas suman sus archivos y sus áreas del registro", [...GOALS_PR, ...PLAN_PR], a("routes", "goals", "goal-expense", "plan", "analysis", "distribution", "credits", "net-worth", "cash-flow", "projections"), ["metas", "presupuestos"]],
    ["src/components/ es compartido", [...GOALS_PR, "src/components/ui/button.tsx"], ALL, null],
    ["el shell es compartido", ["src/app/(app)/layout.tsx"], ALL, null],
    ["globals.css es compartido", ["src/app/globals.css"], ALL, null],
    ["otro archivo de src/lib/copy/ es compartido", ["src/lib/copy/en.ts"], ALL, null],
    // F70-4: errors.ts tiene lógica (401, red, conflictos) que decide el estado de pantallas de todas las áreas: compartido.
    ["errors.ts con un área: todos", [...PLAN_PR, "src/lib/db/errors.ts"], ALL, null],
    ["solo errors.ts: todos", ["src/lib/db/errors.ts"], ALL, null],
    ["errors.ts con es.ts y neutros: todos", ["src/lib/db/errors.ts", "src/lib/copy/es.ts", "docs/TESTING.md"], ALL, null],
    ["tests/support/ es compartido", ["tests/support/seed.ts"], ALL, null],
    ["el registro de rutas es compartido", ["tests/a11y/route-registry.ts"], ALL, null],
    ["el workflow es compartido", [".github/workflows/ci.yml"], ALL, null],
    ["el propio selector es compartido", ["scripts/a11y-select.mjs"], ALL, null],
    ["Anotar es compartido (lo auditan routes, couple-shared y goal-expense)", ["src/features/expenses/annotate-sheet.tsx"], ALL, null],
    ["Inicio es compartido (módulos de metas, Balance y gasto con meta)", ["src/features/home/home-view.tsx"], ALL, null],
    ["un archivo sin clasificar", ["src/features/nueva-cosa/rara.tsx"], ALL, null],
    // Revisión del gestor del PR #70 (1): src/features/shared/ es infraestructura de todas las áreas («Comprobar estado»).
    ["src/features/shared/use-write.ts es compartido", ["src/features/shared/use-write.ts"], ALL, null],
    ["src/features/shared/ dentro de un PR de gastos compartidos sigue siendo todo", ["src/features/expenses/split-editor.tsx", "src/features/shared/shared-row.tsx"], ALL, null],
    // Revisión del gestor del PR #70 (2): es.ts sin ningún área corre todo; con un área, sigue siendo neutro.
    ["solo es.ts: todos", ["src/lib/copy/es.ts"], ALL, null],
    ["es.ts con neutros (documentación y specs E2E): todos", ["src/lib/copy/es.ts", "docs/TESTING.md", "tests/e2e/goals.e2e.ts"], ALL, null],
    ["es.ts con un área: solo el área", ["src/lib/copy/es.ts", "src/features/balance/balance-screen.tsx", "docs/TESTING.md"], a("routes", "balance"), ["balance"]],
    ["una migración que no es de metas ni de presupuestos", ["supabase/migrations/20261120000300_couple_fix.sql"], ALL, null],
  ] as const)("%s", (_name, changed, expected, areas) => {
    const result = select([...changed], exists);
    expect(result.files).toEqual(ordered([...expected]));
    expect(result.run).toEqual(result.files);
    expect(result.missing).toEqual([]);
    expect(result.routeAreas).toEqual(areas === null ? null : [...areas]);
    expect(result.skip).toBe(false);
    expect(result.all).toBe(result.files.length === ALL.length && result.routeAreas === null);
    expect(result.reasons.length).toBeGreaterThan(0);
  });

  it.each([
    ["solo documentación", ["docs/TESTING.md", "specs/004-presupuestos-y-metas/contracts/ci.md", "README.md"]],
    ["solo specs E2E", ["tests/e2e/goals.e2e.ts"]],
    ["las pruebas de Vitest de tests/a11y no son del paso de axe", ["tests/a11y/job-selection.test.ts"]],
  ] as const)("neutros, nada: %s (el paso se salta)", (_name, changed) => {
    const result = select([...changed], exists);
    expect(result).toMatchObject({ files: [], run: [], skip: true, routeAreas: null });
    expect(summary(result) as string).toContain("Ninguno");
  });

  it("base ausente (clon superficial, evento sin PR o fallo de git): todos, con el registro completo", () => {
    expect(changedFiles(null, () => "")).toBeNull();
    expect(changedFiles("origin/main", () => { throw new Error("fatal: bad revision"); })).toBeNull();
    expect(changedFiles("origin/main", () => "src/lib/db/budgets.ts\n\nREADME.md\n")).toEqual(["src/lib/db/budgets.ts", "README.md"]);
    expect(select(null, exists)).toMatchObject({ files: ALL, run: ALL, missing: [], routeAreas: null, skip: false, all: true });
  });

  it("un archivo a11y previsto que todavía no existe no se pasa a Playwright: el resumen lo anota", () => {
    const missing = "tests/a11y/goal-expense.a11y.ts";
    const result = select(GOALS_PR, (path) => path !== missing);
    expect(result.files).toContain(missing);
    expect(result.run).not.toContain(missing);
    expect(result.missing).toEqual([missing]);
    const text = summary(result) as string;
    expect(text).toContain(`\`${missing}\`: todavía no existe`);
    expect(text).toContain("Corre: `tests/a11y/goals.a11y.ts`");
    expect(text).toContain(`Corre: \`${ROUTES_FILE}\` — registro: solo metas`);
    expect(text).toContain("No corre: `tests/a11y/plan.a11y.ts`");
  });

  // 007 T077a (F142-3): cada archivo nuevo de A2 pide recurrences.a11y.ts y el área `recurrentes` del registro (o todo, si lo
  // importa otra área). Sin esto, el gate de A2 puede salir verde sin correr sus pruebas.
  it.each([
    "src/app/(app)/plan/recurrentes/page.tsx", "src/app/(app)/plan/recurrentes/nueva/page.tsx", "src/app/(app)/plan/recurrentes/[id]/page.tsx",
    "src/app/(app)/plan/recurrentes/[id]/editar/page.tsx", "src/features/recurrences/recurrences-list.tsx", "src/features/recurrences/recurrence-detail.tsx",
    "src/features/recurrences/recurrence-form.tsx", "src/domain/recurrences/calendar.ts", "src/lib/db/recurrences.ts",
    "supabase/migrations/20261203120000_recurring_tables.sql", "supabase/migrations/20261203120200_recurring_functions.sql",
    "supabase/migrations/20261203120100_goal_status_events.sql", "supabase/tests/15_recurring.test.sql", "supabase/tests/15c_recurring_chain.test.sql", "tests/a11y/recurrences.a11y.ts",
  ])("007 A2: %s pide recurrences.a11y.ts y el área recurrentes", (path) => {
    const result = select([path], exists);
    expect(result.files).toContain("tests/a11y/recurrences.a11y.ts");
    if (path === "tests/a11y/recurrences.a11y.ts") return;
    expect(result.files).toContain(ROUTES_FILE);
    if (result.routeAreas !== null) expect(result.routeAreas).toContain("recurrentes");
  });

  // 007 PR A2b (T077a): Actividad importa la capa de datos de Recurrentes para el enlace de 07·13. El enlace y su carga son de
  // Actividad (compartidos), y un cambio en la capa de datos pide todo, recurrences.a11y.ts incluido.
  it.each(["src/features/activity/occurrence-link.tsx", "src/features/activity/occurrence-link-load.ts", "src/lib/db/recurrences.ts"])("007 A2b: %s pide todo (lo importa Actividad)", (path) => {
    const result = select([path], exists);
    expect(result.files).toContain("tests/a11y/recurrences.a11y.ts");
    expect(result.routeAreas).toBeNull();
  });

  // 007 PR B1 (T092a): «Por confirmar» es del área; lo que Inicio y /plan importan (el módulo, sus lecturas y su descarte)
  // pide todo, recurrences.a11y.ts incluido.
  it.each(["src/app/(app)/plan/recurrentes/por-confirmar/page.tsx", "src/app/(app)/plan/recurrentes/por-confirmar/loading.tsx",
    "src/features/recurrences/pending-list.tsx"])("007 B1: %s pide recurrences.a11y.ts y el área recurrentes", (path) => {
    const result = select([path], exists);
    expect(result.files).toContain("tests/a11y/recurrences.a11y.ts");
    expect(result.files).toContain(ROUTES_FILE);
    expect(result.routeAreas).toEqual(["recurrentes"]);
  });

  it.each(["src/features/home/home-pending-module.tsx", "src/features/recurrences/pending-load.ts", "src/features/recurrences/pending-actions.ts",
    "src/features/recurrences/pending-model.ts", "supabase/migrations/20261208120000_home_dismissals.sql"])("007 B1: %s pide todo (lo importan Inicio y /plan)", (path) => {
    const result = select([path], exists);
    expect(result.files).toContain("tests/a11y/recurrences.a11y.ts");
    expect(result.routeAreas).toBeNull();
  });

  // 007 PR B2 (T092): el calendario, su carga, su total y el segmentado son del área: piden recurrences.a11y.ts y solo recurrentes.
  it.each(["src/features/recurrences/calendar/calendar.tsx", "src/features/recurrences/calendar/calendar-load.ts", "src/features/recurrences/calendar/calendar-model.ts",
    "src/features/recurrences/calendar/expense-total-card.tsx", "src/features/recurrences/calendar/calendar-skeleton.tsx", "src/features/recurrences/recurrences-segmented.tsx",
    "src/app/(app)/plan/recurrentes/loading.tsx"])("007 B2: %s pide recurrences.a11y.ts y el área recurrentes", (path) => {
    const result = select([path], exists);
    expect(result.files).toContain("tests/a11y/recurrences.a11y.ts");
    expect(result.files).toContain(ROUTES_FILE);
    expect(result.routeAreas).toEqual(["recurrentes"]);
  });

  // 007 PR C (T110a): la fila de Atajos vive en Anotar, que es compartida. La fila, lo que importa, la hoja del atajo (que abre
  // el detalle de Actividad), el dominio, la capa de datos y la migración piden todo, con el registro completo. Mi cuenta ›
  // Atajos es del núcleo del registro, como el resto de /cuenta.
  it.each(["src/features/expenses/preset-row.tsx", "src/features/presets/model.ts", "src/features/presets/load.ts",
    "src/features/presets/preset-form-sheet.tsx", "src/features/presets/save-as-preset.tsx", "src/domain/presets/index.ts", "src/lib/db/presets.ts",
    "supabase/migrations/20261210120000_capture_presets.sql"])("007 C: %s pide todo con el registro completo (vive en Anotar)", (path) => {
    const result = select([path], exists);
    expect(result.files).toEqual(ALL);
    expect(result.routeAreas).toBeNull();
  });
  it("007 C: Mi cuenta › Atajos es del núcleo del registro", () => {
    expect(select(["src/app/(app)/cuenta/atajos/page.tsx"], exists).routeAreas).toEqual(["nucleo"]);
  });

  it("007 A2: el PR típico de Recurrentes corre solo su área, aunque /plan se lleve el resto de plan/", () => {
    const result = select(["src/app/(app)/plan/recurrentes/page.tsx", "src/features/recurrences/recurrences-list.tsx", "src/lib/copy/es.ts",
      "src/features/recurrences/recurrences-list.test.tsx"], exists);
    expect(result.files).toEqual(ordered(a("routes", "recurrences")));
    expect(result.routeAreas).toEqual(["recurrentes"]);
    expect(select(["tests/a11y/recurrences.a11y.ts"], exists).files).toEqual(a("recurrences"));
    // La tarjeta de /plan (07·7) sigue en presupuestos: solo importa la copy.
    expect(select(["src/features/plan/plan-screen.tsx"], exists).routeAreas).toEqual(["presupuestos"]);
  });

  it("las rutas de Windows se normalizan antes de clasificar", () => {
    expect(select(["src\\features\\plan\\plan-screen.tsx"], exists).files).toEqual(a("routes", "plan", "analysis", "distribution", "credits", "net-worth", "cash-flow", "projections"));
  });

  // Como SPECS en e2e-select (F67-3): un archivo a11y que no esté en el mapa no correría nunca en un PR de área, en silencio.
  it("FILES cubre todos los tests/a11y/**/*.a11y.ts del repositorio (recursivo)", () => {
    const onDisk = readdirSync("tests/a11y", { recursive: true, encoding: "utf8" }).map((name) => name.replace(/\\/g, "/"))
      .filter((name) => name.endsWith(".a11y.ts")).map((name) => `tests/a11y/${name}`);
    expect(onDisk.filter((path) => !ALL.includes(path))).toEqual([]);
    // 008 PR A · T002: distribution.a11y.ts está en el mapa desde el PR A y lo crea el PR B (T061); mientras no existe, el
    // selector lo anota como «todavía no existe» (caso de abajo). Cualquier otro archivo del mapa tiene que existir.
    expect(ALL.filter((path) => !onDisk.includes(path) && !PLANNED_BY_PR_B.includes(path))).toEqual([]);
  });

  // 008 PR A · T002. Criterio literal (tasks.md, T002): «Todos los casos de tests/a11y-select.test.ts que necesita la 008 se
  // escriben aquí, en el PR A: el de tests/a11y/distribution.a11y.ts y el de la ruta /plan/distribucion en el área de
  // presupuestos». Cumple: M-8.
  it("008: distribution.a11y.ts corre solo él, y es del área de presupuestos", () => {
    expect(classify("tests/a11y/distribution.a11y.ts")).toMatchObject({ files: a("distribution"), routes: [] });
    expect(select(["tests/a11y/distribution.a11y.ts"], exists)).toMatchObject({ files: a("distribution"), routeAreas: null, all: false });
    expect((FILES as Record<string, string>)["tests/a11y/distribution.a11y.ts"]).toBe("presupuestos");
  });

  it("008: la ruta /plan/distribucion es del área de presupuestos (con distribution.a11y.ts y el registro de presupuestos)", () => {
    const result = select(["src/app/(app)/plan/distribucion/page.tsx", "src/app/(app)/plan/distribucion/editar/page.tsx", "src/lib/copy/es.ts"], exists);
    expect(result.files).toEqual(ordered(a("routes", "plan", "analysis", "distribution", "credits", "net-worth", "cash-flow", "projections")));
    expect(result.routeAreas).toEqual(["presupuestos"]);
    expect(result.all).toBe(false);
  });

  it("008: mientras el PR B no crea distribution.a11y.ts, el selector lo anota y no lo pasa a Playwright", () => {
    const missing = "tests/a11y/distribution.a11y.ts";
    const result = select(["src/app/(app)/plan/distribucion/page.tsx"], (path) => path !== missing);
    expect(result.files).toContain(missing);
    expect(result.run).not.toContain(missing);
    expect(result.missing).toEqual([missing]);
    expect(summary(result) as string).toContain(`\`${missing}\`: todavía no existe`);
  });
});

// Revisión del PR #70 (F70-1..3): la guardia que impide que vuelva a pasar. Por cada archivo de src/ que una regla asigna a un
// área, todos los que lo importan con valores (fuera de las pruebas) tienen que pedir como mucho lo mismo: si lo importa otra
// área, el layout o un archivo compartido, un cambio en él cambiaría pantallas que el selector no correría. Los imports solo
// de tipos no cuentan (no cambian lo que se renderiza; los archivos que cambian con un tipo ya están en el diff).
// Recorre el grafo de imports de todo src/: crece con cada slice y, bajo la carga de verify, pasa de los 5 s por defecto.
describe("guardia de imports del mapa de áreas (F70)", { timeout: 30_000 }, () => {
  it("ningún archivo de área lo importa otra área, el layout o un archivo compartido", () => {
    type Cls = { files: string[]; routes: string[]; all?: boolean; why: string };
    const cls = (path: string) => classify(path) as Cls;
    const files = (sourceFiles("src") as string[]).filter((path) => !/\.test\.tsx?$/.test(path));
    const byTarget = importers(files) as Map<string, string[]>;
    const coverage = (c: Cls) => new Set([...c.files, ...c.routes.map((area) => `registro:${area}`)]);
    const violations: string[] = [];
    for (const file of files) {
      const own = cls(file);
      if (own.all || (own.files.length === 0 && own.routes.length === 0)) continue;
      const mine = coverage(own);
      for (const importer of byTarget.get(file) ?? []) {
        const theirs = cls(importer);
        if (!theirs.all && theirs.files.length === 0 && theirs.routes.length === 0) continue;
        const missing = [...coverage(theirs)].filter((item) => !mine.has(item));
        if (missing.length) violations.push(`${file} (${own.why}) lo importa ${importer} (${theirs.why}): pásalo a SHARED de scripts/a11y-select.mjs o amplía su área`);
      }
    }
    expect(violations).toEqual([]);
  });

  // F70-4: lo que la guardia no puede seguir falla en vez de ignorarse.
  it("ningún archivo de src/ tiene un import() o require() con ruta calculada ni un import local que no se resuelva", () => {
    const files = (sourceFiles("src") as string[]).filter((path) => !/\.test\.tsx?$/.test(path));
    expect(files.flatMap((file) => unfollowableImports(file, readFileSync(file, "utf8")) as string[])).toEqual([]);
  });

  it("el parser marca import() y require() calculados y los locales que no se resuelven, y deja pasar los literales", () => {
    const from = "src/features/couple/load.ts";
    const problems = unfollowableImports(from, [
      'const a = await import(`./${name}`);',
      "const b = await import(path);",
      "const c = require(modulePath);",
      'const d = require("./no-existe");',
      'import { e } from "@/features/no-existe";',
      'const ok1 = await import("./shared-load");',
      'const ok2 = require("node:fs");',
      'import { ok3 } from "@/features/couple/shared-load";',
      'import { ok4 } from "react";',
    ].join("\n")) as string[];
    expect(problems).toHaveLength(5);
    expect(problems.every((problem) => problem.includes("clasifícalo a mano o usa una ruta literal"))).toBe(true);
    expect(problems.join("\n")).toMatch(/import\(\) con ruta calculada \(`\.\/\$\{name\}`\)/);
    expect(problems.join("\n")).toMatch(/import\(\) con ruta calculada \(path\)/);
    expect(problems.join("\n")).toMatch(/require\(\) con ruta calculada \(modulePath\)/);
    expect(problems.join("\n")).toContain('require("./no-existe") no se resuelve');
    expect(problems.join("\n")).toContain('import de "@/features/no-existe" no se resuelve');
  });

  it("el parser sigue los alias @/, las rutas relativas y los imports dinámicos, y salta los de solo tipos", () => {
    expect(importSpecifiers('import { a } from "@/x";\nimport b from "../y";\nexport { c } from "./z";\nconst d = await import("@/w");\nimport "./side";'))
      .toEqual(["@/x", "../y", "./z", "@/w", "./side"]);
    expect(importSpecifiers('import type { A } from "@/t";\nimport { type B, type C } from "@/u";\nexport type { D } from "./v";\nimport { type E, f } from "@/g";'))
      .toEqual(["@/g"]);
    expect(resolveImport("src/app/(app)/layout.tsx", "@/features/couple/load")).toBe("src/features/couple/load.ts");
    expect(resolveImport("src/features/couple/load.ts", "./shared-load")).toBe("src/features/couple/shared-load.ts");
    expect(resolveImport("src/features/couple/load.ts", "react")).toBeNull();
    // F70-1: la carga de pareja que la guardia tiene que ver desde el layout.
    expect((importers(sourceFiles("src")) as Map<string, string[]>).get("src/features/couple/load.ts")).toContain("src/app/(app)/layout.tsx");
  });
});

describe("el registro por área (route-registry.ts, A11Y_ROUTE_AREAS)", () => {
  it("el selector y el registro usan las mismas áreas", () => {
    expect([...(ROUTE_AREAS as string[])]).toEqual([...REGISTRY_AREAS]);
  });

  it("cada ruta del registro tiene área; las de metas, plan, Balance y pareja van con la suya y lo demás es núcleo", () => {
    expect(routeArea("/metas")).toBe("metas");
    expect(routeArea("/metas/[id]")).toBe("metas");
    expect(routeArea("/plan")).toBe("presupuestos");
    expect(routeArea("/plan/analisis")).toBe("presupuestos");
    expect(routeArea("/balance")).toBe("balance");
    expect(routeArea("/cuenta/pareja")).toBe("pareja");
    expect(routeArea("/invitacion")).toBe("pareja");
    for (const route of ["/", "/actividad", "/actividad/[id]", "/cuenta", "/cuenta/perfil", "/cuenta/privacidad", "/entrar", "/nueva-contrasena"]) expect(routeArea(route), route).toBe("nucleo");
    for (const entry of registry) expect(REGISTRY_AREAS, entry.route).toContain(routeArea(entry.route));
  });

  it("una ruta que el mapa no clasifica cuenta como núcleo", () => {
    expect(routeArea("/ruta-nueva-sin-area")).toBe("nucleo");
    expect(routeArea("/metasfalsas")).toBe("nucleo");
  });

  it("fail-safe: sin la variable, vacía, con un valor desconocido o en el barrido, todo el registro", () => {
    expect(routeAreaFilter({})).toBeNull();
    expect(routeAreaFilter({ A11Y_ROUTE_AREAS: "" })).toBeNull();
    expect(routeAreaFilter({ A11Y_ROUTE_AREAS: "metas otra" })).toBeNull();
    expect(routeAreaFilter({ A11Y_ROUTE_AREAS: "metas", A11Y_LEVEL: "sweep" })).toBeNull();
    expect([...routeAreaFilter({ A11Y_ROUTE_AREAS: "metas, presupuestos" })!]).toEqual(["metas", "presupuestos"]);
  });
});

/** Los casos que lista Playwright (nivel ligero, job e2e) con un entorno. */
function list(args: string[], env: Record<string, string>) {
  const result = spawnSync(process.execPath, [join("node_modules", "@playwright", "test", "cli.js"), "test", "--project=a11y", ...args, "--list", "--reporter=list"], {
    encoding: "utf8", env: { ...process.env, A11Y_JOB: "e2e", A11Y_LEVEL: "", A11Y_ROUTE_AREAS: "", CI: "", ...env },
  });
  expect(result.status, result.stderr).toBe(0);
  return result.stdout.split("\n").filter((line) => line.includes(".a11y.ts"));
}
const fileOf = (line: string) => line.match(/([a-z-]+\.a11y\.ts):\d+:\d+/)![1];
const routeOf = (line: string) => line.match(/routes\.a11y\.ts:\d+:\d+ › (\/\S*) · /)?.[1];

describe("el comando real con --list", () => {
  it("el script corre y el PR de metas lista goals, goal-expense y solo los casos de /metas del registro", () => {
    const script = spawnSync(process.execPath, [join("scripts", "a11y-select.mjs"), "--base", "HEAD"], { encoding: "utf8", env: { ...process.env, GITHUB_OUTPUT: "", GITHUB_STEP_SUMMARY: "" } });
    expect(script.status, script.stderr).toBe(0);
    expect(script.stderr).toContain("Accesibilidad de nivel ligero del PR");
    const selection = select(GOALS_PR, exists);
    const lines = list(selection.run, { A11Y_ROUTE_AREAS: selection.routeAreas!.join(" ") });
    expect([...new Set(lines.map(fileOf))].sort()).toEqual(["goal-expense.a11y.ts", "goals.a11y.ts", "routes.a11y.ts"]);
    const routes = lines.filter((line) => line.includes("routes.a11y.ts")).map(routeOf);
    expect(routes.length).toBeGreaterThan(0);
    expect(routes.filter((route) => !route || routeArea(route) !== "metas")).toEqual([]);
  });

  it("sin A11Y_ROUTE_AREAS o con un valor desconocido, routes.a11y.ts lista el registro completo (también la barra de /cuenta)", () => {
    const full = list([ROUTES_FILE], {});
    const unknown = list([ROUTES_FILE], { A11Y_ROUTE_AREAS: "desconocida" });
    expect(unknown).toEqual(full);
    expect(new Set(full.map(routeOf).filter(Boolean).map((route) => routeArea(route!)))).toEqual(new Set(REGISTRY_AREAS));
    expect(full.some((line) => line.includes("barra"))).toBe(true);
    // El núcleo solo: sin metas, plan, Balance ni pareja, con la barra de /cuenta.
    const core = list([ROUTES_FILE], { A11Y_ROUTE_AREAS: "nucleo" });
    expect(core.length).toBeLessThan(full.length);
    expect(core.map(routeOf).filter((route) => route && routeArea(route) !== "nucleo")).toEqual([]);
    expect(core.some((line) => line.includes("barra"))).toBe(true);
  });

  it("el barrido (@sweep) ignora A11Y_ROUTE_AREAS y recorre el registro completo", () => {
    const sweep = list([ROUTES_FILE], { A11Y_LEVEL: "sweep" });
    expect(list([ROUTES_FILE], { A11Y_LEVEL: "sweep", A11Y_ROUTE_AREAS: "metas" })).toEqual(sweep);
  });
}, 180_000);
