// 008 · T016 · La medición de [V] 8 en juntia-dev (ADR-021 §5.4; research R10; tasks.md, Fase 4). Fuera del CI.
//
//   node tests/perf/distribution/measure.mjs --pilot --out=<dir>          T017.2: 20 medidas en caliente por lectura con
//                                                                         «pocas»; no cuenta ni se analiza
//   node tests/perf/distribution/measure.mjs --structure --out=<dir>      T018: planes internos (auto_explain) y contadores
//   node tests/perf/distribution/measure.mjs --fingerprint --out=<dir>    T022: la huella de lo medido (fingerprint.json)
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
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { analyze, driftExceeded, READS, shuffled } from "./stats.ts";
import { DISTRIBUTION_TABLES, DS9, PAIRS, pairCountSql, pairIds, STATS_TABLES, statisticsSql } from "./ds9.mjs";
import { nowUs, openTarget, Session } from "./target.mjs";

const MAX_RUN_US = 4 * 3600 * 1e6;
const TABLES = DISTRIBUTION_TABLES;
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

// ---------------------------------------------------------------------------------------------------------------------
// Criterio revisado de T018 (opción 3; veredicto de GPT sobre caf3e5b, D7.1–D7.5; ratificado por los fundadores el 10 de
// diciembre de 2026). Es una decisión POSTERIOR a las fallas de falla-1, revalidacion-1, revalidacion-2 y revalidacion-3,
// que siguen siendo FAIL. Todo lo de antes se exige igual (D7.1); la única variación admitida está en
// distribution_shared_figures y solo si la explica la ejecución de las sondas acotadas de la proyección (D7.2) y el
// InitPlan perezoso de la política del lector con sus llamadas auxiliares, conciliado con ecuaciones exactas (D7.3).
// ---------------------------------------------------------------------------------------------------------------------
export const FIGURES = "distribution_shared_figures";
// Las sentencias auxiliares de la política del lector: el cuerpo de active_partner_id() y el de current_uid() (que, con
// auto_explain.log_verbose, es un Result sin texto cuya salida lee request.jwt.claim.sub).
const PARTNER_BODY = /select b\.user_id from juntia_data\.group_members a/;
const UID_BODY = /request\.jwt\.claim\.sub/;
// current_uid() que ejecuta cada llamada a active_partner_id(): constante de la función, comprobada por la ecuación de
// conciliación en cada celda (si no fuera 2, la ecuación no cuadraría en cuanto el InitPlan se ejecute más veces).
export const UID_PER_PARTNER = 2;

export function helperKind(p) {
  const text = (p["Query Text"] ?? "").trim();
  if (PARTNER_BODY.test(text)) return "partner";
  const plan = p.Plan ?? {};
  if (!text && plan["Node Type"] === "Result" && !(plan.Plans ?? []).length && UID_BODY.test(JSON.stringify(plan.Output ?? ""))) return "uid";
  return null;
}

/** Los InitPlan de la política del lector (D7.3): cuántos se ejecutaron y si alguno aparece fuera de la cifra. */
export function readerInitPlans(plans) {
  const r = { partnerRun: 0, partnerIdle: 0, uidRun: 0, uidIdle: 0, outsideFigures: 0 };
  for (const p of plans) {
    let figures = false;
    const found = [];
    const walk = (n) => {
      if (n["Relation Name"] === FIGURES) figures = true;
      if (n["Parent Relationship"] === "InitPlan") {
        const o = JSON.stringify(n.Output ?? "");
        if (/active_partner_id\(\)/.test(o)) found.push(["partner", n["Actual Loops"] > 0]);
        else if (/current_uid\(\)/.test(o)) found.push(["uid", n["Actual Loops"] > 0]);
      }
      for (const c of n.Plans ?? []) walk(c);
    };
    walk(p.Plan ?? p);
    for (const [k, run] of found) {
      if (k === "partner" && !figures) r.outsideFigures++;
      r[`${k}${run ? "Run" : "Idle"}`]++;
    }
  }
  return r;
}

export function normalizeCond(c) {
  return (c ?? "").replace(/'[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'::uuid/g, "?").replace(/\$\d+/g, "?")
    .replace(/\(\?\)/g, "?").replace(/InitPlan \d+/g, "InitPlan ?").replace(/\b\d+\b/g, "?");
}
const examinedOf = (n) => ((n["Actual Rows"] ?? 0) + (n["Rows Removed by Filter"] ?? 0) + (n["Rows Removed by Index Recheck"] ?? 0)) * (n["Actual Loops"] ?? 0);

