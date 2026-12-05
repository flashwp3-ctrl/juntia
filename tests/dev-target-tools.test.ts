// @vitest-environment node
// Decisión 18: piezas de `npm run *:dev` sin red. El lector TAP aplica las reglas de pg_prove (CI) a la salida de psql,
// y el bloqueo deja a un solo agente usar juntia-dev desde los worktrees de un clon.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { acquireDevLock, alive, killTree, TreeStillAliveError, unlockDevLock } from "../scripts/dev-target/lock.mjs";
import { runInSession } from "../scripts/dev-target/session.mjs";
import { candidateChanges, compareMigrations, describePlan, pgtapStep, planSession, resetDecision, runSequence, sessionSteps, snapshotCandidate, stepName, verifyEnv } from "../scripts/dev-target/sequence.mjs";
import { readTap } from "../scripts/dev-target/tap.mjs";
import { devWorkers, INTEGRATION_PROJECTS, integrationArgs, planE2E, planIntegration, withWorkers } from "../scripts/dev-target/e2e-plan.mjs";
import {measurementConfig,measurementPlan} from "../scripts/dev-target/playwright-measurement.mjs";

describe("lector TAP de test:db:dev", () => {
  it("pasa con todas las pruebas ok y el plan al final (no_plan) o al principio (plan)", () => {
    expect(readTap("ok 1 - a\nok 2 - b\n1..2\n", 0)).toMatchObject({ ok: true, total: 2, failed: 0 });
    expect(readTap("1..1\nok 1 - a\n", 0).ok).toBe(true);
  });
  it.each([
    ["un not ok", "ok 1 - a\nnot ok 2 - b\n# Failed test 2\n1..2\n", 0, /not ok 2 - b/],
    ["un plan que no coincide", "ok 1 - a\n1..2\n", 0, /plan de 2 y 1 pruebas/],
    ["sin plan", "ok 1 - a\n", 0, /sin plan/],
    ["psql con error", "ok 1 - a\n1..1\n", 3, /psql terminó con 3/],
    ["ninguna prueba", "", 0, /ninguna prueba/],
  ])("falla con %s", (_, output, code, problem) => {
    const tap = readTap(output, code);
    expect(tap.ok).toBe(false);
    expect(tap.problems.join(" · ")).toMatch(problem);
  });
  it("no cuenta como fallo un not ok marcado TODO", () => {
    expect(readTap("ok 1 - a\nnot ok 2 - b # TODO pendiente\n1..2\n", 0).ok).toBe(true);
  });
});

describe("bloqueo de un solo agente (F48-2)", () => {
  let dir = "";
  afterEach(() => { if (dir) rmSync(dir, { recursive: true, force: true }); });
  const lockIn = () => { dir = mkdtempSync(join(tmpdir(), "juntia-lock-")); return join(dir, "juntia-dev.lock"); };
  const owner = (lock: string, data: object) => { mkdirSync(lock); writeFileSync(join(lock, "owner.json"), JSON.stringify(data)); };
  const orphan = { branch: "vieja", command: "e2e", startedAt: "2026-11-06T10:00:00.000Z", host: "este-equipo", pid: 4242, runId: "11111111-1111-4111-8111-111111111111" };

  it("deja tomarlo una vez, nombra rama y ejecución, y lo suelta", () => {
    const lock = lockIn();
    const release = acquireDevLock(lock, { branch: "feat/a", command: "test:db" });
    const meta = JSON.parse(readFileSync(join(lock, "owner.json"), "utf8"));
    expect(meta).toMatchObject({ branch: "feat/a", command: "test:db", pid: process.pid });
    expect(meta.runId).toMatch(/^[0-9a-f-]{36}$/);
    expect(() => acquireDevLock(lock, { branch: "feat/b", command: "e2e" })).toThrow(new RegExp(`en uso: rama feat/a, comando test:db.*ejecución ${meta.runId}`));
    release();
    expect(existsSync(lock)).toBe(false);
    acquireDevLock(lock, { branch: "feat/b", command: "e2e" })();
  });

  it("de seis procesos que lo piden a la vez, solo uno lo obtiene", async () => {
    const lock = lockIn();
    const lockModule = pathToFileURL(join(process.cwd(), "scripts", "dev-target", "lock.mjs")).href;
    const script = `import { acquireDevLock } from ${JSON.stringify(lockModule)};
let release = null;
try { release = acquireDevLock(${JSON.stringify(lock)}, { branch: "carrera", command: "e2e" }); process.stdout.write("ok\\n"); }
catch { process.stdout.write("ocupado\\n"); }
process.stdin.resume(); process.stdin.on("end", () => { if (release) release(); });`;
    const children = Array.from({ length: 6 }, () => spawn(process.execPath, ["--input-type=module", "-e", script], { stdio: ["pipe", "pipe", "inherit"] }));
    const answers = await Promise.all(children.map((child) => new Promise<string>((resolve) => child.stdout.once("data", (chunk) => resolve(String(chunk).trim())))));
    expect(answers.filter((answer) => answer === "ok")).toHaveLength(1);
    expect(answers.filter((answer) => answer === "ocupado")).toHaveLength(5);
    await Promise.all(children.map((child) => new Promise((resolve) => { child.once("close", resolve); child.stdin.end(); })));
    expect(existsSync(lock)).toBe(false);
  }, 30_000);

  it("un bloqueo cuyo dueño murió no se recupera solo: se niega y remite a dev:unlock", () => {
    const lock = lockIn();
    owner(lock, orphan);
    expect(() => acquireDevLock(lock, { branch: "nueva", command: "reset" }, { host: "este-equipo", isAlive: () => false }))
      .toThrow(/bloqueo huérfano: rama vieja.*ejecución 11111111-1111-4111-8111-111111111111.*npm run dev:unlock -- --force/);
    expect(JSON.parse(readFileSync(join(lock, "owner.json"), "utf8")).branch).toBe("vieja");
  });

  it("unos metadatos ilegibles o incompletos tampoco se recuperan", () => {
    const lock = lockIn();
    mkdirSync(lock);
    expect(() => acquireDevLock(lock, { branch: "mia", command: "reset" })).toThrow(/sin metadatos legibles.*dev:unlock/);
    writeFileSync(join(lock, "owner.json"), JSON.stringify({ branch: "a-medias" }));
    expect(() => acquireDevLock(lock, { branch: "mia", command: "reset" })).toThrow(/sin metadatos legibles/);
  });

  it("dev:unlock enseña el dueño y solo borra con --force", () => {
    const lock = lockIn();
    expect(unlockDevLock(lock)).toMatchObject({ removed: false, message: expect.stringMatching(/No hay bloqueo/) });
    owner(lock, orphan);
    const shown = unlockDevLock(lock, { host: "este-equipo", isAlive: () => false });
    expect(shown.removed).toBe(false);
    expect(shown.message).toMatch(/rama vieja.*ejecución 11111111.*ese PID ya no existe.*--force/);
    expect(existsSync(lock)).toBe(true);
    expect(unlockDevLock(lock, { force: true, host: "este-equipo", isAlive: () => false }).removed).toBe(true);
    expect(existsSync(lock)).toBe(false);
  });

});

