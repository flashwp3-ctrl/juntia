// 007 · T004 · Ruta del dataset fijo de Recurrentes que piden las Tasks. El contenido vive en
// src/domain/golden/recurrences-2026.ts porque las pruebas de dominio no pueden importar de tests/ (regla
// juntia/domain-imports, maestro §7.2), igual que el de Planes. Integración y pgTAP lo leen por aquí.
export * from "../../../src/domain/golden/recurrences-2026";
