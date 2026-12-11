// 008 · T016 · El plan de DS-9 (contracts/dataset.md; research R10, punto 2; F173-5), puro: sin red ni base de datos.
// Tres parejas idénticas salvo en el Yo de su primera integrante:
//   «pocas»  · 50 operaciones de Yo de Ana: los 45 cambios de cifra y después 5 privadas;
//   «pocas′» · copia exacta de «pocas», con otras personas (control A/A);
//   «muchas» · 1.000 operaciones de Yo de Ana: antes de cada uno de los mismos 45 cambios, 21 privadas (945), y 10 más
//              después del último.
// En las tres, Bruno tiene 5 cambios de cifra y Nosotros 30 operaciones, en el mismo lugar relativo a los 45 cambios.
// Las privadas son de base, destinos, marcas y ajustes en los 13 meses, en ciclos de tres que dejan el estado igual que
// antes (vigente con otra base; ajuste de un mes futuro con la misma cifra; quitar ese ajuste): así los tramos de cada
// cambio de cifra son los mismos en las tres parejas y solo cambia cuántas filas privadas hay antes de cada uno.
// Personas propias con el prefijo ds9- en sus correos (@seed.test); se quedan hasta que se decide F-1 (tasks.md).

export const DS9 = { changes: 45, privatePerChange: 21, muchasTail: 10, pocasTail: 5, brunoChanges: 5, usOps: 30, pageLimit: 20 };
export const EMAIL_PREFIX = "ds9-";
export const PAIRS = ["pocas", "pocasPrime", "muchas"];

// Las tablas cuyo estado del planificador fija lo que se mide (corrida 1 de T019): la siembra las analiza explícitamente
// al terminar y la huella registra sus estadísticas, para que T018 y T019 midan el mismo estado y un autoanálisis entre
// las dos cambie la huella.
export const DISTRIBUTION_TABLES = ["distributions", "distribution_revisions", "distribution_allocations", "distribution_provision_marks", "distribution_shared_figures"];
export const STATS_TABLES = [...DISTRIBUTION_TABLES, "group_members", "groups", "transactions", "transaction_allocations"];
/** Tras la siembra: vacuum analyze de las tablas de la distribución y analyze del resto de las que lee la medida. */
export const analyzeSql = () => [
  ...DISTRIBUTION_TABLES.map((t) => `vacuum analyze juntia_data.${t};`),
  ...STATS_TABLES.filter((t) => !DISTRIBUTION_TABLES.includes(t)).map((t) => `analyze juntia_data.${t};`),
].join("\n");
/**
 * El entorno estadístico (huella B, F175-26-3): las estadísticas del planificador de esas tablas (pg_class y pg_stats),
 * sus fechas y cuentas de análisis manual y automático, y la configuración del planificador. Solo identificadores y
 * valores ficticios de DS-9 y D-8; ningún dato real ni credencial. n_mod_since_analyze va aparte (no entra en B).
 */
export const statisticsSql = () => `select json_build_object(
 'tables',(select json_object_agg(c.relname,json_build_object('reltuples',c.reltuples,'relpages',c.relpages,'relallvisible',c.relallvisible,
   'columns',(select json_agg(json_build_object('att',s.attname,'inherited',s.inherited,'null_frac',s.null_frac,'avg_width',s.avg_width,'n_distinct',s.n_distinct,
     'mcv',s.most_common_vals::text,'mcf',s.most_common_freqs,'hist',s.histogram_bounds::text,'corr',s.correlation,'mce',s.most_common_elems::text,
     'mcef',s.most_common_elem_freqs,'elem_hist',s.elem_count_histogram) order by s.attname,s.inherited)
    from pg_stats s where s.schemaname='juntia_data' and s.tablename=c.relname)) order by c.relname)
  from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='juntia_data' and c.relname in (${STATS_TABLES.map((t) => `'${t}'`).join(",")})),
 'analyzed',(select json_object_agg(relname,json_build_object('last_analyze',last_analyze,'last_autoanalyze',last_autoanalyze,'analyze_count',analyze_count,
   'autoanalyze_count',autoanalyze_count,'n_mod_since_analyze',n_mod_since_analyze) order by relname)
  from pg_stat_user_tables where schemaname='juntia_data' and relname in (${STATS_TABLES.map((t) => `'${t}'`).join(",")})),
 'planner',(select json_object_agg(name,setting order by name) from pg_settings
  where category like 'Query Tuning%' or name in ('default_statistics_target','work_mem','effective_cache_size','random_page_cost','seq_page_cost','jit','server_version')))::text;`;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Identificadores fijos por pareja: Ana < Bruno en el orden de user_id, igual en las tres (rangos 1 y 2). */
