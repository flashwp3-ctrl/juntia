// T063 / FR-057; US-8.2; ADR-011 §2, fila 2 — capa: integración de servidor (el route handler real contra el Supabase
// del runner; solo se sustituye el cliente de la petición por el de la persona sembrada, porque fuera de Next no hay
// cookies). Criterio literal (tasks.md, T063): «en JSON, la estructura de contracts/database.md («Exportación»:
// `exported_at`, `currency`, `note`, `transactions[]` con sus campos), `amount_minor` como string y ningún campo interno
// (`id`, `version`, `owner_user_id`, `created_by`, `status`); en los dos, solo movimientos activos propios, importes como
// texto, sin tokens ni identificadores ni anulados; CSV RFC 4180 con BOM y `'` delante de `= + - @`; Tomás nunca recibe
// filas de Sara; sin sesión, 401; formato no válido, 400».
import { randomUUID } from "node:crypto";
import { beforeAll, expect, it, vi } from "vitest";
import { createClient } from "@supabase/supabase-js";
import { moneyFromPesos } from "../../src/domain/money";
import { saraPrivateOctober2026 } from "../../src/domain/golden/october-2026";
import { createTransaction, listTransactions, voidTransaction } from "../../src/lib/db/transactions";
import { exportTransactions } from "../../src/lib/db/export";
import { copy } from "../../src/lib/copy/es";
import { runnerEnv } from "./support/env";
import { createTestUser } from "./support/users";
import { appOrigin } from "../../scripts/app-port.mjs";
import { expense, rpc, setupCoupleFixtures } from "./support/couple";
import { runnerSql } from "./support/sql";
import { saveDistributionStanding } from "../../src/lib/db/distribution";
import { createCredit, recordCreditEvent, voidCreditEvent } from "../../src/lib/db/credits";
import { createNetWorthItem, linkCreditToItem, recordNetWorthSnapshots, voidNetWorthSnapshot } from "../../src/lib/db/net-worth";
import { declareEssentialExpense, linkGoalToAccount, unlinkGoalFromAccount } from "../../src/lib/db/cash-flow";
import { declareBaseAssumptions, saveScenario, setAssetPaymentMark } from "../../src/lib/db/projections";

vi.mock("server-only", () => ({}));
const current = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("../../src/lib/supabase/server", () => ({ createClient: async () => current.client }));
const { GET } = await import("../../src/app/api/export/route");

let sara: Awaited<ReturnType<typeof createTestUser>>;
let tomas: Awaited<ReturnType<typeof createTestUser>>;
const saraIds: string[] = [];
let voidedId = "";
const FORMULAS = ["=SUM(A1:A2)", "+57 300", "-cmd", "@HOY"];
// F44-3 (revisión del PR #44): tabulador, CR, LF y otros controles al principio, solos o antes de un operador. La función
// de escritura recorta solo espacios, así que llegan tal cual a la base y al archivo. [descripción, celda esperada]
const CONTROLS = [
  ["\t=1+1", ",'\t=1+1,"], ["\r+57", ",\"'\r+57\","], ["\n-cmd", ",\"'\n-cmd\","],
  ["\u0001@HOY", ",'\u0001@HOY,"], ["\u007f=1", ",'\u007f=1,"], ["\tTexto", ",'\tTexto,"],
] as const;

beforeAll(async () => {
  sara = await createTestUser("Sara exporta");
  tomas = await createTestUser("Tomás exporta");
  for (const { type, amount, categoryId, transactionDate, description } of saraPrivateOctober2026) {
    saraIds.push((await createTransaction(sara.client, { idempotencyKey: randomUUID(), type, amount, categoryId, transactionDate, description })).id);
  }
  // Descripciones con comillas, comas, saltos de línea y comienzos de fórmula (RFC 4180 e inyección).
  for (const description of [...FORMULAS, ...CONTROLS.map(([value]) => value), 'Dijo "hola", y\nse fue']) {
    saraIds.push((await createTransaction(sara.client, { idempotencyKey: randomUUID(), type: "expense", amount: moneyFromPesos(1000n), categoryId: "other", transactionDate: "2026-11-02", description })).id);
  }
  const voided = await createTransaction(sara.client, { idempotencyKey: randomUUID(), type: "expense", amount: moneyFromPesos(777000n), categoryId: "home", transactionDate: "2026-11-03", description: "Anulado no se exporta" });
  await voidTransaction(sara.client, { idempotencyKey: randomUUID(), transactionId: voided.id, expectedVersion: voided.version, reason: "delete" });
  voidedId = voided.id;
  await createTransaction(tomas.client, { idempotencyKey: randomUUID(), type: "expense", amount: moneyFromPesos(123000n), categoryId: "market", transactionDate: "2026-10-09", description: "Privado de Tomás" });
});

const call = async (client: unknown, format: string) => {
  current.client = client;
  return GET(new Request(`${appOrigin()}/api/export?format=${encodeURIComponent(format)}`));
};
const forbidden = (text: string) => {
  for (const id of [...saraIds, voidedId, sara.id, tomas.id]) expect(text).not.toContain(id);
  expect(text).not.toContain(sara.token);
  expect(text).not.toMatch(/owner_user_id|created_by|"version"|"status"|"id"|access_token|refresh_token/);
  expect(text).not.toContain("Anulado no se exporta");
  expect(text).not.toContain("777000");
  expect(text).not.toContain("Privado de Tomás");
};

