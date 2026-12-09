// 007 PR B2 · T093 (ADR-016 P7; ADR-017 [V] 8; research R11; F141-23). El volumen D-8 de contracts/dataset.md: por pareja,
// 40 reglas (20 privadas de Sara, 10 de Tomás, 10 compartidas), 24 meses de historia con hechos en el 30 % de las posiciones
// pasadas, y D-3 diaria (una regla diaria de Sara desde hace 400 días). Funciones puras, sin red ni disco: el plan y su recuento
// exacto por tabla, el SQL de la siembra y el SQL de la medición. Lo ejecuta scripts/dev-target/seed-volume-d8.mjs, que pasa el
// guardia de destino antes y solo admite juntia-dev.
//
// La siembra no escribe las tablas de Recurrentes a mano: cada regla y cada hecho pasan por las funciones públicas reales
// (create_recurring_rule y confirm_expense_occurrence) como su autora, con sus claims, así que las filas, los vínculos, la
// auditoría y la idempotencia son las de la app. Solo la pareja (groups, group_members, group_invitations) se inserta como dueño,
// con la historia sintética del dataset dorado (tests/support/seed.ts), porque su alta por la app necesita dos sesiones.
//
// Importes: solo los hipotéticos de contracts/dataset.md (D-1, D-2, D-6, D-7). Ninguna cifra real.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export const VOLUME_D8 = { months: 24, factShare: 0.3, dailyDays: 400, sara: 20, tomas: 10, shared: 10 };
export const VOLUME_EMAILS = { sara: "volumen-sara@seed.test", tomas: "volumen-tomas@seed.test" };
/** Prefijo de los nombres: la siembra es idempotente por él (si Sara ya tiene «Volumen D-8 · …», no se repite). */
export const NAME_PREFIX = "Volumen D-8";

/** Importes hipotéticos de contracts/dataset.md, en pesos. */
const AMOUNTS = [
  { kind: "fixed", pesos: 1_800_000 }, // D-1 Arriendo
  { kind: "fixed", pesos: 120_000 }, // D-1 Gimnasio
  { kind: "fixed", pesos: 95_000 }, // D-2 Internet
  { kind: "fixed", pesos: 65_000 }, // D-2 Plan de celular
  { kind: "fixed", pesos: 100_000 }, // D-7 versión 1
  { kind: "range", min: 180_000, max: 240_000 }, // D-1 Servicios públicos, D-2 Mercado
  { kind: "fixed", pesos: 150_000 }, // D-7 versión 2
  { kind: "range", min: 60_000, max: 90_000 }, // estimado de las pruebas de componentes de 07·6
];
const CATEGORIES = ["home", "services", "market", "transport", "health", "entertainment", "shopping", "other"];
/**
 * Hechos en el 30 % de las posiciones pasadas, deterministas y repartidos: la posición k es un hecho cuando ⌊3k/10⌋ sube (4, 7,
 * 10, 14, 17, 20…), así que de las k primeras hay exactamente ⌊3k/10⌋. La siembra usa el mismo predicado en SQL.
 */
export const isFact = (position) => Math.floor((3 * position) / 10) > Math.floor((3 * (position - 1)) / 10);
const FACT_SQL = `(x."position"*3)/10>((x."position"-1)*3)/10`;

// ----- fechas civiles (UTC, sin zona) --------------------------------------------------------------------------------------
const parse = (day) => { const [y, m, d] = day.split("-").map(Number); return Date.UTC(y, m - 1, d); };
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
const addDays = (day, n) => iso(parse(day) + n * 86_400_000);
const monthStart = (day, shift) => { const [y, m] = day.split("-").map(Number); return iso(Date.UTC(y, m - 1 + shift, 1)); };
const isoWeekday = (day) => ((new Date(parse(day)).getUTCDay() + 6) % 7) + 1;