// Versión del criterio: la misma en T018 y en el preflight de T019.
export const CRITERION_VERSION = "D7 con la decisión 34.26 (validación por celda, bloqueantes sin árbol, diagnóstico de forma, número y D7.3)";
// Las relaciones que pueden aparecer en los planes de L1 a L4 (inventario de la revalidación 5): una relación fuera de esta
// lista bloquea aunque la forma de los planes difiera (34.26 no autoriza relaciones inesperadas).
export const ALLOWED_RELATIONS = [...TABLES, "group_members", "groups", "profiles", "transactions", "transaction_allocations", "savings_goals",
  "goal_ledger_entries", "goal_usage_allocations", "recurring_rules", "recurring_occurrences", "recurring_occurrence_links"];
// La sentencia del propio instrumento que lee los contadores (pg_stat_xact_user_tables): la única que lee el catálogo.
const COUNTERS_BODY = /from pg_stat_xact_user_tables/;
export const isInstrument = (p) => COUNTERS_BODY.test(p["Query Text"] ?? "");
const normalizeText = (t) => normalizeCond((t ?? "").replace(/\s+/g, " ").trim());
const condOf = (n) => (n["Node Type"] === "Bitmap Heap Scan" ? n["Recheck Cond"] : n["Index Cond"]) ?? "";
const rowsOf = (n) => (n["Actual Rows"] ?? 0) * (n["Actual Loops"] ?? 0);
const blocksOf = (n) => (n["Shared Hit Blocks"] ?? 0) + (n["Shared Read Blocks"] ?? 0);

/**
 * Las sondas de una fila (D7.2, clase i): existencia y resolución de la vigente, del ajuste o de la retirada de un mes.
 * Index Scan o Index Only Scan con kind y mes en la condición de índice; a lo sumo una fila examinada por bucle. El
 * resto de los accesos a la cifra (clase ii: las personas, los cambios de cifra de un límite, las filas de una revisión)
 * puede devolver varias filas, con su condición de índice y sus límites.
 */
export const isProbe = (n) => n["Node Type"] !== "Bitmap Heap Scan" && /kind = '/.test(condOf(n)) && /month (=|<|<=) /.test(condOf(n));

/** Los nodos que leen una relación, con el texto de su sentencia (para el recálculo, v_ch.seq). */
export function relationNodes(plans) {
  const out = [];
  plans.forEach((p, i) => {
    const text = p["Query Text"] ?? "";
    const walk = (n) => { if (n["Relation Name"]) out.push({ node: n, plan: i + 1, recalc: /v_ch\.seq/.test(text), instrument: isInstrument(p) }); for (const c of n.Plans ?? []) walk(c); };
    walk(p.Plan ?? p);
  });
  return out;
}

/** Resumen de los accesos a la cifra, sin depender del árbol: sondas (clase i) y el resto (clase ii). */
export function figuresSummary(plans) {
  const r = { probeNodes: 0, probeLoops: 0, probeExamined: 0, probes: {}, otherNodes: 0, otherExamined: 0, otherRows: 0 };
  for (const { node } of relationNodes(plans)) {
    if (node["Relation Name"] !== FIGURES) continue;
    if (isProbe(node)) {
      r.probeNodes++; r.probeLoops += node["Actual Loops"] ?? 0; r.probeExamined += examinedOf(node);
      const k = normalizeCond(condOf(node));
      r.probes[k] = (r.probes[k] ?? 0) + (node["Actual Loops"] ?? 0);
    } else { r.otherNodes++; r.otherExamined += examinedOf(node); r.otherRows += rowsOf(node); }
  }
  return r;
}

/** Los accesos a una tabla, como multiconjunto ordenado de firmas (índice, condición normalizada, bucles, filas, examinadas). */
export function accessSignatures(plans, table) {
  return relationNodes(plans).filter((x) => x.node["Relation Name"] === table)
    .map(({ node: n }) => [n["Index Name"] ?? "", normalizeCond(condOf(n)), n["Actual Loops"] ?? 0, rowsOf(n), examinedOf(n)].join(" | ")).sort();
}

/**
 * (a) Validación individual de una celda y de TODOS sus planes. Se ejecuta íntegra siempre, difieran o no la forma, los
 * nodos o el número de sentencias entre las parejas. La completitud de la captura dentro de la celda bloquea aquí.
 */
