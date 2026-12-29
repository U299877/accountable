import type { APIRequestContext, Page } from '@playwright/test';
import { reset } from './commands';
import { expect, test } from './test';

test.beforeEach(() => reset('seed'));

interface Deal {
  name: string;
  stage: string;
  value_cents: number;
  probability: number;
  close_date: string | null;
}
const dollars = (cents: number) => `$${Math.round(cents / 100).toLocaleString('en-US')}`;
const read = async (request: APIRequestContext, path: string) => (await request.get(`/api${path}`)).json();
const figure = (page: Page, name: string) =>
  page
    .locator('dl div')
    .filter({ has: page.locator('dt', { hasText: new RegExp(`^${name}$`) }) })
    .locator('dd');

/** Works the key figures out from the list of deals, not from the dashboard's own address. */
async function expected(request: APIRequestContext) {
  const deals: Deal[] = await read(request, '/deals');
  const { today } = await read(request, '/dashboard');
  const won = deals.filter((deal) => deal.stage === 'won' && deal.close_date?.startsWith(today.slice(0, 7)));
  const open = deals.filter((deal) => !['won', 'lost'].includes(deal.stage));
  const sum = (list: Deal[], value: (deal: Deal) => number) => list.reduce((total, deal) => total + value(deal), 0);
  return {
    'Won this month': dollars(sum(won, (deal) => deal.value_cents)),
    'Deals won this month': String(won.length),
    'Open pipeline': dollars(sum(open, (deal) => deal.value_cents)),
    'Expected revenue': dollars(sum(open, (deal) => deal.value_cents * deal.probability) / 100),
  };
}
async function expectFigures(page: Page, request: APIRequestContext) {
  for (const [name, value] of Object.entries(await expected(request)))
    await expect(figure(page, name)).toHaveText(value);
}

test('the figures match the data, and follow a win', async ({ page, request }) => {
  await page.goto('/');
  await expectFigures(page, request);
  const wonBefore = await figure(page, 'Won this month').textContent();

  await page.getByRole('link', { name: 'Pipeline' }).click();
  await page.getByRole('link', { name: 'Imaging suite' }).click();
  await page.getByRole('group', { name: 'Stage' }).getByRole('button', { name: 'Won' }).click();
  await expect(page.getByText('Moved to Won')).toBeVisible();
  await page.getByRole('link', { name: 'Dashboard' }).click();
  await expect(figure(page, 'Won this month')).not.toHaveText(wonBefore!);
  await expectFigures(page, request);
  await expect(page.getByRole('region', { name: 'Recent activity' }).getByRole('listitem').first()).toContainText(
    'Moved from Negotiation to Won',
  );
  const [step] = (await read(request, '/dashboard')).funnel.slice(-1);
  await expect(page.getByRole('region', { name: 'Sales funnel' }).getByRole('listitem').last()).toContainText(
    `${dollars(step.value_cents)}${step.count} deals`,
  );
});

test('a new follow-up shows here, and one click marks it done', async ({ page }) => {
  await page.goto('/deals?search=Regional');
  await page.getByRole('link', { name: 'Regional rollout' }).click();
  await page.getByRole('button', { name: 'Log activity' }).click();
  await expect(page.getByRole('dialog').locator(':focus')).toBeVisible();
  await page.keyboard.type('Oldest task of all');
  await page.getByLabel('Follow up on').fill('2020-01-01');
  await page.getByRole('dialog').getByRole('button', { name: 'Log activity' }).click();
  await expect(page.getByText('Logged the note')).toBeVisible();

  await page.getByRole('link', { name: 'Dashboard' }).click();
  const tasks = page.getByRole('region', { name: 'Follow-ups' });
  const first = tasks.getByRole('listitem').first();
  await expect(first).toContainText('Oldest task of all');
  await expect(first).toContainText('days overdue');
  await tasks.getByRole('button', { name: 'See all 15' }).click();
  await expect(tasks.getByRole('checkbox')).toHaveCount(15);
  await first.getByRole('checkbox').click();
  await expect(tasks.getByText('Oldest task of all')).toHaveCount(0);
  await page.reload();
  await expect(tasks.getByRole('checkbox')).toHaveCount(8);
  await expect(tasks.getByText('Oldest task of all')).toHaveCount(0);
});

test('the charts show exact figures on hover and with the keyboard', async ({ page, request }) => {
  await page.goto('/');
  const months: { count: number; value_cents: number }[] = (await read(request, '/dashboard')).won_by_month;
  const line = page.getByRole('application', { name: 'Revenue won by month' });
  await expect(line).toBeVisible();
  const box = (await line.boundingBox())!;
  await page.mouse.move(box.x + 72, box.y + 150);
  await expect(page.locator('.recharts-tooltip-wrapper').first()).toContainText(dollars(months[0].value_cents));
  await page.mouse.move(5, 5);

  await line.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.recharts-tooltip-wrapper').first()).toContainText(dollars(months[1].value_cents));

  const bars = page.getByRole('application', { name: 'Deals won by month' });
  await bars.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.recharts-tooltip-wrapper').last()).toContainText(`${months[1].count} deal`);

  await page.getByRole('region', { name: 'Open pipeline by stage' }).getByRole('listitem').first().hover();
  await expect(page.getByText(/^9 deals worth \$238,050, with \$18,203 expected$/)).toBeVisible();
});

test('every screen still works with no records', async ({ page }) => {
  reset('seed:empty');
  await page.goto('/');
  await expect(page.getByText(/Nothing won in the last 12 months/)).toBeVisible();
  for (const [section, text] of [
    ['Organizations', 'No organizations yet'],
    ['Contacts', 'No contacts yet'],
    ['Deals', 'No deals yet'],
    ['Pipeline', 'No deals on the board yet'],
    ['Dashboard', 'Nothing to follow up.'],
  ]) {
    await page.getByRole('navigation').getByRole('link', { name: section }).click();
    await expect(page.getByText(text)).toBeVisible();
  }
});

test('the dashboard fits at every width', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('application')).toHaveCount(2);
  for (const width of [1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(200);
    const sizes = await page.evaluate(() => ({
      page: document.documentElement.scrollWidth - innerWidth,
      spilling: [...document.querySelectorAll('main section')].flatMap((section) => {
        const edge = section.getBoundingClientRect().right + 0.5;
        return [...section.querySelectorAll('li, dd, svg, .figures')]
          .filter((part) => !part.closest('.sr-only') && part.getBoundingClientRect().right > edge)
          .map((part) => part.textContent);
      }),
    }));
    expect(sizes, `at ${width}`).toEqual({ page: 0, spilling: [] });
  }
});
