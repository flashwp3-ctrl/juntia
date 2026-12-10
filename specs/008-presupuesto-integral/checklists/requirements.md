# Specification Quality Checklist: 008 · Presupuesto integral v1

**Purpose**: Validate specification completeness and quality before proceeding to planning
**Created**: 2026-12-09
**Feature**: [spec.md](../spec.md)

## Content Quality

- [x] No implementation details (languages, frameworks, APIs)
- [x] Focused on user value and business needs
- [x] Written for non-technical stakeholders
- [x] All mandatory sections completed

## Requirement Completeness

- [x] No [NEEDS CLARIFICATION] markers remain
- [x] Requirements are testable and unambiguous
- [x] Success criteria are measurable (definidos y medibles; **no ejecutados**: se ejecutan en la implementación y en la aceptación)
- [x] Success criteria are technology-agnostic (no implementation details)
- [x] All acceptance scenarios are defined
- [x] Edge cases are identified
- [x] Scope is clearly bounded
- [x] Dependencies and assumptions identified

## Feature Readiness

- [x] All functional requirements have clear acceptance criteria
- [x] User scenarios cover primary flows
- [x] Feature meets measurable outcomes defined in Success Criteria (en el sentido de que cada requisito tiene un SC que lo mide; los SC están definidos, no ejecutados)
- [x] No implementation details leak into specification

## Notes

- **Las cinco marcas `[NEEDS CLARIFICATION]` están resueltas** (FR-012, FR-013, FR-016, FR-047 y FR-047a): Alejandro las respondió el 9 de diciembre de 2026 («Session 2026-12-09 · Clarify», C-1 a C-4; decisión 34 del maestro). Llegaron a cinco, por encima del límite de tres de la plantilla, a propósito, como en la 003 a la 007.
- **Detalles de implementación:** la spec nombra métricas del maestro (`personal_consumption`, `group_total`, `gross_paid`, `net_owed`, `gasto_financiado_con_meta`, `total_destinado_neto`) y artefactos del contrato de borrado (`scope.sql`, `closure.sql`) y de pruebas (pgTAP, spec E2E). Son vocabulario normativo del proyecto, citado para no ambiguar las reglas, como en las specs 004 a 007; no fijan tecnología nueva.
- **Aclaraciones de la ronda 1 de GPT (#170):** C-5 (atribución del uso de meta por aportante, FR-042) y C-6 (editar el mes en curso, FR-053a), respondidas por Alejandro el 9 de diciembre de 2026 (34.13 y 34.14). F170-2, F170-3, F170-5 y los menores se cerraron como precisiones sin decisión nueva («Session 2026-12-09 · Revisión GPT, ronda 1»).
- **Supuestos del redactor, que Clarify no tocó** (sección «Assumptions» de la spec): «otro» es un solo destino; la cifra de lo común se repite y se ajusta como cualquier asignación; el objetivo de 3 minutos de SC-001. Que en Yo las metas y provisiones solo incluyen metas privadas ya es requisito (FR-031).
- **E2E:** 0 specs nuevas; el tope está en 6 de 6 desde la 007 (FR-113). El ciclo mensual completo se prueba en integración, no en E2E (FR-114).
- Validación: cuatro iteraciones (tras la revisión del gestor sobre `b88693a`, tras Clarify y tras la ronda 1 de GPT sobre `0e160b1`); todo pasa.
- **Estado de los SC:** SC-001 a SC-009 están **definidos, no ejecutados**. Las casillas marcadas de este checklist validan la calidad de la especificación, no que los criterios se cumplan; se ejecutan en la implementación (pruebas) y en la aceptación (SC-001 y SC-007, por los fundadores, con datos ficticios; 32.2 y 32.5).
- GO documental definitivo de GPT sobre `7311e58` (9 de diciembre de 2026); sus precisiones no bloqueantes están en la spec, «Lo que hace falta para pasar a Plan», punto 5.