export function validateCell(where, c) {
  const diffs = [];
  if (c.error) return [`${where}: no terminó (${c.error.code} ${c.error.message})`];
  if (!c.plans.length) diffs.push(`${where}: auto_explain no devolvió planes`);
  if (c.truncated > 0) diffs.push(`${where}: ${c.truncated} aviso(s) de auto_explain truncado(s) o ilegible(s)`);
  if (c.marks !== c.plans.length) diffs.push(`${where}: ${c.marks} avisos de plan y ${c.plans.length} planes`);
  for (const t of TRAP_TABLES) if (c.trap[t] > 0) diffs.push(`${where}: la trampa vio ${c.trap[t]} fila(s) de Yo en ${t}`);
  if (c.seqscanAfter !== "on") diffs.push(`${where}: enable_seqscan quedó en ${c.seqscanAfter} después de la lectura`);
  const acc = tableAccesses(c.plans);
  const seq = acc.filter((x) => x.node === "Seq Scan");
  const full = acc.filter((x) => x.unbounded);
  if (full.length) diffs.push(`${where}: ${full.length} recorrido(s) de índice sin condición de índice sobre ${[...new Set(full.map((x) => x.table + " (" + x.index + ")"))].join(", ")}`);
  if (seq.length) diffs.push(`${where}: ${seq.length} Seq Scan sobre ${[...new Set(seq.map((x) => x.table))].join(", ")}`);
  const fc = c.counters[FIGURES] ?? [0, 0, 0, 0];
  if (fc[0] || fc[2]) diffs.push(`${where} ${FIGURES}: recorrido secuencial en los contadores (${JSON.stringify(fc)})`);
  const ri = readerInitPlans(c.plans);
  if (ri.outsideFigures) diffs.push(`${where}: ${ri.outsideFigures} InitPlan(s) de active_partner_id fuera de una sentencia sobre la cifra`);
  for (const x of relationNodes(c.plans)) {
    const rel = x.node["Relation Name"];
    if (x.instrument) continue;
    if (!ALLOWED_RELATIONS.includes(rel) || (x.node.Schema && x.node.Schema !== "juntia_data")) diffs.push(`${where}: plan ${x.plan} lee una relación inesperada (${x.node.Schema ?? "?"}.${rel})`);
    else if (rel === FIGURES) checkFiguresAccess(`${where}: plan ${x.plan}, ${FIGURES}`, x, diffs);
  }
  return diffs;
}

/**
 * Las condiciones de cada acceso a la cifra, uno por uno, aunque las dos parejas den lo mismo (F175-26-2): por índice,
 * fijado por una persona o una revisión, con los límites de secuencia del recálculo, a lo sumo una fila por bucle en una
 * sonda (clase i) y bajando por el índice en cada bucle. Limitación: Actual Rows, Actual Loops y los bloques son los que
 * informa el ejecutor (Actual Rows es un promedio por bucle redondeado); no son una garantía física absoluta.
 */
function checkFiguresAccess(w, { node, recalc }, diffs) {
  const cond = condOf(node);
  const loops = node["Actual Loops"] ?? 0;
  if (!["Index Scan", "Index Only Scan", "Bitmap Heap Scan"].includes(node["Node Type"])) diffs.push(`${w}: acceso ${node["Node Type"]}`);
  if (!/(user_id|revision_id) = /.test(cond)) diffs.push(`${w}: la condición de índice no fija user_id ni revision_id (${cond || "sin condición"})`);
  const fixed = /kind = '(adjustment|adjustment_cleared)'/.test(cond) || (/kind = 'standing'/.test(cond) && /month = /.test(cond));
  if (recalc && fixed && !/seq <=? /.test(cond)) diffs.push(`${w}: la sonda del recálculo perdió su límite de secuencia (${cond})`);
  if (isProbe(node) && examinedOf(node) > loops) diffs.push(`${w}: una sonda examina ${examinedOf(node)} filas en ${loops} bucles, más de una por bucle (${cond})`);
  if (node["Node Type"] !== "Bitmap Heap Scan" && loops > 0 && blocksOf(node) < loops)
    diffs.push(`${w}: ${loops} bucles y ${blocksOf(node)} bloques: alguna sonda no bajó por el índice (${cond})`);
}

/**
 * Compara dos celdas (pocas y muchas) de una lectura (decisión 34.26). Cada celda: { plans, counters, marks, truncated,
 * trap, seqscanAfter, outputs? } o { error }. Tres capas, que se ejecutan todas, sin retornos anticipados:
 * (a) validateCell de cada celda, con todos sus planes;
 * (b) comparaciones bloqueantes entre las parejas, sin depender de árboles idénticos: contadores de las cinco tablas
 *     (idx_scan igual en la cifra), los mismos accesos a las cuatro tablas de Yo, las mismas sondas con los mismos
 *     bucles, las mismas filas en los accesos de la clase ii, las mismas sentencias (ninguna desconocida), L3 sin
 *     variación en la cifra y los resultados públicos (siempre);
 * (c) diagnóstico de 34.26, que se captura, compara y guarda sin bloquear: la forma de los planes internos, el número de
 *     planes anidados y las ecuaciones de conciliación de D7.3 (con la comparación nodo a nodo cuando los árboles
 *     coinciden).
 * Devuelve { diffs (bloquea), diagnostics, detail }.
 */
