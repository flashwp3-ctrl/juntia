// 009 PR B · T034: la alerta simple de p95 (FR-113). Pura, sin red.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { p95, recordDuration, resetP95ForTests, timed } from "./p95-alert";

const alert = { route: "/plan/creditos", thresholdMs: 800, window: 20, cooldownMs: 600_000 };
beforeEach(resetP95ForTests);

describe("p95", () => {
  it("percentil 95 por rango más cercano", () => {
    expect(p95([])).toBeNull();
    expect(p95([...Array(20).keys()].map((i) => i + 1))).toBe(19);
    expect(p95([5])).toBe(5);
  });
});

describe("recordDuration", () => {
  it("no opina hasta llenar la ventana, avisa una vez al pasar el umbral y respeta la espera", () => {
    const log = vi.fn();
    for (let i = 0; i < 17; i++) expect(recordDuration(alert, 100, 0, log)).toBeNull();
    expect(recordDuration(alert, 2000, 0, log)).toBeNull();
    expect(recordDuration(alert, 2000, 0, log)).toBeNull();
    const line = recordDuration(alert, 2000, 1000, log);
    expect(line).toBe("[p95-alert] /plan/creditos p95=2000ms umbral=800ms ventana=20");
    expect(recordDuration(alert, 2000, 2000, log)).toBeNull();
    expect(recordDuration(alert, 2000, 700_000, log)).not.toBeNull();
    expect(log).toHaveBeenCalledTimes(2);
  });

  it("bajo el umbral no avisa", () => {
    const log = vi.fn();
    for (let i = 0; i < 40; i++) recordDuration(alert, 300, i, log);
    expect(log).not.toHaveBeenCalled();
  });

  it("timed devuelve el resultado y deja pasar el error", async () => {
    await expect(timed(alert, async () => 7)).resolves.toBe(7);
    await expect(timed(alert, async () => { throw new Error("x"); })).rejects.toThrow("x");
  });
});
