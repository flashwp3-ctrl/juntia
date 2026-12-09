// 007 PR B2 · T093 (ADR-016 P7; ADR-017 [V] 8; research R11; F141-23). Siembra, mide y limpia en `juntia-dev` el volumen D-8
// de contracts/dataset.md (scripts/dev-target/volume-d8.mjs) para la medición de laboratorio de B2: el calendario de dos meses,
// «Por confirmar», Inicio con su módulo, el total del mes y el tamaño del jsonb de home_dismissals.
//
//   node scripts/dev-target/seed-volume-d8.mjs --plan [AAAA-MM-DD]   el recuento exacto por tabla, sin red ni destino
//   $env:JUNTIA_VOLUME_PASSWORD = "…"   (solo al crear las cuentas; nunca se imprime)
//   node scripts/dev-target/seed-volume-d8.mjs            siembra y comprueba el recuento por tabla
//   node scripts/dev-target/seed-volume-d8.mjs --measure [--repeats=N]  mide (20 repeticiones por lectura por defecto, como Sara)
//   node scripts/dev-target/seed-volume-d8.mjs --cleanup  borra las dos cuentas con el borrado administrativo de la 005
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
import { checkDevTarget, cleanPgEnv, DEV_REF, DevTargetError } from "./guard.mjs";
import { VOLUME_EMAILS, volumeD8CountSql, volumeD8Counts, volumeD8MeasureSql, volumeD8Plan, volumeD8Sql } from "./volume-d8.mjs";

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
 * Siembra (mode "seed"), mide ("measure") o limpia ("cleanup"). `deps` crea los clientes solo después del guardia (inyectable en
 * la prueba): `sql(text)` corre como dueño en juntia-dev; `admin` crea y busca cuentas; `deleteAccounts` es el borrado de la 005.
 * @param {{ mode?: "seed" | "measure" | "cleanup", fileEnv: Record<string, string | undefined>, processEnv?: Record<string, string | undefined>,
 *   linkedRefs?: { where: string, ref: string }[], deps: (target: ReturnType<typeof checkDevTarget>) => { sql: (text: string) => string,
 *   admin: { createUser: (attrs: object) => Promise<{ id: string }>, findUser: (email: string) => Promise<string | null> },
 *   deleteAccounts?: (input: { users: string[], groupId: string }) => Promise<unknown> }, password?: string, today?: string, log?: (line: string) => void }} options
 */
export async function volumeD8({ mode = "seed", fileEnv, processEnv = {}, linkedRefs = [], deps, password, today = todayInBogota(), repeats = 20, log = () => {} }) {
  const target = volumeTarget({ fileEnv, processEnv, linkedRefs });
  const { sql, admin, deleteAccounts } = deps(target);
  const ensure = async (email, displayName) => {
    let id = await admin.findUser(email);
    if (!id && mode === "seed") {
      if (!password || password.length < 8) throw new Error("Las cuentas no existen todavía: define JUNTIA_VOLUME_PASSWORD (al menos 8 caracteres) para crearlas");
      sql(`insert into juntia_data.signup_allowlist(email) values ('${email}') on conflict do nothing`);
      id = (await admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: displayName } })).id;
      log(`cuenta creada: ${email}`);
    }
    if (id) sql(`insert into juntia_data.profiles(user_id,display_name,first_entry_completed_at) values ('${id}','${displayName}',now()) on conflict (user_id) do nothing`);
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
  const mode = flag === "--measure" ? "measure" : flag === "--cleanup" ? "cleanup" : "seed";
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
  const { devTargetEnv, loadEnvTest, linkedRefs } = await import("./env.mjs");
  const { runInSession } = await import("./session.mjs");
  const { createClient } = await import("@supabase/supabase-js");
  const { fileEnv, commonDir } = loadEnvTest(root);
  const { psqlBin, branch } = devTargetEnv(root);
  await runInSession({ lockDir: join(commonDir, "juntia-dev.lock"), branch, command: `seed-volume-d8 ${mode}` }, async () => {
    await volumeD8({
      mode, fileEnv, processEnv: process.env, linkedRefs: linkedRefs(root, commonDir), password: process.env.JUNTIA_VOLUME_PASSWORD, repeats: Number(argv.find((a) => a.startsWith("--repeats="))?.slice(10) ?? 20), log: (line) => console.log(line),
      deps: (target) => {
        const env = { ...cleanPgEnv(process.env, target.dbUrl), PGAPPNAME: "juntia-seed-volume-d8" };
        const sql = (text) => {
          const result = spawnSync(psqlBin, ["-X", "-v", "ON_ERROR_STOP=1", "-qAt", "-f", "-"], { input: text, env, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
          if (result.status !== 0) throw new Error(`psql falló: ${(result.stderr || "").split("\n").find((line) => /ERROR/.test(line)) ?? result.status}`);
          return result.stdout;
        };
        const client = createClient(target.apiUrl, target.secretKey, { auth: { persistSession: false, autoRefreshToken: false } });
        const deleteAccounts = async ({ users, groupId }) => {
          const lifetime = Number(process.env.JUNTIA_DEV_ACCESS_TOKEN_LIFETIME_S);
          if (!Number.isInteger(lifetime) || lifetime <= 0) throw new Error("define JUNTIA_DEV_ACCESS_TOKEN_LIFETIME_S con la vida de los tokens del panel de Auth de juntia-dev");
          const { runDeletion, psqlDatabase, supabaseAuth } = await import("../account-deletion/run.mjs");
          const dir = join(tmpdir(), "juntia-volumen-d8");
          if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
          const manifest = seedDeletionManifest({ users, groupId, accessTokenLifetime: lifetime });
          const manifestPath = join(dir, `deletion-${manifest.request_id}.json`);
          writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
          const db = psqlDatabase({ env: { ...cleanPgEnv(process.env, target.dbUrl), PGAPPNAME: "juntia-account-deletion" }, psql: psqlBin });
          return runDeletion({ manifestPath, mode: "run", auth: supabaseAuth({ admin: client, db }), db, target: "juntia-dev", log: (line) => console.log(line) });
        };
        return { sql, deleteAccounts, admin: {
          findUser: async (email) => sql(`select id from auth.users where email='${email}'`).trim() || null,
          createUser: async (attrs) => { const { data, error } = await client.auth.admin.createUser(attrs); if (error || !data.user) throw new Error(`createUser: ${error?.status ?? ""}`); return { id: data.user.id }; },
        } };
      },
    });
  });
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  main(process.argv.slice(2)).catch((error) => { console.error(error instanceof Error ? error.message : String(error)); process.exitCode = 1; });
}