export function pairIds(pair) {
  const n = { pocas: 1, pocasPrime: 2, muchas: 3 }[pair];
  if (!n) throw new Error(`pareja desconocida: ${pair}`);
  return {
    pair,
    ana: `a0d59000-0000-4000-8000-00000000000${n}`,
    bruno: `b0d59000-0000-4000-8000-00000000000${n}`,
    group: `90d59000-0000-4000-8000-00000000000${n}`,
    goal: `60d59000-0000-4000-8000-00000000000${n}`,
    anaEmail: `${EMAIL_PREFIX}${pair.toLowerCase()}-ana@seed.test`,
    brunoEmail: `${EMAIL_PREFIX}${pair.toLowerCase()}-bruno@seed.test`,
  };
}

const figure = (k) => String(30_000_000 + k * 100_000); // cambio k (1..45): $300.000 + k·$1.000, en centavos
const brunoFigure = (k) => String(20_000_000 + k * 100_000);

/** Los ciclos privados: el estado de Yo después de un ciclo completo es el mismo que antes (salvo la base). */
function privateOps(count, figureNow, startIndex) {
  const ops = [];
  for (let i = 0; i < count; i++) {
    const j = startIndex + i;
    const step = j % 3;
    const month = 1 + (Math.floor(j / 3) % 12); // ajustes en M+1 … M+12
    if (step === 0) ops.push({ who: "ana", kind: "standing", ctx: "me", payload: anaPayload(figureNow, j) });
    else if (step === 1) ops.push({ who: "ana", kind: "adjustment", ctx: "me", month, payload: { base: { mode: "inherit" }, allocations: [{ destination: "day_to_day", amount_minor: "1000000" }], shared_figure_minor: figureNow } });
    else ops.push({ who: "ana", kind: "clear", ctx: "me", month });
  }
  // Un ciclo que queda a medias (un ajuste sin quitar) se cierra para no dejar meses enmascarados.
  if (ops.length && ops[ops.length - 1].kind === "adjustment") ops[ops.length - 1] = { who: "ana", kind: "standing", ctx: "me", payload: anaPayload(figureNow, startIndex + count) };
  return ops;
}

function anaPayload(figureNow, j) {
  return {
    base: { mode: "own", amount_minor: String(500_000_000 + (j % 7) * 1_000_000) },
    allocations: [{ destination: "day_to_day", amount_minor: String(100_000_000 + (j % 5) * 100_000) }, { destination: "goal", goal_id: "$goal", amount_minor: "5000000" }],
    provision_goal_ids: j % 2 === 0 ? ["$goal"] : [],
    shared_figure_minor: figureNow,
  };
}

/**
 * La secuencia de escrituras de una pareja, en orden. Cada elemento: { who: ana|bruno, kind: standing|adjustment|clear,
 * ctx: me|us, month?: desplazamiento desde el mes en curso, payload? }. `$goal` se sustituye por la meta de la pareja.
 */