// F48-2: la sesión (session.mjs) es el único punto que suelta el bloqueo, y `runInSession` es el flujo que comparte con
// run.mjs (F48-2C). Con una señal no empieza ningún paso nuevo y el bloqueo sigue mientras quede algún proceso del
// grupo de un paso, aunque su proceso principal ya haya terminado (F48-2A).
describe("sesión de juntia-dev: cancelación y liberación (F48-2)", () => {
  let dir = "";
  afterEach(() => { if (dir) rmSync(dir, { recursive: true, force: true }); });
  const lockIn = () => { dir = mkdtempSync(join(tmpdir(), "juntia-session-")); return join(dir, "juntia-dev.lock"); };
  const sessionModule = () => JSON.stringify(pathToFileURL(join(process.cwd(), "scripts", "dev-target", "session.mjs")).href);
  /** Vida real: en Linux, /proc/<pid>/stat con un estado distinto de Z (un zombi responde a kill(pid, 0)). */
  const reallyAlive = (pid: number) => {
    if (process.platform !== "linux") return alive(pid);
    try { const stat = readFileSync(`/proc/${pid}/stat`, "utf8"); return stat.slice(stat.lastIndexOf(")") + 2)[0] !== "Z"; } catch { return false; }
  };
  const killQuietly = (pid: number | undefined, group = false) => { if (!pid) return; try { process.kill(group ? -pid : pid, "SIGKILL"); } catch { /* ya no existe */ } };

  it("runInSession: el finally espera la cancelación; el bloqueo sigue hasta que termina el árbol (todas las plataformas)", async () => {
    const lock = lockIn();
    const exit = vi.fn();
    let openGate!: () => void;
    const gate = new Promise<void>((resolve) => { openGate = resolve; });
    let flowReturned!: () => void;
    const returned = new Promise<void>((resolve) => { flowReturned = resolve; });
    const grandchild = "setInterval(() => {}, 1000)";
    const child = `const { spawn } = require("node:child_process");
const g = spawn(process.execPath, ["-e", ${JSON.stringify(grandchild)}], { stdio: "ignore" });
process.stdout.write("grand:" + g.pid + "\\n");
setInterval(() => {}, 1000);`;
    let grand = 0;
    const running = runInSession({ lockDir: lock, branch: "s", command: "prueba", exit,
      // La terminación no acaba hasta que la prueba lo decide: así se ve si alguien suelta el bloqueo antes.
      terminate: async (target, signal) => { await killTree(target, signal); await gate; } }, async (session) => {
      const step = session.spawn(process.execPath, ["-e", child], { stdio: ["ignore", "pipe", "inherit"] })!;
      grand = Number(/grand:(\d+)/.exec(await new Promise<string>((resolve) => step.stdout!.once("data", (chunk) => resolve(String(chunk)))))![1]);
      void session.cancel("SIGTERM");
      await new Promise((resolve) => step.once("close", resolve));
      expect(session.spawn(process.execPath, ["-e", "0"], {}), "ningún paso empieza después de la señal").toBeNull();
      flowReturned();
      return grand;
    });
    try {
      await returned;
      for (let tick = 0; tick < 5; tick++) await new Promise((resolve) => setImmediate(resolve));
      expect(existsSync(lock), "el flujo terminó pero la cancelación no: el bloqueo sigue").toBe(true);
      openGate();
      await running;
      expect(reallyAlive(grand)).toBe(false);
      expect(existsSync(lock)).toBe(false);
      expect(exit).toHaveBeenCalledExactlyOnceWith(143);
    } finally {
      openGate();
      killQuietly(grand);
    }
  }, 30_000);

  it("sin señal, close() suelta el bloqueo; sin close() (salida fatal) el bloqueo queda huérfano", async () => {
    const lock = lockIn();
    expect(await runInSession({ lockDir: lock, branch: "s", command: "prueba", exit: vi.fn() }, async () => "hecho")).toBe("hecho");
    expect(existsSync(lock)).toBe(false);
    const fatal = `import { openDevSession } from ${sessionModule()};
openDevSession({ lockDir: ${JSON.stringify(lock)}, branch: "fatal", command: "prueba" });
throw new Error("fatal");`;
    const crashed = spawn(process.execPath, ["--input-type=module", "-e", fatal], { stdio: "ignore" });
    expect(await new Promise((resolve) => crashed.once("close", resolve))).not.toBe(0);
    expect(existsSync(lock), "el estado del árbol no se conoce: no se suelta en exit").toBe(true);
    expect(() => acquireDevLock(lock, { branch: "otra", command: "reset" })).toThrow(/huérfano.*dev:unlock/);
  }, 30_000);

  it("killTree falla de forma explícita si el árbol sigue vivo después del límite; la sesión conserva el bloqueo", async () => {
    const immortal = { pid: 2 ** 22 + 11, exitCode: null, signalCode: null, once: () => immortal };
    await expect(killTree(immortal as never, "SIGTERM", { sigkillAfterMs: 0, giveUpAfterMs: 100, isAlive: () => true })).rejects.toBeInstanceOf(TreeStillAliveError);
    const lock = lockIn();
    const exit = vi.fn();
    const failing = runInSession({ lockDir: lock, branch: "s", command: "prueba", exit,
      terminate: async (child, signal) => { await killTree(child, signal); throw new TreeStillAliveError(child.pid!); } }, async (session) => {
      const step = session.spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], { stdio: "ignore" })!;
      await session.cancel("SIGTERM");
      return step.pid;
    });
    await expect(failing).rejects.toBeInstanceOf(TreeStillAliveError);
    expect(exit).toHaveBeenCalledExactlyOnceWith(1);
    expect(existsSync(lock), "el árbol no terminó: el bloqueo se conserva como huérfano").toBe(true);
    // Su dueño (este proceso) sigue vivo: nadie entra; cuando muera, quedará huérfano para dev:unlock --force.
    expect(() => acquireDevLock(lock, { branch: "otra", command: "reset" })).toThrow(/en uso: rama s, comando prueba/);
  }, 30_000);

  // Runner real (runInSession, el mismo flujo de run.mjs) con una señal de verdad y un nieto que ignora SIGTERM y no
  // sale nunca por su cuenta: solo el SIGKILL de killTree al grupo lo termina. Windows no entrega SIGTERM a un manejador
  // de otro proceso y `taskkill /T` no encuentra a los descendientes de una raíz que ya terminó: solo POSIX.
  const runnerScript = (lock: string, child: string, afterFirstStep: string, closedMarker: string, treeMarker: string, readyFile: string, second: string) => `import { readFileSync, writeFileSync } from "node:fs";
import { killTree } from ${JSON.stringify(pathToFileURL(join(process.cwd(), "scripts", "dev-target", "lock.mjs")).href)};
import { runInSession } from ${sessionModule()};
// Vida real del nieto en el momento en que killTree termina, antes de que la sesión suelte el bloqueo.
const grandAlive = () => { try { const pid = readFileSync(${JSON.stringify(readyFile)}, "utf8").trim(); const stat = readFileSync("/proc/" + pid + "/stat", "utf8"); return stat.slice(stat.lastIndexOf(")") + 2)[0] !== "Z"; } catch { return false; } };
await runInSession({ lockDir: ${JSON.stringify(lock)}, branch: "runner", command: "prueba",
  terminate: async (target, signal) => { await killTree(target, signal); writeFileSync(${JSON.stringify(treeMarker)}, JSON.stringify({ grandAlive: grandAlive(), lock: ${JSON.stringify(lock)} })); } }, async (session) => {
  const step = (args, marker) => new Promise((resolve) => {
    const proc = session.spawn(process.execPath, args, { stdio: ["ignore", "inherit", "inherit"] });
    if (!proc) return resolve(false);
    proc.on("close", () => { if (marker) writeFileSync(marker, "x"); resolve(true); });
  });
  await step(["-e", ${JSON.stringify(child)}], ${JSON.stringify(closedMarker)});
  ${afterFirstStep}
  await step(["-e", ${JSON.stringify(`require("node:fs").writeFileSync(${JSON.stringify(second)}, "x")`)}]);
});`;

  it.skipIf(process.platform === "win32").each([
    ["F48-2B: el hijo directo sigue vivo cuando llega la señal", false],
    ["F48-2A: el hijo directo ya terminó (close registrado) y el nieto sigue vivo en su grupo", true],
  ])("runner real · %s", async (_, childExitsFirst) => {
    const lock = lockIn();
    const readyFile = join(dir, "nieto-ready");
    const sigterm = join(dir, "nieto-recibio-sigterm");
    const closedMarker = join(dir, "hijo-close");
    const treeMarker = join(dir, "arbol-terminado");
    const second = join(dir, "segundo-paso");
    const childFile = join(dir, "hijo-pid");
    // El nieto: sin stdio heredado (no retrasa el close del hijo), en el grupo del hijo (detached: false), manejador de
    // SIGTERM instalado ANTES de escribir READY, y nunca sale por su cuenta.
    const grandchild = `const fs = require("node:fs");
process.on("SIGTERM", () => { fs.writeFileSync(${JSON.stringify(sigterm)}, "x"); });
setInterval(() => {}, 1000);
fs.writeFileSync(${JSON.stringify(readyFile)}, String(process.pid));`;
    // El hijo: lanza el nieto y, si es la variante F48-2A, sale con process.exit(0) en cuanto ve READY.
    const child = `const fs = require("node:fs");
const { spawn } = require("node:child_process");
const g = spawn(process.execPath, ["-e", ${JSON.stringify(grandchild)}], { stdio: "ignore", detached: false });
g.unref();
fs.writeFileSync(${JSON.stringify(childFile)}, String(process.pid));
const wait = setInterval(() => { if (fs.existsSync(${JSON.stringify(readyFile)})) { ${childExitsFirst ? "process.exit(0);" : "clearInterval(wait); setInterval(() => {}, 1000);"} } }, 20);`;
    const afterFirstStep = childExitsFirst ? "setInterval(() => {}, 1000); await new Promise(() => {});" : "";
    const proc = spawn(process.execPath, ["--input-type=module", "-e", runnerScript(lock, child, afterFirstStep, closedMarker, treeMarker, readyFile, second)], { stdio: ["ignore", "inherit", "inherit"] });
    const closed = new Promise<number | null>((resolve) => proc.once("close", resolve));
    let grandPid = 0;
    try {
      await vi.waitFor(() => expect(existsSync(readyFile), "READY del nieto").toBe(true), { timeout: 10_000, interval: 25 });
      grandPid = Number(readFileSync(readyFile, "utf8"));
      if (childExitsFirst) {
        await vi.waitFor(() => expect(existsSync(closedMarker), "el runner recibió el close del hijo").toBe(true), { timeout: 10_000, interval: 25 });
        expect(reallyAlive(grandPid), "el nieto sigue vivo, sin su proceso principal").toBe(true);
        expect(existsSync(lock), "el grupo sigue vivo: el bloqueo sigue").toBe(true);
      } else {
        expect(existsSync(closedMarker), "el hijo directo sigue vivo").toBe(false);
      }
      // La señal, solo ahora: READY (manejador instalado) y, en F48-2A, el close del hijo ya observado.
      proc.kill("SIGTERM");
      await vi.waitFor(() => expect(existsSync(sigterm), "el nieto recibió SIGTERM").toBe(true), { timeout: 10_000, interval: 25 });
      expect(reallyAlive(grandPid), "el nieto ignora SIGTERM y sigue vivo hasta el SIGKILL").toBe(true);
      expect(existsSync(lock), "con el nieto vivo, el bloqueo sigue").toBe(true);
      expect(await closed, "el runner sale con el código de SIGTERM").toBe(143);
      expect(JSON.parse(readFileSync(treeMarker, "utf8")), "cuando killTree terminó, antes de soltar el bloqueo, el nieto ya no vivía").toMatchObject({ grandAlive: false });
      expect(reallyAlive(grandPid)).toBe(false);
      expect(existsSync(lock), "el bloqueo se suelta cuando el grupo ya no existe").toBe(false);
      expect(existsSync(second), "ningún paso empezó después de la señal").toBe(false);
    } finally {
      killQuietly(proc.pid);
      if (existsSync(childFile)) killQuietly(Number(readFileSync(childFile, "utf8")), true);
      killQuietly(grandPid);
    }
  }, 40_000);
});

