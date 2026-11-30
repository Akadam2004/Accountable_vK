import { Calendar } from "lucide-react";
import type { CSSProperties, HTMLAttributes, Ref } from "react";
import { formatShortDate, isLate, todayISO } from "../../lib/dates";
import { expectedRevenue, formatMoney, formatMoneyShort } from "../../lib/money";
import { STAGE_COLOURS } from "../../lib/stages";
import { LateBadge } from "../../ui/LateBadge";
import type { Deal } from "../deals/api";

type Props = HTMLAttributes<HTMLElement> & {
  deal: Deal;
  ref?: Ref<HTMLElement>;
  style?: CSSProperties;
  /** The copy that follows the pointer while dragging. */
  overlay?: boolean;
  /** The gap left where the card will land. */
  placeholder?: boolean;
};

/** An open deal's card (spec P4). */
export function DealCard({ deal, overlay, placeholder, className, ref, ...rest }: Props) {
  const today = todayISO();
  const late = isLate(deal, today);
  const colours = STAGE_COLOURS[deal.stage];
  const classes = [
    "deal-card",
    overlay && "deal-card--overlay",
    placeholder && "deal-card--placeholder",
    className,
  ]
    .filter(Boolean)
    .join(" ");
  return (
    // No aria-label: the card's own text names it, so what's seen is what's announced (WCAG 2.5.3).
    <article ref={ref} className={classes} data-testid="deal-card" data-deal-id={deal.id} {...rest}>
      <div className="deal-card__top">
        <div className="deal-card__names">
          <h3 className="deal-card__name">{deal.name}</h3>
          {deal.organization_name && <p className="deal-card__org">{deal.organization_name}</p>}
        </div>
        {late && <LateBadge />}
      </div>
      <div className="deal-card__money">
        <span className="num deal-card__value">{formatMoney(deal.value)}</span>
        {deal.close_date && (
          <span className={late ? "deal-card__date late-text" : "deal-card__date"}>
            <Calendar size={13} aria-hidden="true" />
            {formatShortDate(deal.close_date, today)}
          </span>
        )}
      </div>
      <div className="deal-card__probability">
        <span className="num">{deal.probability}%</span>
        <span className="deal-card__bar" aria-hidden="true">
          <i style={{ width: `${deal.probability}%`, background: colours.fill }} />
        </span>
        <span className="deal-card__expected">
          <span className="num">{formatMoneyShort(expectedRevenue([deal]))}</span> expected
        </span>
      </div>
    </article>
  );
}

/** A won or lost deal's compact row (spec P5). */
export function ClosedRow({ deal, overlay, placeholder, className, ref, ...rest }: Props) {
  const classes = [
    "closed-row",
    overlay && "closed-row--overlay",
    placeholder && "closed-row--placeholder",
    className,
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <article ref={ref} className={classes} data-testid="deal-card" data-deal-id={deal.id} {...rest}>
      <div className="closed-row__a">
        <span className="closed-row__name">{deal.name}</span>
        <span className="num">{formatMoneyShort(deal.value)}</span>
      </div>
      <div className="closed-row__b">
        <span className="closed-row__org">{deal.organization_name ?? "No organization"}</span>
        {deal.close_date && <span>{formatShortDate(deal.close_date)}</span>}
      </div>
    </article>
  );
}
