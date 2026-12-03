// 006-T068 · D9 («Atrás instantáneo», fundadores, 2 dic 2026) — capa: componente (Vitest + RTL). Si se llegó al detalle desde
// la tarjeta de Inicio en esta visita, «Volver» es el atrás del historial (`router.back()`): Inicio vuelve al instante, con su
// scroll y sin esqueleto, sin una entrada nueva. Sin ese origen recordado (recarga, enlace directo), «Volver» es el enlace de
// respaldo: `?desde=inicio` validado → Inicio; si no, la lista. El origen vive en memoria del módulo, como goal-journey.
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PlanBackLink, rememberPlanOrigin, takePlanOrigin } from "./plan-journey";

const router = vi.hoisted(() => ({ back: vi.fn(), push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const link = (href = "/actividad/planes") => {
  render(<PlanBackLink planId="ctg" href={href} aria-label="Volver">Volver</PlanBackLink>);
  return screen.getByRole("link", { name: "Volver" });
};

beforeEach(() => { vi.clearAllMocks(); takePlanOrigin("ctg"); takePlanOrigin("otro"); });

describe("Origen recordado del detalle de un plan (D9)", () => {
  it("se toma una sola vez y solo para ese plan", () => {
    rememberPlanOrigin("ctg");
    expect(takePlanOrigin("otro")).toBe(false);
    expect(takePlanOrigin("ctg")).toBe(true);
    expect(takePlanOrigin("ctg")).toBe(false);
  });
});

describe("«Volver» del detalle (D9)", () => {
  it("desde la tarjeta de Inicio: el atrás del historial, sin navegar al enlace", () => {
    rememberPlanOrigin("ctg");
    const back = link("/");
    const click = fireEvent.click(back);
    expect(click).toBe(false);
    expect(router.back).toHaveBeenCalledTimes(1);
  });
  it("sin origen recordado: el enlace de respaldo, sin tocar el historial", () => {
    const back = link("/");
    expect(back.getAttribute("href")).toBe("/");
    fireEvent.click(back);
    expect(router.back).not.toHaveBeenCalled();
  });
  it("el origen de otro plan no cuenta", () => {
    rememberPlanOrigin("otro");
    fireEvent.click(link());
    expect(router.back).not.toHaveBeenCalled();
  });
  it("con una tecla modificadora (abrir en otra pestaña), el enlace normal y el origen se conserva", () => {
    rememberPlanOrigin("ctg");
    fireEvent.click(link("/"), { metaKey: true });
    expect(router.back).not.toHaveBeenCalled();
    expect(takePlanOrigin("ctg")).toBe(true);
  });
});

// F137-8 (revisión del #137): el origen vale solo para la visita que abrió la tarjeta.
describe("El origen se descarta fuera de su visita (F137-8)", () => {
  it("el detalle montado sin la URL de la tarjeta (desde la lista) lo descarta", () => {
    rememberPlanOrigin("ctg");
    fireEvent.click(link("/actividad/planes"));
    expect(router.back).not.toHaveBeenCalled();
    expect(takePlanOrigin("ctg")).toBe(false);
  });
  it("al desmontarse sin «Volver» (atrás del navegador, otro enlace) se descarta", () => {
    vi.useFakeTimers();
    try {
      rememberPlanOrigin("ctg");
      const { unmount } = render(<PlanBackLink planId="ctg" href="/" aria-label="Volver">Volver</PlanBackLink>);
      unmount();
      vi.runAllTimers();
      expect(takePlanOrigin("ctg")).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
  it("un desmontaje y montaje inmediatos (el doble montaje de desarrollo, o los dos «Volver») lo conservan", () => {
    vi.useFakeTimers();
    try {
      rememberPlanOrigin("ctg");
      const first = render(<PlanBackLink planId="ctg" href="/" aria-label="Volver">Volver</PlanBackLink>);
      render(<PlanBackLink planId="ctg" href="/" aria-label="Volver arriba">Volver</PlanBackLink>);
      first.unmount();
      vi.runAllTimers();
      fireEvent.click(screen.getByRole("link", { name: "Volver arriba" }));
      expect(router.back).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
