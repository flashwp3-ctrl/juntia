// keyboard-anticipation.ts — capa: componentes (jsdom). Qué cuenta como iOS, qué campos abren el teclado y la memoria del
// último alto de teclado (teclado sin saltos, 22 dic 2026).
import { describe, expect, it } from "vitest";
import { isIOSWebKit, keyboardKind, memoryKey, opensKeyboard, recalledKeyboard, rememberKeyboard } from "./keyboard-anticipation";

const element = (html: string) => {
  const host = document.createElement("div");
  host.innerHTML = html;
  return host.firstElementChild as HTMLElement;
};

describe("isIOSWebKit", () => {
  it("iPhone y iPad (también el iPad que se presenta como Mac) sí; Android, Mac y Windows no", () => {
    expect(isIOSWebKit({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X)" })).toBe(true);
    expect(isIOSWebKit({ userAgent: "Mozilla/5.0 (iPad; CPU OS 18_2 like Mac OS X)" })).toBe(true);
    expect(isIOSWebKit({ userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", platform: "MacIntel", maxTouchPoints: 5 })).toBe(true);
    expect(isIOSWebKit({ userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", platform: "MacIntel", maxTouchPoints: 0 })).toBe(false);
    expect(isIOSWebKit({ userAgent: "Mozilla/5.0 (Linux; Android 15; Pixel 9)" })).toBe(false);
    expect(isIOSWebKit({ userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)", platform: "Win32" })).toBe(false);
    expect(isIOSWebKit(undefined)).toBe(false);
  });
});

describe("opensKeyboard y keyboardKind", () => {
  it("texto y textarea abren el teclado; casillas, botones, select, deshabilitados y de solo lectura no", () => {
    expect(opensKeyboard(element(`<input />`))).toBe(true);
    expect(opensKeyboard(element(`<textarea></textarea>`))).toBe(true);
    expect(opensKeyboard(element(`<input type="checkbox" />`))).toBe(false);
    expect(opensKeyboard(element(`<input type="radio" />`))).toBe(false);
    expect(opensKeyboard(element(`<button>Guardar</button>`))).toBe(false);
    expect(opensKeyboard(element(`<select><option>Uno</option></select>`))).toBe(false);
    expect(opensKeyboard(element(`<input disabled />`))).toBe(false);
    expect(opensKeyboard(element(`<input readonly />`))).toBe(false);
    expect(opensKeyboard(null)).toBe(false);
  });

  it("numérico con inputmode decimal, numeric o tel y con type number o tel; los selectores de fecha y hora no tienen alto de teclado", () => {
    expect(keyboardKind(element(`<input inputmode="decimal" />`))).toBe("num");
    expect(keyboardKind(element(`<input inputmode="numeric" />`))).toBe("num");
    expect(keyboardKind(element(`<input type="tel" />`))).toBe("num");
    expect(keyboardKind(element(`<input type="number" />`))).toBe("num");
    expect(keyboardKind(element(`<input />`))).toBe("text");
    expect(keyboardKind(element(`<textarea></textarea>`))).toBe("text");
    expect(keyboardKind(element(`<input type="date" />`))).toBeNull();
    expect(keyboardKind(element(`<input type="time" />`))).toBeNull();
  });
});

describe("memoria del alto del teclado", () => {
  it("una clave por tamaño de pantalla (la orientación) y tipo de teclado; sin medida, null", () => {
    localStorage.clear();
    const portrait = memoryKey(390, 844, "text");
    const landscape = memoryKey(844, 390, "text");
    expect(portrait).not.toBe(landscape);
    expect(recalledKeyboard(portrait)).toBeNull();
    rememberKeyboard(portrait, 336.4);
    rememberKeyboard(memoryKey(390, 844, "num"), 291);
    expect(recalledKeyboard(portrait)).toBe(336);
    expect(recalledKeyboard(memoryKey(390, 844, "num"))).toBe(291);
    expect(recalledKeyboard(landscape)).toBeNull();
    rememberKeyboard(portrait, 0);
    expect(recalledKeyboard(portrait)).toBe(0);
  });

  it("con lo guardado ilegible o sin almacenamiento, no falla: no hay medida", () => {
    localStorage.setItem("juntia:teclado", "{no es json");
    expect(recalledKeyboard(memoryKey(390, 844, "text"))).toBeNull();
    const broken = { getItem: () => { throw new Error("bloqueado"); }, setItem: () => { throw new Error("lleno"); } } as unknown as Storage;
    expect(() => rememberKeyboard("x", 300, broken)).not.toThrow();
    expect(recalledKeyboard("x", broken)).toBeNull();
    localStorage.clear();
  });
});
