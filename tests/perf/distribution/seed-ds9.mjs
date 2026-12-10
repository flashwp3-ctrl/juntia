// 008 · T016 · Siembra de DS-9 en juntia-dev (contracts/dataset.md; research R10, punto 2). Fuera del CI; lo corre T017.
//
//   node tests/perf/distribution/seed-ds9.mjs --plan            recuentos esperados por pareja, sin red ni destino
//   node tests/perf/distribution/seed-ds9.mjs [--out=<archivo>]  siembra (idempotente), vacuum analyze de las cinco tablas
//                                                                y recuento por tabla y pareja (sin cifras)
//
// Por pareja: las dos personas (ds9-*@seed.test), el volumen D-8 de la 007 (scripts/dev-target/volume-d8.mjs, que crea la
// pareja con su historia) y las operaciones de la distribución de ds9.mjs, por las funciones public como authenticated.
// Los datos se quedan hasta que se decide F-1 (tasks.md): no se borran a mano ni se reinicia juntia-dev para limpiarlos.
import { writeFileSync } from "node:fs";
import { volumeD8Counts, volumeD8Plan, volumeD8Sql } from "../../../scripts/dev-target/volume-d8.mjs";
import { countSql, DS9, EMAIL_PREFIX, PAIRS, pairCounts, pairIds, pairSeedSql, pairUsersSql } from "./ds9.mjs";
import { nowUs, openTarget, runScript } from "./target.mjs";

const todayInBogota = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date());
const TABLES = ["distributions", "distribution_revisions", "distribution_allocations", "distribution_provision_marks", "distribution_shared_figures"];

function main(argv) {
  const out = argv.find((a) => a.startsWith("--out="))?.slice(6);
  const today = todayInBogota();
  if (argv.includes("--plan")) {
    console.log(JSON.stringify({ ds9: DS9, prefix: EMAIL_PREFIX, pairs: Object.fromEntries(PAIRS.map((p) => [p, pairCounts(p)])), d8PerPair: volumeD8Counts(volumeD8Plan({ today })) }, null, 2));
    return;
  }
  const { target, psql, release } = openTarget(process.cwd(), { command: "seed-ds9" });
  try {
    const started = nowUs();
    for (const pair of PAIRS) {
      const ids = pairIds(pair);
      runScript(psql, target.dbUrl, pairUsersSql(pair));
      const { sql: d8 } = volumeD8Sql({ sara: ids.ana, tomas: ids.bruno, groupId: ids.group, today });
      runScript(psql, target.dbUrl, d8);
      console.log(runScript(psql, target.dbUrl, pairSeedSql(pair)).trim());
    }
    runScript(psql, target.dbUrl, TABLES.map((t) => `vacuum analyze juntia_data.${t};`).join("\n"));
    const counts = runScript(psql, target.dbUrl, countSql()).trim().split("\n").map((line) => JSON.parse(line));
    const report = { seededAt: new Date().toISOString(), today, prefix: EMAIL_PREFIX, seconds: Math.round((nowUs() - started) / 1e6), expected: Object.fromEntries(PAIRS.map((p) => [p, pairCounts(p)])), counts };
    const bad = counts.filter((c) => c.ana_operations !== pairCounts(c.pair).anaOps || c.ana_figure_changes !== DS9.changes || c.bruno_figure_changes !== DS9.brunoChanges || c.us_operations !== DS9.usOps);
    console.log(JSON.stringify(report, null, 2));
    if (out) writeFileSync(out, JSON.stringify(report, null, 2));
    if (bad.length) throw new Error(`el recuento no cuadra en ${bad.map((c) => c.pair).join(", ")}: no se mide`);
  } finally {
    release();
  }
}

main(process.argv.slice(2));
