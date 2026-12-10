// 008 · T016 · La medición de [V] 8 en juntia-dev (ADR-021 §5.4; research R10; tasks.md, Fase 4). Fuera del CI.
//
//   node tests/perf/distribution/measure.mjs --preflight --out=<dir>     T017.1: la conexión directa (familia de direcciones)
//                                                                         y 20 conexiones directas con la validez (a)–(c)
//   node tests/perf/distribution/measure.mjs --pilot --out=<dir>          T017.2: 20 medidas por lectura con «pocas», en
//                                                                         caliente y en frío; no cuenta ni se analiza
//   node tests/perf/distribution/measure.mjs --structure --out=<dir>      T018: planes internos (auto_explain) y contadores
//   node tests/perf/distribution/measure.mjs --run --seed-c=N --seed-v=M --out=<dir> [--dry]
//        T019: la estructura y, solo si cumple, el bloque C (caliente y frío) y el bloque V; con --dry, 5 medidas por celda
//        (la corrida en seco de T016, dentro de T017), sin análisis.
//
// Reglas (tasks.md, «Carga sobre juntia-dev», «Cuándo abortar»): una sola conexión en caliente; en frío, una conexión
// directa nueva a la vez, sin ninguna consulta antes de la llamada medida y con el registro después; el CSV crudo se
// escribe medida a medida y nadie lo abre mientras corre; el progreso cada 500 medidas no tiene cifras por pareja; un
// archivo STOP en <dir> aborta por el criterio 2 (aviso de Disk IO o CPU, o un fundador que lo pide).
import { lookup } from "node:dns/promises";
import { appendFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { analyze, coldBackendValid, driftExceeded, READS, shuffled } from "./stats.ts";
import { DS9, pairIds } from "./ds9.mjs";
import { coldRun, nowUs, openTarget, Session } from "./target.mjs";

const CLOCK_RES_US = 1000;
const MAX_RUN_US = 4 * 3600 * 1e6;
const TABLES = ["distributions", "distribution_revisions", "distribution_allocations", "distribution_provision_marks", "distribution_shared_figures"];
const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const has = (name) => process.argv.includes(`--${name}`);

// ---------------------------------------------------------------------------------------------------------------------
// Las cuatro lecturas, como Bruno, dentro de un solo do (un viaje de red por medida). L2 y L4 recorren todas sus páginas.
// ---------------------------------------------------------------------------------------------------------------------
export function readBody(read, ids, month) {
  const M = `'${month}'::date`;
  if (read === "L1") return `r:=juntia_private.distribution_figures(${M},(${M}+interval '12 months')::date); n:=1;`;
  if (read === "L3") return `r:=public.distribution_screen('us',${M}); n:=1;`;
  if (read === "L4") return `c:=null;
 loop
  r:=public.distribution_history('us',c,${DS9.pageLimit}); n:=n+1; c:=r->>'next_cursor';
  exit when c is null;
 end loop;`;
  if (read === "L2") {
    const rank = (u) => (u === ids.ana ? 1 : 2);
    const init = JSON.stringify([ids.ana, ids.bruno].map((u) => ({ user_id: u, before_us: 9223372036854775807n.toString(), before_rank: 0, own_rank: rank(u) })))
      .replace(/"9223372036854775807"/g, "9223372036854775807");
    return `b:='${init}'::jsonb;
 loop
  r:=juntia_private.distribution_figures(${M},${M},b,${DS9.pageLimit}); n:=n+1;
  select jsonb_agg(jsonb_build_object('user_id',x.u,'before_us',x.us,'before_rank',x.rk,'own_rank',x.rk)) into b
  from (select y.u,y.us,case when y.u='${ids.ana}' then 1 else 2 end as rk from (
   select e->>'user_id' as u,min((extract(epoch from (e->>'recorded_at')::timestamptz)*1000000)::bigint) as us,count(*) as k
   from jsonb_array_elements(r->'changes') e group by e->>'user_id') y where y.k=${DS9.pageLimit}) x;
  exit when b is null;
 end loop;`;
  }
  throw new Error(`lectura desconocida: ${read}`);
}

export function measuredDo(read, ids, month, { timed = true } = {}) {
  return `do $m$
declare t0 timestamptz; t1 timestamptz; r jsonb; b jsonb; c text; n integer:=0;
begin
 perform set_config('role','authenticated',true);
 perform set_config('request.jwt.claims','{"sub":"${ids.bruno}","role":"authenticated"}',true);
 t0:=clock_timestamp();
 ${readBody(read, ids, month)}
 t1:=clock_timestamp();
 ${timed ? `perform set_config('juntia.measure',((extract(epoch from t1)-extract(epoch from t0))*1000000)::bigint::text||':'||n,false);` : ""}
end $m$;`;
}

export const REGISTER = `select pg_backend_pid()||','||(extract(epoch from a.backend_start)*1000000)::bigint||','||(extract(epoch from statement_timestamp())*1000000)::bigint||','||coalesce(current_setting('juntia.measure',true),'')
 from pg_stat_activity a where a.pid=pg_backend_pid();`;

export function parseRegister(line) {
  const [pid, backendStartUs, statementUs, measure] = line.split(",");
  const [serverUs, pages] = (measure ?? "").split(":");
  return { pid: Number(pid), backendStartUs: Number(backendStartUs), statementUs: Number(statementUs), serverUs: Number(serverUs), pages: Number(pages) };
}

// ---------------------------------------------------------------------------------------------------------------------
// Los planes de auto_explain (T018)
// ---------------------------------------------------------------------------------------------------------------------
export function extractPlans(notices) {
  const plans = [];
  let at = 0;
  for (;;) {
    const mark = notices.indexOf("plan:", at);
    if (mark < 0) break;
    const open = notices.indexOf("{", mark);
    if (open < 0) break;
    let depth = 0, end = -1, inString = false;
    for (let i = open; i < notices.length; i++) {
      const ch = notices[i];
      if (inString) { if (ch === "\\") i++; else if (ch === '"') inString = false; continue; }
      if (ch === '"') inString = true;
      else if (ch === "{") depth++;
      else if (ch === "}" && --depth === 0) { end = i; break; }
    }
    if (end < 0) break;
    try { plans.push(JSON.parse(notices.slice(open, end + 1))); } catch { /* aviso truncado: se ignora y se anota abajo */ }
    at = end + 1;
  }
  return plans;
}

/** Filas examinadas y bucles por tabla de la distribución (precisión de la ronda 2 de GPT), y los bucles de cada SubPlan. */
export function planFootprint(plans) {
  const tables = Object.fromEntries(TABLES.map((t) => [t, { examined: 0, loops: [] }]));
  const subplans = [];
  const walk = (node) => {
    const loops = node["Actual Loops"] ?? 0;
    if (node["Parent Relationship"] === "SubPlan") subplans.push(loops);
    const rel = node["Relation Name"];
    if (rel && tables[rel]) {
      tables[rel].examined += (node["Actual Rows"] ?? 0) * loops + ((node["Rows Removed by Filter"] ?? 0) + (node["Rows Removed by Index Recheck"] ?? 0)) * loops;
      tables[rel].loops.push(loops);
    }
    for (const child of node.Plans ?? []) walk(child);
  };
  for (const p of plans) walk(p.Plan ?? p);
  for (const t of TABLES) tables[t].loops.sort((a, b) => a - b);
  return { tables, subplans: subplans.sort((a, b) => a - b), statements: plans.length };
}

const COUNTERS = `select json_object_agg(relname,json_build_array(coalesce(seq_tup_read,0),coalesce(idx_tup_fetch,0),coalesce(seq_scan,0),coalesce(idx_scan,0)))
 from pg_stat_xact_user_tables where schemaname='juntia_data' and relname in (${TABLES.map((t) => `'${t}'`).join(",")});`;
const AUTO_EXPLAIN = `load 'auto_explain';
set local auto_explain.log_min_duration=0; set local auto_explain.log_analyze=on; set local auto_explain.log_buffers=on;
set local auto_explain.log_nested_statements=on; set local auto_explain.log_format='json'; set local auto_explain.log_level='notice';`;

async function structure(session, month, out) {
  const roles = JSON.parse(await session.value(`select json_object_agg(p.oid::regprocedure::text,json_build_object('definer',p.prosecdef,'owner',pg_get_userbyid(p.proowner)))
 from pg_proc p where p.oid in ('juntia_private.distribution_figures(date,date,jsonb,integer)'::regprocedure,'juntia_private.distribution_effective(text,date)'::regprocedure,
  'juntia_private.distribution_executed(text,date,uuid)'::regprocedure,'public.distribution_screen(text,date)'::regprocedure,'public.distribution_history(text,text,integer)'::regprocedure);`));
  const fig = roles["juntia_private.distribution_figures(date,date,jsonb,integer)"];
  const rolesOk = fig?.definer === true && fig?.owner === "juntia_figures_reader"
    && Object.entries(roles).filter(([k]) => !k.startsWith("juntia_private.distribution_figures")).every(([, v]) => v.definer === false);
  const probe = await session.run(`begin;\n${AUTO_EXPLAIN}\nrollback;`);
  if (probe.error) {
    const result = { ok: false, evaluated: false, reason: `auto_explain no disponible en juntia-dev (${probe.error.code} ${probe.error.message}); el plan B de T018 no está implementado en este script: se plantea al gestor`, roles };
    writeFileSync(join(out, "structure.json"), JSON.stringify(result, null, 2));
    return result;
  }
  const cells = {};
  for (const read of READS) for (const pair of ["pocas", "muchas"]) {
    const ids = pairIds(pair);
    const res = await session.run(`begin;\n${AUTO_EXPLAIN}\n${COUNTERS}\n${measuredDo(read, ids, month, { timed: false })}\nreset role;\n${COUNTERS}\nselect current_user||','||session_user;\nrollback;`);
    if (res.error) throw new Error(`estructura ${read}/${pair}: ${res.error.code} ${res.error.message}`);
    const [before, after] = [JSON.parse(res.rows[0]), JSON.parse(res.rows[1])];
    const counters = Object.fromEntries(TABLES.map((t) => [t, (after[t] ?? [0, 0, 0, 0]).map((v, i) => v - (before[t] ?? [0, 0, 0, 0])[i])]));
    const plans = extractPlans(res.notices);
    cells[`${read}/${pair}`] = { footprint: planFootprint(plans), counters, outerUser: "authenticated (set_config role dentro del do)", plans };
    writeFileSync(join(out, `plans-${read}-${pair}.json`), JSON.stringify(plans, null, 2));
  }
  const diffs = [];
  for (const read of READS) {
    const a = cells[`${read}/pocas`], b = cells[`${read}/muchas`];
    for (const t of TABLES) {
      if (a.footprint.tables[t].examined !== b.footprint.tables[t].examined) diffs.push(`${read} ${t}: filas examinadas ${a.footprint.tables[t].examined} ≠ ${b.footprint.tables[t].examined}`);
      if (JSON.stringify(a.footprint.tables[t].loops) !== JSON.stringify(b.footprint.tables[t].loops)) diffs.push(`${read} ${t}: bucles distintos`);
      if (JSON.stringify(a.counters[t]) !== JSON.stringify(b.counters[t])) diffs.push(`${read} ${t}: contadores ${JSON.stringify(a.counters[t])} ≠ ${JSON.stringify(b.counters[t])}`);
    }
    if (JSON.stringify(a.footprint.subplans) !== JSON.stringify(b.footprint.subplans)) diffs.push(`${read}: bucles de SubPlan distintos`);
    if (a.footprint.statements === 0) diffs.push(`${read}: auto_explain no devolvió planes`);
  }
  const result = { ok: rolesOk && diffs.length === 0, evaluated: true, rolesOk, roles, diffs,
    summary: Object.fromEntries(Object.entries(cells).map(([k, v]) => [k, { footprint: { ...v.footprint }, counters: v.counters, outerUser: v.outerUser }])) };
  writeFileSync(join(out, "structure.json"), JSON.stringify(result, null, 2));
  return result;
}

// ---------------------------------------------------------------------------------------------------------------------
// Desfase cliente-servidor y medidas
// ---------------------------------------------------------------------------------------------------------------------
async function offset(session) {
  const t0 = nowUs();
  const server = Number(await session.value("select (extract(epoch from clock_timestamp())*1000000)::bigint;"));
  const t1 = nowUs();
  return { offsetUs: server - (t0 + t1) / 2, uncertaintyUs: t1 - t0 + CLOCK_RES_US, at: new Date().toISOString() };
}

class Aborted extends Error { constructor(criterion, reason) { super(`criterio ${criterion}: ${reason}`); this.criterion = criterion; this.reason = reason; } }

async function main() {
  const out = arg("out");
  if (!out) throw new Error("falta --out=<carpeta de evidencia>");
  mkdirSync(out, { recursive: true });
  const needDirect = has("preflight") || has("pilot") || has("run");
  const { target, psql, release } = openTarget(process.cwd(), { direct: needDirect, command: "measure-ds9" });
  const session = new Session(psql, target.dbUrl);
  try {
    const month = await session.value("select juntia_private.month_bogota(clock_timestamp())::text;");
    const warmPid = Number(await session.value("select pg_backend_pid();"));
    const seen = new Set([warmPid]);
    if (has("preflight")) return await preflight({ session, psql, target, out, seen });
    if (has("structure")) { const s = await structure(session, month, out); console.log(JSON.stringify({ ok: s.ok, evaluated: s.evaluated, diffs: s.diffs, reason: s.reason }, null, 2)); return; }
    if (has("pilot")) return await pilot({ session, psql, target, out, month, seen });
    if (has("run")) return await run({ session, psql, target, out, month, seen });
    throw new Error("falta el modo: --preflight, --pilot, --structure o --run");
  } finally {
    await session.close();
    release();
  }
}

async function coldMeasure({ psql, target, measured, seen, prevEnd, off }) {
  const res = await coldRun(psql, target.directUrl, measured, REGISTER);
  if (res.error) throw new Aborted(1, `${res.error.code} ${res.error.message}`);
  const reg = parseRegister(res.rows[res.rows.length - 1]);
  const validity = coldBackendValid({ pid: reg.pid, backendStartUs: reg.backendStartUs, openedAtClientUs: res.openedAtClientUs, offsetUs: off.offsetUs, uncertaintyUs: off.uncertaintyUs },
    { seenPids: seen, previousStatementEndUs: prevEnd });
  seen.add(reg.pid);
  return { reg, res, validity };
}

async function preflight({ session, psql, target, out, seen }) {
  const host = new URL(target.directUrl).hostname;
  const families = await lookup(host, { all: true }).then((xs) => [...new Set(xs.map((x) => `IPv${x.family}`))]).catch((e) => [`sin resolución (${e.code})`]);
  const rows = [];
  let prevEnd = null;
  let off = await offset(session);
  for (let i = 1; i <= 20; i++) {
    try {
      const { reg, res, validity } = await coldMeasure({ psql, target, session, measured: "do $m$ begin perform set_config('juntia.measure','0:0',false); end $m$;", seen, prevEnd, off });
      rows.push({ i, pid: reg.pid, backend_start_us: reg.backendStartUs, opened_client_us: res.openedAtClientUs, offset_us: Math.round(off.offsetUs), uncertainty_us: off.uncertaintyUs, valid: validity.valid, why: validity.valid ? "" : validity.reason });
      prevEnd = reg.statementUs;
    } catch (e) {
      rows.push({ i, error: e.message });
      break;
    }
  }
  const result = { host: "db.<ref>.supabase.co (juntia-dev)", families, connected: rows.some((r) => r.pid), allValid: rows.length === 20 && rows.every((r) => r.valid === true), rows };
  writeFileSync(join(out, "preflight.json"), JSON.stringify(result, null, 2));
  console.log(JSON.stringify({ families, connected: result.connected, allValid: result.allValid, invalid: rows.filter((r) => r.valid !== true) }, null, 2));
}

async function pilot({ session, psql, target, out, month, seen }) {
  const ids = pairIds("pocas");
  const warm = {}, cold = [];
  for (const read of READS) {
    warm[read] = [];
    for (let i = 0; i < 20; i++) {
      const t0 = nowUs();
      const reg = parseRegister(await session.value(`${measuredDo(read, ids, month)}\n${REGISTER}`));
      warm[read].push({ serverUs: reg.serverUs, roundTripUs: nowUs() - t0, pages: reg.pages });
    }
  }
  let prevEnd = null;
  const off = await offset(session);
  for (const read of READS) for (let i = 0; i < 5; i++) {
    const { reg, res, validity } = await coldMeasure({ psql, target, session, measured: measuredDo(read, ids, month), seen, prevEnd, off });
    cold.push({ read, pid: reg.pid, backend_start_us: reg.backendStartUs, opened_client_us: res.openedAtClientUs, connect_and_run_us: res.closedAtClientUs - res.openedAtClientUs, server_us: reg.serverUs, valid: validity.valid, why: validity.valid ? "" : validity.reason });
    prevEnd = reg.statementUs;
  }
  const med = (xs) => xs.slice().sort((a, b) => a - b)[Math.floor(xs.length / 2)];
  const warmPer = Object.fromEntries(READS.map((r) => [r, { server_med_us: med(warm[r].map((x) => x.serverUs)), round_trip_med_us: med(warm[r].map((x) => x.roundTripUs)), pages: warm[r][0].pages }]));
  const meanWarmUs = READS.reduce((s, r) => s + warmPer[r].round_trip_med_us, 0) / READS.length;
  const meanColdUs = cold.reduce((s, c) => s + c.connect_and_run_us, 0) / cold.length;
  const estimate = { warm_min: Math.round((20_000 * meanWarmUs) / 60e6), cold_min: Math.round((1_200 * meanColdUs) / 60e6) };
  const result = { note: "piloto: no cuenta ni se analiza", warm: warmPer, cold, estimate, total_min: estimate.warm_min + estimate.cold_min, overFourHours: estimate.warm_min + estimate.cold_min > 240 };
  writeFileSync(join(out, "pilot.json"), JSON.stringify(result, null, 2));
  console.log(JSON.stringify({ warm: warmPer, estimate, total_min: result.total_min, coldInvalid: cold.filter((c) => !c.valid) }, null, 2));
}

async function run({ session, psql, target, out, month, seen }) {
  const seedC = Number(arg("seed-c")), seedV = Number(arg("seed-v"));
  if (!Number.isInteger(seedC) || !Number.isInteger(seedV) || seedC === seedV) throw new Error("faltan --seed-c y --seed-v (enteros distintos, anotados en el PR antes de empezar)");
  const dry = has("dry");
  const per = dry ? 5 : 1000, perCold = dry ? 5 : 60, warmup = dry ? 2 : 20;
  const started = nowUs();
  const meta = { started: new Date().toISOString(), month, seeds: { c: seedC, v: seedV }, dry, per, perCold, warmup };
  writeFileSync(join(out, "run.json"), JSON.stringify(meta, null, 2));

  const s = await structure(session, month, out);
  if (!s.ok) {
    writeFileSync(join(out, "result.json"), JSON.stringify({ outcome: s.evaluated ? "falla" : "no evaluada", reason: s.evaluated ? "La estructura no cumple (R10, punto 1): no se mide." : s.reason, diffs: s.diffs ?? [] }, null, 2));
    console.log(`estructura: ${s.evaluated ? "falla" : "no evaluada"}; no se mide`);
    return;
  }

  const csv = join(out, "raw.csv");
  writeFileSync(csv, "block,pair,read,type,order,server_us,pages,pid,backend_start_us,statement_us,opened_client_us,offset_us,uncertainty_us,valid\n");
  let count = 0, coldValid = 0, lastProgress = null;
  const total = (2 + 3) * READS.length * (per + perCold);
  const progress = () => {
    const elapsed = (nowUs() - started) / 1e6;
    lastProgress = { at: new Date().toISOString(), measures: count, of: total, elapsed_s: Math.round(elapsed), eta_s: count ? Math.round((elapsed / count) * (total - count)) : null, cold_valid: coldValid };
    appendFileSync(join(out, "progress.log"), `${JSON.stringify(lastProgress)}\n`);
    console.log(`progreso: ${count}/${total} · ${lastProgress.elapsed_s} s · faltan ~${lastProgress.eta_s} s · frías válidas ${coldValid}`);
  };
  const guard = () => {
    if (existsSync(join(out, "STOP"))) throw new Aborted(2, "archivo STOP: aviso de Disk IO o CPU, o lo pidió una persona (anotar quién en la evidencia)");
    if (nowUs() - started > MAX_RUN_US) throw new Aborted(4, "la corrida pasa de 4 horas");
  };
  const data = { C: {}, V: {} };
  try {
    for (const [block, pairs, seed] of [["C", ["pocas", "pocasPrime"], seedC], ["V", ["pocas", "pocasPrime", "muchas"], seedV]]) {
      for (const read of READS) data[block][read] = Object.fromEntries(pairs.map((p) => [p, { warm: [], cold: [] }]));
      let off = await offset(session);
      appendFileSync(join(out, "offsets.log"), `${JSON.stringify({ block, ...off })}\n`);
      // Calentamiento, descartado.
      for (const t of shuffled(pairs.flatMap((pair) => READS.flatMap((read) => Array.from({ length: warmup }, () => ({ pair, read })))), seed + 7)) {
        const r = await session.run(`${measuredDo(t.read, pairIds(t.pair), month)}\n${REGISTER}`);
        if (r.error) throw new Aborted(1, `${r.error.code} ${r.error.message}`);
      }
      // En caliente, intercalado al azar con la semilla del bloque.
      const series = Object.fromEntries(READS.map((r) => [r, []]));
      let order = 0;
      for (const t of shuffled(pairs.flatMap((pair) => READS.flatMap((read) => Array.from({ length: per }, () => ({ pair, read })))), seed)) {
        guard();
        const r = await session.run(`${measuredDo(t.read, pairIds(t.pair), month)}\n${REGISTER}`);
        if (r.error) throw new Aborted(1, `${r.error.code} ${r.error.message}`);
        const reg = parseRegister(r.rows[r.rows.length - 1]);
        appendFileSync(csv, `${block},${t.pair},${t.read},warm,${++order},${reg.serverUs},${reg.pages},${reg.pid},${reg.backendStartUs},${reg.statementUs},,,,\n`);
        data[block][t.read][t.pair].warm.push(reg.serverUs / 1000);
        series[t.read].push(reg.serverUs);
        if (driftExceeded(series[t.read])) throw new Aborted(3, `deriva del servidor en ${t.read} (todas las parejas juntas)`);
        if (++count % 500 === 0) progress();
      }
      // En frío, por la conexión directa, un backend nuevo por medida.
      let prevEnd = null, coldOrder = 0;
      for (const t of shuffled(pairs.flatMap((pair) => READS.flatMap((read) => Array.from({ length: perCold }, () => ({ pair, read })))), seed)) {
        guard();
        if (coldOrder > 0 && coldOrder % 100 === 0) { off = await offset(session); appendFileSync(join(out, "offsets.log"), `${JSON.stringify({ block, coldOrder, ...off })}\n`); }
        const { reg, res, validity } = await coldMeasure({ psql, target, session, measured: measuredDo(t.read, pairIds(t.pair), month), seen, prevEnd, off });
        appendFileSync(csv, `${block},${t.pair},${t.read},cold,${++coldOrder},${reg.serverUs},${reg.pages},${reg.pid},${reg.backendStartUs},${reg.statementUs},${res.openedAtClientUs},${Math.round(off.offsetUs)},${off.uncertaintyUs},${validity.valid}\n`);
        if (!validity.valid) throw new Aborted(5, `backend reutilizado (condición ${validity.condition}): ${validity.reason}`);
        coldValid++;
        prevEnd = reg.statementUs;
        data[block][t.read][t.pair].cold.push(reg.serverUs / 1000);
        if (++count % 500 === 0) progress();
      }
    }
  } catch (e) {
    if (!(e instanceof Aborted)) throw e;
    progress();
    const abort = { outcome: "anulada", who: "script", criterion: e.criterion, reason: e.reason, at: new Date().toISOString(), lastProgress };
    writeFileSync(join(out, "result.json"), JSON.stringify(abort, null, 2));
    console.log(`ANULADA por el criterio ${e.criterion}: ${e.reason}. No se calcula nada más.`);
    process.exitCode = 2;
    return;
  }
  progress();
  meta.finished = new Date().toISOString();
  writeFileSync(join(out, "run.json"), JSON.stringify(meta, null, 2));
  if (dry) { writeFileSync(join(out, "result.json"), JSON.stringify({ outcome: "en seco", note: "corrida en seco de T016: sin análisis" }, null, 2)); console.log("en seco: terminada sin análisis"); return; }
  const c = Object.fromEntries(READS.map((r) => [r, { pocas: data.C[r].pocas, pocasPrime: data.C[r].pocasPrime }]));
  const v = Object.fromEntries(READS.map((r) => [r, { pocas: data.V[r].pocas, pocasPrime: data.V[r].pocasPrime, muchas: data.V[r].muchas }]));
  const report = analyze({ structureOk: true, c, v, seeds: { c: seedC, v: seedV } });
  writeFileSync(join(out, "result.json"), JSON.stringify(report, null, 2));
  console.log(`resultado: ${report.outcome} · ${report.reason}`);
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, "/").replace(/^([A-Za-z]):/, "/$1:")}` || process.argv[1]?.endsWith("measure.mjs")) {
  main().catch((e) => { console.error(e.message); process.exitCode = 1; });
}
