// @vitest-environment node
// Decisión de los fundadores del 17 nov 2026: el job `e2e` del gate se parte en dos jobs PARALELOS, cada uno con su
// Supabase y su build: `e2e` (las specs E2E del selector por área, @mail incluidas) y `a11y-session` (axe de los estados con
// sesión o Auth, con el selector de accesibilidad por área y el barrido a mano). Esta prueba lee .github/workflows/ci.yml
// como texto (el repositorio no tiene un parser de YAML propio) y afirma la forma que el gate necesita, para que un cambio
// del workflow no junte los jobs, no deje un paso de axe en `e2e` ni haga que `a11y-session` arranque Supabase en un PR que
// solo toca archivos neutros.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SUPABASE_JOBS, jobBudget } from "../scripts/ci.mjs";
import { DB_JOBS, GATE_JOBS, MANDATORY } from "../scripts/ci-gate.mjs";
import { rawDir, reportDir } from "../scripts/ci-report.mjs";
import { CLS_FRAMES_SETS, LEGS, legPlan, legRequested, validateLegs } from "../scripts/release-leg.mjs";

const workflow = readFileSync(".github/workflows/ci.yml", "utf8").replace(/\r\n/g, "\n");

/** Los jobs de `jobs:`: nombre → texto del bloque (sin el comentario de cabecera de los demás). */
function jobs() {
  const body = workflow.slice(workflow.indexOf("\njobs:\n") + 7);
  const blocks = new Map<string, string>();
  const matches = [...body.matchAll(/^ {2}([a-z0-9-]+):\n/gm)];
  matches.forEach((match, index) => blocks.set(match[1], body.slice(match.index, matches[index + 1]?.index ?? body.length)));
  return blocks;
}

/** Los pasos de un job, cada uno con su nombre (o su `uses`) y su texto. */
function steps(job: string) {
  const text = jobs().get(job) ?? "";
  return text.split(/^ {6}- /m).slice(1).map((step) => ({
    name: /^(?:name|uses): (.+)$/m.exec(step)?.[1]?.trim() ?? "",
    text: step,
  }));
}

const field = (job: string, key: string) => new RegExp(`^ {4}${key}: (.+)$`, "m").exec(jobs().get(job) ?? "")?.[1]?.trim();
const cacheKey = (job: string) => /^ {10}key: (.+)$/m.exec(steps(job).find((step) => step.name === "Restore the Next build cache")?.text ?? "")?.[1];

describe("gate partido en e2e y a11y-session (decisión de los fundadores del 17 nov 2026)", () => {
  it("los dos jobs existen y corren en paralelo: ninguno espera a otro job del gate", () => {
    expect([...jobs().keys()]).toEqual(expect.arrayContaining(["app", ...DB_JOBS, "e2e", "a11y-session", "evidence"]));
    // 005 (contracts/ci.md, F85-9): la única dependencia es el guardia de entradas, que tarda segundos.
    expect(field("e2e", "needs")).toBe("inputs-guard");
    expect(field("a11y-session", "needs")).toBe("inputs-guard");
  });

  it("e2e corre las specs del selector y ninguna auditoría de axe; a11y-session, axe y ninguna spec E2E", () => {
    const e2e = steps("e2e").map((step) => step.text).join("\n");
    const a11y = steps("a11y-session").map((step) => step.text).join("\n");
    expect(e2e).toMatch(/scripts\/e2e-select\.mjs/);
    expect(e2e).toMatch(/ci\.mjs run test:e2e:smoke/);
    expect(e2e).not.toMatch(/test:a11y|a11y-select|A11Y_JOB/);
    expect(a11y).toMatch(/scripts\/a11y-select\.mjs/);
    expect(a11y).toMatch(/ci\.mjs run test:a11y/);
    expect(a11y).toMatch(/A11Y_JOB: e2e/);
    expect(a11y).not.toMatch(/test:e2e:smoke|e2e-select/);
  });

  it("los dos arrancan su propio Supabase con Auth y Mailpit y compilan con él", () => {
    for (const job of ["e2e", "a11y-session"]) {
      const names = steps(job).map((step) => step.name);
      expect(names, job).toContain("Start Supabase with Auth and Mailpit");
      expect(names, job).toContain("Install and build with the runner's Supabase");
      expect(names.indexOf("Start Supabase with Auth and Mailpit"), job).toBeLessThan(names.indexOf("Install and build with the runner's Supabase"));
    }
  });

  it("el build reusa la misma caché de .next en los dos jobs (misma clave)", () => {
    expect(cacheKey("e2e")).toBeTruthy();
    expect(cacheKey("a11y-session")).toBe(cacheKey("e2e"));
  });

  it("cada job con Supabase tiene el tope de 12 min y el presupuesto de 660 s de scripts/ci.mjs", () => {
    expect([...SUPABASE_JOBS].sort()).toEqual(["a11y-session", "e2e"]);
    for (const job of SUPABASE_JOBS) {
      expect(field(job, "timeout-minutes"), job).toBe("12");
      // ADR-011 §10, C4: después del resumen de tiempos solo queda la subida del informe reducido, que lo necesita escrito.
      expect(steps(job).at(-2)?.text, job).toMatch(/if: always\(\)[\s\S]*node scripts\/ci\.mjs summary/);
      expect(steps(job).at(-1)?.name, job).toBe("Upload the reduced report");
    }
  });

  it("a11y-session elige antes de arrancar nada y, con skip=true, se salta cada paso que cuesta tiempo", () => {
    const list = steps("a11y-session");
    const select = list.findIndex((step) => /id: select_a11y/.test(step.text));
    expect(select).toBeGreaterThan(0);
    expect(list.slice(0, select).map((step) => step.text).join("\n")).not.toMatch(/supabase|ci\.mjs run/);
    // Fuera de la regla solo quedan el informe en caso de fallo y el resumen de tiempos, que no cuestan.
    // ADR-011 §10, C4: el informe reducido también sube siempre, aunque el job se salte.
    const exempt = new Set(["Upload Playwright report on failure", "Publish a11y-session timings", "Upload the reduced report"]);
    for (const step of list.slice(select + 1).filter((item) => !exempt.has(item.name))) {
      expect(step.text, step.name).toMatch(/if: .*steps\.select_a11y\.outputs\.skip != 'true'/);
    }
  });


  it("los db-* (antes db) y evidence no cambian de disparo, salvo la exclusión de release_lab (005, contracts/ci.md) y el selector de db en borradores (ADR-011 §10, C2.7)", () => {
    for (const job of DB_JOBS) expect(field(job, "if"), job).toBe("(github.event_name == 'workflow_dispatch' && !inputs.capture_evidence && !inputs.a11y_sweep && !inputs.release_lab) || (github.event_name == 'pull_request' && (github.event.pull_request.draft == false || needs.inputs-guard.outputs.db != 'false'))");
    expect(field("evidence", "if")).toBe("github.event_name == 'workflow_dispatch' && inputs.capture_evidence && !inputs.release_lab");
  });
});

// Revisión del PR #83, F83-1: lanzado a mano con a11y_sweep y measure_workers, el job e2e no arrancaba y la medición T054
// desaparecía sin error. Aquí se EVALÚAN las condiciones `if` reales del workflow para cada combinación de inputs, con un
// evaluador pequeño de las expresiones que usa ci.yml (contextos, literales, ==, !=, !, &&, ||, paréntesis, always() y
// failure()); no es un intérprete completo de GitHub Actions.
// ADR-011 §10: `vars` es el interruptor de C2 (JUNTIA_CI_BORRADORES; sin la variable, vacío), `db` la salida del selector de
// db del guardia (vacía si se cayó) y `env.JUNTIA_CI_MODE` el modo que fija el `env:` del workflow, evaluado aquí mismo.
type Context = { event: "pull_request" | "workflow_dispatch"; draft?: boolean; inputs: Record<string, boolean | string | null>; skip?: string; vars?: string; db?: string; outcomes?: Record<string, string> };

