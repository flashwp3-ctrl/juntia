// 009 · T001 · Ruta de los casos sintéticos S1 a S8 que piden las Tasks (contracts/casos-sinteticos.md). El contenido vive
// en src/domain/golden/credits.ts porque las pruebas de dominio no pueden importar de tests/ (regla juntia/domain-imports,
// maestro §7.2), como los datasets de la 006 a la 008. La integración y el pgTAP leen las mismas cifras.
export * from "../../../src/domain/golden/credits";
