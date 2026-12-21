import { defineConfig, devices } from "@playwright/test";
import { appOrigin, appPort, assertPortFreeSync, shouldAssertPort, webServer } from "./scripts/app-port.mjs";
// ADR-011 §6: solo Chromium, movimiento reducido por defecto y retries 0/1. Proyectos (contracts/ci.md, «Playwright»):
// `a11y` (tests/a11y; el job lo elige A11Y_JOB, ver route-registry.ts) y, desde el PR B de la 002, `e2e` (tests/e2e).
// Puerto: PORT, 3400 por defecto (scripts/app-port.mjs; el 3000 y el 3100 son de otro proyecto). El servidor nunca se
// reutiliza —uno ya abierto podría ser de otro proyecto o de otra rama— y, antes de arrancarlo, el proceso principal
// comprueba que el puerto esté libre y, si no, se niega con el PID (los workers cargan esta config con él ya arrancado).
// Con `npm run e2e:dev` (decisión 18) la app arranca sin la clave secreta ni la conexión de juntia-dev, que solo usa la
// siembra del proceso de pruebas.
import { measurementConfig } from './scripts/dev-target/playwright-measurement.mjs';
const measurement = measurementConfig(process.env.JUNTIA_PLAYWRIGHT_MEASURE);
const devTarget = process.env.JUNTIA_TEST_TARGET === "dev";
// Maestro §15.10, decisión 21 (PR D de la 003): accesibilidad en dos niveles. Por defecto, el nivel ligero de cada PR
// (cada pantalla y estado una vez, a 390, en los dos temas): los casos con la etiqueta @sweep quedan fuera. Con
// A11Y_LEVEL=sweep corre solo el barrido completo (siete anchos, texto al 200 %, teclado y 44 px), a mano con
// «Run workflow» (input `a11y_sweep` de ci.yml). tests/a11y/job-selection.test.ts lo comprueba con --list.
const a11yLevel = process.env.A11Y_LEVEL === "sweep" ? { grep: /@sweep/ } : { grepInvert: /@sweep/ };
// Ni en los workers ni con `--list` (no arranca webServer): ver shouldAssertPort en scripts/app-port.mjs.
if (shouldAssertPort()) assertPortFreeSync(appPort());
const server = webServer();
export default defineConfig({
  ...measurement,
  retries: process.env.CI ? 1 : 0,
  // ADR-026 R7 (decisión 50): todos los proyectos bloquean el service worker de la PWA, para que no cambie lo que miden ni sus
  // tiempos. Solo los casos de la PWA lo permiten en su contexto (routes.a11y.ts y un caso de access-account.e2e.ts).
  // `use` solo llega al contexto del fixture: cada `browser.newContext()` hecho a mano declara `serviceWorkers: "block"`
  // (tests/pwa.test.ts lo comprueba; gate del PR 215).
  use: { reducedMotion: "reduce", baseURL: appOrigin(), serviceWorkers: "block" },
  projects: [
    // Revisión del gestor del PR #60 (6): el presupuesto del job e2e bloquea desde el PR D; axe no se reintenta (es
    // determinista y su flake conocido, A4b, está resuelto), así un reintento no puede tumbar el gate por tiempo. La E2E
    // conserva su reintento en CI (ADR-011 §6, retries 0/1).
    { name: "a11y", testDir: "tests/a11y", testMatch: "**/*.a11y.ts", ...a11yLevel, retries: 0, use: { ...devices["Desktop Chrome"] } },
    { name: "e2e", testDir: "tests/e2e", testMatch: "**/*.e2e.ts", use: { ...devices["Desktop Chrome"] } },
    // Evidencia del PR (T053, T057): capturas, pasada de anchos y arnés de tema. Solo bajo demanda; no es del gate.
    { name: "evidence", testDir: "tests/evidence", testMatch: "**/*.capture.ts", use: { ...devices["Desktop Chrome"] } },
    // 005 (FR-020, FR-051, FR-093; research R3): solo para el job `release`, a mano. Ninguno entra en test:e2e:smoke ni en
    // test:a11y, que fijan sus proyectos de Chromium (tests/playwright-projects.test.ts). WebKit en Windows no es evidencia.
    { name: "e2e-webkit", testDir: "tests/e2e", testMatch: "**/*.e2e.ts", use: { ...devices["Desktop Safari"], reducedMotion: "reduce" } },
    { name: "evidence-webkit", testDir: "tests/evidence", testMatch: "**/cls-frames.capture.ts", use: { ...devices["Desktop Safari"] } },
    { name: "evidence-firefox", testDir: "tests/evidence", testMatch: "**/cls-frames.capture.ts", use: { ...devices["Desktop Firefox"] } },
  ],
  webServer: {
    ...server,
    env: { ...server.env, JUNTIA_INTERNAL_SURFACE: "1", ...(devTarget ? { SECRET_KEY: "", DB_URL: "" } : {}) },
  },
});
