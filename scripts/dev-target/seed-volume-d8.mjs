// 007 PR B2 · T093 (ADR-016 P7; ADR-017 [V] 8; research R11; F141-23). Siembra, mide y limpia en `juntia-dev` el volumen D-8
// de contracts/dataset.md (scripts/dev-target/volume-d8.mjs) para la medición de laboratorio de B2: el calendario de dos meses,
// «Por confirmar», Inicio con su módulo, el total del mes y el tamaño del jsonb de home_dismissals.
//
//   node scripts/dev-target/seed-volume-d8.mjs --plan [AAAA-MM-DD]   el recuento exacto por tabla, sin red ni destino
//   $env:JUNTIA_VOLUME_PASSWORD = "…"   (solo al crear las cuentas; nunca se imprime)
//   node scripts/dev-target/seed-volume-d8.mjs            siembra y comprueba el recuento por tabla
//   node scripts/dev-target/seed-volume-d8.mjs --measure [--repeats=N]  mide (20 repeticiones por lectura por defecto, como Sara)
//   $env:JUNTIA_DEV_ACCESS_TOKEN_LIFETIME_S = "300"   (solo dev: la vida de los tokens del panel de Auth de juntia-dev)
//   node scripts/dev-target/seed-volume-d8.mjs --cleanup  borra las dos cuentas con el borrado administrativo de la 005
//   node scripts/dev-target/seed-volume-d8.mjs --explain [--repeats=N]  diagnóstico de T093 (PR aparte): planes y ablación,
//     cada parte dentro de begin … rollback; deja la salida completa en el directorio temporal del sistema y no escribe en la base
//
// Destino: SOLO juntia-dev (itfrhnadovezpahikuol). El guardia de destino va antes de crear cualquier cliente y rechaza cualquier
// otro ref; además, el ref que devuelve el guardia se vuelve a comparar aquí con DEV_REF (tests/dev-target-volume-d8.test.ts).
// Toma el bloqueo de un solo agente de juntia-dev. Cuentas propias (`volumen-*@seed.test`); idempotente.
//
// La limpieza usa el borrado administrativo de la 005 (scripts/account-deletion/run.mjs, runDeletion) con target juntia-dev y
// solo en juntia-dev. La guardia operativa de producción sigue activa y no se toca: este script no admite producción, no
// cambia ninguna de sus guardias y el borrado de producción sigue siendo el procedimiento del contrato, fuera de este script.
//
// Lo ejecuta, con la autorización de un fundador, la sesión única de B2 en juntia-dev; este PR no lo ejecuta.
import { spawnSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { checkDevTarget, cleanPgEnv, DEV_REF, DevTargetError, refuseClientPlans } from "./guard.mjs";
import { parseExplainOutput, VOLUME_EMAILS, volumeD8CountSql, volumeD8Counts, volumeD8ExplainSql, volumeD8MeasureSql, volumeD8Plan, volumeD8Sql } from "./volume-d8.mjs";

const todayInBogota = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date());
const sha = (text) => createHash("sha256").update(text).digest("hex");

/**
 * El guardia va primero: con cualquier destino que no sea juntia-dev lanza `DevTargetError` y no llama a `deps`.
 * @param {{ fileEnv: Record<string, string | undefined>, processEnv?: Record<string, string | undefined>, linkedRefs?: { where: string, ref: string }[] }} options
 */
export function volumeTarget({ fileEnv, processEnv = {}, linkedRefs = [] }) {
  const target = checkDevTarget({ fileEnv, processEnv, linkedRefs });
  if (target.ref !== DEV_REF || new URL(target.apiUrl).hostname !== `${DEV_REF}.supabase.co`) throw new DevTargetError(`el volumen D-8 solo se siembra en ${DEV_REF}`);
  return target;
}

/**
 * T093 · el diagnóstico (mode "explain"): las cuatro partes de volumeD8ExplainSql, en orden. El contexto y la parte C son
 * obligatorios; la A (auto_explain) y la B (plan sin RLS) pueden fallar solas, con su error en la salida, sin detener el resto.
 * `sqlRaw(text)` devuelve { status, stdout, stderr } sin lanzar: auto_explain escribe los planes como NOTICE, en stderr.
 * Devuelve `error` si la parte C falta, no es JSON o está incompleta; si no, `complete` y `plans` dicen si hay planes de A y B
 * («diagnóstico completo») o si faltan.
 */
