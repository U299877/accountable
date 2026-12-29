import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { expect, test } from 'vitest';
import { type Column, DataTable } from './DataTable';

interface Row {
  id: number;
  name: string;
  city: string | null;
  size: number;
  rank?: string;
}
const COLUMNS: Column<Row>[] = [
  { id: 'name', heading: 'Name', width: '40%', searched: true, value: (row) => row.name },
  { id: 'city', heading: 'City', width: '30%', searched: true, value: (row) => row.city },
  { id: 'size', heading: 'Size', width: '30%', numeric: true, value: (row) => row.size },
];
const ROWS: Row[] = [
  // The first one is blank, which must not stop the column from being searched
  { id: 1, name: 'Unit 10', city: null, size: 9 },
  { id: 2, name: 'unit 2', city: 'Oslo', size: 100 },
  { id: 3, name: 'Émile', city: 'bergen', size: 20 },
  { id: 4, name: 'Zed', city: null, size: 0 },
];

function open(rows = ROWS, address = '/') {
  const nothing = () => {};
  const table = (
    <DataTable
      rows={rows}
      columns={COLUMNS}
      firstSort="name"
      one="place"
      many="places"
      onEdit={nothing}
      onDelete={nothing}
    />
  );
  const router = createMemoryRouter([{ path: '/', element: table }], { initialEntries: [address] });
  render(<RouterProvider router={router} />);
  return router;
}
const names = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0].textContent);
const sortBy = (heading: string) => userEvent.click(screen.getByRole('button', { name: heading }));
const searchBox = () => screen.getByRole('searchbox', { name: 'Search places' });

test('starts in order of name, ignoring case and accents, with numbers in counting order', () => {
  open();
  expect(names()).toEqual(['Émile', 'unit 2', 'Unit 10', 'Zed']);
  expect(screen.getByRole('columnheader', { name: 'Name' })).toHaveAttribute('aria-sort', 'ascending');
});

test('a heading sorts and then reverses, with blanks last both ways', async () => {
  open();
  await sortBy('City');
  expect(names()?.slice(0, 2)).toEqual(['Émile', 'unit 2']);
  await sortBy('City');
  expect(names()?.slice(0, 2)).toEqual(['unit 2', 'Émile']);
  expect(screen.getByRole('columnheader', { name: 'City' })).toHaveAttribute('aria-sort', 'descending');
  await sortBy('City');
  expect(names()?.slice(0, 2)).toEqual(['Émile', 'unit 2']);
});

test('numbers sort by size, and zero is not blank', async () => {
  open();
  await sortBy('Size');
  expect(names()).toEqual(['Zed', 'Unit 10', 'Émile', 'unit 2']);
});

test('search matches part of any searched column while typing, ignoring case', async () => {
  const router = open();
  await userEvent.type(searchBox(), ' OSL ');
  expect(searchBox()).toHaveValue(' OSL ');
  await waitFor(() => expect(names()).toEqual(['unit 2']));
  expect(screen.getByRole('status')).toHaveTextContent('1 of 4 places');
  expect(router.state.location.search).toContain('search=');

  await userEvent.clear(searchBox());
  await waitFor(() => expect(names()).toHaveLength(4));
  expect(router.state.location.search).toBe('');
});

test('columns that are not searched do not match', async () => {
  open();
  await userEvent.type(searchBox(), '100');
  expect(await screen.findByText('No places match “100”')).toBeVisible();
});

test('a search with no matches offers to clear it', async () => {
  open(ROWS, '/?search=nowhere');
  expect(searchBox()).toHaveValue('nowhere');
  await userEvent.click(screen.getByRole('button', { name: 'Clear search' }));
  await waitFor(() => expect(names()).toHaveLength(4));
  expect(searchBox()).toHaveValue('');
});

const MANY = Array.from({ length: 101 }, (_, index) => ({ id: index + 1, name: `P${index + 1}`, city: null, size: 1 }));

