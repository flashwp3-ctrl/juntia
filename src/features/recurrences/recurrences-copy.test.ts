// 007 PR A2a · T076 (FR-080; contracts/ui.md, «Copy»; GLOSSARY §9; BRAND_FOUNDATION §4; DEC-R17, DEC-G04). Recorre todas las
// claves de `copy.recurrences` (también las funciones, llamadas con valores de muestra) contra las palabras prohibidas. Un
// string que use la columna derecha del glosario es un defecto. Además, F142-9: no se promete lo que todavía no existe. Desde
// A2b (T076 de A2b) confirmar, vincular y omitir existen; desde A2c (T076 de A2c), pausar, reanudar, finalizar y eliminar.
// Desde B1, los avisos dentro de la app (el módulo de Inicio y «Por confirmar»): «te avisa» ya no promete nada que falte.
import { describe, expect, it } from "vitest";
import { copy } from "@/lib/copy/es";

const FORBIDDEN: [string, RegExp][] = [
  // «pagada» de una instancia o regla. La única aparición permitida es la negación de 07·3b («no es una deuda pagada»).
  ["«pagada» de una instancia o regla", /(?<!no es una deuda )\bpagad[ao]s?\b/i],
  ["«te alcanza» (DEC-R17)", /te alcanza|alcanza para/i],
  // «disponible» como dinero (DEC-R17). «No está disponible» de una acción o de una recurrencia (07·5, errores) no es una cifra.
  ["«disponible» como dinero", /(\$|dinero|plata|saldo|importe|monto|te queda)[^.]*disponible|disponible[^.]*(\$|dinero|plata|saldo|para gastar)/i],
  ["«Total gastado» (DEC-G04)", /total gastado/i],
  ["deuda como estado de la persona", /en deuda/i],
  ["depósito o banco", /depositad|depositar|invertir|bancari|\bbanco\b/i],
  ["transferencia verificada", /verificad/i],
  ["futuro afirmado", /llegar[áa]n en/i],
  ["presupuesto excedido", /excedid/i],
  ["«Proporcional»", /proporcional/i],
  ["«$0» como importe", /\$\s?0(?![.\d])/],
  ["exclamaciones de alarma", /[!¡]/],
  ["el ahorro como gasto", /aporte[^.]*\bgasto\b|ahorro[^.]*\bgasto\b(?!\.)/i],
  ["«No se guardó» ante un resultado desconocido", /no se guard[óo]/i],
  ["vosotros", /\bvosotros\b|\bos\b|\bvuestr/i],
];

/**
 * F142-9: ninguna frase invita a lo que todavía no se puede hacer. Con A2b, confirmar, resolver, vincular y omitir ya existen
 * (vuelven las frases recortadas de 07·3b y 07·5); con A2c, pausar, reanudar, finalizar y eliminar (vuelve la de 07·4). Con B1,
 * los avisos dentro de la app (vuelve la de 07·15a). Siguen fuera los avisos por push o por correo, que no existen.
 */
const NOT_YET = /(podrás|puedes) (recibir|activar) (avisos|recordatorios)|notificaci[óo]n push|por correo/i;

const SAMPLES = [2, 24, "Sara", "10 abr", "Arriendo", 7, 30];

function* walk(node: unknown, path: string): Generator<[string, string]> {
  if (typeof node === "string") { yield [path, node]; return; }
  if (typeof node === "function") {
    const fn = node as (...args: unknown[]) => unknown;
    // Dos llamadas: con números y con textos, para recorrer las ramas que dependen del tipo o de la cantidad.
    for (const args of [SAMPLES, SAMPLES.map(String), [1, 1, "Sara", "10 abr"], [null, null, null]]) {
      let out: unknown;
      try { out = fn(...args); } catch { continue; }
      yield* walk(out, `${path}()`);
    }
    return;
  }
  if (node && typeof node === "object") for (const [k, v] of Object.entries(node)) yield* walk(v, `${path}.${k}`);
}

// 007 PR B2 (P-3; FR-045): la nota aprobada del total niega las dos lecturas prohibidas («No es lo pagado ni dinero
// disponible»). Es la única excepción: se quita esa frase exacta antes de buscar, y el resto de cada texto se sigue revisando.
const APPROVED_NEGATION = "No es lo pagado ni dinero disponible.";
const entries = [...walk(copy.recurrences, "recurrences")].map(([path, text]) => [path, text.replace(APPROVED_NEGATION, "")] as [string, string]);