/** La expresión `${{ }}` de una variable del `env:` del workflow. */
const workflowEnv = (name: string) => new RegExp(`^ {2}${name}: (.+)$`, "m").exec(workflow.slice(0, workflow.indexOf("\njobs:\n")))?.[1]?.trim() ?? "";

function evaluate(expression: string, context: Context): unknown {
  const value = evaluateValue(expression, context);
  return value !== false && value !== null && value !== undefined && value !== "" && value !== 0;
}

function evaluateValue(expression: string, context: Context): unknown {
  const source = expression.trim().replace(/^'(.*)'$/, "$1").replace(/^\$\{\{(.*)\}\}$/, "$1");
  const tokens = source.match(/'[^']*'|==|!=|&&|\|\||[!()]|[A-Za-z_][\w.-]*\(\)|[A-Za-z_][\w.-]*/g) ?? [];
  let index = 0;
  const peek = () => tokens[index];
  const take = (expected?: string) => {
    const token = tokens[index++];
    if (expected && token !== expected) throw new Error(`Se esperaba ${expected} y llegó ${token} en ${source}`);
    return token;
  };
  const truthy = (value: unknown) => value !== false && value !== null && value !== undefined && value !== "" && value !== 0;
  const value = (path: string): unknown => {
    const fixed: Record<string, unknown> = {
      "github.event_name": context.event,
      "github.event.pull_request.draft": context.event === "pull_request" ? context.draft ?? false : null,
      "steps.select_a11y.outputs.skip": context.skip ?? "",
      "vars.JUNTIA_CI_BORRADORES": context.vars ?? "",
      "needs.inputs-guard.outputs.db": context.db ?? "",
      true: true, false: false, null: null,
    };
    if (path in fixed) return fixed[path];
    if (path === "env.JUNTIA_CI_MODE") return evaluateValue(workflowEnv("JUNTIA_CI_MODE"), context);
    const outcome = /^steps\.([\w-]+)\.outcome$/.exec(path);
    if (outcome && context.outcomes) return context.outcomes[outcome[1]] ?? "";
    if (path.startsWith("inputs.")) return context.event === "workflow_dispatch" ? context.inputs[path.slice(7)] ?? false : null;
    throw new Error(`Contexto no previsto por el evaluador: ${path}`);
  };
  const primary = (): unknown => {
    const token = take();
    if (token === "(") { const result = or(); take(")"); return result; }
    if (token === "always()") return true;
    if (token === "failure()") return false;
    if (token.startsWith("'")) return token.slice(1, -1);
    return value(token);
  };
  const unary = (): unknown => {
    if (peek() === "!") { take(); return !truthy(unary()); }
    const left = primary();
    if (peek() === "==" || peek() === "!=") { const op = take(); const right = primary(); return op === "==" ? left === right : left !== right; }
    return left;
  };
  const and = (): unknown => { let left = unary(); while (peek() === "&&") { take(); const right = unary(); left = truthy(left) ? right : left; } return left; };
  const or = (): unknown => { let left = and(); while (peek() === "||") { take(); const right = and(); left = truthy(left) ? left : right; } return left; };
  const result = or();
  if (index !== tokens.length) throw new Error(`Sobra «${tokens.slice(index).join(" ")}» en ${source}`);
  return result;
}

const stepIf = (job: string, match: RegExp) => {
  const step = steps(job).find((item) => match.test(item.name) || match.test(item.text));
  if (!step) throw new Error(`No hay paso ${match} en ${job}`);
  return /^ {8}if: (.+)$/m.exec(step.text)?.[1] ?? "success()";
};
const runs = (expression: string, context: Context) => (expression === "success()" ? true : evaluate(expression, context));

// ADR-011 §10: listo (C1), sin selectores y con el agregador; borrador (C2), con los selectores, sin el agregador, y `db`
// según el selector del guardia (vacío = se cayó = corre). El interruptor apagado se simula con `needs` más abajo.
const CASES: { name: string; context: Context; jobs: string[]; e2eSteps?: Record<string, boolean>; a11ySelect?: boolean }[] = [
  { name: "pull_request listo", context: { event: "pull_request", inputs: {} }, jobs: ["inputs-guard", "app", ...DB_JOBS, "e2e", "a11y-session", "gate-completo"],
    e2eSteps: { select: false, smoke: true, t054: false }, a11ySelect: false },
  { name: "pull_request listo aunque el selector de db diga false", context: { event: "pull_request", inputs: {}, db: "false" }, jobs: ["inputs-guard", "app", ...DB_JOBS, "e2e", "a11y-session", "gate-completo"],
    e2eSteps: { select: false, smoke: true, t054: false }, a11ySelect: false },
  { name: "pull_request en borrador que toca db", context: { event: "pull_request", draft: true, inputs: {}, db: "true" }, jobs: ["inputs-guard", "app", ...DB_JOBS, "e2e", "a11y-session"],
    e2eSteps: { select: true, smoke: true, t054: false }, a11ySelect: true },
  { name: "pull_request en borrador que no toca db", context: { event: "pull_request", draft: true, inputs: {}, db: "false" }, jobs: ["inputs-guard", "app", "e2e", "a11y-session"],
    e2eSteps: { select: true, smoke: true, t054: false }, a11ySelect: true },
  { name: "pull_request en borrador con el selector de db caído (salida vacía)", context: { event: "pull_request", draft: true, inputs: {}, db: "" }, jobs: ["inputs-guard", "app", ...DB_JOBS, "e2e", "a11y-session"],
    e2eSteps: { select: true, smoke: true, t054: false }, a11ySelect: true },  { name: "Run workflow sin inputs", context: { event: "workflow_dispatch", inputs: {} }, jobs: ["inputs-guard", "app", ...DB_JOBS, "e2e", "a11y-session"],
    e2eSteps: { select: true, smoke: true, t054: false }, a11ySelect: true },
  { name: "capture_evidence", context: { event: "workflow_dispatch", inputs: { capture_evidence: true } }, jobs: ["inputs-guard", "evidence"] },
  { name: "a11y_sweep", context: { event: "workflow_dispatch", inputs: { a11y_sweep: true } }, jobs: ["inputs-guard", "app", "a11y-session"], a11ySelect: false },
  { name: "a11y_sweep + measure_workers (F83-1)", context: { event: "workflow_dispatch", inputs: { a11y_sweep: true, measure_workers: true } },
    jobs: ["inputs-guard", "app", "e2e", "a11y-session"], e2eSteps: { select: false, smoke: false, t054: true }, a11ySelect: false },
  { name: "measure_workers", context: { event: "workflow_dispatch", inputs: { measure_workers: true } }, jobs: ["inputs-guard", "app", ...DB_JOBS, "e2e", "a11y-session"],
    e2eSteps: { select: true, smoke: true, t054: true }, a11ySelect: true },
];