export async function explainRun({ sqlRaw, sara, tomas, today, repeats, log = () => {} }) {
  const scripts = volumeD8ExplainSql({ sara, tomas, today, repeats });
  /** @type {Record<string, { status: number | null, seconds: number, stdout: string, stderr: string }>} */
  const files = {};
  for (const part of ["context", "autoExplain", "ownerPlans", "timings"]) {
    const started = Date.now();
    const res = sqlRaw(scripts[part]);
    files[part] = { status: res.status, seconds: Math.round((Date.now() - started) / 100) / 10, stdout: res.stdout ?? "", stderr: res.stderr ?? "" };
    log(`${part}: estado ${res.status}, ${files[part].seconds} s`);
    if (res.status !== 0 && (part === "context" || part === "timings")) {
      // Devuelve lo ya obtenido (los planes de A y B) junto con el error, para no perderlo.
      return { files, summary: /** @type {Record<string, any>} */ ({}), plans: planStatus(files, scripts.marks), error: `el diagnóstico se detuvo en ${part}: ${files[part].stderr.split("\n").find((l) => /ERROR/.test(l)) ?? res.status}` };
    }
  }
  // F163-2 (ronda 1 de GPT sobre #163): un estado 0 no basta. Si falta la línea de la parte C, no es JSON o le falta una
  // lectura o un estado obligatorio (scripts.required), el diagnóstico NO está completo: se devuelve el error junto con lo
  // ya obtenido, nunca un resumen vacío con error null.
  const line = (parseExplainOutput(files.timings.stdout)["C tiempos"] ?? []).find((l) => l.trim() !== "");
  let timings;
  try {
    timings = line ? JSON.parse(line) : null;
  } catch {
    timings = null;
  }
  const incomplete = (reason) => ({ files, summary: /** @type {Record<string, any>} */ ({}), plans: planStatus(files, scripts.marks), error: `la parte C no está completa: ${reason}` });
  if (!timings || typeof timings !== "object" || Array.isArray(timings)) return incomplete(line ? "su resultado no es un objeto JSON" : "falta su resultado («### C tiempos»)");
  const problems = checkTimings(timings, { required: scripts.required, repeats });
  if (problems.length) {
    const result = incomplete(problems.join("; "));
    result.summary = timings;
    return result;
  }
  const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor((xs.length - 1) / 2)];
  const summary = Object.fromEntries(Object.entries(timings).map(([k, v]) => [k, v && Array.isArray(v.ms) && v.ms.length
    ? { mediana_ms: median(v.ms), min_ms: Math.min(...v.ms), max_ms: Math.max(...v.ms), valor: v.valor } : v]));
  const plans = planStatus(files, scripts.marks);
  return { files, summary, plans, complete: plans === "completos", error: null };
}

const isCount = (x) => Number.isInteger(x) && x >= 0;
const isMs = (x) => typeof x === "number" && Number.isFinite(x) && x >= 0;

/**
 * La estructura, los tipos y el significado del resultado de la parte C (F163-2; endurecido en el PR de la solución). Devuelve
 * la lista de problemas; vacía si el resultado vale:
 * - cada lectura obligatoria: `ms`, una lista de `repeats` milisegundos, y `valor`, un recuento o unos bytes enteros. La llamada
 *   vacía (`between_llamada_vacia*`) devuelve 0 filas; el resto de lecturas, más de 0 (D-8 sembrado);
 * - `ablacion_me_vacio` y `ablacion_us_vacio`: `show` true y `entradas` > 0, el conjunto reconocido vacío de verdad;
 * - `entradas_me` > 0; la intersección en memoria encuentra todas (`valor` = `entradas_me`); `show` en memoria, ninguna sin
 *   reconocer (`valor` = 0); y el descarte deja `show_despues` en false.
 * @param {Record<string, any>} timings
 * @param {{ required: { timed: string[], states: string[] }, repeats: number }} options
 */
