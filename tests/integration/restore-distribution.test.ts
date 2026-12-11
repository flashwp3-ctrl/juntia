// 008 · T039 · Restauración sintética de la distribución en una transacción que termina en rollback (ADR-021 §7.4 y
// [V] 6; research R11; protocolo autorizado por F-2, «Sí, ya lo autoriza (Recomendado)», Alejandro, 10 dic 2026;
// AGENTS §17). Carga real por scripts/order-restore-data.mjs con los archivos del protocolo y check-invariants.sql, como
// el dueño de las tablas; compuesta con Recurrentes (y con P0-3 en el primer caso); los cuatro controles negativos de
// §7.4 con el texto real de los archivos; y las copias alteradas de N12. Corre en `integration-locks` (TABLE_LOCKS de
// vitest.config.mts): toma juntos, con NOWAIT, los bloqueos que necesita la carga. Cifras hipotéticas.
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { orderRestoreData } from "../../scripts/order-restore-data.mjs";
import { restoreDiagnostic } from "../../scripts/restore-diagnostics.mjs";
import { distributionRestoreFixture, distributionDump, distributionCorruptions, corruptDistributionDump } from "../support/restore-distribution.mjs";
import { isDevTarget } from "../support/dev-target";
import { runnerSql } from "./support/sql";

const ana = "8d8d8d8d-1111-4111-8111-111111111111", bruno = "8d8d8d8d-2222-4222-8222-222222222222", group = "8d8d8d8d-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const goals = { privateGoal: "8d8d8d8d-bbbb-4bbb-8bbb-000000000001", sharedGoal: "8d8d8d8d-bbbb-4bbb-8bbb-000000000002", archived: "8d8d8d8d-bbbb-4bbb-8bbb-000000000003" };
const rule = "8d8d8d8d-cccc-4ccc-8ccc-000000000001";
const fixture = () => distributionRestoreFixture({ owner: ana, member: bruno, group, privateGoal: goals.privateGoal, sharedGoal: goals.sharedGoal });
const file = (name: string) => readFileSync(`supabase/restore/${name}`, "utf8");
const validation = () => file("check-invariants.sql");
const TIMEOUT = 60_000;

// Las metas: una privada de Ana, una de la pareja y una privada archivada (la del ancla histórica de Recurrentes).
const goalRows = [
  `INSERT INTO juntia_data.savings_goals (id, owner_user_id, group_id, name, goal_type, target_minor, status, created_by, created_at) VALUES ('${goals.privateGoal}', '${ana}', NULL, 'Fondo de Ana', 'other', 100000000, 'active', '${ana}', '2026-08-01 12:00:00+00');`,
  `INSERT INTO juntia_data.savings_goals (id, owner_user_id, group_id, name, goal_type, target_minor, status, created_by, created_at) VALUES ('${goals.sharedGoal}', NULL, '${group}', 'Casa de los dos', 'other', 100000000, 'active', '${ana}', '2026-08-01 12:00:00+00');`,
  `INSERT INTO juntia_data.savings_goals (id, owner_user_id, group_id, name, goal_type, target_minor, status, created_by, created_at, archived_at) VALUES ('${goals.archived}', '${ana}', NULL, 'Moto', 'other', 100000000, 'archived', '${ana}', '2026-08-01 12:00:00+00', '2026-08-20 12:00:00+00');`,
];
// Una regla de aporte con el ancla en una meta hoy archivada: sin juntia.restore_load, el trigger del ancla la rechaza.
const recurringRow = `INSERT INTO juntia_data.recurring_rules (id, kind, owner_user_id, goal_id, goal_ack_version, unit, "interval", origin_period_start, start_date, created_by, updated_by, created_at, updated_at) VALUES ('${rule}', 'goal_contribution', '${ana}', '${goals.archived}', 1, 'month', 1, '2026-08-01', '2026-08-01', '${ana}', '${ana}', '2026-08-05 12:00:00+00', '2026-08-05 12:00:00+00');`;
const users = `select tests.create_user('${ana}','restore-distribution-ana@seed.test');select tests.create_user('${bruno}','restore-distribution-bruno@seed.test');`
  + `select tests.seed_couple('${group}','${ana}','${bruno}');`;