describe("qué jobs y pasos arrancan con cada combinación de inputs (F83-1)", () => {
  it("el evaluador sigue la lógica de GitHub en las formas que usa ci.yml", () => {
    const pr: Context = { event: "pull_request", inputs: {} };
    expect(evaluate("'!inputs.a11y_sweep'", pr)).toBe(true);
    expect(evaluate("github.event_name == 'workflow_dispatch' && inputs.capture_evidence", pr)).toBe(false);
    expect(evaluate("always() && steps.select_a11y.outputs.skip != 'true'", { ...pr, skip: "true" })).toBe(false);
    expect(() => evaluate("secrets.TOKEN", pr)).toThrow(/no previsto/);
  });

  it.each(CASES)("$name", ({ context, jobs: expected, e2eSteps, a11ySelect }) => {
    const started = [...jobs().keys()].filter((job) => runs(field(job, "if") ?? "success()", context));
    expect(started.sort()).toEqual([...expected].sort());
    if (e2eSteps) {
      expect({
        select: runs(stepIf("e2e", /^Select E2E specs by area$/), context),
        smoke: runs(stepIf("e2e", /^E2E smoke \(selected specs\)$/), context),
        t054: runs(stepIf("e2e", /^T054/), context),
      }).toEqual(e2eSteps);
    }
    if (a11ySelect !== undefined) {
      expect(runs(stepIf("a11y-session", /^Select light accessibility files by area$/), context)).toBe(a11ySelect);
      // Sin selector (barrido) la salida skip queda vacía: axe corre entero.
      expect(runs(stepIf("a11y-session", /^Axe of the states/), context)).toBe(true);
      expect(runs(stepIf("a11y-session", /^Axe of the states/), { ...context, skip: "true" })).toBe(false);
    }
  });
});

// 005 · T035 (FR-092, FR-093, FR-095; contracts/ci.md, «Entradas a mano», F85-4 y F85-9). No basta con buscar textos: se
// EVALÚAN los `if` con el evaluador de arriba (que falla ante una expresión que no conoce) y se SIMULA `needs` con las
// reglas de GitHub: un job cuyo `if` es falso se omite; un `if` sin función de estado lleva `success()` implícito, así que el
// job se omite si una dependencia no terminó bien; un paso que falla hace fallar su job. El único paso que puede fallar en
// esta simulación es la validación de `inputs-guard`, que se simula con su condición (`INVALID`).
type Outcome = "success" | "failure" | "skipped";
// ADR-011 §10, C3: el antiguo `db` va partido en tres jobs paralelos.
const DB = ["db-sql", "db-integration", "restore-drill"];
const GATE = ["app", ...DB, "e2e", "a11y-session"];
const BOOLEAN_INPUTS = ["release_lab", "capture_evidence", "a11y_sweep", "measure_workers"] as const;
const needsOf = (job: string) => (field(job, "needs") ?? "").split(/[\s,[\]]+/).filter(Boolean);

function guardStepFails(context: Context) {
  const step = steps("inputs-guard").find((item) => /^Reject release_lab combined with other inputs$/.test(item.name));
  if (!step) throw new Error("inputs-guard no tiene su paso de validación");
  const stepRuns = runs(/^ {8}if: (.+)$/m.exec(step.text)?.[1] ?? "success()", context);
  const invalid = /^ {10}INVALID: (.+)$/m.exec(step.text)?.[1];
  if (!invalid) throw new Error("La validación no declara su condición INVALID");
  return stepRuns && evaluate(invalid, context);
}

function simulate(context: Context): Record<string, Outcome> {
  const result: Record<string, Outcome> = {};
  const resolve = (job: string): Outcome => {
    if (result[job]) return result[job];
    const needs = needsOf(job);
    for (const dependency of needs) resolve(dependency);
    const expression = field(job, "if") ?? "success()";
    const statusFunction = /\b(success|failure|always|cancelled)\(\)/.test(expression);
    if (!statusFunction && !needs.every((dependency) => result[dependency] === "success")) return (result[job] = "skipped");
    if (!runs(expression, context)) return (result[job] = "skipped");
    return (result[job] = job === "inputs-guard" && guardStepFails(context) ? "failure" : "success");
  };
  for (const job of jobs().keys()) resolve(job);
  return result;
}

/** La tabla «Entradas a mano» del contrato, para cada combinación de las cuatro entradas booleanas. */
function expected(inputs: Record<string, boolean>): { ran: string[]; guard: Outcome } {
  const others = inputs.capture_evidence || inputs.a11y_sweep || inputs.measure_workers;
  if (inputs.release_lab) return others ? { ran: [], guard: "failure" } : { ran: ["release"], guard: "success" };
  if (inputs.capture_evidence) return { ran: ["evidence"], guard: "success" };
  if (inputs.a11y_sweep) return { ran: ["app", "a11y-session", ...(inputs.measure_workers ? ["e2e"] : [])], guard: "success" };
  return { ran: [...GATE], guard: "success" };
}

const COMBINATIONS = Array.from({ length: 16 }, (_, mask) => Object.fromEntries(BOOLEAN_INPUTS.map((name, bit) => [name, Boolean(mask & (1 << bit))])));
const label = (inputs: Record<string, boolean>) => BOOLEAN_INPUTS.filter((name) => inputs[name]).join(" + ") || "sin entradas";
const ran = (outcomes: Record<string, Outcome>) => Object.entries(outcomes).filter(([job, outcome]) => job !== "inputs-guard" && outcome !== "skipped").map(([job]) => job).sort();

describe("guardia de entradas y job release (005 T035; contracts/ci.md)", () => {
  it("todos los jobs dependen de inputs-guard, y el guardia de nada", () => {
    expect(needsOf("inputs-guard")).toEqual([]);
    // ADR-011 §10, C1.6: el agregador depende además de todos los jobs del gate.
    for (const job of [...jobs().keys()].filter((name) => name !== "inputs-guard" && name !== "gate-completo")) expect(needsOf(job), job).toEqual(["inputs-guard"]);
    expect(needsOf("gate-completo")).toEqual(["inputs-guard", ...GATE]);
  });

  it("la validación del guardia falla de verdad con ::error y exit 1 cuando INVALID es true", () => {
    const step = steps("inputs-guard").find((item) => item.name === "Reject release_lab combined with other inputs")!;
    expect(step.text).toMatch(/if \[ "\$INVALID" = "true" \]; then echo "::error[^"]*release_lab no se combina con otras entradas[^"]*"; exit 1; fi/);
  });

  it.each(COMBINATIONS.map((inputs) => [label(inputs), inputs] as const))("workflow_dispatch · %s", (_, inputs) => {
    const outcomes = simulate({ event: "workflow_dispatch", inputs });
    const want = expected(inputs);
    expect(outcomes["inputs-guard"]).toBe(want.guard);
    expect(ran(outcomes)).toEqual([...want.ran].sort());
    for (const job of want.ran) expect(outcomes[job], job).toBe("success");
  });

  it("pull_request no borrador: el guardia corre y termina bien sin validar, y app, los tres db-*, e2e y a11y-session SE EJECUTAN", () => {
    const outcomes = simulate({ event: "pull_request", draft: false, inputs: {} });
    expect(outcomes["inputs-guard"]).toBe("success");
    for (const job of GATE) expect(outcomes[job], job).toBe("success");
    expect(outcomes["gate-completo"]).toBe("success");
    expect(outcomes.release).toBe("skipped");
    expect(outcomes.evidence).toBe("skipped");
    expect(guardStepFails({ event: "pull_request", draft: false, inputs: {} })).toBe(false);
  });

  // ADR-011 §10, C6, punto 6: esta prueba era «pull_request en borrador: no corre nada, ni el guardia». Cambia en el mismo
  // PR que el comportamiento (C2): con el interruptor apagado sigue sin correr nada; encendido (o sin la variable), corre.
  it("pull_request en borrador con el interruptor JUNTIA_CI_BORRADORES=off: no corre nada, ni el guardia", () => {
    for (const db of ["true", "false", ""]) {
      const outcomes = simulate({ event: "pull_request", draft: true, inputs: {}, vars: "off", db });
      expect(Object.values(outcomes).every((outcome) => outcome === "skipped"), db).toBe(true);
    }
    // Apagado no toca el gate completo de un PR listo.
    const ready = simulate({ event: "pull_request", draft: false, inputs: {}, vars: "off" });
    for (const job of [...GATE, "gate-completo"]) expect(ready[job], job).toBe("success");
  });

  it("pull_request en borrador con C2 encendido (sin la variable o con otro valor): app, e2e y a11y-session; los tres db-* juntos, según su selector; nunca el agregador", () => {
    for (const vars of ["", "on"]) {
      const touches = simulate({ event: "pull_request", draft: true, inputs: {}, vars, db: "true" });
      expect(ran(touches), vars).toEqual(["a11y-session", "app", ...DB, "e2e"].sort());
      const neutral = simulate({ event: "pull_request", draft: true, inputs: {}, vars, db: "false" });
      expect(ran(neutral), vars).toEqual(["a11y-session", "app", "e2e"]);
      for (const job of DB) expect(neutral[job], job).toBe("skipped");
      expect(neutral["gate-completo"]).toBe("skipped");
    }
  });

  it("con una combinación inválida el guardia falla y nada más corre", () => {
    for (const other of ["capture_evidence", "a11y_sweep", "measure_workers"]) {
      const outcomes = simulate({ event: "workflow_dispatch", inputs: { release_lab: true, [other]: true } });
      expect(outcomes["inputs-guard"], other).toBe("failure");
      expect(ran(outcomes), other).toEqual([]);
    }
  });

  it("release nunca corre en pull_request, en borrador o no", () => {
    for (const draft of [true, false]) expect(runs(field("release", "if")!, { event: "pull_request", draft, inputs: {} })).toBe(false);
    expect(field("release", "if")).toBe("github.event_name == 'workflow_dispatch' && inputs.release_lab && !inputs.capture_evidence && !inputs.a11y_sweep && !inputs.measure_workers");
  });

  it("release: ubuntu-24.04, 20 min, fail-fast false y la matriz de los tramos de scripts/release-leg.mjs (28 tras la 007 B1, T092)", () => {
    expect(field("release", "runs-on")).toBe("ubuntu-24.04");
    expect(field("release", "timeout-minutes")).toBe("20");
    const job = jobs().get("release") ?? "";
    expect(job).toMatch(/^ {6}fail-fast: false$/m);
    const matrix = /^ {8}leg: \[([^\]]+)\]/m.exec(job.replace(/\n {14}/g, " "))?.[1].split(",").map((leg) => leg.trim());
    expect(matrix).toEqual([...LEGS]);
  });

  it("sin disparadores schedule ni push", () => {
    expect(workflow).not.toMatch(/^ {2}(schedule|push):/m);
  });
});