export function pairOps(pair) {
  const many = pair === "muchas";
  const ops = [];
  let privateIndex = 0;
  let brunoDone = 0;
  let usDone = 0;
  const usPerChange = DS9.usOps / DS9.changes; // 2/3 por cambio
  for (let k = 1; k <= DS9.changes; k++) {
    if (many) {
      // Antes del primer cambio todavía no hay vigente: 21 vigentes sin cifra (no cambian nada en Nosotros).
      if (k === 1) for (let j = 0; j < DS9.privatePerChange; j++) ops.push({ who: "ana", kind: "standing", ctx: "me", payload: { ...anaPayload(null, j), shared_figure_minor: null } });
      else ops.push(...privateOps(DS9.privatePerChange, figure(k - 1), privateIndex));
      privateIndex += DS9.privatePerChange;
    }
    ops.push({ who: "ana", kind: "standing", ctx: "me", payload: anaPayload(figure(k), 0), figureChange: k });
    // Nosotros y Bruno, en el mismo lugar relativo a los 45 cambios en las tres parejas.
    while (usDone < Math.round(k * usPerChange)) {
      usDone++;
      ops.push({ who: usDone % 2 ? "ana" : "bruno", kind: "standing", ctx: "us", payload: { allocations: [{ destination: "day_to_day", amount_minor: String(200_000_000 + usDone * 100_000) }] } });
    }
    if (k % 9 === 0 && brunoDone < DS9.brunoChanges) {
      brunoDone++;
      ops.push({ who: "bruno", kind: "standing", ctx: "me", payload: { base: { mode: "none" }, shared_figure_minor: brunoFigure(brunoDone) } });
    }
  }
  const tail = many ? DS9.muchasTail : DS9.pocasTail;
  ops.push(...privateOps(tail, figure(DS9.changes), privateIndex));
  return ops;
}

/** Recuentos que la siembra comprueba: operaciones de Yo de Ana, cambios de cifra, Bruno y Nosotros. */
export function pairCounts(pair) {
  const ops = pairOps(pair);
  return {
    anaOps: ops.filter((op) => op.who === "ana" && op.ctx === "me").length,
    figureChanges: ops.filter((op) => op.figureChange).length,
    brunoOps: ops.filter((op) => op.who === "bruno" && op.ctx === "me").length,
    usOps: ops.filter((op) => op.ctx === "us").length,
  };
}

const lit = (text) => `'${String(text).replace(/'/g, "''")}'`;

/**
 * Las dos personas de una pareja, con su perfil (como las cuentas del volumen D-8). La pareja la crea después el volumen
 * D-8 de la 007 (scripts/dev-target/volume-d8.mjs), con su historia de 24 meses.
 */
export function pairUsersSql(pair) {
  const ids = pairIds(pair);
  return [[ids.ana, ids.anaEmail, 'Ana'], [ids.bruno, ids.brunoEmail, 'Bruno']].map(([id, email, name]) =>
    `select tests.create_user('${id}',${lit(email)}) where not exists(select 1 from auth.users where id='${id}');
insert into juntia_data.profiles(user_id,display_name,first_entry_completed_at) values('${id}','${name}',now()) on conflict (user_id) do nothing;`).join('\n');
}

/**
 * SQL de la siembra de una pareja, para psql con ON_ERROR_STOP. Las escrituras van por las funciones public como
 * authenticated con los claims de cada persona y el reloj real, con claves de idempotencia deterministas; la versión
 * esperada la lleva el propio script (una variable de sesión por raíz). Se salta entera si la pareja ya tiene raíces.
 */