/**
 * Las 41 reglas con su forma y sus posiciones pasadas (planned_date ≤ hoy), calculadas como recurring_positions para estas
 * formas: mensual con día ≤ 28 (sin recorte de fin de mes), semanal desde un lunes, quincenal 1 y 16, diaria.
 * @param {{ today: string }} options
 */
export function volumeD8Plan({ today }) {
  if (!DAY.test(today)) throw new Error("today no es una fecha YYYY-MM-DD");
  const todayDay = Number(today.slice(8));
  const m0 = monthStart(today, -VOLUME_D8.months);
  const monday = addDays(today, -(isoWeekday(today) - 1) - 7 * 104);
  const rules = [];
  const add = (owner, n, unit, extra = {}) => {
    const i = rules.length;
    // Las compartidas, solo fijas: su reparto (parts) se fija sobre el importe de la versión y la confirmación lo reutiliza; con
    // un rango, el reparto iría sobre el máximo y no cuadraría con el importe confirmado (validate_shared_split, invalidSplit).
    const pool = owner === "shared" ? AMOUNTS.filter((a) => a.kind === "fixed") : AMOUNTS;
    const amount = pool[i % pool.length];
    const name = `${NAME_PREFIX} · ${owner === "shared" ? "compartida" : owner === "sara" ? "Sara" : "Tomás"} ${String(n).padStart(2, "0")}`;
    let past;
    let day = {};
    let start = m0;
    if (unit === "month") {
      const ref = 1 + ((i * 3) % 28);
      day = { ref_day: ref };
      past = VOLUME_D8.months + (ref <= todayDay ? 1 : 0);
    } else if (unit === "week") {
      const weekday = 1 + (i % 7);
      day = { weekday };
      start = monday;
      past = Math.floor((parse(today) - parse(addDays(monday, weekday - 1))) / (7 * 86_400_000)) + 1;
    } else if (unit === "semimonth") {
      day = { semimonth_days: [1, 16] };
      past = VOLUME_D8.months * 2 + 1 + (todayDay >= 16 ? 1 : 0);
    } else {
      start = addDays(today, -VOLUME_D8.dailyDays);
      past = VOLUME_D8.dailyDays + 1;
    }
    const facts = [...Array(past).keys()].map((k) => k + 1).filter(isFact);
    rules.push({ owner, name, unit, day, start, amount, category: CATEGORIES[i % CATEGORIES.length], payer: i % 2 ? "tomas" : "sara", past, facts: facts.length, ...extra });
  };
  for (let n = 1; n <= VOLUME_D8.sara; n++) add("sara", n, n <= 16 ? "month" : n <= 18 ? "week" : "semimonth");
  for (let n = 1; n <= VOLUME_D8.tomas; n++) add("tomas", n, n <= 8 ? "month" : n === 9 ? "week" : "semimonth");
  for (let n = 1; n <= VOLUME_D8.shared; n++) add("shared", n, n <= 9 ? "month" : "semimonth");
  // D-3 diaria: la variante de contracts/dataset.md, desde hace 400 días.
  add("sara", 0, "day", { name: `${NAME_PREFIX} · D-3 diaria`, amount: AMOUNTS[1] });
  return { today, rules };
}

/**
 * El recuento EXACTO por tabla que la siembra añade, el que se pide para autorizarla. Cada fila sale de una regla del plan o de
 * una llamada a una función real, con la regla de escritura de cada una (supabase/migrations):
 * - create_recurring_rule: 1 regla, 1 versión, 1 auditoría y 1 registro de idempotencia;
 * - confirm_expense_occurrence: 1 instancia, 1 vínculo, 1 auditoría propia y 1 registro de idempotencia, más su escritura
 *   interna (create_transaction o create_shared_expense): 1 movimiento, 1 auditoría, 1 registro de idempotencia y, en un gasto
 *   compartido a partes iguales, 2 repartos (transaction_allocations).
 * La siembra vuelve a contar después, por las cuentas sembradas, y se detiene si algo no cuadra.
 */
