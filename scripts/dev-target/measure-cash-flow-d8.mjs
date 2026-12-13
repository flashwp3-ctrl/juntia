// 011 · DB-M3 de la pre-revisión del #191: una medición dirigida de `cash_flow_month` sobre el volumen D-8 en juntia-dev
// (contracts/dataset.md de la 007; scripts/dev-target/volume-d8.mjs). Solo lectura: como la Sara de D-8, con sus claims,
// dentro de begin … rollback, una vez por contexto (me y us) para el mes en curso y el siguiente, y además el tamaño de la
// respuesta. Si D-8 no está sembrado, lo dice y no siembra (la siembra pide la contraseña de un fundador).
//
//   node scripts/dev-target/measure-cash-flow-d8.mjs
//
// Destino: SOLO juntia-dev. El guardia de destino va antes de abrir psql, y toma el bloqueo de un solo agente de juntia-dev.
// No es evidencia de rendimiento (eso es el gate); es la cifra de laboratorio que pide la pre-revisión.
import { spawnSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { cleanPgEnv } from "./guard.mjs";
import { volumeTarget } from "./seed-volume-d8.mjs";
import { VOLUME_EMAILS } from "./volume-d8.mjs";

const todayInBogota = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date());

/** El SQL de la medición: una sentencia por lectura, cada una con su tiempo y su tamaño. */
export function cashFlowMeasureSql({ sara, today }) {
  if (!/^[0-9a-f-]{36}$/.test(sara)) throw new Error("sara no es un UUID");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(today)) throw new Error("today no es una fecha YYYY-MM-DD");
  const reads = ["me", "us"].flatMap((c) => [0, 1].map((shift) => ({ name: `cash_flow_month_${c}_${shift === 0 ? "actual" : "siguiente"}`, c, shift })));
  const blocks = reads.map(({ name, c, shift }) => `do $m$
declare res jsonb; t0 timestamptz; ms double precision;
begin
 t0:=clock_timestamp();
 res:=public.cash_flow_month('${c}',(date_trunc('month','${today}'::date)+interval '${shift} month')::date);
 ms:=extract(epoch from clock_timestamp()-t0)*1000;
 perform set_config('juntia.flujo_d8',(coalesce(nullif(current_setting('juntia.flujo_d8',true),''),'{}')::jsonb
  ||jsonb_build_object('${name}',jsonb_build_object('ms',round(ms::numeric,1),'bytes',octet_length(res::text),
   'instancias',jsonb_array_length(res->'occurrences'),'compromisos',jsonb_array_length(res->'commitments'))))::text,true);
end $m$;`).join("\n");
  return `begin; set local role authenticated; set local "request.jwt.claims"='{"sub":"${sara}","role":"authenticated"}';
${blocks}
select current_setting('juntia.flujo_d8');
rollback;`;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
  const { devTargetEnv, loadEnvTest, linkedRefs } = await import("./env.mjs");
  const { runInSession } = await import("./session.mjs");
  const { fileEnv, commonDir } = loadEnvTest(root);
  const { psqlBin, branch } = devTargetEnv(root);
  await runInSession({ lockDir: join(commonDir, "juntia-dev.lock"), branch, command: "measure-cash-flow-d8" }, async () => {
    const target = volumeTarget({ fileEnv, processEnv: process.env, linkedRefs: linkedRefs(root, commonDir) });
    const env = { ...cleanPgEnv(process.env, target.dbUrl), PGAPPNAME: "juntia-measure-cash-flow-d8" };
    const sql = (text) => {
      const result = spawnSync(psqlBin, ["-X", "-v", "ON_ERROR_STOP=1", "-qAt", "-f", "-"], { input: text, env, encoding: "utf8" });
      if (result.status !== 0) throw new Error(`psql falló: ${(result.stderr || "").split("\n").find((line) => /ERROR/.test(line)) ?? result.status}`);
      return result.stdout.trim();
    };
    const sara = sql(`select id from auth.users where email='${VOLUME_EMAILS.sara}'`);
    if (!sara) { console.log("D-8 no está sembrado en juntia-dev: no se mide (la siembra la autoriza un fundador)."); process.exitCode = 3; return; }
    const rules = sql(`select count(*) from juntia_data.recurring_rules where owner_user_id='${sara}'`);
    console.log(`D-8 · reglas propias de Sara: ${rules}`);
    const out = JSON.parse(sql(cashFlowMeasureSql({ sara, today: todayInBogota() })).split("\n").at(-1));
    for (const [name, r] of Object.entries(out)) console.log(`${name.padEnd(34)} ${String(r.ms).padStart(8)} ms  ${String(r.bytes).padStart(8)} bytes  instancias ${r.instancias}  compromisos ${r.compromisos}`);
  });
}
