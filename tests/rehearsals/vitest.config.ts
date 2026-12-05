// 007 · T043: configuración propia del ensayo de medianoche, para que ningún proyecto de vitest.config.ts lo recoja. Solo
// corre con `npm run rehearsal:dev` (scripts/dev-target/run.mjs), con el guardia de destino de juntia-dev; nunca en la CI.
import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("../../src", import.meta.url)) } },
  test: { name: "rehearsal", environment: "node", include: ["tests/rehearsals/resume-midnight.ts"], root: fileURLToPath(new URL("../..", import.meta.url)), testTimeout: 45 * 60_000, hookTimeout: 60_000 },
});
