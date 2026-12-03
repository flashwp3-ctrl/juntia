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