export function checkTimings(timings, { required, repeats }) {
  const problems = [];
  for (const k of required.timed) {
    const v = timings[k];
    if (!v || typeof v !== "object" || !Array.isArray(v.ms) || v.ms.length !== repeats || !v.ms.every(isMs)) problems.push(`${k}: faltan sus ${repeats} tiempos o no son números`);
    else if (!isCount(v.valor)) problems.push(`${k}: valor no es un entero ≥ 0`);
    else if (/^between_llamada_vacia/.test(k) ? v.valor !== 0 : v.valor === 0) problems.push(`${k}: valor ${v.valor} no tiene sentido (${/^between_llamada_vacia/.test(k) ? "la llamada vacía devuelve 0" : "D-8 debe dar más de 0"})`);
  }
  const state = (k, ok, why) => { if (!required.states.includes(k)) return; if (timings[k] === undefined || timings[k] === null) problems.push(`${k}: falta`); else if (!ok(timings[k])) problems.push(`${k}: ${why}`); };
  for (const ctx of ["me", "us"]) state(`ablacion_${ctx}_vacio`, (v) => v.show === true && isCount(v.entradas) && v.entradas > 0, "el conjunto vacío debe dar show=true y entradas > 0");
  state("entradas_me", (v) => isCount(v) && v > 0, "debe ser un entero > 0");
  state("interseccion_en_memoria", (v) => isMs(v.ms) && v.valor === timings.entradas_me, "valor debe ser igual a entradas_me");
  state("show_en_memoria", (v) => isMs(v.ms) && v.valor === 0, "valor debe ser 0");
  state("dismiss_home_pending_me", (v) => isMs(v.ms) && v.show_despues === false, "show_despues debe ser false");
  for (const k of required.states) if (timings[k] === undefined || timings[k] === null) { if (!problems.some((p) => p.startsWith(`${k}:`))) problems.push(`${k}: falta`); }
  return problems;
}

/**
 * Los planes (partes A y B) pueden fallar sin detener los tiempos, pero entonces el diagnóstico no es completo: «faltan
 * planes» se distingue de «diagnóstico completo» en el registro, en el resumen y en el resultado (F163-2). Exige un plan
 * por marca: en A, cada «### A …» (que psql escribe con \warn en stderr, intercalada con los NOTICE de auto_explain) va
 * seguida de al menos un plan con `actual time=` antes de la marca siguiente; en B, cada «### B …» del stdout, igual.
 * @param {Record<string, { status: number | null, stdout: string, stderr: string }>} files
 * @param {{ A: string[], B: string[] }} marks
 */
export function planStatus(files, marks) {
  const missingIn = (file, part, text) => {
    if (!file || file.status !== 0) return marks[part].length ? [`${part} (la parte falló)`] : [];
    const sections = parseExplainOutput(text);
    return marks[part].filter((label) => !(sections[`${part} ${label}`] ?? []).some((l) => /actual time=/.test(l))).map((label) => `${part} ${label}`);
  };
  const missing = [...missingIn(files.autoExplain, "A", files.autoExplain?.stderr ?? ""), ...missingIn(files.ownerPlans, "B", files.ownerPlans?.stdout ?? "")];
  return missing.length ? `faltan planes: ${missing.join(", ")}` : "completos";
}

/**
 * Siembra (mode "seed"), mide ("measure"), diagnostica ("explain") o limpia ("cleanup"). `deps` crea los clientes solo después
 * del guardia (inyectable en la prueba): `sql(text)` corre como dueño en juntia-dev; `sqlRaw(text)` igual, sin lanzar y con
 * stderr; `admin` crea y busca cuentas; `deleteAccounts` es el borrado de la 005.
 * @param {{ mode?: "seed" | "measure" | "explain" | "cleanup", fileEnv: Record<string, string | undefined>, processEnv?: Record<string, string | undefined>,
 *   linkedRefs?: { where: string, ref: string }[], deps: (target: ReturnType<typeof checkDevTarget>) => { sql: (text: string) => string,
 *   sqlRaw?: (text: string) => { status: number | null, stdout: string, stderr: string },
 *   admin: { createUser: (attrs: object) => Promise<{ id: string }>, findUser: (email: string) => Promise<string | null> },
 *   deleteAccounts?: (input: { users: string[], groupId: string }) => Promise<unknown> }, password?: string, today?: string, repeats?: number, log?: (line: string) => void }} options
 */
