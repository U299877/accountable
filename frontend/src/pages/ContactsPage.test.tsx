import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';
import { groupContacts } from '../components/pickers';
import { contact, fakeBackend, openApp, organization } from '../test-app';

const ACME = organization(1, 'Acme', { industry: 'Tools' });
const ZED = organization(2, 'Zed');
const ADA = contact(1, 'Ada', { organization_id: 1, organization_name: 'Acme', status: 'customer' });
const GRACE = contact(2, 'Grace');
const press = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }));
const picker = () => screen.getByRole('combobox', { name: 'Organization' });

test('the statuses have words, and sort in their own order', async () => {
  fakeBackend({ contacts: [ADA, GRACE, contact(3, 'Mary', { status: 'qualified' })] });
  openApp('/contacts?sort=status');
  await screen.findByText('Ada');
  const rows = screen.getAllByRole('row').slice(1);
  expect(rows.map((row) => within(row).getAllByRole('cell').at(-2)?.textContent)).toEqual([
    'Lead',
    'Qualified',
    'Customer',
  ]);
});

test('adding with a filter on starts at that status', async () => {
  const backend = fakeBackend({ contacts: [ADA, GRACE] });
  openApp('/contacts');
  await screen.findByText('Ada');
  await press('Customers 1');
  await waitFor(() => expect(screen.queryByText('Grace')).toBeNull());
  await press('Add contact');
  expect(screen.getByRole('combobox', { name: 'Status' })).toHaveValue('customer');
  await waitFor(() => expect(screen.getByRole('textbox', { name: 'Name' })).toHaveFocus());
  await userEvent.keyboard('Mary{Enter}');
  await screen.findByText('Added Mary');
  expect(backend.changes[0].body).toEqual({ name: 'Mary', status: 'customer', organization_id: null });
});

test('an organization is found by typing, chosen with Enter, and can be cleared', async () => {
  const backend = fakeBackend({ contacts: [ADA], organizations: [ACME, ZED] });
  openApp('/contacts');
  await screen.findByText('Ada');
  await press('Edit Ada');
  await waitFor(() => expect(picker()).toHaveValue('Acme'));
  await userEvent.clear(picker());
  await userEvent.type(picker(), 'ze');
  expect(await screen.findByRole('option', { name: 'Zed' })).toBeVisible();
  expect(screen.queryByRole('option', { name: /Acme/ })).toBeNull();
  await userEvent.keyboard('{Enter}');
  expect(picker()).toHaveValue('Zed');
  // Choosing one isn't saving the form
  expect(backend.changes).toEqual([]);
  await press('Save changes');
  await screen.findByText('Saved Ada');
  expect(backend.changes[0].body).toEqual({ organization_id: 2 });

  await press('Edit Ada');
  await press('Clear organization');
  expect(picker()).toHaveValue('');
  await press('Save changes');
  await waitFor(() => expect(backend.changes[1]?.body).toEqual({ organization_id: null }));
});

test('Escape closes the list of choices before the form', async () => {
  fakeBackend({ contacts: [ADA], organizations: [ACME, ZED] });
  openApp('/contacts');
  await screen.findByText('Ada');
  await press('Edit Ada');
  await userEvent.click(picker());
  await screen.findByRole('option', { name: 'Zed' });
  await userEvent.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('option', { name: 'Zed' })).toBeNull());
  expect(screen.getByRole('dialog', { name: 'Edit contact' })).toBeVisible();
  expect(picker()).toHaveValue('Acme');
});

const CHOOSE = 'Choose an organization from the list, or clear this field.';

/** Opens the form for Ada, who is at Acme, with the picker focused. */
async function editAda() {
  const backend = fakeBackend({ contacts: [ADA], organizations: [ACME, ZED] });
  openApp('/contacts');
  await screen.findByText('Ada');
  await press('Edit Ada');
  await waitFor(() => expect(picker()).toHaveValue('Acme'));
  picker().focus();
  return backend;
}

test.each([
  ['typed over the old one, then Enter', false, 'zzzz', '{Enter}'],
  ['typed after emptying it, then Enter', true, 'zzzz', '{Enter}'],
  ['half typed, then Tab', false, 'Ze', '{Tab}'],
])('text that is not a choice is kept and explained, and nothing is saved: %s', async (_how, empty, typed, key) => {
  const backend = await editAda();
  if (empty) await userEvent.clear(picker());
  await userEvent.type(picker(), typed, { initialSelectionStart: 0, initialSelectionEnd: 4 });
  await userEvent.keyboard(key);
  await press('Save changes');
  expect(await screen.findByText(CHOOSE)).toBeVisible();
  expect(picker()).toHaveValue(typed);
  expect(picker()).toHaveAccessibleDescription(CHOOSE);
  expect(backend.changes).toEqual([]);

  // Choosing one puts it right
  await userEvent.clear(picker());
  await userEvent.type(picker(), 'ze');
  await userEvent.click(await screen.findByRole('option', { name: 'Zed' }));
  expect(screen.queryByText(CHOOSE)).toBeNull();
  await press('Save changes');
  await waitFor(() => expect(backend.changes[0]?.body).toEqual({ organization_id: 2 }));
});

test('deleting all the text in a picker removes the link', async () => {
  const backend = await editAda();
  await userEvent.clear(picker());
  await userEvent.tab();
  await press('Save changes');
  await waitFor(() => expect(backend.changes[0]?.body).toEqual({ organization_id: null }));
});

test('Escape in a closed picker closes the form, and leaves the link alone', async () => {
  const backend = await editAda();
  await userEvent.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(backend.changes).toEqual([]);
});

test('deleting says what happens to deals and activities', async () => {
  fakeBackend({ contacts: [ADA] }, { deals: 2, activities: 5 });
  openApp('/contacts');
  await screen.findByText('Ada');
  await press('Delete Ada');
  expect(
    await screen.findByText(/Their 2 deals will be kept.*The 5 activities logged on them will be deleted\./),
  ).toBeVisible();
});

test("people at the deal's organization come first, and everyone can be chosen", () => {
  const labels = (organizationId: number | null) =>
    groupContacts([GRACE, ADA], organizationId).map((group) => [group.label, ...group.items.map((item) => item.label)]);
  expect(labels(1)).toEqual([
    ['At Acme', 'Ada'],
    ['Everyone else', 'Grace'],
  ]);
  expect(labels(null)).toEqual([['Contacts', 'Grace', 'Ada']]);
  expect(labels(2)).toEqual([['Contacts', 'Grace', 'Ada']]);
  expect(groupContacts([], 1)).toEqual([]);
});
