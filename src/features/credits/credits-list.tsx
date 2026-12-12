// 009 PR B · T021, T022 (FR-001 a FR-004, FR-070 a FR-073; ADR-022 §7; plan R6). La lista de /plan/creditos: el saldo de
// hoy y la próxima cuota de cada crédito, del mismo motor que el detalle. Vacía, sin cifras. En Yo, los de Nosotros van
// aparte, con «tu parte acordada», y nunca se suman a los tuyos. Los archivados, al final.
import Link from "next/link";
import { AppIcon } from "@/components/ui/app-icon";
import { creditShares } from "@/domain/credits";
import { DistributionState } from "@/features/distribution/distribution-states";
import type { CreditListItem, CreditsScreen } from "@/lib/db/credits";
import { copy } from "@/lib/copy/es";
import { Chip, CreditHeader } from "./credit-ui";
import { CREDITS_PATH, creditPath, linkStyles } from "./paths";
import { cop, dateLabel, rateLabel } from "./format";
import { listFigures } from "./model";

const c = copy.credits;

/** Tu parte acordada del saldo de un crédito de Nosotros (FR-075), con el reparto de ADR-002. */
function myShare(item: CreditListItem, balance: bigint): bigint | null {
  const shares = item.shares;
  if (!shares || shares.reduce((s, x) => s + x.percent, 0) !== 100) return null;
  const people = shares.map((s, i) => ({ userId: s.person, joinOrder: s.joinOrder ?? i + 1, percent: s.percent }));
  return creditShares(balance, people).find((x) => x.userId === "me")?.amount ?? null;
}

function Row({ item, today, shared }: { item: CreditListItem; today: string; shared: boolean }) {
  const { balance, next } = listFigures(item, today);
  const share = shared ? myShare(item, balance) : null;
  const paid = item.status === "paid";
  const finished = item.status === "active" && balance === 0n;
  return (
    <li>
      <Link href={creditPath(item.id)} className="flex min-h-[88px] items-center gap-3.5 rounded-[22px] bg-overlay p-[18px] shadow-[0_0_0_1px_var(--color-border-subtle)] hover:bg-raised">
        <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-[13px] bg-saving-subtle text-saving">
          <AppIcon name="bank" weight="duotone" size={22} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex flex-wrap items-center gap-1.5">
            <span className="text-[length:var(--body-m-size)] font-semibold text-pretty text-ink">{item.name}</span>
            {paid ? <Chip tone="solid" icon="check">{c.status.paid}</Chip> : null}
            {finished ? <Chip icon="flag-checkered">{c.status.finished}</Chip> : null}
            {item.status === "archived" ? <Chip icon="archive">{c.status.archived}</Chip> : null}
          </span>
          <span className="text-[length:var(--body-m-size)] font-semibold text-ink tabular-nums">
            {c.list.balance(cop(balance))}
            {share !== null ? <span className="font-medium text-ink-secondary"> · {c.list.yourShare(cop(share))}</span> : null}
          </span>
          <span className="text-[0.8125rem] text-ink-secondary">
            <span className="font-mono">{rateLabel(item.rateEaMillionths)}</span>
            {next ? <> · {c.list.next(dateLabel(next.dueDate))}</> : null}
          </span>
        </span>
        <AppIcon name="caret-right" weight="bold" size={16} className="shrink-0 text-ink-secondary" />
      </Link>
    </li>
  );
}

export function CreditsList({ screen }: { screen: CreditsScreen }) {
  const { context, today } = screen;
  const own = screen.credits.filter((x) => x.status !== "archived");
  const archived = screen.credits.filter((x) => x.status === "archived");
  const shared = (screen.sharedCredits ?? []).filter((x) => x.status !== "archived");
  const add = (
    <Link href={`${CREDITS_PATH}/nuevo`} className={linkStyles.primary}><AppIcon name="plus" weight="bold" size={18} />{c.list.add}</Link>
  );
  if (own.length === 0 && shared.length === 0 && archived.length === 0) {
    return (
      <div className="pt-4">
        <DistributionState icon="bank" title={c.empty.title} body={context === "us" ? c.empty.bodyUs : c.empty.bodyMe}
          actions={<Link href={`${CREDITS_PATH}/nuevo`} className={linkStyles.primary}><AppIcon name="plus" weight="bold" size={18} />{c.empty.action}</Link>} />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-6 pt-4 pb-8 lg:max-w-[46rem] lg:pt-6">
      <div>{add}</div>
      {own.length > 0 ? (
        <section aria-labelledby="credits-own" className="flex flex-col gap-3">
          <h2 id="credits-own" className="text-[0.75rem] font-semibold tracking-[0.04em] text-ink-secondary uppercase">{context === "us" ? c.list.ownUs : c.list.own}</h2>
          <ul className="flex flex-col gap-3">{own.map((x) => <Row key={x.id} item={x} today={today} shared={false} />)}</ul>
        </section>
      ) : null}
      {context === "me" && shared.length > 0 ? (
        <section aria-labelledby="credits-shared" className="flex flex-col gap-3">
          <h2 id="credits-shared" className="flex items-center gap-1.5 text-[0.75rem] font-semibold tracking-[0.04em] text-ink-secondary uppercase">
            <AppIcon name="users-three" weight="bold" size={14} />{c.list.shared}
          </h2>
          <p className="text-[0.8125rem] leading-[1.45] text-pretty text-ink-secondary">{c.list.sharedNote}</p>
          <ul className="flex flex-col gap-3">{shared.map((x) => <Row key={x.id} item={x} today={today} shared />)}</ul>
        </section>
      ) : null}
      {archived.length > 0 ? (
        <section aria-labelledby="credits-archived" className="flex flex-col gap-3">
          <h2 id="credits-archived" className="text-[0.75rem] font-semibold tracking-[0.04em] text-ink-secondary uppercase">{c.list.archived}</h2>
          <ul className="flex flex-col gap-3">{archived.map((x) => <Row key={x.id} item={x} today={today} shared={false} />)}</ul>
        </section>
      ) : null}
    </div>
  );
}

export function CreditsHeader() {
  return <CreditHeader title={c.title} />;
}

/** La entrada desde Plan (T021): nombre y una frase, sin cifras. */
export function CreditsEntry({ context }: { context: "me" | "us" }) {
  return (
    <div className="flex flex-col rounded-[var(--radius-lg)] border border-border bg-raised">
      <Link href={CREDITS_PATH} className="flex min-h-[60px] items-center gap-3 rounded-[var(--radius-lg)] px-3.5 py-3 hover:bg-sunken">
        <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-[13px] bg-saving-subtle text-saving">
          <AppIcon name="bank" weight="duotone" size={20} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-[length:var(--label-m-size)] font-semibold text-ink">{c.entry.title}</span>
          <span className="text-[length:var(--body-s-size)] text-pretty text-ink-secondary">{context === "us" ? c.entry.labelUs : c.entry.label}</span>
        </span>
        <AppIcon name="caret-right" weight="bold" size={16} className="shrink-0 text-ink-secondary" />
      </Link>
    </div>
  );
}
