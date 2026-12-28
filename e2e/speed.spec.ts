import type { Page } from '@playwright/test';
import { fillWithTheMost } from './commands';
import { expect, test } from './test';

// S5, with 500 organizations, contacts and deals and 5,000 activities. test_speed.py times the API.
const SCREEN_MS = 1000;
const RESPONSE_MS = 100;

test.beforeAll(() => fillWithTheMost());

/** The middle of several times, so that one slow moment on the computer can't fail the test. */
const middle = (times: number[]) => Math.round(times.toSorted((a, b) => a - b)[Math.floor(times.length / 2)]);

test('each screen is ready within a second', async ({ page }) => {
  const times: Record<string, number> = {};
  for (const [section, text] of [
    ['Dashboard', 'Won this month'],
    ['Organizations', '500 organizations'],
    ['Contacts', '500 contacts'],
    ['Deals', '500 deals'],
    ['Pipeline', 'Deal 0'],
  ]) {
    const taken = [];
    for (let time = 0; time < 3; time++) {
      const start = Date.now();
      await page.goto(section === 'Dashboard' ? '/' : `/${section.toLowerCase()}`);
      await page.getByText(text, { exact: true }).first().waitFor();
      taken.push(Date.now() - start);
    }
    times[section] = middle(taken);
  }
  console.log('Ready in ms:', times);
  for (const [section, time] of Object.entries(times)) expect(time, section).toBeLessThan(SCREEN_MS);
});

/** Times something in the page from an event until what's on screen has changed. */
const timeUntilChanged = (page: Page, event: string, selector: string) =>
  page.evaluate(
    ([event, selector]) => {
      const text = () => document.querySelector(selector)?.textContent;
      const before = text();
      return new Promise<number>((resolve) => {
        window.addEventListener(
          event,
          () => {
            const start = performance.now();
            const look = () => (text() === before ? requestAnimationFrame(look) : resolve(performance.now() - start));
            look();
          },
          { capture: true, once: true },
        );
      });
    },
    [event, selector],
  );

test('typing in a search shows its results at once', async ({ page }) => {
  for (const section of ['organizations', 'contacts', 'deals']) {
    await page.goto(`/${section}`);
    await expect(page.getByRole('status')).toHaveText(`500 ${section}`);
    const taken: Record<string, number[]> = {};
    for (let round = 0; round < 3; round++) {
      // Each of these changes how many match
      for (const [step, key] of ['4', '9', '9', 'Backspace', 'Backspace', 'Backspace'].entries()) {
        const time = timeUntilChanged(page, 'keydown', '[role=status]');
        await page.waitForTimeout(100);
        await page.getByRole('searchbox').press(key);
        (taken[`${step + 1}: ${key}`] ??= []).push(await time);
      }
    }
    const times = Object.fromEntries(Object.entries(taken).map(([step, each]) => [step, middle(each)]));
    console.log(`Searching ${section} in ms:`, times);
    for (const [step, time] of Object.entries(times)) expect(time, `${section}, key ${step}`).toBeLessThan(RESPONSE_MS);
  }
});

test('dropping a card shows the new figures at once, and scrolling reaches every card', async ({ page }) => {
  await page.goto('/pipeline');
  const taken = [];
  for (let time = 0; time < 5; time++) {
    await expect(page.locator('[data-dnd-dragging], [data-dnd-placeholder]')).toHaveCount(0);
    const from = (await page.getByRole('region', { name: 'New' }).getByRole('listitem').first().boundingBox())!;
    const to = (await page.getByRole('region', { name: 'Negotiation' }).getByRole('listitem').nth(1).boundingBox())!;
    await page.mouse.move(from.x + 40, from.y + 20);
    await page.mouse.down();
    await page.mouse.move(from.x + 60, from.y + 30, { steps: 3 });
    await page.mouse.move(to.x + 50, to.y + 20, { steps: 15 });
    const drop = timeUntilChanged(page, 'pointerup', 'section[aria-label=Negotiation] h2');
    await page.waitForTimeout(150);
    await page.mouse.up();
    taken.push(await drop);
    await page.waitForTimeout(400);
  }
  console.log('Dropping a card in ms:', taken.map(Math.round));
  expect(middle(taken)).toBeLessThan(RESPONSE_MS);

  const column = page.getByRole('region', { name: 'Qualified' });
  const total = Number(await column.locator('h2 span').first().textContent());
  expect(total).toBeGreaterThan(80);
  expect(await column.getByRole('link').count()).toBeLessThan(total);
  await expect(async () => {
    await column.getByRole('list').evaluate((list) => list.scrollTo(0, list.scrollHeight));
    expect(await column.getByRole('link').count()).toBe(total);
  }).toPass();
});