export function pairSeedSql(pair) {
  const ids = pairIds(pair);
  for (const value of [ids.ana, ids.bruno, ids.group, ids.goal]) if (!UUID.test(value)) throw new Error("UUID inválido");
  const ops = pairOps(pair);
  const versions = { "ana:me": 0, "bruno:me": 0, us: 0 };
  const lines = [
    `-- DS-9 · ${pair}`,
    `select (exists(select 1 from juntia_data.distributions where owner_user_id='${ids.ana}'))::text as seeded \\gset`,
    `\\if :seeded`,
    `\\echo ds9 ${pair}: ya sembrada, se salta`,
    `\\else`,
    `reset role;`,
    `insert into juntia_data.savings_goals(id,owner_user_id,name,goal_type,target_minor,target_month,created_by) values('${ids.goal}','${ids.ana}','DS-9 Fondo','emergency',900000000,(date_trunc('month',now() at time zone 'America/Bogota')+interval '12 months')::date,'${ids.ana}') on conflict (id) do nothing;`,
    `set role authenticated;`,
  ];
  let who = null;
  ops.forEach((op, i) => {
    const user = op.who === "ana" ? ids.ana : ids.bruno;
    if (who !== op.who) {
      lines.push(`select set_config('request.jwt.claims','{"sub":"${user}","role":"authenticated"}',false) is not null as ok \\gset`);
      who = op.who;
    }
    const root = op.ctx === "us" ? "us" : `${op.who}:me`;
    const version = versions[root] === 0 ? "null" : String(versions[root]);
    versions[root]++;
    const key = `md5(${lit(`ds9:v1|${pair}|${i}`)})::uuid::text`;
    const seen = `date_trunc('month',now() at time zone 'America/Bogota')::date`;
    const month = `(${seen}+make_interval(months=>${op.month ?? 0}))::date`;
    const payload = op.payload ? `${lit(JSON.stringify(op.payload).replaceAll("$goal", ids.goal))}::jsonb` : null;
    if (op.kind === "standing") lines.push(`select public.save_distribution_standing(${key},'${op.ctx}',${version},${seen},${payload}) is not null as ok \\gset`);
    else if (op.kind === "adjustment") lines.push(`select public.save_distribution_adjustment(${key},'${op.ctx}',${version},${seen},${month},${payload}) is not null as ok \\gset`);
    else lines.push(`select public.clear_distribution_adjustment(${key},'${op.ctx}',${version},${seen},${month}) is not null as ok \\gset`);
  });
  lines.push(`reset role;`, `\\echo ds9 ${pair}: sembrada`, `\\endif`);
  return lines.join("\n");
}

/** Recuento por tabla y pareja (sin cifras): lo que T017 pega en el PR. */
export function countSql() {
  return PAIRS.map(pairCountSql).join("\n");
}

/** El recuento de una pareja tras la siembra (T017 y el dataset efectivo de la huella, T022). */
export function pairCountSql(pair) {
  const ids = pairIds(pair);
  return `select json_build_object('pair','${pair}',
 'distributions',(select count(*) from juntia_data.distributions where owner_user_id in ('${ids.ana}','${ids.bruno}') or group_id='${ids.group}'),
 'ana_revisions',(select count(*) from juntia_data.distribution_revisions r join juntia_data.distributions d on d.id=r.distribution_id where d.owner_user_id='${ids.ana}'),
 'ana_operations',(select count(distinct r.seq) from juntia_data.distribution_revisions r join juntia_data.distributions d on d.id=r.distribution_id where d.owner_user_id='${ids.ana}'),
 'ana_figure_changes',(select count(distinct seq) from juntia_data.distribution_shared_figures where user_id='${ids.ana}' and changes_figure),
 'bruno_figure_changes',(select count(distinct seq) from juntia_data.distribution_shared_figures where user_id='${ids.bruno}' and changes_figure),
 'us_operations',(select count(distinct r.seq) from juntia_data.distribution_revisions r join juntia_data.distributions d on d.id=r.distribution_id where d.group_id='${ids.group}'),
 'shared_figures',(select count(*) from juntia_data.distribution_shared_figures where user_id in ('${ids.ana}','${ids.bruno}')),
 'allocations',(select count(*) from juntia_data.distribution_allocations a join juntia_data.distribution_revisions r on r.id=a.revision_id join juntia_data.distributions d on d.id=r.distribution_id where d.owner_user_id in ('${ids.ana}','${ids.bruno}') or d.group_id='${ids.group}'),
 'provision_marks',(select count(*) from juntia_data.distribution_provision_marks k join juntia_data.distribution_revisions r on r.id=k.revision_id join juntia_data.distributions d on d.id=r.distribution_id where d.owner_user_id='${ids.ana}'))::text;`;
}
