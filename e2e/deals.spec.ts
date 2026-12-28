import { readAfterRestart, reset } from './commands';
import { expect, test } from './test';

test.beforeAll(() => reset('seed'));

test('add, find, sort, edit and delete a deal, and keep every change', async ({ page }) => {
  await page.goto('/deals');
  const count = page.getByRole('status');
  await expect(count).toHaveText('70 deals');

  // Late deals say so
  await page.goto('/deals?search=Showroom+lighting');
  await expect(page.getByRole('row').nth(1)).toContainText('Late');

  await page.goto('/deals');
  await page.getByRole('button', { name: 'Add deal' }).click();
  await expect(page.getByRole('dialog').locator(':focus')).toBeVisible();
  await page.keyboard.type('Test refit');
  await page.getByRole('textbox', { name: 'Value' }).fill('12,500.50');
  await page.getByRole('combobox', { name: 'Organization' }).pressSequentially('harbor');
  await page.keyboard.press('Enter');
  await page.getByRole('combobox', { name: 'Main contact' }).click();
  await expect(page.getByText('At Harbor Freightways')).toBeVisible();
  await expect(page.getByText('Everyone else')).toBeAttached();
  await page.getByRole('option', { name: /Tyrone Vance/ }).click();
  await page.getByLabel('Expected close').fill('2030-03-14');
  await page.getByRole('button', { name: 'Add deal' }).last().click();
  await expect(page.getByText('Added Test refit')).toBeVisible();

  await page.getByRole('searchbox').pressSequentially('test refit');
  const row = page.getByRole('row').nth(1);
  for (const text of ['Harbor Freightways', 'Tyrone Vance', 'New', '$12,500.50', '5%', 'Mar 14, 2030']) {
    await expect(row).toContainText(text);
  }
  await expect(row).not.toContainText('Late');

  // Win it by form
  await page.getByRole('button', { name: 'Edit Test refit' }).click();
  await page.getByRole('combobox', { name: 'Stage' }).selectOption('Won');
  await expect(page.getByRole('textbox', { name: 'Probability' })).toHaveValue('100');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(row).toContainText('Won');
  await expect(row).toContainText('100%');
  await expect(row).not.toContainText('2030');
  const read = async (kind: string, name: string) =>
    (await readAfterRestart(kind)).find((record: { name: string }) => record.name === name);
  expect(await read('/deals', 'Test refit')).toMatchObject({ stage: 'won', probability: 100, value_cents: 1_250_050 });
  // Winning made its contact a customer, and the Contacts screen knows
  await page.getByRole('link', { name: 'Contacts' }).click();
  // By name, because the last page's box can still be there for a moment
  await page.getByRole('searchbox', { name: 'Search contacts' }).fill('Tyrone');
  await expect(page.getByRole('row').nth(1)).toContainText('Customer');

  // Going back brings back the search
  await page.goBack();
  await expect(page.getByRole('searchbox')).toHaveValue('test refit');
  await page.getByRole('button', { name: 'Delete Test refit' }).click();
  await expect(page.getByRole('alertdialog')).toContainText('Its stage history will be deleted.');
  await page.getByRole('button', { name: 'Delete deal' }).click();
  await expect(page.getByText('No deals match “test refit”')).toBeVisible();
  await page.getByRole('button', { name: 'Clear search' }).click();
  await expect(count).toHaveText('70 deals');
});

test('a date that is only half typed is refused, not lost', async ({ page }) => {
  await page.goto('/deals?search=Regional+rollout');
  await page.getByRole('button', { name: 'Edit Regional rollout' }).click();
  await page.getByLabel('Expected close').focus();
  await page.keyboard.press('Backspace');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Enter a real date.')).toBeVisible();
});

test('starting empty shows how to add the first contact and deal', async ({ page }) => {
  reset('seed:empty');
  await page.goto('/contacts');
  await expect(page.getByText('No contacts yet')).toBeVisible();
  await page.goto('/deals');
  await page.getByRole('button', { name: 'Add your first deal' }).click();
  await expect(page.getByRole('dialog').locator(':focus')).toBeVisible();
  await page.keyboard.type('First');
  await page.getByRole('combobox', { name: 'Organization' }).click();
  await expect(page.getByText('No matches')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('textbox', { name: 'Value' }).fill('0');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('row').nth(1)).toContainText('$0');
});
