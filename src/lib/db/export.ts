// 004 FR-080/081: exportación de lo autorizado por RLS, con contexto y proyecciones explícitas.
// Importes como texto; sin UUID internos, versiones, claves ni tokens. No es restauración.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CategoryId, TransactionType } from "@/domain/transactions";
import { copy } from "@/lib/copy/es";
import { DbError } from "./errors";
import { afterFilter, readByCursor, type PageOptions } from "./paginate";
import {planningMoney,planningPages,planningRows} from "./planning";
import type {GoalTransport,GoalEntryTransport,UsageRequestTransport,SharedExpenseTransport,SettlementTransport,BudgetHistoryTransport,BudgetMonthTransport} from "./types";
import {withRetry} from "./retry";
import { requireClaims } from "./session";
import { buildRecurrences, readRecurrences } from "./export-recurrences";
import { listPresetRows } from "./presets";
import { CHOICES } from "@/domain/distribution/choice";
import { creditsScreen, type CreditListItem, type CreditsScreen } from "./credits";
import { netWorthScreen, type NetWorthListItem, type NetWorthScreen } from "./net-worth";
import { cashFlowExport, type CashFlowExport } from "./cash-flow";
import { projectionExport, type ProjectionExport } from "./projections";
import { distributionHistory, distributionScreen, type DistributionAllocation, type DistributionHistoryEntry, type DistributionHistoryRevision } from "./distribution";

export type ExportFormat = "json" | "csv";
export const isExportFormat = (value: unknown): value is ExportFormat => value === "json" || value === "csv";

const COLUMNS = ["transaction_date", "type", "category", "category_name", "description", "amount_minor", "currency", "created_at", "updated_at", "context"] as const;
type Row = { transaction_date: string; type: TransactionType; category_id: CategoryId; description: string | null; amount_minor: string; currency: "COP"; created_at: string; updated_at: string };
type ExportRow = Record<(typeof COLUMNS)[number], string | null> & { outing_ref: number | null };
type OutingTransport = { id: string; scope: "me" | "couple"; name: string; starts_on: string | null; ends_on: string | null; budget_minor: string | null;
  outing_type: string | null; status: "active" | "closed"; created_at: string };

/** Fecha y hora en America/Bogota (UTC−5 todo el año) con su desfase: «2026-11-04T15:02:11-05:00». */
function bogotaInstant(now: Date) {
  return `${new Date(now.getTime() - 5 * 3_600_000).toISOString().slice(0, 19)}-05:00`;
}

