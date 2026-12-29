import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import type { Entry } from '../api/activities';
import type { Dashboard } from '../api/dashboard';
import { STAGES } from '../lib/stages';
import { entry, openApp } from '../test-app';

const months = (last: number) =>
  Array.from({ length: 12 }, (_, index) => ({
    month: `2026-${String(index + 1).padStart(2, '0')}-01`,
    count: index === 11 ? last : 0,
    value_cents: index === 11 ? last * 1_000_050 : 0,
  }));
const NONE = { count: 0, value_cents: 0, expected_cents: 0 };
const EMPTY: Dashboard = {
  today: '2026-12-28',
  won_this_month: months(0)[11],
  open: NONE,
  won_by_month: months(0),
  open_by_stage: STAGES.slice(0, 4).map((stage) => ({ stage, ...NONE })),
  funnel: STAGES.slice(0, 5).map((stage) => ({ stage, count: 0, value_cents: 0 })),
  follow_ups: [],
  recent_activity: [],
};
const FULL: Dashboard = {
  ...EMPTY,
  won_this_month: months(2)[11],
  won_by_month: months(2),
  open: { count: 3, value_cents: 9_000_000, expected_cents: 1_234_567.5 },
  open_by_stage: EMPTY.open_by_stage.map((stage, index) =>
    index ? stage : { ...stage, count: 3, value_cents: 9_000_000, expected_cents: 1_234_567.5 },
  ),
  funnel: EMPTY.funnel.map((step, index) => ({ ...step, count: 5 - index, value_cents: (5 - index) * 100_050 })),
};

const due = (id: number, date: string, state: Entry['follow_up_state'], values: Partial<Entry> = {}) =>
  entry(id, `Task ${id}`, { follow_up_date: date, follow_up_state: state, ...values });

/** Answers with the dashboard, and takes follow-ups marked done off it. */
function serve(data: Dashboard) {
  const backend = { changes: [] as unknown[], fail: false };
  vi.stubGlobal('fetch', async (path: string, options?: RequestInit) => {
    if (options?.method === 'PATCH') {
      const id = Number(path.split('/').at(-1));
      const body = JSON.parse(String(options.body));
      backend.changes.push([id, body]);
      if (backend.fail) return Response.json({ message: 'It went wrong.', field: null }, { status: 500 });
      const all = data.follow_ups;
      const shown = all.filter((each) => each.id !== id || !body.done);
      serveNext = { ...data, follow_ups: shown };
      return Response.json({});
    }
    return Response.json(path === '/api/dashboard' ? serveNext : []);
  });
  let serveNext = data;
  return backend;
}
const panel = async (name: string) => within(await screen.findByRole('region', { name }));

test('the key figures and every chart have their figures in words', async () => {
  serve(FULL);
  openApp('/');
  expect(await screen.findByText('Monday, December 28, 2026')).toBeVisible();
  const figure = (name: string) => screen.getByText(name).nextElementSibling?.textContent;
  expect([
    figure('Won this month'),
    figure('Deals won this month'),
    figure('Open pipeline'),
    figure('Expected revenue'),
  ]).toEqual(['$20,001', '2', '$90,000', '$12,346']);
  for (const name of ['Revenue won by month', 'Deals won by month']) {
    const table = screen.getByRole('table', { name });
    expect(within(table).getAllByRole('row')).toHaveLength(13);
    expect(within(table).getByRole('row', { name: 'December 2026 2 $20,001' })).toBeInTheDocument();
  }
  const funnel = (await panel('Sales funnel')).getAllByRole('listitem').map((row) => row.textContent);
  expect(funnel).toEqual([
    'New$5,0035 deals',
    'Qualified$4,0024 deals',
    'Proposal$3,0023 deals',
    'Negotiation$2,0012 deals',
    'Won$1,0011 deal',
  ]);
  expect((await panel('Open pipeline by stage')).getAllByRole('listitem')[0]).toHaveTextContent(
    'New3 deals$90,000value$12,346expected',
  );
});

