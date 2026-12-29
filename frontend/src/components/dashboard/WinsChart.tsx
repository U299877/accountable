import { Bar, BarChart, LabelList, Rectangle, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Month } from '../../api/dashboard';
import { formatMonth } from '../../lib/format';
import { MonthTable, MonthTip, TICK } from './ChartParts';

/** Deals won in each of the last 12 months (H3). This month is the brighter bar. */
export function WinsChart({ months }: { months: Month[] }) {
  const thisMonth = months.at(-1)?.month;
  return (
    <>
      <div className="h-[226px]">
        <ResponsiveContainer>
          <BarChart
            data={months}
            margin={{ top: 24, right: 0, bottom: 0, left: 0 }}
            barCategoryGap="14%"
            title="Deals won by month"
          >
            <XAxis
              dataKey="month"
              tickFormatter={(month: string) => formatMonth(month)}
              tick={TICK}
              tickLine={false}
              axisLine={{ stroke: 'var(--color-hairline)' }}
              interval={0}
              tickMargin={6}
            />
            <YAxis hide domain={[0, 'dataMax']} />
            <Tooltip content={<MonthTip show="count" />} cursor={{ fill: 'var(--color-page)' }} />
            <Bar
              dataKey="count"
              maxBarSize={30}
              animationDuration={500}
              shape={(bar: { payload?: Month }) => (
                <Rectangle
                  {...bar}
                  radius={[4, 4, 0, 0]}
                  fill={bar.payload?.month === thisMonth ? 'var(--color-green)' : '#8fe9d1'}
                />
              )}
            >
              <LabelList
                dataKey="count"
                position="top"
                fill="var(--color-midnight)"
                className="font-mono text-[13px] font-semibold"
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <MonthTable caption="Deals won by month" months={months} />
    </>
  );
}