// RFC 4180: comillas si hay coma, comilla, CR o LF; comillas internas dobladas. Inyección de fórmulas (research R8.10;
// F44-3 de la revisión del PR #44): un «'» delante de cualquier celda que empiece por = + - @, por un carácter de control
// (tabulador, CR, LF, el resto de C0 y DEL, que una hoja de cálculo puede saltar o tratar como separador) o por espacios
// seguidos de un operador.
const FORMULA = /^(?:[=+\-@\u0000-\u001f\u007f]|\s+[=+\-@])/;
export function csvCell(value: string | null) {
  if (value === null) return "";
  const safe = FORMULA.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export async function exportTransactions(client: SupabaseClient, format: ExportFormat, now = new Date(), options: PageOptions = {}) {
  const claims=await requireClaims(client);
  // 007: las lecturas de Recurrentes empiezan ya, en paralelo con las demás; se esperan al armar el archivo. El catch vacío
  // solo evita el aviso de rechazo sin manejar mientras tanto: el await de abajo sigue lanzando el mismo error.
  const recurrenceReads=readRecurrences(client,bogotaInstant(now).slice(0,10),options);
  recurrenceReads.catch(()=>undefined);
  // 008: la distribución, igual (solo por distribution_screen y distribution_history).
  const distributionReads=readDistribution(client,options);
  distributionReads.catch(()=>undefined);
  // 009: los créditos, igual (solo por credits_screen, que ya lleva la privacidad).
  const creditReads=creditsScreen(client,{context:"me"});
  creditReads.catch(()=>undefined);
  // 010: Patrimonio, igual (solo por net_worth_screen, que ya lleva la privacidad).
  const netWorthReads=netWorthScreen(client,{context:"me"});
  netWorthReads.catch(()=>undefined);
  // 011: Flujo y liquidez, igual (solo por cash_flow_export, que ya lleva la privacidad).
  const cashFlowReads=cashFlowExport(client);
  cashFlowReads.catch(()=>undefined);
  // 012: Proyecciones, igual (solo por projection_export, que ya lleva la privacidad).
  const projectionReads=projectionExport(client);
  projectionReads.catch(()=>undefined);
  // F44-2: todas las páginas, por cursor sobre el orden total (fecha, `created_at`, `id`); el `id` ordena pero no sale
  // en el archivo. Garantía con escrituras concurrentes: paginate.ts. Si una página falla, no hay archivo (el route
  // handler responde 500): nunca uno parcial con 200.
  const data = await readByCursor<Row & { id: string }>((after, limit) => {
    let query = client
      .from("my_transactions")
      .select("id, transaction_date, type, category_id, description, amount_minor, currency, created_at, updated_at");
    if (after) query = query.or(afterFilter(after, "asc"));
    return query.order("transaction_date", { ascending: true }).order("created_at", { ascending: true }).order("id", { ascending: true }).limit(limit);
  }, options);
  // 006 (research R14; opción (b) de los fundadores, 30 nov 2026): cada movimiento lleva un outing_ref propio del
  // archivo (1, 2, …) que lo une con la colección outings; ningún id de la base sale al archivo. El CSV usa outing_name.
  const outingData = (await planningPages<OutingTransport>(client, "outings_list", {}, ["created_at"], options))
    .sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
  const outingRef = new Map(outingData.map((o, index) => [o.id, index + 1]));
  const tags = await planningPages<{ id: string; outing_id: string; created_at: string }>(client, "outing_expenses", {}, ["created_at"], options);
  const refOf = (transactionId: string) => { const plan = tags.find((t) => t.id === transactionId)?.outing_id; return plan ? outingRef.get(plan) ?? null : null; };
  const rows: ExportRow[] = data.map((row) => {
    if (typeof row.amount_minor !== "string" || !/^[0-9]+$/.test(row.amount_minor)) throw new DbError("unexpected");
    return {
      transaction_date: row.transaction_date, type: row.type, category: row.category_id, category_name: copy.categories[row.category_id],
      description: row.description, amount_minor: row.amount_minor, currency: row.currency, created_at: row.created_at, updated_at: row.updated_at,context:"me", outing_ref: refOf(row.id),
    };
  });

  // FR-080/081: cada colección se lee con la sesión y la RLS de quien exporta.
  // Proyección explícita: los UUID solo sirven para enlazar durante la lectura y nunca salen al archivo.
  const members=await planningRows<{user_id:string;display_name:string}>(client,"couple_members");
  const name=(id:string|null)=>members.find(m=>m.user_id===id)?.display_name??(id===claims.sub?copy.context.me:null);
  const shared=await planningPages<SharedExpenseTransport>(client,"couple_expenses",{},["transaction_date","created_at"],options);
  const sharedRows=shared.map(r=>({transaction_date:r.transaction_date,type:"expense",category:r.category_id,category_name:copy.categories[r.category_id],description:r.description,amount_minor:r.amount_minor,currency:"COP",created_at:r.created_at,updated_at:r.updated_at,context:"us",outing_ref:refOf(r.id),payer:name(r.payer_user_id),parts:Object.entries(r.parts).map(([id,amount_minor])=>({person:name(id),amount_minor}))}));
  const transactions=[...rows,...sharedRows];
  const settled=await planningPages<SettlementTransport>(client,"couple_settlements",{},["settlement_date","created_at"],options);
  const settlements=settled.filter(r=>r.status==="active").map(r=>({context:"us",settlement_date:r.settlement_date,from:name(r.from_user_id),to:name(r.to_user_id),amount_minor:r.amount_minor,note:r.note,created_at:r.created_at}));
  const goalData=await planningPages<GoalTransport>(client,"goals_overview",{},["created_at"],options);
  const scope=(id:string)=>goalData.find(g=>g.id===id)?.goal_scope==="shared"?"us":"me";
  const goalName=(id:string)=>goalData.find(g=>g.id===id)?.name??null;
  const goals=goalData.map(g=>({context:scope(g.id),name:g.name,goal_type:g.goal_type,target_minor:g.target_minor,target_month:g.target_month,status:g.status,balance_minor:g.balance_minor,created_at:g.created_at}));
  const entries=await planningPages<GoalEntryTransport>(client,"goal_entries",{},["effective_date","created_at"],options);
  const goal_entries=entries.map(e=>({context:scope(e.goal_id),goal_name:goalName(e.goal_id),kind:e.kind,person:name(e.member_user_id),amount_minor:e.amount_minor,effective_date:e.effective_date,funding_mode:e.funding_mode,reason:e.reason,transaction_description:e.transaction_description,voided:e.voided,voided_reason:e.voided_reason,created_at:e.created_at}));
  const requests=await planningPages<UsageRequestTransport>(client,"usage_requests",{},["created_at"],options);
  const usage_requests=requests.map(r=>({context:scope(r.goal_id),goal_name:r.goal_name,transaction_description:r.transaction_description,transaction_amount_minor:r.transaction_amount_minor,requested_by:name(r.requested_by),person:name(r.member_user_id),amount_minor:r.amount_minor,status:r.status,created_at:r.created_at,resolved_at:r.resolved_at}));
  // budget_months no tiene id: su clave total es (context, category_id, month).
  // Se recorre completa para enlazar las identidades del historial, incluidas desactivadas.
  const metadata=new Map<string,{context:string;category:string}>();
  let budgetAfter:BudgetMonthTransport|null=null;
  for(;;){let q=client.from("budget_months").select("*");
    if(budgetAfter){const a=budgetAfter;q=q.or(`context.gt.${a.context},and(context.eq.${a.context},category_id.gt.${a.category_id}),and(context.eq.${a.context},category_id.eq.${a.category_id},month.gt.${a.month})`);}
    const page=planningMoney(await withRetry<BudgetMonthTransport[]>(()=>q.order("context").order("category_id").order("month").limit(500)));
    if(!page.length)break;for(const r of page)if(r.budget_id)metadata.set(r.budget_id,{context:r.context,category:r.category_id});budgetAfter=page.at(-1)!;
  }
  const history=await planningPages<BudgetHistoryTransport>(client,"budget_history",{},["changed_at"],options);
  const budgets=history.map(h=>({context:metadata.get(h.budget_id)?.context,category:metadata.get(h.budget_id)?.category,effective_month:h.effective_month,previous_limit_minor:h.previous_limit_minor,limit_minor:h.limit_minor,changed_by:name(h.changed_by),changed_at:h.changed_at}));
  const outings=outingData.map(o=>({outing_ref:outingRef.get(o.id)!,context:o.scope==="me"?"me":"us",name:o.name,outing_type:o.outing_type,starts_on:o.starts_on,ends_on:o.ends_on,budget_minor:o.budget_minor,status:o.status,created_at:o.created_at}));
  const recurrenceData=await recurrenceReads;
  const recurrence=buildRecurrences(recurrenceData,{name,goalName,categoryName:(id:string|null)=>id?copy.categories[id as CategoryId]??null:null,
    transactionIndex:(id:string)=>{const i=[...data.map(r=>r.id),...shared.map(r=>r.id)].indexOf(id);return i<0?null:i+1;},
    entryIndex:(id:string)=>{const i=entries.findIndex(e=>e.id===id);return i<0||entries[i].voided?null:i+1;}});
  // 007 PR C (ADR-019 §9; T108): los atajos que quien exporta ve por la RLS, sus privados y los de su pareja, nunca los
  // privados de la otra persona. Sin id: la persona va por su nombre, como en transactions; el orden, el de creación.
  const capture_presets=(await listPresetRows(client)).map(p=>({context:p.scope==="me"?"me":"us",kind:p.kind,name:p.name,category:p.category_id,
    category_name:copy.categories[p.category_id as CategoryId]??null,amount_minor:p.amount_minor,payer:p.payer_user_id?name(p.payer_user_id):null,split_mode:p.split_mode,
    split_percents:p.split_percents,parts:p.parts?Object.entries(p.parts).map(([id,amount_minor])=>({person:name(id),amount_minor})):null,note:p.note,created_at:p.created_at,updated_at:p.updated_at}));
  // 007 (research R14): las colecciones nuevas van al final; las anteriores no cambian ni de filas ni de orden (F103-18).
  const collections=planningMoney({transactions,settlements,goals,goal_entries,usage_requests,budgets,outings,...recurrence,capture_presets});
  // 008 (research R15; ADR-021 §7.2): las tres claves de la distribución, después de todo lo anterior. Solo salen si quien
  // exporta ve algo de la distribución: sin nada, el archivo queda igual que antes de la 008, byte a byte.
  const distribution=buildDistribution(await distributionReads,goalData);
  // 009 (ADR-022 §7 y §11; FR-091): los créditos de quien exporta y los de Nosotros, después de todo lo anterior y con la
  // misma regla: sin créditos, el archivo queda igual que antes de la 009.
  const creditScreen=await creditReads;
  const credits=buildCredits(creditScreen);
  // 010 (ADR-023 §9; FR-091): los elementos de Patrimonio de quien exporta y los de Nosotros, después de los créditos y
  // con la misma regla: sin elementos, el archivo queda igual que antes de la 010.
  const netWorthScreenData=await netWorthReads;
  const netWorth=buildNetWorth(netWorthScreenData,creditScreen);
  // 011 (ADR-024 §6; FR-096): los vínculos meta–cuenta y las declaraciones del gasto esencial, después de Patrimonio y con
  // la misma regla: sin ninguno, el archivo queda igual que antes de la 011.
  const cashFlow=buildCashFlow(await cashFlowReads,netWorthScreenData,goalData.map(g=>({id:g.id,name:g.name,context:scope(g.id)})));
  // 012 (ADR-025; FR-084): los supuestos de la base, las marcas y los escenarios con sus ajustes, después de Flujo y con la
  // misma regla: sin ninguno, el archivo queda igual que antes de la 012. Ninguna cifra proyectada.
  const projections=buildProjections(await projectionReads,{
    recurrences:recurrenceData.rules.map(r=>r.id),
    credits:[...creditScreen.credits,...(creditScreen.sharedCredits??[])].map(c=>c.id),
    items:[...netWorthScreenData.items,...(netWorthScreenData.sharedItems??[])].map(x=>x.id),
    goalName,
  });

  const exportedAt = bogotaInstant(now);
  // F23 (propuesta aprobada por los fundadores, 11 nov 2026): el archivo trae movimientos, metas, aportes y presupuestos.
  const filename = `juntia-datos-${exportedAt.slice(0, 10)}.${format}`;
  if (format === "json") {
    const body = JSON.stringify({ exported_at: exportedAt, currency: "COP", note: copy.export.fileNote, ...collections, ...distribution?.json, ...credits?.json, ...netWorth?.json, ...cashFlow?.json, ...projections?.json }, null, 2);
    return { body, filename, contentType: "application/json; charset=utf-8" };
  }
  // CSV: sin outing_ref; el movimiento dice el nombre de su plan en la columna final outing_name (vacía sin plan).
  const outingName=(ref:number|null)=>ref===null?null:outings.find(o=>o.outing_ref===ref)?.name??null;
  const records=[...Object.entries(collections).flatMap(([type,items])=>(items as Record<string,unknown>[]).map(item=>{
    const {outing_ref:ref,...rest}=item as Record<string,unknown>&{outing_ref?:number|null};
    return (type==="transactions"?{...rest,record_type:type,outing_name:outingName(ref??null)}:{...rest,record_type:type}) as Record<string,unknown>;
  })),...distribution?.csv??[],...credits?.csv??[],...netWorth?.csv??[],...cashFlow?.csv??[],...projections?.csv??[]];
  // F128-8: outing_name es de verdad la última columna, después de las dinámicas de las demás colecciones.
  const columns=[...new Set([...COLUMNS,"record_type",...records.flatMap(r=>Object.keys(r))].filter(c=>c!=="outing_name")),"outing_name"];
  const lines=[columns.join(","),...records.map(row=>columns.map(column=>{const v=row[column];return csvCell(v==null?null:typeof v==="object"?JSON.stringify(v):String(v));}).join(","))];
  return { body: `\uFEFF${lines.join("\r\n")}\r\n`, filename, contentType: "text/csv; charset=utf-8" };
}

// =====================================================================================================================
// 008 · T036 · La distribución mensual en la exportación (research R15; ADR-021 §7.2; FR-083, FR-090). Lee SOLO por las dos
// lecturas expuestas, que ya llevan la privacidad: el historial completo de Yo de quien exporta y el de Nosotros
// (operaciones y cambios de cifra por tramos) por distribution_history, y la cifra por mes como la ve Nosotros por
// distribution_screen. Nada de UUID (metas por nombre, personas como me/partner), seq, part, op, version, claves ni
// cursores; `choice` con el vocabulario propio de src/domain/distribution/choice.ts (M-5). Orden total en todo, sin
// depender del plan ni de la zona: entradas por instante (UTC, 6 decimales) y rango de su fuente (R7); asignaciones por
// destino y nombre con la intercalación C; metas iguales de nombre por su creación y su id, que no se exportan.
// =====================================================================================================================
type DistributionReads = {
  me: DistributionHistoryEntry[];
  /** null: quien exporta no tiene pareja activa (distribution_history da JT605 en us). */
  us: DistributionHistoryEntry[] | null;
  byMonth: { month: string; me: string | null; partner: string | null }[];
  ranks: { me: number; partner: number };
};
const HISTORY_LIMIT = 50;

async function wholeHistory(client: SupabaseClient, context: "me" | "us", options: PageOptions) {
  const limit = Math.min(Math.max(options.pageSize ?? HISTORY_LIMIT, 1), HISTORY_LIMIT);
  const entries: DistributionHistoryEntry[] = [];
  for (let cursor: string | null = null; ;) {
    const page = await distributionHistory(client, { context, cursor, limit });
    entries.push(...page.entries);
    if (!page.next_cursor || !page.entries.length) return entries;
    cursor = page.next_cursor;
  }
}

const monthIndex = (month: string) => Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1;
const monthOf = (index: number) => `${String(Math.floor(index / 12)).padStart(4, "0")}-${String((index % 12) + 1).padStart(2, "0")}-01`;

async function readDistribution(client: SupabaseClient, options: PageOptions): Promise<DistributionReads> {
  const me = await wholeHistory(client, "me", options);
  let us: DistributionHistoryEntry[] | null = null;
  try {
    us = await wholeHistory(client, "us", options);
  } catch (error) {
    if (!(error instanceof DbError) || error.kind !== "distributionNotFound") throw error;
  }
  const ranks = { me: 1, partner: 2 };
  if (us === null) return { me, us, byMonth: [], ranks };
  // M-4: el primer mes de by_month sale solo de lo que quien exporta ya ve: las operaciones de Nosotros, el «desde» de los
  // tramos de los cambios de cifra y las operaciones de su propio Yo. Nunca de las revisiones de Yo de la otra persona.
  const candidates = [...me, ...us].flatMap((e) => e.kind === "operation" ? (e.operation ? [e.operation.month] : []) : (e.segments ?? []).map((s) => `${s.from}-01`));
  if (!candidates.length) return { me, us, byMonth: [], ranks };
  const first = candidates.reduce((a, b) => (monthIndex(b) < monthIndex(a) ? b : a));
  const head = await distributionScreen(client, { context: "us", month: first });
  const rest = Array.from({ length: Math.max(monthIndex(head.horizon_last_month) - monthIndex(first), 0) }, (_, i) => monthOf(monthIndex(first) + i + 1));
  const screens = [head];
  // Una pantalla por mes, una tras otra: cada una compone sus componentes en su propia instantánea; en paralelo cargaban la
  // base de más (un 57014 en juntia-dev con seis a la vez).
  for (const month of rest) screens.push(await distributionScreen(client, { context: "us", month }));
  for (const f of head.figures ?? []) ranks[f.person] = f.rank;
  const figure = (s: (typeof screens)[number], person: "me" | "partner") => s.figures?.find((f) => f.person === person)?.amount_minor ?? null;
  return { me, us, byMonth: screens.map((s) => ({ month: s.month, me: figure(s, "me"), partner: figure(s, "partner") })), ranks };
}

/** Instante de PostgreSQL (cualquier desfase, hasta 6 decimales) → microsegundos desde la época, en UTC. */
function instantMicros(text: string): bigint {
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,6}))?(Z|[+-]\d{2}(?::?\d{2})?)$/.exec(text);
  if (!m) throw new DbError("unexpected");
  const [, y, mo, d, h, mi, s, frac = "", zone] = m;
  let micros = BigInt(Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s))) * 1000n + BigInt(frac.padEnd(6, "0"));
  if (zone !== "Z") {
    const sign = zone.startsWith("-") ? -1n : 1n;
    const digits = zone.slice(1).replace(":", "");
    micros -= sign * (BigInt(Number(digits.slice(0, 2)) * 60 + Number(digits.slice(2, 4) || "0")) * 60_000_000n);
  }
  return micros;
}
/** «2026-12-11T15:02:11.123456Z»: UTC con 6 decimales, para que el archivo no dependa de la zona. */
function utcText(micros: bigint) {
  const seconds = micros / 1_000_000n;
  return `${new Date(Number(seconds) * 1000).toISOString().slice(0, 19)}.${String(micros % 1_000_000n).padStart(6, "0")}Z`;
}
const encoder = new TextEncoder();
/** Intercalación C: bytes UTF-8, como `collate "C"` en PostgreSQL. */
function compareC(a: string, b: string) {
  const x = encoder.encode(a), y = encoder.encode(b);
  for (let i = 0; i < Math.min(x.length, y.length); i++) if (x[i] !== y[i]) return x[i] - y[i];
  return x.length - y.length;
}
const compareText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const DESTINATIONS = ["day_to_day", "commitments", "goal", "other"] as const;