export async function volumeD8({ mode = "seed", fileEnv, processEnv = {}, linkedRefs = [], deps, password, today = todayInBogota(), repeats = 20, log = () => {} }) {
  const target = volumeTarget({ fileEnv, processEnv, linkedRefs });
  const { sql, sqlRaw, admin, deleteAccounts } = deps(target);
  const ensure = async (email, displayName) => {
    let id = await admin.findUser(email);
    if (!id && mode === "seed") {
      if (!password || password.length < 8) throw new Error("Las cuentas no existen todavía: define JUNTIA_VOLUME_PASSWORD (al menos 8 caracteres) para crearlas");
      sql(`insert into juntia_data.signup_allowlist(email) values ('${email}') on conflict do nothing`);
      id = (await admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: displayName } })).id;
      log(`cuenta creada: ${email}`);
    }
    // Solo al sembrar: medir, diagnosticar o limpiar no escriben (revisión de #163, I-1). Si no, --explain después de una
    // limpieza parcial recrearía la fila de profiles y rompería el cero.
    if (id && mode === "seed") sql(`insert into juntia_data.profiles(user_id,display_name,first_entry_completed_at) values ('${id}','${displayName}',now()) on conflict (user_id) do nothing`);
    return id;
  };
  const sara = await ensure(VOLUME_EMAILS.sara, "Sara");
  const tomas = await ensure(VOLUME_EMAILS.tomas, "Tomás");
  if (!sara || !tomas) { log("no hay cuentas del volumen D-8: nada que hacer"); return { mode, done: false }; }
  const groupId = sql(`select group_id from juntia_data.group_members where user_id='${sara}' and status='active'`).trim() || randomUUID();

  if (mode === "cleanup") {
    if (!deleteAccounts) throw new Error("falta el borrado administrativo de la 005");
    await deleteAccounts({ users: [sara, tomas], groupId });
    log("cuentas del volumen D-8 borradas con el borrado administrativo de la 005 (juntia-dev)");
    return { mode, done: true };
  }
  if (mode === "explain") {
    if (!sqlRaw) throw new Error("falta sqlRaw para el diagnóstico");
    // Sin cuentas no hay nada que explicar; la parte C necesita las dos (Tomás es el tercer punto de la recta).
    const result = await explainRun({ sqlRaw, sara, tomas, today, repeats, log });
    log(JSON.stringify(result.summary));
    log(`estado: ${result.error ? `incompleto (${result.error})` : result.complete ? "diagnóstico completo" : result.plans}`);
    return { mode, done: !result.error, complete: !result.error && result.complete === true, result };
  }
  if (mode === "measure") {
    const lines = sql(volumeD8MeasureSql({ sara, today, repeats })).trim().split("\n").filter(Boolean);
    const result = Object.assign({}, ...lines.map((line) => JSON.parse(line)));
    log(JSON.stringify(result));
    return { mode, done: true, result };
  }
  const { plan, sql: seedSql } = volumeD8Sql({ sara, tomas, groupId, today });
  const expected = volumeD8Counts(plan);
  log(`recuento esperado (${today}): ${JSON.stringify(expected)}`);
  sql(seedSql);
  const actual = JSON.parse(sql(volumeD8CountSql({ sara, tomas, groupId })).trim());
  const diff = Object.keys(expected).filter((k) => Number(actual[k]) !== expected[k]);
  log(`recuento sembrado: ${JSON.stringify(actual)}`);
  if (diff.length) throw new Error(`el recuento no cuadra en ${diff.join(", ")}: se detiene sin medir`);
  return { mode, done: true, expected, actual };
}

