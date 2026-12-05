// 007 PR A2a · T076 (FR-080; contracts/ui.md, «Copy»; GLOSSARY §9; BRAND_FOUNDATION §4; DEC-R17, DEC-G04). Recorre todas las
// claves de `copy.recurrences` (también las funciones, llamadas con valores de muestra) contra las palabras prohibidas. Un
// string que use la columna derecha del glosario es un defecto. Además, F142-9: en A2a no se promete lo que llega con A2b,
// A2c o B (confirmar, vincular, omitir, pausar, finalizar, eliminar, el calendario ni el módulo de Inicio).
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
 * F142-9: ninguna frase invita a lo que A2a no puede hacer (confirmar, resolver, finalizar, los avisos). «Por confirmar» es el
 * nombre aprobado del estado, y «Al confirmar te pediremos…» describe la regla sin ofrecer una acción (se mantiene).
 */
const NOT_YET = /(podrás|puedes|se puede seguir|cuando toque) (confirm|resolv|vincul|omit|paus|finaliz|reanud)\w*|confírmal[ao]|y finaliza esta|te avisa/i;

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

const entries = [...walk(copy.recurrences, "recurrences")];

describe("copy de Recurrentes (T076)", () => {
  it("recorre las claves nuevas", () => {
    expect(entries.length).toBeGreaterThan(60);
  });

  it.each(FORBIDDEN)("no usa %s", (_name, re) => {
    const hits = entries.filter(([, text]) => re.test(text)).map(([path, text]) => `${path}: ${text}`);
    expect(hits).toEqual([]);
  });

  it("no promete acciones que llegan con A2b, A2c o B (F142-9)", () => {
    // `errors` es el copy de A1 (los rechazos del servidor): solo sale ante una escritura que A2a no ofrece (confirmar, vincular).
    const hits = entries.filter(([path, text]) => !path.startsWith("recurrences.errors.") && NOT_YET.test(text)).map(([path, text]) => `${path}: ${text}`);
    expect(hits).toEqual([]);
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
    for (const bad of ["Juntia te avisa cuando toque confirmarlo.", "Lo que quedó por confirmar se puede seguir resolviendo.", "crea una nueva y finaliza esta.", "¿Ya lo pagaste? Confírmala antes de cambiar"]) expect(bad).toMatch(NOT_YET);
    expect("Por confirmar").not.toMatch(NOT_YET);
  });
});

// Recortes de A2a (gestor, 4 dic 2026; F142-9): el texto exacto que A2a enseña en las cuatro claves cuya frase de los comps
// promete algo que llega después. Esta prueba falla si la frase recortada vuelve antes de tiempo; el PR que la devuelve
// (A2b, A2c o B, según la fila) cambia aquí el texto esperado por el de los comps.
describe("recortes de A2a: texto exacto hasta que su PR devuelva la frase", () => {
  it.each([
    ["empty.me.body (vuelve con B)", copy.recurrences.empty.me.body, "Anota lo que se repite: el arriendo, el salario, un aporte mensual. No crea nada por su cuenta."],
    ["detail.endedAuto (vuelve con A2b)", copy.recurrences.detail.endedAuto(24), "Terminó: se programaron sus 24 ocurrencias."],
    ["detail.endedAutoDate (vuelve con A2b)", copy.recurrences.detail.endedAutoDate("10 abr"), "Terminó: su fecha final fue el 10 abr."],
    ["edit.contextHelp (vuelve con A2c)", copy.recurrences.edit.contextHelp, "Para pasarla a la pareja, crea una nueva."],
    ["change.cancelsNote (vuelve con A2b)", copy.recurrences.change.cancelsNote, "Las por confirmar no pasan a la regla nueva."],
  ])("%s", (_name, actual, expected) => {
    expect(actual).toBe(expected);
  });
});