function buildDistribution(reads: DistributionReads, goalData: readonly GoalTransport[]) {
  if (!reads.me.length && !reads.us?.length && !reads.byMonth.length) return null;
  const goalOf = new Map(goalData.map((g) => [g.id, g]));
  const goalName = (id: string | null | undefined) => (id ? goalOf.get(id)?.name ?? null : null);
  const byGoal = (a: string, b: string) => {
    const x = goalOf.get(a), y = goalOf.get(b);
    return compareC(x?.name ?? "", y?.name ?? "") || compareText(x?.created_at ?? "", y?.created_at ?? "") || compareText(a, b);
  };
  const allocations = (list: readonly DistributionAllocation[]) => [...list]
    .sort((a, b) => DESTINATIONS.indexOf(a.destination) - DESTINATIONS.indexOf(b.destination)
      || (a.destination === "goal" ? byGoal(a.goal_id ?? "", b.goal_id ?? "") : compareC(a.label ?? "", b.label ?? "")))
    .map((a) => ({ destination: a.destination, ...(a.destination === "goal" ? { goal_name: goalName(a.goal_id) } : {}),
      ...(a.destination === "other" ? { label: a.label ?? null } : {}), amount_minor: a.amount_minor }));
  const provisions = (ids: readonly string[]) => [...ids].sort(byGoal).map(goalName);
  const rank = (e: DistributionHistoryEntry) => (e.source === "us" ? 0 : reads.ranks[e.source]);
  const sorted = (entries: readonly DistributionHistoryEntry[]) => entries
    .map((e) => ({ e, at: instantMicros(e.recorded_at) }))
    .sort((x, y) => (x.at < y.at ? -1 : x.at > y.at ? 1 : rank(x.e) - rank(y.e)));
  const operation = (e: DistributionHistoryEntry) => {
    const op = e.operation;
    if (!op || !(CHOICES as readonly string[]).includes(op.choice)) throw new DbError("unexpected");
    return { ...op, revisions: [...op.revisions].sort((a, b) => a.revision_ref - b.revision_ref) };
  };
  const base = (r: DistributionHistoryRevision) => (!r.base || r.base.mode === "none" ? "none" as const
    : { amount_minor: r.base.amount_minor, written_on: r.base.written_on, mode: r.base.mode });

  const meHistory = sorted(reads.me.filter((e) => e.kind === "operation")).map(({ e, at }, i) => {
    const op = operation(e);
    return { entry_ref: i + 1, recorded_at: utcText(at), choice: op.choice, month: op.month,
      revisions: op.revisions.map((r) => ({ revision_ref: r.revision_ref, revision_effect: r.revision_effect, month: r.month, base: base(r),
        allocations: allocations(r.allocations), provision_goals: provisions(r.provision_goal_ids), shared_figure: r.shared_figure_minor ?? null })) };
  });
  const us = sorted(reads.us ?? []);
  const usHistory = us.filter(({ e }) => e.kind === "operation").map(({ e, at }, i) => {
    const op = operation(e);
    return { entry_ref: i + 1, recorded_at: utcText(at), author: e.author, choice: op.choice, month: op.month,
      revisions: op.revisions.map((r) => ({ revision_ref: r.revision_ref, revision_effect: r.revision_effect, month: r.month,
        allocations: allocations(r.allocations), provision_goals: provisions(r.provision_goal_ids) })) };
  });
  const changes = us.filter(({ e }) => e.kind === "figure_change").map(({ e, at }) => ({ recorded_at: utcText(at), author: e.author,
    segments: [...(e.segments ?? [])].sort((a, b) => compareText(a.from, b.from))
      .map((s) => ({ from: s.from, to: s.to, before_minor: s.before_minor, after_minor: s.after_minor })) }));
  const json = planningMoney({
    distribution_me: { history: meHistory },
    distribution_us: { history: usHistory },
    distribution_shared_figures: { by_month: reads.byMonth, changes },
  });

  // CSV: una fila de entrada por revisión (con revision_ref y revision_effect) y una por asignación, con el entry_ref de su
  // operación y el revision_ref de su revisión (R15). Agrupadas por record_type, en el orden de R15.
  const entryRows = (context: "me" | "us", history: readonly (typeof meHistory[number] | typeof usHistory[number])[]) => history.flatMap((e) =>
    e.revisions.map((r) => ({ record_type: `distribution_${context}_entry`, context, entry_ref: e.entry_ref, revision_ref: r.revision_ref,
      revision_effect: r.revision_effect, recorded_at: e.recorded_at, ...("author" in e ? { author: e.author } : {}), choice: e.choice, month: e.month,
      revision_month: r.month, ...("base" in r ? { base_mode: r.base === "none" ? "none" : r.base.mode, base_amount_minor: r.base === "none" ? null : r.base.amount_minor,
        base_written_on: r.base === "none" ? null : r.base.written_on } : {}),
      provision_goals: r.provision_goals, ...("shared_figure" in r ? { shared_figure: r.shared_figure } : {}) })));
  const allocationRows = (context: "me" | "us", history: readonly (typeof meHistory[number] | typeof usHistory[number])[]) => history.flatMap((e) =>
    e.revisions.flatMap((r) => r.allocations.map((a) => ({ record_type: `distribution_${context}_allocation`, context, entry_ref: e.entry_ref,
      revision_ref: r.revision_ref, destination: a.destination, goal_name: "goal_name" in a ? a.goal_name : null, label: "label" in a ? a.label : null,
      amount_minor: a.amount_minor }))));
  const csv: Record<string, unknown>[] = [
    ...entryRows("me", meHistory), ...allocationRows("me", meHistory), ...entryRows("us", usHistory), ...allocationRows("us", usHistory),
    ...reads.byMonth.map((f) => ({ record_type: "distribution_shared_figure", context: "us", month: f.month, me: f.me, partner: f.partner })),
    ...changes.map((c) => ({ record_type: "distribution_shared_figure_change", context: "us", recorded_at: c.recorded_at, author: c.author, segments: c.segments })),
  ];
  return { json, csv };
}