// 005 T046 (F85-7; regla 5): un tramo de más de 600 s se parte en dos sin quitar cargas.
describe("tramos partidos en T046, sin quitar cargas", () => {
  it("las dos mitades de una ruta de CLS de Chromium son 1/2 y 2/2 de la misma ruta", () => {
    for (const route of ["inicio-yo", "actividad"]) {
      expect(LEGS).not.toContain(`cls-${route}`);
      expect([1, 2, 3].map((n) => legPlan(`cls-${route}-${n}`).commands[0].env)).toEqual([1, 2, 3].map((n) => ({ RELEASE_CLS_ROUTE: route, RELEASE_CLS_PART: `${n}/3` })));
      expect(LEGS).not.toContain(`cls-${route}-4`);
    }
  });
  it("los tramos de rutas de WebKit y Firefox, a y b, cubren las mismas rutas que antes", async () => {
    const source = await import("node:fs").then((fs) => fs.readFileSync("tests/evidence/cls-frames.capture.ts", "utf8"));
    const set = (name: string) => JSON.parse(new RegExp(`"${name}": (\\[[^\\]]*\\])`).exec(source)![1]);
    expect([...set("routes-1a"), ...set("routes-1b")]).toEqual(set("routes-1"));
    expect([...set("routes-2a"), ...set("routes-2b")]).toEqual(set("routes-2"));
    for (const engine of ["webkit", "firefox"]) for (const part of ["2a", "2b", "3a", "3b"]) expect(legPlan(`${engine}-cls-${part}`).commands[0].env.CLS_FRAMES_SET).toBe(CLS_FRAMES_SETS[part as keyof typeof CLS_FRAMES_SETS]);
  });
});

// Revisión del PR #87, F87-3: «un release_legs mal escrito deja los tramos "no pedido" y el run en verde; release_legs=,
// corre todo». La selección se valida entera en inputs-guard, antes de la matriz, y un error deja el run en rojo.
describe("release_legs validada antes de la matriz (F87-3)", () => {
  it("vacía, todos; nombres y prefijos válidos, sus tramos; vacíos, desconocidos o sin coincidencias, error", () => {
    expect(validateLegs("")).toEqual([...LEGS]);
    expect(validateLegs("  ")).toEqual([...LEGS]);
    expect(validateLegs("cls-metas, webkit-cls")).toEqual(LEGS.filter((leg) => leg === "cls-metas" || leg.startsWith("webkit-cls")));
    for (const bad of [",", "cls-metas,", ",cls-metas", "cls-metas,,webkit-cls", "webkit-clss", "cls-metas,nada"]) expect(() => validateLegs(bad), bad).toThrow(/release_legs/);
    expect(legRequested("cls-metas", "cls-metas")).toBe(true);
    expect(legRequested("cls-plan", "cls-metas")).toBe(false);
  });

  it("la línea de órdenes del guardia falla con ::error y sale con 1; con una selección válida, 0", () => {
    const run = (value: string) => spawnSync(process.execPath, ["scripts/release-leg.mjs", "validate"], { encoding: "utf8", env: { ...process.env, RELEASE_LEGS: value, GITHUB_STEP_SUMMARY: "", GITHUB_OUTPUT: "" } });
    for (const bad of ["webkit-clss", ","]) {
      const result = run(bad);
      expect(result.status, bad).toBe(1);
      expect(result.stdout, bad).toMatch(/::error title=release_legs::/);
    }
    expect(run("cls-metas,firefox-cls-1").status).toBe(0);
  });

  it("inputs-guard valida release_legs solo con release_lab, con su propio paso", () => {
    const step = steps("inputs-guard").find((item) => item.name === "Validate release_legs");
    expect(step?.text).toMatch(/node scripts\/release-leg\.mjs validate/);
    expect(/^ {8}if: (.+)$/m.exec(step!.text)?.[1]).toBe("github.event_name == 'workflow_dispatch' && inputs.release_lab");
  });
});

// Revisión del PR #87, F87-6: el modo exploratorio del comparador (CLS_FRAMES_EXPLORE=1) es solo para iterar; ningún tramo
// de `release`, y por tanto ningún candidato del paso 4, lo activa.
describe("modo exploratorio del comparador fuera de release (F87-6)", () => {
  it("ningún tramo fija CLS_FRAMES_EXPLORE y el workflow no lo menciona", () => {
    for (const leg of LEGS) for (const command of legPlan(leg).commands) expect(command.env, leg).not.toHaveProperty("CLS_FRAMES_EXPLORE");
    expect(workflow).not.toMatch(/CLS_FRAMES_EXPLORE/);
  });
});