// Las metas, fuera del dump (no activan el protocolo de P0-3), como las dejó la siembra.
const setup = () => users + goalRows.map((row) => row.replace(/^INSERT INTO/, "insert into")).join("");

// Solo coordinación de fixtures: no reintenta la prueba ni una carga fallida. NOWAIT evita retener un bloqueo parcial.
const locks = `do $fixture_locks$ declare deadline timestamptz:=clock_timestamp()+interval '15 seconds';begin loop begin
 lock table juntia_data.goal_usage_confirmations,juntia_data.goal_ledger_entries,juntia_data.goal_usage_allocations,
  juntia_data.distributions,juntia_data.distribution_revisions,juntia_data.distribution_allocations,juntia_data.distribution_provision_marks,
  juntia_data.distribution_shared_figures in access exclusive mode nowait;exit;
 exception when lock_not_available then if clock_timestamp()>=deadline then raise;end if;perform pg_sleep(0.02);end;end loop;end $fixture_locks$;`;
// Un solo viaje a dev: el SQL de la carga dentro de un do, como restore-planning.
const wrap = (sql: string) => "do $restore_load$ begin execute '" + sql.replaceAll("'", "''") + "';end $restore_load$;";
const load = (prefix: string, ordered: string, invariants = true) => wrap(prefix + ordered + (invariants ? validation() : ""));
const flags = `select json_build_object('distribution',coalesce(current_setting('juntia.distribution_restore_load',true),''),'recurring',coalesce(current_setting('juntia.restore_load',true),''),
 'triggers',(select count(*) from pg_trigger where not tgisinternal and tgenabled='O' and tgrelid in('juntia_data.distributions'::regclass,'juntia_data.distribution_revisions'::regclass,
  'juntia_data.distribution_allocations'::regclass,'juntia_data.distribution_provision_marks'::regclass,'juntia_data.distribution_shared_figures'::regclass)),
 'goalTriggersDisabled',(select count(*) from pg_trigger where tgenabled<>'O' and tgrelid in('juntia_data.goal_ledger_entries'::regclass,'juntia_data.goal_usage_allocations'::regclass,
  'juntia_data.goal_usage_confirmations'::regclass)))::text;`;
const rootsLeft = (f: ReturnType<typeof fixture>) => runnerSql(`select count(*) from juntia_data.distributions where id in('${f.ids.anaRoot}','${f.ids.usRoot}','${f.ids.brunoRoot}')`);
const failure = (sql: string) => {
  try { runnerSql(sql); } catch (error) {
    const e = error as { stdout?: unknown; stderr?: unknown };
    return { stdout: String(e.stdout ?? ""), stderr: String(e.stderr ?? error) };
  }
  throw new Error("Se esperaba un rechazo");
};

it("008: postgres dueño (no superusuario en dev) y capacidad de actuar como dueño de las cinco tablas", () => {
  const role = JSON.parse(runnerSql(file("describe-role.sql")));
  const tables = (role.tables as { table: string; can_act_as_owner: boolean }[]).filter((t) => t.table.startsWith("distribution"));
  expect(tables.map((t) => t.table).sort()).toEqual(["distribution_allocations", "distribution_provision_marks", "distribution_revisions", "distribution_shared_figures", "distributions"]);
  expect(tables.every((t) => t.can_act_as_owner)).toBe(true);
  if (isDevTarget()) { expect(role.current_user).toBe("postgres"); expect(role.superuser).toBe(false); }
}, TIMEOUT);