// =====================================================================================================================
// 009 · T015 · Créditos y deudas en la exportación (ADR-022 §7 y §11; FR-091). Por credits_screen: los de Yo de quien
// exporta y los de Nosotros, nunca los privados del otro (la RLS no los deja leer). Sin UUID, versiones ni vínculos por
// id; personas como me/partner, como la distribución; importes y la tasa mensual como texto; solo eventos vigentes.
// =====================================================================================================================
function buildCredits(screen: CreditsScreen) {
  const all = [...screen.credits, ...(screen.sharedCredits ?? [])];
  if (!all.length) return null;
  const credit = (c: CreditListItem, ref: number) => ({
    credit_ref: ref, context: c.context, name: c.name, legal_holder: c.legalHolder, start_kind: c.startKind, start_date: c.startDate,
    principal_minor: c.principalMinor.toString(), rate_ea_millionths: c.rateEaMillionths, rate_monthly_e18: c.rateMonthlyE18.toString(),
    installment_minor: c.installmentMinor.toString(), insurance_minor: c.insuranceMinor.toString(), term_months: c.termMonths, first_due_date: c.firstDueDate, pay_day: c.payDay,
    status: c.status, shares: c.shares?.map((s) => ({ person: s.person, percent: s.percent })) ?? null, created_at: c.createdAt, updated_at: c.updatedAt,
  });
  const events = (c: CreditListItem) => c.events.filter((e) => e.voidedAt === null).map((e) => ({
    kind: e.kind, effective_date: e.effectiveDate, amount_minor: e.amountMinor.toString(), prepayment_mode: e.prepaymentMode,
    is_anchor: e.isAnchor, remaining_months: e.remainingMonths, author: e.author, created_at: e.createdAt,
  }));
  const credits = planningMoney(all.map((c, i) => ({ ...credit(c, i + 1), events: events(c) })));
  return {
    json: { credits },
    csv: all.flatMap((c, i) => {
      const { shares, ...row } = credit(c, i + 1);
      return [{ record_type: "credit", ...row, shares }, ...events(c).map((e) => ({ record_type: "credit_event", context: c.context, credit_ref: i + 1, ...e }))];
    }) as Record<string, unknown>[],
  };
}

