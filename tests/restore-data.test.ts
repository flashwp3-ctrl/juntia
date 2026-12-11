// @vitest-environment node
// T026a/b: formato del respaldo intacto, literales opacos y orden de carga.
import {expect,it} from "vitest";
import {readFileSync} from "node:fs";
it("T026b: conserva RLS activa en la copia de carga, también para triggers membership",async()=>{
  const {orderRestoreData}=await import("../scripts/order-restore-data.mjs");
  const sql=orderRestoreData("SET row_security = off;\nINSERT INTO juntia_data.groups (id) VALUES ('g');");
  expect(sql).toContain("SET row_security = on;");
  expect(sql).not.toContain("SET row_security = off;");
  const header="SELECT pg_catalog.set_config('search_path', '', false);";expect(orderRestoreData(header)).toContain(header);
});
it("T026a: los tres límites del stack local/CI son 1000",()=>{
  const config=readFileSync("supabase/config.toml","utf8").split("[auth.rate_limit]")[1].split("\n[")[0];
  for(const key of ["sign_in_sign_ups","token_refresh","token_verifications"]) expect(config).toMatch(new RegExp(`^${key} = 1000$`,"m"));
});
it("ordena tablas y join_order, conserva exactamente los literales del dump",async()=>{
  const {orderRestoreData}=await import("../scripts/order-restore-data.mjs");
  const malicious="INSERT INTO juntia_data.transactions (description) VALUES (E'coma, ; \\\\ ruta \\' y ''comilla''\n-- Name: falso\nINSERT INTO auth.users');";
  const statements=[malicious,
    "INSERT INTO juntia_data.group_members (group_id, user_id, join_order) VALUES ('g','b',2) ON CONFLICT DO NOTHING;",
    "INSERT INTO juntia_data.groups (id) VALUES ('g') ON CONFLICT DO NOTHING;",
    "INSERT INTO juntia_data.group_members (group_id, user_id, join_order) VALUES ('g','a',1) ON CONFLICT DO NOTHING;",
    "INSERT INTO auth.users (id) VALUES ('a') ON CONFLICT DO NOTHING;"];
  const ordered=orderRestoreData("SET statement_timeout = 0;\n"+statements.join("\n"));
  expect(ordered.indexOf("INSERT INTO auth.users (id)")).toBeLessThan(ordered.indexOf("INSERT INTO juntia_data.groups"));
  expect(ordered.indexOf("VALUES ('g','a',1)")).toBeLessThan(ordered.indexOf("VALUES ('g','b',2)"));
  expect(ordered.indexOf("VALUES ('g','b',2)")).toBeLessThan(ordered.indexOf(malicious));
  for(const statement of statements) expect(ordered).toContain(statement);
});
it("rechaza formatos inesperados y literales incompletos antes de ejecutar SQL",async()=>{
  const {orderRestoreData}=await import("../scripts/order-restore-data.mjs");
  for(const sql of ["COPY juntia_data.groups FROM stdin;", "UPDATE juntia_data.goal_usage_confirmations SET status='approved';", "DELETE FROM juntia_data.goal_ledger_entries;", "INSERT INTO juntia_data.goal_usage_confirmations (id,status) VALUES('x','approved') ON CONFLICT (id) DO UPDATE SET status='approved';", "INSERT INTO evil.groups(id) VALUES(1);", "INSERT INTO juntia_data.groups(id) VALUES('sin cierre);"]) expect(()=>orderRestoreData(sql)).toThrow();
});
it("conserva valores arbitrarios como datos al reordenar, incluidos comillas y saltos",async()=>{
  const {orderRestoreData}=await import("../scripts/order-restore-data.mjs");
  for(const value of ["", "'", "\\", "\n", "á 🧾", "-- comentario;", "/* bloque */", "$tag$;", '"', ...Array.from({length:100},(_,i)=>String.fromCodePoint(32+i)+"\\'\n;texto")]){
    const literal="E'"+value.replaceAll('\\','\\\\').replaceAll("'","''")+"'";
    const row=`INSERT INTO juntia_data.transactions (description) VALUES (${literal});`;
    expect(orderRestoreData(row+"\nINSERT INTO juntia_data.groups (id) VALUES ('g');")).toContain(row);
  }
});