it("JSON: la estructura del contrato, importes como texto y nada interno, anulado ni ajeno", async () => {
  const response = await call(sara.client, "json");
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toMatch(/^application\/json/);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(response.headers.get("content-disposition")).toMatch(/^attachment; filename="juntia-datos-\d{4}-\d{2}-\d{2}\.json"$/);
  const text = await response.text();
  forbidden(text);
  const body = JSON.parse(text);
  expect(Object.keys(body)).toEqual(["exported_at", "currency", "note", "transactions", "settlements", "goals", "goal_entries", "usage_requests", "budgets", "outings",
    // 007 (research R14): las cuatro colecciones de Recurrentes, al final; las anteriores no cambian.
    "recurrences", "recurrence_pauses", "recurrence_occurrences", "recurrence_link_history",
    // 007 PR C (ADR-019 §9): los Atajos, al final.
    "capture_presets"]);
  expect(body.currency).toBe("COP");
  expect(body.note).toBe(copy.export.fileNote);
  expect(body.exported_at).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}-05:00$/);
  expect(body.transactions).toHaveLength(saraPrivateOctober2026.length + FORMULAS.length + CONTROLS.length + 1);
  for (const row of body.transactions) {
    expect(Object.keys(row)).toEqual(["transaction_date", "type", "category", "category_name", "description", "amount_minor", "currency", "created_at", "updated_at", "context", "outing_ref"]);
    expect(row.outing_ref).toBeNull();
    expect(typeof row.amount_minor).toBe("string");
    expect(row.amount_minor).toMatch(/^[0-9]+$/);
  }
  const taxi = body.transactions.find((row: { description: string }) => row.description === "Taxi a la oficina");
  expect(taxi).toMatchObject({ transaction_date: "2026-10-03", type: "expense", category: "transport", category_name: copy.categories.transport, amount_minor: "4500000", currency: "COP" });
  const income = body.transactions.filter((row: { type: string }) => row.type === "income");
  expect(income).toEqual([expect.objectContaining({ description: "Reembolso EPS", amount_minor: "8600000", category: "income" })]);
});

it("CSV: RFC 4180 con BOM, las mismas columnas, fórmulas neutralizadas y nada interno, anulado ni ajeno", async () => {
  const response = await call(sara.client, "csv");
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toBe("text/csv; charset=utf-8");
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(response.headers.get("content-disposition")).toMatch(/^attachment; filename="juntia-datos-\d{4}-\d{2}-\d{2}\.csv"$/);
  const bytes = new Uint8Array(await response.clone().arrayBuffer());
  expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
  const text = (await response.text()).replace(/^﻿/, "");
  forbidden(text);
  expect(text.split("\r\n")[0]).toBe("transaction_date,type,category,category_name,description,amount_minor,currency,created_at,updated_at,context,record_type,outing_name");
  expect(text).toContain('2026-10-03,expense,transport,Transporte,Taxi a la oficina,4500000,COP,');
  for (const formula of FORMULAS) expect(text).toContain(`,'${formula},`);
  for (const [, encoded] of CONTROLS) expect(text).toContain(encoded);
  expect(text).toContain('"Dijo ""hola"", y\nse fue"');
  expect(text.endsWith("\r\n")).toBe(true);
  // Cabecera + filas propias activas (una de ellas con un salto de línea dentro de la celda).
  expect(text.trimEnd().split("\r\n")).toHaveLength(1 + saraPrivateOctober2026.length + FORMULAS.length + CONTROLS.length + 1);
});

it("Tomás solo recibe lo suyo, nunca filas de Sara", async () => {
  for (const format of ["json", "csv"]) {
    const text = await (await call(tomas.client, format)).text();
    expect(text).toContain("Privado de Tomás");
    for (const { description } of saraPrivateOctober2026) expect(text).not.toContain(description!);
  }
});

it("sin sesión responde 401 y con un formato no válido, 400; ninguno trae datos", async () => {
  const { apiUrl, publishableKey } = runnerEnv();
  const anonymous = createClient(apiUrl, publishableKey, { auth: { persistSession: false, autoRefreshToken: false } });
  for (const format of ["json", "csv"]) {
    const response = await call(anonymous, format);
    expect(response.status).toBe(401);
    expect(await response.text()).not.toMatch(/Taxi|amount_minor/);
  }
  for (const format of ["xml", "", "JSON", "json,csv"]) {
    const response = await call(sara.client, format);
    expect(response.status).toBe(400);
    expect(await response.text()).not.toMatch(/Taxi|amount_minor/);
  }
});

// F44-2 (revisión del PR #44): «pagina con .range() y un orden total estable […] hasta agotar las filas». Con páginas
// pequeñas sobre la consulta real, el archivo y el mes salen idénticos a la lectura con la página por defecto.
it("F44-2: la exportación y la lectura del mes recorren todas las páginas con un orden estable", async () => {
  const now = new Date("2026-11-05T15:00:00Z");
  for (const format of ["json", "csv"] as const) {
    const whole = await exportTransactions(sara.client, format, now);
    // Una página de una fila basta para verificar cada salto del cursor real; los tamaños se cubren en paginate.test.
    for (const pageSize of [1]) expect((await exportTransactions(sara.client, format, now, { pageSize })).body, `${format}, páginas de ${pageSize}`).toBe(whole.body);
  }
  const json = JSON.parse((await exportTransactions(sara.client, "json", now, { pageSize: 2 })).body);
  expect(json.transactions).toHaveLength(saraPrivateOctober2026.length + FORMULAS.length + CONTROLS.length + 1);
  for (const month of ["2026-10", "2026-11"]) {
    const whole = (await listTransactions(sara.client, month)).map(({ id }) => id);
    expect(whole.length).toBeGreaterThan(4);
    for (const pageSize of [1, 2, 4]) expect((await listTransactions(sara.client, month, { pageSize })).map(({ id }) => id), `${month}, páginas de ${pageSize}`).toEqual(whole);
  }
});