export function compareCells(read, a, b) {
  const diagnostics = [];
  const detail = { figuresVariation: [], reconciliation: null, probes: null };
  // (a)
  const diffs = [...validateCell(`${read}/pocas`, a), ...validateCell(`${read}/muchas`, b)];
  if (a.error || b.error) return { diffs, diagnostics, detail };
  // (b) Contadores: iguales en las cuatro tablas de Yo; en la cifra, el mismo idx_scan (criterio operativo: no se afirma
  // que equivalga al número lógico de sondas con cualquier estrategia) y solo puede variar idx_tup_fetch.
  for (const t of TABLES) {
    const [x, y] = [a.counters[t] ?? [0, 0, 0, 0], b.counters[t] ?? [0, 0, 0, 0]];
    if (t !== FIGURES) { if (JSON.stringify(x) !== JSON.stringify(y)) diffs.push(`${read} ${t}: contadores ${JSON.stringify(x)} ≠ ${JSON.stringify(y)}`); continue; }
    if (x[3] !== y[3]) diffs.push(`${read} ${t}: ${x[3]} sondas (idx_scan) en pocas y ${y[3]} en muchas`);
    if (x[1] !== y[1]) detail.figuresVariation.push({ counter: "idx_tup_fetch", pocas: x[1], muchas: y[1] });
  }
  // Los mismos accesos a las cuatro tablas de Yo (filas, examinadas, bucles), como multiconjunto, sin depender del árbol.
  for (const t of TRAP_TABLES) {
    const [x, y] = [accessSignatures(a.plans, t), accessSignatures(b.plans, t)];
    if (JSON.stringify(x) !== JSON.stringify(y)) diffs.push(`${read} ${t}: accesos distintos en los planes (${x.length} en pocas, ${y.length} en muchas)`);
  }
  // La cifra: cada condición de sonda, con los mismos bucles (ninguna sonda se evalúa solo a veces); la clase ii, las
  // mismas filas devueltas y examinadas.
  const [pa, pb] = [figuresSummary(a.plans), figuresSummary(b.plans)];
  detail.probes = { pocas: pa, muchas: pb };
  for (const k of new Set([...Object.keys(pa.probes), ...Object.keys(pb.probes)]))
    if ((pa.probes[k] ?? 0) !== (pb.probes[k] ?? 0)) diffs.push(`${read}: la sonda ${k} hace ${pa.probes[k] ?? 0} bucles en pocas y ${pb.probes[k] ?? 0} en muchas`);
  if (pa.probeLoops !== pb.probeLoops) diffs.push(`${read}: ${pa.probeLoops} sondas acotadas en pocas y ${pb.probeLoops} en muchas`);
  if (pa.otherExamined !== pb.otherExamined || pa.otherRows !== pb.otherRows)
    diffs.push(`${read}: lecturas de la cifra que no son sondas de una fila: ${pa.otherRows}/${pa.otherExamined} filas devueltas/examinadas en pocas y ${pb.otherRows}/${pb.otherExamined} en muchas`);
  if (pa.probeExamined !== pb.probeExamined) detail.figuresVariation.push({ probesExamined: [pa.probeExamined, pb.probeExamined] });
  // Ninguna sentencia desconocida: las mismas sentencias no auxiliares (por su texto normalizado) en las dos parejas; el
  // número de veces que corre cada una es diagnóstico (34.26).
  const texts = (c) => new Set(c.plans.filter((p) => !helperKind(p)).map((p) => normalizeText(p["Query Text"])));
  const [ta, tb] = [texts(a), texts(b)];
  const only = [...[...ta].filter((t) => !tb.has(t)).map((t) => `pocas: ${t.slice(0, 80)}`), ...[...tb].filter((t) => !ta.has(t)).map((t) => `muchas: ${t.slice(0, 80)}`)];
  if (only.length) diffs.push(`${read}: ${only.length} sentencia(s) que solo corren en una pareja (${only.join("; ")})`);
  // D7.1: L3 sin ninguna variación en la cifra (su número de planes es diagnóstico, 34.26).
  if (read === "L3" && detail.figuresVariation.length) diffs.push(`L3: ${detail.figuresVariation.length} variación(es) en la cifra; L3 tiene que ser idéntica`);
  // D7.4: resultados públicos equivalentes, siempre.
  if (a.outputs !== b.outputs) diffs.push(`${read}: los resultados públicos normalizados difieren entre pocas y muchas`);
  // (c)
  structuralDiagnostics(read, a, b, diagnostics, detail);
  return { diffs, diagnostics, detail };
}

