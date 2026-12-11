// 008 · T025 · Dominio de la Distribución mensual (data-model §9; ADR-021 §4.7). Funciones puras: ninguna lee el reloj
// (el día llega como parámetro) ni fabrica ceros (DEC-R01).
export * from "./horizon";
export * from "./resolve";
export * from "./staleness";
export * from "./unassigned";
export * from "./figures";
export * from "./classify";
export * from "./choice";