// Pedido del gestor (7 nov 2026, fuera de las tareas del PR B de la 003): `npm run e2e:dev -- <args>` corre solo las
// pruebas afectadas. Sin argumentos, lo mismo que antes. Los argumentos nunca cambian el destino, la configuración ni el
// entorno, y @mail sigue fuera.
describe("e2e:dev dirigido (planE2E)", () => {
  const full = [
    { label: "E2E (sin @mail)", project: "e2e", args: ["test", "--project", "e2e", "--grep-invert", "@mail", "--reporter=list"] },
    { label: "axe con sesión (A11Y_JOB=e2e)", project: "a11y", a11yJob: "e2e", args: ["test", "--project", "a11y", "--grep-invert", "@mail", "--reporter=list"] },
  ];

  it("sin argumentos corre lo mismo que antes: todo el proyecto e2e y todo el a11y con A11Y_JOB=e2e", () => {
    expect(planE2E([])).toEqual(full);
  });

  it("reenvía un archivo .e2e.ts al proyecto e2e, sin el pase a11y", () => {
    expect(planE2E(["tests/e2e/access-account.e2e.ts"])).toEqual([
      { label: "E2E dirigido (sin @mail)", project: "e2e", args: ["test", "--project", "e2e", "--grep-invert", "@mail", "--reporter=list", "tests/e2e/access-account.e2e.ts"] },
    ]);
  });

  it("reenvía --grep y --only-changed tal cual, solo al proyecto e2e", () => {
    expect(planE2E(["--grep", "invitación", "--only-changed"])).toEqual([
      { label: "E2E dirigido (sin @mail)", project: "e2e", args: ["test", "--project", "e2e", "--grep-invert", "@mail", "--reporter=list", "--grep", "invitación", "--only-changed"] },
    ]);
  });

  it("un archivo .a11y.ts corre en el proyecto a11y con A11Y_JOB=e2e", () => {
    expect(planE2E(["tests/a11y/couple.a11y.ts"])).toEqual([
      { label: "axe dirigido (A11Y_JOB=e2e)", project: "a11y", a11yJob: "e2e", args: ["test", "--project", "a11y", "--grep-invert", "@mail", "--reporter=list", "tests/a11y/couple.a11y.ts"] },
    ]);
  });

  it("archivos de los dos proyectos: un paso por proyecto, cada uno con sus archivos y los mismos flags", () => {
    expect(planE2E(["tests/a11y/couple.a11y.ts", "tests/e2e/access-account.e2e.ts", "--grep", "pareja"]).map(({ project, args }) => [project, args.slice(6)])).toEqual([
      ["e2e", ["tests/e2e/access-account.e2e.ts", "--grep", "pareja"]],
      ["a11y", ["tests/a11y/couple.a11y.ts", "--grep", "pareja"]],
    ]);
  });

  it("--project e2e o a11y explícito elige ese proyecto", () => {
    expect(planE2E(["--project", "a11y", "--grep", "M6"]).map(({ project, a11yJob }) => [project, a11yJob])).toEqual([["a11y", "e2e"]]);
    expect(planE2E(["--project=e2e", "--grep", "x"]).map(({ project }) => project)).toEqual(["e2e"]);
  });

  it("acepta solo la lista blanca: -g pegado o separado, --grep=, --only-changed con ref y rutas de tests/ (F55-1)", () => {
    expect(planE2E(["-ginvitación"])[0].args.slice(6)).toEqual(["-ginvitación"]);
    expect(planE2E(["-g", "M6"])[0].args.slice(6)).toEqual(["-g", "M6"]);
    expect(planE2E(["--grep=pareja"])[0].args.slice(6)).toEqual(["--grep=pareja"]);
    expect(planE2E(["--only-changed=origin/main"])[0].args.slice(6)).toEqual(["--only-changed=origin/main"]);
    expect(planE2E(["--only-changed", "HEAD~1"])[0].args.slice(6)).toEqual(["--only-changed", "HEAD~1"]);
    expect(planE2E(["tests\\e2e\\access-account.e2e.ts"])[0].args.slice(6)).toEqual(["tests/e2e/access-account.e2e.ts"]);
  });

  it("el plan contiene solo los argumentos internos del runner más los autorizados (F55-1)", () => {
    const allowed = ["tests/e2e/access-account.e2e.ts", "tests/a11y/couple.a11y.ts", "--grep", "pareja", "--only-changed"];
    for (const step of planE2E(allowed)) {
      expect(step.args.slice(0, 6)).toEqual(["test", "--project", step.project, "--grep-invert", "@mail", "--reporter=list"]);
      for (const arg of step.args.slice(6)) expect(allowed).toContain(arg);
    }
  });

  it.each([
    [["tests/e2e/access-account.e2e.ts", "--project", "a11y"]],
    [["--project=e2e", "tests/a11y/couple.a11y.ts"]],
  ])("rechaza un archivo de un proyecto con --project del otro: %j (F55-4)", (args) => {
    expect(() => planE2E(args)).toThrow(/e2e:dev/);
  });

  it("un archivo que no existe dentro de tests/ (o sale de tests/ por un enlace) se rechaza (F55-4, realpath)", () => {
    expect(() => planE2E(["tests/e2e/no-existe.e2e.ts"])).toThrow(/e2e:dev/);
  });

  it.each([
    [["-carchivo.config.ts"]],
    [["-c=archivo.config.ts"]],
    [["-G"]],
    [["-Gpatrón"]],
    [["--grep-invert=@nada"]],
    [["--project=otro"]],
    [["--workers", "8"]],
    [["--ui"]],
    [["-g", "-x"]],
    [["--grep"]],
    [["--only-changed=--evil"]],
    [["--only-changed=../x"]],
    [["../fuera.e2e.ts"]],
    [["tests/../playwright.config.ts"]],
    [["otro/sitio.e2e.ts"]],
    [["tests/e2e/fixtures.ts"]],
  ])("rechaza %j: no está en la lista blanca (F55-1)", (args) => {
    expect(() => planE2E(args)).toThrow(/e2e:dev/);
  });

  it.each([
    [["--config", "otro.config.ts"]],
    [["--config=otro.config.ts"]],
    [["-c", "otro.config.ts"]],
    [["--project", "evidence"]],
    [["--project=chromium"]],
    [["NEXT_PUBLIC_SUPABASE_URL=https://prod.example"]],
    [["API_URL=https://x"]],
    [["--grep-invert", "nada"]],
  ])("rechaza %j: cambiaría la config, el proyecto, el destino o la exclusión de @mail", (args) => {
    expect(() => planE2E(args)).toThrow(/e2e:dev/);
  });
});

