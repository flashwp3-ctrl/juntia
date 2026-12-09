// 007 · PR C · T103 — Atajos de captura · integración de servidor (contracts/ci.md, `presets.test.ts`; ADR-019).
//
// Con las funciones reales de 20261210120000_capture_presets.sql, por PostgREST (cada cliente con su sesión):
// - el tope (P1): dos altas simultáneas, privadas o de la pareja (una de cada persona), nunca lo superan; cada tope cuenta
//   solo su contexto;
// - los reintentos idempotentes de las dos altas, también cuando el tope se alcanzó entre el intento y el reintento;
// - crear desde un movimiento (P2, P3): la copia es la lista cerrada, el importe empieza vacío y el movimiento no cambia;
// - ninguna fuga de lo privado ajeno (SC-003, FR-061): listas, exportación, errores y metadatos, con Sara, Tomás y Ana;
// - la auditoría (P5, P7): edita o borra cualquiera de la pareja, y el evento sobrevive al borrado físico sin copiar campos;
// - SC-001 con y sin atajos, con el comparador completo de T014 (support/sc001.ts);
// - FR-071: un movimiento guardado desde un borrador rellenado con un atajo es igual, campo por campo, al anotado a mano.
// El ensayo de borrado está en account-deletion.test.ts («borrado manual · Atajos (007 C)») y el de restauración, sin
// duplicar filas, en restore-data.test.ts y scripts/restore-drill.sh (T109). Datos sintéticos; sin otra spec E2E (6 de 6).
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { exportTransactions } from "../../src/lib/db/export";
import { expense, rpc, setupCoupleFixtures, type Account } from "./support/couple";
import { PsqlClient } from "./support/psql-client";
import { figuresSnapshot } from "./support/sc001";
import { runnerSql } from "./support/sql";
import { createTestUser } from "./support/users";

type Preset = { id: string; scope: "me" | "couple"; kind: string; name: string; category_id: string; amount_minor: string | null; payer_user_id: string | null;
  split_mode: string | null; split_percents: number[] | null; parts: Record<string, string> | null; note: string | null; version: number };
type Failure = { code: string; message: string; details: string | null; hint: string | null };

const fixtures = setupCoupleFixtures();
let ana: Account;
const TIMEOUT = 60_000;
const today = () => runnerSql(`select (now() at time zone 'America/Bogota')::date;`);

beforeAll(async () => {
  ana = await createTestUser("Ana sin pareja");
  await rpc(ana.client, "ensure_profile", {});
});
afterAll(() => {
  if (!ana) return;
  runnerSql(`begin; set local session_replication_role='replica';
delete from juntia_data.capture_presets where created_by='${ana.id}' or owner_user_id='${ana.id}';
delete from juntia_data.audit_events where actor_user_id='${ana.id}';
delete from juntia_data.idempotency_records where actor_user_id='${ana.id}';
delete from juntia_data.transactions where created_by='${ana.id}';
commit;`);
});

const blank = { p_amount_minor: null, p_note: null, p_payer_user_id: null, p_split_mode: null, p_split_percents: null, p_parts: null };
/** Alta a mano. Sin pagador ni reparto por defecto (privado, o de la pareja sin reparto). */
const create = (client: SupabaseClient, context: "me" | "couple", name: string, extra: Record<string, unknown> = {}, key = randomUUID()) =>
  rpc(client, "create_capture_preset", { p_idempotency_key: key, p_context: context, p_kind: "expense", p_name: name, p_category_id: "transport", ...blank, ...extra }) as Promise<Preset>;
const fromTx = (client: SupabaseClient, transactionId: string, context: "me" | "couple", name: string, key = randomUUID()) =>
  rpc(client, "create_capture_preset_from_transaction", { p_idempotency_key: key, p_transaction_id: transactionId, p_context: context, p_name: name, p_amount_minor: null }) as Promise<Preset>;
