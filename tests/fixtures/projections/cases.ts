// 012 · T001 · Ruta de los casos sintéticos E1 a E10 que piden las Tasks (contracts/casos-sinteticos.md). El contenido
// vive en src/domain/golden/projections.ts porque las pruebas de dominio no pueden importar de tests/ (regla
// juntia/domain-imports, maestro §7.2), como los datasets de la 006 a la 011. La integración lee las mismas cifras.
export * from "../../../src/domain/golden/projections";