/**
 * La vida de los tokens de acceso de juntia-dev SOLO PARA DEV (producción sigue en 3600 s y no pasa por aquí). El 8 dic 2026
 * Alejandro la bajó de 3600 a 300 s en el panel de Auth de juntia-dev; `JUNTIA_DEV_ACCESS_TOKEN_LIFETIME_S` debe decir el
 * valor del panel. Un token emitido antes del cambio vive todavía sus 3600 s, así que mientras pueda quedar alguno (hasta
 * DEV_TOKEN_REDUCED_BY, el final del 8 dic en Bogotá y cota superior del momento del cambio, más 3600 s) la espera no baja de
 * lo que le quede a ese token. Nunca devuelve menos que el valor declarado.
 */
export const DEV_TOKEN_REDUCED_BY = "2026-12-09T05:00:00Z";
export const DEV_TOKEN_OLD_LIFETIME_S = 3600;
export function devTokenWait({ lifetime, now = new Date() }) {
  if (!Number.isInteger(lifetime) || lifetime <= 0) throw new Error("define JUNTIA_DEV_ACCESS_TOKEN_LIFETIME_S con la vida de los tokens del panel de Auth de juntia-dev (300 desde el 8 dic 2026)");
  const oldUntil = Date.parse(DEV_TOKEN_REDUCED_BY) + DEV_TOKEN_OLD_LIFETIME_S * 1000;
  const oldLeft = Math.ceil((oldUntil - now.getTime()) / 1000);
  return Math.max(lifetime, oldLeft);
}

/** El manifiesto del borrado administrativo de la 005 para dos cuentas de siembra: sin personas reales, con canales sintéticos. */
export function seedDeletionManifest({ users, groupId, accessTokenLifetime, now = new Date() }) {
  const at = now.toISOString();
  const requestId = randomUUID();
  const hash = (uuid) => createHash("sha256").update(uuid).digest("hex").slice(0, 8);
  const approvals = users.map((id, n) => ({ user_id: id, approved_at: at, channel: `siembra-volumen-d8-${n + 1}`, text_sha256: sha(`aprobación sintética ${requestId} ${id}`) }));
  return {
    request_id: requestId, target: "juntia-dev", users, group_id: groupId, access_token_lifetime_s: accessTokenLifetime, backup: null, approvals,
    exports: users.map((id) => ({ user_id: id, exported_at: at, file_sha256: sha(`sin exportación: cuenta de siembra ${id}`), size_bytes: 1 })),
    confirmations: users.map((id, n) => ({ user_id: id, channel: `siembra-volumen-d8-${n + 1}`, message_ref: "T093 · limpieza del volumen D-8", received_at: at,
      message_sha256: sha(`confirmación sintética ${requestId} ${id}`), request_id: requestId, approval_sha256: approvals[n].text_sha256,
      scope: { kind: "couple", users: users.map(hash) } })),
  };
}