test('a bar shows its exact figures on keyboard focus', async () => {
  serve(FULL);
  openApp('/');
  const rows = (await panel('Sales funnel')).getAllByRole('listitem');
  within(rows[4]).getByRole('button').focus();
  await userEvent.tab({ shift: true });
  await userEvent.tab();
  expect(await screen.findByText('1 deal worth $1,000.50 got as far as Won')).toBeVisible();
});

test('with no records, every panel says how to fill it', async () => {
  serve(EMPTY);
  openApp('/');
  expect((await panel('Follow-ups')).getByText(/Nothing to follow up/)).toBeVisible();
  expect((await panel('Sales funnel')).getByText(/Add a deal/)).toBeVisible();
  expect((await panel('Open pipeline by stage')).getByText(/No open deals/)).toBeVisible();
  expect((await panel('Recent activity')).getByText(/Nothing has happened yet/)).toBeVisible();
  expect(screen.getByText(/Nothing won in the last 12 months/)).toBeVisible();
  expect(screen.queryByRole('table')).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'Add deal' }));
  expect(await screen.findByRole('dialog', { name: 'Add deal' })).toBeVisible();
});

const TASKS = [
  due(1, '2026-12-22', 'overdue', { deal_id: 7, deal_name: 'Refit', contact_id: null }),
  due(2, '2026-12-27', 'overdue'),
  due(3, '2026-12-28', 'due_today'),
  ...[4, 5, 6, 7, 8, 9].map((id) => due(id, '2027-01-04', 'upcoming')),
];

test('follow-ups are grouped, say when they are due, and the rest can be seen', async () => {
  serve({ ...FULL, follow_ups: TASKS });
  openApp('/');
  const tasks = await panel('Follow-ups');
  expect((await panel('Overdue')).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
    'Task 1Refit6 days overdue',
    'Task 2Ada1 day overdue',
  ]);
  expect(tasks.getByRole('link', { name: 'Refit' })).toHaveAttribute('href', '/deals/7');
  expect(tasks.getAllByRole('link', { name: 'Ada' })[0]).toHaveAttribute('href', '/contacts/1');
  expect((await panel('Today')).getByText('Due today')).toBeVisible();
  expect((await panel('Coming up')).getAllByText('Jan 4, 2027')).toHaveLength(5);
  await userEvent.click(tasks.getByRole('button', { name: 'See all 9' }));
  expect(tasks.getAllByRole('checkbox')).toHaveLength(9);
  await userEvent.click(tasks.getByRole('button', { name: 'Show fewer' }));
  expect(tasks.getAllByRole('checkbox')).toHaveLength(8);
});

test('one click marks a follow-up done, and it can be undone', async () => {
  const backend = serve({ ...FULL, follow_ups: TASKS });
  openApp('/');
  await userEvent.click(await screen.findByRole('checkbox', { name: 'Mark done: Task 3' }));
  await waitFor(() => expect(screen.queryByText('Task 3')).toBeNull());
  expect(screen.getByRole('heading', { name: 'Follow-ups' })).toHaveFocus();
  await userEvent.click(await screen.findByRole('button', { name: 'Undo' }));
  expect(await screen.findByRole('checkbox', { name: 'Mark done: Task 3' })).not.toBeChecked();
  expect(backend.changes).toEqual([
    [3, { done: true }],
    [3, { done: false }],
  ]);
});

test('a follow-up that cannot be saved is unticked again, and says why', async () => {
  const backend = serve({ ...FULL, follow_ups: TASKS });
  backend.fail = true;
  openApp('/');
  const box = await screen.findByRole('checkbox', { name: 'Mark done: Task 3' });
  await userEvent.click(box);
  expect(await screen.findByText('It went wrong.')).toBeVisible();
  expect(box).not.toBeChecked();
});

test('it says when the data cannot be reached, and can try again', async () => {
  vi.stubGlobal('fetch', async () => new Response('', { status: 500 }));
  openApp('/');
  expect(await screen.findByText("Your dashboard can't be shown")).toBeVisible();
  serve(FULL);
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('Won this month')).toBeVisible();
});