it("004: carga las seis tablas, conserva filas y acota explícitamente el protocolo",async()=>{
 const {orderRestoreData}=await import("../scripts/order-restore-data.mjs");
 const {planningRestoreFixture,planningDump}=await import("./support/restore-planning.mjs");
 const f=planningRestoreFixture({owner:"88888888-1111-4111-8111-111111111111",member:"88888888-2222-4222-8222-222222222222",group:"88888888-aaaa-4aaa-8aaa-aaaaaaaaaaaa"});
 const dump=planningDump(f),ordered=orderRestoreData(dump);
 for(const line of dump.split("\n"))expect(ordered).toContain(line);
 expect(ordered.indexOf(f.ids.returnedUse+"'")).toBeLessThan(ordered.lastIndexOf(f.ids.void+"'"));
 for(const name of ["goal_ledger_guard","goal_allocation_guard","goal_confirmation_guard","goal_void_reactivate"]){expect(ordered).toContain("DISABLE TRIGGER "+name);expect(ordered).toContain("ENABLE TRIGGER "+name);}
 expect(ordered).not.toMatch(/DISABLE TRIGGER ALL|session_replication_role/i);
 expect(ordered).toContain("ALTER CONSTRAINT goal_ledger_entries_confirmation_id_fkey NOT DEFERRABLE");
});

it("004: cada corrupción del drill altera solo las filas sintéticas previstas",async()=>{
 const {planningRestoreFixture,planningDump,planningCorruptions,corruptPlanningFixture,corruptPlanningDump,planningRowSql}=await import("./support/restore-planning.mjs");
 const f=planningRestoreFixture({owner:"88888888-1111-4111-8111-111111111111",member:"88888888-2222-4222-8222-222222222222",group:"88888888-aaaa-4aaa-8aaa-aaaaaaaaaaaa"});
 const dump=planningDump(f)+"\nINSERT INTO juntia_data.profiles (display_name) VALUES ('Otro fixture intacto');";
 for(const rule of Object.keys(planningCorruptions)){
  const changed=corruptPlanningDump(dump,f,rule),expected=corruptPlanningFixture(f,rule);
  expect(changed,rule).not.toBe(dump);expect(changed).toContain("VALUES ('Otro fixture intacto')");
  for(const row of expected.rows)expect(changed,rule).toContain(planningRowSql(row));
 }
});
it("004: el protocolo comprueba FK tras ENABLE y rechaza SET de replicación",async()=>{
 const {orderRestoreData}=await import("../scripts/order-restore-data.mjs");
 for(const statement of ['SET session_replication_role = replica;','SET LOCAL "session_replication_role" = replica;',"SELECT pg_catalog.set_config('session_replication_role','replica',false);"])expect(()=>orderRestoreData(statement)).toThrow();
 const sql=orderRestoreData("INSERT INTO juntia_data.budgets (id) VALUES ('g');");
 expect(sql.lastIndexOf("SET CONSTRAINTS ALL IMMEDIATE")).toBeGreaterThan(sql.lastIndexOf("ENABLE TRIGGER"));
 expect(sql.lastIndexOf("NOT DEFERRABLE")).toBeGreaterThan(sql.lastIndexOf("ENABLE TRIGGER"));
});

