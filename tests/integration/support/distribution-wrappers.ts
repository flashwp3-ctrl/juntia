// 008 · T033 · Envoltorio de prueba de la pantalla (ADR-021 §8, «Concurrencia real», y `[V]` 10; N-3). Se deriva de la
// definición confirmada de public.distribution_screen (pg_get_functiondef) cambiando solo el literal del ancla
// `-- @test-seam: between-components`, que la migración deja entre los dos componentes, por una llamada que espera un
// bloqueo consultivo que la prueba sostiene. Así la pantalla se detiene después de leer la revisión efectiva y antes de lo
// ejecutado, mientras otra conexión confirma una operación. Falla si el ancla falta o se repite: una migración que la
// mueva o la duplique rompe la prueba en vez de probar otra cosa. Los envoltorios viven solo en el esquema `tests` de la
// base de pruebas, se crean al empezar el caso y se borran al terminar; ninguna migración los crea.
import { runnerSql } from "./sql";

export const SEAM_ANCHOR = "-- @test-seam: between-components";
/** Clave del bloqueo consultivo que sostiene la prueba mientras la pantalla espera en el ancla. */
export const SEAM_LOCK_KEY = 800_833_010;
const SCREEN_HEADER = "CREATE OR REPLACE FUNCTION public.distribution_screen(";
const WRAPPER = "tests.distribution_screen_seam";
const WAIT = "tests.distribution_seam_wait";

const occurrences = (text: string, part: string) => text.split(part).length - 1;

/**
 * La definición del envoltorio a partir de la de la pantalla. Solo cambia el nombre y el literal del ancla; el cuerpo,
 * la volatilidad (`stable`, una sola instantánea), `security invoker` y los `set` son los de la función confirmada.
 * La espera recibe la revisión efectiva ya leída (`eff`), así que se evalúa después de ella.
 */
export function seamWrapperSql(definition: string): string {
  const anchors = occurrences(definition, SEAM_ANCHOR);
  if (anchors !== 1) {
    throw new Error(`N-3: el ancla «${SEAM_ANCHOR}» aparece ${anchors} veces en distribution_screen; se espera exactamente una`);
  }
  const literal = `'${SEAM_ANCHOR}'::text`;
  if (occurrences(definition, literal) !== 1) throw new Error(`N-3: el ancla no está como el literal ${literal} de la CTE seam`);
  if (occurrences(definition, SCREEN_HEADER) !== 1) throw new Error("N-3: la definición no es la de public.distribution_screen");
  // El cuerpo deparseado califica los parámetros con el nombre de la función (distribution_screen.p_context).
  return definition.replace(SCREEN_HEADER, `CREATE OR REPLACE FUNCTION ${WRAPPER}(`)
    .replace(/\bdistribution_screen\.(p_\w+)/g, "distribution_screen_seam.$1")
    .replace(literal, `${WAIT}((SELECT eff.j FROM eff))`);
}

/** Crea el envoltorio y su espera; devuelve la limpieza. `authenticated` los ejecuta como la pantalla de verdad. */
export function installSeamWrapper(): () => void {
  const definition = runnerSql("select pg_get_functiondef('public.distribution_screen(text,date)'::regprocedure);");
  const wrapper = seamWrapperSql(definition);
  const hadUsage = runnerSql("select has_schema_privilege('authenticated','tests','usage');") === "t";
  // En una sola transacción: si algo falla no queda nada a medias; y empieza borrando lo que dejara una corrida cortada.
  runnerSql(`begin;
drop function if exists ${WRAPPER}(text,date); drop function if exists ${WAIT}(jsonb);
create function ${WAIT}(p_effective jsonb) returns text language plpgsql volatile security invoker set search_path='' as $$
begin
 perform pg_advisory_xact_lock(${SEAM_LOCK_KEY});
 return 'seam';
end $$;
${wrapper};
revoke all on function ${WAIT}(jsonb),${WRAPPER}(text,date) from public;
grant execute on function ${WAIT}(jsonb),${WRAPPER}(text,date) to authenticated;
${hadUsage ? "" : "grant usage on schema tests to authenticated;"}
commit;`);
  return () => runnerSql(`drop function if exists ${WRAPPER}(text,date); drop function if exists ${WAIT}(jsonb);
${hadUsage ? "" : "revoke usage on schema tests from authenticated;"}`);
}

export const seamScreenCall = (context: "me" | "us", month: string) => `select ${WRAPPER}('${context}',${month})::text;`;
