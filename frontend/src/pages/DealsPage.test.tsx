import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';
import { today } from '../lib/format';
import { contact, deal, fakeBackend, openApp, organization } from '../test-app';

const LATE = deal(1, 'Late one', {
  close_date: '2027-03-09',
  late: true,
  value_cents: 1_250_050,
  stage: 'proposal',
  probability: 42,
});
const UNDATED = deal(2, 'Undated');
const WON = deal(3, 'Won one', { stage: 'won', probability: 100, close_date: '2027-01-05' });
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }));
const field = (name: string) => screen.getByRole('textbox', { name });
const stage = () => screen.getByRole('combobox', { name: 'Stage' });
const date = () => screen.getByLabelText(/^(Expected close|Close date)$/, { selector: 'input' });

async function openDeals() {
  const backend = fakeBackend({
    deals: [UNDATED, LATE, WON],
    organizations: [organization(1, 'Acme')],
    contacts: [contact(1, 'Ada', { organization_id: 1, organization_name: 'Acme' }), contact(2, 'Grace')],
  });
  openApp('/deals');
  await screen.findByText('Late one');
  return backend;
}

test('soonest to close comes first, undated last, and late deals say so', async () => {
  await openDeals();
  const rows = screen.getAllByRole('row').slice(1);
  expect(rows.map((row) => within(row).getAllByRole('cell')[0].textContent)).toEqual([
    'Won one',
    'Late one',
    'Undated',
  ]);
  expect(screen.getAllByText('Late')).toHaveLength(1);
  expect(within(rows[1]).getByText('Late')).toBeVisible();
  expect(rows[1]).toHaveTextContent('$12,500.50');
  expect(rows[1]).toHaveTextContent('Mar 9, 2027');
});

test('stages sort in pipeline order and are searched by name', async () => {
  await openDeals();
  await press('Stage');
  await waitFor(() =>
    expect(
      screen
        .getAllByRole('row')
        .slice(1)
        .map((row) => within(row).getAllByRole('cell')[3].textContent),
    ).toEqual(['New', 'Proposal', 'Won']),
  );
  await userEvent.type(screen.getByRole('searchbox'), 'propos');
  await waitFor(() => expect(screen.getAllByRole('row')).toHaveLength(2));
});

test('adding a deal sends its value in cents, and its links', async () => {
  const backend = await openDeals();
  await press('Add deal');
  await waitFor(() => expect(screen.getByRole('textbox', { name: 'Name' })).toHaveFocus());
  await userEvent.keyboard('Refit');
  await userEvent.type(field('Value'), '12,500.5');
  await userEvent.type(screen.getByRole('combobox', { name: 'Organization' }), 'ac');
  await userEvent.click(await screen.findByRole('option', { name: 'Acme' }));
  await userEvent.click(screen.getByRole('combobox', { name: 'Main contact' }));
  expect(await screen.findByText('At Acme')).toBeVisible();
  expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['AdaAcme', 'Grace']);
  await userEvent.click(screen.getByRole('option', { name: /Ada/ }));
  await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Add deal' }));
  await screen.findByText('Added Refit');
  expect(backend.changes[0].body).toEqual({
    name: 'Refit',
    value_cents: 1_250_050,
    organization_id: 1,
    contact_id: 1,
    stage: 'new',
    probability: 5,
    close_date: null,
  });
});

test("a main contact that isn't in the list is explained, and nothing is saved", async () => {
  const backend = await openDeals();
  await press('Add deal');
  await waitFor(() => expect(screen.getByRole('textbox', { name: 'Name' })).toHaveFocus());
  await userEvent.keyboard('Refit');
  await userEvent.type(field('Value'), '1');
  await userEvent.type(screen.getByRole('combobox', { name: 'Main contact' }), 'Nobody{Enter}');
  expect(await screen.findByText('Choose a contact from the list, or clear this field.')).toBeVisible();
  expect(screen.getByRole('combobox', { name: 'Main contact' })).toHaveValue('Nobody');
  expect(backend.changes).toEqual([]);
});

test('wrong amounts and probabilities are explained beside their fields', async () => {
  const backend = await openDeals();
  await press('Edit Late one');
  expect(field('Value')).toHaveValue('12,500.50');
  for (const [typed, message] of [
    ['', 'Value is required.'],
    ['1,5', 'Enter an amount like 12,500 or 99.95.'],
    ['1000000000', 'Value can be up to $999,999,999.99.'],
  ]) {
    await userEvent.clear(field('Value'));
    if (typed) await userEvent.type(field('Value'), typed);
    await press('Save changes');
    await waitFor(() => expect(field('Value')).toHaveAccessibleDescription(message));
  }
  await userEvent.clear(field('Probability'));
  await userEvent.type(field('Probability'), '101');
  await press('Save changes');
  await waitFor(() =>
    expect(field('Probability')).toHaveAccessibleDescription('Probability must be a whole number from 0 to 100.'),
  );
  expect(backend.changes).toEqual([]);
});

test('changing only the name leaves the stage fields alone', async () => {
  const backend = await openDeals();
  await press('Edit Late one');
  await userEvent.type(field('Name'), '!{Enter}');
  await screen.findByText('Saved Late one!');
  expect(backend.changes[0].body).toEqual({ name: 'Late one!' });
});

test('winning fills in today and 100%, which cannot be typed over', async () => {
  const backend = await openDeals();
  await press('Edit Late one');
  await userEvent.selectOptions(stage(), 'won');
  expect(field('Probability')).toHaveValue('100');
  expect(field('Probability')).toHaveAttribute('readonly');
  expect(date()).toHaveValue(today());
  await press('Save changes');
  await screen.findByText('Saved Late one');
  expect(backend.changes[0].body).toEqual({ stage: 'won', probability: 100, close_date: today() });
});

test('reopening clears the date', async () => {
  const backend = await openDeals();
  await press('Edit Won one');
  await userEvent.selectOptions(stage(), 'negotiation');
  expect(date()).toHaveValue('');
  await press('Save changes');
  await screen.findByText('Saved Won one');
  expect(backend.changes[0].body).toEqual({ stage: 'negotiation', probability: 60, close_date: null });
});

test('a probability typed the same as before still counts when the stage changes', async () => {
  const backend = await openDeals();
  await press('Edit Late one');
  await userEvent.selectOptions(stage(), 'negotiation');
  expect(field('Probability')).toHaveValue('60');
  await userEvent.clear(field('Probability'));
  await userEvent.type(field('Probability'), '42');
  await press('Save changes');
  await screen.findByText('Saved Late one');
  expect(backend.changes[0].body).toEqual({ stage: 'negotiation', probability: 42, close_date: '2027-03-09' });
});

test('a half-typed date is not saved as no date', async () => {
  const backend = await openDeals();
  await press('Edit Late one');
  const input = date();
  fireEvent.change(input, { target: { value: '' } });
  Object.defineProperty(input, 'validity', { value: { badInput: true } });
  await press('Save changes');
  await waitFor(() => expect(date()).toHaveAccessibleDescription('Enter a real date.'));
  expect(backend.changes).toEqual([]);
});
