// 007 · T017 · Calendario gemelo (ADR-016 [V] P2; research R4; F142-13). Recorre tests/fixtures/recurrences/calendar-cases.json,
// llama a juntia_private.recurring_positions por la conexión del runner y compara fila a fila con el dominio
// (src/domain/recurrences/calendar.ts) y con la fila esperada de la tabla. Una sola consulta para todos los casos.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { positions, type Calendar } from "@/domain/recurrences/calendar";
import { runnerSql } from "./support/sql";

type Row = [number, string, string];
type Case = { id: string; calendar: Calendar; from: number; to: string; expected: Row[] };
const cases = (JSON.parse(readFileSync(join(process.cwd(), "tests/fixtures/recurrences/calendar-cases.json"), "utf8")) as { positions: Case[] }).positions;
const lit = (v: string | number | null | undefined) => (v === null || v === undefined ? "null" : typeof v === "number" ? String(v) : `'${String(v).replace(/'/g, "''")}'`);

describe("P2 · gemelo SQL de recurring_positions", () => {
  it("cada caso de la tabla da las mismas filas en SQL, en el dominio y en la tabla", () => {
    const values = cases.map((c) => `(${lit(c.id)},${lit(c.calendar.unit)},${c.calendar.interval},${lit(c.calendar.origin)}::date,${lit(JSON.stringify(c.calendar.days))}::jsonb,`
      + `${lit(c.calendar.end_date ?? null)}::date,${lit(c.calendar.count ?? null)}::integer,${c.from},${lit(c.to)}::date)`).join(",\n");
    const out = runnerSql(`select coalesce(jsonb_object_agg(c.id,coalesce((select jsonb_agg(jsonb_build_array(p."position",p.period_start,p.planned_date) order by p."position")
      from juntia_private.recurring_positions(c.unit,c.iv,c.origin,c.days,c.end_date,c.cnt,c.from_pos,c.to_date) p),'[]'::jsonb)),'{}'::jsonb)::text
      from (values ${values}) c(id,unit,iv,origin,days,end_date,cnt,from_pos,to_date);`);
    const sql = JSON.parse(out) as Record<string, Row[]>;
    expect(Object.keys(sql).sort()).toEqual(cases.map((c) => c.id).sort());
    for (const c of cases) {
      const domain = positions(c.calendar, c.from, c.to).map((p) => [p.position, p.periodStart, p.plannedDate]);
      expect(sql[c.id], `${c.id}: SQL frente a la tabla`).toEqual(c.expected);
      expect(sql[c.id], `${c.id}: SQL frente al dominio`).toEqual(domain);
    }
  });
});
