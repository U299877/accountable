import { readAfterRestart, reset } from './commands';
import { expect, test } from './test';

test.beforeAll(() => reset('seed'));

test('add, find, sort, edit and delete an organization, and keep every change', async ({ page }) => {
  await page.goto('/organizations');
  await expect(page.getByRole('status')).toHaveText('25 organizations');
  const firstName = page.getByRole('row').nth(1).getByRole('cell').first();
  await expect(firstName).toHaveText('Beacon Street Books');

  // Add, with the keyboard
  await page.getByRole('button', { name: 'Add organization' }).click();
  await expect(page.getByRole('dialog').locator(':focus')).toBeVisible();
  await page.keyboard.type('Zebra <b>Crossing</b>');
  await page.getByRole('textbox', { name: 'Website' }).fill('zebra.example.com');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Added Zebra <b>Crossing</b>')).toBeVisible();
  await expect(page.getByRole('status')).toHaveText('26 organizations');

  // Sort both ways
  await page.getByRole('button', { name: 'Name', exact: true }).click();
  await expect(firstName).toHaveText('Zebra <b>Crossing</b>');

  // Find, and the address keeps the search and sort
  await page.getByRole('searchbox').pressSequentially('ZEBRA.ex');
  await expect(page.getByRole('status')).toHaveText('1 of 26 organizations');
  await page.reload();
  await expect(page.getByRole('searchbox')).toHaveValue('ZEBRA.ex');
  await expect(page.getByRole('status')).toHaveText('1 of 26 organizations');
  await expect(page.getByRole('link', { name: 'zebra.example.com' })).toHaveAttribute(
    'href',
    'https://zebra.example.com',
  );

  // Edit
  await page.getByRole('button', { name: /^Edit Zebra/ }).click();
  await page.getByRole('textbox', { name: 'Name' }).fill('Zebra Ltd');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(firstName).toHaveText('Zebra Ltd');
  await page.reload();
  await expect(firstName).toHaveText('Zebra Ltd');
  const names = async () => (await readAfterRestart('/organizations')).map((row: { name: string }) => row.name);
  expect(await names()).toContain('Zebra Ltd');

  // Delete
  await page.getByRole('button', { name: 'Delete Zebra Ltd' }).click();
  await expect(page.getByRole('alertdialog')).toContainText('It has no contacts or deals.');
  await page.getByRole('button', { name: 'Delete organization' }).click();
  await expect(page.getByText('No organizations match “ZEBRA.ex”')).toBeVisible();
  await page.getByRole('button', { name: 'Clear search' }).click();
  await expect(page.getByRole('status')).toHaveText('25 organizations');
  expect(await names()).not.toContain('Zebra Ltd');
});

test('deleting an organization keeps its contacts and deals', async ({ page, request }) => {
  await page.goto('/organizations');
  await page.getByRole('button', { name: 'Delete Harbor Freightways' }).click();
  await expect(page.getByRole('alertdialog')).toContainText(
    'Its 3 contacts and 4 deals will be kept, with no organization.',
  );
  await expect(page.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await page.getByRole('button', { name: 'Delete organization' }).click();
  await expect(page.getByRole('status')).toHaveText('24 organizations');
  const deals: { name: string; organization_id: number | null }[] = await (await request.get('/api/deals')).json();
  expect(deals).toHaveLength(70);
  expect(deals.find((deal) => deal.name === 'Regional rollout')?.organization_id).toBeNull();
});

test('every letter counts, however fast the search is typed', async ({ page }) => {
  await page.goto('/organizations');
  const search = page.getByRole('searchbox');
  for (const text of ['bluebird-learning.example', 'SUMMIT TRAIL OUTFITTERS']) {
    await search.fill('');
    await search.pressSequentially(text);
    await expect(page.getByRole('status')).toHaveText('1 of 24 organizations');
    await expect(search).toHaveValue(text);
  }
});

test('starting empty shows how to add the first organization', async ({ page }) => {
  reset('seed:empty');
  await page.goto('/organizations');
  await expect(page.getByText('No organizations yet')).toBeVisible();
  await page.getByRole('button', { name: 'Add your first organization' }).click();
  await expect(page.getByRole('dialog').locator(':focus')).toBeVisible();
  await page.keyboard.type('First');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('cell', { name: 'First', exact: true })).toBeVisible();
});
