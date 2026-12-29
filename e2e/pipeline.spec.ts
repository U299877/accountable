import type { Locator, Page } from '@playwright/test';
import { readAfterRestart, reset } from './commands';
import { expect, test } from './test';

test.beforeEach(async ({ page }) => {
  reset('seed');
  await page.goto('/pipeline');
  await expect(card(page, 'Regional rollout')).toBeVisible();
});

const column = (page: Page, name: string) => page.getByRole('region', { name, exact: true });
const card = (page: Page, name: string) =>
  page.getByRole('listitem').filter({ has: page.getByRole('link', { name, exact: true }) });
const names = (page: Page, name: string) => column(page, name).getByRole('link').allTextContents();
/** Reads a column's or the board's figures as numbers. */
const figures = async (within: Locator) =>
  (await within.locator('dd').allTextContents()).map((text) => Number(text.replace(/[$,]/g, '')));
const top = (page: Page) => page.getByRole('main').locator('dl').first();

/** Drags a card with the mouse to the top or bottom part of a target. */
async function drag(page: Page, from: Locator, to: Locator, part = 0.25, drop = true) {
  // A card that was just dropped takes a moment to settle into place
  await expect(page.locator('[data-dnd-dragging], [data-dnd-placeholder]')).toHaveCount(0);
  const start = (await from.boundingBox())!;
  await page.mouse.move(start.x + 40, start.y + 20);
  await page.mouse.down();
  await page.mouse.move(start.x + 50, start.y + 30, { steps: 3 });
  // Read again, because picking the card up can move things
  const end = (await to.boundingBox())!;
  await page.mouse.move(end.x + 50, end.y + end.height * part, { steps: 15 });
  await page.waitForTimeout(150);
  if (drop) await page.mouse.up();
}

test('dragging to another column changes the stage, and the figures at once', async ({ page }) => {
  const [value, expected] = await figures(top(page));
  const [fromValue] = await figures(column(page, 'Proposal'));
  const [toValue] = await figures(column(page, 'Negotiation'));
  // Hold the save back, to see that nothing waits for it
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/move', async (route) => {
    await held;
    await route.continue();
  });

  await drag(page, card(page, 'Regional rollout'), card(page, 'Depot refit'));
  await expect(column(page, 'Negotiation').getByRole('link', { name: 'Regional rollout' })).toBeVisible();
  await expect(card(page, 'Regional rollout')).toContainText('60%');
  expect((await figures(column(page, 'Proposal')))[0]).toBe(fromValue - 84_000);
  expect((await figures(column(page, 'Negotiation')))[0]).toBe(toValue + 84_000);
  // Value stays the same, and 35% of $84,000 becomes 60%
  expect(await figures(top(page))).toEqual([value, expected + 21_000]);
  // It was a drag, so the deal didn't open
  await expect(page).toHaveURL(/\/pipeline$/);

  const saved = page.waitForResponse('**/move');
  release();
  await saved;
  const order = await names(page, 'Negotiation');
  expect(order.indexOf('Regional rollout')).toBe(order.indexOf('Depot refit') - 1);
  await page.reload();
  await expect(card(page, 'Regional rollout')).toBeVisible();
  expect(await names(page, 'Negotiation')).toEqual(order);
  const board = await readAfterRestart('/pipeline');
  expect(board.columns[3].deals.map((deal: { name: string }) => deal.name)).toEqual(order);

  // The Deals table and the timeline show it too
  await page.goto('/deals?search=Regional');
  await expect(page.getByRole('row').nth(1)).toContainText('Negotiation');
  await page.getByRole('link', { name: 'Regional rollout' }).click();
  await expect(page.getByText('Moved from Proposal to Negotiation')).toBeVisible();
});

test('dragging within a column changes only the order', async ({ page }) => {
  const before = await names(page, 'Proposal');
  const figuresBefore = await figures(top(page));
  const saved = page.waitForResponse('**/move');
  await drag(page, card(page, before[0]), card(page, before[2]), 0.8);
  await saved;
  const after = await names(page, 'Proposal');
  expect(after).not.toEqual(before);
  expect(after.toSorted()).toEqual(before.toSorted());
  expect(after.indexOf(before[0])).toBe(2);
  expect(await figures(top(page))).toEqual(figuresBefore);
  await page.reload();
  await expect(card(page, before[0])).toBeVisible();
  expect(await names(page, 'Proposal')).toEqual(after);
});