/** El error de PostgREST, tal como lo ve el cliente. */
async function failure(promise: Promise<unknown>): Promise<Failure> {
  try {
    await promise;
  } catch (error) {
    const e = error as Failure;
    return { code: e.code, message: e.message, details: e.details ?? null, hint: e.hint ?? null };
  }
  throw new Error("Se esperaba un error");
}
const list = async (client: SupabaseClient) => {
  const { data, error } = await client.from("capture_presets_list").select("*").order("created_at").order("id");
  if (error) throw error;
  return data as Preset[];
};
const count = (where: string) => Number(runnerSql(`select count(*) from juntia_data.capture_presets where ${where};`));
const fill = async (client: SupabaseClient, context: "me" | "couple", from: number, to: number) => {
  for (let i = from; i <= to; i++) await create(client, context, `Relleno ${context} ${i}`);
};

describe("tope (P1): 10 privados por persona y 10 de la pareja, contados por separado", () => {
  it("dos altas privadas simultáneas no superan el tope; el de Tomás y el de la pareja no se tocan", async () => {
    const p = await fixtures.couple();
    await fill(p.sara.client, "me", 1, 9);
    const race = await Promise.allSettled([create(p.sara.client, "me", "Carrera A"), create(p.sara.client, "me", "Carrera B")]);
    expect(race.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const lost = race.find((r) => r.status === "rejected") as PromiseRejectedResult;
    expect(lost.reason).toMatchObject({ code: "JT502", message: "presetLimitReached", details: "me" });
    expect(count(`owner_user_id='${p.sara.id}'`)).toBe(10);
    // Cada tope cuenta solo su contexto.
    await expect(create(p.tomas.client, "me", "De Tomás")).resolves.toMatchObject({ scope: "me" });
    await expect(create(p.sara.client, "couple", "De la pareja")).resolves.toMatchObject({ scope: "couple" });
  }, TIMEOUT);

  it("dos altas simultáneas de la pareja, una de cada persona, no superan el tope de la pareja", async () => {
    const p = await fixtures.couple();
    for (let i = 1; i <= 9; i++) await create(i % 2 ? p.sara.client : p.tomas.client, "couple", `Relleno pareja ${i}`);
    const race = await Promise.allSettled([create(p.sara.client, "couple", "De Sara"), create(p.tomas.client, "couple", "De Tomás")]);
    expect(race.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect((race.find((r) => r.status === "rejected") as PromiseRejectedResult).reason).toMatchObject({ code: "JT502", details: "couple" });
    expect(count(`group_id='${p.groupId}'`)).toBe(10);
    // El privado sigue libre para los dos.
    await expect(create(p.sara.client, "me", "Privado de Sara")).resolves.toMatchObject({ scope: "me" });
    await expect(create(p.tomas.client, "me", "Privado de Tomás")).resolves.toMatchObject({ scope: "me" });
  }, TIMEOUT);
});

describe("reintentos idempotentes (ADR-019 §8; ADR-013 §3)", () => {
  it("las dos altas devuelven el mismo atajo, sin consumir el tope, también con el tope alcanzado entre medias; otra huella falla", async () => {
    const p = await fixtures.couple();
    const tx = await rpc(p.sara.client, "create_transaction", { p_idempotency_key: randomUUID(), p_type: "expense", p_amount_minor: "2500000", p_category_id: "market",
      p_transaction_date: today(), p_description: "Mercado" });
    const manualKey = randomUUID(), copyKey = randomUUID();
    const manual = await create(p.sara.client, "me", "Taxi", {}, manualKey);
    const copied = await fromTx(p.sara.client, tx.id, "me", "Mercado", copyKey);
    expect(await create(p.sara.client, "me", "Taxi", {}, manualKey)).toEqual(manual);
    expect(await fromTx(p.sara.client, tx.id, "me", "Mercado", copyKey)).toEqual(copied);
    expect(count(`owner_user_id='${p.sara.id}'`)).toBe(2);
    // El tope se alcanza después del primer intento: el reintento devuelve lo guardado, no presetLimitReached.
    await fill(p.sara.client, "me", 3, 10);
    expect(await failure(create(p.sara.client, "me", "Uno más"))).toMatchObject({ code: "JT502" });
    expect(await create(p.sara.client, "me", "Taxi", {}, manualKey)).toEqual(manual);
    expect(await fromTx(p.sara.client, tx.id, "me", "Mercado", copyKey)).toEqual(copied);
    expect(count(`owner_user_id='${p.sara.id}'`)).toBe(10);
    // La misma clave con otra huella: su error propio.
    expect(await failure(create(p.sara.client, "me", "Taxi nocturno", {}, manualKey))).toMatchObject({ code: "JT008" });
    expect(await failure(fromTx(p.sara.client, tx.id, "me", "Otro nombre", copyKey))).toMatchObject({ code: "JT008" });
  }, TIMEOUT);
});

describe("crear desde un movimiento (FR-073; P2, P3)", () => {
  it("copia solo la lista cerrada, con el importe vacío; «Solo yo» sin pagador ni reparto, «La pareja» con los del gasto (por importe, solo el pagador)", async () => {
    const p = await fixtures.couple();
    const priv = await rpc(p.sara.client, "create_transaction", { p_idempotency_key: randomUUID(), p_type: "expense", p_amount_minor: "4500000", p_category_id: "market",
      p_transaction_date: today(), p_description: "Mercado del barrio" });
    const byAmount = await rpc(p.sara.client, "create_shared_expense", expense(p, { p_amount_minor: "1000000", p_category_id: "restaurants", p_transaction_date: today(),
      p_description: "Cena", p_split_mode: "amount", p_parts: { [p.sara.id]: "700000", [p.tomas.id]: "300000" } }));
    const byPercent = await rpc(p.tomas.client, "create_shared_expense", expense(p, { p_amount_minor: "2000000", p_category_id: "services", p_transaction_date: today(),
      p_description: null, p_payer_user_id: p.tomas.id, p_split_mode: "percent", p_split_percents: [60, 40],
      // ADR-002: los porcentajes van por join_order (Sara invitó: 1); las partes las calcula el cliente, como Anotar.
      p_parts: { [p.sara.id]: "1200000", [p.tomas.id]: "800000" } }));
    const source = (id: string) => runnerSql(`select jsonb_build_object('t',(select to_jsonb(t) from juntia_data.transactions t where id='${id}'),
 'parts',(select jsonb_agg(to_jsonb(a) order by user_id) from juntia_data.transaction_allocations a where transaction_id='${id}'))::text;`);
    const before = [priv.id, byAmount.id, byPercent.id].map(source);

    const row = (id: string) => JSON.parse(runnerSql(`select to_jsonb(p)-array['id','created_at','updated_at']::text[] from juntia_data.capture_presets p where id='${id}';`));
    const base = { kind: "expense", amount_minor: null, version: 1, created_by: p.sara.id, updated_by: p.sara.id };
    const mine = { ...base, owner_user_id: p.sara.id, group_id: null, payer_user_id: null, split_mode: null, split_percents: null, parts: null };
    expect(row((await fromTx(p.sara.client, priv.id, "me", "Mercado")).id)).toEqual({ ...mine, name: "Mercado", category_id: "market", note: "Mercado del barrio" });
    // De un gasto de la pareja con «Solo yo»: nunca su pagador ni su reparto.
    expect(row((await fromTx(p.sara.client, byAmount.id, "me", "Cena")).id)).toEqual({ ...mine, name: "Cena", category_id: "restaurants", note: "Cena" });
    // Con «La pareja» (la acción explícita), el pagador y el reparto del gasto. De uno por importe, solo el pagador: el
    // reparto se elige al anotar (decisión de Alejandro del 9 dic 2026, «Copiar pagador, no el reparto»).
    const couple = { ...base, owner_user_id: null, group_id: p.groupId };
    expect(row((await fromTx(p.sara.client, byAmount.id, "couple", "Cena juntos")).id)).toEqual({ ...couple, name: "Cena juntos", category_id: "restaurants", note: "Cena",
      payer_user_id: p.sara.id, split_mode: null, split_percents: null, parts: null });
    expect(row((await fromTx(p.sara.client, byPercent.id, "couple", "Servicios")).id)).toEqual({ ...couple, name: "Servicios", category_id: "services", note: null,
      payer_user_id: p.tomas.id, split_mode: "percent", split_percents: [60, 40], parts: null });
    // De un movimiento privado con «La pareja»: no hay reparto que copiar.
    expect(row((await fromTx(p.sara.client, priv.id, "couple", "Mercado juntos")).id)).toEqual({ ...couple, name: "Mercado juntos", category_id: "market",
      note: "Mercado del barrio", payer_user_id: null, split_mode: null, split_percents: null, parts: null });
    // El movimiento de origen no cambia.
    expect([priv.id, byAmount.id, byPercent.id].map(source)).toEqual(before);
  }, TIMEOUT);

  it("un movimiento ajeno, anulado o inventado responde igual (FR-061)", async () => {
    const p = await fixtures.couple();
    const priv = await rpc(p.sara.client, "create_transaction", { p_idempotency_key: randomUUID(), p_type: "expense", p_amount_minor: "4500000", p_category_id: "market",
      p_transaction_date: today(), p_description: "Solo de Sara" });
    const shared = await rpc(p.sara.client, "create_shared_expense", expense(p, { p_transaction_date: today() }));
    const invented = await failure(fromTx(p.tomas.client, randomUUID(), "me", "Inventado"));
    expect(invented).toMatchObject({ code: "JT010" });
    expect(await failure(fromTx(p.tomas.client, priv.id, "me", "Ajeno"))).toEqual(invented);
    expect(await failure(fromTx(ana.client, shared.id, "me", "De otra pareja"))).toEqual(invented);
    await rpc(p.sara.client, "void_transaction", { p_idempotency_key: randomUUID(), p_transaction_id: priv.id, p_expected_version: 1, p_reason: "delete" });
    expect(await failure(fromTx(p.sara.client, priv.id, "me", "Anulado"))).toEqual(invented);
    expect(count(`created_by in('${p.sara.id}','${p.tomas.id}','${ana.id}')`)).toBe(0);
  }, TIMEOUT);
});

describe("ninguna fuga de lo privado ajeno (SC-003; FR-061)", () => {
  it("listas, exportación, errores y metadatos, con Sara, Tomás y Ana", async () => {
    const p = await fixtures.couple();
    const secret = await create(p.sara.client, "me", "Regalo sorpresa", { p_note: "Solo para Sara", p_amount_minor: "3456700" });
    const ours = await create(p.tomas.client, "couple", "Mercado compartido", { p_category_id: "market", p_payer_user_id: p.tomas.id, p_split_mode: "equal" });
    // P4 y la RLS: Tomás ve solo el de la pareja; Ana, nada.
    expect((await list(p.sara.client)).map((x) => x.id).sort()).toEqual([secret.id, ours.id].sort());
    expect((await list(p.tomas.client)).map((x) => x.id)).toEqual([ours.id]);
    expect(await list(ana.client)).toEqual([]);
    // Exportación: Tomás tiene el de la pareja y nada de Sara; ningún identificador en la colección.
    const tomas = JSON.parse((await exportTransactions(p.tomas.client, "json")).body);
    expect(tomas.capture_presets.map((x: { name: string }) => x.name)).toEqual(["Mercado compartido"]);
    for (const leak of ["Regalo sorpresa", "Solo para Sara", "3456700", secret.id]) expect(JSON.stringify(tomas)).not.toContain(leak);
    const sara = JSON.parse((await exportTransactions(p.sara.client, "json")).body);
    expect(sara.capture_presets.map((x: { name: string }) => x.name).sort()).toEqual(["Mercado compartido", "Regalo sorpresa"]);
    expect(Object.keys(sara).at(-1)).toBe("capture_presets");
    for (const record of sara.capture_presets) {
      expect(["me", "us"]).toContain(record.context);
      for (const field of ["id", "version", "created_by", "updated_by", "owner_user_id", "group_id", "payer_user_id", "category_id"]) expect(record).not.toHaveProperty(field);
    }
    // Menor 8 de la revisión del PR #167 (R14; T108): el CSV lleva las mismas filas, con record_type «capture_presets», la
    // persona por su nombre y ningún UUID; outing_name sigue siendo la última columna. Tomás no ve nada privado de Sara.
    // Con un lector RFC 4180 (comillas, comas y saltos de línea dentro de una celda), no con split(",").
    const parseCsv = (text: string) => {
      const rows: string[][] = [[]];
      let cell = "", quoted = false;
      for (let i = 0; i < text.length; i++) {
        const c = text[i]!;
        if (quoted) {
          if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c;
        } else if (c === '"') quoted = true;
        else if (c === ",") { rows.at(-1)!.push(cell); cell = ""; }
        else if (c === "\r" && text[i + 1] === "\n") { rows.at(-1)!.push(cell); cell = ""; rows.push([]); i++; }
        else cell += c;
      }
      if (cell !== "" || rows.at(-1)!.length > 0) rows.at(-1)!.push(cell);
      return rows.filter((row) => row.length > 0);
    };
    const csv = async (client: typeof p.sara.client) => {
      const body = (await exportTransactions(client, "csv")).body.replace(/^\uFEFF/, "");
      const [columns, ...rows] = parseCsv(body);
      return { columns: columns!, body, presets: rows.filter((cells) => cells[columns!.indexOf("record_type")] === "capture_presets")
        .map((cells) => Object.fromEntries(columns!.map((column, i) => [column, cells[i]]))) };
    };
    const saraCsv = await csv(p.sara.client);
    expect(saraCsv.columns.at(-1)).toBe("outing_name");
    for (const column of ["context", "kind", "name", "category", "category_name", "payer", "split_mode", "note"]) expect(saraCsv.columns).toContain(column);
    for (const column of ["id", "payer_user_id", "owner_user_id", "group_id", "created_by"]) expect(saraCsv.columns).not.toContain(column);
    expect(saraCsv.presets.map((row) => `${row.name}|${row.context}|${row.payer?.split(" ")[0]}|${row.split_mode}`).sort())
      .toEqual(["Mercado compartido|us|Tomás|equal", "Regalo sorpresa|me||"]);
    for (const uuid of [p.sara.id, p.tomas.id, secret.id, ours.id]) expect(saraCsv.body).not.toContain(uuid);
    const tomasCsv = await csv(p.tomas.client);
    expect(tomasCsv.presets.map((row) => row.name)).toEqual(["Mercado compartido"]);
    for (const leak of ["Regalo sorpresa", "Solo para Sara", "3456700", secret.id]) expect(tomasCsv.body).not.toContain(leak);
    // Errores: uno ajeno o de otra pareja responde igual que uno inventado.
    const invented = await failure(rpc(p.tomas.client, "update_capture_preset", { p_preset_id: randomUUID(), p_expected_version: 1, p_name: "X", p_category_id: "transport",
      p_amount_minor: null, p_note: null, p_payer_user_id: null, p_split_mode: null, p_split_percents: null, p_parts: null }));
    expect(invented).toMatchObject({ code: "JT501", message: "presetNotFound" });
    expect(await failure(rpc(p.tomas.client, "update_capture_preset", { p_preset_id: secret.id, p_expected_version: 1, p_name: "X", p_category_id: "transport",
      p_amount_minor: null, p_note: null, p_payer_user_id: null, p_split_mode: null, p_split_percents: null, p_parts: null }))).toEqual(invented);
    const gone = await failure(rpc(p.tomas.client, "delete_capture_preset", { p_preset_id: randomUUID(), p_expected_version: 1 }));
    expect(await failure(rpc(p.tomas.client, "delete_capture_preset", { p_preset_id: secret.id, p_expected_version: 1 }))).toEqual(gone);
    expect(await failure(rpc(ana.client, "delete_capture_preset", { p_preset_id: ours.id, p_expected_version: 1 }))).toEqual(gone);
    // Metadatos: el tope de Sara no se nota en el de Tomás, y su error no lleva recuentos.
    await fill(p.sara.client, "me", 2, 10);
    const full = await failure(create(p.sara.client, "me", "Once"));
    expect(full).toMatchObject({ code: "JT502", details: "me" });
    expect(`${full.message}${full.details}${full.hint ?? ""}`).not.toMatch(/\d/);
    await expect(create(p.tomas.client, "me", "Libre")).resolves.toMatchObject({ scope: "me" });
    expect(await list(ana.client)).toEqual([]);
  }, TIMEOUT);
});

describe("auditoría (P5, P7; ADR-019 §8)", () => {
  it("cualquiera de la pareja edita o borra; el evento sobrevive al borrado físico y no copia campos", async () => {
    const p = await fixtures.couple();
    const preset = await create(p.sara.client, "couple", "Arriendo del mes", { p_category_id: "home", p_note: "Transferencia" });
    const edited = await rpc(p.tomas.client, "update_capture_preset", { p_preset_id: preset.id, p_expected_version: 1, p_name: "Arriendo", p_category_id: "home",
      p_amount_minor: "150000000", p_note: null, p_payer_user_id: p.tomas.id, p_split_mode: "percent", p_split_percents: [50, 50], p_parts: null });
    expect(edited).toMatchObject({ version: 2, payer_user_id: p.tomas.id, split_mode: "percent" });
    // P6: la versión vista protege la edición.
    expect(await failure(rpc(p.sara.client, "delete_capture_preset", { p_preset_id: preset.id, p_expected_version: 1 }))).toMatchObject({ code: "JT011" });
    await rpc(p.sara.client, "delete_capture_preset", { p_preset_id: preset.id, p_expected_version: 2 });
    expect(count(`id='${preset.id}'`)).toBe(0);
    const events = JSON.parse(runnerSql(`select jsonb_agg(jsonb_build_object('action',action,'actor',actor_user_id,'after',"after",'visible',visible_to_user_id) order by occurred_at)::text
 from juntia_data.audit_events where entity_type='capture_preset' and entity_id='${preset.id}';`));
    expect(events.map((e: { action: string; actor: string }) => [e.action, e.actor])).toEqual([["create", p.sara.id], ["update", p.tomas.id], ["delete", p.sara.id]]);
    for (const event of events) {
      expect(Object.keys(event.after).sort()).toEqual(["scope", "version"]);
      expect(event.visible).toBeNull();
      for (const field of ["Arriendo", "Transferencia", "150000000", "home"]) expect(JSON.stringify(event)).not.toContain(field);
    }
    // Uno privado: sus eventos llevan a su dueña como clasificación.
    const mine = await create(p.sara.client, "me", "Gimnasio");
    await rpc(p.sara.client, "delete_capture_preset", { p_preset_id: mine.id, p_expected_version: 1 });
    expect(runnerSql(`select string_agg(distinct visible_to_user_id::text,',') from juntia_data.audit_events where entity_id='${mine.id}';`)).toBe(p.sara.id);
  }, TIMEOUT);
});

describe("SC-001 y FR-071: un atajo no es dinero", () => {
  let a: PsqlClient, b: PsqlClient;
  beforeAll(async () => { a = await new PsqlClient("A").open(); b = await new PsqlClient("B").open(); });
  afterAll(async () => { await Promise.all([a, b].filter(Boolean).map((c) => c.close())); });

  it("SC-001: las cifras de Inicio, Actividad, Balance, presupuestos, Análisis, Metas y DEC-G04 son idénticas con atajos y sin ellos", async () => {
    const p = await fixtures.couple();
    const snapshot = () => figuresSnapshot([[p.sara.id, a], [p.tomas.id, b]]);
    // El mismo dataset de MVP-1 en las dos fotos: un gasto privado, uno de la pareja, un ingreso y un presupuesto.
    const priv = await rpc(p.sara.client, "create_transaction", { p_idempotency_key: randomUUID(), p_type: "expense", p_amount_minor: "4500000", p_category_id: "market",
      p_transaction_date: today(), p_description: "Mercado" });
    const shared = await rpc(p.sara.client, "create_shared_expense", expense(p, { p_amount_minor: "1000000", p_transaction_date: today(),
      p_parts: { [p.sara.id]: "500000", [p.tomas.id]: "500000" } }));
    await rpc(p.tomas.client, "create_transaction", { p_idempotency_key: randomUUID(), p_type: "income", p_amount_minor: "90000000", p_category_id: "income",
      p_transaction_date: today(), p_description: null });
    await rpc(p.sara.client, "create_budget", { p_idempotency_key: randomUUID(), p_context: "me", p_category_id: "market", p_limit_minor: "50000000" });
    const without = await snapshot();
    // Atajos privados y de la pareja, a mano y desde los movimientos, con y sin importe.
    const made = [
      await create(p.sara.client, "me", "Taxi", { p_amount_minor: "1500000" }),
      await create(p.tomas.client, "me", "Almuerzo"),
      await create(p.sara.client, "couple", "Servicios", { p_category_id: "services", p_amount_minor: "2000000", p_payer_user_id: p.sara.id, p_split_mode: "equal" }),
      await fromTx(p.sara.client, priv.id, "me", "Mercado"),
      await fromTx(p.tomas.client, shared.id, "couple", "Transporte juntos"),
      await rpc(p.tomas.client, "create_capture_preset", { p_idempotency_key: randomUUID(), p_context: "me", p_kind: "income", p_name: "Salario", p_category_id: "income",
        ...blank, p_amount_minor: "90000000" }) as Preset,
    ];
    expect(await snapshot(), "con atajos").toEqual(without);
    // Cada privado lo borra su dueña; los de la pareja, cualquiera (P5).
    const owners = [p.sara, p.tomas, p.sara, p.sara, p.tomas, p.tomas];
    for (const [i, preset] of made.entries()) await rpc(owners[i]!.client, "delete_capture_preset", { p_preset_id: preset.id, p_expected_version: 1 });
    expect(count(`id in(${made.map((x) => `'${x.id}'`).join(",")})`)).toBe(0);
    expect(await snapshot(), "después de borrarlos").toEqual(without);
  }, TIMEOUT);

  it("FR-071: el movimiento guardado desde un atajo es igual, campo por campo, al anotado a mano", async () => {
    const p = await fixtures.couple();
    const day = today();
    const rowOf = (id: string) => JSON.parse(runnerSql(`select jsonb_build_object('t',to_jsonb(t)-array['id','created_at','updated_at']::text[],
 'parts',(select jsonb_agg(to_jsonb(x)-'transaction_id' order by user_id) from juntia_data.transaction_allocations x where x.transaction_id=t.id))::text
 from juntia_data.transactions t where id='${id}';`));
    // De la pareja: el borrador rellenado con el atajo (lo que Anotar envía) y el mismo borrador escrito a mano.
    await create(p.sara.client, "couple", "Internet", { p_category_id: "services", p_amount_minor: "1200000", p_note: "Internet del mes", p_payer_user_id: p.tomas.id,
      p_split_mode: "percent", p_split_percents: [60, 40] });
    const preset = (await list(p.sara.client)).find((x) => x.name === "Internet")!;
    const fromPreset = await rpc(p.sara.client, "create_shared_expense", { p_idempotency_key: randomUUID(), p_amount_minor: preset.amount_minor, p_category_id: preset.category_id,
      p_transaction_date: day, p_description: preset.note, p_payer_user_id: preset.payer_user_id, p_split_mode: preset.split_mode, p_split_percents: preset.split_percents,
      // En «percent» el atajo no guarda partes: Anotar las deriva del importe con ADR-002, igual que a mano.
      p_parts: preset.parts ?? { [p.sara.id]: "720000", [p.tomas.id]: "480000" } });
    const byHand = await rpc(p.sara.client, "create_shared_expense", { p_idempotency_key: randomUUID(), p_amount_minor: "1200000", p_category_id: "services",
      p_transaction_date: day, p_description: "Internet del mes", p_payer_user_id: p.tomas.id, p_split_mode: "percent", p_split_percents: [60, 40],
      p_parts: { [p.sara.id]: "720000", [p.tomas.id]: "480000" } });
    expect(rowOf(fromPreset.id)).toEqual(rowOf(byHand.id));
    // Privado sin importe: el importe lo escribe la persona, como a mano.
    const own = await create(p.sara.client, "me", "Taxi", { p_note: "Taxi al trabajo" });
    const viaPreset = await rpc(p.sara.client, "create_transaction", { p_idempotency_key: randomUUID(), p_type: own.kind, p_amount_minor: "1800000", p_category_id: own.category_id,
      p_transaction_date: day, p_description: own.note });
    const manual = await rpc(p.sara.client, "create_transaction", { p_idempotency_key: randomUUID(), p_type: "expense", p_amount_minor: "1800000", p_category_id: "transport",
      p_transaction_date: day, p_description: "Taxi al trabajo" });
    expect(rowOf(viaPreset.id)).toEqual(rowOf(manual.id));
  }, TIMEOUT);
});