/** (c) Diagnóstico de 34.26 (no bloquea): forma y número de planes internos, conciliación de D7.3 y comparación nodo a nodo. */
function structuralDiagnostics(read, a, b, out, detail) {
  const main = (c) => c.plans.filter((p) => !helperKind(p));
  const [ma, mb] = [main(a), main(b)];
  const count = (c, k) => c.plans.filter((p) => helperKind(p) === k).length;
  const [ia, ib] = [readerInitPlans(a.plans), readerInitPlans(b.plans)];
  const rec = { pocas: { partner: count(a, "partner"), uid: count(a, "uid"), ...ia, other: ma.length }, muchas: { partner: count(b, "partner"), uid: count(b, "uid"), ...ib, other: mb.length } };
  detail.reconciliation = rec;
  const d = (k) => rec.muchas[k] - rec.pocas[k];
  if (d("partner") !== d("partnerRun")) out.push(`${read}: llamadas a active_partner_id no atribuidas al InitPlan del lector (Δ ${d("partner")} frente a Δ ${d("partnerRun")} ejecuciones)`);
  if (d("uidRun") !== d("partnerRun")) out.push(`${read}: InitPlan de current_uid no conciliado (Δ ${d("uidRun")} frente a Δ ${d("partnerRun")})`);
  if (d("uid") !== d("uidRun") + UID_PER_PARTNER * d("partner")) out.push(`${read}: llamadas a current_uid no atribuidas (Δ ${d("uid")} ≠ Δ ${d("uidRun")} + ${UID_PER_PARTNER}·Δ ${d("partner")})`);
  if (a.plans.length !== b.plans.length) out.push(`${read}: ${a.plans.length} planes anidados en pocas y ${b.plans.length} en muchas`);
  if (ma.length !== mb.length) { out.push(`${read}: ${ma.length} planes no auxiliares en pocas y ${mb.length} en muchas`); return; }
  const sa = planShapes(ma), sb = planShapes(mb);
  const k = sa.findIndex((s, i) => s !== sb[i]);
  if (k >= 0) { out.push(`${read}: el plan interno no auxiliar ${k + 1} tiene otra forma en muchas`); return; }
  for (let i = 0; i < ma.length; i++) {
    const walk = (x, y, path) => {
      const rel = x["Relation Name"];
      const reader = x["Parent Relationship"] === "InitPlan" && /(active_partner_id|current_uid)\(\)/.test(JSON.stringify(x.Output ?? ""));
      const sub = ["SubPlan", "InitPlan"].includes(x["Parent Relationship"]);
      if (!reader && (rel && TABLES.includes(rel) || sub) && (x["Actual Loops"] ?? 0) !== (y["Actual Loops"] ?? 0))
        out.push(`${read}: plan ${i + 1}, nodo ${path}: bucles ${x["Actual Loops"]} ≠ ${y["Actual Loops"]}`);
      if (rel && TABLES.includes(rel) && (x["Actual Rows"] !== y["Actual Rows"] || examinedOf(x) !== examinedOf(y)) && !(rel === FIGURES && isProbe(x)))
        out.push(`${read}: plan ${i + 1}, ${rel}: filas ${x["Actual Rows"]}/${examinedOf(x)} ≠ ${y["Actual Rows"]}/${examinedOf(y)}`);
      if (rel === FIGURES && normalizeCond(condOf(x)) !== normalizeCond(condOf(y))) out.push(`${read}: plan ${i + 1}, ${FIGURES}: condición de índice distinta entre pocas y muchas`);
      const [cx, cy] = [x.Plans ?? [], y.Plans ?? []];
      for (let j = 0; j < cx.length; j++) walk(cx[j], cy[j], `${path}.${j + 1}`);
    };
    walk(ma[i].Plan ?? ma[i], mb[i].Plan ?? mb[i], "1");
  }
}

/** D7.4: los resultados públicos, sin identidades, identificadores, instantes ni cursores que necesariamente difieren. */
export function normalizePublic(value, ids) {
  const named = new Map([[ids.ana, "<ana>"], [ids.bruno, "<bruno>"], [ids.group, "<pareja>"], [ids.goal, "<meta>"]]);
  const seen = new Map();
  const count = { id: 0, t: 0, c: 0 };
  const token = (kind, x) => { const key = `${kind}:${x}`; if (!seen.has(key)) seen.set(key, `<${kind}${++count[kind]}>`); return seen.get(key); };
  return JSON.stringify(value, (key, x) => {
    if (typeof x !== "string") return x;
    if (named.has(x)) return named.get(x);
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x)) return token("id", x);
    if (/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d/.test(x)) return token("t", x);
    if (/^(newest|oldest|next_cursor|cursor)$/.test(key)) return token("c", x);
    return x;
  });
}