test('shows 50 rows a page, and a search starts from the first page', async () => {
  const router = open(MANY);
  expect(names()).toHaveLength(50);
  expect(screen.getByRole('status')).toHaveTextContent('101 places');
  expect(screen.getByRole('button', { name: 'Previous page' })).toBeDisabled();

  await userEvent.click(screen.getByRole('button', { name: 'Next page' }));
  await userEvent.click(screen.getByRole('button', { name: 'Next page' }));
  await waitFor(() => expect(names()).toEqual(['P101']));
  expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled();
  expect(router.state.location.search).toBe('?page=3');

  await userEvent.type(searchBox(), 'P1');
  await waitFor(() => expect(names()?.[0]).toBe('P1'));
});

test('a page past the end goes to the last page', async () => {
  const router = open(MANY, '/?page=99');
  await waitFor(() => expect(names()).toEqual(['P101']));
  expect(router.state.location.search).toBe('?page=3');
});

const RANKS = ['low', 'high'];
const ranked = [...ROWS.slice(0, 3).map((row, index) => ({ ...row, rank: RANKS[index % 2] }))];
function openRanked(address = '/') {
  const nothing = () => {};
  const columns: Column<Row>[] = [
    ...COLUMNS,
    { id: 'rank', heading: 'Rank', value: (row) => row.rank!, order: (row) => RANKS.indexOf(row.rank!) },
  ];
  const filter = {
    name: 'rank',
    label: 'Rank',
    value: (row: Row) => row.rank!,
    options: [
      { value: 'low', label: 'Low', noun: 'low places' },
      { value: 'high', label: 'High', noun: 'high places' },
      { value: 'none', label: 'None', noun: 'places with no rank' },
    ],
  };
  const element = (
    <DataTable
      rows={ranked}
      columns={columns}
      firstSort="name"
      filter={filter}
      one="place"
      many="places"
      onEdit={nothing}
      onDelete={nothing}
    />
  );
  const router = createMemoryRouter([{ path: '/', element }], { initialEntries: [address] });
  render(<RouterProvider router={router} />);
  return router;
}

test('a column can have an order of its own', async () => {
  openRanked();
  await sortBy('Rank');
  await waitFor(() => expect(names()).toEqual(['Unit 10', 'Émile', 'unit 2']));
});

test('a filter shows its counts, narrows the rows and the search, and is in the address', async () => {
  const router = openRanked();
  const filters = within(screen.getByRole('group', { name: 'Rank' }));
  expect(filters.getAllByRole('button').map((button) => button.textContent)).toEqual([
    'All 3',
    'Low 2',
    'High 1',
    'None 0',
  ]);
  await userEvent.click(filters.getByRole('button', { name: 'Low 2' }));
  await waitFor(() => expect(names()).toEqual(['Émile', 'Unit 10']));
  expect(filters.getByRole('button', { name: 'Low 2' })).toHaveAttribute('aria-pressed', 'true');
  expect(router.state.location.search).toBe('?rank=low');
  expect(screen.getByRole('status')).toHaveTextContent('2 of 3 places');

  await userEvent.type(searchBox(), 'unit 2');
  expect(await screen.findByText('No low places match “unit 2”')).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Clear search' }));
  await waitFor(() => expect(names()).toEqual(['Émile', 'Unit 10']));
});

test('a filter with nothing in it says so, and an unknown one is ignored', async () => {
  openRanked('/?rank=none');
  expect(screen.getByText('No places with no rank yet')).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Show all places' }));
  await waitFor(() => expect(names()).toHaveLength(3));
  cleanup();
  openRanked('/?rank=secret');
  expect(names()).toHaveLength(3);
});

test('going back brings back the search, even one that was typed', async () => {
  const router = open();
  await userEvent.type(searchBox(), 'zed');
  await waitFor(() => expect(names()).toEqual(['Zed']));
  await sortBy('Size');
  await userEvent.clear(searchBox());
  await waitFor(() => expect(names()).toHaveLength(4));
  await router.navigate(-1);
  await waitFor(() => expect(searchBox()).toHaveValue('zed'));
  expect(names()).toEqual(['Zed']);
});

test('going back brings back the last sort', async () => {
  const router = open();
  await sortBy('Size');
  await waitFor(() => expect(names()?.[0]).toBe('Zed'));
  await router.navigate(-1);
  await waitFor(() => expect(names()?.[0]).toBe('Émile'));
});
