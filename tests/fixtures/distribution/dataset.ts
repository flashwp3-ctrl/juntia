// 008 · T023 · Ruta del dataset fijo de la Distribución mensual que piden las Tasks (contracts/dataset.md, DS-1 a DS-8 y
// DS-10). El contenido vive en src/domain/golden/distribution.ts porque las pruebas de dominio no pueden importar de
// tests/ (regla juntia/domain-imports, maestro §7.2), igual que el de Planes y el de Recurrentes. La integración lo
// lee por aquí: siembra con toDbPayload (cargas de contracts/db-api.md) y meses relativos a M0 con monthAt.
export * from "../../../src/domain/golden/distribution";