describe("copy de Recurrentes (T076)", () => {
  it("recorre las claves nuevas", () => {
    expect(entries.length).toBeGreaterThan(60);
  });

  it.each(FORBIDDEN)("no usa %s", (_name, re) => {
    const hits = entries.filter(([, text]) => re.test(text)).map(([path, text]) => `${path}: ${text}`);
    expect(hits).toEqual([]);
  });

  it("no promete acciones que llegan con B (F142-9)", () => {
    // `errors` es el copy de A1 (los rechazos del servidor).
    const hits = entries.filter(([path, text]) => !path.startsWith("recurrences.errors.") && NOT_YET.test(text)).map(([path, text]) => `${path}: ${text}`);
    expect(hits).toEqual([]);
  });

  it("P-3: el rótulo y las dos notas del total son los literales aprobados, con la negación completa", () => {
    expect(copy.recurrences.total.label.me("noviembre")).toBe("Gastos de noviembre sin confirmar · solo tuyos");
    expect(copy.recurrences.total.label.us("noviembre")).toBe("Gastos de noviembre sin confirmar · de la pareja");
    expect(copy.recurrences.total.note.me).toBe(`Previstos y por confirmar de tus gastos privados. ${APPROVED_NEGATION}`);
    expect(copy.recurrences.total.note.us).toBe(`Previstos y por confirmar de los gastos compartidos. ${APPROVED_NEGATION}`);
    expect(copy.recurrences.total.absence).toBe("No hay gastos previstos por confirmar este mes.");
  });

  it("un importe desconocido se nombra, nunca es $0 (P-5)", () => {
    expect(copy.recurrences.amount.unknown).toMatch(/desconocido/i);
  });
});

// Control: cada regla detecta su ejemplo de la columna «No se dice» (GLOSSARY §9), para que la prueba no pase en vacío.
const BAD = ["Arriendo · pagada", "Te alcanza para el mes", "Saldo disponible $120.000", "Total gastado $3.740.000", "Tomás está en deuda",
  "Depositado en tu cuenta", "Transferencia verificada", "Llegarán en abril", "Presupuesto $0 · excedido", "Proporcional", "$0", "¡Ojo!",
  "Tus aportes cuentan como gasto", "No se guardó", "Os avisamos"];
describe("las reglas del copy (control)", () => {
  it.each(FORBIDDEN.map(([name, re], i) => [name, re, BAD[i]!] as const))("%s detecta su ejemplo", (_name, re, bad) => {
    expect(bad).toMatch(re);
  });
  it("la promesa de F142-9 se detecta", () => {
    for (const bad of ["Puedes activar recordatorios.", "Te llega una notificación push."]) expect(bad).toMatch(NOT_YET);
    for (const ok of ["Juntia te avisa cuando toque confirmarlo.", "Por confirmar", "Lo que quedó por confirmar se puede seguir resolviendo.", "crea una nueva y finaliza esta.", "Pausar"]) expect(ok).not.toMatch(NOT_YET);
  });
});

// Recortes de A2a (gestor, 4 dic 2026; F142-9): el texto exacto de las claves cuya frase de los comps promete algo que llega
// después. Esta prueba falla si la frase recortada vuelve antes de tiempo; el PR que la devuelve (A2b, A2c o B, según la fila)
// cambia aquí el texto esperado por el de los comps. A2b devolvió las tres suyas (07·3b y 07·5); A2c, la de 07·4; B1, la de 07·15a.
describe("recortes de A2a: texto exacto hasta que su PR devuelva la frase", () => {
  it.each([
    ["empty.me.body (devuelta por B1)", copy.recurrences.empty.me.body, "Anota lo que se repite: el arriendo, el salario, un aporte mensual. No crea nada por su cuenta. Juntia te avisa cuando toque confirmarlo."],
    ["detail.endedAuto (devuelta por A2b)", copy.recurrences.detail.endedAuto(24), "Terminó: se programaron sus 24 ocurrencias. Lo que quedó por confirmar se puede seguir resolviendo."],
    ["detail.endedAutoDate (devuelta por A2b)", copy.recurrences.detail.endedAutoDate("10 abr"), "Terminó: su fecha final fue el 10 abr. Lo que quedó por confirmar se puede seguir resolviendo."],
    ["edit.contextHelp (devuelta por A2c)", copy.recurrences.edit.contextHelp, "Para pasarla a la pareja, crea una nueva y finaliza esta."],
    ["change.cancelsNote (devuelta por A2b)", copy.recurrences.change.cancelsNote, "¿Ya lo pagaste? Confírmala antes de cambiar: las por confirmar no pasan a la regla nueva."],
  ])("%s", (_name, actual, expected) => {
    expect(actual).toBe(expected);
  });
});
