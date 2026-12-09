// 007 PR B2 · T093 — capa: unidad (Vitest). El volumen D-8 (scripts/dev-target/volume-d8.mjs y seed-volume-d8.mjs): el guardia de
// destino rechaza cualquier ref que no sea juntia-dev ANTES de crear un cliente; el recuento exacto por tabla; solo importes
// hipotéticos de contracts/dataset.md; la siembra se detiene si el recuento no cuadra; y el manifiesto de la limpieza es válido
// para el borrado administrativo de la 005 solo con target juntia-dev. T093 (PR de diagnóstico): el modo --explain pasa por el
// mismo guardia, sus guiones de medición terminan en rollback y no escriben nada, y la parte C es obligatoria.
import { describe, expect, it, vi } from "vitest";
import { validateManifest } from "../scripts/account-deletion/run.mjs";
import { DEV_REF, PROD_REF } from "../scripts/dev-target/guard.mjs";
import { explainRun, seedDeletionManifest, volumeD8, volumeTarget } from "../scripts/dev-target/seed-volume-d8.mjs";
import { NAME_PREFIX, parseExplainOutput, VOLUME_D8, volumeD8Counts, volumeD8ExplainSql, volumeD8MeasureSql, volumeD8Plan, volumeD8Sql } from "../scripts/dev-target/volume-d8.mjs";

const env = (ref: string) => ({
  JUNTIA_DEV_SUPABASE_URL: `https://${ref}.supabase.co`, JUNTIA_DEV_PUBLISHABLE_KEY: "sb_publishable_x", JUNTIA_DEV_SECRET_KEY: "sb_secret_y",
  JUNTIA_DEV_DB_URL: `postgresql://postgres:pw@db.${ref}.supabase.co:5432/postgres`,
});
const SARA = "11111111-1111-4111-8111-111111111111";
const TOMAS = "22222222-2222-4222-8222-222222222222";
const GROUP = "33333333-3333-4333-8333-333333333333";
const TODAY = "2026-12-08";

describe("volumen D-8 · guardia de destino (solo itfrhnadovezpahikuol)", () => {
  it.each([["producción", PROD_REF], ["otro proyecto", "otroproyectoabcdefgh"]])("rechaza %s antes de crear ningún cliente", async (_name, ref) => {
    const deps = vi.fn();
    for (const mode of ["seed", "measure", "explain", "cleanup"] as const) {
      await expect(volumeD8({ mode, fileEnv: env(ref), deps, password: "x".repeat(12), today: TODAY })).rejects.toThrow(/Guardia de destino/);
    }
    expect(() => volumeTarget({ fileEnv: env(ref) })).toThrow(/Guardia de destino/);
    expect(deps).not.toHaveBeenCalled();
  });

  it("rechaza un proyecto enlazado que no es juntia-dev, aunque .env.test apunte a dev", async () => {
    const deps = vi.fn();
    await expect(volumeD8({ fileEnv: env(DEV_REF), linkedRefs: [{ where: "el worktree", ref: "otroproyectoabcdefgh" }], deps, today: TODAY })).rejects.toThrow(/Guardia de destino/);
    expect(deps).not.toHaveBeenCalled();
  });

  it("acepta juntia-dev", () => {
    expect(volumeTarget({ fileEnv: env(DEV_REF) }).ref).toBe(DEV_REF);
  });
});

