// 007 · T034 · Compatibilidad estática de un vínculo (ADR-016 §7.4 b y c): tipo, contexto, meta y aportante. Gemela del
// trigger juntia_private.recurring_links_compatible (SC-007; P10).
export type LinkRule = { kind: "expense" | "income" | "goal_contribution"; ownerId: string | null; groupId: string | null; goalId: string | null };
export type LinkMovement =
  | { type: "expense" | "income"; ownerId: string | null; groupId: string | null }
  | { type: "contribution"; goalId: string; memberId: string };

export function isLinkCompatible(rule: LinkRule, m: LinkMovement): boolean {
  if (rule.kind === "goal_contribution") return m.type === "contribution" && m.goalId === rule.goalId && m.memberId === rule.ownerId;
  if (m.type === "contribution" || m.type !== rule.kind) return false;
  if (rule.groupId !== null) return m.groupId === rule.groupId;
  return m.groupId === null && m.ownerId !== null && m.ownerId === rule.ownerId;
}