// 005 · PR B (decisión del gestor del 19 nov 2026): en los runs 44433137464 y 44437546506, tres tramos de WebKit fallaron antes
// de correr una sola prueba: `playwright install-deps webkit` bajaba ~114 MB del mirror de apt y superó dos veces los 240 s.
// Criterio: los .deb de install-deps se guardan en caché por navegador y versión de Playwright y se reponen antes de instalar,
// con reintentos y tiempo de espera de apt; la caché solo se guarda cuando la instalación terminó bien.
describe("instalación del navegador del tramo, con caché de paquetes (PR B)", () => {
  const install = () => steps("release").find((step) => step.name === "Install the leg's browser (own time limit, one retry)")!;
  it("restaura los .deb antes de instalar, con una clave por navegador y versión de Playwright (package-lock.json)", () => {
    const names = steps("release").map((step) => step.name);
    const restore = steps("release").find((step) => step.name === "Restore the leg's apt packages");
    expect(restore?.text).toMatch(/uses: actions\/cache\/restore@v6/);
    expect(restore?.text).toMatch(/key: apt-\$\{\{ runner\.os \}\}-\$\{\{ steps\.leg\.outputs\.browser \}\}-\$\{\{ hashFiles\('package-lock\.json'\) \}\}/);
    expect(names.indexOf("Restore the leg's apt packages")).toBeLessThan(names.indexOf("Install the leg's browser (own time limit, one retry)"));
  });
  it("apt con reintentos y tiempo de espera, y los .deb restaurados en el archivo de apt antes de install-deps", () => {
    const text = install().text;
    expect(text).toMatch(/Acquire::Retries "5"; Acquire::http::Timeout "30";/);
    expect(text.indexOf("/var/cache/apt/archives/")).toBeLessThan(text.indexOf("try npx playwright install-deps"));
  });
  it("guarda la caché solo si no la había y la instalación terminó bien", () => {
    const save = steps("release").find((step) => step.name === "Save the leg's apt packages");
    expect(save?.text).toMatch(/uses: actions\/cache\/save@v6/);
    expect(/^ {8}if: (.+)$/m.exec(save!.text)?.[1]).toBe("steps.leg.outputs.run == 'true' && steps.apt.outputs.cache-hit != 'true' && steps.browser.outcome == 'success'");
  });
});

// ADR-011 §10, C6 (enmienda del 5 de diciembre de 2026): higiene de un repositorio público. Entra antes o junto con C2
// (C6, punto 5): C2 multiplica los runs y los artefactos de los borradores.
/** Las rutas que sube cada `upload-artifact`, con el job y el paso. */
function uploads() {
  return [...jobs().keys()].flatMap((job) => steps(job).filter((step) => /uses: actions\/upload-artifact@/.test(step.text)).map((step) => {
    const block = /^ {10}path: (\|\n(?: {12}.+\n?)+|.+)$/m.exec(step.text)?.[1] ?? "";
    const lines = block.startsWith("|") ? block.split("\n").slice(1).map((line) => line.trim()).filter(Boolean) : [block.trim()];
    // F152-3: las líneas con `!` son exclusiones de upload-artifact, no rutas que se suben.
    const paths = lines.filter((line) => !line.startsWith("!") && !line.startsWith("#"));
    return {
      job, step, paths,
      excludes: lines.filter((line) => line.startsWith("!")),
      overwrite: /^ {10}overwrite: true$/m.test(step.text),
      name: /^ {10}name: (.+)$/m.exec(step.text)?.[1]?.trim() ?? "",
      retention: /^ {10}retention-days: (\d+)$/m.exec(step.text)?.[1],
      condition: /^ {8}if: (.+)$/m.exec(step.text)?.[1] ?? "success()",
    };
  }));
}

/** Los jobs que pueden correr en un `pull_request` (borrador o listo, con C2 encendido o apagado). */
const prJobs = () => [...jobs().keys()].filter((job) => [true, false].some((draft) => ["", "off"].some((vars) =>
  runs(field(job, "if") ?? "success()", { event: "pull_request", draft, vars, db: "", inputs: {} }))));

/** C6, punto 2: la lista cerrada de rutas que el workflow puede subir. Una ruta nueva entra aquí en el mismo PR que la sube. */
const ALLOWED_PATHS = new Set([
  "test-results/", // trazas, vídeos y capturas: solo con fallo en el gate (3 días); `evidence` y `release`, a mano
  "test-results/evidence/",
  // C4: el informe reducido, el JSON concreto de cada job y nunca la carpeta (F152-3).
  ...GATE_JOBS.map((job) => `\${{ runner.temp }}/informe/${job}.json`),
  "${{ runner.temp }}/database.types.ts",
  "${{ runner.temp }}/auth-bootstrap.json",
  "${{ runner.temp }}/postgres-execute-inventory.txt",
]);