it("008: con Recurrentes y P0-3 en la misma carga, cada inicio encuentra su indicador apagado, la historia se carga tal cual y todo queda activo", () => {
  const f = fixture();
  const dump = [...goalRows, recurringRow, distributionDump(f)].join("\n");
  const ordered = orderRestoreData(dump);
  // Los tres protocolos, anidados: el de la distribución, último en empezar y primero en terminar.
  const at = (text: string) => ordered.indexOf(text);
  expect(at(file("recurring-load-start.sql"))).toBeLessThan(at(file("distribution-load-start.sql")));
  expect(at(file("distribution-load-end.sql"))).toBeLessThan(at(file("recurring-load-end.sql")));
  expect(at(file("recurring-load-end.sql"))).toBeLessThan(at(file("planning-load-end.sql")));
  const count = (table: string) => f.rows.filter((r: { table: string }) => r.table === "juntia_data." + table).length;
  const result = runnerSql(`\\set VERBOSITY terse\nbegin;${locks}${load(users, ordered)}set constraints all immediate;
    ${flags}
    select json_build_object('roots',(select count(*) from juntia_data.distributions where id in('${f.ids.anaRoot}','${f.ids.usRoot}','${f.ids.brunoRoot}')),
     'revisions',(select count(*) from juntia_data.distribution_revisions where distribution_id in('${f.ids.anaRoot}','${f.ids.usRoot}','${f.ids.brunoRoot}')),
     'historical',(select count(*) from juntia_data.distribution_revisions where distribution_id in('${f.ids.anaRoot}','${f.ids.usRoot}','${f.ids.brunoRoot}')
       and month<juntia_private.month_bogota(clock_timestamp())),
     'allocations',(select count(*) from juntia_data.distribution_allocations a join juntia_data.distribution_revisions r on r.id=a.revision_id
       where r.distribution_id in('${f.ids.anaRoot}','${f.ids.usRoot}','${f.ids.brunoRoot}')),
     'marks',(select count(*) from juntia_data.distribution_provision_marks a join juntia_data.distribution_revisions r on r.id=a.revision_id
       where r.distribution_id in('${f.ids.anaRoot}','${f.ids.usRoot}','${f.ids.brunoRoot}')),
     'figures',(select count(*) from juntia_data.distribution_shared_figures where user_id in('${ana}','${bruno}')),
     'rule',(select count(*) from juntia_data.recurring_rules where id='${rule}'))::text;
    rollback;`);
  const lines = result.split(/\r?\n/);
  expect(JSON.parse(lines.at(-2)!)).toEqual({ distribution: "off", recurring: "off", triggers: 16, goalTriggersDisabled: 0 });
  expect(JSON.parse(lines.at(-1)!)).toEqual({ roots: 3, revisions: count("distribution_revisions"), historical: count("distribution_revisions"),
    allocations: count("distribution_allocations"), marks: count("distribution_provision_marks"), figures: count("distribution_shared_figures"), rule: 1 });
  expect(rootsLeft(f)).toBe("0");
}, TIMEOUT);

it("008 · control 1: con los dos módulos, el indicador de cada uno no cambia el comportamiento del otro", () => {
  // Solo el inicio de la distribución: el ancla de Recurrentes sigue rechazando una regla con el ancla vieja.
  expect(() => runnerSql(`\\set VERBOSITY terse\nbegin;${wrap(setup() + file("distribution-load-start.sql") + recurringRow)}rollback;`)).toThrow(/recurrenceInvalid/);
  // Solo el inicio de Recurrentes: la distribución sigue rechazando una revisión histórica.
  const f = fixture();
  const historical = orderRestoreData(distributionDump(f)).split("\n").filter((line) => /^INSERT INTO juntia_data\.distribution(?:s|_revisions) /.test(line)).join("\n");
  expect(() => runnerSql(`\\set VERBOSITY terse\nbegin;${wrap(setup() + file("recurring-load-start.sql") + historical)}rollback;`)).toThrow(/distributionMonthChanged/);
  // Los dos encendidos: apagar el de la distribución deja el de Recurrentes encendido, y al revés.
  const both = runnerSql(`\\set VERBOSITY terse\nbegin;${wrap(file("recurring-load-start.sql") + file("distribution-load-start.sql") + file("distribution-load-end.sql"))}
    select coalesce(current_setting('juntia.restore_load',true),'')||'|'||coalesce(current_setting('juntia.distribution_restore_load',true),'');
    ${wrap(file("recurring-load-end.sql"))}
    select coalesce(current_setting('juntia.restore_load',true),'')||'|'||coalesce(current_setting('juntia.distribution_restore_load',true),'');
    rollback;`);
  expect(both.split(/\r?\n/).slice(-2)).toEqual(["on|off", "off|off"]);
}, TIMEOUT);

