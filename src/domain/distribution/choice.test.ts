// 008 · T024 · Vocabulario de `choice` (research R15; M-5; ADR-021 §5.4, §7.2). En rojo hasta T025. Propio del historial
// y de la exportación, biyectivo con `op` y sin ningún valor igual a un literal de `op`. La tabla es la misma que el
// `case` de public.distribution_history (supabase/migrations/20261211120100_distribution_functions.sql), escrita a mano.
import { CHOICES, choiceFromOp, OPS, opFromChoice } from "./choice";

const TABLE = [
  ["create", "first_distribution"],
  ["from_this_month", "from_now_on"],
  ["only_this_month", "this_month_only"],
  ["future_adjustment", "one_future_month"],
  ["clear_adjustment", "adjustment_removed"],
  ["review_base", "base_reviewed"],
] as const;

it("los seis op de data-model §0 y las seis elecciones de R15", () => {
  expect([...OPS]).toEqual(TABLE.map(([op]) => op));
  expect([...CHOICES]).toEqual(TABLE.map(([, choice]) => choice));
});
it.each(TABLE)("%s ↔ %s", (op, choice) => {
  expect(choiceFromOp(op)).toBe(choice);
  expect(opFromChoice(choice)).toBe(op);
});
it("biyectiva: seis op distintos dan seis elecciones distintas, y la ida y vuelta es la identidad", () => {
  expect(new Set(OPS.map(choiceFromOp)).size).toBe(OPS.length);
  for (const op of OPS) expect(opFromChoice(choiceFromOp(op))).toBe(op);
  for (const c of CHOICES) expect(choiceFromOp(opFromChoice(c))).toBe(c);
});
it("ningún valor de choice es un literal de op, ni lo contiene (M-5)", () => {
  for (const c of CHOICES) {
    expect(OPS as readonly string[]).not.toContain(c);
    for (const op of OPS) expect(c.includes(op)).toBe(false);
  }
});
it("un valor desconocido falla en vez de inventar una elección", () => {
  expect(() => choiceFromOp("delete" as never)).toThrow();
  expect(() => opFromChoice("from_this_month" as never)).toThrow();
});