describe("C6 · higiene de un repositorio público (ADR-011 §10)", () => {
  it("el workflow declara permissions: contents: read y ningún job lo amplía", () => {
    const head = workflow.slice(0, workflow.indexOf("\njobs:\n"));
    expect(/^permissions:\n((?: {2}.+\n)+)/m.exec(head)?.[1]).toBe("  contents: read\n");
    for (const [job, text] of jobs()) expect(text, job).not.toMatch(/^\s+permissions:/m);
  });

  it("no hay ningún disparador pull_request_target", () => {
    // Fuera de los comentarios, que lo nombran para prohibirlo.
    const code = workflow.split("\n").filter((line) => !/^\s*#/.test(line)).join("\n");
    expect(code).not.toMatch(/pull_request_target/);
    expect(code).toMatch(/^ {2}pull_request:$/m);
  });

  it("ningún job que corra en pull_request usa secrets.*", () => {
    const pr = prJobs();
    expect(pr).toEqual(expect.arrayContaining(["inputs-guard", ...GATE, "gate-completo"]));
    for (const job of pr) expect(jobs().get(job), job).not.toMatch(/secrets\./);
  });

  // F152-3: el `env:` del workflow llega a todos los jobs, también a los de PR, y el `env:` de un job, a todos sus pasos. Ni
  // uno ni otro pueden nombrar un secreto, en ninguna de sus formas (`secrets.X`, `secrets['X']`, `toJSON(secrets)`).
  const secretRef = /\bsecrets\s*(?:\.|\[|\))/;
  const code = (text: string) => text.split("\n").filter((line) => !/^\s*#/.test(line)).join("\n");
  /** Los bloques `env:` de un texto a una sangría dada: la línea y las más sangradas que la siguen. */
  const envBlocks = (text: string, indent: number) => [...text.matchAll(new RegExp(`^ {${indent}}env:\\n((?: {${indent + 2},}.*\\n?)*)`, "gm"))].map((match) => match[1]);

  it("la guardia de secretos reconoce sus formas y no confunde un comentario", () => {
    for (const sample of ["${{ secrets.TOKEN }}", "${{ secrets['TOKEN'] }}", "${{ toJSON(secrets) }}", "${{ secrets [ 'X' ] }}"]) expect(sample).toMatch(secretRef);
    for (const sample of ["# sin secrets.* en jobs de PR", "secretsfile: x"]) expect(code(sample)).not.toMatch(secretRef);
  });

  it("ni el env: global del workflow ni el env: de ningún job de PR nombran un secreto", () => {
    const head = workflow.slice(0, workflow.indexOf("\njobs:\n") + 1);
    const global = envBlocks(head, 0);
    expect(global).toHaveLength(1);
    expect(global[0]).toMatch(/JUNTIA_CI_MODE/);
    expect(code(head)).not.toMatch(secretRef);
    for (const job of prJobs()) {
      const text = jobs().get(job) ?? "";
      for (const block of envBlocks(text, 4)) expect(code(block), `${job} · env del job`).not.toMatch(secretRef);
      expect(code(text), job).not.toMatch(secretRef);
    }
    // Y la guardia funciona: un secreto en el env global o en el de un job la deja en rojo.
    const tainted = head.replace("  JUNTIA_CI_REPORT: \"1\"\n", "  JUNTIA_CI_REPORT: \"1\"\n  TOKEN: ${{ secrets.TOKEN }}\n");
    expect(tainted).not.toBe(head);
    expect(envBlocks(tainted, 0).join("\n")).toMatch(secretRef);
    expect(envBlocks("  db:\n    env:\n      KEY: ${{ toJSON(secrets) }}\n    steps:\n", 4).join("\n")).toMatch(secretRef);
  });

  it("ningún checkout persiste las credenciales (ningún job empuja ni consulta el remoto después del checkout)", () => {
    const checkouts = [...jobs()].flatMap(([job]) => steps(job).filter((step) => /uses: actions\/checkout@/.test(step.text)).map((step) => ({ job, step })));
    expect(checkouts.length).toBeGreaterThanOrEqual(9);
    for (const { job, step } of checkouts) expect(step.text, job).toMatch(/^ {8}with:\n(?: {10}.*\n)*? {10}persist-credentials: false$/m);
    expect(code(workflow)).not.toMatch(/git (?:push|fetch|pull|ls-remote)\b/);
  });

  // Gestor, gate del PR #152 sobre bbe5ee6 (run 47548581645): «Re-run failed jobs» conserva el run_id, y upload-artifact
  // v4+ falla con 409 si el nombre ya existe en el run, salvo con overwrite (que borra el anterior y sube el nuevo).
  it("cada artefacto de un job del gate sube con overwrite: true, y gate-completo descarga del run actual", () => {
    const gate = uploads().filter((item) => GATE_JOBS.includes(item.job));
    expect(gate.map((item) => item.name).sort()).toEqual(["auth-bootstrap-description", "database-types", "informe-a11y-session", "informe-app", "informe-db-integration", "informe-db-sql", "informe-e2e", "informe-restore-drill", "playwright-a11y-session", "playwright-e2e"]);
    for (const upload of gate) expect(upload.overwrite, `${upload.job} · ${upload.name}`).toBe(true);
    // Sin run-id ni run_attempt: el run actual, donde overwrite deja un solo informe por nombre, el del intento nuevo.
    const download = steps("gate-completo").find((step) => /actions\/download-artifact@/.test(step.text))!;
    expect(download.text).not.toMatch(/run-id:|github-token:|merge-multiple: true/);
  });

  // F152-5 (revisión del PR #152, ronda 2): un informe obligatorio que falta hace fallar su propio paso, y el id de lo que
  // publicó ESE intento sale como output del job, para que gate-completo lo exija y descargue solo ese.
  it("los informes de todos los jobs del gate fallan si no hay archivo y su artifact-id es el output `informe` de su job", () => {
    for (const job of GATE_JOBS) {
      const upload = uploads().find((item) => item.job === job && item.name === `informe-${job}`)!;
      expect(/^ {8}id: (.+)$/m.exec(upload.step.text)?.[1], job).toBe("informe");
      expect(/^ {10}if-no-files-found: (.+)$/m.exec(upload.step.text)?.[1], job).toBe("error");
      expect(upload.condition, job).toBe("always()");
      expect(/^ {4}outputs:\n(?: {6}#.*\n)* {6}informe: (.+)$/m.exec(jobs().get(job) ?? "")?.[1], job).toBe("${{ steps.informe.outputs.artifact-id }}");
    }
    // Los artefactos opcionales de diagnóstico no cambian (F152-5 no los toca).
    for (const upload of uploads().filter((item) => GATE_JOBS.includes(item.job) && !item.name.startsWith("informe-"))) {
      expect(/^ {10}if-no-files-found: (.+)$/m.exec(upload.step.text)?.[1], upload.name).toBe("ignore");
    }
  });

  it("los artefactos de fallo del gate excluyen sesiones, entornos, HAR y trazas", () => {
    const failures = uploads().filter((item) => GATE_JOBS.includes(item.job) && item.paths.includes("test-results/"));
    expect(failures.map((item) => item.job).sort()).toEqual(["a11y-session", "e2e"]);
    for (const upload of failures) {
      expect(upload.excludes, upload.job).toEqual(["!test-results/**/.auth/**", "!test-results/**/*.env*", "!test-results/**/*storage*state*", "!test-results/**/*.har", "!test-results/**/trace*.zip"]);
    }
  });

  it("cada artefacto sube solo desde la lista cerrada de rutas", () => {
    const all = uploads();
    expect(all.length).toBeGreaterThan(0);
    for (const upload of all) for (const path of upload.paths) expect(ALLOWED_PATHS.has(path), `${upload.job} · ${upload.name}: ${path}`).toBe(true);
  });

  it("ninguna ruta subida es un .auth de Playwright, un .env, la salida de supabase status ni un volcado o copia de base de datos", () => {
    const forbidden = /playwright\/\.auth|\.env|supabase-start|supabase status|\.dump\b|\.sql\b|\.sql\.gz|(?<!\/informe\/)restore-drill|backup|juntia-raw|\$\{\{ runner\.temp \}\}\/?$/;
    for (const upload of uploads()) for (const path of upload.paths) expect(path, `${upload.job} · ${upload.name}`).not.toMatch(forbidden);
    // C3: el informe del job `restore-drill` (informe/restore-drill.json) se permite; la carpeta de trabajo del ensayo, nunca.
    expect("${{ runner.temp }}/restore-drill.Ab12Cd/data.sql").toMatch(forbidden);
    expect("${{ runner.temp }}/restore-drill.Ab12Cd").toMatch(forbidden);
    expect("${{ runner.temp }}/informe/restore-drill.json").not.toMatch(forbidden);
    // La salida de supabase start/status nunca cae en una carpeta que se sube.
    for (const line of workflow.split("\n").filter((text) => /supabase (?:start|status)/.test(text))) expect(line).not.toMatch(/test-results|informe/);
  });

  it("test-results/ del gate sube solo con fallo y 3 días; el informe reducido, siempre y 7 días, uno por job del gate", () => {
    for (const upload of uploads().filter((item) => GATE_JOBS.includes(item.job) && item.paths.includes("test-results/"))) {
      expect(upload.condition, upload.job).toBe("failure()");
      expect(upload.retention, upload.job).toBe("3");
    }
    const reports = uploads().filter((item) => item.paths.some((path) => path.includes("/informe/")));
    expect(reports.map((item) => item.job).sort()).toEqual([...GATE_JOBS].sort());
    for (const report of reports) {
      expect(report.paths, report.job).toEqual([`\${{ runner.temp }}/informe/${report.job}.json`]);
      expect(report.condition, report.job).toBe("always()");
      expect(report.retention, report.job).toBe("7");
      expect(report.name, report.job).toBe(`informe-${report.job}`);
    }
  });

  it("el informe sube desde una carpeta propia, distinta de la de los JSON crudos, que nunca se sube (C6, punto 3)", () => {
    const env = { RUNNER_TEMP: "/runner/tmp" };
    expect(reportDir(env).split("\\").join("/")).toBe("/runner/tmp/informe");
    expect(rawDir(env).split("\\").join("/")).toBe("/runner/tmp/juntia-raw");
    for (const upload of uploads()) for (const path of upload.paths) expect(path).not.toMatch(/juntia-raw/);
  });
});

// ADR-011 §10, C2: CI en los borradores, con los selectores, y un solo interruptor.
describe("C2 · borradores con selectores (ADR-011 §10)", () => {
  it("un solo interruptor, la variable JUNTIA_CI_BORRADORES, solo en el guardia; sin la variable, encendido", () => {
    expect(workflow.match(/vars\.[A-Z_]+/g)).toEqual(["vars.JUNTIA_CI_BORRADORES"]);
    expect(field("inputs-guard", "if")).toMatch(/vars\.JUNTIA_CI_BORRADORES != 'off'/);
    expect(runs(field("inputs-guard", "if")!, { event: "pull_request", draft: true, inputs: {} })).toBe(true);
    expect(runs(field("inputs-guard", "if")!, { event: "pull_request", draft: true, vars: "off", inputs: {} })).toBe(false);
  });

  it("cancel-in-progress por PR se conserva", () => {
    expect(workflow).toMatch(/^concurrency:\n {2}group: ci-\$\{\{ github\.event\.pull_request\.number \|\| github\.ref \}\}\n {2}cancel-in-progress: true$/m);
  });

  it("los tipos de pull_request cubren el borrador y el paso a listo, y el filtro de documentos sigue", () => {
    expect(workflow).toMatch(/^ {4}types: \[opened, synchronize, reopened, ready_for_review\]$/m);
    expect(workflow).toMatch(/^ {6}- "!\*\*\/\*\.md"$/m);
  });

  it("el selector de db corre en el guardia solo en un borrador, con la historia completa, y si se cae db corre", () => {
    const select = steps("inputs-guard").find((step) => /id: select_db/.test(step.text))!;
    expect(select.text).toMatch(/node scripts\/db-select\.mjs --base "\$DB_BASE"/);
    expect(select.text).toMatch(/continue-on-error: true/);
    const draftOnly = "github.event_name == 'pull_request' && github.event.pull_request.draft == true";
    expect(/^ {8}if: (.+)$/m.exec(select.text)?.[1]).toBe(draftOnly);
    const checkout = steps("inputs-guard").find((step) => /fetch-depth: 0/.test(step.text))!;
    expect(/^ {8}if: (.+)$/m.exec(checkout.text)?.[1]).toBe(draftOnly);
    expect(jobs().get("inputs-guard")).toMatch(/^ {6}db: \$\{\{ steps\.select_db\.outputs\.run \}\}$/m);
  });
});

// ADR-011 §10, C1: el gate completo, sin selector, y el agregador `gate-completo` (puntos 5 a 7).
describe("C1 · gate completo y agregador (ADR-011 §10)", () => {
  const mode = (context: Context) => evaluateValue(workflowEnv("JUNTIA_CI_MODE"), context);

  it("el modo es full solo en un PR que no es borrador; borrador y lanzamiento a mano son partial", () => {
    expect(mode({ event: "pull_request", draft: false, inputs: {} })).toBe("full");
    expect(mode({ event: "pull_request", draft: true, inputs: {} })).toBe("partial");
    expect(mode({ event: "workflow_dispatch", inputs: {} })).toBe("partial");
  });

  it("en full no corre ningún selector: e2e corre todas las specs y a11y-session todos los archivos con el registro completo", () => {
    const full: Context = { event: "pull_request", draft: false, inputs: {} };
    expect(runs(stepIf("e2e", /^Select E2E specs by area$/), full)).toBe(false);
    expect(runs(stepIf("a11y-session", /^Select light accessibility files by area$/), full)).toBe(false);
    // Sin el selector, sus salidas quedan vacías: ci.mjs pasa todas las specs (E2E_SPECS) y todos los archivos con todo el
    // registro (A11Y_FILES, A11Y_ROUTE_AREAS), y ningún paso de a11y-session se salta por skip.
    const smoke = steps("e2e").find((step) => step.name === "E2E smoke (selected specs)")!;
    expect(smoke.text).toMatch(/E2E_SPECS: \$\{\{ steps\.select\.outputs\.specs \}\}/);
    const axe = steps("a11y-session").find((step) => /^Axe of the states/.test(step.name))!;
    expect(axe.text).toMatch(/A11Y_FILES: \$\{\{ steps\.select_a11y\.outputs\.files \}\}/);
    expect(axe.text).toMatch(/A11Y_ROUTE_AREAS: \$\{\{ steps\.select_a11y\.outputs\.route_areas \}\}/);
    const skippable = steps("a11y-session").filter((item) => /^ {8}if: .*skip != 'true'/m.test(item.text));
    expect(skippable.length).toBeGreaterThan(3);
    for (const step of skippable) expect(runs(/^ {8}if: (.+)$/m.exec(step.text)![1], full), step.name).toBe(true);
    // Los db-* corren aunque el selector diga false; app no tiene selector.
    for (const job of DB) expect(runs(field(job, "if")!, { ...full, db: "false" }), job).toBe(true);
  });

  it("gate-completo depende de todos los jobs del gate con always(), solo en un PR listo, y acredita con scripts/ci-gate.mjs", () => {
    expect(field("gate-completo", "if")).toBe("always() && github.event_name == 'pull_request' && github.event.pull_request.draft == false");
    expect(runs(field("gate-completo", "if")!, { event: "pull_request", draft: true, inputs: {} })).toBe(false);
    expect(runs(field("gate-completo", "if")!, { event: "workflow_dispatch", inputs: {} })).toBe(false);
    const accredit = steps("gate-completo").find((step) => step.name === "Accredit the full gate")!;
    expect(accredit.text).toMatch(/NEEDS_JSON: \$\{\{ toJSON\(needs\) \}\}/);
    expect(accredit.text).toMatch(/EVENT_HEAD: \$\{\{ github\.event\.pull_request\.head\.sha \}\}/);
    expect(accredit.text).toMatch(/EVENT_BASE: \$\{\{ github\.event\.pull_request\.base\.sha \}\}/);
    expect(accredit.text).toMatch(/node scripts\/ci-gate\.mjs accredit --reports "\$RUNNER_TEMP\/informes"/);
    // El paso de acreditación no se salta ni se tolera su fallo.
    expect(accredit.text).not.toMatch(/^ {8}(?:if|continue-on-error):/m);
    const download = steps("gate-completo").find((step) => /actions\/download-artifact@/.test(step.text))!;
    // F152-5: solo los ids que declaran los jobs en su intento vigente, nunca un patrón por nombre.
    expect(download.text).not.toMatch(/^ {10}(?:pattern|name):/m);
    expect(/^ {10}artifact-ids: (.+)$/m.exec(download.text)?.[1]).toBe(GATE_JOBS.map((job) => `\${{ needs.${job}.outputs.informe }}`).join(","));
    // El checkout del agregador trae lo que cada suite por archivo debe cubrir, del mismo commit evaluado.
    const checkout = steps("gate-completo").find((step) => /actions\/checkout@/.test(step.text))!;
    // src/ y tests/: el inventario de Vitest (F152-2).
    const sparse = checkout.text.split("\n").map((line) => line.trim());
    for (const path of ["scripts/ci-gate.mjs", "scripts/ci-report.mjs", "src/", "tests/", "supabase/tests/"]) expect(sparse, path).toContain(path);
    expect(checkout.text).not.toMatch(/ref:/);
  });

  it("cada job del gate declara modo, HEAD y base al principio de su resumen", () => {
    for (const job of GATE_JOBS) {
      const first = steps(job)[0];
      expect(first.name, job).toBe("Start job clock");
      expect(first.text, job).toMatch(/\*\*Modo:\*\*.*\$JUNTIA_CI_MODE.*\$JUNTIA_CI_HEAD.*JUNTIA_CI_BASE.*>> "\$GITHUB_STEP_SUMMARY"/);
    }
    expect(workflowEnv("JUNTIA_CI_HEAD")).toBe("${{ github.event.pull_request.head.sha || github.sha }}");
    expect(workflowEnv("JUNTIA_CI_BASE")).toBe("${{ github.event.pull_request.base.sha }}");
    expect(workflowEnv("JUNTIA_CI_REPORT")).toBe('"1"');
  });

  // Gate del PR #152 (run 47545187082): falló la integración y el ensayo de restauración «no corrió», porque la instalación
  // de PostgreSQL 17 no llevaba always(). C1 pide que cada control corra. Con C3, el ensayo va en su propio job y ningún
  // fallo de pgTAP ni de la integración puede llevárselo; dentro de cada job, los controles siguen sin depender de un paso
  // anterior que no sea el Supabase o las dependencias (sin ellos no tendrían con qué).
  it("db-sql y restore-drill: los tipos y el ensayo corren aunque falle un paso anterior, y no sin Supabase o sin dependencias", () => {
    const pr: Context = { event: "pull_request", draft: false, inputs: {} };
    const stepRuns = (job: string, name: RegExp, outcomes: Record<string, string>) => runs(stepIf(job, name), { ...pr, outcomes });
    const ok = { database: "success", install: "success" };
    for (const [job, control] of [["db-sql", /^Check generated types$/], ["restore-drill", /^Install plain PostgreSQL 17 from PGDG$/]] as const) {
      expect(stepRuns(job, control, ok), String(control)).toBe(true);
      expect(stepRuns(job, control, { ...ok, database: "failure" }), String(control)).toBe(false);
      expect(stepRuns(job, control, { ...ok, install: "failure" }), String(control)).toBe(false);
    }
    expect(stepRuns("restore-drill", /^Restore drill and nine negative controls$/, { ...ok, plain: "success" })).toBe(true);
    expect(stepRuns("restore-drill", /^Restore drill and nine negative controls$/, { ...ok, plain: "failure" })).toBe(false);
    expect(stepRuns("restore-drill", /^Restore drill and nine negative controls$/, { ...ok, plain: "skipped" })).toBe(false);
    // Cada `if` lleva always(): el fallo de un paso anterior (pgTAP en db-sql, la descripción de Auth en restore-drill) no los salta.
    expect(stepIf("db-sql", /^Check generated types$/)).toMatch(/^always\(\) && /);
    for (const name of [/^Install plain PostgreSQL 17 from PGDG$/, /^Restore drill and nine negative controls$/]) expect(stepIf("restore-drill", name), String(name)).toMatch(/^always\(\) && /);
  });

  it("los jobs del gate que se acreditan son los de scripts/ci-gate.mjs", () => {
    expect([...GATE_JOBS]).toEqual(GATE);
  });
});

// ADR-011 §10, C3 (enmienda del 5 de diciembre de 2026): `db` se parte en tres jobs paralelos, sin quitar ningún control y
// sin ampliar ningún presupuesto. Medido el 5 dic 2026 (runs 47549698443, 47565815682 y 47569679530): `db` 445–578 s.
describe("C3 · db partido en db-sql, db-integration y restore-drill (ADR-011 §10)", () => {
  /** Los comandos de scripts/ci.mjs que corre un job (`node scripts/ci.mjs run <comandos>`). */
  const commands = (job: string) => steps(job).flatMap((step) => [...step.text.matchAll(/node scripts\/ci\.mjs run ([^\n]+)/g)].flatMap((match) => match[1].trim().split(/\s+/)));

  it("ya no existe un job db; los tres son los DB_JOBS de scripts/ci-gate.mjs y están en el gate", () => {
    expect(jobs().has("db")).toBe(false);
    expect([...DB_JOBS]).toEqual(DB);
    for (const job of DB) expect(jobs().has(job), job).toBe(true);
    expect(GATE_JOBS).toEqual(expect.arrayContaining(DB));
  });

  it("corren en paralelo: cada uno depende solo del guardia, con la misma condición, ubuntu-24.04 y el tope de 10 min de db", () => {
    const condition = field(DB[0], "if");
    for (const job of DB) {
      expect(needsOf(job), job).toEqual(["inputs-guard"]);
      expect(field(job, "if"), job).toBe(condition);
      expect(field(job, "runs-on"), job).toBe("ubuntu-24.04");
      expect(field(job, "timeout-minutes"), job).toBe("10");
    }
  });

  it("presupuestos: cada db-* conserva el aviso de 360 s de db, que no bloquea, también en el barrido; no pasa a 660 s", () => {
    for (const job of DB) {
      expect(SUPABASE_JOBS, job).not.toContain(job);
      expect(jobBudget({ GITHUB_JOB: job }), job).toEqual({ seconds: 360, blocking: false });
      expect(jobBudget({ GITHUB_JOB: job, A11Y_LEVEL: "sweep" }), job).toEqual({ seconds: 360, blocking: false });
    }
  });

  it("cada uno arranca su propio Supabase del runner, con las credenciales enmascaradas, y lo para al final", () => {
    for (const job of DB) {
      const start = steps(job).find((step) => step.name === "Start Supabase and reset the runner database");
      expect(start?.text, job).toMatch(/supabase start -x /);
      expect(start?.text, job).toMatch(/::add-mask::\$value/);
      expect(start?.text, job).toMatch(/supabase db reset/);
      expect(/^ {8}id: (.+)$/m.exec(start?.text ?? "")?.[1], job).toBe("database");
      const stop = steps(job).find((step) => step.name === "Stop Supabase");
      expect(/^ {8}if: (.+)$/m.exec(stop?.text ?? "")?.[1], job).toBe("always()");
    }
  });

  it("los cuatro controles de db, cada uno en un solo job y en el que lo acredita: pgTAP y tipos, integración, ensayo", () => {
    expect(commands("db-sql")).toEqual(["ci", "test:db", "db:types:check"]);
    expect(commands("db-integration")).toEqual(["ci", "test:integration"]);
    expect(commands("restore-drill")).toEqual(["ci", "db:restore-drill"]);
    for (const job of DB) expect(commands(job).filter((command) => command !== "ci"), job).toEqual(MANDATORY[job as keyof typeof MANDATORY].map(({ command }) => command));
    const all = DB.flatMap((job) => commands(job).filter((command) => command !== "ci")).sort();
    expect(all).toEqual(["db:restore-drill", "db:types:check", "test:db", "test:integration"]);
  });

  it("restore-drill tiene Supabase y además PostgreSQL 17 plano en su puerto, la historia completa para N6 y lo para al final", () => {
    expect(jobs().get("restore-drill")).toMatch(/^ {6}PLAIN_PG_PORT: 15432$/m);
    for (const job of ["db-sql", "db-integration"]) {
      expect(jobs().get(job), job).not.toMatch(/PLAIN_PG_PORT|postgresql-17|pg_createcluster/);
    }
    const checkout = steps("restore-drill").find((step) => /actions\/checkout@/.test(step.text))!;
    expect(checkout.text).toMatch(/fetch-depth: 0/);
    const names = steps("restore-drill").map((step) => step.name);
    const order = ["Start Supabase and reset the runner database", "Install dependencies", "Describe Auth bootstrap for the plain PostgreSQL restore", "Install plain PostgreSQL 17 from PGDG", "Restore drill and nine negative controls", "Stop plain PostgreSQL", "Stop Supabase"];
    expect(order.map((name) => names.indexOf(name))).toEqual([...order.map((name) => names.indexOf(name))].sort((a, b) => a - b));
    for (const name of order) expect(names, name).toContain(name);
  });

  it("los artefactos de diagnóstico van con el job que tiene lo que describen: tipos en db-sql, Auth e inventario en restore-drill", () => {
    const byName = (name: string) => uploads().filter((item) => item.name === name);
    expect(byName("database-types").map((item) => item.job)).toEqual(["db-sql"]);
    expect(byName("auth-bootstrap-description").map((item) => item.job)).toEqual(["restore-drill"]);
    expect(byName("auth-bootstrap-description")[0].paths).toEqual(["${{ runner.temp }}/auth-bootstrap.json", "${{ runner.temp }}/postgres-execute-inventory.txt"]);
    // El informe de cada uno, con su nombre y su JSON, y gate-completo lo descarga por su id.
    for (const job of DB) expect(byName(`informe-${job}`).map((item) => item.paths), job).toEqual([[`\${{ runner.temp }}/informe/${job}.json`]]);
    expect(needsOf("gate-completo")).toEqual(expect.arrayContaining(DB));
  });
});