// =====================================================================================================================
// 010 · T014 · Patrimonio en la exportación (ADR-023 §9; FR-091). Por net_worth_screen: los elementos de Yo de quien
// exporta y los de Nosotros, nunca los privados del otro (la RLS no los deja leer). Sin UUID ni versiones: el elemento
// va por su `item_ref`, la foto que confirma otra solo dice `confirms_previous` y el crédito vinculado va por el
// `credit_ref` de la clave `credits` (los dos salen de la misma lectura de credits_screen). Personas como me/partner;
// importes como texto; solo fotos vigentes (no anuladas), en orden de fecha y registro.
// =====================================================================================================================
function buildNetWorth(screen: NetWorthScreen, creditScreen: CreditsScreen) {
  const all = [...screen.items, ...(screen.sharedItems ?? [])];
  if (!all.length) return null;
  const creditIds = [...creditScreen.credits, ...(creditScreen.sharedCredits ?? [])].map((c) => c.id);
  const item = (x: NetWorthListItem, ref: number) => ({
    item_ref: ref, context: x.context, item_class: x.itemClass, item_type: x.itemType, name: x.name, note: x.note, legal_holder: x.legalHolder,
    availability: x.availability, maturity_date: x.maturityDate, final_price_minor: x.finalPriceMinor?.toString() ?? null,
    acquisition_minor: x.acquisitionMinor?.toString() ?? null, status: x.status,
    shares: x.shares?.map((s) => ({ person: s.person, percent: s.percent })) ?? null,
    linked_credit_refs: x.creditIds.map((id) => creditIds.indexOf(id)).filter((i) => i >= 0).map((i) => i + 1),
    created_at: x.createdAt, updated_at: x.updatedAt,
  });
  const snapshots = (x: NetWorthListItem) => x.snapshots.filter((s) => s.voidedAt === null).map((s) => ({
    as_of_date: s.asOfDate, amount_minor: s.amountMinor.toString(), confirms_previous: s.confirmsSnapshotId !== null, author: s.author, created_at: s.createdAt,
  }));
  const net_worth_items = planningMoney(all.map((x, i) => ({ ...item(x, i + 1), snapshots: snapshots(x) })));
  return {
    json: { net_worth_items },
    csv: all.flatMap((x, i) => {
      const { shares, linked_credit_refs, ...row } = item(x, i + 1);
      return [{ record_type: "net_worth_item", ...row, shares, linked_credit_refs },
        ...snapshots(x).map((s) => ({ record_type: "net_worth_snapshot", context: x.context, item_ref: i + 1, ...s }))];
    }) as Record<string, unknown>[],
  };
}

