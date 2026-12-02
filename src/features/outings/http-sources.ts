// 006 PR B · Las fuentes de planes que usan Anotar, Editar gasto y Mover a Pareja en la app: leen por GET
// (src/app/api/planes/…) y escriben por Server Action, que se importa al usarla (así Anotar no carga las escrituras de
// Planes hasta que alguien cambia el plan de un gasto). Las pruebas de componentes pasan sus fuentes por props.
import type { ExpensePlanSource, OutingPickerSource } from "./outing-picker";

const read = async <T>(url: string): Promise<({ ok: true } & T) | { ok: false }> => {
  try {
    const response = await fetch(url, { cache: "no-store", credentials: "same-origin" });
    return response.ok ? ((await response.json()) as { ok: true } & T) : { ok: false };
  } catch {
    return { ok: false };
  }
};

export const httpPickerSource: OutingPickerSource = { load: (context) => read(`/api/planes/activos?contexto=${context}`) };
const PURPOSE = { private: "privado", shared: "compartido", move: "mover" } as const;

export const httpExpensePlanSource: ExpensePlanSource = {
  load: ({ transactionId, purpose }) => read(`/api/planes/gasto/${encodeURIComponent(transactionId)}?para=${PURPOSE[purpose]}`),
  set: async (input) => (await import("./actions")).setExpenseOutingAction(input),
  check: async (input) => (await import("./actions")).outingWriteStatusAction(input),
};
