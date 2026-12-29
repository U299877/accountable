import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';
import { fakeBackend, openApp, organization } from '../test-app';

const ACME = organization(1, 'Acme', {
  industry: 'Tools',
  website: 'https://acme.example.com',
  open_value_cents: 1_250_000,
});
const ZED = organization(2, 'Zed');
const dialog = (name: string) => screen.findByRole('dialog', { name });
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }));
const field = (name: string) => screen.getByRole('textbox', { name });

test('with no records, it says how to add the first one', async () => {
  fakeBackend({});
  openApp('/organizations');
  expect(await screen.findByText('No organizations yet')).toBeVisible();
  await press('Add your first organization');
  expect(await dialog('Add organization')).toBeVisible();
});

test('it says when the list cannot be loaded, and can try again', async () => {
  const backend = fakeBackend({ organizations: [ACME] });
  const working = fetch;
  globalThis.fetch = async () => new Response('', { status: 500 });
  openApp('/organizations');
  expect(await screen.findByText(/can't be reached/)).toBeVisible();
  globalThis.fetch = working;
  await press('Try again');
  expect(await screen.findByText('Acme')).toBeVisible();
  expect(backend.changes).toEqual([]);
});

test('adding: the name has the focus, Enter saves, and the list shows it', async () => {
  const backend = fakeBackend({ organizations: [ACME] });
  openApp('/organizations');
  await screen.findByText('Acme');
  await press('Add organization');
  await dialog('Add organization');
  await waitFor(() => expect(field('Name')).toHaveFocus());
  await userEvent.keyboard('  Brand New {Enter}');
  expect(await screen.findByText('Added Brand New')).toBeVisible();
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(await screen.findByRole('cell', { name: 'Brand New' })).toBeVisible();
  // Only what was typed is sent, without the spaces around it
  expect(backend.changes).toEqual([{ method: 'POST', path: '/api/organizations', body: { name: 'Brand New' } }]);
});

test('editing: only the changed field is sent, and it can be cleared', async () => {
  const backend = fakeBackend({ organizations: [ACME] });
  openApp('/organizations');
  await screen.findByText('Acme');
  await press('Edit Acme');
  expect(field('Website')).toHaveValue('https://acme.example.com');
  await userEvent.clear(field('Industry'));
  await press('Save changes');
  expect(await screen.findByText('Saved Acme')).toBeVisible();
  expect(backend.changes).toEqual([{ method: 'PATCH', path: '/api/organizations/1', body: { industry: '' } }]);
});

test('saving without a change closes the form and sends nothing', async () => {
  const backend = fakeBackend({ organizations: [ACME] });
  openApp('/organizations');
  await screen.findByText('Acme');
  await press('Edit Acme');
  await press('Save changes');
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(backend.changes).toEqual([]);
});

test('errors appear beside their fields, and what was typed is kept', async () => {
  const backend = fakeBackend({});
  backend.fail = () =>
    Response.json({ message: 'Enter a website like example.com.', field: 'website' }, { status: 422 });
  openApp('/organizations');
  await screen.findByText('No organizations yet');
  await press('Add organization');
  await userEvent.type(field('Website'), 'odd.example{Enter}');
  expect(await screen.findByText('Name is required.')).toBeVisible();
  expect(field('Name')).toHaveFocus();
  expect(field('Name')).toHaveAccessibleDescription('Name is required.');
  expect(backend.changes).toEqual([]);

  await userEvent.type(field('Name'), 'Acme{Enter}');
  expect(await screen.findByText('Enter a website like example.com.')).toBeVisible();
  expect(field('Website')).toHaveFocus();
  expect(field('Website')).toHaveValue('odd.example');
  expect(field('Name')).toHaveValue('Acme');
});

test('text that is too long is caught before saving', async () => {
  fakeBackend({});
  openApp('/organizations');
  await screen.findByText('No organizations yet');
  await press('Add organization');
  await userEvent.click(field('Name'));
  await userEvent.paste('x'.repeat(201));
  await userEvent.keyboard('{Enter}');
  expect(await screen.findByText('Name can be up to 200 characters.')).toBeVisible();
});

test('a failed save keeps the form open and says why, and saving again works', async () => {
  const backend = fakeBackend({});
  backend.fail = () => Promise.reject(new TypeError('Failed to fetch'));
  openApp('/organizations');
  await screen.findByText('No organizations yet');
  await press('Add organization');
  await waitFor(() => expect(screen.getByRole('textbox', { name: 'Name' })).toHaveFocus());
  await userEvent.keyboard('Acme{Enter}');
  expect(await screen.findByRole('alert')).toHaveTextContent("Accountable can't be reached.");
  expect(field('Name')).toHaveValue('Acme');
  backend.fail = null;
  await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Add organization' }));
  expect(await screen.findByText('Added Acme')).toBeVisible();
});

test('pressing Enter twice saves once', async () => {
  const backend = fakeBackend({});
  openApp('/organizations');
  await screen.findByText('No organizations yet');
  await press('Add organization');
  await waitFor(() => expect(screen.getByRole('textbox', { name: 'Name' })).toHaveFocus());
  await userEvent.keyboard('Once{Enter}{Enter}');
  await screen.findByText('Added Once');
  expect(backend.changes).toHaveLength(1);
});

test('Escape closes an unchanged form, and asks before losing changes', async () => {
  fakeBackend({ organizations: [ACME] });
  openApp('/organizations');
  await screen.findByText('Acme');
  await press('Edit Acme');
  await userEvent.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

  await press('Edit Acme');
  await userEvent.type(field('Name'), ' Ltd');
  await userEvent.keyboard('{Escape}');
  const question = await screen.findByRole('alertdialog', { name: 'Discard your changes?' });
  expect(within(question).getByRole('button', { name: 'Keep editing' })).toHaveFocus();
  await press('Keep editing');
  expect(field('Name')).toHaveValue('Acme Ltd');

  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  await userEvent.click(await screen.findByRole('button', { name: 'Discard changes' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(screen.getByRole('cell', { name: 'Acme' })).toBeVisible();
});

test('going back asks before losing changes too', async () => {
  fakeBackend({ organizations: [ACME] });
  const router = openApp('/organizations');
  await screen.findByText('Acme');
  await press('Edit Acme');
  await userEvent.type(field('Name'), ' Ltd');
  await router.navigate(-1);
  await userEvent.click(await screen.findByRole('button', { name: 'Keep editing' }));
  expect(router.state.location.pathname).toBe('/organizations');
  expect(field('Name')).toHaveValue('Acme Ltd');
  await router.navigate(-1);
  await userEvent.click(await screen.findByRole('button', { name: 'Discard changes' }));
  await waitFor(() => expect(router.state.location.pathname).toBe('/'));
});

test('deleting says what will be kept, and starts on the safe choice', async () => {
  const backend = fakeBackend({ organizations: [ACME, ZED] }, { contacts: 3, deals: 2 });
  openApp('/organizations');
  await screen.findByText('Acme');
  await press('Delete Acme');
  const question = await screen.findByRole('alertdialog', { name: 'Delete Acme?' });
  expect(
    await within(question).findByText(/Its 3 contacts and 2 deals will be kept, with no organization\./),
  ).toBeVisible();
  expect(within(question).getByRole('button', { name: 'Cancel' })).toHaveFocus();
  await userEvent.keyboard('{Enter}');
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  expect(backend.changes).toEqual([]);

  await press('Delete Acme');
  await waitFor(() => expect(screen.getByRole('button', { name: 'Delete organization' })).toBeEnabled());
  await press('Delete organization');
  expect(await screen.findByText('Deleted Acme')).toBeVisible();
  await waitFor(() => expect(screen.queryByRole('cell', { name: 'Acme' })).toBeNull());
  expect(screen.getByRole('cell', { name: 'Zed' })).toBeVisible();
});

test('a failed delete says why and keeps the record', async () => {
  const backend = fakeBackend({ organizations: [ACME] });
  openApp('/organizations');
  await screen.findByText('Acme');
  await press('Delete Acme');
  await waitFor(() => expect(screen.getByRole('button', { name: 'Delete organization' })).toBeEnabled());
  backend.fail = () => Response.json({ message: 'It went wrong.', field: null }, { status: 500 });
  await press('Delete organization');
  expect(await screen.findByRole('alert')).toHaveTextContent('It went wrong.');
  await press('Cancel');
  expect(screen.getByText('Acme')).toBeVisible();
});