// T022 / F64-6: configuración opt-in sin cambiar defaults ni ampliar F55-1.
describe("medición de workers y dos pasadas de @serial",()=>{
it('sin variable conserva configuración y plan actuales',()=>{expect(measurementConfig(undefined)).toEqual({});expect(measurementPlan(planE2E([]),undefined)).toEqual(planE2E([]));});
it.each([1,2,4])('workers %s con y sin fullyParallel',(workers)=>{for(const parallel of [true,false])expect(measurementConfig(workers+':'+parallel)).toEqual({workers,fullyParallel:parallel});});
it.each(['','0:true','8:false','2:yes','2:true --config evil','1:false:extra'])('rechaza configuración inválida sin reproducir su valor: %s',(value)=>{expect(()=>measurementConfig(value)).toThrow('JUNTIA_PLAYWRIGHT_MEASURE');});
it('dos pasadas por proyecto: sin mail; serial con un worker; conserva rutas y grep',()=>{const plan=measurementPlan(planE2E(['tests/e2e/annotate.e2e.ts','--grep','motion']), '4:true');expect(plan).toHaveLength(2);expect(plan[0].args).toContain('@mail|@serial');expect(plan[1].args).toEqual(expect.arrayContaining(['--grep','(?=.*(?:motion))(?=.*@serial)','--workers','1','--pass-with-no-tests']));for(const step of plan)expect(step.args).toContain('tests/e2e/annotate.e2e.ts');});
it('el completo incluye E2E y axe en ambas pasadas, sin reintentos de medición',()=>{const plan=measurementPlan(planE2E([]),'2:false');expect(plan).toHaveLength(4);expect(plan.filter((s:{a11yJob?:string})=>s.a11yJob==='e2e')).toHaveLength(2);for(const step of plan)expect(step.args).toEqual(expect.arrayContaining(['--retries','0']));});
it('la medición no abre workers, grep-invert ni config como argumentos de usuario',()=>{for(const args of [['--workers','4'],['--grep-invert','@mail'],['--config','evil']])expect(()=>planE2E(args)).toThrow();});

});