// =====================================================================================================================
// 011 · T014 · Flujo y liquidez en la exportación (ADR-024 §6; FR-096). Por cash_flow_export: los vínculos meta–cuenta de
// las metas que quien exporta ve y el historial de declaraciones del gasto esencial de Yo de quien exporta y de Nosotros,
// nunca lo privado del otro (la RLS no lo deja leer). Sin UUID ni versiones: la meta va por su nombre y su contexto (como
// goal_entries) y la cuenta por el `item_ref` de la clave `net_worth_items` de este mismo archivo. Son dos lecturas
// distintas (cash_flow_export y net_worth_screen), no una instantánea: un vínculo quitado sale con `unlinked: true` y
// `account_ref` nulo; uno con cuenta que no está entre las cuentas exportadas (archivada o cambiada entre las dos
// lecturas) sale con `unlinked: false` y `account_ref` nulo, sin confundirse. Personas como me/partner; importes como texto.
// =====================================================================================================================
function buildCashFlow(data: CashFlowExport, worth: NetWorthScreen, goals: readonly { id: string; name: string; context: string }[]) {
  if (!data.links.length && !data.essential.length) return null;
  const itemIds = [...worth.items, ...(worth.sharedItems ?? [])].map((x) => x.id);
  const goal = (id: string) => goals.find((g) => g.id === id);
  const goal_account_links = data.links.map((l) => ({
    context: goal(l.goalId)?.context ?? null, goal_name: goal(l.goalId)?.name ?? null,
    unlinked: l.itemId === null,
    account_ref: l.itemId === null || !itemIds.includes(l.itemId) ? null : itemIds.indexOf(l.itemId) + 1,
    created_at: l.createdAt, updated_at: l.updatedAt,
  }));
  const essential_expense_declarations = planningMoney(data.essential.map((d) => ({
    context: d.context, amount_minor: d.amountMinor.toString(), declared_on: d.declaredOn, author: d.author, created_at: d.createdAt,
  })));
  const json = {
    ...(goal_account_links.length ? { goal_account_links } : {}),
    ...(essential_expense_declarations.length ? { essential_expense_declarations } : {}),
  };
  return {
    json,
    csv: [
      ...goal_account_links.map((x) => ({ record_type: "goal_account_link", ...x })),
      ...essential_expense_declarations.map((x) => ({ record_type: "essential_expense_declaration", ...x })),
    ] as Record<string, unknown>[],
  };
}

