// Copy aprobado el 5 de noviembre de 2026 (Alejandro): la recuperación abierta en otro navegador dice cómo seguir, sin
// datos de la cuenta; el enlace caducado conserva su aviso.
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/lib/copy/es";

vi.mock("./actions", () => ({ recover: vi.fn() }));
const { RecoverForm } = await import("./recover-form");

describe("RecoverForm · avisos del enlace", () => {
  it("otro navegador → su propio aviso", () => {
    render(<RecoverForm notice="otherBrowser" />);
    expect(screen.getByRole("alert").textContent).toBe(copy.auth.recover.otherBrowser);
  });
  it("caducado o usado → el aviso de siempre", () => {
    render(<RecoverForm notice="expired" />);
    expect(screen.getByRole("alert").textContent).toBe(copy.auth.recover.linkExpired);
  });
  it("sin aviso → ninguna alerta", () => {
    render(<RecoverForm notice={null} />);
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

// Decisión 50.4 (ADR-026 §2.5 y §5.1, criterio 6): con la app instalada en iOS (display-mode: standalone), el aviso de que
// la recuperación se hace en Safari aparece ANTES del campo del correo. En el navegador, en Android o en escritorio, no.
describe("RecoverForm · app instalada en iOS (decisión 50.4)", () => {
  const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1";
  const ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36";
  function device({ userAgent, standalone, displayMode }: { userAgent: string; standalone?: boolean; displayMode: boolean }) {
    vi.spyOn(window.navigator, "userAgent", "get").mockReturnValue(userAgent);
    if (standalone !== undefined) Object.defineProperty(window.navigator, "standalone", { value: standalone, configurable: true });
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: displayMode && query === "(display-mode: standalone)", media: query, addEventListener() {}, removeEventListener() {} }));
  }
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    Reflect.deleteProperty(window.navigator, "standalone");
  });

  it.each([
    ["display-mode: standalone", { displayMode: true }],
    ["navigator.standalone", { displayMode: false, standalone: true }],
  ])("iPhone instalado (%s) → el aviso, antes del campo del correo", (_name, mode) => {
    device({ userAgent: IPHONE, ...mode });
    render(<RecoverForm notice={null} />);
    const notice = screen.getByText(copy.auth.recover.iosInstalled);
    const email = screen.getByLabelText(copy.auth.fields.email);
    expect(notice.compareDocumentPosition(email) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(copy.auth.recover.iosInstalled).toMatch(/Safari/);
    expect(copy.auth.recover.iosInstalled).toMatch(/contraseña nueva/);
    // Es un aviso, no un error: el formulario sigue igual.
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("button", { name: copy.auth.recover.submit })).toBeTruthy();
  });

  it.each([
    ["iPhone en Safari", { userAgent: IPHONE, displayMode: false, standalone: false }],
    ["Android instalado", { userAgent: ANDROID, displayMode: true }],
    ["escritorio", { userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)", displayMode: false }],
  ])("%s → sin el aviso", (_name, mode) => {
    device(mode);
    render(<RecoverForm notice={null} />);
    expect(screen.queryByText(copy.auth.recover.iosInstalled)).toBeNull();
  });
});