// Decisión 18, 5 de diciembre de 2026: dos sesiones se intercalaron entre el reset de una y el e2e de la otra porque el
// candado se tomaba por comando. `session:dev` lo toma una vez (runInSession) y lo retiene durante toda la secuencia.
describe("session:dev: un solo candado para toda la secuencia (decisión 18)", () => {
  let dir = "";
  afterEach(() => { if (dir) rmSync(dir, { recursive: true, force: true }); });
  const lockIn = () => { dir = mkdtempSync(join(tmpdir(), "juntia-sequence-")); return join(dir, "juntia-dev.lock"); };
  const lockModule = () => JSON.stringify(pathToFileURL(join(process.cwd(), "scripts", "dev-target", "lock.mjs")).href);
  /** Otra sesión de agente, en otro proceso: intenta tomar el candado y, si lo consigue, lo suelta enseguida. */
  const intruder = (lock: string) => new Promise<string>((resolve) => {
    const script = `import { acquireDevLock } from ${lockModule()};
try { acquireDevLock(${JSON.stringify(lock)}, { branch: "otra-sesion", command: "e2e" })(); process.stdout.write("entró"); }
catch (error) { process.stdout.write("rechazado: " + error.message); }`;
    const proc = spawn(process.execPath, ["--input-type=module", "-e", script], { stdio: ["ignore", "pipe", "inherit"] });
    let out = "";
    proc.stdout.on("data", (chunk) => { out += chunk; });
    proc.once("close", () => resolve(out));
  });
  type Session = Parameters<Parameters<typeof runInSession>[1]>[0];
  type Row = { name: string, status: string };
  /** Un paso de verdad: un proceso hijo lanzado por la sesión, que termina con `code`. */
  const child = (session: Session, code = 0) => new Promise<number>((resolve) => {
    const proc = session.spawn(process.execPath, ["-e", `process.exit(${code})`], { stdio: "ignore" });
    if (!proc) { resolve(1); return; }
    proc.once("close", (exitCode) => resolve(exitCode ?? 1));
  });
  const keys = ["verify", "reset", "inventoryStart", "testDb", "integration", "e2e", "inventoryEnd"] as const;
  const stepsFrom = (run: (key: (typeof keys)[number], index: number) => Promise<number>) =>
    sessionSteps(Object.fromEntries(keys.map((key, index) => [key, () => run(key, index)])) as Record<(typeof keys)[number], () => Promise<number>>);

  it("contraste (lo que pasó el 5 de diciembre): con un runInSession por comando, otro proceso entra entre el reset y el e2e", async () => {
    const lock = lockIn();
    await runInSession({ lockDir: lock, branch: "a2a", command: "reset", exit: vi.fn() }, (session) => child(session));
    expect(await intruder(lock)).toBe("entró");
    await runInSession({ lockDir: lock, branch: "a2a", command: "e2e", exit: vi.fn() }, (session) => child(session));
    expect(existsSync(lock)).toBe(false);
  }, 30_000);

  it("otro proceso que intenta tomar el candado entre cualquier par de pasos es rechazado; al final se suelta", async () => {
    const lock = lockIn();
    const order: string[] = [];
    const attempts: string[] = [];
    const result = await runInSession({ lockDir: lock, branch: "a2a", command: "session", exit: vi.fn() }, (session) => runSequence(session,
      stepsFrom(async (key, index) => {
        // Entre el paso anterior (su proceso ya cerró) y este: otra sesión lo intenta.
        if (index > 0) attempts.push(await intruder(lock));
        order.push(key);
        return child(session);
      })));
    expect(order, "verify, el reset, el inventario, pgTAP, integración, e2e:dev y el inventario final, en ese orden").toEqual([...keys]);
    expect(attempts).toHaveLength(keys.length - 1);
    for (const attempt of attempts) expect(attempt).toMatch(/^rechazado: juntia-dev está en uso: rama a2a, comando session/);
    expect(result.code).toBe(0);
    expect(existsSync(lock), "terminada la secuencia, el candado se suelta").toBe(false);
    expect(await intruder(lock)).toBe("entró");
  }, 60_000);

  it("F150-1: un control que falla (verify, pgTAP) no detiene los demás; el fallo se conserva y el código final no es cero", async () => {
    const lock = lockIn();
    const order: string[] = [];
    const result = await runInSession({ lockDir: lock, branch: "a2a", command: "session", exit: vi.fn() }, (session) => runSequence(session,
      stepsFrom(async (key) => {
        order.push(key);
        if (key === "e2e") throw new Error("El puerto 3400 está ocupado");
        return child(session, key === "verify" || key === "testDb" ? 1 : 0);
      })));
    expect(order, "cada control corre una sola vez; nada se repite").toEqual([...keys]);
    expect(result.code).toBe(1);
    expect(result.results.map((row: Row) => row.status)).toEqual(["falló", "pasó", "pasó", "falló", "pasó", "falló: El puerto 3400 está ocupado", "pasó"]);
    expect(existsSync(lock)).toBe(false);
  }, 30_000);

  it("F150-1: una precondición que falla (reset o inventario) omite los controles, pero el inventario de cierre corre", async () => {
    for (const blocking of ["reset", "inventoryStart"] as const) {
      const lock = lockIn();
      const order: string[] = [];
      const result = await runInSession({ lockDir: lock, branch: "a2a", command: "session", exit: vi.fn() }, (session) => runSequence(session,
        stepsFrom(async (key) => { order.push(key); return child(session, key === blocking ? 1 : 0); })));
      const upTo = keys.indexOf(blocking);
      expect(order).toEqual([...keys.slice(0, upTo + 1), "inventoryEnd"]);
      expect(result.code).toBe(1);
      const name = sessionSteps(Object.fromEntries(keys.map((key) => [key, async () => 0]))).find((step) => step.key === blocking)!.name;
      expect(result.results.slice(upTo + 1, -1).map((row: Row) => row.status)).toEqual(Array(keys.length - upTo - 2).fill(`no empezó: falló la precondición «${name}»`));
      expect(result.results.at(-1)).toMatchObject({ status: "pasó" });
      expect(existsSync(lock)).toBe(false);
      rmSync(dir, { recursive: true, force: true });
    }
  }, 30_000);

  it("una cancelación a mitad de la secuencia: no empieza ningún paso más, el candado sigue mientras cancela y después se suelta", async () => {
    const lock = lockIn();
    const exit = vi.fn();
    const order: string[] = [];
    let during = "";
    let openGate!: () => void;
    const gate = new Promise<void>((resolve) => { openGate = resolve; });
    // La terminación del árbol no acaba hasta que la prueba lo decide: así se ve que nadie entra mientras cancela.
    const result = await runInSession({ lockDir: lock, branch: "a2a", command: "session", exit,
      terminate: async (target, signal) => { await killTree(target, signal); await gate; } }, (session) => runSequence(session,
      stepsFrom(async (key) => {
        order.push(key);
        if (key !== "testDb") return child(session);
        // Un paso largo que recibe Ctrl+C: la sesión termina su árbol; mientras, nadie más entra.
        const proc = session.spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], { stdio: "ignore" })!;
        const closed = new Promise((resolve) => proc.once("close", resolve));
        const cancelling = session.cancel("SIGINT");
        during = await intruder(lock);
        openGate();
        await cancelling;
        await closed;
        return 1;
      })));
    expect(order).toEqual(["verify", "reset", "inventoryStart", "testDb"]);
    expect(during).toMatch(/^rechazado: juntia-dev está en uso: rama a2a, comando session/);
    expect(result.results.slice(4).map((row: Row) => row.status)).toEqual(Array(3).fill("no empezó: cancelado"));
    expect(exit).toHaveBeenCalledExactlyOnceWith(130);
    expect(existsSync(lock)).toBe(false);
  }, 30_000);

  // P7 (procedimiento de pruebas de los fundadores, 5 de diciembre de 2026): secuencias según el alcance del cambio.
  it("P7: sin argumentos, la secuencia completa; con --scope, archivos y áreas resueltos a pruebas dirigidas", () => {
    expect(planSession([])).toMatchObject({ mode: "full", schema: "reset", e2eArgs: [], integration: [], pgtap: null });
    expect(planSession(["--scope=tests/e2e/goals.e2e.ts,tests/integration/goals.test.ts"])).toMatchObject({
      mode: "scope", schema: false, e2eArgs: ["tests/e2e/goals.e2e.ts"], integration: ["tests/integration/goals.test.ts"], pgtap: [],
    });
    // Un área es un fragmento del nombre de archivo: aquí, la integración, el pgTAP y el axe de Recurrentes. Conciliación
    // de main (#150 × #147): #147 agregó tests/a11y/recurrences.a11y.ts, que el área «recurr» también resuelve. Se exige ese
    // archivo sin fijar la lista, y que todo lo resuelto sea del área; el axe corre con A11Y_JOB=e2e.
    const recurring = planSession(["--scope=recurr", "--schema"]);
    expect(recurring).toMatchObject({ mode: "scope", schema: "auto" });
    expect(recurring.e2eArgs).toEqual(expect.arrayContaining(["tests/a11y/recurrences.a11y.ts"]));
    expect(recurring.e2eArgs!.every((arg: string) => arg.includes("recurr"))).toBe(true);
    expect(planE2E(recurring.e2eArgs).every((step: { project: string; a11yJob?: string }) => step.project !== "a11y" || step.a11yJob === "e2e")).toBe(true);
    expect(recurring.integration).toEqual(expect.arrayContaining(["tests/integration/recurrences.test.ts", "tests/integration/recurrences-races.test.ts"]));
    expect(recurring.pgtap).toEqual(expect.arrayContaining(["15_recurring.test.sql", "15c_recurring_chain.test.sql"]));
    expect(recurring.pgtap!.every((file: string) => file.includes("recurr"))).toBe(true);
    // E2E y axe del área, con -g reenviado a Playwright; --schema=reset fuerza el reinicio.
    const goals = planSession(["--scope=goals", "-g", "@smoke", "--schema=reset"]);
    expect(goals.schema).toBe("reset");
    expect(goals.e2eArgs).toEqual(expect.arrayContaining(["tests/e2e/goals.e2e.ts", "tests/a11y/goals.a11y.ts", "-g", "@smoke"]));
    expect(() => planE2E(goals.e2eArgs)).not.toThrow();
    // Solo -g, sin archivos de E2E en el alcance: el proyecto e2e filtrado por el patrón.
    expect(planSession(["--scope=tests/integration/goals.test.ts", "--grep=metas"]).e2eArgs).toEqual(["--grep=metas"]);
  });

  it.each([
    [["--schema"], /--schema necesita --scope/],
    [["-g", "x"], /-g\/--grep necesita --scope/],
    [["--scope="], /--scope necesita/],
    [["--scope=nadaquecoincida"], /no coincide con ningún archivo/],
    [["--scope=../scripts/x.test.ts"], /no acepta/],
    [["--scope=tests/e2e/no-existe.e2e.ts"], /no existe/],
    [["--scope=goals", "--workers=4"], /no acepta «--workers=4»/],
    [["--scope=goals", "--schema=quizas"], /no acepta «--schema=quizas»/],
    [["--scope=goals", "-g"], /necesita un patrón/],
  ])("P7: rechaza %j antes del guardia y del candado", (args, message) => {
    expect(() => planSession(args as string[])).toThrow(message);
  });

  it("P7: con --scope y sin --schema no hay reinicio ni pgTAP, pero el inventario estricto sigue antes y al cierre", async () => {
    const plan = planSession(["--scope=tests/integration/goals.test.ts"]);
    const order: string[] = [];
    const result = await runSequence({ cancelled: () => false },
      sessionSteps(Object.fromEntries(keys.map((key) => [key, async () => { order.push(key); return 0; }])) as never, plan));
    expect(order).toEqual(["verify", "inventoryStart", "integration", "inventoryEnd"]);
    expect(result.code).toBe(0);
    expect(result.results.map((row: Row) => row.status)).toEqual([
      "pasó", "omitido: sin --schema no se reinicia (P4)", "pasó", "omitido: sin --schema no corre pgTAP", "pasó", "omitido: sin E2E ni axe en el alcance", "pasó",
    ]);
    // Con --schema y un área sin pgTAP, el paso se omite y lo dice.
    const noPgtap = sessionSteps(Object.fromEntries(keys.map((key) => [key, async () => 0])) as never, planSession(["--scope=tests/e2e/goals.e2e.ts", "--schema"]));
    expect(noPgtap.find((step) => step.key === "testDb")!.skip).toBe("el alcance no tiene pruebas pgTAP");
    expect(noPgtap.find((step) => step.key === "reset")!.skip).toBeUndefined();
  });

  it("P4: --schema reinicia solo si las versiones cargadas no son las de la rama, y avisa cuando ya coinciden", () => {
    const files = ["20261105000100_foundation.sql", "20261203000000_recurring.sql"];
    expect(resetDecision("auto", files, { ok: true, versions: ["20261105000100", "20261203000000"] })).toEqual({
      reset: false, note: expect.stringMatching(/ya coincide por versión.*reset omitido.*--schema=reset/),
    });
    expect(resetDecision("auto", files, { ok: true, versions: ["20261105000100"] })).toEqual({ reset: true, note: expect.stringMatching(/solo en la rama \[20261203000000\]/) });
    expect(resetDecision("reset", files, { ok: true, versions: ["20261105000100", "20261203000000"] })).toMatchObject({ reset: true, note: expect.stringMatching(/--schema=reset/) });
  });

  it("F150-4: en modo automático, si la consulta del inventario falla, se detiene sin reiniciar", () => {
    const files = ["20261105000100_foundation.sql"];
    expect(resetDecision("auto", files, { ok: false, versions: [] })).toEqual({
      reset: false, stop: true, note: expect.stringMatching(/no se pudo leer el esquema cargado.*se detiene sin reiniciar/),
    });
    // Forzado, la consulta no decide nada: se reinicia igual.
    expect(resetDecision("reset", files, { ok: false, versions: [] })).toMatchObject({ reset: true });
  });

  it("F150-4: sin reinicio en esta sesión, los pgTAP que necesitan una base recién reiniciada no corren y se nombran", () => {
    const files = ["04_writer.test.sql", "00_smoke.test.sql", "15_recurring.test.sql"];
    // Con reinicio, corren todos.
    expect(pgtapStep(files, { freshReset: true })).toEqual({ run: files, omitted: [], failed: false });
    // Sin reinicio y sin ninguno declarado tolerante (la lista empieza vacía): ninguno corre, todos se nombran.
    const none = pgtapStep(files, { freshReset: false });
    expect(none.run).toEqual([]);
    expect(none.omitted.map((row: { file: string }) => row.file)).toEqual(files);
    for (const row of none.omitted) expect(row.reason).toMatch(/necesita una base recién reiniciada.*--schema=reset/);
    expect(none.failed).toBe(false);
    // Uno declarado tolerante con datos existentes corre; los demás se omiten.
    expect(pgtapStep(files, { freshReset: false, tolerant: new Set(["00_smoke.test.sql"]) })).toMatchObject({ run: ["00_smoke.test.sql"], failed: false });
    // Un archivo pedido por ruta que se queda sin correr hace fallar el paso: nunca termina bien sin la prueba pedida.
    expect(pgtapStep(files, { freshReset: false, explicit: ["15_recurring.test.sql"] }).failed).toBe(true);
  });

  it("F150-4: un paso que devuelve { skip } queda como omitido, nunca como pasado", async () => {
    const result = await runSequence({ cancelled: () => false },
      sessionSteps(Object.fromEntries(keys.map((key) => [key, async () => (key === "testDb" ? { skip: "ningún pgTAP del alcance admite datos existentes" } : 0)])) as never,
        planSession(["--scope=recurr", "--schema"])));
    expect(result.results.find((row: Row) => row.name.startsWith("pgTAP"))).toMatchObject({ status: "omitido: ningún pgTAP del alcance admite datos existentes" });
    expect(result.code).toBe(0);
  });

  it("F150-5: un pgTAP pedido por ruta sin --schema se rechaza antes del guardia y del candado", () => {
    expect(() => planSession(["--scope=supabase/tests/15_recurring.test.sql"])).toThrow(/supabase\/tests\/15_recurring.test.sql.*necesita --schema/);
    expect(planSession(["--scope=supabase/tests/15_recurring.test.sql", "--schema"])).toMatchObject({ pgtap: ["15_recurring.test.sql"], pgtapExplicit: ["15_recurring.test.sql"] });
    // Por área, sin --schema, el pgTAP del área se omite y lo dice (documentado); no es un archivo pedido.
    expect(planSession(["--scope=recurr"]).pgtapExplicit).toEqual([]);
  });

  it("F150-5: el plan impreso nombra los archivos y filtros efectivos de cada paso", () => {
    const plan = planSession(["--scope=goals", "-g", "@smoke", "--schema"]);
    const lines = describePlan(plan, withWorkers(planE2E(plan.e2eArgs), 2)).join("\n");
    expect(lines).toMatch(/reinicio: solo si las versiones cargadas no son las de la rama/);
    expect(lines).toMatch(/pgTAP: 13_goals\.test\.sql/);
    expect(lines).toMatch(/integración: tests\/integration\/goals\.test\.ts/);
    expect(lines).toMatch(/E2E dirigido \(sin @mail\): .*tests\/e2e\/goals\.e2e\.ts.*-g @smoke.*--workers 2/);
    expect(lines).toMatch(/axe dirigido \(A11Y_JOB=e2e\): .*tests\/a11y\/goals\.a11y\.ts/);
    // Solo -g, sin archivos de E2E: el proyecto e2e entero filtrado por el patrón, y se dice.
    const grepOnly = planSession(["--scope=tests/integration/goals.test.ts", "--grep=metas"]);
    expect(describePlan(grepOnly, withWorkers(planE2E(grepOnly.e2eArgs), 2)).join("\n")).toMatch(/E2E dirigido \(sin @mail\): todo el proyecto e2e.*--grep=metas/);
    expect(describePlan(planSession([]), withWorkers(planE2E([]), 2)).join("\n")).toMatch(/pgTAP: todos los archivos de supabase\/tests.*integración: todo el proyecto/s);
  });

  it("resumen: con --scope, el inventario inicial no dice «después del reinicio»; en la completa, sí", () => {
    expect(stepName("inventoryStart", planSession(["--scope=tests/integration/goals.test.ts"]))).toBe("inventario de migraciones antes de las pruebas");
    expect(stepName("inventoryStart", planSession(["--scope=tests/integration/goals.test.ts", "--schema"]))).toBe("inventario de migraciones antes de las pruebas");
    expect(stepName("inventoryStart", planSession([]))).toBe("inventario de migraciones después del reinicio");
    expect(stepName("e2e", planSession(["--scope=tests/e2e/goals.e2e.ts"]))).toBe("e2e:dev dirigido");
    expect(stepName("inventoryEnd", planSession([]))).toBe("inventario de cierre, antes de soltar el candado");
  });

  it("resumen: los pasos omitidos, cancelados o que lanzan se avisan en su lugar, no al final", async () => {
    const events: string[] = [];
    await runSequence({ cancelled: () => false },
      sessionSteps(Object.fromEntries(keys.map((key) => [key, async () => {
        events.push(`corre ${key}`);
        if (key === "e2e") throw new Error("puerto ocupado");
        return 0;
      }])) as never, planSession(["--scope=tests/e2e/goals.e2e.ts"])),
      { onNotRun: (name: string, status: string) => { events.push(`${name}: ${status}`); } });
    expect(events).toEqual([
      "corre verify",
      "db:dev:reset (migraciones de la rama + supabase/seed.sql): omitido: sin --schema no se reinicia (P4)",
      "corre inventoryStart",
      "pgTAP (supabase/tests): omitido: sin --schema no corre pgTAP",
      "integración de servidor: omitido: sin integración en el alcance",
      "corre e2e",
      "e2e:dev dirigido: falló: puerto ocupado",
      "corre inventoryEnd",
    ]);
  });

  it("P5: contra juntia-dev, como máximo 2 workers por defecto, sin tocar playwright.config.ts ni la CI", () => {
    expect(devWorkers({})).toBe(2);
    expect(devWorkers({ JUNTIA_DEV_E2E_WORKERS: "1" })).toBe(1);
    for (const value of ["3", "4", "0", "dos"]) expect(() => devWorkers({ JUNTIA_DEV_E2E_WORKERS: value })).toThrow(/1 o 2/);
    // La medición opt-in fija sus workers en la configuración; contra dev, nunca más de 2.
    expect(devWorkers({ JUNTIA_PLAYWRIGHT_MEASURE: "2:true" })).toBeNull();
    expect(() => devWorkers({ JUNTIA_PLAYWRIGHT_MEASURE: "4:true" })).toThrow(/como máximo 2/);
    const capped = withWorkers(planE2E([]), 2);
    for (const step of capped) expect(step.args.slice(-2)).toEqual(["--workers", "2"]);
    // Un paso que ya fija sus workers (el arnés de laboratorio, el @serial de la medición) los conserva.
    expect(withWorkers([{ label: "serial", args: ["test", "--workers", "1"] }], 2)[0].args).toEqual(["test", "--workers", "1"]);
    expect(withWorkers(planE2E([]), null)).toEqual(planE2E([]));
  });

  it("el inventario de migraciones compara por versión los archivos de la rama con lo aplicado en la base", () => {
    const files = ["20261105000100_foundation.sql", "20261203000000_recurring.sql", "README.md"];
    expect(compareMigrations(files, ["20261105000100", "20261203000000", ""])).toEqual({
      equal: true, count: 2, first: "20261105000100", last: "20261203000000", onlyBranch: [], onlyDatabase: [],
    });
    // La base de otra rama: le falta la migración de esta y tiene una que esta rama no conoce.
    expect(compareMigrations(files, ["20261105000100", "20261204000000"])).toMatchObject({
      equal: false, onlyBranch: ["20261203000000"], onlyDatabase: ["20261204000000"],
    });
    // Estricto: una base atrasada o adelantada respecto al candidato no coincide.
    expect(compareMigrations(files, ["20261105000100"])).toMatchObject({ equal: false, onlyBranch: ["20261203000000"], onlyDatabase: [] });
    expect(compareMigrations(files, ["20261105000100", "20261203000000", "20261210000000"])).toMatchObject({ equal: false, onlyBranch: [], onlyDatabase: ["20261210000000"] });
  });

  it("F150-2: el candidato se captura una vez (HEAD, rama y huella de cada SQL) y el cierre detecta cualquier cambio", () => {
    dir = mkdtempSync(join(tmpdir(), "juntia-candidate-"));
    const migrations = join(dir, "supabase", "migrations");
    mkdirSync(migrations, { recursive: true });
    writeFileSync(join(migrations, "20261105000100_foundation.sql"), "create table a ();");
    writeFileSync(join(migrations, "20261203000000_recurring.sql"), "create table b ();");
    let head = "aaa111";
    const git = (...args: string[]) => (args[0] === "rev-parse" ? head : "claude/candado");
    const start = snapshotCandidate(dir, git);
    expect(start).toMatchObject({ head: "aaa111", branch: "claude/candado", migrations: [{ file: "20261105000100_foundation.sql" }, { file: "20261203000000_recurring.sql" }] });
    expect(start.fingerprint).toMatch(/^[0-9a-f]{64}$/);
    expect(candidateChanges(start, snapshotCandidate(dir, git))).toEqual([]);
    // Misma versión, otro contenido; una migración nueva; otro HEAD.
    writeFileSync(join(migrations, "20261203000000_recurring.sql"), "create table b (id int);");
    writeFileSync(join(migrations, "20261210000000_extra.sql"), "select 1;");
    head = "bbb222";
    expect(candidateChanges(start, snapshotCandidate(dir, git))).toEqual([
      "HEAD cambió de aaa111 a bbb222", "cambió el contenido de 20261203000000_recurring.sql", "apareció 20261210000000_extra.sql",
    ]);
  });

  it("F150-3: verify no recibe ninguna variable de conexión heredada y conserva PATH y npm_execpath", () => {
    const inherited = {
      PATH: "/usr/bin", Path: "C:\\Windows", npm_execpath: "/npm-cli.js", HOME: "/home/a", NODE_OPTIONS: "--max-old-space-size=4096",
      JUNTIA_DEV_SECRET_KEY: "x", NEXT_PUBLIC_SUPABASE_URL: "x", API_URL: "x", DB_URL: "x", SECRET_KEY: "x", PUBLISHABLE_KEY: "x",
      JUNTIA_TEST_TARGET: "dev", SITE_URL: "x", SUPABASE_ACCESS_TOKEN: "x", DATABASE_URL: "x", PGPASSWORD: "x", PGHOSTADDR: "x", PGSERVICEFILE: "x", pgsslmode: "x",
    };
    expect(verifyEnv(inherited)).toEqual({ PATH: "/usr/bin", Path: "C:\\Windows", npm_execpath: "/npm-cli.js", HOME: "/home/a", NODE_OPTIONS: "--max-old-space-size=4096" });
  });
});

