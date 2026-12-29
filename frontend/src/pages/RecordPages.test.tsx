import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';
import { typedMoment } from '../lib/format';
import { contact, deal, entry, fakeBackend, openApp, organization } from '../test-app';

const ACME = organization(1, 'Acme', {
  website: 'https://acme.example.com',
  notes: '<b>Bold</b>',
  open_value_cents: 5_000_000,
});
const REFIT = deal(7, 'Refit', {
  organization_id: 1,
  organization_name: 'Acme',
  contact_id: 1,
  contact_name: 'Ada',
  late: true,
  close_date: '2027-03-09',
});
const ADA = contact(1, 'Ada', {
  organization_id: 1,
  organization_name: 'Acme',
  email: 'ada?cc=x@example.com',
  phone: '(206) 555-0100',
});
const press = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }));
const heading = (name: string) => screen.findByRole('heading', { level: 1, name });
const panel = (name: string) => within(screen.getByRole('region', { name }));

test("an organization's page shows its details and links to its contacts and deals", async () => {
  fakeBackend({
    organizations: [{ ...ACME, contacts: [ADA], deals: [REFIT], won_value_cents: 1_234_550 } as typeof ACME],
  });
  openApp('/organizations/1');
  await heading('Acme');
  expect(screen.getByText('$50,000')).toBeVisible();
  expect(screen.getByText('$12,346')).toBeVisible();
  // Typed text is never taken for HTML
  expect(screen.getByText('<b>Bold</b>')).toBeVisible();
  expect(screen.getByRole('link', { name: 'acme.example.com' })).toHaveAttribute('href', 'https://acme.example.com');
  expect(panel('Contacts').getByRole('link', { name: 'Ada' })).toHaveAttribute('href', '/contacts/1');
  expect(panel('Contacts').getByText('Lead')).toBeVisible();
  expect(panel('Deals').getByRole('link', { name: 'Refit' })).toHaveAttribute('href', '/deals/7');
  expect(panel('Deals').getByText('Late')).toBeVisible();
});

test('contacts and deals added from an organization start with it filled in', async () => {
  const backend = fakeBackend({ organizations: [ACME] });
  openApp('/organizations/1');
  await heading('Acme');
  expect(screen.getByText('No contacts here yet.')).toBeVisible();
  await press('Add contact');
  await waitFor(() => expect(screen.getByRole('combobox', { name: 'Organization' })).toHaveValue('Acme'));
  await userEvent.type(screen.getByRole('textbox', { name: 'Name' }), 'Mary{Enter}');
  await screen.findByText('Added Mary');
  expect(backend.changes[0].body).toEqual({ name: 'Mary', status: 'lead', organization_id: 1 });

  await press('Add deal');
  await userEvent.type(screen.getByRole('textbox', { name: 'Name' }), 'Desk');
  await userEvent.type(screen.getByRole('textbox', { name: 'Value' }), '5');
  await press('Clear organization');
  await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Add deal' }));
  await screen.findByText('Added Desk');
  expect(backend.changes[1].body).toMatchObject({ name: 'Desk', organization_id: null });
});

test("a contact's page shows how to reach them, and their timeline says which deal", async () => {
  const activities = [
    entry(3, 'Moved from New to Proposal', { type: 'stage_change', contact_id: null, deal_id: 7, deal_name: 'Refit' }),
    entry(2, 'Line one\nline two <i>x</i>', { type: 'call' }),
  ];
  fakeBackend({ contacts: [{ ...ADA, deals: [REFIT] } as typeof ADA], activities });
  openApp('/contacts/1');
  await heading('Ada');
  // Nothing in the address can add to the email
  expect(screen.getByRole('link', { name: 'ada?cc=x@example.com' })).toHaveAttribute(
    'href',
    'mailto:ada%3Fcc%3Dx@example.com',
  );
  expect(screen.getByRole('link', { name: '(206) 555-0100' })).toHaveAttribute('href', 'tel:2065550100');
  expect(panel('Details').getByRole('link', { name: 'Acme' })).toHaveAttribute('href', '/organizations/1');
  await screen.findByText('Moved from New to Proposal');
  const [moved, call] = panel('Timeline').getAllByRole('listitem');
  expect(within(moved).getByRole('link', { name: 'Refit' })).toHaveAttribute('href', '/deals/7');
  expect(within(moved).queryByRole('button')).toBeNull();
  expect(call).toHaveTextContent('line two <i>x</i>');
  expect(within(call).queryByRole('link')).toBeNull();
  expect(within(call).getAllByRole('button')).toHaveLength(2);
});

test("a deal's stage can be changed from its page", async () => {
  const backend = fakeBackend({ deals: [REFIT] });
  openApp('/deals/7');
  await heading('Refit');
  expect(screen.getByText('Late')).toBeVisible();
  const stages = within(screen.getByRole('group', { name: 'Stage' }));
  expect(stages.getByRole('button', { name: 'New' })).toHaveAttribute('aria-pressed', 'true');
  await userEvent.click(stages.getByRole('button', { name: 'New' }));
  expect(backend.changes).toEqual([]);
  await userEvent.click(stages.getByRole('button', { name: 'Won' }));
  await screen.findByText('Moved to Won');
  expect(backend.changes[0]).toEqual({ method: 'PATCH', path: '/api/deals/7', body: { stage: 'won' } });
  await waitFor(() => expect(stages.getByRole('button', { name: 'Won' })).toHaveAttribute('aria-pressed', 'true'));

  backend.fail = () => Response.json({ message: 'It went wrong.', field: null }, { status: 500 });
  await userEvent.click(stages.getByRole('button', { name: 'Lost' }));
  expect(await screen.findByText('It went wrong.')).toBeVisible();
  expect(stages.getByRole('button', { name: 'Won' })).toHaveAttribute('aria-pressed', 'true');
});