it("F44-2: si la lectura falla, 500 y ningún archivo", async () => {
  const broken = { auth: sara.client.auth, from: () => { throw new TypeError("fetch failed"); } };
  for (const format of ["json", "csv"]) {
    const response = await call(broken, format);
    expect(response.status).toBe(500);
    expect(response.headers.get("content-disposition")).toBeNull();
    expect(await response.text()).toBe("");
  }
});

// F44-2, segunda ronda: «con páginas de 2 filas, intercala una inserción con una clave anterior al cursor y una anulación
// de una fila ya leída entre dos páginas. Comprueba que no hay duplicados ni filas omitidas de las que existían de
// principio a fin». Sobre la consulta real, para la lectura del mes (descendente) y para la exportación (ascendente).
it("F44-2: por cursor, con escrituras entre páginas, sin duplicados ni saltos de las filas que existieron siempre", async () => {
  const ana = await createTestUser("Ana cursor");
  const create = (transactionDate: string, description: string) =>
    createTransaction(ana.client, { idempotencyKey: randomUUID(), type: "expense", amount: moneyFromPesos(1000n), categoryId: "other", transactionDate, description });
  const rows: Awaited<ReturnType<typeof create>>[] = [];
  for (let day = 1; day <= 7; day++) rows.push(await create(`2027-02-0${day}`, `día ${day}`));
  const voidOf = (row: (typeof rows)[number]) => voidTransaction(ana.client, { idempotencyKey: randomUUID(), transactionId: row.id, expectedVersion: row.version, reason: "delete" });

  // Mes, descendente: la primera página trae los días 7 y 6. Entre páginas, una fila nueva con una clave ya recorrida
  // (día 8, antes del cursor en este orden) y la anulación del día 7, ya leído.
  const month = await listTransactions(ana.client, "2027-02", {
    pageSize: 2,
    onPage: async (index) => { if (index === 1) { await create("2027-02-08", "insertada antes del cursor"); await voidOf(rows[6]); } },
  });
  const monthIds = month.map(({ id }) => id);
  expect(new Set(monthIds).size).toBe(monthIds.length);
  for (const row of rows.slice(0, 6)) expect(monthIds.filter((id) => id === row.id), row.description!).toHaveLength(1);

  // Exportación, ascendente: la primera página trae los días 1 y 2. Entre páginas, una fila del 31 de enero (antes del
  // cursor en este orden) y la anulación del día 1, ya leído.
  const file = await exportTransactions(ana.client, "json", new Date(), {
    pageSize: 2,
    onPage: async (index) => { if (index === 1) { await create("2027-01-31", "insertada antes del cursor (asc)"); await voidOf(rows[0]); } },
  });
  const descriptions: string[] = JSON.parse(file.body).transactions.map(({ description }: { description: string }) => description);
  expect(new Set(descriptions).size).toBe(descriptions.length);
  for (const day of [2, 3, 4, 5, 6]) expect(descriptions.filter((text) => text === `día ${day}`), `día ${day}`).toHaveLength(1);
  expect(descriptions).toContain("insertada antes del cursor");
});

// 006 · T018 · Planes en la exportación (research R14; ADR-015 «Consecuencias»). Criterio literal (tasks.md, T018, con la
// opción (b) de los fundadores del 30 nov 2026): «en JSON, la colección `outings` (sin portada) y `outing_ref` por
// movimiento, propio del archivo; en CSV, la columna final `outing_name`; un gasto privado ajeno no se exporta, ni su
// etiqueta». R14: «cada movimiento exportado lleva un `outing_ref` propio del archivo (1, 2, …) que lo une con la
// colección `outings` del mismo archivo, sin exponer ningún id de la base. El CSV usa `outing_name`». En rojo hasta T040.
const couples = setupCoupleFixtures();
const createOuting = async (client: unknown, scope: "me" | "couple", name: string) =>
  (await rpc(client as Parameters<typeof rpc>[0], "create_outing", { p_idempotency_key: randomUUID(), p_scope: scope, p_name: name,
    p_starts_on: "2026-12-04", p_ends_on: "2026-12-08", p_budget: null, p_outing_type: "trip" })) as { id: string };
const tag = (client: unknown, outingId: string, ids: string[]) =>
  rpc(client as Parameters<typeof rpc>[0], "tag_expenses", { p_idempotency_key: randomUUID(), p_outing_id: outingId, p_transaction_ids: ids });

