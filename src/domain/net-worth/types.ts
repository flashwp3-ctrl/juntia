// 010 · T003 · Clases y tipos de los elementos del patrimonio (decisión 37.2; data-model.md). Listas cerradas, las mismas
// que valida la base (net_worth_items_type_of_class). «Activos» y «deudas» son nombres internos (FR-087).

export type ItemClass = "account" | "asset" | "liability";
export type Availability = "on_demand" | "term" | "restricted";

export const ITEM_TYPES = {
  account: ["savings", "checking", "cash", "cdt", "investment_fund", "stocks", "voluntary_pension", "other_account"],
  asset: ["home", "investment_property", "off_plan", "vehicle", "other_asset"],
  liability: ["credit_card", "informal_debt", "other_liability"],
} as const satisfies Record<ItemClass, readonly string[]>;

export type AccountType = (typeof ITEM_TYPES.account)[number];
export type AssetType = (typeof ITEM_TYPES.asset)[number];
export type LiabilityType = (typeof ITEM_TYPES.liability)[number];
export type ItemType = AccountType | AssetType | LiabilityType;

export function isTypeOfClass(itemClass: ItemClass, itemType: string): itemType is ItemType {
  return (ITEM_TYPES[itemClass] as readonly string[]).includes(itemType);
}

/** Disponibilidad por defecto, solo donde la decisión 37.12 la da; el fondo y la bolsa no tienen (nulo, «sin indicar»). */
export function defaultAvailability(itemType: ItemType): Availability | null {
  switch (itemType) {
    case "savings": case "checking": case "cash": return "on_demand";
    case "cdt": return "term";
    case "voluntary_pension": case "other_account": return "restricted";
    default: return null;
  }
}
