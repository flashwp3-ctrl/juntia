"use client";
// PR 2 de anatomía (17 dic 2026): la confirmación pasó a `components/ui` porque ahora también la usa BottomSheet (descartar
// cambios en todas las hojas con formulario). Se reexporta aquí para no cambiar las importaciones de las features.
export { ConfirmDialog, useCloseThen } from "@/components/ui/confirm-dialog";
