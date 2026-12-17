// Regla general de los vacíos (fundadores, 16 dic 2026, «Inclúyelos también»; specs/011-flujo-liquidez/comps/README.md): ficha de 88,
// texto útil y **una acción primaria**. COMPONENT_SPECIFICATIONS «Button»: `primary`, bosque lleno, una sola por vista. Pedido de
// Alejandro (16 dic 2026): en Planes vacío, «ese boton no es consistente todos los otros son verdes». Capa: componentes (lectura
// del código; docs/audits/2026-12-v3-overflow/botones/).
// Un vacío de primer uso es un `ExitState` o `DistributionState` cuyo título sale de una clave `empty`/`Empty` del copy (no los errores de carga, «no
// encontrado» ni «sin resultados»). Su primera acción es el Button primario del sistema: `AnnotateFirst`, un `Button` sin
// variante o un `Link` con `linkStyles.primary`; nunca un `<button>` a mano. Tamaño: md, 44 px, en todos (elegido por Alejandro
// entre opciones del gestor, 17 dic 2026; COMPONENT_SPECIFICATIONS «Button»).
import { globSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

type Empty = { file: string; title: string; actions: string };

/** Los `ExitState` y `DistributionState` de un archivo con su título y el valor de `actions={…}`, leído con las llaves balanceadas. */
function exitStates(file: string): Empty[] {
  const source = readFileSync(file, "utf8");
  const found: Empty[] = [];
  for (const match of source.matchAll(/<(?:ExitState|DistributionState)\b/g)) {
    const start = match.index!;
    const next = source.slice(start + 1).search(/<(?:ExitState|DistributionState)\b/);
    const end = next === -1 ? -1 : start + 1 + next;
    const block = source.slice(start, end === -1 ? undefined : end);
    const at = block.indexOf("actions={");
    if (at === -1) continue;
    let depth = 0;
    let i = at + "actions=".length;
    for (; i < block.length; i++) {
      if (block[i] === "{") depth++;
      else if (block[i] === "}" && --depth === 0) break;
    }
    found.push({ file: file.replaceAll("\\", "/"), title: block.slice(0, at).match(/title=\{([^}]*)\}/)?.[1] ?? "", actions: block.slice(at + "actions={".length, i).trim() });
  }
  return found;
}

const all = globSync("src/features/**/*.tsx").filter((file) => !file.includes(".test.")).flatMap(exitStates);
// Excepción con nombre: Distribución «más allá del horizonte» lleva al último mes (navegación, no un primer uso): `secondary`.
const NAVIGATION = ["c.empty.beyond.title"];
const firstUse = all.filter((state) => /\bempty\b|Empty\b|emptyTitle/.test(state.title) && !NAVIGATION.includes(state.title));

describe("los vacíos de primer uso llevan la acción primaria del sistema", () => {
  it("los vacíos de primer uso que hay hoy (si aparece otro, entra en la regla)", () => {
    expect([...new Set(firstUse.map((state) => state.file))].sort()).toEqual([
      "src/features/activity/activity-view.tsx",
      "src/features/activity/couple-activity-view.tsx",
      "src/features/balance/balance-screen.tsx",
      "src/features/cash-flow/month-section.tsx",
      "src/features/credits/credits-list.tsx",
      "src/features/distribution/distribution-view.tsx",
      "src/features/goals/goals-screen.tsx",
      "src/features/home/couple-home-view.tsx",
      "src/features/home/home-view.tsx",
      "src/features/net-worth/summary.tsx",
      "src/features/outings/outings-list.tsx",
    ]);
  });
  it.each(firstUse.map((state) => [`${state.file} · ${state.title}`, state] as const))("%s", (_name, state) => {
    expect(state.actions, "nunca un <button> a mano").not.toMatch(/<button\b/);
    const first = state.actions.match(/<(AnnotateFirst|Button|Link)\b[^>]*>/)?.[0] ?? "";
    expect(first, "la primera acción es un componente del sistema").not.toBe("");
    if (first.startsWith("<Link")) expect(first, "un enlace con el aspecto primario").toContain("linkStyles.primary");
    else expect(first, "sin variante: el primario").not.toMatch(/variant=/);
    expect(first, "md: sin otro tamaño").not.toMatch(/\bsize="(sm|lg)"/);
  });
  it("AnnotateFirst y linkStyles.primary son md (44 px)", () => {
    const annotate = readFileSync("src/features/home/annotate-cta.tsx", "utf8").match(/export function AnnotateFirst[\s\S]*?\n}/)?.[0] ?? "";
    expect(annotate).toContain("<Button ");
    expect(annotate).not.toMatch(/\bsize=/);
    expect(readFileSync("src/features/distribution/link-styles.ts", "utf8")).toMatch(/const primaryLink = "[^"]*\bmin-h-11\b/);
  });
  it("Recurrentes: su vacío lleva el enlace primario del sistema (linkStyles.primary), sin clases a mano ni 52 px", () => {
    const text = readFileSync("src/features/recurrences/recurrences-list.tsx", "utf8");
    const create = text.match(/function CreateLink[\s\S]*?\n}/)?.[0] ?? "";
    expect(create).toContain("linkStyles.primary");
    expect(text).not.toContain("min-h-[3.25rem]");
    expect(text).not.toContain("--comp-button-primary-bg");
  });
});