// 005, tasks.md regla 2: «mientras se itera, solo las pruebas afectadas» también en la integración.
describe("test:integration:dev dirigido (planIntegration)", () => {
  // F153-1 (ronda 1 de GPT sobre #153): integration-locks quedó fuera de test:integration:dev y de session:dev, y sus 42
  // pruebas desaparecían en silencio. El comando de dev pide los mismos proyectos que `npm run test:integration`.
  it("F153-1: el comando de integración de dev pide los tres proyectos, los mismos que test:integration de package.json", () => {
    const scripts = JSON.parse(readFileSync("package.json", "utf8")).scripts as Record<string, string>;
    const npmProjects = [...scripts["test:integration"].matchAll(/--project=([\w-]+)/g)].map((match) => match[1]);
    expect(INTEGRATION_PROJECTS).toEqual(["integration", "integration-deletion", "integration-locks"]);
    expect(INTEGRATION_PROJECTS).toEqual(npmProjects);
    const args = integrationArgs([], "/tmp/vitest.json");
    const projects = args.flatMap((arg, index) => (arg === "--project" ? [args[index + 1]] : []));
    expect(projects).toEqual(npmProjects);
    expect(args).toEqual(expect.arrayContaining(["run", "--testTimeout=60000", "--hookTimeout=60000", "--outputFile.json=/tmp/vitest.json"]));
    // Un archivo dirigido de integration-locks también se encuentra: va detrás de los proyectos.
    expect(integrationArgs(planIntegration(["tests/integration/restore-planning.test.ts"]), "r.json").at(-1)).toBe("tests/integration/restore-planning.test.ts");
  });
  it("F153-1: el plan efectivo de session:dev nombra los tres proyectos en la secuencia completa", () => {
    expect(describePlan(planSession([]), withWorkers(planE2E([]), 2)).join("\n")).toMatch(/integración: todo el proyecto \(integration, integration-deletion e integration-locks\)/);
  });
  it("sin argumentos, todo el proyecto; con un nombre o la ruta de un archivo de tests/integration/, solo ese", () => {
    expect(planIntegration([])).toEqual([]);
    expect(planIntegration(["money-us08", "tests/integration/account-deletion.test.ts", "tests\\integration\\goals.test.ts"]))
      .toEqual(["money-us08", "tests/integration/account-deletion.test.ts", "tests/integration/goals.test.ts"]);
  });
  it("rechaza opciones y rutas fuera de tests/integration/ antes del guardia", () => {
    for (const arg of ["--project", "-t", "--config=evil", "../scripts/x.test.ts", "tests/e2e/goals.e2e.ts", "tests/integration/../../x"]) expect(() => planIntegration([arg])).toThrow(/test:integration:dev no acepta/);
  });
});