// =====================================================================================================================
// 012 · T014 · Proyecciones y escenarios en la exportación (ADR-025; FR-084). Por projection_export: el historial de
// supuestos de la base, las marcas y los escenarios con sus ajustes, de Yo de quien exporta y de Nosotros, nunca lo privado
// del otro (la RLS no lo deja leer). Sin UUID ni versiones: la recurrencia, el crédito y el bien van por el `*_ref` de su
// colección en este mismo archivo y la meta por su nombre; lo apuntado que ya no está en el archivo sale nulo, sin decir
// por qué. Solo entradas guardadas: ninguna cifra proyectada.
// =====================================================================================================================
type ProjectionRefs = { recurrences: readonly string[]; credits: readonly string[]; items: readonly string[]; goalName: (id: string) => string | null };
function buildProjections(data: ProjectionExport, refs: ProjectionRefs) {
  if (!data.assumptions.length && !data.marks.length && !data.scenarios.length) return null;
  const refOf = (list: readonly string[], id: unknown) => (typeof id === "string" && list.includes(id) ? list.indexOf(id) + 1 : null);
  const projection_base_assumptions = planningMoney(data.assumptions.map((d) => ({
    context: d.context, declared_on: d.declared_on, author: d.author, start_groups: d.start_groups, other_expenses_kind: d.other_expenses_kind,
    other_expenses_minor: d.other_expenses_minor, other_expenses_min_minor: d.other_expenses_min_minor,
    other_expenses_max_minor: d.other_expenses_max_minor, include_partner_share: d.include_partner_share,
    default_horizon_months: d.default_horizon_months,
  })));
  const projection_asset_marks = data.marks.map((m) => ({
    context: m.context, recurrence_ref: refOf(refs.recurrences, m.rule_id), unmarked: m.item_id === null, item_ref: refOf(refs.items, m.item_id),
  }));
  const projection_scenarios = planningMoney(data.scenarios.map((x, i) => ({
    scenario_ref: i + 1, context: x.context, name: x.name, horizon_months: x.horizon_months,
    adjustments: (x.adjustments as Record<string, unknown>[]).map((a) => ({
      position: a.position, kind: a.kind, label: a.label, recurrence_ref: refOf(refs.recurrences, a.rule_id), credit_ref: refOf(refs.credits, a.credit_id),
      goal_name: typeof a.goal_id === "string" ? refs.goalName(a.goal_id) : null, item_ref: refOf(refs.items, a.item_id),
      amount_minor: a.amount_minor, amount_min_minor: a.amount_min_minor, amount_max_minor: a.amount_max_minor,
      other_expenses_kind: a.other_expenses_kind, include_partner_share: a.include_partner_share, goal_target_minor: a.goal_target_minor,
      starts_on: a.starts_on, ends_on: a.ends_on, installments: a.installments, frequency: a.frequency, credit_mode: a.credit_mode,
      rate_ea_millionths: a.rate_ea_millionths, share_first_member_bp: a.share_first_member_bp,
    })),
  })));
  const json = {
    ...(projection_base_assumptions.length ? { projection_base_assumptions } : {}),
    ...(projection_asset_marks.length ? { projection_asset_marks } : {}),
    ...(projection_scenarios.length ? { projection_scenarios } : {}),
  };
  return {
    json,
    csv: [
      ...projection_base_assumptions.map((x) => ({ record_type: "projection_base_assumption", ...x })),
      ...projection_asset_marks.map((x) => ({ record_type: "projection_asset_mark", ...x })),
      ...projection_scenarios.flatMap(({ adjustments, ...x }) => [{ record_type: "projection_scenario", ...x },
        ...adjustments.map((a) => ({ record_type: "projection_adjustment", context: x.context, scenario_ref: x.scenario_ref, ...a }))]),
    ] as Record<string, unknown>[],
  };
}