// 006 · T041 (research R15; protocolo autorizado por los fundadores el 30 nov 2026, «autoriza»; AGENTS §17). La carga de
// Planes ordena gastos → planes → etiquetas → auditoría, suspende por nombre solo los dos triggers de la etiqueta que
// rechazarían filas históricas (gasto anulado, plan cerrado), dentro de la transacción de carga, y los reactiva antes de
// comprobar las restricciones y los invariantes. Las etiquetas se cargan tal cual: sin relevo ni eventos nuevos.
it("006: carga outings y outing_transactions en orden y acota el protocolo a los dos triggers de la etiqueta",async()=>{
 const {orderRestoreData}=await import("../scripts/order-restore-data.mjs");
 const statements=[
  "INSERT INTO juntia_data.audit_events (id, entity_type) VALUES ('e','outing_tag');",
  "INSERT INTO juntia_data.outing_transactions (transaction_id, outing_id) VALUES ('t','o');",
  "INSERT INTO juntia_data.outings (id, status) VALUES ('o','closed');",
  "INSERT INTO juntia_data.transactions (id, status) VALUES ('t','voided');",
 ];
 const ordered=orderRestoreData(statements.join("\n"));
 for(const statement of statements)expect(ordered).toContain(statement);
 const at=(text:string)=>ordered.indexOf(text);
 expect(at("INSERT INTO juntia_data.transactions")).toBeLessThan(at("INSERT INTO juntia_data.outings"));
 expect(at("INSERT INTO juntia_data.outings")).toBeLessThan(at("INSERT INTO juntia_data.outing_transactions"));
 expect(at("INSERT INTO juntia_data.outing_transactions")).toBeLessThan(at("INSERT INTO juntia_data.audit_events"));
 for(const name of ["outing_tags_compatible","outing_tags_closed_guard"]){
  expect(at("DISABLE TRIGGER "+name)).toBeGreaterThan(-1);
  expect(at("DISABLE TRIGGER "+name)).toBeLessThan(at("INSERT INTO juntia_data.outing_transactions"));
  expect(ordered.lastIndexOf("ENABLE TRIGGER "+name)).toBeGreaterThan(at("INSERT INTO juntia_data.outing_transactions"));
 }
 // Ni el trigger de auditoría de la cascada (no se dispara al insertar) ni el de sin update se tocan; nada global.
 expect(ordered).not.toMatch(/(?:DISABLE|ENABLE) TRIGGER (?:outing_tags_cascade_audit|outing_tags_no_update)|DISABLE TRIGGER ALL|session_replication_role/i);
 expect(ordered.lastIndexOf("SET CONSTRAINTS ALL IMMEDIATE")).toBeGreaterThan(ordered.lastIndexOf("ENABLE TRIGGER outing_tags_closed_guard"));
 // Sin filas de Planes, el protocolo no aparece.
 expect(orderRestoreData("INSERT INTO juntia_data.groups (id) VALUES ('g');")).not.toContain("outing_tags");
});
// 007 · PR B · T083 (research R14; data-model §8; F141-12): el restaurador conoce home_dismissals y la carga después de
// profiles (su user_id referencia a la persona), sin suspender ningún trigger. Es preferencia de interfaz, no dinero.
it("007 B: carga home_dismissals después de profiles, con sus literales intactos y sin protocolo de triggers",async()=>{
 const {orderRestoreData}=await import("../scripts/order-restore-data.mjs");
 const statements=[
  "INSERT INTO juntia_data.home_dismissals (user_id, context, acknowledged, dismissed_at) VALUES ('u','me','[{\"rule_id\": \"r\", \"position\": 1, \"entered_at\": \"2026-12-01T05:00:00.000000Z\"}]','2026-12-02 10:00:00+00');",
  "INSERT INTO juntia_data.profiles (user_id) VALUES ('u');",
  "INSERT INTO auth.users (id) VALUES ('u');",
 ];
 const ordered=orderRestoreData(statements.join("\n"));
 for(const statement of statements)expect(ordered).toContain(statement);
 const at=(text:string)=>ordered.indexOf(text);
 expect(at("INSERT INTO auth.users")).toBeLessThan(at("INSERT INTO juntia_data.profiles"));
 expect(at("INSERT INTO juntia_data.profiles")).toBeLessThan(at("INSERT INTO juntia_data.home_dismissals"));
 expect(ordered).not.toMatch(/(?:DISABLE|ENABLE) TRIGGER|session_replication_role/i);
});
// 007 · PR C · T109 (research R14; ADR-019 §10): el restaurador conoce capture_presets y la carga después de categories y
// de groups (su categoría, su grupo y sus personas), antes de audit_events (sus eventos), sin suspender ningún trigger.
it("007 C: carga capture_presets después de categories y groups y antes de audit_events, con sus literales intactos",async()=>{
 const {orderRestoreData}=await import("../scripts/order-restore-data.mjs");
 const statements=[
  "INSERT INTO juntia_data.audit_events (id, actor_user_id, entity_type, entity_id, action) VALUES ('e','u','capture_preset','p','create');",
  "INSERT INTO juntia_data.capture_presets (id, group_id, kind, name, category_id, payer_user_id, split_mode, parts, created_by, updated_by) VALUES ('p','g','expense','Mercado de la semana','market','u','amount','{\"u\": \"10000000\", \"v\": \"8000000\"}','u','u');",
  "INSERT INTO juntia_data.groups (id) VALUES ('g');",
  "INSERT INTO juntia_data.categories (id) VALUES ('market');",
  "INSERT INTO auth.users (id) VALUES ('u');",
 ];
 const ordered=orderRestoreData(statements.join("\n"));
 for(const statement of statements)expect(ordered).toContain(statement);
 const at=(text:string)=>ordered.indexOf(text);
 expect(at("INSERT INTO juntia_data.categories")).toBeLessThan(at("INSERT INTO juntia_data.capture_presets"));
 expect(at("INSERT INTO juntia_data.groups")).toBeLessThan(at("INSERT INTO juntia_data.capture_presets"));
 expect(at("INSERT INTO auth.users")).toBeLessThan(at("INSERT INTO juntia_data.capture_presets"));
 expect(at("INSERT INTO juntia_data.capture_presets")).toBeLessThan(at("INSERT INTO juntia_data.audit_events"));
 expect(ordered).not.toMatch(/(?:DISABLE|ENABLE) TRIGGER|session_replication_role/i);
});
// 008 · T039 (ADR-021 §7.4; research R11; protocolo autorizado por F-2, «Sí, ya lo autoriza (Recomendado)», Alejandro,
// 10 dic 2026; AGENTS §17): las cinco tablas de la distribución en su orden y su protocolo de carga, compuesto con los de
// los demás módulos: inicio al final de los inicios y final al principio de los finales.
const distributionTables=["distributions","distribution_revisions","distribution_allocations","distribution_provision_marks","distribution_shared_figures"];
it("008: carga las cinco tablas en su orden, después de groups, group_members, savings_goals, Recurrentes y Atajos, y antes de audit_events",async()=>{
 const {orderRestoreData}=await import("../scripts/order-restore-data.mjs");
 const statements=[
  "INSERT INTO juntia_data.audit_events (id, entity_type) VALUES ('e','distribution');",
  ...[...distributionTables].reverse().map(t=>`INSERT INTO juntia_data.${t} (id) VALUES ('${t}');`),
  "INSERT INTO juntia_data.capture_presets (id) VALUES ('p');",
  "INSERT INTO juntia_data.recurring_occurrence_links (occurrence_id) VALUES ('o');",
  "INSERT INTO juntia_data.savings_goals (id) VALUES ('s');",
  "INSERT INTO juntia_data.group_members (group_id, user_id, join_order) VALUES ('g','u',1);",
  "INSERT INTO juntia_data.groups (id) VALUES ('g');",
 ];
 const ordered=orderRestoreData(statements.join("\n"));
 for(const statement of statements)expect(ordered).toContain(statement);
 const at=(table:string)=>ordered.indexOf("INSERT INTO juntia_data."+table+" ");
 for(const before of ["groups","group_members","savings_goals","recurring_occurrence_links","capture_presets"])expect(at(before)).toBeLessThan(at("distributions"));
 for(const [i,table] of distributionTables.entries())if(i>0)expect(at(distributionTables[i-1])).toBeLessThan(at(table));
 expect(at("distribution_shared_figures")).toBeLessThan(at("audit_events"));
 // Sin revisiones no hay protocolo: una raíz sola no lo emite.
 expect(ordered).toContain("juntia.distribution_restore_load");
 expect(orderRestoreData("INSERT INTO juntia_data.distributions (id) VALUES ('d');")).not.toContain("juntia.distribution_restore_load");
 expect(ordered).not.toMatch(/(?:DISABLE|ENABLE) TRIGGER (?:distribution|distributions_)|session_replication_role/i);
});
it("008: con Recurrentes, Planes y P0-3, el inicio de la distribución va al final de los inicios y su final al principio de los finales",async()=>{
 const {orderRestoreData}=await import("../scripts/order-restore-data.mjs");
 const start=readFileSync("supabase/restore/distribution-load-start.sql","utf8"),end=readFileSync("supabase/restore/distribution-load-end.sql","utf8");
 const files=Object.fromEntries(["planning","outings","recurring"].flatMap(m=>["start","end"].map(p=>[m+"-"+p,readFileSync(`supabase/restore/${m}-load-${p}.sql`,"utf8")])));
 const ordered=orderRestoreData([
  "INSERT INTO juntia_data.distribution_revisions (id) VALUES ('r');",
  "INSERT INTO juntia_data.recurring_rules (id) VALUES ('rule');",
  "INSERT INTO juntia_data.outing_transactions (transaction_id) VALUES ('t');",
  "INSERT INTO juntia_data.budgets (id) VALUES ('b');",
 ].join("\n"));
 const at=(text:string)=>{const i=ordered.indexOf(text);expect(i).toBeGreaterThan(-1);return i;};
 const firstInsert=ordered.indexOf("INSERT INTO"),lastInsert=ordered.lastIndexOf("INSERT INTO");
 // Inicios: planning, outings, recurring, distribution; todos antes de los datos.
 expect(at(files["planning-start"])).toBeLessThan(at(files["outings-start"]));
 expect(at(files["outings-start"])).toBeLessThan(at(files["recurring-start"]));
 expect(at(files["recurring-start"])).toBeLessThan(at(start));
 expect(at(start)+start.length).toBeLessThanOrEqual(firstInsert);
 // Finales: distribution, recurring, outings, planning; todos después de los datos.
 expect(at(end)).toBeGreaterThan(lastInsert);
 expect(at(end)).toBeLessThan(at(files["recurring-end"]));
 expect(at(files["recurring-end"])).toBeLessThan(at(files["outings-end"]));
 expect(at(files["outings-end"])).toBeLessThan(at(files["planning-end"]));
 // El drenado y el apagado ocurren antes del primer SET CONSTRAINTS ALL IMMEDIATE (el de planning-load-end.sql).
 expect(at(end)+end.length).toBeLessThan(ordered.indexOf("SET CONSTRAINTS ALL IMMEDIATE"));
 // Con los dos módulos, cada uno con su indicador: el de Recurrentes no aparece en los archivos de la distribución.
 expect(start+end).not.toContain("juntia.restore_load");
 expect(files["recurring-start"]+files["recurring-end"]).not.toContain("distribution_restore_load");
 // Solo Recurrentes y la distribución: los dos inicios y los dos finales, anidados.
 const two=orderRestoreData("INSERT INTO juntia_data.distribution_revisions (id) VALUES ('r');\nINSERT INTO juntia_data.recurring_rules (id) VALUES ('rule');");
 expect(two.indexOf(files["recurring-start"])).toBeLessThan(two.indexOf(start));
 expect(two.indexOf(end)).toBeLessThan(two.indexOf(files["recurring-end"]));
 expect(two).not.toContain("SET CONSTRAINTS ALL");
});
it("008: el inicio comprueba lo inicial y enciende su indicador; el final drena solo su restricción, por nombre, y después lo apaga",()=>{
 const start=readFileSync("supabase/restore/distribution-load-start.sql","utf8"),end=readFileSync("supabase/restore/distribution-load-end.sql","utf8");
 const code=(sql:string)=>sql.split("\n").filter(l=>!l.trimStart().startsWith("--")).join("\n");
 expect(code(start)).toContain("RESTORE_PROTOCOL: propiedades iniciales inesperadas (Distribución)");
 expect(code(start)).toContain("SELECT pg_catalog.set_config('juntia.distribution_restore_load','on',true);");
 expect(code(start).indexOf("RESTORE_PROTOCOL")).toBeLessThan(code(start).indexOf("set_config('juntia.distribution_restore_load','on',true)"));
 const body=code(end),drain="SET CONSTRAINTS juntia_data.distribution_revisions_month_final IMMEDIATE;",back="SET CONSTRAINTS juntia_data.distribution_revisions_month_final DEFERRED;",
  off="SELECT pg_catalog.set_config('juntia.distribution_restore_load','off',true);";
 expect(body.indexOf(drain)).toBeGreaterThan(-1);
 expect(body.indexOf(drain)).toBeLessThan(body.indexOf(back));
 expect(body.indexOf(back)).toBeLessThan(body.indexOf(off));
 expect(body.indexOf(off)).toBeLessThan(body.indexOf("RESTORE_PROTOCOL: indicador de Distribución activo"));
 // Nunca ALL, nunca suspender un trigger, nunca otro indicador.
 for(const sql of [code(start),body])expect(sql).not.toMatch(/SET CONSTRAINTS ALL|DISABLE TRIGGER|ENABLE TRIGGER|session_replication_role|juntia\.restore_load/i);
 // check-invariants.sql comprueba el indicador apagado y los invariantes de §7.4.
 const invariants=readFileSync("supabase/restore/check-invariants.sql","utf8");
 for(const marker of ["distribution-restore-flag","distribution-root","distribution-seq","distribution-part","distribution-written-month","distribution-recorded-at",
  "distribution-shared-figure","distribution-goal-context","distribution-unique"])expect(invariants).toContain("RESTORE_INVARIANTS: "+marker);
});
it("008: cada corrupción del ensayo (N12) altera solo las filas sintéticas previstas y conserva el resto del dump",async()=>{
 const {distributionRestoreFixture,distributionDump,distributionCorruptions,corruptDistributionFixture,corruptDistributionDump,distributionRowSql}=await import("./support/restore-distribution.mjs");
 const f=distributionRestoreFixture({owner:"8d8d8d8d-1111-4111-8111-111111111111",member:"8d8d8d8d-2222-4222-8222-222222222222",group:"8d8d8d8d-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  privateGoal:"8d8d8d8d-bbbb-4bbb-8bbb-000000000001",sharedGoal:"8d8d8d8d-bbbb-4bbb-8bbb-000000000002"});
 const dump=distributionDump(f)+"\nINSERT INTO juntia_data.profiles (display_name) VALUES ('Otro fixture intacto');";
 expect(Object.keys(distributionCorruptions).length).toBeGreaterThanOrEqual(6);
 for(const rule of Object.keys(distributionCorruptions)){
  const changed=corruptDistributionDump(dump,f,rule),expected=corruptDistributionFixture(f,rule);
  expect(changed,rule).not.toBe(dump);expect(changed).toContain("VALUES ('Otro fixture intacto')");
  for(const row of expected.rows)expect(changed,rule).toContain(distributionRowSql(row));
 }
 // La fixture: historia anterior al mes real, «Quitar ajuste», «Desde este mes» de dos revisiones y una cifra sin pareja.
 const revisions=f.rows.filter((r:{table:string})=>r.table==="juntia_data.distribution_revisions").map((r:{values:Record<string,unknown>})=>r.values);
 expect(revisions.map((r:Record<string,unknown>)=>r.op)).toEqual(expect.arrayContaining(["clear_adjustment","from_this_month","future_adjustment","only_this_month","create"]));
 expect(revisions.filter((r:Record<string,unknown>)=>r.part===2)).toHaveLength(1);
 expect(f.rows.some((r:{table:string;values:Record<string,unknown>})=>r.table==="juntia_data.distribution_shared_figures"&&r.values.group_id===null)).toBe(true);
});