/** D7.4: la misma lectura que measuredDo, guardando cada respuesta (todas las páginas) en una tabla temporal. */
export function outputDo(read, ids, month) {
  const body = readBody(read, ids, month).replace(/n:=n\+1;|n:=1;/g, (m) => `${m} insert into f1_out(r) values(r);`);
  return `create temp table f1_out(n serial,r jsonb) on commit drop;
grant insert,select on f1_out to authenticated; grant usage on sequence f1_out_n_seq to authenticated;
do $m$
declare r jsonb; b jsonb; c text; n integer:=0;
begin
 perform set_config('role','authenticated',true);
 perform set_config('request.jwt.claims','{"sub":"${ids.bruno}","role":"authenticated"}',true);
 ${body}
end $m$;
reset role;
select coalesce(json_agg(r order by n),'[]')::text from f1_out;`;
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
set local auto_explain.log_nested_statements=on; set local auto_explain.log_verbose=on; set local auto_explain.log_format='json'; set local auto_explain.log_level='notice';`;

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
    // D7.4, en otra transacción: los resultados públicos de la misma lectura, todas las páginas.
    const pub = await session.run(`begin;\n${outputDo(read, ids, month)}\nrollback;`);
    if (pub.error) throw new Error(`resultados ${read}/${pair}: ${pub.error.code} ${pub.error.message}`);
    const raw = JSON.parse(pub.rows[pub.rows.length - 1]);
    writeFileSync(join(out, `outputs-${read}-${pair}.json`), JSON.stringify(raw, null, 1));
    cells[`${read}/${pair}`] = { footprint: planFootprint(plans), counters, marks, truncated, trap: trapHits(trap.notices), outerUser: "authenticated (set_config role dentro del do)",
      accesses: tableAccesses(plans), seqscanAfter: res.rows[3], plans, outputs: normalizePublic(raw, ids) };
    writeFileSync(join(out, `plans-${read}-${pair}.json`), JSON.stringify(plans, null, 2));
  }
  const diffs = [];
  const diagnostics = [];
  const details = {};
  for (const read of READS) {
    const r = compareCells(read, cells[`${read}/pocas`], cells[`${read}/muchas`]);
    diffs.push(...r.diffs);
    diagnostics.push(...r.diagnostics);
    details[read] = r.detail;
  }
  // Control positivo de la trampa: una lectura de Yo de Ana tiene que avisar; si no, la trampa no prueba nada.
  const own = await session.run(`begin;\n${TRAP_SETUP}\n${ownReadDo(pairIds("muchas"), month)}\nrollback;`);
  if (own.error) throw new Error(`control de la trampa: ${own.error.code} ${own.error.message}`);
  const trapControl = trapHits(own.notices);
  // Las cuatro tablas vigiladas, cada una con su control positivo.
  for (const t of TRAP_TABLES) if (!(trapControl[t] > 0)) diffs.push(`la trampa no avisa en ${t} en la lectura de Yo de Ana: ${JSON.stringify(trapControl)}`);
  const result = { ok: rolesOk && diffs.length === 0, evaluated: true, criterion: CRITERION_VERSION, rolesOk, roles, diffs, diagnostics, trapControl, details,
    summary: Object.fromEntries(Object.entries(cells).map(([k, v]) => [k, v.error ? { error: v.error } : { footprint: { ...v.footprint }, counters: v.counters, marks: v.marks, truncated: v.truncated, trap: v.trap, outerUser: v.outerUser,
      accessesByNode: v.accesses.reduce((m, x) => { const key = `${x.table} · ${x.node}${x.index ? ` · ${x.index}` : ""}`; m[key] = (m[key] ?? 0) + 1; return m; }, {}),
      seqscanAfter: v.seqscanAfter }])) };
  result.fingerprint = await fingerprint(session);
  writeFileSync(join(out, "structure.json"), JSON.stringify(result, null, 2));
  return result;
}

// ---------------------------------------------------------------------------------------------------------------------
// Huella de lo medido (T022, F174-4): SHA-256 de cada elemento, para comparar dos HEAD sobre juntia-dev reiniciado.
// ---------------------------------------------------------------------------------------------------------------------
export const FINGERPRINT_FUNCTIONS = ["distribution_screen", "distribution_history", "distribution_effective", "distribution_executed",
  "distribution_figures", "distribution_today", "current_uid", "is_couple_member", "shares_couple_with", "active_partner_id", "active_couple_id",
  "month_bogota", "distribution_horizon_months"];
export const FINGERPRINT_TABLES = STATS_TABLES;
export const FINGERPRINT_FILES = ["tests/perf/distribution/seed-ds9.mjs", "tests/perf/distribution/ds9.mjs", "tests/perf/distribution/measure.mjs", "tests/perf/distribution/stats.ts"];
export const sha256 = (x) => createHash("sha256").update(typeof x === "string" ? x : JSON.stringify(x)).digest("hex");

async function fingerprint(session) {
  const q = async (sql) => JSON.parse(await session.value(sql));
  const fnList = FINGERPRINT_FUNCTIONS.map((f) => `'${f}'`).join(",");
  const tabList = FINGERPRINT_TABLES.map((t) => `'${t}'`).join(",");
  const functions = await q(`select json_object_agg(p.oid::regprocedure::text,json_build_object('def',pg_get_functiondef(p.oid),'owner',pg_get_userbyid(p.proowner),
  'definer',p.prosecdef,'volatile',p.provolatile,'config',p.proconfig,'acl',p.proacl::text) order by p.oid::regprocedure::text)
 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','juntia_private') and p.proname in (${fnList});`);
  const policies = await q(`select json_agg(json_build_object('table',tablename,'name',policyname,'permissive',permissive,'roles',roles,'cmd',cmd,'qual',qual,'check',with_check)
 order by tablename,policyname) from pg_policies where schemaname='juntia_data' and tablename in (${tabList});`);
  const indexes = await q(`select json_agg(json_build_object('table',tablename,'name',indexname,'def',indexdef) order by tablename,indexname)
 from pg_indexes where schemaname='juntia_data' and tablename in (${tabList});`);
  const triggers = await q(`select json_agg(json_build_object('table',c.relname,'name',t.tgname,'def',pg_get_triggerdef(t.oid)) order by c.relname,t.tgname)
 from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace
 where n.nspname='juntia_data' and c.relname in (${TABLES.map((t) => `'${t}'`).join(",")}) and not t.tgisinternal;`);
  const stats = await q(statisticsSql());
  const pairs = {};
  for (const pair of PAIRS) pairs[pair] = await q(pairCountSql(pair));
  const dataset = await q(`select json_object_agg(t,n order by t) from (${TABLES.map((t) => `select '${t}' t,count(*) n from juntia_data.${t}`).join(" union all ")}) x;`);
  const conditions = { server: await session.value("select current_setting('server_version');"), transport: "en caliente, una conexión (la de .env.test)",
    cold: "diferida y no ejecutada (decisión 34.25)", plans: "auto_explain con log_verbose (criterio revisado, opción 3)" };
  const git = (args) => execFileSync("git", args, { encoding: "utf8" }).trim();
  const files = Object.fromEntries(FINGERPRINT_FILES.map((f) => [f, git(["hash-object", f])]));
  const head = git(["rev-parse", "HEAD"]);
  const dirty = git(["status", "--porcelain", "--", "supabase/migrations", "tests/perf/distribution"]).length > 0;
  // Huella en dos partes (F175-26-3). A, identidad del candidato: SQL y atributos, políticas, índices, triggers, scripts y
  // dataset efectivo (por tabla y por pareja). B, entorno estadístico: estadísticas del planificador, fechas y cuentas del
  // último análisis manual y automático, configuración del planificador, versión de Postgres y condiciones. Un cambio de
  // B no cambia el candidato: se registra, y antes de muestrear obliga a recomprobar la estructura.
  const identity = {
    functions: Object.fromEntries(Object.entries(functions).map(([k, v]) => [k, { def: sha256(v.def), owner: v.owner, definer: v.definer, volatile: v.volatile, config: v.config, acl: sha256(v.acl ?? "") }])),
    policies: sha256(policies), indexes: sha256(indexes), triggers: sha256(triggers), dataset, pairs, files,
  };
  const analyzed = Object.fromEntries(Object.entries(stats.analyzed ?? {}).map(([t, v]) => [t, Object.fromEntries(Object.entries(v).filter(([k]) => k !== "n_mod_since_analyze"))]));
  const modSinceAnalyze = Object.fromEntries(Object.entries(stats.analyzed ?? {}).map(([t, v]) => [t, v.n_mod_since_analyze]));
  const environment = {
    statistics: Object.fromEntries(Object.entries(stats.tables ?? {}).map(([t, v]) => [t, sha256(v)])), analyzed, planner: stats.planner, conditions,
  };
  const missing = FINGERPRINT_FUNCTIONS.filter((f) => !Object.keys(functions).some((k) => k.replace(/^[a-z_]+\./, "").startsWith(`${f}(`)));
  const A = sha256(identity), B = sha256(environment);
  return { head, dirty, missing, identity: { total: A, elements: identity }, environment: { total: B, elements: environment }, total: sha256({ A, B }), modSinceAnalyze, counts: { functions: Object.keys(functions).length, policies: policies.length, indexes: indexes.length, triggers: (triggers ?? []).length } };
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
    if (has("fingerprint")) { const f = await fingerprint(session); writeFileSync(join(out, "fingerprint.json"), JSON.stringify(f, null, 2)); console.log(JSON.stringify({ head: f.head, dirty: f.dirty, missing: f.missing, identity: f.identity.total, environment: f.environment.total, total: f.total, counts: f.counts }, null, 2)); return; }
    if (has("structure")) { const s = await structure(session, month, out); console.log(JSON.stringify({ ok: s.ok, evaluated: s.evaluated, diffs: s.diffs, diagnostics: s.diagnostics, reason: s.reason }, null, 2)); return; }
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

  // Preflight: el MISMO validador y la misma versión del criterio que T018 (structure), sin variante para --run.
  let s = await structure(session, month, out);
  const notMeasured = (st, extra = {}) => {
    writeFileSync(join(out, "result.json"), JSON.stringify({ outcome: st.evaluated ? "falla" : "no evaluada", note: "preflight fallido; no medido; cero muestras",
      reason: st.evaluated ? "La estructura no cumple (R10, punto 1): no se mide." : st.reason, diffs: st.diffs ?? [], diagnostics: st.diagnostics ?? [], ...extra }, null, 2));
    console.log(`estructura: ${st.evaluated ? "falla" : "no evaluada"}; no se mide`);
  };
  if (!s.ok) return notMeasured(s);
  // Huella A y B (F175-26-3) antes de muestrear. Si cambió A, el candidato no es el validado: no se mide. Si cambió B (otro
  // estado del planificador), se recomprueba la estructura con el mismo validador antes de empezar.
  meta.environment = [{ at: new Date().toISOString(), point: "estructura", identity: s.fingerprint.identity.total, environment: s.fingerprint.environment.total }];
  const check = async (point) => {
    const f = await fingerprint(session);
    const prev = meta.environment[meta.environment.length - 1];
    meta.environment.push({ at: new Date().toISOString(), point, identity: f.identity.total, environment: f.environment.total,
      identityChanged: f.identity.total !== prev.identity, environmentChanged: f.environment.total !== prev.environment, analyzed: f.environment.elements.analyzed });
    writeFileSync(join(out, "run.json"), JSON.stringify(meta, null, 2));
    return meta.environment[meta.environment.length - 1];
  };
  const pre = await check("antes de muestrear");
  if (pre.identityChanged) return notMeasured({ evaluated: false, reason: "La huella A (identidad del candidato) cambió entre la estructura y el muestreo: no se mide." });
  if (pre.environmentChanged) {
    const again = join(out, "estructura-recomprobada");
    mkdirSync(again, { recursive: true });
    s = await structure(session, month, again);
    meta.environment.push({ at: new Date().toISOString(), point: "estructura recomprobada", identity: s.fingerprint.identity.total, environment: s.fingerprint.environment.total, ok: s.ok });
    writeFileSync(join(out, "run.json"), JSON.stringify(meta, null, 2));
    if (!s.ok) return notMeasured(s, { environmentChangedBeforeSampling: true });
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
      // Al cerrar cada bloque, A y B: un cambio de B durante la corrida se documenta, sin anular ni repetir (F175-26-3).
      await check(`fin del bloque ${block}`);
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
  report.environment = { changedDuringRun: meta.environment.some((e) => e.environmentChanged), identityChangedDuringRun: meta.environment.some((e) => e.identityChanged),
    note: "un cambio de B durante la corrida se documenta y se resuelve antes de T022; no anula ni repite la corrida", checks: meta.environment.map((e) => Object.fromEntries(Object.entries(e).filter(([k]) => k !== "analyzed"))) };
  writeFileSync(join(out, "result.json"), JSON.stringify(report, null, 2));
  console.log(`resultado: ${report.outcome} · ${report.reason}`);
}

if (process.argv[1] && (import.meta.url === `file://${process.argv[1].replace(/\\/g, "/").replace(/^([A-Za-z]):/, "/$1:")}` || process.argv[1]?.endsWith("measure.mjs"))) {
  main().catch((e) => { console.error(e.message); process.exitCode = 1; });
}
