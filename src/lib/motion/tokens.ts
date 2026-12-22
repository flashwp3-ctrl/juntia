// MOTION_SYSTEM.md, Tokens: spring snappy para perilla y pulsación.
export const snappy = { type: "spring", stiffness: 520, damping: 38, mass: 1 } as const;
// MOTION_SYSTEM.md, Tokens y §2: aparición de la hoja.
export const sheet = { type: "spring", stiffness: 380, damping: 36, mass: 1 } as const;
// MOTION_SYSTEM.md §2, «Hoja + teclado» (22 dic 2026): en iOS, el borde de la hoja sube con el teclado nativo con una salida
// rápida (ease-out quint), en vez del spring `sheet`. Apple no publica la curva del teclado (UIKit, curva 7, 0,25 s en las
// notificaciones). Contra la aproximación que circula en los foros de desarrolladores de Apple, cubic-bezier(.38, .7, .125, 1)
// en 250 ms, la ease-out cúbica de 250 ms del primer intento iba detrás a mitad del recorrido y, con un cuadro de retraso al
// arrancar, dejaba el botón del pie tapado unos 160 ms (prueba de Alejandro en el iPhone, 22 dic 2026: «el boton de cerrar la
// hoja llega tarde»). Con la quint, desde el segundo cuadro la hoja va a la par o por delante: mejor un poco adelantada que con
// el pie tapado. `keyboard` (200 ms) es la de producción; `keyboardEven` (250 ms, más pegada) solo la ofrece la hoja de prueba
// de /interno/primitivos para que el iPhone decida. [V] en el iPhone.
export const keyboard = { type: "tween", duration: 0.2, ease: [0.22, 1, 0.36, 1] } as const;
export const keyboardEven = { type: "tween", duration: 0.25, ease: [0.22, 1, 0.36, 1] } as const;
// MOTION_SYSTEM.md, Cuenta: diálogo con escala .98 → 1 y duración standard.
export const dialog = { initialScale: 0.98, finalScale: 1, durationMs: 240 } as const;
// MOTION_SYSTEM.md, Reglas técnicas: cambio de color de tema, 180 ms.
export const themeDurationMs = 180;
// MOTION_SYSTEM.md, Tokens: spring gentle para el Toast y la fila nueva de E5.
export const gentle = { type: "spring", stiffness: 300, damping: 30, mass: 1 } as const;
// MOTION_SYSTEM.md, Tokens: counter de 240 ms (el total que cuenta hacia arriba en E5).
export const counterMs = 240;
// MOTION_SYSTEM.md §2: la hoja se cierra con un deslizamiento de más de 120 px o con más de 800 px/s.
export const sheetDismiss = { distancePx: 120, velocityPxPerS: 800 } as const;
