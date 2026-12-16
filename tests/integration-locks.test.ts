// @vitest-environment node
// Guardia de los bloqueos de tabla en la integración (run 49862714618, PR #208: «deadlock detected» en db-integration).
// Un archivo de tests/integration que toma bloqueos de tabla no puede correr en el proyecto `integration`, en paralelo
// con los demás: tiene que estar en `integration-locks` (TABLE_LOCKS) o en `integration-deletion`, que corren solos y
// después. Toma bloqueos de tabla el archivo que, en su código o en los módulos de tests/ que importa:
// - escribe `lock table` o `DISABLE TRIGGER`, o
// - carga un volcado con orderRestoreData (o lee un `*-load-start.sql`) y ese volcado trae una tabla que activa un
//   protocolo con DDL. Qué tablas lo activan no se copia aquí: se pregunta al ordenador real
//   (scripts/order-restore-data.mjs), tabla por tabla, si su salida trae DDL.
// Corre en `components`, sin base de datos.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { orderRestoreData } from "../scripts/order-restore-data.mjs";

type Project = { test: { name: string; include?: string[]; exclude?: string[] } };

const ROOT = process.cwd();
const DIRECT_LOCK = /\block\s+table\b|\bdisable\s+trigger\b/i;
const RESTORE_LOAD = /\borderRestoreData\b|-load-start\.sql/;
const DDL = /\block\s+table\b|\bdisable\s+trigger\b|\balter\s+table\b|\balter\s+constraint\b/i;

async function projects() {
  // La ruta en una variable: tsc no admite importar `.mts` por su extensión (mismo patrón que tests/ci-gate.test.ts).
  const path = "../vitest.config.mts";
  const config = (await import(/* @vite-ignore */ path)).default as { test: { projects: Project[] } };
  return Object.fromEntries(config.test.projects.map(({ test }) => [test.name, test])) as Record<string, Project["test"]>;
}

function testFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? testFiles(path) : entry.name.endsWith(".test.ts") ? [path] : [];
  });
}

/** El archivo y los módulos de tests/ que importa (estáticos o dinámicos), recursivamente. scripts/ no se sigue. */
function sources(file: string, seen = new Set<string>()): string[] {
  if (seen.has(file)) return [];
  seen.add(file);
  const text = readFileSync(file, "utf8");
  const imported = [...text.matchAll(/(?:from\s+|import\s*\(\s*)["'](\.{1,2}\/[^"']+)["']/g)].flatMap(([, spec]) => {
    const base = resolve(dirname(file), spec);
    const found = [base, `${base}.ts`, `${base}.mjs`, `${base}.js`].find((path) => existsSync(path) && statSync(path).isFile() && !path.endsWith(".test.ts"));
    return found && !relative(join(ROOT, "tests"), found).startsWith("..") ? sources(found, seen) : [];
  });
  return [text, ...imported];
}

/** ¿Cargar una fila de esta tabla con el ordenador real arrastra un protocolo con DDL? */
function tableTriggersDdl(table: string) {
  try {
    return DDL.test(orderRestoreData(`INSERT INTO ${table} (id, kind, join_order) VALUES ('x', 'x', 1);`));
  } catch {
    return false; // Tabla que el restaurador no carga: no hay protocolo.
  }
}

/** Por qué este archivo toma bloqueos de tabla, o [] si no los toma. */
function lockReasons(file: string): string[] {
  const text = sources(file).join("\n");
  const reasons = DIRECT_LOCK.test(text) ? ["lock table / DISABLE TRIGGER en el código"] : [];
  if (RESTORE_LOAD.test(text)) {
    const tables = [...new Set([...text.matchAll(/\b(juntia_data|auth)\.(\w+)/g)].map(([, schema, table]) => `${schema}.${table}`))];
    for (const table of tables.filter(tableTriggersDdl)) reasons.push(`el volcado trae ${table}, que activa un protocolo con DDL`);
  }
  return reasons;
}

describe("bloqueos de tabla en la integración", () => {
  const files = testFiles(join(ROOT, "tests", "integration")).map((file) => relative(ROOT, file).replaceAll("\\", "/")).sort();

  it("el detector reconoce los casos conocidos y no marca la restauración base", () => {
    expect(lockReasons("tests/integration/restore-planning.test.ts")).not.toEqual([]);
    expect(lockReasons("tests/integration/restore-outings.test.ts").join()).toMatch(/outing_transactions/);
    expect(lockReasons("tests/integration/account-deletion.test.ts")).not.toEqual([]);
    // vitest.config.mts: restore.test.ts no carga tablas de Planes ni de metas y sigue en paralelo.
    expect(lockReasons("tests/integration/restore.test.ts")).toEqual([]);
    expect(tableTriggersDdl("juntia_data.savings_goals")).toBe(true);
    expect(tableTriggersDdl("juntia_data.transactions")).toBe(false);
  });

  it("todo archivo que toma bloqueos de tabla corre solo, después del resto (integration-locks o integration-deletion)", async () => {
    const config = await projects();
    const serial = new Set([...(config["integration-locks"].include ?? []), ...(config["integration-deletion"].include ?? [])]);
    const parallelExcluded = new Set(config.integration.exclude ?? []);
    const offenders = files.flatMap((file) => {
      const reasons = lockReasons(file);
      return reasons.length && !(serial.has(file) && parallelExcluded.has(file)) ? [`${file}: ${reasons.join("; ")}`] : [];
    });
    expect(offenders).toEqual([]);
  });

  it("cada archivo de TABLE_LOCKS existe", async () => {
    for (const file of (await projects())["integration-locks"].include ?? []) expect(existsSync(file), file).toBe(true);
  });
});