export function volumeD8Counts(plan) {
  const facts = (owner) => plan.rules.filter((r) => owner(r.owner)).reduce((n, r) => n + r.facts, 0);
  const privateFacts = facts((o) => o !== "shared");
  const sharedFacts = facts((o) => o === "shared");
  const all = privateFacts + sharedFacts;
  const rules = plan.rules.length;
  return {
    "auth.users": 2,
    "juntia_data.signup_allowlist": 2,
    "juntia_data.profiles": 2,
    "juntia_data.groups": 1,
    "juntia_data.group_members": 2,
    "juntia_data.group_invitations": 1,
    "juntia_data.recurring_rules": rules,
    "juntia_data.recurring_rule_versions": rules,
    "juntia_data.recurring_occurrences": all,
    "juntia_data.recurring_occurrence_links": all,
    "juntia_data.transactions": all,
    "juntia_data.transaction_allocations": 2 * sharedFacts,
    "juntia_data.audit_events": rules + 2 * all,
    "juntia_data.idempotency_records": rules + 2 * all,
  };
}

/** Un UUID determinista a partir de una etiqueta (las claves de idempotencia: repetir la siembra no duplica nada). */
const keyOf = (label) => `md5('juntia:volumen-d8:v1|${label.replace(/'/g, "")}')::uuid`;
const claims = (id) => `set local role authenticated; set local "request.jwt.claims"='{"sub":"${id}","role":"authenticated"}';`;
const minor = (pesos) => String(BigInt(pesos) * 100n);
const q = (text) => `'${String(text).replace(/'/g, "''")}'`;

function versionJson(rule, ids) {
  const a = rule.amount;
  const v = { name: rule.name, category_id: rule.category, amount_kind: a.kind,
    ...(a.kind === "fixed" ? { amount_minor: minor(a.pesos) } : { amount_min_minor: minor(a.min), amount_max_minor: minor(a.max) }),
    // Compartida a partes iguales con las partes explícitas en centavos, como las manda la app (tests/support/recurrences.ts).
    ...(rule.owner === "shared" ? { payer_user_id: ids[rule.payer], split_mode: "equal",
      parts: { [ids.sara]: minor(a.pesos / 2), [ids.tomas]: minor(a.pesos / 2) } } : {}) };
  return JSON.stringify(v);
}

/**
 * SQL de la siembra, en transacciones por autora. Idempotente: las claves de idempotencia son deterministas y cada bloque se
 * salta si Sara ya tiene sus reglas. Los hechos se confirman con un borrador que lleva el importe (fijo, o el mínimo del rango),
 * así que ninguna confirmación depende del toque único.
 * @param {{ sara: string, tomas: string, groupId: string, today: string }} options
 */
