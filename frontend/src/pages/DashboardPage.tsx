import { Tooltip } from '@base-ui/react/tooltip';
import { CircleAlert } from 'lucide-react';
import { useState } from 'react';
import { type Dashboard, useDashboard } from '../api/dashboard';
import { EmptyPanel } from '../components/dashboard/ChartParts';
import { FollowUps } from '../components/dashboard/FollowUps';
import { RecentActivity } from '../components/dashboard/RecentActivity';
import { RevenueChart } from '../components/dashboard/RevenueChart';
import { Funnel, OpenStages } from '../components/dashboard/StageBars';
import { WinsChart } from '../components/dashboard/WinsChart';
import { DealForm } from '../components/DealForm';
import { Notice } from '../components/Notice';
import { Page, Panel } from '../components/Page';
import { Button } from '../components/ui/Button';
import { formatDay, formatTotal } from '../lib/format';

export function DashboardPage() {
  const { data, error, refetch } = useDashboard();
  const [adding, setAdding] = useState(false);

  return (
    <Page
      title="Dashboard"
      tagline={data && formatDay(data.today)}
      action={<Button onClick={() => setAdding(true)}>Add deal</Button>}
    >
      {data ? (
        <Content data={data} />
      ) : (
        <Panel>
          {error ? (
            <Notice icon={CircleAlert} title="Your dashboard can't be shown" text={error.message}>
              <Button onClick={() => void refetch()}>Try again</Button>
            </Notice>
          ) : (
            <p className="py-16 text-center text-quiet">Loading the dashboard</p>
          )}
        </Panel>
      )}
      {adding && <DealForm onClose={() => setAdding(false)} />}
    </Page>
  );
}

function Content({ data }: { data: Dashboard }) {
  const { won_this_month: won, open, won_by_month: months, funnel } = data;
  const anyWon = months.some((month) => month.count > 0);
  const anyDeals = funnel[0].count > 0;

  return (
    <Tooltip.Provider delay={100}>
      <div className="grid gap-4.5">
        <div className="grid gap-4.5 xl:grid-cols-[minmax(0,1fr)_350px]">
          {/* The lower charts take any spare height, so both sides end together */}
          <div className="grid min-w-0 grid-rows-[auto_1fr] gap-4.5">
            <Panel>
              <KeyFigures won={won} open={open} />
              <h2 className="mt-4 mb-1 text-sm font-semibold text-quiet">Revenue won by month</h2>
              {anyWon ? (
                <RevenueChart months={months} />
              ) : (
                <EmptyPanel>
                  Nothing won in the last 12 months. When you move a deal to Won, its value shows here.
                </EmptyPanel>
              )}
            </Panel>
            <div className="grid gap-4.5 lg:grid-cols-2">
              <Panel title="Deals won by month">
                {anyWon ? (
                  <WinsChart months={months} />
                ) : (
                  <EmptyPanel>The deals you win are counted here, month by month.</EmptyPanel>
                )}
              </Panel>
              <Panel title="Sales funnel">
                {anyDeals ? (
                  <Funnel steps={funnel} />
                ) : (
                  <EmptyPanel>Add a deal to see how far your sales get.</EmptyPanel>
                )}
              </Panel>
            </div>
          </div>
          <FollowUps entries={data.follow_ups} today={data.today} />
        </div>
        <Panel title="Open pipeline by stage">
          {open.count > 0 ? (
            <OpenStages stages={data.open_by_stage} />
          ) : (
            <EmptyPanel>No open deals. Add one to start your pipeline.</EmptyPanel>
          )}
        </Panel>
        <RecentActivity entries={data.recent_activity} />
      </div>
    </Tooltip.Provider>
  );
}

/** Revenue and deals won this month, and what's open (H1). */
function KeyFigures({ won, open }: { won: Dashboard['won_this_month']; open: Dashboard['open'] }) {
  const others = [
    ['Deals won this month', won.count.toLocaleString('en-US')],
    ['Open pipeline', formatTotal(open.value_cents)],
    ['Expected revenue', formatTotal(open.expected_cents)],
  ];
  return (
    <dl className="flex flex-wrap items-end gap-x-8.5 gap-y-3">
      <div className="mr-auto flex flex-col-reverse">
        <dt className="text-sm text-quiet">Won this month</dt>
        <dd className="font-mono text-[44px] leading-[1.1] font-medium tracking-[-0.05em] tabular-nums">
          {formatTotal(won.value_cents)}
        </dd>
      </div>
      {others.map(([name, value]) => (
        <div key={name} className="flex flex-col-reverse">
          <dt className="text-sm text-quiet">{name}</dt>
          <dd className="font-mono text-xl font-medium tracking-tight tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
