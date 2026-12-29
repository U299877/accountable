import type { FunnelStep, Totals } from '../../api/dashboard';
import { countOf, formatMoney, formatTotal } from '../../lib/format';
import { STAGE_NAMES, type Stage } from '../../lib/stages';
import { STAGE_BARS } from '../stageColors';
import { TipRow } from './ChartParts';

const percent = (part: number, whole: number) => `${whole > 0 ? (part / whole) * 100 : 0}%`;

/** The value and number of deals that got as far as each stage (H5). */
export function Funnel({ steps }: { steps: FunnelStep[] }) {
  const most = Math.max(...steps.map((step) => step.value_cents));
  return (
    <ul className="grid gap-2">
      {steps.map(({ stage, count, value_cents }) => (
        <TipRow
          key={stage}
          className="grid grid-cols-[88px_minmax(0,1fr)_108px] items-center text-sm"
          tip={`${countOf(count, 'deal')} worth ${formatMoney(value_cents)} got as far as ${STAGE_NAMES[stage]}`}
        >
          <span className="font-medium">{STAGE_NAMES[stage]}</span>
          <span
            aria-hidden
            className={`block h-8.5 rounded-r-md ${STAGE_BARS[stage].bar}`}
            style={{ width: percent(value_cents, most) }}
          />
          <span className="pl-3">
            <span className="figures block text-[13px] font-medium">{formatTotal(value_cents)}</span>
            <span className="block text-[12.5px] text-quiet">{countOf(count, 'deal')}</span>
          </span>
        </TipRow>
      ))}
    </ul>
  );
}

/** Each open stage's value, with its expected revenue below (H4). */
export function OpenStages({ stages }: { stages: (Totals & { stage: Stage })[] }) {
  const most = Math.max(...stages.map((stage) => stage.value_cents));
  return (
    <ul className="grid gap-4">
      {stages.map(({ stage, count, value_cents, expected_cents }) => (
        <TipRow
          key={stage}
          className="grid grid-cols-[100px_minmax(0,1fr)] items-center text-sm"
          tip={`${countOf(count, 'deal')} worth ${formatMoney(value_cents)}, with ${formatTotal(expected_cents)} expected`}
        >
          <span className="font-medium">
            {STAGE_NAMES[stage]}
            <span className="block text-[12.5px] font-normal text-quiet">{countOf(count, 'deal')}</span>
          </span>
          <span className="grid gap-1">
            <StageBar
              color={`${STAGE_BARS[stage].bar} opacity-45`}
              width={value_cents / most}
              cents={value_cents}
              name="value"
            />
            <StageBar
              color={STAGE_BARS[stage].bar}
              width={expected_cents / most}
              cents={expected_cents}
              name="expected"
            />
          </span>
        </TipRow>
      ))}
    </ul>
  );
}

function StageBar({ color, width, cents, name }: { color: string; width: number; cents: number; name: string }) {
  return (
    <span className="flex items-center">
      {/* The longest bar leaves room for the figure beside it */}
      <span
        aria-hidden
        className={`h-3.5 rounded-r ${color}`}
        style={{ width: `calc((100% - 190px) * ${width || 0})` }}
      />
      <span className="figures ml-2.5 text-[13px] font-medium">{formatTotal(cents)}</span>
      <span className="ml-2 text-[12.5px] text-quiet">{name}</span>
    </span>
  );
}
