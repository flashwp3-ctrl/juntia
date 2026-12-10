// 007 · PR C (T109; ADR-019 §10; F142-5): fixture sintética de los Atajos para el ensayo completo de restauración. Filas no
// vacías en capture_presets y sus eventos de auditoría, escritas con las RPC reales de la persona sintética: un atajo
// privado, uno de la pareja con reparto por importe (pagador y partes que nombran a la otra persona) y uno editado (una
// segunda versión), más uno borrado (ADR-019 §10, revisión del PR #167). Cifras hipotéticas.
import { randomUUID } from "node:crypto";

export async function presetsRestoreFixture(client, { owner, member }) {
  const call = async (name, args) => {
    const { data, error } = await client.rpc(name, args);
    if (error) throw new Error(`Synthetic restore presets failed (${name})`);
    return data;
  };
  const create = (args) => call("create_capture_preset", { p_idempotency_key: randomUUID(), p_amount_minor: null, p_note: null, p_payer_user_id: null,
    p_split_mode: null, p_split_percents: null, p_parts: null, ...args });
  const lunch = await create({ p_context: "me", p_kind: "expense", p_name: "Almuerzo del trabajo", p_category_id: "restaurants" });
  const market = await create({ p_context: "couple", p_kind: "expense", p_name: "Mercado de la semana", p_category_id: "market", p_amount_minor: "18000000",
    p_payer_user_id: member, p_split_mode: "amount", p_parts: { [owner]: "10000000", [member]: "8000000" } });
  await call("update_capture_preset", { p_preset_id: lunch.id, p_expected_version: lunch.version, p_name: "Almuerzo", p_category_id: "restaurants",
    p_amount_minor: "2500000", p_note: null, p_payer_user_id: null, p_split_mode: null, p_split_percents: null, p_parts: null });
  // ADR-019 §10 (revisión del PR #167): un atajo privado creado, editado y borrado. Su auditoría (alta v1, edición v2 y
  // borrado v2) queda en el respaldo sin el atajo; el ensayo la compara antes y después de restaurar.
  const coffee = await create({ p_context: "me", p_kind: "expense", p_name: "Café de la tarde", p_category_id: "restaurants" });
  const coffeeEdited = await call("update_capture_preset", { p_preset_id: coffee.id, p_expected_version: coffee.version, p_name: "Café",
    p_category_id: "restaurants", p_amount_minor: "800000", p_note: null, p_payer_user_id: null, p_split_mode: null, p_split_percents: null, p_parts: null });
  await call("delete_capture_preset", { p_preset_id: coffee.id, p_expected_version: coffeeEdited.version });
  return { lunch: lunch.id, market: market.id, deleted: coffee.id };
}
