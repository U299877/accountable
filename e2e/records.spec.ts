import type { Page } from '@playwright/test';
import { readAfterRestart, reset } from './commands';
import { expect, test } from './test';

test.beforeAll(() => reset('seed'));

const title = (page: Page) => page.getByRole('heading', { level: 1 });

test('names open pages, and links lead between an organization, its contact and its deal', async ({ page }) => {
  await page.goto('/organizations');
  await page.getByRole('link', { name: 'Granite Peak Builders' }).click();
  await expect(title(page)).toHaveText('Granite Peak Builders');
  await expect(page).toHaveTitle('Granite Peak Builders | Accountable');
  await expect(page.getByRole('region', { name: 'Contacts' }).getByRole('listitem')).toHaveCount(3);
  await page.getByRole('link', { name: 'Dana Whitlock' }).click();
  await expect(title(page)).toHaveText('Dana Whitlock');
  await page.reload();
  await page.getByRole('region', { name: 'Deals' }).getByRole('link', { name: 'Site safety kit' }).click();
  await expect(title(page)).toHaveText('Site safety kit');
  await page.getByRole('region', { name: 'Details' }).getByRole('link', { name: 'Granite Peak Builders' }).click();
  await expect(title(page)).toHaveText('Granite Peak Builders');
  await page.goBack();
  await expect(title(page)).toHaveText('Site safety kit');
});

test('log, edit, mark done and delete activities on a contact and a deal', async ({ page }) => {
  for (const [section, name] of [
    ['contacts', 'Louise Tran'],
    ['deals', 'Classroom tablets'],
  ]) {
    await page.goto(`/${section}?search=${encodeURIComponent(name)}`);
    await page.getByRole('link', { name }).click();
    const timeline = page.getByRole('region', { name: 'Timeline' });
    await expect(timeline.getByRole('listitem').first()).toBeVisible();

    await timeline.getByRole('button', { name: 'Log activity' }).click();
    await expect(page.getByRole('dialog').locator(':focus')).toBeVisible();
    await page.keyboard.type(`<img src=x onerror=alert(1)> about ${name}`);
    await page.getByLabel('Follow up on').fill('2020-01-02');
    await page.getByRole('dialog').getByRole('button', { name: 'Log activity' }).click();
    const newest = timeline.getByRole('listitem').first();
    await expect(newest).toContainText(`<img src=x onerror=alert(1)> about ${name}`);
    await expect(newest).toContainText('Today');
    await expect(newest).toContainText('Overdue');

    await newest.getByRole('checkbox').check();
    await expect(newest).toContainText('Done');
    await page.reload();
    await expect(newest.getByRole('checkbox')).toBeChecked();

    await newest.getByRole('button', { name: /^Edit/ }).click();
    await page.getByRole('textbox', { name: 'Description' }).fill(`Edited ${name}`);
    await page.getByRole('combobox', { name: 'Type' }).selectOption('Email');
    // Before everything else that happened, so it moves to the end
    await page.getByLabel('When it happened').fill('2001-02-03T09:05');
    await page.getByRole('button', { name: 'Save changes' }).click();
    const oldest = timeline.getByRole('listitem').last();
    await expect(oldest).toContainText(`Edited ${name}`);
    await expect(oldest).toContainText('Feb 3, 2001, 9:05 AM');
    await expect(oldest).toContainText('Email');

    await oldest.getByRole('button', { name: /^Delete/ }).click();
    await page.getByRole('button', { name: 'Delete email' }).click();
    await expect(timeline.getByText(`Edited ${name}`)).toHaveCount(0);
  }
});

test("a change of stage appears in the deal's timeline and its contact's", async ({ page }) => {
  await page.goto('/deals?search=Classroom');
  await page.getByRole('link', { name: 'Classroom tablets' }).click();
  await page.getByRole('group', { name: 'Stage' }).getByRole('button', { name: 'Negotiation' }).click();
  const newest = page.getByRole('region', { name: 'Timeline' }).getByRole('listitem').first();
  await expect(newest).toContainText('Moved from New to Negotiation');
  await expect(newest.getByRole('button')).toHaveCount(0);
  await expect(page.getByText('60%')).toBeVisible();
  const id = Number(page.url().split('/').at(-1));
  expect((await readAfterRestart(`/deals/${id}/timeline`))[0].description).toBe('Moved from New to Negotiation');

  await page.getByRole('link', { name: 'Louise Tran' }).click();
  await expect(newest).toContainText('Moved from New to Negotiation');
  await newest.getByRole('link', { name: 'Classroom tablets' }).click();
  await expect(title(page)).toHaveText('Classroom tablets');
});

test('editing and deleting from a page, and adding to an organization', async ({ page }) => {
  await page.goto('/organizations?search=Kestrel');
  await page.getByRole('link', { name: 'Kestrel Insurance' }).click();
  await page.getByRole('button', { name: 'Add contact' }).click();
  await expect(page.getByRole('combobox', { name: 'Organization' })).toHaveValue('Kestrel Insurance');
  await page.getByRole('textbox', { name: 'Name' }).fill('New Person');
  await page.keyboard.press('Enter');
  await page.getByRole('link', { name: 'New Person' }).click();
  await page.getByRole('button', { name: 'Edit' }).click();
  await page.getByRole('textbox', { name: 'Name' }).fill('Renamed Person');
  await page.keyboard.press('Enter');
  await expect(title(page)).toHaveText('Renamed Person');
  await expect(page.getByText('Nothing logged yet')).toBeVisible();
  await page.getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('button', { name: 'Delete contact' }).click();
  await expect(page).toHaveURL(/\/contacts$/);
  await expect(page.getByRole('status')).toHaveText('60 contacts');
});

test('a record that does not exist leads back to its section', async ({ page, consoleErrors }) => {
  await page.goto('/deals/999999');
  await expect(title(page)).toHaveText('Deal not found');
  await page.getByRole('link', { name: 'Go to deals' }).click();
  await expect(title(page)).toHaveText('Deals');
  // The browser itself logs the 404
  expect(consoleErrors.splice(0).every((error) => error.includes('404'))).toBe(true);
});
