import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Month } from '../../api/dashboard';
import { formatMonth, formatShortMoney, formatTotal } from '../../lib/format';
import { MonthTable, MonthTip, TICK } from './ChartParts';

interface DotProps {
  cx?: number;
  cy?: number;
  index?: number;
  payload?: Month;
}

/** Revenue won in each of the last 12 months (H2). This month is labeled with its value. */
export function RevenueChart({ months }: { months: Month[] }) {
  const last = months.length - 1;

  function Dot({ cx, cy, index, payload }: DotProps) {
    if (cx === undefined || cy === undefined || !payload) return null;
    const current = index === last;
    return (
      <g key={index}>
        <circle cx={cx} cy={cy} r={current ? 5.5 : 4} fill="var(--color-green-dark)" stroke="white" strokeWidth={2} />
        {current && (
          <text x={cx + 14} y={cy - 13} textAnchor="end" className="fill-midnight font-mono text-[13px] font-semibold">
            {formatTotal(payload.value_cents)}
          </text>
        )}
      </g>
    );
  }

  return (
    <>
      <div className="h-[290px]">
        <ResponsiveContainer>
          <AreaChart data={months} margin={{ top: 30, right: 28, bottom: 0, left: 0 }} title="Revenue won by month">
            <defs>
              <linearGradient id="under-the-line" x1="0" x2="0" y1="0" y2="1">
                <stop stopColor="var(--color-green)" stopOpacity={0.32} />
                <stop offset="1" stopColor="var(--color-green)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="var(--color-hairline)" />
            <XAxis
              dataKey="month"
              tickFormatter={(month: string) => formatMonth(month)}
              tick={TICK}
              tickLine={false}
              axisLine={false}
              interval={0}
              padding={{ left: 14 }}
              tickMargin={8}
            />
            <YAxis
              dataKey="value_cents"
              tickFormatter={formatShortMoney}
              tick={{ ...TICK, fontFamily: 'var(--font-mono)' }}
              tickLine={false}
              axisLine={false}
              tickCount={5}
              width={56}
            />
            <Tooltip
              content={<MonthTip show="value" />}
              cursor={{ stroke: 'var(--color-field)', strokeDasharray: '3 3' }}
            />
            <Area
              dataKey="value_cents"
              type="linear"
              stroke="var(--color-green-dark)"
              strokeWidth={2.5}
              strokeLinejoin="round"
              fill="url(#under-the-line)"
              dot={Dot}
              activeDot={{ r: 6.5, fill: 'var(--color-green-dark)', stroke: 'white', strokeWidth: 2 }}
              animationDuration={500}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <MonthTable caption="Revenue won by month" months={months} />
    </>
  );
}