it("008 · control 2: sin el drenado (un final alterado en la prueba), el set constraints all immediate final rechaza las revisiones históricas", () => {
  const f = fixture();
  const end = file("distribution-load-end.sql");
  const undrained = end.split("\n").filter((line) => !/^SET CONSTRAINTS/i.test(line)).join("\n");
  expect(undrained).not.toBe(end);
  const ordered = orderRestoreData(distributionDump(f));
  expect(ordered).toContain(end);
  const altered = ordered.replace(end, undrained);
  // El mismo SQL sin alterar se carga: la diferencia es solo el drenado.
  runnerSql(`\\set VERBOSITY terse\nbegin;${locks}${load(setup(), ordered)}set constraints all immediate;rollback;`);
  const { stderr } = failure(`\\set VERBOSITY verbose\nbegin;${locks}${load(setup(), altered)}set constraints all immediate;commit;`);
  expect(restoreDiagnostic(stderr).sqlstate).toBe("JT602");
  expect(rootsLeft(f)).toBe("0");
}, TIMEOUT);

it("008 · control 3: el drenado no adelanta una restricción diferida de otro módulo con una violación pendiente; la carga falla al final, por ella", () => {
  const f = fixture();
  // La FK diferida de trazabilidad de P0 con una violación pendiente, antes de la carga.
  const orphan = `insert into juntia_data.transactions(id,type,created_by,owner_user_id,amount_minor,category_id,transaction_date,moved_to_transaction_id)
   values('8d8d8d8d-dddd-4ddd-8ddd-000000000001','expense','${ana}','${ana}',10000,'transport','2026-10-03','8d8d8d8d-dddd-4ddd-8ddd-000000000002');`;
  const { stdout, stderr } = failure(`\\set VERBOSITY verbose\nbegin;${locks}${load(setup() + orphan, orderRestoreData(distributionDump(f)), false)}
    select 'carga-y-drenado-sin-error';
    set constraints all immediate;commit;`);
  expect(stdout).toContain("carga-y-drenado-sin-error");
  expect(restoreDiagnostic(stderr).sqlstate).toBe("23503");
  expect(rootsLeft(f)).toBe("0");
}, TIMEOUT);

it("008 · control 4: con el indicador ya apagado una revisión histórica más falla, y un inicio con el indicador encendido de antemano falla con RESTORE_PROTOCOL", () => {
  const f = fixture();
  const ordered = orderRestoreData(distributionDump(f));
  const extra = `insert into juntia_data.distribution_revisions(distribution_id,seq,part,op,kind,written_month,recorded_at,month,base_mode,created_by)
   values('${f.ids.brunoRoot}',2,1,'from_this_month','standing','2026-11-01','2026-11-03 15:00:00+00','2026-11-01','none','${bruno}');`;
  expect(() => runnerSql(`\\set VERBOSITY terse\nbegin;${locks}${load(setup(), ordered)}${extra}rollback;`)).toThrow(/distributionMonthChanged/);
  const preset = "select pg_catalog.set_config('juntia.distribution_restore_load','on',true);";
  expect(() => runnerSql(`\\set VERBOSITY terse\nbegin;${locks}${load(setup() + preset, ordered)}rollback;`))
    .toThrow(/RESTORE_PROTOCOL: propiedades iniciales inesperadas \(Distribución\)/);
  expect(rootsLeft(f)).toBe("0");
}, TIMEOUT);

// N12 en integración: la misma copia alterada que usa el ensayo, rechazada por su invariante o por su restricción.
const constraintCause: Record<string, RegExp> = { "revision-shape": /check constraint/, "goal-context": /distributionContextMismatch/, "duplicate-destination": /unique constraint/ };
for (const [kind, marker] of Object.entries(distributionCorruptions)) it(`008 · N12: rechaza la copia ${kind} y el rollback no deja nada`, () => {
  const f = fixture();
  const dump = corruptDistributionDump(distributionDump(f), f, kind);
  expect(() => runnerSql(`\\set VERBOSITY terse\nbegin;${locks}${load(setup(), orderRestoreData(dump))}set constraints all immediate;commit;`))
    .toThrow(marker ? new RegExp("RESTORE_INVARIANTS: " + marker) : constraintCause[kind]);
  expect(rootsLeft(f)).toBe("0");
}, TIMEOUT);
