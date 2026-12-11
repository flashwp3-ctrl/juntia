// Diagnóstico de D6 (no se incorpora): separa contadores de planificación y de ejecución y compara los modos de la caché
// de planes. Uso: node plancache.mjs <raíz del repo> <archivo de salida>
const root = process.argv[2].replace(/\\/g, "/");
const outFile = process.argv[3];
const { measuredDo, extractPlans, planFootprint } = await import(`file:///${root}/tests/perf/distribution/measure.mjs`);
const { pairIds } = await import(`file:///${root}/tests/perf/distribution/ds9.mjs`);
const { openTarget, Session } = await import(`file:///${root}/tests/perf/distribution/target.mjs`);
const fs = await import("node:fs");
const TABLES = ["distributions", "distribution_revisions", "distribution_allocations", "distribution_provision_marks", "distribution_shared_figures"];
const C = `select json_object_agg(relname,json_build_array(coalesce(seq_tup_read,0),coalesce(idx_tup_fetch,0),coalesce(seq_scan,0),coalesce(idx_scan,0)))
 from pg_stat_xact_user_tables where schemaname='juntia_data' and relname in (${TABLES.map((t) => `'${t}'`).join(",")});`;
const AE = `set local auto_explain.log_min_duration=0; set local auto_explain.log_analyze=on; set local auto_explain.log_nested_statements=on; set local auto_explain.log_format='json'; set local auto_explain.log_level='notice';`;
const delta = (a, b) => Object.fromEntries(TABLES.map((t) => [t, (b[t] ?? [0, 0, 0, 0]).map((v, i) => v - (a[t] ?? [0, 0, 0, 0])[i])]));
process.chdir(root);
const { target, psql, release } = openTarget(root, { command: "measure-ds9" });
const s = new Session(psql, target.dbUrl);
const result = {};
try {
  const month = await s.value("select juntia_private.month_bogota(clock_timestamp())::text;");
  for (const read of ["L1", "L2", "L4"]) for (const pair of ["pocas", "muchas"]) for (const mode of ["auto", "force_custom_plan", "force_generic_plan"]) {
    const ids = pairIds(pair);
    const d = measuredDo(read, ids, month, { timed: false });
    // Tres llamadas en una transacción, tras invalidar la caché de planes: la 1 planifica y ejecuta; en modo genérico
    // la 3 solo ejecuta (el plan ya está en caché); en modo personalizado cada llamada vuelve a planificar.
    const res = await s.run(`begin;\nset local plan_cache_mode='${mode}';\ndiscard plans;\n${C}\n${d}\nreset role;\n${C}\n${d}\nreset role;\n${C}\n${AE}\n${d}\nreset role;\n${C}\nrollback;`);
    if (res.error) { await s.run("rollback;"); result[`${read}/${pair}/${mode}`] = { error: res.error }; continue; }
    const c = res.rows.slice(0, 4).map((r) => JSON.parse(r));
    const { plans } = extractPlans(res.notices);
    const fp = planFootprint(plans);
    let generic = 0, custom = 0;
    const w = (x) => { const t = JSON.stringify(x); return t; };
    for (const p of plans) { const t = JSON.stringify(p.Plan); if (/\$\d+/.test(t)) generic++; else custom++; }
    result[`${read}/${pair}/${mode}`] = { call1: delta(c[0], c[1]).distribution_shared_figures, call2: delta(c[1], c[2]).distribution_shared_figures,
      call3: delta(c[2], c[3]).distribution_shared_figures, call3All: delta(c[2], c[3]), plans3: plans.length, plansWithParams3: generic,
      figuresRows3: fp.tables.distribution_shared_figures, subplans3: fp.subplans.length };
    console.log(read, pair, mode, JSON.stringify(result[`${read}/${pair}/${mode}`].call1), JSON.stringify(result[`${read}/${pair}/${mode}`].call3), plans.length, generic);
  }
} finally { await s.close(); release(); }
fs.writeFileSync(outFile, JSON.stringify(result, null, 2));
