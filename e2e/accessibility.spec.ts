import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { reset } from './commands';
import { expect, test } from './test';

test.beforeAll(() => reset('seed'));

const SECTIONS = ['', 'organizations', 'contacts', 'deals', 'pipeline'];
const RECORDS = [
  ['organizations', 'Harbor Freightways'],
  ['contacts', 'Priya Raman'],
  ['deals', 'Library furniture'],
];

/** The standard checks for contrast, names, labels, headings and so on (V4, V10). */
async function expectAccessible(page: Page, where: string) {
  // Fading in counts as low contrast
  await page.waitForTimeout(700);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(
    violations.map((each) => `${each.id}: ${each.nodes[0].html}`),
    where,
  ).toEqual([]);
}
const openRecord = async (page: Page, section: string, name: string) => {
  await page.goto(`/${section}?search=${encodeURIComponent(name)}`);
  await page.getByRole('link', { name }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
};

for (const section of SECTIONS) {
  test(`${section || 'the dashboard'} passes the accessibility checks`, async ({ page }) => {
    await page.goto(`/${section}`);
    await expect(page.getByRole('main').getByRole('listitem').or(page.getByRole('row')).first()).toBeVisible();
    await expectAccessible(page, `/${section}`);
  });
}

for (const [section, name] of RECORDS) {
  test(`a page in ${section} passes the accessibility checks`, async ({ page }) => {
    await openRecord(page, section, name);
    await expect(page.getByRole('region', { name: 'Details' })).toBeVisible();
    await expectAccessible(page, name);
  });

  test(`editing and deleting in ${section} passes the accessibility checks`, async ({ page }) => {
    await openRecord(page, section, name);
    await page.getByRole('button', { name: 'Edit', exact: true }).click();
    await page.getByRole('textbox', { name: 'Name' }).fill('');
    await page.keyboard.press('Enter');
    await expect(page.getByText('Name is required.')).toBeVisible();
    await expectAccessible(page, `editing ${name}`);
    await page.keyboard.press('Escape');
    await expectAccessible(page, 'discarding changes');
    await page.getByRole('button', { name: 'Discard changes' }).click();
    await page.getByRole('button', { name: 'Delete', exact: true }).click();
    await expect(page.getByText(/can't be undone/)).toBeVisible();
    await expectAccessible(page, `deleting ${name}`);
  });
}

test('logging an activity passes the accessibility checks', async ({ page }) => {
  await openRecord(page, 'deals', 'Library furniture');
  await page.getByRole('button', { name: 'Log activity' }).click();
  await expectAccessible(page, 'logging an activity');
});

test('every stop on the keyboard has a name and a visible outline', async ({ page }) => {
  for (const path of SECTIONS.map((section) => `/${section}`)) {
    await page.goto(path);
    await expect(page.getByRole('main').getByRole('listitem').or(page.getByRole('row')).first()).toBeVisible();
    await page.waitForTimeout(300);
    const missing = [];
    let stops = 0;
    for (; stops < 40; stops++) {
      await page.keyboard.press('Tab');
      const stop = await page.evaluate(() => {
        const element = document.activeElement as HTMLElement;
        const outlined = [null, '::after'].some((part) => {
          const style = getComputedStyle(element, part);
          return style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) >= 2;
        });
        const name = element.getAttribute('aria-label') ?? element.textContent ?? '';
        return { body: element === document.body, outlined, name: name.trim(), html: element.outerHTML.slice(0, 120) };
      });
      if (stop.body) break;
      if (!stop.outlined || !stop.name) missing.push(stop);
    }
    expect(missing, path).toEqual([]);
    expect(stops, path).toBeGreaterThan(8);
  }
});

test('a deal can be added, opened and won with the keyboard alone', async ({ page }) => {
  await page.goto('/deals');
  await page.getByRole('button', { name: 'Add deal' }).focus();
  await page.keyboard.press('Enter');
  await page.keyboard.type('Keyboard deal');
  await page.keyboard.press('Tab');
  await page.keyboard.type('1500');
  await page.keyboard.press('Tab');
  await page.keyboard.type('harbor');
  await expect(page.getByRole('option')).toHaveCount(1);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('combobox', { name: 'Organization' })).toHaveValue('Harbor Freightways');
  // Enter in a field saves
  await page.getByRole('textbox', { name: 'Probability' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText('Added Keyboard deal')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add deal' })).toBeFocused();

  await page.getByRole('searchbox').focus();
  await page.keyboard.type('keyboard');
  await page.getByRole('link', { name: 'Keyboard deal' }).focus();
  await page.keyboard.press('Enter');
  // The link has gone, so the new title has the focus
  await expect(page.getByRole('heading', { level: 1, name: 'Keyboard deal' })).toBeFocused();
  await page.getByRole('group', { name: 'Stage' }).getByRole('button', { name: 'Won' }).focus();
  await page.keyboard.press('Space');
  await expect(page.getByText('Moved to Won')).toBeVisible();
});

test('nothing moves when the computer is set to reduce motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.getByRole('application').first()).toBeVisible();
  await page.getByRole('button', { name: 'Add deal' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});
