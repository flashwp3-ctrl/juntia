/**
 * Si los diálogos abiertos ya están quietos para que axe mida su contraste. Se pasa tal cual a `page.evaluate`, así que
 * no puede usar nada de fuera de su cuerpo.
 *
 * - Opacidad: la calculada no se hereda, así que se mira la del diálogo y la de cada ancestro hasta `<html>`. Gate de CI
 *   de 6d13953 (PR #147): la hoja de /plan/recurrentes/nueva, a medio fundido, daba color-contrast de 1,36.
 * - No se miran los hermanos fijos (la capa de fondo, la barra de navegación, los avisos): pueden quedarse translúcidos a
 *   propósito y no son lo que axe mide como contraste del texto del diálogo. Gate de CI de a4e9d2a: con ellos, la espera venció
 *   en 38 pruebas (lo más probable: un hermano fijo translúcido o con una animación infinita).
 * - Animaciones: solo las finitas, en el diálogo, su contenido y sus ancestros. Una infinita (un spinner, un shimmer)
 *   siempre está en curso y no se espera.
 * - Sin diálogos se cumple: la ruta que abre uno al entrar tiene que esperar a que exista antes (`opensDialog` en el
 *   registro de rutas).
 */
export function dialogsAtRest(): boolean {
  const finite = (animation: Animation) => animation.playState === "running" && animation.effect?.getTiming().iterations !== Infinity;
  for (const dialog of document.querySelectorAll("[role=dialog], [role=alertdialog]")) {
    if (dialog.getAnimations({ subtree: true }).some(finite)) return false;
    for (let node: Element | null = dialog; node; node = node.parentElement) {
      if (getComputedStyle(node).opacity !== "1") return false;
      if (node !== dialog && node.getAnimations().some(finite)) return false;
    }
  }
  return true;
}
