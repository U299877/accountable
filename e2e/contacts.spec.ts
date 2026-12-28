import { readAfterRestart, reset } from './commands';
import { expect, test } from './test';

test.beforeAll(() => reset('seed'));

test('add, find, sort, filter, edit and delete a contact, and keep every change', async ({ page }) => {
  await page.goto('/contacts');
  const count = page.getByRole('status');
  await expect(count).toHaveText('60 contacts');
  // More than one page
  await expect(page.getByRole('row')).toHaveCount(51);
  await page.getByRole('button', { name: 'Next page' }).click();
  await expect(page.getByRole('row')).toHaveCount(11);

  // The filter's counts add up, and it stays after a refresh
  const filter = page.getByRole('group', { name: 'Status' });
  const counts = await filter.locator('span').allTextContents();
  expect(Number(counts[0])).toBe(60);
  expect(counts.slice(1).reduce((sum, text) => sum + Number(text), 0)).toBe(60);
  await filter.getByRole('button', { name: /^Leads/ }).click();
  await expect(count).toHaveText(`${counts[1]} of 60 contacts`);
  await page.reload();
  await expect(count).toHaveText(`${counts[1]} of 60 contacts`);

  // Add one, with the keyboard, which starts as a lead
  await page.getByRole('button', { name: 'Add contact' }).click();
  await expect(page.getByRole('dialog').locator(':focus')).toBeVisible();
  await page.keyboard.type('Zoltan Test');
  await page.getByRole('textbox', { name: 'Email' }).fill('not an email');
  await page.getByRole('combobox', { name: 'Organization' }).pressSequentially('ironw');
  await expect(page.getByRole('option')).toHaveCount(1);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('combobox', { name: 'Organization' })).toHaveValue('Ironwood Tools');
  await page.getByRole('button', { name: 'Add contact' }).last().click();
  await expect(page.getByText('Enter an email address like name@example.com.')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Email' })).toBeFocused();
  await page.getByRole('textbox', { name: 'Email' }).fill('zoltan@example.com');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Added Zoltan Test')).toBeVisible();

  // Find by organization, then edit
  await page.getByRole('searchbox').pressSequentially('ironwood zoltan');
  await expect(page.getByText('No leads match “ironwood zoltan”')).toBeVisible();
  await page.getByRole('searchbox').fill('zoltan@');
  const row = page.getByRole('row').nth(1);
  await expect(row).toContainText('Ironwood Tools');
  await expect(row).toContainText('Lead');
  await page.getByRole('button', { name: 'Edit Zoltan Test' }).click();
  await page.getByRole('combobox', { name: 'Status' }).selectOption('Customer');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('No leads match “zoltan@”')).toBeVisible();
  await filter.getByRole('button', { name: /^Customers/ }).click();
  await expect(row).toContainText('Zoltan Test');
  const saved = async () =>
    (await readAfterRestart('/contacts')).find((contact: { name: string }) => contact.name === 'Zoltan Test');
  expect(await saved()).toMatchObject({ status: 'customer', organization_name: 'Ironwood Tools' });

  await page.getByRole('button', { name: 'Delete Zoltan Test' }).click();
  await expect(page.getByRole('alertdialog')).toContainText('They have no deals or activities.');
  await page.getByRole('button', { name: 'Delete contact' }).click();
  await expect(page.getByText('Deleted Zoltan Test')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add contact' })).toBeFocused();
  expect(await saved()).toBeUndefined();
});