describe("volumen D-8 · el plan y su recuento exacto por tabla", () => {
  const plan = volumeD8Plan({ today: TODAY });

  it("40 reglas de D-8 (20 de Sara, 10 de Tomás, 10 compartidas) y la D-3 diaria de Sara desde hace 400 días", () => {
    const by = (owner: string) => plan.rules.filter((r) => r.owner === owner && r.unit !== "day").length;
    expect([by("sara"), by("tomas"), by("shared")]).toEqual([VOLUME_D8.sara, VOLUME_D8.tomas, VOLUME_D8.shared]);
    const daily = plan.rules.filter((r) => r.unit === "day");
    expect(daily).toHaveLength(1);
    expect(daily[0]).toMatchObject({ owner: "sara", start: "2025-11-03", past: 401 });
    expect(plan.rules.every((r) => r.name.startsWith(NAME_PREFIX) && r.name.length <= 60)).toBe(true);
  });

  it("24 meses de historia con hechos en el 30 % de las posiciones pasadas", () => {
    const monthly = plan.rules.filter((r) => r.unit === "month");
    expect(monthly.every((r) => r.start === "2024-12-01" && (r.past === 24 || r.past === 25) && r.facts === 7)).toBe(true);
    const past = plan.rules.reduce((n, r) => n + r.past, 0);
    const facts = plan.rules.reduce((n, r) => n + r.facts, 0);
    // ⌊3k/10⌋ por regla: el 30 % por defecto (7 de 24 o 25 en las mensuales).
    expect(plan.rules.every((r) => r.facts === Math.floor((3 * r.past) / 10))).toBe(true);
    expect(facts / past).toBeGreaterThan(0.29);
    expect(facts / past).toBeLessThanOrEqual(0.3);
  });

  it("el recuento exacto por tabla del 8 de diciembre de 2026", () => {
    expect(volumeD8Counts(plan)).toEqual({
      "auth.users": 2, "juntia_data.signup_allowlist": 2, "juntia_data.profiles": 2, "juntia_data.groups": 1, "juntia_data.group_members": 2,
      "juntia_data.group_invitations": 1, "juntia_data.recurring_rules": 41, "juntia_data.recurring_rule_versions": 41,
      "juntia_data.recurring_occurrences": 500, "juntia_data.recurring_occurrence_links": 500, "juntia_data.transactions": 500,
      "juntia_data.transaction_allocations": 154, "juntia_data.audit_events": 1041, "juntia_data.idempotency_records": 1041,
    });
  });

  it("solo importes hipotéticos de contracts/dataset.md, por las funciones reales y sin ningún ref de producción", () => {
    const { sql } = volumeD8Sql({ sara: SARA, tomas: TOMAS, groupId: GROUP, today: TODAY });
    const allowed = new Set(["180000000", "12000000", "9500000", "6500000", "10000000", "15000000", "18000000", "24000000", "6000000", "9000000"]);
    const amounts = [...sql.matchAll(/"amount_(?:min_|max_)?minor":"(\d+)"|'amount_minor','(\d+)'/g)].map((m) => m[1] ?? m[2]);
    expect(amounts.length).toBeGreaterThan(41);
    expect(amounts.filter((a) => !allowed.has(a))).toEqual([]);
    expect(sql).toContain("public.create_recurring_rule(");
    expect(sql).toContain("public.confirm_expense_occurrence(");
    expect(sql).not.toMatch(/insert into juntia_data\.recurring_/);
    expect(sql.toLowerCase()).not.toContain(PROD_REF);
    expect(volumeD8MeasureSql({ sara: SARA, today: TODAY }).toLowerCase()).not.toContain(PROD_REF);
  });
});