test('winning a deal, then reopening it', async ({ page }) => {
  await drag(page, card(page, 'Library furniture'), column(page, 'Won').getByRole('listitem').first());
  await expect(column(page, 'Won').getByRole('link', { name: 'Library furniture' })).toBeVisible();
  await expect(card(page, 'Library furniture')).toContainText('100%');
  await expect(card(page, 'Library furniture')).toContainText('Closed');
  await expect(card(page, 'Library furniture')).not.toContainText('Late');

  await drag(page, card(page, 'Library furniture'), column(page, 'New').getByRole('listitem').first());
  await expect(card(page, 'Library furniture')).toContainText('No close date');
  await expect(card(page, 'Library furniture')).toContainText('5%');
  // Its contact stays a customer
  await page.goto('/contacts?search=Peter+Hollis');
  await expect(page.getByRole('row').nth(1)).toContainText('Customer');
});

test('a move that cannot be saved goes back, with its figures, and says why', async ({ page, consoleErrors }) => {
  const before = await names(page, 'Proposal');
  const figuresBefore = await figures(top(page));
  await page.route('**/move', (route) => route.abort());
  await drag(page, card(page, 'Regional rollout'), card(page, 'Depot refit'));
  await expect(page.getByText(/The deal wasn't moved/)).toBeVisible();
  await expect(column(page, 'Proposal').getByRole('link', { name: 'Regional rollout' })).toBeVisible();
  expect(await names(page, 'Proposal')).toEqual(before);
  expect(await figures(top(page))).toEqual(figuresBefore);
  // The browser itself logs the request that was stopped
  expect(consoleErrors.splice(0).every((error) => error.includes('ERR_FAILED'))).toBe(true);
});

test('Escape puts a dragged card back, and a click opens the deal', async ({ page }) => {
  const before = await names(page, 'Proposal');
  await drag(page, card(page, 'Regional rollout'), card(page, 'Depot refit'), 0.25, false);
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect.poll(() => names(page, 'Proposal')).toEqual(before);
  await card(page, 'Regional rollout').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Regional rollout');
});

test('a card can be moved with the keyboard, and it says where it is', async ({ page }) => {
  const before = await names(page, 'Proposal');
  const grip = page.getByRole('button', { name: `Move ${before[0]}`, exact: true });
  await grip.focus();
  await page.keyboard.press('Space');
  await page.waitForTimeout(200);
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(700);
  await expect(page.getByText(`${before[0]} is over Proposal, place 2.`)).toBeAttached();
  await page.keyboard.press('Space');
  await expect.poll(async () => (await names(page, 'Proposal')).indexOf(before[0])).toBe(1);
  await expect(grip).toBeFocused();

  await page.waitForTimeout(400);
  await page.keyboard.press('Space');
  await page.waitForTimeout(200);
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(400);
  const saved = page.waitForResponse('**/move');
  await page.keyboard.press('Space');
  await saved;
  await expect(column(page, 'Negotiation').getByRole('link', { name: before[0] })).toBeVisible();
  await page.reload();
  await expect(column(page, 'Negotiation').getByRole('link', { name: before[0] })).toBeVisible();
});

test('adding in a column starts at its stage and goes to the top, and an empty column takes a card', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Add a deal to Negotiation' }).click();
  await expect(page.getByRole('dialog').locator(':focus')).toBeVisible();
  await page.keyboard.type('Added here');
  await page.getByRole('textbox', { name: 'Value' }).fill('1,000');
  await page.keyboard.press('Enter');
  await expect(column(page, 'Negotiation').getByRole('link').first()).toHaveText('Added here');
  await expect(card(page, 'Added here')).toContainText('60%');

  reset('seed:empty');
  await page.reload();
  await page.getByRole('button', { name: 'Add your first deal' }).click();
  await expect(page.getByRole('dialog').locator(':focus')).toBeVisible();
  await page.keyboard.type('Only one');
  await page.getByRole('textbox', { name: 'Value' }).fill('500');
  await page.keyboard.press('Enter');
  await drag(page, card(page, 'Only one'), column(page, 'Lost').getByRole('list'), 0.5);
  await expect(column(page, 'Lost').getByRole('link', { name: 'Only one' })).toBeVisible();
  await expect(column(page, 'New').getByText('No deals')).toBeVisible();
});

test('every column fits its headings and figures, and only a narrow window scrolls sideways', async ({ page }) => {
  for (const width of [1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    const sizes = await page.evaluate(() => {
      const columns = [...document.querySelectorAll('main section')];
      const inside = (column: Element) => {
        const edge = column.getBoundingClientRect().right;
        return [...column.querySelectorAll('button, dd, h2, li')].every(
          (part) => part.getBoundingClientRect().right <= edge,
        );
      };
      const board = columns[0].parentElement!.parentElement!;
      return {
        fits: columns.map(inside),
        page: document.documentElement.scrollWidth - innerWidth,
        board: board.scrollWidth > board.clientWidth,
      };
    });
    expect(sizes, `at ${width}`).toEqual({ fits: Array(6).fill(true), page: 0, board: width < 1280 });
  }
});