it("006: outings con outing_ref propio del archivo, outing_name en CSV, sin ids y sin el privado ajeno ni su etiqueta", async () => {
  const p = await couples.couple();
  const cartagena = await createOuting(p.sara.client, "couple", "Cartagena");
  const pueblo = await createOuting(p.sara.client, "me", "Ir al pueblo");
  const shared = (await rpc(p.sara.client, "create_shared_expense", expense(p, { p_description: "Cena compartida" }))) as { id: string };
  const loose = (await rpc(p.sara.client, "create_shared_expense", expense(p, { p_description: "Compartido sin plan" }))) as { id: string };
  const own = await createTransaction(p.sara.client, { idempotencyKey: randomUUID(), type: "expense", amount: moneyFromPesos(500n), categoryId: "market",
    transactionDate: "2026-12-05", description: "Privado de Sara en su plan" });
  const foreign = await createTransaction(p.tomas.client, { idempotencyKey: randomUUID(), type: "expense", amount: moneyFromPesos(700n), categoryId: "restaurants",
    transactionDate: "2026-12-05", description: "Privado de Tomás en Cartagena" });
  await tag(p.sara.client, cartagena.id, [shared.id]);
  await tag(p.sara.client, pueblo.id, [own.id]);
  await tag(p.tomas.client, cartagena.id, [foreign.id]);
  const ids = [cartagena.id, pueblo.id, shared.id, loose.id, own.id, foreign.id, p.sara.id, p.tomas.id, p.groupId];

  const json = await (await call(p.sara.client, "json")).text();
  for (const id of ids) expect(json).not.toContain(id);
  expect(json).not.toMatch(/"id"|outing_id|tagged_by|"cover"|Privado de Tomás/);
  const body = JSON.parse(json);
  expect(body.outings).toHaveLength(2);
  for (const o of body.outings) {
    expect(Object.keys(o)).toEqual(["outing_ref", "context", "name", "outing_type", "starts_on", "ends_on", "budget_minor", "status", "created_at"]);
  }
  expect(body.outings.map((o: { outing_ref: number }) => o.outing_ref)).toEqual([1, 2]);
  const refOf = (name: string) => body.outings.find((o: { name: string }) => o.name === name)?.outing_ref;
  expect(body.outings.find((o: { name: string }) => o.name === "Cartagena")).toMatchObject({ context: "us", status: "active" });
  expect(body.outings.find((o: { name: string }) => o.name === "Ir al pueblo")).toMatchObject({ context: "me" });
  const row = (description: string) => body.transactions.find((r: { description: string }) => r.description === description);
  expect(row("Cena compartida").outing_ref).toBe(refOf("Cartagena"));
  expect(row("Privado de Sara en su plan").outing_ref).toBe(refOf("Ir al pueblo"));
  expect(row("Compartido sin plan").outing_ref).toBeNull();
  for (const r of body.transactions) expect(Object.keys(r)).toContain("outing_ref");

  const csv = (await (await call(p.sara.client, "csv")).text()).replace(/^﻿/, "");
  for (const id of ids) expect(csv).not.toContain(id);
  expect(csv).not.toMatch(/outing_ref|outing_id|tagged_by|Privado de Tomás/);
  const [header, ...lines] = csv.trimEnd().split("\r\n");
  const columns = header.split(",");
  expect(columns.slice(0, 11)).toEqual(["transaction_date", "type", "category", "category_name", "description", "amount_minor", "currency", "created_at",
    "updated_at", "context", "record_type"]);
  // F128-8: outing_name es la ÚLTIMA columna, también con las columnas dinámicas de planes, metas y liquidaciones.
  expect(columns.at(-1)).toBe("outing_name");
  expect(columns.length).toBeGreaterThan(12);
  // Última celda de la fila: las celdas JSON entrecomilladas de en medio pueden llevar comas.
  const cell = (description: string) => lines.find((l) => l.includes(`,${description},`))?.split(",").at(-1);
  expect(cell("Cena compartida")).toBe("Cartagena");
  expect(cell("Privado de Sara en su plan")).toBe("Ir al pueblo");
  expect(cell("Compartido sin plan")).toBe("");

  // Tomás ve el compartido con su etiqueta y su propio privado con la suya; nunca el plan privado de Sara ni su gasto.
  const his = JSON.parse(await (await call(p.tomas.client, "json")).text());
  expect(his.outings.map((o: { name: string }) => o.name)).toEqual(["Cartagena"]);
  expect(his.transactions.find((r: { description: string }) => r.description === "Privado de Tomás en Cartagena").outing_ref).toBe(1);
  expect(JSON.stringify(his)).not.toMatch(/Ir al pueblo|Privado de Sara/);
});