test.each([
  ['/contacts/99', 'Contact not found', 'Go to contacts', '/contacts'],
  ['/deals/abc', 'Deal not found', 'Go to deals', '/deals'],
  ['/organizations/0', 'Organization not found', 'Go to organizations', '/organizations'],
])('%s is not found, and leads to its section', async (address, title, link, to) => {
  fakeBackend({});
  openApp(address);
  await heading(title);
  expect(screen.getByRole('link', { name: link })).toHaveAttribute('href', to);
});

test('deleting from a page returns to the table, and going back skips the page', async () => {
  const backend = fakeBackend({ contacts: [ADA, contact(2, 'Grace')] });
  const router = openApp('/contacts/1');
  await heading('Ada');
  await press('Delete');
  await waitFor(() => expect(screen.getByRole('button', { name: 'Delete contact' })).toBeEnabled());
  await press('Delete contact');
  await heading('Contacts');
  expect(await screen.findByText('Grace')).toBeVisible();
  expect(backend.changes).toHaveLength(1);
  await router.navigate(-1);
  await waitFor(() => expect(router.state.location.pathname).toBe('/'));
});

test('logging an activity: only what is needed is sent, and it happens now', async () => {
  const backend = fakeBackend({ deals: [REFIT] });
  openApp('/deals/7');
  await heading('Refit');
  await userEvent.click(await screen.findByRole('button', { name: 'Log your first activity' }));
  expect(screen.getByRole('textbox', { name: 'Description' })).toHaveFocus();
  expect(screen.queryByRole('checkbox')).toBeNull();
  await userEvent.keyboard('Rang{Enter}them');
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Type' }), 'call');
  await userEvent.type(screen.getByLabelText('Follow up on'), '2030-05-01');
  await userEvent.click(screen.getByRole('textbox', { name: 'Description' }));
  await userEvent.keyboard('{Control>}{Enter}{/Control}');
  await screen.findByText('Logged the call');
  expect(backend.changes[0]).toEqual({
    method: 'POST',
    path: '/api/activities',
    body: { deal_id: 7, type: 'call', description: 'Rang\nthem', follow_up_date: '2030-05-01' },
  });
});

test('an activity needs a description and cannot be in the future', async () => {
  const backend = fakeBackend({ contacts: [ADA] });
  openApp('/contacts/1');
  await heading('Ada');
  await press('Log activity');
  const when = screen.getByLabelText('When it happened');
  await userEvent.clear(when);
  await userEvent.type(when, typedMoment(new Date(Date.now() + 86_400_000)));
  await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Log activity' }));
  expect(await screen.findByText('Description is required.')).toBeVisible();
  expect(when).toHaveAccessibleDescription("An activity can't have happened in the future.");
  expect(backend.changes).toEqual([]);
});

const FOLLOW_UP = entry(5, 'Send prices', { follow_up_date: '2027-03-09', follow_up_state: 'overdue' });

test('a follow-up shows its state, and one click marks it done or not done', async () => {
  const backend = fakeBackend({ contacts: [ADA], activities: [FOLLOW_UP] });
  openApp('/contacts/1');
  const box = await screen.findByRole('checkbox', { name: /Send prices/ });
  expect(screen.getByText('Overdue')).toBeVisible();
  expect(screen.getByText(/Follow up on Mar 9, 2027/)).toBeVisible();
  await userEvent.click(box);
  await waitFor(() => expect(box).toBeChecked());
  expect(backend.changes[0]).toEqual({ method: 'PATCH', path: '/api/activities/5', body: { done: true } });

  await waitFor(() => expect(screen.getByRole('checkbox', { name: /Send prices/ })).toBeChecked());
  backend.fail = () => Response.json({ message: 'It went wrong.', field: null }, { status: 500 });
  await userEvent.click(box);
  expect(await screen.findByText('It went wrong.')).toBeVisible();
  await waitFor(() => expect(box).toBeChecked());
});

test('taking away the follow-up date takes away done as well', async () => {
  const backend = fakeBackend({
    contacts: [ADA],
    activities: [{ ...FOLLOW_UP, done: true, follow_up_state: 'done' } as typeof FOLLOW_UP],
  });
  openApp('/contacts/1');
  await userEvent.click(await screen.findByRole('button', { name: 'Edit Send prices' }));
  expect(screen.getByRole('checkbox', { name: 'Follow-up is done' })).toBeChecked();
  await userEvent.clear(screen.getByLabelText('Follow up on'));
  await waitFor(() => expect(screen.queryByRole('checkbox', { name: 'Follow-up is done' })).toBeNull());
  await press('Save changes');
  await screen.findByText('Saved the activity');
  expect(backend.changes[0].body).toEqual({ follow_up_date: null, done: false });
});

test('deleting an activity asks first', async () => {
  const backend = fakeBackend({ contacts: [ADA], activities: [FOLLOW_UP] });
  openApp('/contacts/1');
  await userEvent.click(await screen.findByRole('button', { name: 'Delete Send prices' }));
  const question = await screen.findByRole('alertdialog', { name: 'Delete this note?' });
  expect(question).toHaveTextContent('“Send prices” and its follow-up will be deleted.');
  expect(within(question).getByRole('button', { name: 'Cancel' })).toHaveFocus();
  await press('Delete note');
  await screen.findByText('Deleted the note');
  expect(backend.changes[0]).toMatchObject({ method: 'DELETE', path: '/api/activities/5' });
  expect(await screen.findByText('Nothing logged yet')).toBeVisible();
});