export function volumeD8Sql({ sara, tomas, groupId, today }) {
  for (const [name, value] of Object.entries({ sara, tomas, groupId })) if (!UUID.test(value)) throw new Error(`${name} no es un UUID`);
  const plan = volumeD8Plan({ today });
  const ids = { sara, tomas };
  const history = addDays(today, -800);
  const couple = `begin;
insert into juntia_data.groups(id,owner_user_id,status,created_at,activated_at) values('${groupId}','${sara}','active','${history}T12:00:00-05:00','${history}T12:00:00-05:00') on conflict (id) do nothing;
insert into juntia_data.group_members(group_id,user_id,role,status,join_order,joined_at) values('${groupId}','${sara}','owner','active',1,'${history}T12:00:00-05:00'),('${groupId}','${tomas}','member','active',2,'${history}T12:00:00-05:00') on conflict do nothing;
insert into juntia_data.group_invitations(group_id,email,token_hash,status,created_by,inviter_display_name,accepted_by,created_at,expires_at,accepted_at)
 select '${groupId}','${VOLUME_EMAILS.tomas}',encode(sha256('${groupId}'::bytea),'hex'),'accepted','${sara}','Sara','${tomas}','${history}T12:00:00-05:00','${addDays(history, 7)}T12:00:00-05:00','${history}T12:00:00-05:00'
 where not exists(select 1 from juntia_data.group_invitations where group_id='${groupId}');
commit;`;
  const blocks = plan.rules.map((rule) => {
    const author = rule.owner === "tomas" ? tomas : sara;
    const amount = rule.amount.kind === "fixed" ? minor(rule.amount.pesos) : minor(rule.amount.min);
    return `begin; ${claims(author)}
do $v$
declare res jsonb; rid uuid; i record;
begin
 res:=public.create_recurring_rule(${keyOf(`regla|${rule.name}`)}::text,'expense','${rule.owner === "shared" ? "us" : "me"}',null,'${rule.unit}',1,'${rule.start}',
  ${q(JSON.stringify(rule.day))}::jsonb,null,null,${q(versionJson(rule, ids))}::jsonb);
 rid:=(res->>'rule_id')::uuid;
 for i in select x."position",x.planned_date,x.version_no,x.state from public.recurring_occurrences_between(null,'${today}'::date,'any',rid) x
  where ${FACT_SQL} and x.state in ('forecast','pending') order by x."position" loop
  perform public.confirm_expense_occurrence((md5('juntia:volumen-d8:v1|hecho|'||rid::text||'|'||i."position"))::text,rid,i."position",i.planned_date,i.version_no,
   i.planned_date::text,jsonb_build_object('amount_minor','${amount}'));
 end loop;
end $v$;
commit;`;
  });
  return { plan, sql: [couple, ...blocks].join("\n") };
}

/** El recuento por tabla de lo sembrado, después: por las dos cuentas y su pareja. Mismas claves que volumeD8Counts. */
export function volumeD8CountSql({ sara, tomas, groupId, emails = VOLUME_EMAILS }) {
  const users = `('${sara}','${tomas}')`;
  const rules = `(select id from juntia_data.recurring_rules where owner_user_id in ${users} or group_id='${groupId}')`;
  const occ = `(select id from juntia_data.recurring_occurrences where rule_id in ${rules})`;
  const tx = `(select id from juntia_data.transactions where owner_user_id in ${users} or group_id='${groupId}')`;
  const rows = {
    "auth.users": `select count(*) from auth.users where id in ${users}`,
    "juntia_data.signup_allowlist": `select count(*) from juntia_data.signup_allowlist where email in ('${emails.sara}','${emails.tomas}')`,
    "juntia_data.profiles": `select count(*) from juntia_data.profiles where user_id in ${users}`,
    "juntia_data.groups": `select count(*) from juntia_data.groups where id='${groupId}'`,
    "juntia_data.group_members": `select count(*) from juntia_data.group_members where group_id='${groupId}'`,
    "juntia_data.group_invitations": `select count(*) from juntia_data.group_invitations where group_id='${groupId}'`,
    "juntia_data.recurring_rules": `select count(*) from ${rules} r`,
    "juntia_data.recurring_rule_versions": `select count(*) from juntia_data.recurring_rule_versions where rule_id in ${rules}`,
    "juntia_data.recurring_occurrences": `select count(*) from ${occ} o`,
    "juntia_data.recurring_occurrence_links": `select count(*) from juntia_data.recurring_occurrence_links where occurrence_id in ${occ}`,
    "juntia_data.transactions": `select count(*) from ${tx} t`,
    "juntia_data.transaction_allocations": `select count(*) from juntia_data.transaction_allocations where transaction_id in ${tx}`,
    "juntia_data.audit_events": `select count(*) from juntia_data.audit_events where actor_user_id in ${users}`,
    "juntia_data.idempotency_records": `select count(*) from juntia_data.idempotency_records where actor_user_id in ${users}`,
  };
  return `select jsonb_build_object(${Object.entries(rows).map(([k, s]) => `'${k}',(${s})`).join(",")})::text;`;
}

