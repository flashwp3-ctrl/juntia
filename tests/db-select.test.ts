// @vitest-environment node
// ADR-011 §10, C2, punto 7 (revisión del PR #151, F151-2): en un borrador, `db` corre si el diff toca algo de lo que
// dependen sus capas. Además de la lista mínima del ADR, la GUARDIA DE IMPORTS de abajo recorre lo que importan
// `tests/integration/**` y el ensayo de restauración (`scripts/restore-drill.sh` y lo que llama) y falla, diciendo qué
// archivo falta, si alguno no hace correr `db`. Se corrige ampliando RULES en scripts/db-select.mjs, nunca recortando.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, posix } from "node:path";
import { describe, expect, it } from "vitest";
import { changedFiles, selectDb, touchesDb } from "../scripts/db-select.mjs";

const slash = (path: string) => path.split("\\").join("/");
const isFile = (path: string) => existsSync(path) && statSync(path).isFile();

/** Resuelve un import relativo o con `@/` a un archivo del repositorio; un paquete de npm devuelve null. */
function resolveImport(from: string, specifier: string): string | null {
  let base: string;
  if (specifier.startsWith("@/")) base = posix.join("src", specifier.slice(2));
  else if (specifier.startsWith(".")) base = posix.join(posix.dirname(from), specifier);
  else return null;
  for (const candidate of [base, ...[".ts", ".tsx", ".mjs", ".js", ".json", "/index.ts", "/index.tsx"].map((ext) => base + ext)]) {
    if (isFile(candidate)) return candidate;
  }
  return null;
}

/** El cierre de imports de la integración y del ensayo de restauración (archivos `.sh` por `$ROOT/...` y `scripts/...`). */
function dbClosure(): string[] {
  const seen = new Set<string>();
  const queue: string[] = [];
  const add = (file: string | null) => { if (file && !seen.has(file)) { seen.add(file); queue.push(file); } };
  for (const file of readdirSync("tests/integration", { recursive: true }).map(String)) if (/\.(?:ts|mjs)$/.test(file)) add(slash(join("tests/integration", file)));
  add("scripts/restore-drill.sh");
  while (queue.length) {
    const file = queue.shift()!;
    const text = readFileSync(file, "utf8");
    if (file.endsWith(".sh")) {
      for (const match of text.matchAll(/(?:scripts|tests\/support)\/[\w.-]+\.(?:sh|mjs)/g)) if (isFile(match[0])) add(match[0]);
      continue;
    }
    const imports = /(?:import|export)\s[^'"]*?from\s*["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)|import\s+["']([^"']+)["']/g;
    for (const match of text.matchAll(imports)) add(resolveImport(file, match[1] ?? match[2] ?? match[3]));
    // Los .mjs de soporte lanzan otros scripts del repositorio por ruta.
    for (const match of text.matchAll(/["'`](?:\.\.\/)*(scripts\/[\w.-]+\.(?:sh|mjs))["'`]/g)) if (isFile(match[1])) add(match[1]);
  }
  return [...seen].sort();
}

describe("selector de db en borradores (ADR-011 §10, C2.7)", () => {
  it("la lista mínima del ADR hace correr db", () => {
    for (const path of [
      "supabase/migrations/20261201_x.sql", "supabase/config.toml", "supabase/tests/15_recurring.test.sql",
      "tests/integration/money.test.ts", "tests/support/restore-user.mjs",
      "src/lib/db/recurring.ts", "src/lib/supabase/server.ts",
      "scripts/backup.sh", "scripts/backup-manifest.sh", "scripts/restore-drill.sh", "scripts/restore-plain.sh", "scripts/order-restore-data.mjs",
      "scripts/restore-diagnostics.mjs", "scripts/check-db-types.mjs",
      "package.json", "package-lock.json", "vitest.config.mts", "vitest.setup.ts", "scripts/ci.mjs", ".github/workflows/ci.yml",
    ]) expect(touchesDb(path), path).toBe(true);
  });

  // 008 PR A · T003. Criterio literal (tasks.md, T003): «las migraciones y pruebas *_distribution*, supabase/tests/17*.test.sql
  // y supabase/restore/distribution-*.sql activan db-sql, db-integration y restore-drill». Cumple: M-8; FR-092.
  it.each([
    ["la migración *_distribution*", "supabase/migrations/20261211120000_distribution_tables.sql"],
    ["la migración de funciones *_distribution*", "supabase/migrations/20261211120100_distribution_functions.sql"],
    ["una prueba pgTAP *_distribution*", "supabase/tests/17a_distribution_tables.test.sql"],
    ["supabase/tests/17*.test.sql", "supabase/tests/17_distribution.test.sql"],
    ["supabase/restore/distribution-*.sql (inicio)", "supabase/restore/distribution-load-start.sql"],
    ["supabase/restore/distribution-*.sql (equivalencia)", "supabase/restore/distribution-equivalence.sql"],
  ] as const)("008 · %s hace correr db", (_name, path) => {
    expect(touchesDb(path)).toBe(true);
    expect(selectDb([path]).run).toBe(true);
  });

  it("un borrador que solo toca UI o documentación no corre db; con un archivo de la lista, sí", () => {
    expect(selectDb(["src/app/(app)/plan/page.tsx", "docs/TESTING.md", "tests/e2e/goals.e2e.ts"]).run).toBe(false);
    expect(selectDb(["src/app/(app)/plan/page.tsx", "supabase/migrations/x.sql"]).run).toBe(true);
  });

  it("sin diff calculable (sin base o git falla), db corre", () => {
    expect(selectDb(null).run).toBe(true);
    expect(changedFiles("")).toBeNull();
    expect(changedFiles("abc", () => { throw new Error("shallow"); })).toBeNull();
    expect(selectDb(changedFiles("abc", () => { throw new Error("shallow"); })).run).toBe(true);
  });

  it("guardia de imports: todo lo que importan la integración y el ensayo de restauración hace correr db", () => {
    const closure = dbClosure();
    // La guardia de verdad recorre algo: la integración, sus soportes y el ensayo.
    expect(closure.filter((file) => file.startsWith("tests/integration/")).length).toBeGreaterThan(5);
    expect(closure).toContain("scripts/restore-drill.sh");
    const missing = closure.filter((file) => !touchesDb(file));
    expect(missing, `Añade a RULES de scripts/db-select.mjs: ${missing.join(", ")}`).toEqual([]);
  });

  it("la guardia ve los imports con @/ y relativos", () => {
    expect(resolveImport("tests/integration/x.test.ts", "@/lib/db/errors")).toBe("src/lib/db/errors.ts");
    expect(resolveImport("tests/integration/x.test.ts", "vitest")).toBeNull();
    expect(dirname("a/b")).toBe("a");
  });
});
