import { formatMoney, formatMoneyShort } from "../../lib/money";
import { STAGE_COLOURS, STAGE_NAMES } from "../../lib/stages";
import { Tooltip } from "../../ui/Tooltip";
import type { Dashboard } from "./api";

type Row = "value" | "expected";

/** The open pipeline's value and expected revenue as two bars on one scale, with a key (spec D3). */
export function PipelineStrip({ pipeline }: { pipeline: Dashboard["pipeline"] }) {
  const parts = (row: Row) =>
    pipeline.stages
      .filter((s) => s[row] > 0)
      .map((s) => {
        const colours = STAGE_COLOURS[s.stage];
        // Only parts wide enough carry their value inside: CSS hides it when it wouldn't fit
        // whole, so it's never cut off. The name starts with what's seen.
        const shown = row === "value" ? formatMoneyShort(s[row]) : null;
        const details = `${STAGE_NAMES[s.stage]}: ${formatMoney(s[row])} ${row === "value" ? "value" : "expected"}, ${s.count} ${s.count === 1 ? "deal" : "deals"} at ${s.probability}%`;
        return (
          <Tooltip
            key={s.stage}
            content={
              <>
                <strong>{STAGE_NAMES[s.stage]}</strong>
                <div>
                  {formatMoney(s[row])} {row === "value" ? "value" : "expected"}
                </div>
                <div>
                  {s.count} {s.count === 1 ? "deal" : "deals"} at {s.probability}%
                </div>
              </>
            }
          >
            <button
              type="button"
              className="strip__part"
              aria-label={shown ? `${shown}, ${details}` : details}
              style={{ flex: `${s[row]} 1 0`, background: colours.pill, color: colours.pillText }}
            >
              {shown && <span className="strip__label">{shown}</span>}
            </button>
          </Tooltip>
        );
      });

  const expectedWidth = pipeline.value > 0 ? (100 * pipeline.expected) / pipeline.value : 0;

  return (
    <section className="panel strip" aria-labelledby="strip-title">
      <div className="panel__head">
        <h2 id="strip-title">Open pipeline</h2>
        <span className="muted">
          {pipeline.count} {pipeline.count === 1 ? "deal" : "deals"}
        </span>
      </div>
      <div className="strip__row">
        <span className="strip__name">Value</span>
        <div className="strip__bar">{parts("value")}</div>
        <span className="strip__total num" data-testid="pipeline-value">
          {formatMoney(pipeline.value)}
        </span>
      </div>
      <div className="strip__row">
        <span className="strip__name">Expected</span>
        <div className="strip__track">
          <div className="strip__bar strip__bar--expected" style={{ width: `${expectedWidth}%` }}>
            {parts("expected")}
          </div>
        </div>
        <span className="strip__total num" data-testid="pipeline-expected">
          {formatMoney(pipeline.expected)}
        </span>
      </div>
      <ul className="strip__key">
        {pipeline.stages.map((s) => (
          <li key={s.stage}>
            <span className="strip__key-name">
              <i
                className="dot"
                style={{ background: STAGE_COLOURS[s.stage].fill }}
                aria-hidden="true"
              />
              {STAGE_NAMES[s.stage]}
            </span>
            <span className="strip__key-detail">
              {s.count} {s.count === 1 ? "deal" : "deals"} at {s.probability}%
            </span>
            <span className="strip__key-detail">
              <span className="num strip__key-money">{formatMoneyShort(s.expected)}</span> expected
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