// 005 (T023–T027, T032): un arnés de laboratorio se itera en local contra juntia-dev; nunca es evidencia.
describe("e2e:dev con un arnés de tests/evidence/ (iteración, no evidencia)", () => {
  it("un archivo .capture.ts corre solo en el proyecto evidence, con un worker y sin reintentos", () => {
    expect(planE2E(["tests/evidence/cls-frames.capture.ts"])).toEqual([{ label: "arnés de laboratorio (iteración, no evidencia)", project: "evidence", a11yJob: undefined,
      args: ["test", "--project=evidence", "tests/evidence/cls-frames.capture.ts", "--workers", "1", "--retries", "0", "--reporter=list"] }]);
  });
  it("rechaza un .capture.ts fuera de tests/evidence/ o que no existe", () => {
    expect(() => planE2E(["tests/e2e/x.capture.ts"])).toThrow(/no acepta/);
    expect(() => planE2E(["tests/evidence/no-existe.capture.ts"])).toThrow(/no existe/);
  });
});

// 005 T028 (FR-043; decisión 18): la siembra de listas largas pasa el guardia ANTES de escribir.
describe("seed-long-lists: guardia de destino antes de escribir (T028)", () => {
  it("con otro destino se niega y no crea ningún cliente ni escribe nada", async () => {
    const { seedLongLists } = await import("../scripts/dev-target/seed-long-lists.mjs");
    const deps = vi.fn();
    const production = { JUNTIA_DEV_SUPABASE_URL: "https://enwaxmwgldqohfawxhdm.supabase.co", JUNTIA_DEV_PUBLISHABLE_KEY: "sb_publishable_x", JUNTIA_DEV_SECRET_KEY: "sb_secret_y",
      JUNTIA_DEV_DB_URL: "postgresql://postgres:pw@db.enwaxmwgldqohfawxhdm.supabase.co:5432/postgres" };
    await expect(seedLongLists({ fileEnv: production, deps, password: "x".repeat(12) })).rejects.toThrow(/Guardia de destino/);
    const other = { ...production, JUNTIA_DEV_SUPABASE_URL: "https://otroproyecto.supabase.co", JUNTIA_DEV_DB_URL: "postgresql://postgres:pw@db.otroproyecto.supabase.co:5432/postgres" };
    await expect(seedLongLists({ fileEnv: other, deps, password: "x".repeat(12) })).rejects.toThrow(/Guardia de destino/);
    expect(deps).not.toHaveBeenCalled();
  });

  it("con juntia-dev siembra la misma cuenta del arnés y es idempotente (no duplica la cuenta)", async () => {
    const { seedLongLists } = await import("../scripts/dev-target/seed-long-lists.mjs");
    const dev = { JUNTIA_DEV_SUPABASE_URL: "https://itfrhnadovezpahikuol.supabase.co", JUNTIA_DEV_PUBLISHABLE_KEY: "sb_publishable_x", JUNTIA_DEV_SECRET_KEY: "sb_secret_y",
      JUNTIA_DEV_DB_URL: "postgresql://postgres:pw@db.itfrhnadovezpahikuol.supabase.co:5432/postgres" };
    const statements: string[] = [];
    let existing: string | null = null;
    const createUser = vi.fn(async () => { existing = "11111111-1111-4111-8111-111111111111"; return { id: existing }; });
    const deps = () => ({ sql: (text: string) => { statements.push(text); return "600 movimientos, 120 aportes, 40 versiones de presupuesto"; }, admin: { findUser: async () => existing, createUser } });
    await seedLongLists({ fileEnv: dev, deps, password: "x".repeat(12), today: "2026-11-18" });
    await seedLongLists({ fileEnv: dev, deps, today: "2026-11-18" });
    expect(createUser).toHaveBeenCalledTimes(1);
    expect(statements.filter((text) => text.includes("Listas largas") && text.includes("generate_series(1,600)"))).toHaveLength(2);
    expect(statements.join("\n")).toContain("if exists(select 1 from juntia_data.savings_goals where owner_user_id='11111111-1111-4111-8111-111111111111' and name='Listas largas') then return");
  });
});
