// 006-T068 · F137-7 (revisión del #137) — capa: componente (Vitest + RTL). Los esqueletos de Inicio y de Movimientos se
// anuncian igual («Cargando movimientos»), así que cada uno lleva su identificador (`data-skeleton-of`) para que las pruebas
// de D6 los distingan, sin cambiar la copia visible ni la que oye un lector de pantalla.
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { copy } from "@/lib/copy/es";
import { ActivitySkeleton, HomeSkeleton } from "./home-skeleton";

describe("Esqueletos de Inicio y de Movimientos (F137-7)", () => {
  it("misma etiqueta, identificador distinto", () => {
    for (const [Skeleton, of] of [[HomeSkeleton, "inicio"], [ActivitySkeleton, "movimientos"]] as const) {
      const { container, unmount } = render(<Skeleton />);
      const group = container.querySelector("[aria-busy=true]")!;
      expect(group.getAttribute("data-skeleton-of")).toBe(of);
      expect(group.querySelector(".sr-only")?.textContent).toBe(copy.home.loading);
      unmount();
    }
    expect(copy.activity.loading).toBe(copy.home.loading);
  });
});
