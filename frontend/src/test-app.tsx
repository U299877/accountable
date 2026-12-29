import { QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { vi } from 'vitest';
import type { Entry } from './api/activities';
import type { Contact } from './api/contacts';
import type { Deal } from './api/deals';
import type { Organization } from './api/organizations';
import { createQueryClient } from './api/queryClient';
import { routes } from './routes';

/** Opens the whole app at an address, for tests. */
export function openApp(path: string) {
  const queryClient = createQueryClient();
  queryClient.setDefaultOptions({ queries: { ...queryClient.getDefaultOptions().queries, retry: false } });
  const router = createMemoryRouter(routes, { initialEntries: ['/', path], initialIndex: 1 });
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}

export const organization = (id: number, name: string, values: Partial<Organization> = {}): Organization => ({
  id,
  name,
  website: null,
  industry: null,
  notes: null,
  contact_count: 0,
  open_deal_count: 0,
  open_value_cents: 0,
  ...values,
});

export const contact = (id: number, name: string, values: Partial<Contact> = {}): Contact => ({
  id,
  name,
  email: null,
  phone: null,
  job_title: null,
  organization_id: null,
  organization_name: null,
  status: 'lead',
  ...values,
});

export const deal = (id: number, name: string, values: Partial<Deal> = {}): Deal => ({
  id,
  name,
  organization_id: null,
  organization_name: null,
  contact_id: null,
  contact_name: null,
  stage: 'new',
  value_cents: 100_000,
  probability: 5,
  expected_cents: 5_000,
  close_date: null,
  late: false,
  ...values,
});

export const entry = (id: number, description: string, values: Partial<Entry> = {}): Entry => ({
  id,
  type: 'note',
  description,
  occurred_at: '2026-03-10T12:00:00Z',
  from_stage: null,
  to_stage: null,
  follow_up_date: null,
  done: false,
  follow_up_state: null,
  contact_id: 1,
  contact_name: 'Ada',
  deal_id: null,
  deal_name: null,
  ...values,
});

type Kind = 'organizations' | 'contacts' | 'deals' | 'activities';
type AnyRecord = { id: number };

/** Stands in for the backend. `fail` makes the next changes fail. */
export function fakeBackend(
  records: Partial<Record<Kind, AnyRecord[]>>,
  links: Record<string, number> = { contacts: 0, deals: 0, activities: 0 },
) {
  const backend = {
    changes: [] as { method: string; path: string; body: unknown }[],
    fail: null as (() => Response | Promise<Response>) | null,
  };
  vi.stubGlobal('fetch', async (path: string, options?: RequestInit) => {
    const [, , kind, idText, timeline] = path.split('/') as [string, string, Kind, string?, string?];
    const id = Number(idText);
    const list = records[kind] ?? [];
    const found = list.find((record) => record.id === id);
    if (!options?.method) {
      if (timeline) return Response.json(records.activities ?? []);
      if (!idText) return Response.json(list);
      return Response.json(
        found ? { contacts: [], deals: [], won_value_cents: 0, ...found, links } : { message: 'Gone', field: null },
        { status: found ? 200 : 404 },
      );
    }
    const body = options.body ? JSON.parse(String(options.body)) : undefined;
    backend.changes.push({ method: options.method, path, body });
    if (backend.fail) return backend.fail();
    if (options.method === 'DELETE') {
      records[kind] = list.filter((record) => record.id !== id);
      return new Response(null, { status: 204 });
    }
    const added = kind === 'activities' ? entry(999, '') : { id: 999 };
    const saved = { ...(found ?? added), ...body };
    records[kind] = [...list.filter((record) => record.id !== saved.id), saved];
    return Response.json({ ...saved, links });
  });
  return backend;
}
