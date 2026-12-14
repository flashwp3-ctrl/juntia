// T029 / FR-059: únicamente runner, usuario aleatorio sintético, credenciales nunca impresas.
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import {planningRestoreFixture,planningDump} from "./restore-planning.mjs";
import {outingsRestoreFixture} from "./restore-outings.mjs";
import {recurrencesRestoreFixture} from "./restore-recurrences.mjs";
import {presetsRestoreFixture} from "./restore-presets.mjs";
import {creditsRestoreFixture} from "./restore-credits.mjs";
import {netWorthRestoreFixture} from "./restore-net-worth.mjs";
import {cashFlowRestoreFixture} from "./restore-cash-flow.mjs";
import {projectionsRestoreFixture} from "./restore-projections.mjs";
import {distributionRestoreFixture,distributionDump} from "./restore-distribution.mjs";
import {orderRestoreData} from "../../scripts/order-restore-data.mjs";
import {fileURLToPath} from "node:url";
import {execFileSync} from "node:child_process";
import {cleanPgEnv} from "../../scripts/dev-target/guard.mjs";
if (process.env.GITHUB_ACTIONS !== "true" || new URL(process.env.API_URL).hostname !== "127.0.0.1") throw new Error("Runner only");
const options = { auth: { autoRefreshToken: false, persistSession: false } };
const publicClient = createClient(process.env.API_URL, process.env.PUBLISHABLE_KEY, options);
if (process.argv[2] === "seed") {
  const user = { email: `${randomUUID()}@seed.test`, password: `${randomUUID()}Aa1!` };
  const admin = createClient(process.env.API_URL, process.env.SECRET_KEY, options);
  const created = await admin.auth.admin.createUser({ ...user, email_confirm: true });
  if (created.error) throw new Error("Synthetic restore user creation failed");
  const partner=await admin.auth.admin.createUser({email:`${randomUUID()}@seed.test`,password:`${randomUUID()}Aa1!`,email_confirm:true});
  if(partner.error)throw new Error("Synthetic restore member creation failed");
  const negativeGroupId=randomUUID(),negativeMemberId=partner.data.user.id;
  if(new URL(process.env.DB_URL).hostname!=="127.0.0.1")throw new Error("Runner DB only");
  execFileSync('psql',['-X','-q','-v','ON_ERROR_STOP=1','-c',`select tests.seed_couple('${negativeGroupId}','${created.data.user.id}','${negativeMemberId}')`],{env:cleanPgEnv(process.env,process.env.DB_URL),stdio:'pipe'});
  const outside=await admin.auth.admin.createUser({email:randomUUID()+'@seed.test',password:randomUUID()+'Aa1!',email_confirm:true});
  if(outside.error)throw new Error('Synthetic outside user creation failed');
  const planningFixture=planningRestoreFixture({owner:created.data.user.id,member:negativeMemberId,group:negativeGroupId,outsider:outside.data.user.id});
  execFileSync('psql',['-X','-q','-v','ON_ERROR_STOP=1','-1','-f','-','-f',fileURLToPath(new URL('../../supabase/restore/check-invariants.sql',import.meta.url))],{input:orderRestoreData(planningDump(planningFixture)),env:cleanPgEnv(process.env,process.env.DB_URL),stdio:'pipe'});
  // 006 · F128-3: planes y etiquetas no vacíos, con el caso histórico (gasto anulado en un plan cerrado), cargados con el
  // mismo protocolo que la restauración (orderRestoreData + check-invariants), para que el respaldo los traiga.
  const outingsFixture=outingsRestoreFixture({owner:created.data.user.id,group:negativeGroupId});
  execFileSync('psql',['-X','-q','-v','ON_ERROR_STOP=1','-1','-f','-','-f',fileURLToPath(new URL('../../supabase/restore/check-invariants.sql',import.meta.url))],{input:orderRestoreData(outingsFixture.dump),env:cleanPgEnv(process.env,process.env.DB_URL),stdio:'pipe'});
  // 008 · T040 (ADR-021 §7.4; research R11): la historia de la distribución (revisiones de meses anteriores al real,
  // ajustes retirados, una operación de dos revisiones, cifras pasadas y una sin pareja) por el mismo camino
  // administrativo de la restauración, en una transacción aparte, nunca desde la app. Sus metas son las del fixture de
  // P0-3: la privada activa de la persona y la de la pareja. El respaldo trae así también datos de Recurrentes (abajo).
  const distributionFixture=distributionRestoreFixture({owner:created.data.user.id,member:negativeMemberId,group:negativeGroupId,
    privateGoal:planningFixture.ids.reactivated,sharedGoal:planningFixture.ids.goal});
  execFileSync('psql',['-X','-q','-v','ON_ERROR_STOP=1','-1','-f','-','-f',fileURLToPath(new URL('../../supabase/restore/check-invariants.sql',import.meta.url))],{input:orderRestoreData(distributionDump(distributionFixture)),env:cleanPgEnv(process.env,process.env.DB_URL),stdio:'pipe'});
  writeFileSync(process.env.DRILL_USER_FILE, JSON.stringify({...user,negativeGroupId,negativeMemberId,planningFixture,outingsFixture:outingsFixture.ids,distributionFixture}), { mode: 0o600 });
}
const {email,password}=JSON.parse(readFileSync(process.env.DRILL_USER_FILE, "utf8"));
const user={email,password};
const { error } = await publicClient.auth.signInWithPassword(user);
if (error) throw new Error("Restored user cannot sign in");
if (process.argv[2] === "seed") {
  const { error } = await publicClient.rpc("create_transaction", { p_idempotency_key: randomUUID(), p_type: "expense", p_amount_minor: "4500000", p_category_id: "transport", p_transaction_date: "2026-10-03", p_description: "synthetic restore fixture" });
  if (error) throw new Error("Synthetic restore transaction failed");
  // 007 · F143-6: las seis tablas de Recurrentes no vacías en el respaldo, con el ancla histórica.
  await recurrencesRestoreFixture(publicClient);
  // 007 · PR C (T109): atajos privados y de la pareja, con su auditoría, en el respaldo.
  const drill=JSON.parse(readFileSync(process.env.DRILL_USER_FILE,"utf8"));
  const {data:me}=await publicClient.auth.getUser();
  const presets=await presetsRestoreFixture(publicClient,{owner:me.user.id,member:drill.negativeMemberId});
  // 009 (revisión del PR #180): créditos de Yo y de Nosotros, con eventos (uno anulado) y responsabilidad, en el respaldo.
  const credits=await creditsRestoreFixture(publicClient);
  // 010 (T016): Patrimonio de Yo y de Nosotros, con fotos (una que confirma otra y una anulada), participación y un vínculo
  // con el crédito de Yo, en el respaldo.
  const netWorth=await netWorthRestoreFixture(publicClient,{credit:credits.mine});
  // 011 (T016): vínculos meta–cuenta (uno con versión 3) y declaraciones del gasto esencial de Yo y de Nosotros, en el respaldo.
  await cashFlowRestoreFixture(publicClient,{account:netWorth.account,ours:netWorth.ours});
  // 012 (T016): supuestos de la base, una marca quitada y escenarios de Yo y de Nosotros, en el respaldo.
  await projectionsRestoreFixture(publicClient,{home:netWorth.home});
  // ADR-019 §10 (revisión del PR #167): el ensayo necesita el id del atajo borrado para comparar su auditoría.
  writeFileSync(process.env.DRILL_USER_FILE,JSON.stringify({...drill,deletedPreset:presets.deleted}),{mode:0o600});
}
console.log(process.argv[2] === "seed" ? "Synthetic restore fixture created" : "Restored synthetic user signed in");
