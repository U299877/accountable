import { Tooltip } from '@base-ui/react/tooltip';
import type { ReactNode } from 'react';
import type { Month } from '../../api/dashboard';
import { countOf, formatMonth, formatTotal } from '../../lib/format';

export const TICK = { fontSize: 12, fill: 'var(--color-quiet)' };

const TIP = 'rounded-lg bg-midnight px-3 py-2 text-[13px] text-white';

/** What a chart says about a month, on hover or with the arrow keys. */
export function MonthTip({
  active,
  payload,
  show,
}: {
  active?: boolean;
  payload?: readonly { payload?: Month }[];
  show: 'value' | 'count';
}) {
  const month = payload?.[0]?.payload;
  if (!active || !month) return null;
  const value = <span className="font-mono text-sm font-medium">{formatTotal(month.value_cents)}</span>;
  const count = countOf(month.count, 'deal');
  return (
    <div className={TIP}>
      <p>{show === 'value' ? value : <b className="font-semibold">{count}</b>}</p>
      <p className="text-mist">
        {formatMonth(month.month, 'long')}, {show === 'value' ? count : <>worth {value}</>}
      </p>
    </div>
  );
}

/** The figures behind a monthly chart, for screen readers (H8). */
export function MonthTable({ caption, months }: { caption: string; months: Month[] }) {
  return (
    // The wrapper is what hides it: a table can't be made that small by itself
    <div className="sr-only">
      <table>
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Month</th>
            <th scope="col">Deals won</th>
            <th scope="col">Revenue won</th>
          </tr>
        </thead>
        <tbody>
          {months.map((month) => (
            <tr key={month.month}>
              <th scope="row">{formatMonth(month.month, 'long')}</th>
              <td>{month.count}</td>
              <td>{formatTotal(month.value_cents)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** A row of a bar chart, with its exact figures on hover and keyboard focus. */
export function TipRow({ tip, className, children }: { tip: ReactNode; className: string; children: ReactNode }) {
  return (
    <li>
      <Tooltip.Root>
        <Tooltip.Trigger className={`w-full cursor-default rounded-md text-left ${className}`}>
          {children}
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Positioner sideOffset={6} className="z-20">
            <Tooltip.Popup className={TIP}>{tip}</Tooltip.Popup>
          </Tooltip.Positioner>
        </Tooltip.Portal>
      </Tooltip.Root>
    </li>
  );
}

/** Inside a panel with nothing to show yet, it says how that changes. */
export const EmptyPanel = ({ children }: { children: ReactNode }) => (
  <p className="grid min-h-32 place-items-center px-4 text-center text-quiet">
    <span className="max-w-[320px]">{children}</span>
  </p>
);