// 008 · T035 (research R15; ADR-021 §7.2): la distribución solo AÑADE. Con la misma persona y la misma fecha de exportación,
// antes y después de tener Yo y Nosotros: las claves JSON anteriores, su contenido y su texto no cambian (las tres nuevas van
// al final); en CSV, las columnas anteriores conservan su orden, outing_name sigue última y las filas anteriores conservan
// cada celda (las columnas nuevas, vacías en ellas). La forma de lo nuevo la prueba distribution-export.test.ts.
function csvRecords(body: string) {
  const src = body.replace(/^﻿/, "");
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) { if (ch === '"' && src[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') quoted = false; else cell += ch; }
    else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\r" && src[i + 1] === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; i++; }
    else cell += ch;
  }
  const [header, ...lines] = rows;
  return { header, records: lines.map((cells) => Object.fromEntries(header.map((h, i) => [h, cells[i] ?? ""]))) };
}
it("008: con distribución, lo que ya se exportaba no cambia (claves, colecciones, columnas y filas)", async () => {
  const p = await couples.couple();
  const now = new Date();
  const month = runnerSql("select date_trunc('month',juntia_private.distribution_today()::timestamp)::date::text;");
  await rpc(p.sara.client, "create_shared_expense", expense(p, { p_description: "Compartido antes de distribuir" }));
  const exportAll = async () => ({ json: (await exportTransactions(p.sara.client, "json", now)).body, csv: (await exportTransactions(p.sara.client, "csv", now)).body });
  const before = await exportAll();
  expect(Object.keys(JSON.parse(before.json))).not.toContain("distribution_me");
  await saveDistributionStanding(p.sara.client, { idempotencyKey: randomUUID(), context: "me", expectedVersion: null, seenMonth: month,
    payload: { base: { mode: "own", amount_minor: "200000000" }, allocations: [{ destination: "day_to_day", amount_minor: "50000000" }], provision_goal_ids: [], shared_figure_minor: "30000000" } });
  await saveDistributionStanding(p.sara.client, { idempotencyKey: randomUUID(), context: "us", expectedVersion: null, seenMonth: month,
    payload: { allocations: [{ destination: "day_to_day", amount_minor: "100000000" }], provision_goal_ids: [] } });
  const after = await exportAll();

  const [b, a] = [JSON.parse(before.json), JSON.parse(after.json)];
  expect(Object.keys(a)).toEqual([...Object.keys(b), "distribution_me", "distribution_us", "distribution_shared_figures"]);
  for (const key of Object.keys(b)) expect(a[key], key).toEqual(b[key]);
  expect(after.json.startsWith(before.json.slice(0, -2))).toBe(true);

  const [cb, ca] = [csvRecords(before.csv), csvRecords(after.csv)];
  expect(ca.header.filter((c) => cb.header.includes(c))).toEqual(cb.header);
  expect(ca.header.at(-1)).toBe("outing_name");
  const added = ca.header.filter((c) => !cb.header.includes(c));
  const old = ca.records.slice(0, cb.records.length);
  expect(old.map((r) => Object.fromEntries(cb.header.map((c) => [c, r[c]])))).toEqual(cb.records);
  for (const r of old) for (const c of added) expect(r[c], c).toBe("");
  expect(ca.records.slice(cb.records.length).every((r) => r.record_type.startsWith("distribution_"))).toBe(true);
}, 120_000);

// 009 · T015 (ADR-022 §7 y §11; FR-091): los créditos solo AÑADEN la clave `credits` al final (y en CSV sus filas al final):
// lo de quien exporta y lo de Nosotros, con importes y tasa mensual como texto, sin ids; nunca el crédito privado del otro.
it("009: con créditos, lo anterior no cambia; se añaden los propios y los de Nosotros, nunca los privados del otro", async () => {
  const p = await couples.couple();
  const now = new Date();
  await rpc(p.sara.client, "create_shared_expense", expense(p, { p_description: "Compartido antes de los créditos" }));
  const exportAll = async () => ({ json: (await exportTransactions(p.sara.client, "json", now)).body, csv: (await exportTransactions(p.sara.client, "csv", now)).body });
  const before = await exportAll();
  expect(Object.keys(JSON.parse(before.json))).not.toContain("credits");
  const terms = { startKind: "disbursement" as const, startDate: "2010-01-10", principalMinor: 9_500_000_000n, rateEaMillionths: 108_000,
    installmentMinor: 103_835_800n, termMonths: 180, firstDueDate: "2010-02-10", payDay: 10 };
  const mine = await createCredit(p.sara.client, { idempotencyKey: randomUUID(), context: "me", name: "Hipoteca de Sara", ...terms });
  await recordCreditEvent(p.sara.client, { idempotencyKey: randomUUID(), creditId: mine.creditId, expectedVersion: 1,
    event: { kind: "prepayment", effectiveDate: "2012-01-11", amountMinor: 400_000_000n, mode: "term" } });
  // Revisión del PR #180: un evento anulado no se exporta; ni su importe ni su id aparecen en el JSON ni en el CSV.
  const voided = await recordCreditEvent(p.sara.client, { idempotencyKey: randomUUID(), creditId: mine.creditId, expectedVersion: 2,
    event: { kind: "insurance", effectiveDate: "2012-02-11", amountMinor: 8_765_400n } });
  await voidCreditEvent(p.sara.client, { idempotencyKey: randomUUID(), creditId: mine.creditId, expectedVersion: 3, eventId: voided.eventId! });
  const ours = await createCredit(p.tomas.client, { idempotencyKey: randomUUID(), context: "us", name: "Crédito de los dos", ...terms });
  const theirs = await createCredit(p.tomas.client, { idempotencyKey: randomUUID(), context: "me", name: "Privado de Tomás en créditos", ...terms });
  const after = await exportAll();

  const [b, a] = [JSON.parse(before.json), JSON.parse(after.json)];
  expect(Object.keys(a)).toEqual([...Object.keys(b), "credits"]);
  for (const key of Object.keys(b)) expect(a[key], key).toEqual(b[key]);
  expect(a.credits).toMatchObject([
    { credit_ref: 1, context: "me", name: "Hipoteca de Sara", principal_minor: "9500000000", rate_monthly_e18: "8583006947708344", shares: null,
      events: [{ kind: "prepayment", amount_minor: "400000000", prepayment_mode: "term", author: "me" }] },
    { credit_ref: 2, context: "us", name: "Crédito de los dos", shares: [{ person: "me", percent: 50 }, { person: "partner", percent: 50 }], events: [] },
  ]);
  expect(a.credits).toHaveLength(2);
  for (const text of [after.json, after.csv]) {
    expect(text).not.toContain("Privado de Tomás en créditos");
    for (const id of [mine.creditId, ours.creditId, theirs.creditId, p.sara.id, p.tomas.id, voided.eventId!]) expect(text).not.toContain(id);
    expect(text).not.toContain("8765400");
  }
  const [cb, ca] = [csvRecords(before.csv), csvRecords(after.csv)];
  expect(ca.header.filter((c) => cb.header.includes(c))).toEqual(cb.header);
  expect(ca.header.at(-1)).toBe("outing_name");
  expect(ca.records.slice(0, cb.records.length).map((r) => Object.fromEntries(cb.header.map((c) => [c, r[c]])))).toEqual(cb.records);
  expect(ca.records.slice(cb.records.length).map((r) => r.record_type)).toEqual(["credit", "credit_event", "credit"]);
}, 120_000);

// 010 · T014 (ADR-023 §9; FR-091): Patrimonio solo AÑADE la clave `net_worth_items` al final (y en CSV sus filas al final):
// lo de quien exporta y lo de Nosotros, con importes como texto, sin ids (el crédito vinculado por su `credit_ref`, la
// foto que confirma solo con `confirms_previous`); nunca el elemento privado del otro ni una foto anulada.
it("010: con Patrimonio, lo anterior no cambia; se añaden los propios y los de Nosotros, nunca los privados del otro", async () => {
  const p = await couples.couple();
  const now = new Date();
  const credit = await createCredit(p.sara.client, { idempotencyKey: randomUUID(), context: "me", name: "Hipoteca de Sara en patrimonio",
    startKind: "disbursement", startDate: "2010-01-10", principalMinor: 9_500_000_000n, rateEaMillionths: 108_000, installmentMinor: 103_835_800n,
    termMonths: 180, firstDueDate: "2010-02-10", payDay: 10 });
  const exportAll = async () => ({ json: (await exportTransactions(p.sara.client, "json", now)).body, csv: (await exportTransactions(p.sara.client, "csv", now)).body });
  const before = await exportAll();
  expect(Object.keys(JSON.parse(before.json))).not.toContain("net_worth_items");
  const account = await createNetWorthItem(p.sara.client, { idempotencyKey: randomUUID(), context: "me", itemClass: "account", itemType: "savings",
    name: "Ahorros de Sara", availability: "on_demand", firstSnapshot: { amountMinor: 1_234_500_00n, asOfDate: "2026-11-01" } });
  const voided = await recordNetWorthSnapshots(p.sara.client, { idempotencyKey: randomUUID(),
    rows: [{ itemId: account.itemId, kind: "new", amountMinor: 8_765_400n, asOfDate: "2026-11-15" }] });
  await voidNetWorthSnapshot(p.sara.client, { idempotencyKey: randomUUID(), snapshotId: voided.snapshots[0].snapshotId });
  const confirm = await recordNetWorthSnapshots(p.sara.client, { idempotencyKey: randomUUID(),
    rows: [{ itemId: account.itemId, kind: "confirm", confirmsSnapshotId: account.snapshotId! }] });
  const home = await createNetWorthItem(p.sara.client, { idempotencyKey: randomUUID(), context: "me", itemClass: "asset", itemType: "home",
    name: "Apartamento de Sara", availability: null, acquisitionMinor: 30_000_000_000n });
  await linkCreditToItem(p.sara.client, { idempotencyKey: randomUUID(), itemId: home.itemId, expectedVersion: 1, creditId: credit.creditId });
  const ours = await createNetWorthItem(p.tomas.client, { idempotencyKey: randomUUID(), context: "us", itemClass: "account", itemType: "checking",
    name: "Cuenta de los dos", availability: "on_demand", firstSnapshot: { amountMinor: 500_000_00n, asOfDate: "2026-11-02" } });
  const theirs = await createNetWorthItem(p.tomas.client, { idempotencyKey: randomUUID(), context: "me", itemClass: "account", itemType: "cash",
    name: "Privado de Tomás en patrimonio", availability: "on_demand", firstSnapshot: { amountMinor: 4_444_400n, asOfDate: "2026-11-02" } });
  const after = await exportAll();

  const [b, a] = [JSON.parse(before.json), JSON.parse(after.json)];
  expect(Object.keys(a)).toEqual([...Object.keys(b), "net_worth_items"]);
  for (const key of Object.keys(b)) expect(a[key], key).toEqual(b[key]);
  expect(a.net_worth_items).toMatchObject([
    { item_ref: 1, context: "me", item_class: "account", item_type: "savings", name: "Ahorros de Sara", availability: "on_demand", shares: null,
      linked_credit_refs: [], status: "active", snapshots: [
        { as_of_date: "2026-11-01", amount_minor: "123450000", confirms_previous: false, author: "me" },
        { amount_minor: "123450000", confirms_previous: true, author: "me" }] },
    { item_ref: 2, context: "me", item_class: "asset", item_type: "home", acquisition_minor: "30000000000", final_price_minor: null,
      linked_credit_refs: [1], snapshots: [] },
    { item_ref: 3, context: "us", name: "Cuenta de los dos", shares: [{ person: "me", percent: 50 }, { person: "partner", percent: 50 }],
      snapshots: [{ as_of_date: "2026-11-02", amount_minor: "50000000", confirms_previous: false, author: "partner" }] },
  ]);
  expect(a.net_worth_items).toHaveLength(3);
  expect(a.credits[0]).toMatchObject({ credit_ref: 1, name: "Hipoteca de Sara en patrimonio" });
  for (const text of [after.json, after.csv]) {
    expect(text).not.toContain("Privado de Tomás en patrimonio");
    for (const id of [account.itemId, account.snapshotId!, voided.snapshots[0].snapshotId, confirm.snapshots[0].snapshotId, home.itemId, ours.itemId,
      ours.snapshotId!, theirs.itemId, credit.creditId, p.sara.id, p.tomas.id]) expect(text).not.toContain(id);
    expect(text).not.toContain("8765400");
    expect(text).not.toContain("4444400");
  }
  const [cb, ca] = [csvRecords(before.csv), csvRecords(after.csv)];
  expect(ca.header.filter((c) => cb.header.includes(c))).toEqual(cb.header);
  expect(ca.header.at(-1)).toBe("outing_name");
  expect(ca.records.slice(0, cb.records.length).map((r) => Object.fromEntries(cb.header.map((c) => [c, r[c]])))).toEqual(cb.records);
  expect(ca.records.slice(cb.records.length).map((r) => r.record_type)).toEqual(
    ["net_worth_item", "net_worth_snapshot", "net_worth_snapshot", "net_worth_item", "net_worth_item", "net_worth_snapshot"]);
}, 300_000); // Cuatro exportaciones y unas ocho escrituras: holgura para la latencia (revisión del PR #186).

// 011 · T014 (ADR-024 §6; FR-096): Flujo solo AÑADE las claves `goal_account_links` y `essential_expense_declarations` al
// final (y en CSV sus filas al final): lo de quien exporta y lo de Nosotros, con importes como texto, sin ids ni versiones
// (la meta por su nombre y contexto, la cuenta por su `item_ref`); nunca el vínculo ni la declaración privados del otro.
it("011: con Flujo, lo anterior no cambia; se añaden los vínculos y las declaraciones propios y de Nosotros, nunca los privados del otro", async () => {
  const p = await couples.couple();
  const now = new Date();
  const today = runnerSql("select ((now() at time zone 'America/Bogota')::date)::text");
  const goal = async (c: typeof p.sara.client, context: "me" | "us", name: string) => ((await rpc(c, "create_goal", { p_idempotency_key: randomUUID(),
    p_context: context, p_name: name, p_goal_type: "other", p_target_minor: "100000000", p_target_month: null })) as { id: string }).id;
  const account = (c: typeof p.sara.client, context: "me" | "us", name: string) => createNetWorthItem(c, { idempotencyKey: randomUUID(), context,
    itemClass: "account", itemType: "savings", name, availability: "on_demand", firstSnapshot: { amountMinor: 100_000_00n, asOfDate: today } });
  const saraGoal = await goal(p.sara.client, "me", "Fondo de Sara en flujo");
  const usGoal = await goal(p.tomas.client, "us", "Casa en flujo");
  const tomasGoal = await goal(p.tomas.client, "me", "Privada de Tomás en flujo");
  const saraAccount = await account(p.sara.client, "me", "Ahorros de Sara en flujo");
  const usAccount = await account(p.tomas.client, "us", "Ahorros de los dos en flujo");
  const tomasAccount = await account(p.tomas.client, "me", "Ahorros de Tomás en flujo");
  const exportAll = async () => ({ json: (await exportTransactions(p.sara.client, "json", now)).body, csv: (await exportTransactions(p.sara.client, "csv", now)).body });
  const before = await exportAll();
  expect(Object.keys(JSON.parse(before.json))).not.toContain("goal_account_links");

  await linkGoalToAccount(p.sara.client, { idempotencyKey: randomUUID(), goalId: saraGoal, itemId: saraAccount.itemId, expectedVersion: null });
  await unlinkGoalFromAccount(p.sara.client, { idempotencyKey: randomUUID(), goalId: saraGoal, expectedVersion: 1 });
  await linkGoalToAccount(p.tomas.client, { idempotencyKey: randomUUID(), goalId: usGoal, itemId: usAccount.itemId, expectedVersion: null });
  await linkGoalToAccount(p.tomas.client, { idempotencyKey: randomUUID(), goalId: tomasGoal, itemId: tomasAccount.itemId, expectedVersion: null });
  const first = await declareEssentialExpense(p.sara.client, { idempotencyKey: randomUUID(), context: "me", amountMinor: 1_234_500_00n, expectedCurrentId: null });
  await declareEssentialExpense(p.sara.client, { idempotencyKey: randomUUID(), context: "me", amountMinor: 1_300_000_00n, expectedCurrentId: first.declarationId });
  await declareEssentialExpense(p.tomas.client, { idempotencyKey: randomUUID(), context: "us", amountMinor: 3_000_000_00n, expectedCurrentId: null });
  const tomasPrivate = await declareEssentialExpense(p.tomas.client, { idempotencyKey: randomUUID(), context: "me", amountMinor: 4_444_400n, expectedCurrentId: null });
  const after = await exportAll();

  const [b, a] = [JSON.parse(before.json), JSON.parse(after.json)];
  expect(Object.keys(a)).toEqual([...Object.keys(b), "goal_account_links", "essential_expense_declarations"]);
  for (const key of Object.keys(b)) expect(a[key], key).toEqual(b[key]);
  const refOf = (name: string) => (a.net_worth_items as { item_ref: number; name: string }[]).find((x) => x.name === name)!.item_ref;
  expect(a.goal_account_links).toMatchObject([
    { context: "me", goal_name: "Fondo de Sara en flujo", unlinked: true, account_ref: null },
    { context: "us", goal_name: "Casa en flujo", unlinked: false, account_ref: refOf("Ahorros de los dos en flujo") },
  ]);
  expect(a.goal_account_links).toHaveLength(2);
  expect(a.essential_expense_declarations).toMatchObject([
    { context: "me", amount_minor: "123450000", declared_on: today, author: "me" },
    { context: "me", amount_minor: "130000000", declared_on: today, author: "me" },
    { context: "us", amount_minor: "300000000", declared_on: today, author: "partner" },
  ]);
  expect(a.essential_expense_declarations).toHaveLength(3);
  for (const text of [after.json, after.csv]) {
    expect(text).not.toContain("Privada de Tomás en flujo");
    expect(text).not.toContain("4444400");
    for (const id of [saraGoal, usGoal, tomasGoal, saraAccount.itemId, usAccount.itemId, tomasAccount.itemId, first.declarationId, tomasPrivate.declarationId,
      p.sara.id, p.tomas.id]) expect(text).not.toContain(id);
  }
  const [cb, ca] = [csvRecords(before.csv), csvRecords(after.csv)];
  expect(ca.header.filter((c) => cb.header.includes(c))).toEqual(cb.header);
  expect(ca.header.at(-1)).toBe("outing_name");
  expect(ca.records.slice(0, cb.records.length).map((r) => Object.fromEntries(cb.header.map((c) => [c, r[c]])))).toEqual(cb.records);
  expect(ca.records.slice(cb.records.length).map((r) => r.record_type)).toEqual(
    ["goal_account_link", "goal_account_link", "essential_expense_declaration", "essential_expense_declaration", "essential_expense_declaration"]);
}, 300_000);

// 012 · T014 (ADR-025; FR-084): Proyecciones solo AÑADE sus claves al final (y en CSV sus filas al final): los supuestos,
// las marcas y los escenarios con sus ajustes de quien exporta y de Nosotros, con importes como texto, sin ids ni versiones
// (la recurrencia y el bien por su `*_ref`, la meta por su nombre) y sin cifras proyectadas; nunca lo privado del otro.
it("012: con Proyecciones, lo anterior no cambia; se añaden los propios y los de Nosotros, nunca los privados del otro", async () => {
  const p = await couples.couple();
  const now = new Date();
  const later = runnerSql("select ((now() at time zone 'America/Bogota')::date+40)::text");
  const today = runnerSql("select ((now() at time zone 'America/Bogota')::date)::text");
  const rule = ((await rpc(p.sara.client, "create_recurring_rule", { p_idempotency_key: randomUUID(), p_kind: "expense", p_context: "me", p_goal_id: null,
    p_unit: "day", p_interval: 1, p_start_date: today, p_day: null, p_end_date: null, p_occurrence_count: 2,
    p_version: { name: "Cuota inicial de Sara", amount_kind: "fixed", amount_minor: "90000000", category_id: "home" } })) as { rule_id: string }).rule_id;
  const home = await createNetWorthItem(p.sara.client, { idempotencyKey: randomUUID(), context: "me", itemClass: "asset", itemType: "home",
    name: "Apartamento de Sara en proyección", availability: null, maturityDate: null, firstSnapshot: { amountMinor: 300_000_000_00n, asOfDate: today } });
  const exportAll = async () => ({ json: (await exportTransactions(p.sara.client, "json", now)).body, csv: (await exportTransactions(p.sara.client, "csv", now)).body });
  const before = await exportAll();
  expect(Object.keys(JSON.parse(before.json))).not.toContain("projection_scenarios");

  const declared = await declareBaseAssumptions(p.sara.client, { idempotencyKey: randomUUID(), context: "me", expectedCurrentId: null,
    otherExpenses: { kind: "range", min: 1_000_000n, max: 1_500_000n }, defaultHorizonMonths: 24, startGroups: ["on_demand"], includePartnerShare: false });
  await setAssetPaymentMark(p.sara.client, { idempotencyKey: randomUUID(), ruleId: rule, itemId: home.itemId, expectedVersion: null });
  const mine = await saveScenario(p.sara.client, { idempotencyKey: randomUUID(), context: "me", name: "Escenario de Sara", horizonMonths: 12, adjustments: [
    { id: randomUUID(), position: 1, kind: "expense_monthly", startsOn: later, ruleId: rule, label: null, amount: { kind: "fixed", amount: 0n }, endsOn: null,
      installments: null, shareFirstMemberBp: null },
    { id: randomUUID(), position: 2, kind: "asset_value", startsOn: later, itemId: home.itemId, label: null, amount: 310_000_000n, rateEaMillionths: null },
  ] });
  const ours = await saveScenario(p.tomas.client, { idempotencyKey: randomUUID(), context: "us", name: "Escenario de los dos", horizonMonths: 36, adjustments: [
    { id: randomUUID(), position: 1, kind: "expense_once", startsOn: later, label: "Nevera", amount: 3_000_000n, installments: 3, shareFirstMemberBp: 6000 },
  ] });
  const tomasPrivate = await saveScenario(p.tomas.client, { idempotencyKey: randomUUID(), context: "me", name: "Privado de Tomás en proyección",
    horizonMonths: 12, adjustments: [] });
  const after = await exportAll();

  const [b, a] = [JSON.parse(before.json), JSON.parse(after.json)];
  expect(Object.keys(a)).toEqual([...Object.keys(b), "projection_base_assumptions", "projection_asset_marks", "projection_scenarios"]);
  for (const key of Object.keys(b)) expect(a[key], key).toEqual(b[key]);
  const itemRef = (a.net_worth_items as { item_ref: number; name: string }[]).find((x) => x.name === "Apartamento de Sara en proyección")!.item_ref;
  expect(a.projection_base_assumptions).toMatchObject([{ context: "me", author: "me", start_groups: ["on_demand"], other_expenses_kind: "range",
    other_expenses_min_minor: "100000000", other_expenses_max_minor: "150000000", include_partner_share: false, default_horizon_months: 24 }]);
  expect(a.projection_asset_marks).toEqual([{ context: "me", recurrence_ref: 1, unmarked: false, item_ref: itemRef }]);
  expect(a.projection_scenarios).toMatchObject([
    { scenario_ref: 1, context: "me", name: "Escenario de Sara", horizon_months: 12, adjustments: [
      { position: 1, kind: "expense_monthly", recurrence_ref: 1, amount_minor: "0", starts_on: later },
      { position: 2, kind: "asset_value", item_ref: itemRef, amount_minor: "31000000000" },
    ] },
    { scenario_ref: 2, context: "us", name: "Escenario de los dos", horizon_months: 36, adjustments: [
      { position: 1, kind: "expense_once", label: "Nevera", amount_minor: "300000000", installments: 3, share_first_member_bp: 6000 },
    ] },
  ]);
  for (const text of [after.json, after.csv]) {
    expect(text).not.toContain("Privado de Tomás en proyección");
    for (const id of [declared.assumptionId, mine.scenarioId, ours.scenarioId, tomasPrivate.scenarioId, rule, home.itemId, p.sara.id, p.tomas.id]) {
      expect(text).not.toContain(id);
    }
  }
  const [cb, ca] = [csvRecords(before.csv), csvRecords(after.csv)];
  expect(ca.header.filter((c) => cb.header.includes(c))).toEqual(cb.header);
  expect(ca.header.at(-1)).toBe("outing_name");
  expect(ca.records.slice(0, cb.records.length).map((r) => Object.fromEntries(cb.header.map((c) => [c, r[c]])))).toEqual(cb.records);
  expect(ca.records.slice(cb.records.length).map((r) => r.record_type)).toEqual(["projection_base_assumption", "projection_asset_mark",
    "projection_scenario", "projection_adjustment", "projection_adjustment", "projection_scenario", "projection_adjustment"]);
}, 300_000);