/**
 * SQL de la medición de T093, como Sara y con sus claims, `repeats` veces cada lectura: tiempos (ms) y bytes de la respuesta de
 * home_pending_module, recurring_pending_counts, la primera página de recurring_pending, los dos meses del calendario
 * (recurring_occurrences_between) y recurring_expense_total, en Yo y en Nosotros; y, al final, el descarte del módulo
 * (dismiss_home_pending) con el tamaño en bytes del conjunto guardado en home_dismissals. Es una medición, no un tope (F141-23).
 * @param {{ sara: string, today: string, repeats?: number }} options
 */
export function volumeD8MeasureSql({ sara, today, repeats = 20 }) {
  if (!UUID.test(sara)) throw new Error("sara no es un UUID");
  if (!DAY.test(today)) throw new Error("today no es una fecha YYYY-MM-DD");
  if (!Number.isInteger(repeats) || repeats < 1 || repeats > 100) throw new Error("repeats va de 1 a 100");
  const from = monthStart(today, 0);
  const to = addDays(monthStart(today, 2), -1);
  const reads = {
    home_pending_module: (c) => `public.home_pending_module('${c}')`,
    recurring_pending_counts: (c) => `public.recurring_pending_counts('${c}')`,
    recurring_pending_page: (c) => `(select coalesce(jsonb_agg(to_jsonb(p)),'[]') from public.recurring_pending('${c}',null,null,null,31) p)`,
    calendar_two_months: (c) => `(select coalesce(jsonb_agg(to_jsonb(o)),'[]') from public.recurring_occurrences_between('${from}','${to}','${c}') o)`,
    recurring_expense_total: (c) => `public.recurring_expense_total('${from}','${c}')`,
  };
  // Una sentencia por lectura y contexto: el statement_timeout de authenticated rige cada una por separado, así que una lectura
  // lenta falla sola y con su nombre en vez de tumbar toda la medición. El resultado se acumula en un ajuste local de la transacción.
  const acc = "coalesce(nullif(current_setting('juntia.volumen_d8',true),''),'{}')::jsonb";
  const block = (body) => `do $m$
declare out jsonb:=${acc}; res jsonb; t0 timestamptz; ms double precision; n integer;
begin${body}
 perform set_config('juntia.volumen_d8',out::text,true);
end $m$;`;
  const loops = Object.entries(reads).flatMap(([name, call]) => ["me", "us"].map((c) => block(`
 for n in 1..${repeats} loop
  t0:=clock_timestamp(); res:=${call(c)}; ms:=extract(epoch from clock_timestamp()-t0)*1000;
  out:=jsonb_set(out,'{${name}_${c}}',coalesce(out->'${name}_${c}','{"ms":[]}'::jsonb)||jsonb_build_object('ms',coalesce(out->'${name}_${c}'->'ms','[]')||to_jsonb(round(ms::numeric,2)),'bytes',octet_length(res::text)));
 end loop;`))).join("\n");
  return `begin; ${claims(sara)}
${loops}
${block(`
 res:=public.home_pending_module('me');
 t0:=clock_timestamp(); perform public.dismiss_home_pending('me',res->'entries'); ms:=extract(epoch from clock_timestamp()-t0)*1000;
 out:=out||jsonb_build_object('dismiss_home_pending_me',jsonb_build_object('ms',round(ms::numeric,2),'entries',jsonb_array_length(coalesce(res->'entries','[]'))));`)}
select current_setting('juntia.volumen_d8');
commit;
-- authenticated no tiene uso sobre juntia_data (C3): el tamaño guardado se lee como dueño, ya fuera de la transacción de Sara.
select jsonb_build_object('home_dismissals_me_bytes',(select octet_length(d.acknowledged::text) from juntia_data.home_dismissals d where d.user_id='${sara}' and d.context='me'))::text;`;
}