async function main(argv) {
  const flag = argv[0];
  if (flag === "--plan") {
    const today = argv[1] ?? todayInBogota();
    const plan = volumeD8Plan({ today });
    console.log(`Volumen D-8 (${today}): ${plan.rules.length} reglas; recuento exacto por tabla que añade la siembra:`);
    for (const [table, n] of Object.entries(volumeD8Counts(plan))) console.log(`  ${table.padEnd(40)} ${n}`);
    console.log("La medición añade además 1 fila en juntia_data.home_dismissals (el descarte del módulo en Yo).");
    return;
  }
  const mode = flag === "--measure" ? "measure" : flag === "--explain" ? "explain" : flag === "--cleanup" ? "cleanup" : "seed";
  const repeats = Number(argv.find((a) => a.startsWith("--repeats="))?.slice(10) ?? (mode === "explain" ? 5 : 20));
  if (mode === "explain") refuseClientPlans(); // F195-01: antes de leer credenciales.
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
  const { devTargetEnv, loadEnvTest, linkedRefs } = await import("./env.mjs");
  const { runInSession } = await import("./session.mjs");
  const { createClient } = await import("@supabase/supabase-js");
  const { fileEnv, commonDir } = loadEnvTest(root);
  const { psqlBin, branch } = devTargetEnv(root);
  await runInSession({ lockDir: join(commonDir, "juntia-dev.lock"), branch, command: `seed-volume-d8 ${mode}` }, async () => {
    const done = await volumeD8({
      mode, fileEnv, processEnv: process.env, linkedRefs: linkedRefs(root, commonDir), password: process.env.JUNTIA_VOLUME_PASSWORD, repeats, log: (line) => console.log(line),
      deps: (target) => {
        const env = { ...cleanPgEnv(process.env, target.dbUrl), PGAPPNAME: "juntia-seed-volume-d8" };
        const sql = (text) => {
          const result = spawnSync(psqlBin, ["-X", "-v", "ON_ERROR_STOP=1", "-qAt", "-f", "-"], { input: text, env, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
          if (result.status !== 0) throw new Error(`psql falló: ${(result.stderr || "").split("\n").find((line) => /ERROR/.test(line)) ?? result.status}`);
          return result.stdout;
        };
        const sqlRaw = (text) => {
          const result = spawnSync(psqlBin, ["-X", "-v", "ON_ERROR_STOP=1", "-qAt", "-f", "-"], { input: text, env, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
          return { status: result.status, stdout: result.stdout ?? "", stderr: result.stderr ?? "" };
        };
        const client = createClient(target.apiUrl, target.secretKey, { auth: { persistSession: false, autoRefreshToken: false } });
        const deleteAccounts = async ({ users, groupId }) => {
          const lifetime = devTokenWait({ lifetime: Number(process.env.JUNTIA_DEV_ACCESS_TOKEN_LIFETIME_S) });
          console.log(`vida de los tokens que espera la limpieza: ${lifetime} s`);
          const { runDeletion, psqlDatabase, supabaseAuth } = await import("../account-deletion/run.mjs");
          const dir = join(tmpdir(), "juntia-volumen-d8");
          if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
          const manifest = seedDeletionManifest({ users, groupId, accessTokenLifetime: lifetime });
          const manifestPath = join(dir, `deletion-${manifest.request_id}.json`);
          writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
          const db = psqlDatabase({ env: { ...cleanPgEnv(process.env, target.dbUrl), PGAPPNAME: "juntia-account-deletion" }, psql: psqlBin });
          return runDeletion({ manifestPath, mode: "run", auth: supabaseAuth({ admin: client, db }), db, target: "juntia-dev", log: (line) => console.log(line) });
        };
        return { sql, sqlRaw, deleteAccounts, admin: {
          findUser: async (email) => sql(`select id from auth.users where email='${email}'`).trim() || null,
          createUser: async (attrs) => { const { data, error } = await client.auth.admin.createUser(attrs); if (error || !data.user) throw new Error(`createUser: ${error?.status ?? ""}`); return { id: data.user.id }; },
        } };
      },
    });
    // La salida completa del diagnóstico (planes incluidos) va al directorio temporal del sistema, fuera del repositorio.
    if (mode === "explain" && done.result) {
      const dir = join(tmpdir(), "juntia-volumen-d8", `t093-explain-${new Date().toISOString().replace(/[:.]/g, "-")}`);
      mkdirSync(dir, { recursive: true });
      for (const [part, f] of Object.entries(done.result.files)) writeFileSync(join(dir, `${part}.txt`), `estado ${f.status}, ${f.seconds} s
--- stdout
${f.stdout}
--- stderr
${f.stderr}`);
      const estado = done.result.error ? "incompleto" : done.result.complete ? "diagnóstico completo" : done.result.plans;
      writeFileSync(join(dir, "resumen.json"), JSON.stringify({ estado, planes: done.result.plans, error: done.result.error, tiempos: done.result.summary }, null, 2));
      console.log(`salida completa: ${dir}`);
      console.log(`estado: ${estado}`);
      if (done.result.error) throw new Error(done.result.error);
      // Tiempos completos sin todos los planes no es un éxito: el código de salida lo distingue de 0 (y del 1 de un error).
      if (done.complete !== true) process.exitCode = 2;
    }
  });
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  main(process.argv.slice(2)).catch((error) => { console.error(error instanceof Error ? error.message : String(error)); process.exitCode = 1; });
}
