// Decisión 50.4 (ADR-026 §2.5): ¿la app corre instalada en iOS (pantalla de inicio)? `navigator.standalone` existe solo en
// iOS y vale true desde el icono; `display-mode: standalone` lo dice también desde iOS 16.4 con el manifest [V]. iPadOS se
// presenta como Mac: se reconoce por la pantalla táctil. En el servidor y antes de hidratar, false: el aviso aparece al
// hidratar, sin desajuste de hidratación.
import { useSyncExternalStore } from "react";

type NavigatorIos = Navigator & { standalone?: boolean };

export function isIosInstalled(win: Window = window) {
  const nav = win.navigator as NavigatorIos;
  const ios = /iPad|iPhone|iPod/.test(nav.userAgent) || (nav.platform === "MacIntel" && nav.maxTouchPoints > 1);
  if (!ios) return false;
  const standalone = typeof win.matchMedia === "function" && win.matchMedia("(display-mode: standalone)").matches;
  return nav.standalone === true || standalone;
}

const subscribe = () => () => {};

export function useIosInstalled() {
  return useSyncExternalStore(subscribe, () => isIosInstalled(), () => false);
}
