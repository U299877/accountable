import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { openApp } from './test-app';

function open(path: string, answer: () => Promise<Response>) {
  vi.stubGlobal('fetch', vi.fn(answer));
  openApp(path);
}
const healthy = async () => Response.json([]);

test('the sidebar lists the five sections and marks the current one', async () => {
  open('/contacts', healthy);
  const links = within(screen.getByRole('navigation', { name: 'Sections' })).getAllByRole('link');

  expect(links.map((link) => link.textContent)).toEqual([
    'Dashboard',
    'Organizations',
    'Contacts',
    'Deals',
    'Pipeline',
  ]);
  expect(links.filter((link) => link.getAttribute('aria-current')).map((link) => link.textContent)).toEqual([
    'Contacts',
  ]);

  await userEvent.click(links[3]);
  expect(screen.getByRole('heading', { level: 1, name: 'Deals' })).toBeVisible();
  expect(links.filter((link) => link.getAttribute('aria-current')).map((link) => link.textContent)).toEqual(['Deals']);
});

test('an unknown address shows a page that leads back', () => {
  open('/nothing-here', healthy);
  expect(screen.getByRole('heading', { name: 'Page not found' })).toBeVisible();
  expect(screen.getByRole('link', { name: 'Go to the dashboard' })).toHaveAttribute('href', '/');
});
