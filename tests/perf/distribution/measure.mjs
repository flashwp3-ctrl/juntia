// 008 · T016 · La medición de [V] 8 en juntia-dev (ADR-021 §5.4; research R10; tasks.md, Fase 4). Fuera del CI.
//
//   node tests/perf/distribution/measure.mjs --pilot --out=<dir>          T017.2: 20 medidas en caliente por lectura con
//                                                                         «pocas»; no cuenta ni se analiza
//   node tests/perf/distribution/measure.mjs --structure --out=<dir>      T018: planes internos (auto_explain) y contadores
//   node tests/perf/distribution/measure.mjs --run --seed-c=N --seed-v=M --out=<dir> [--dry]
//        T019: la estructura y, solo si cumple, el bloque C y el bloque V en caliente; con --dry, 5 medidas por celda
//        (la corrida en seco de T016, dentro de T017), sin análisis.
//
// Solo en caliente (decisión 34.25 del maestro): la medición en frío queda diferida y no ejecutada. Este script no
// tiene modo frío ni abre ninguna conexión además de la de .env.test; recuperarla es otra versión del script.
//
// Reglas (tasks.md, «Carga sobre juntia-dev», «Cuándo abortar»): una sola conexión, la de las medidas en caliente; el
// CSV crudo se escribe medida a medida y nadie lo abre mientras corre; el progreso cada 500 medidas no tiene cifras por
// pareja; un archivo STOP en <dir> aborta por el criterio 2 (aviso de Disk IO o CPU, o un fundador que lo pide).
import { appendFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { analyze, driftExceeded, READS, shuffled } from "./stats.ts";
import { DS9, pairIds } from "./ds9.mjs";
import { nowUs, openTarget, Session } from "./target.mjs";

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
/**
 * Los planes JSON de los avisos de auto_explain (O175-2). Cada «plan:» tiene que traer un JSON completo: uno que no se
 * cierra o no se puede analizar cuenta como truncado y hace fallar la estructura (nunca se ignora).
 */
export function extractPlans(notices) {
  const plans = [];
  let at = 0, marks = 0, truncated = 0;
  for (;;) {
    const mark = notices.indexOf("plan:", at);
    if (mark < 0) break;
    marks++;
    const open = notices.indexOf("{", mark);
    if (open < 0) { truncated++; break; }
    let depth = 0, end = -1, inString = false;
    for (let i = open; i < notices.length; i++) {
      const ch = notices[i];
      if (inString) { if (ch === "\\") i++; else if (ch === '"') inString = false; continue; }
      if (ch === '"') inString = true;
      else if (ch === "{") depth++;
      else if (ch === "}" && --depth === 0) { end = i; break; }
    }
    if (end < 0) { truncated++; break; }
    try { plans.push(JSON.parse(notices.slice(open, end + 1))); } catch { truncated++; }
    at = end + 1;
  }
  return { plans, marks, truncated };
}

/**
 * Filas examinadas y bucles por tabla de la distribución (precisión de la ronda 2 de GPT), los bucles de cada SubPlan y,
 * además, las filas devueltas por cada nodo sobre esas tablas (`rows`): un recorrido de la tabla entera examina las
 * mismas filas para cualquier pareja (las tres viven en la misma tabla), así que la suma de examinadas sola no basta.
 */
export function planFootprint(plans) {
  const tables = Object.fromEntries(TABLES.map((t) => [t, { examined: 0, loops: [], rows: [] }]));
  const subplans = [];
  const walk = (node) => {
    const loops = node["Actual Loops"] ?? 0;
    if (node["Parent Relationship"] === "SubPlan") subplans.push(loops);
    const rel = node["Relation Name"];
    if (rel && tables[rel]) {
      tables[rel].examined += (node["Actual Rows"] ?? 0) * loops + ((node["Rows Removed by Filter"] ?? 0) + (node["Rows Removed by Index Recheck"] ?? 0)) * loops;
      tables[rel].loops.push(loops);
      tables[rel].rows.push((node["Actual Rows"] ?? 0) * loops);
    }
    for (const child of node.Plans ?? []) walk(child);
  };
  for (const p of plans) walk(p.Plan ?? p);
  for (const t of TABLES) { tables[t].loops.sort((a, b) => a - b); tables[t].rows.sort((a, b) => a - b); }
  return { tables, subplans: subplans.sort((a, b) => a - b), statements: plans.length };
}

/**
 * La forma de cada plan interno (T018 ampliado, veredicto de GPT sobre bdbf092): la secuencia de nodos con su tipo,
 * relación, índice y relación con el padre, sin cifras. Dos celdas corresponden si ejecutan los mismos planes, en el
 * mismo orden y con la misma forma. Además, los accesos de cada plan a las tablas de la distribución (Seq Scan,
 * Index Scan, Index Only Scan, Bitmap Heap Scan), para acreditar que están acotados por índice.
 */
export function planShapes(plans) {
  const shape = (node) => [node["Node Type"], node["Relation Name"] ?? "", node["Index Name"] ?? "", node["Parent Relationship"] ?? "",
    (node.Plans ?? []).map(shape)];
  return plans.map((p) => JSON.stringify(shape(p.Plan ?? p)));
}
export function tableAccesses(plans) {
  const out = [];
  const walk = (node) => {
    if (node["Relation Name"] && TABLES.includes(node["Relation Name"])) out.push({ table: node["Relation Name"], node: node["Node Type"], index: node["Index Name"] ?? null,
      // Revalidación 2: un Index Scan o Index Only Scan sin condición de índice recorre el índice entero (no está acotado).
      unbounded: /^Index (Only )?Scan$/.test(node["Node Type"]) && !node["Index Cond"] });
    for (const child of node.Plans ?? []) walk(child);
  };
  for (const p of plans) walk(p.Plan ?? p);
  return out;
}

const COUNTERS = `select json_object_agg(relname,json_build_array(coalesce(seq_tup_read,0),coalesce(idx_tup_fetch,0),coalesce(seq_scan,0),coalesce(idx_scan,0)))
 from pg_stat_xact_user_tables where schemaname='juntia_data' and relname in (${TABLES.map((t) => `'${t}'`).join(",")});`;
/**
 * O175-1 (ii): la trampa de accesos a Yo. Dentro de una transacción que siempre termina en rollback, una política
 * restrictiva de select sobre cada una de las cuatro tablas de Yo llama a una función barata que avisa (F1_TRAP) por
 * cada fila de una distribución de Yo (owner_user_id no nulo) que la lectura llega a evaluar. Como es la condición de
 * RLS más barata, se evalúa antes que las demás; no cambia el resultado (siempre devuelve verdadero). La función y las
 * políticas no sobreviven al rollback.
 */
export const TRAP_TABLES = TABLES.filter((t) => t !== "distribution_shared_figures");
export const TRAP_SETUP = `create function juntia_private.f1_trap(p_table text,p_dist uuid,p_rev uuid) returns boolean
language plpgsql volatile security definer set search_path='' cost 0.0001 as $t$
begin
 if exists(select 1 from juntia_data.distributions d
   where d.owner_user_id is not null
   and d.id=coalesce(p_dist,(select r.distribution_id from juntia_data.distribution_revisions r where r.id=p_rev))) then
  raise notice 'F1_TRAP %',p_table;
 end if;
 return true;
end $t$;
grant execute on function juntia_private.f1_trap(text,uuid,uuid) to public;
create policy f1_trap on juntia_data.distributions as restrictive for select to public using (juntia_private.f1_trap('distributions',id,null));
create policy f1_trap on juntia_data.distribution_revisions as restrictive for select to public using (juntia_private.f1_trap('distribution_revisions',distribution_id,null));
create policy f1_trap on juntia_data.distribution_allocations as restrictive for select to public using (juntia_private.f1_trap('distribution_allocations',null,revision_id));
create policy f1_trap on juntia_data.distribution_provision_marks as restrictive for select to public using (juntia_private.f1_trap('distribution_provision_marks',null,revision_id));`;

export function trapHits(notices) {
  const hits = Object.fromEntries(TRAP_TABLES.map((t) => [t, 0]));
  for (const m of notices.matchAll(/F1_TRAP (\w+)/g)) if (m[1] in hits) hits[m[1]]++;
  return hits;
}

/** Una lectura de Yo de Ana (control positivo de la trampa: tiene que avisar). */
export function ownReadDo(ids, month) {
  return `do $m$
declare r jsonb;
begin
 perform set_config('role','authenticated',true);
 perform set_config('request.jwt.claims','{"sub":"${ids.ana}","role":"authenticated"}',true);
 r:=public.distribution_screen('me','${month}'::date);
end $m$;`;
}

// juntia-dev precarga auto_explain (shared_preload_libraries) y no deja cargarlo con load (42501): solo se fijan
// sus parámetros en la transacción.
const AUTO_EXPLAIN = `set local auto_explain.log_min_duration=0; set local auto_explain.log_analyze=on; set local auto_explain.log_buffers=on;
set local auto_explain.log_nested_statements=on; set local auto_explain.log_format='json'; set local auto_explain.log_level='notice';`;

async function structure(session, month, out) {
  const roles = JSON.parse(await session.value(`select json_object_agg(p.oid::regprocedure::text,json_build_object('definer',p.prosecdef,'owner',pg_get_userbyid(p.proowner),
  'volatile',p.provolatile,'config',p.proconfig))
 from pg_proc p where p.oid in ('juntia_private.distribution_figures(date,date,jsonb,integer)'::regprocedure,'juntia_private.distribution_effective(text,date)'::regprocedure,
  'juntia_private.distribution_executed(text,date,uuid)'::regprocedure,'public.distribution_screen(text,date)'::regprocedure,'public.distribution_history(text,text,integer)'::regprocedure,
  'juntia_private.active_partner_id()'::regprocedure,'juntia_private.active_couple_id()'::regprocedure);`));
  const fig = roles["juntia_private.distribution_figures(date,date,jsonb,integer)"];
  const partner = roles["juntia_private.active_partner_id()"];
  const couple = roles["juntia_private.active_couple_id()"];
  const five = Object.entries(roles).filter(([k]) => k !== "juntia_private.active_partner_id()" && k !== "juntia_private.active_couple_id()");
  // Huella (A1 y B1): la proyección definer de juntia_figures_reader; las otras cuatro invoker; las cinco stable con
  // search_path vacío y enable_seqscan=off; la auxiliar definer de juntia_membership, stable, solo search_path.
  const rolesOk = fig?.definer === true && fig?.owner === "juntia_figures_reader" && five.length === 5
    && five.filter(([k]) => !k.startsWith("juntia_private.distribution_figures")).every(([, v]) => v.definer === false)
    && five.every(([, v]) => v.volatile === "s" && JSON.stringify(v.config) === JSON.stringify(['search_path=""', "enable_seqscan=off"]))
    && [partner, couple].every((x) => x?.definer === true && x?.owner === "juntia_membership" && x?.volatile === "s" && JSON.stringify(x?.config) === JSON.stringify(['search_path=""']));
  const probe = await session.run(`begin;\n${AUTO_EXPLAIN}\nrollback;`);
  if (probe.error) {
    const result = { ok: false, evaluated: false, reason: `auto_explain no disponible en juntia-dev (${probe.error.code} ${probe.error.message}); el plan B de T018 no está implementado en este script: se plantea al gestor (sin auto_explain ni plan B viable, F-1 no pasa)`, roles };
    writeFileSync(join(out, "structure.json"), JSON.stringify(result, null, 2));
    return result;
  }
  const cells = {};
  for (const read of READS) for (const pair of ["pocas", "muchas"]) {
    const ids = pairIds(pair);
    const res = await session.run(`begin;\n${AUTO_EXPLAIN}\n${COUNTERS}\n${measuredDo(read, ids, month, { timed: false })}\nreset role;\n${COUNTERS}\nselect current_user||','||session_user;\nselect current_setting('enable_seqscan');\nrollback;`);
    if (res.error) {
      // Una celda que no termina (p. ej. 57014 por el statement_timeout del rol con auto_explain) no se salta: queda
      // anotada y hace fallar la estructura, sin cambiar ningún límite.
      await session.run("rollback;");
      cells[`${read}/${pair}`] = { error: res.error };
      continue;
    }
    const [before, after] = [JSON.parse(res.rows[0]), JSON.parse(res.rows[1])];
    const counters = Object.fromEntries(TABLES.map((t) => [t, (after[t] ?? [0, 0, 0, 0]).map((v, i) => v - (before[t] ?? [0, 0, 0, 0])[i])]));
    const { plans, marks, truncated } = extractPlans(res.notices);
    // O175-1 (ii), en otra transacción: la trampa de accesos a Yo, sin auto_explain.
    const trap = await session.run(`begin;\n${TRAP_SETUP}\n${measuredDo(read, ids, month, { timed: false })}\nrollback;`);
    if (trap.error) throw new Error(`trampa ${read}/${pair}: ${trap.error.code} ${trap.error.message}`);
    cells[`${read}/${pair}`] = { footprint: planFootprint(plans), counters, marks, truncated, trap: trapHits(trap.notices), outerUser: "authenticated (set_config role dentro del do)",
      shapes: planShapes(plans), accesses: tableAccesses(plans), seqscanAfter: res.rows[3], plans };
    writeFileSync(join(out, `plans-${read}-${pair}.json`), JSON.stringify(plans, null, 2));
  }
  const diffs = [];
  for (const read of READS) {
    const a = cells[`${read}/pocas`], b = cells[`${read}/muchas`];
    if (a.error || b.error) {
      for (const [name, c] of [["pocas", a], ["muchas", b]]) if (c.error) diffs.push(`${read}/${name}: no terminó (${c.error.code} ${c.error.message})`);
      continue;
    }
    for (const t of TABLES) {
      if (JSON.stringify(a.footprint.tables[t].rows) !== JSON.stringify(b.footprint.tables[t].rows)) diffs.push(`${read} ${t}: filas devueltas por nodo distintas (${a.footprint.tables[t].rows.reduce((x, y) => x + y, 0)} ≠ ${b.footprint.tables[t].rows.reduce((x, y) => x + y, 0)})`);
      if (a.footprint.tables[t].examined !== b.footprint.tables[t].examined) diffs.push(`${read} ${t}: filas examinadas ${a.footprint.tables[t].examined} ≠ ${b.footprint.tables[t].examined}`);
      if (JSON.stringify(a.footprint.tables[t].loops) !== JSON.stringify(b.footprint.tables[t].loops)) diffs.push(`${read} ${t}: bucles distintos`);
      if (JSON.stringify(a.counters[t]) !== JSON.stringify(b.counters[t])) diffs.push(`${read} ${t}: contadores ${JSON.stringify(a.counters[t])} ≠ ${JSON.stringify(b.counters[t])}`);
    }
    if (JSON.stringify(a.footprint.subplans) !== JSON.stringify(b.footprint.subplans)) diffs.push(`${read}: bucles de SubPlan distintos`);
    if (a.footprint.statements === 0) diffs.push(`${read}: auto_explain no devolvió planes`);
    // O175-2: completitud de los planes internos.
    for (const [name, c] of [["pocas", a], ["muchas", b]]) {
      if (c.truncated > 0) diffs.push(`${read}/${name}: ${c.truncated} aviso(s) de auto_explain truncado(s) o ilegible(s)`);
      if (c.marks !== c.footprint.statements) diffs.push(`${read}/${name}: ${c.marks} avisos de plan y ${c.footprint.statements} planes`);
      // O175-1 (ii): ningún acceso a filas de Yo, en planes, contadores y trampa.
      for (const t of TRAP_TABLES) if (c.trap[t] > 0) diffs.push(`${read}/${name}: la trampa vio ${c.trap[t]} fila(s) de Yo en ${t}`);
    }
    if (a.footprint.statements !== b.footprint.statements) diffs.push(`${read}: ${a.footprint.statements} planes en pocas y ${b.footprint.statements} en muchas`);
    // Correspondencia de planes internos: los mismos, en el mismo orden y con la misma forma.
    else {
      const k = a.shapes.findIndex((sh, i) => sh !== b.shapes[i]);
      if (k >= 0) diffs.push(`${read}: el plan interno ${k + 1} tiene otra forma en muchas`);
    }
    for (const [name, c] of [["pocas", a], ["muchas", b]]) {
      // Accesos acotados (B1): ningún Seq Scan sobre las tablas de la distribución.
      const seq = c.accesses.filter((x) => x.node === "Seq Scan");
      const full = c.accesses.filter((x) => x.unbounded);
      if (full.length) diffs.push(`${read}/${name}: ${full.length} recorrido(s) de índice sin condición de índice sobre ${[...new Set(full.map((x) => x.table + " (" + x.index + ")"))].join(", ")}`);
      if (seq.length) diffs.push(`${read}/${name}: ${seq.length} Seq Scan sobre ${[...new Set(seq.map((x) => x.table))].join(", ")}`);
      // El atributo de la función no se filtra a la sesión.
      if (c.seqscanAfter !== "on") diffs.push(`${read}/${name}: enable_seqscan quedó en ${c.seqscanAfter} después de la lectura`);
    }
  }
  // Control positivo de la trampa: una lectura de Yo de Ana tiene que avisar; si no, la trampa no prueba nada.
  const own = await session.run(`begin;\n${TRAP_SETUP}\n${ownReadDo(pairIds("muchas"), month)}\nrollback;`);
  if (own.error) throw new Error(`control de la trampa: ${own.error.code} ${own.error.message}`);
  const trapControl = trapHits(own.notices);
  // Las cuatro tablas vigiladas, cada una con su control positivo.
  for (const t of TRAP_TABLES) if (!(trapControl[t] > 0)) diffs.push(`la trampa no avisa en ${t} en la lectura de Yo de Ana: ${JSON.stringify(trapControl)}`);
  const result = { ok: rolesOk && diffs.length === 0, evaluated: true, rolesOk, roles, diffs, trapControl,
    summary: Object.fromEntries(Object.entries(cells).map(([k, v]) => [k, v.error ? { error: v.error } : { footprint: { ...v.footprint }, counters: v.counters, marks: v.marks, truncated: v.truncated, trap: v.trap, outerUser: v.outerUser,
      accessesByNode: v.accesses.reduce((m, x) => { const key = `${x.table} · ${x.node}${x.index ? ` · ${x.index}` : ""}`; m[key] = (m[key] ?? 0) + 1; return m; }, {}),
      seqscanAfter: v.seqscanAfter }])) };
  writeFileSync(join(out, "structure.json"), JSON.stringify(result, null, 2));
  return result;
}

// ---------------------------------------------------------------------------------------------------------------------
// Las medidas
// ---------------------------------------------------------------------------------------------------------------------
class Aborted extends Error { constructor(criterion, reason) { super(`criterio ${criterion}: ${reason}`); this.criterion = criterion; this.reason = reason; } }

async function main() {
  const out = arg("out");
  if (!out) throw new Error("falta --out=<carpeta de evidencia>");
  mkdirSync(out, { recursive: true });
  const { target, psql, release } = openTarget(process.cwd(), { command: "measure-ds9" });
  const session = new Session(psql, target.dbUrl);
  try {
    const month = await session.value("select juntia_private.month_bogota(clock_timestamp())::text;");
    if (has("structure")) { const s = await structure(session, month, out); console.log(JSON.stringify({ ok: s.ok, evaluated: s.evaluated, diffs: s.diffs, reason: s.reason }, null, 2)); return; }
    if (has("pilot")) return await pilot({ session, out, month });
    if (has("run")) return await run({ session, out, month });
    throw new Error("falta el modo: --pilot, --structure o --run");
  } finally {
    await session.close();
    release();
  }
}

async function pilot({ session, out, month }) {
  const ids = pairIds("pocas");
  const warm = {};
  for (const read of READS) {
    warm[read] = [];
    for (let i = 0; i < 20; i++) {
      const t0 = nowUs();
      const reg = parseRegister(await session.value(`${measuredDo(read, ids, month)}\n${REGISTER}`));
      warm[read].push({ serverUs: reg.serverUs, roundTripUs: nowUs() - t0, pages: reg.pages });
    }
  }
  const med = (xs) => xs.slice().sort((a, b) => a - b)[Math.floor(xs.length / 2)];
  const warmPer = Object.fromEntries(READS.map((r) => [r, { server_med_us: med(warm[r].map((x) => x.serverUs)), round_trip_med_us: med(warm[r].map((x) => x.roundTripUs)), pages: warm[r][0].pages }]));
  const meanWarmUs = READS.reduce((s, r) => s + warmPer[r].round_trip_med_us, 0) / READS.length;
  const total_min = Math.round((20_400 * meanWarmUs) / 60e6);
  const result = { note: "piloto: no cuenta ni se analiza; solo en caliente (34.25)", warm: warmPer, total_min, overFourHours: total_min > 240 };
  writeFileSync(join(out, "pilot.json"), JSON.stringify(result, null, 2));
  console.log(JSON.stringify({ warm: warmPer, total_min, overFourHours: result.overFourHours }, null, 2));
}

async function run({ session, out, month }) {
  const seedC = Number(arg("seed-c")), seedV = Number(arg("seed-v"));
  if (!Number.isInteger(seedC) || !Number.isInteger(seedV) || seedC === seedV) throw new Error("faltan --seed-c y --seed-v (enteros distintos, anotados en el PR antes de empezar)");
  const dry = has("dry");
  const per = dry ? 5 : 1000, warmup = dry ? 2 : 20;
  const started = nowUs();
  const meta = { started: new Date().toISOString(), month, seeds: { c: seedC, v: seedV }, dry, per, warmup, cold: "diferida y no ejecutada (decisión 34.25)" };
  writeFileSync(join(out, "run.json"), JSON.stringify(meta, null, 2));

  const s = await structure(session, month, out);
  if (!s.ok) {
    writeFileSync(join(out, "result.json"), JSON.stringify({ outcome: s.evaluated ? "falla" : "no evaluada", reason: s.evaluated ? "La estructura no cumple (R10, punto 1): no se mide." : s.reason, diffs: s.diffs ?? [] }, null, 2));
    console.log(`estructura: ${s.evaluated ? "falla" : "no evaluada"}; no se mide`);
    return;
  }

  const csv = join(out, "raw.csv");
  writeFileSync(csv, "block,pair,read,order,server_us,pages,pid,backend_start_us,statement_us\n");
  let count = 0, lastProgress = null;
  const total = (2 + 3) * READS.length * per;
  const progress = () => {
    const elapsed = (nowUs() - started) / 1e6;
    lastProgress = { at: new Date().toISOString(), measures: count, of: total, elapsed_s: Math.round(elapsed), eta_s: count ? Math.round((elapsed / count) * (total - count)) : null };
    appendFileSync(join(out, "progress.log"), `${JSON.stringify(lastProgress)}\n`);
    console.log(`progreso: ${count}/${total} · ${lastProgress.elapsed_s} s · faltan ~${lastProgress.eta_s} s`);
  };
  const guard = () => {
    if (existsSync(join(out, "STOP"))) throw new Aborted(2, "archivo STOP: aviso de Disk IO o CPU, o lo pidió una persona (anotar quién en la evidencia)");
    if (nowUs() - started > MAX_RUN_US) throw new Aborted(4, "la corrida pasa de 4 horas");
  };
  const data = { C: {}, V: {} };
  try {
    for (const [block, pairs, seed] of [["C", ["pocas", "pocasPrime"], seedC], ["V", ["pocas", "pocasPrime", "muchas"], seedV]]) {
      for (const read of READS) data[block][read] = Object.fromEntries(pairs.map((p) => [p, []]));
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
        appendFileSync(csv, `${block},${t.pair},${t.read},${++order},${reg.serverUs},${reg.pages},${reg.pid},${reg.backendStartUs},${reg.statementUs}\n`);
        data[block][t.read][t.pair].push(reg.serverUs / 1000);
        series[t.read].push(reg.serverUs);
        if (driftExceeded(series[t.read])) throw new Aborted(3, `deriva del servidor en ${t.read} (todas las parejas juntas)`);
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

if (process.argv[1] && (import.meta.url === `file://${process.argv[1].replace(/\\/g, "/").replace(/^([A-Za-z]):/, "/$1:")}` || process.argv[1]?.endsWith("measure.mjs"))) {
  main().catch((e) => { console.error(e.message); process.exitCode = 1; });
}