describe("volumen D-8 · siembra y limpieza", () => {
  const fakeDeps = (counts: Record<string, number>) => {
    const statements: string[] = [];
    const deleteAccounts = vi.fn(async () => undefined);
    const deps = () => ({
      sql: (text: string) => {
        statements.push(text);
        if (text.startsWith("select jsonb_build_object('auth.users'")) return JSON.stringify(counts);
        if (text.includes("from juntia_data.group_members")) return GROUP;
        return "";
      },
      admin: { findUser: async (email: string) => (email.startsWith("volumen-sara") ? SARA : TOMAS), createUser: vi.fn() },
      deleteAccounts,
    });
    return { deps, statements, deleteAccounts };
  };

  it("siembra en juntia-dev y se detiene si el recuento no cuadra", async () => {
    const expected = volumeD8Counts(volumeD8Plan({ today: TODAY }));
    const ok = fakeDeps(expected);
    await expect(volumeD8({ fileEnv: env(DEV_REF), deps: ok.deps, today: TODAY })).resolves.toMatchObject({ done: true });
    const off = fakeDeps({ ...expected, "juntia_data.transactions": 499 });
    await expect(volumeD8({ fileEnv: env(DEV_REF), deps: off.deps, today: TODAY })).rejects.toThrow(/no cuadra en juntia_data\.transactions/);
  });

  it("la limpieza usa el borrado administrativo de la 005 con las dos cuentas y su pareja", async () => {
    const { deps, deleteAccounts } = fakeDeps({});
    await volumeD8({ mode: "cleanup", fileEnv: env(DEV_REF), deps, today: TODAY });
    expect(deleteAccounts).toHaveBeenCalledWith({ users: [SARA, TOMAS], groupId: GROUP });
  });

  it("el manifiesto de la limpieza es válido solo para juntia-dev", () => {
    const manifest = seedDeletionManifest({ users: [SARA, TOMAS], groupId: GROUP, accessTokenLifetime: 3600 });
    expect(validateManifest(manifest, { target: "juntia-dev" })).toBeTruthy();
    expect(() => validateManifest(manifest, { target: "production" })).toThrow(/target no coincide/);
  });
});

