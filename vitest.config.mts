import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
// Archivos de integración que toman bloqueos de tabla por DDL dentro de una transacción larga: restore-planning,
// `lock table … access exclusive` sobre las tres tablas de metas más ALTER TABLE (supabase/restore/planning-load-start.sql);
// restore-outings, ALTER TABLE … DISABLE TRIGGER sobre outing_transactions (SHARE ROW EXCLUSIVE: frena a quien escribe).
// restore.test.ts no carga tablas de Planes ni de metas, no activa ningún protocolo y sigue en paralelo.
const TABLE_LOCKS = ["tests/integration/restore-planning.test.ts", "tests/integration/restore-outings.test.ts", "tests/integration/distribution-cycle.test.ts", "tests/integration/restore-distribution.test.ts"];
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  // En dev, dos archivos a la vez; las barreras conservan ambos escritores concurrentes.
  test: { ...(process.env.JUNTIA_TEST_TARGET === "dev" ? {maxWorkers:2} : {}), projects: [
    { extends: true, test: { name: "domain", environment: "node", globals: true, include: ["src/domain/**/*.test.ts"] } },
    { extends: true, test: { name: "components", environment: "jsdom", include: ["src/**/*.test.{ts,tsx}", "tests/**/*.test.ts"], exclude: ["src/domain/**", "tests/integration/**"], setupFiles: ["./vitest.setup.ts"] } },
    { extends: true, test: { name: "integration", ...(process.env.JUNTIA_TEST_TARGET === "dev" ? {testTimeout:60000,hookTimeout:60000} : {}), environment: "node", include: ["tests/integration/**/*.test.ts"], exclude: ["tests/integration/account-deletion.test.ts", ...TABLE_LOCKS] } },
    // 005, gate del PR #87 (run 44384613716): el borrado de cuentas toma sus tablas en ACCESS EXCLUSIVE; en paralelo con los
    // demás archivos que escriben en ellas acababa en «deadlock detected». Corre DESPUÉS de toda la integración (groupOrder 1),
    // solo, en el mismo comando (`test:integration` pide los dos proyectos).
    { extends: true, test: { name: "integration-deletion", ...(process.env.JUNTIA_TEST_TARGET === "dev" ? {testTimeout:60000,hookTimeout:60000} : {}), environment: "node", include: ["tests/integration/account-deletion.test.ts"], sequence: { groupOrder: 1 } } },
    // Gate del PR #152 (run 47545187082): restore-planning toma las tablas de metas en ACCESS EXCLUSIVE durante cada
    // restauración sintética; T019 de planning-export, en paralelo, leía goal_ledger_entries (recurring_occurrences_between),
    // esperaba el bloqueo y caía por el statement_timeout de `authenticated` (8 s, 57014). Mismo patrón que el borrado:
    // estos archivos corren DESPUÉS de toda la integración y del borrado (groupOrder 2), uno a uno, en el mismo comando.
    { extends: true, test: { name: "integration-locks", ...(process.env.JUNTIA_TEST_TARGET === "dev" ? {testTimeout:60000,hookTimeout:60000} : {}), environment: "node", include: [...TABLE_LOCKS], fileParallelism: false, sequence: { groupOrder: 2 } } },
  ] },
});
