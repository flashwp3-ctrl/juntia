// 006 · T002 · Ruta del dataset fijo de Planes que piden las Tasks. El contenido vive en src/domain/golden/outings-2026.ts
// porque las pruebas de dominio no pueden importar de tests/ (regla juntia/domain-imports, maestro §7.2), igual que el
// dataset dorado de octubre de 2026. Las pruebas de integración y de pgTAP lo leen por aquí.
export * from "../../../src/domain/golden/outings-2026";