describe("volumen D-8 · T093, el diagnóstico (--explain)", () => {
  const scripts = volumeD8ExplainSql({ sara: SARA, tomas: TOMAS, today: TODAY, repeats: 3 });

  it("las tres partes de medición corren dentro de begin … rollback y nunca hacen commit", () => {
    for (const part of [scripts.autoExplain, scripts.ownerPlans, scripts.timings]) {
      expect(part).toMatch(/\bbegin;/);
      expect(part.trim().endsWith("rollback;")).toBe(true);
      expect(part.toLowerCase()).not.toMatch(/\bcommit\b/);
    }
  });

  it("ninguna parte cambia el esquema, un permiso ni un ajuste persistente, y ninguna nombra producción", () => {
    const all = Object.values(scripts).join("\n").toLowerCase();
    expect(all).not.toMatch(/\b(alter|grant|revoke|create|drop|truncate|insert into|delete from|update juntia)\b/);
    expect(all).not.toContain(PROD_REF);
  });

  it("mide como Sara con la RLS (authenticated y sus claims) y suma a Tomás como tercer punto", () => {
    expect(scripts.autoExplain).toContain(`set local role authenticated; set local "request.jwt.claims"='{"sub":"${SARA}","role":"authenticated"}'`);
    expect(scripts.timings).toContain(`'{"sub":"${TOMAS}","role":"authenticated"}'`);
    expect(scripts.timings).toContain("between_me_completo_tomas");
    // Un bloque do por lectura: el statement_timeout rige cada sentencia (corrida del 8 dic 2026).
    expect(scripts.timings.match(/^do \$t\$/gm)?.length).toBeGreaterThan(15);
    // La ablación sin RLS vuelve al dueño y regresa a authenticated antes del descarte.
    expect(scripts.timings.indexOf("reset role;")).toBeLessThan(scripts.timings.indexOf("set local role authenticated;\ndo"));
  });

  it("la parte B prepara el cuerpo con sus parámetros en orden y con plan genérico", () => {
    expect(scripts.ownerPlans).toContain("set local plan_cache_mode=force_generic_plan;");
    ["p_from", "p_to", "p_context", "p_rule_id", "p_position"].forEach((p, i) => expect(scripts.ownerPlans).toContain(`\\m${p}\\M','$${i + 1}'`));
    expect(scripts.ownerPlans).toContain("prepare t093_between(date,date,text,uuid,integer) as :t093_q;");
  });

  it("valida sus entradas", () => {
    expect(() => volumeD8ExplainSql({ sara: "x", tomas: TOMAS, today: TODAY })).toThrow(/UUID/);
    expect(() => volumeD8ExplainSql({ sara: SARA, tomas: TOMAS, today: TODAY, repeats: 21 })).toThrow(/repeats/);
  });

  it("separa la salida por sus marcas", () => {
    expect(parseExplainOutput("x\n### A uno\na\nb\n### C tiempos\n{}")).toEqual({ _: ["x"], "A uno": ["a", "b"], "C tiempos": ["{}"] });
  });

  it("la parte A puede fallar sola; el contexto y la parte C detienen el diagnóstico", async () => {
    const ok = { status: 0, stdout: '### C tiempos\n{"pending_me":{"ms":[30,10,20],"valor":776}}', stderr: "" };
    const sqlRaw = vi.fn((text: string) => (text.includes("set local auto_explain") ? { status: 3, stdout: "", stderr: "ERROR: permission denied" } : ok));
    const run = await explainRun({ sqlRaw, sara: SARA, tomas: TOMAS, today: TODAY, repeats: 3 });
    expect(sqlRaw).toHaveBeenCalledTimes(4);
    expect(run.files.autoExplain.status).toBe(3);
    expect(run.summary.pending_me).toEqual({ mediana_ms: 20, min_ms: 10, max_ms: 30, valor: 776 });
    const failing = vi.fn((text: string) => (text.includes("juntia.t093") ? { status: 3, stdout: "", stderr: "ERROR: x" } : ok));
    const stopped = await explainRun({ sqlRaw: failing, sara: SARA, tomas: TOMAS, today: TODAY, repeats: 3 });
    expect(stopped.error).toMatch(/timings/);
    // Lo ya obtenido (los planes de A y B) no se pierde.
    expect(stopped.files.ownerPlans.status).toBe(0);
  });

  it("ningún `set` de sesión: antes de cada begin no hay ningún set, y dentro todos son `set local` (M-1)", () => {
    for (const part of [scripts.autoExplain, scripts.ownerPlans, scripts.timings]) {
      const [before] = part.split(/\bbegin;/);
      expect(before).not.toMatch(/\bset\b/i);
      for (const line of part.split("\n")) if (/^\s*set\s/i.test(line)) expect(line).toMatch(/^\s*set local\s/i);
    }
    expect(scripts.autoExplain.trim().startsWith("begin;")).toBe(true);
  });

  it("--explain no escribe en la base: `sql` solo recibe lecturas y `sqlRaw`, el contexto o guiones dentro de begin … rollback (I-1)", async () => {
    const sqlCalls: string[] = [];
    const rawCalls: string[] = [];
    const deps = () => ({
      sql: (text: string) => { sqlCalls.push(text); return text.includes("from juntia_data.group_members") ? GROUP : ""; },
      sqlRaw: (text: string) => { rawCalls.push(text); return { status: 0, stdout: "### C tiempos\n{}", stderr: "" }; },
      admin: { findUser: async (email: string) => (email.startsWith("volumen-sara") ? SARA : TOMAS), createUser: vi.fn() },
    });
    await expect(volumeD8({ mode: "explain", fileEnv: env(DEV_REF), deps, today: TODAY, repeats: 1 })).resolves.toMatchObject({ done: true });
    expect(sqlCalls.length).toBeGreaterThan(0);
    for (const text of sqlCalls) expect(text.trim().toLowerCase()).toMatch(/^select\b/);
    expect(rawCalls).toHaveLength(4);
    const [context, ...measured] = rawCalls;
    expect(context.toLowerCase()).not.toMatch(/\b(insert|update|delete|begin|commit)\b/);
    for (const text of measured) {
      expect(text.trim().startsWith("begin;")).toBe(true);
      expect(text.trim().endsWith("rollback;")).toBe(true);
      expect(text.toLowerCase()).not.toMatch(/\bcommit\b/);
    }
  });
});
