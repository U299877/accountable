import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { Toaster } from 'sonner';
import { expect, test, vi } from 'vitest';
import { useMoveCard, usePipeline } from '../api/pipeline';
import { createQueryClient } from '../api/queryClient';
import { type Board, moveCard } from '../lib/board';
import { STAGES } from '../lib/stages';
import { deal, openApp } from '../test-app';

const BOARD: Board = {
  closed_days: 90,
  columns: STAGES.map((stage) => ({
    stage,
    deals: stage === 'new' ? [1, 2, 3].map((id) => deal(id, `D${id}`, { value_cents: 100_000 * id })) : [],
  })),
};
const names = (board?: Board) => board?.columns.map((column) => column.deals.map((each) => each.id).join('')).join('|');

/** A backend whose answers to moves wait until the test gives them. */
function slowBackend() {
  let board = BOARD;
  const waiting: ((works: boolean) => void)[] = [];
  const requests: string[] = [];
  vi.stubGlobal('fetch', async (path: string, options?: RequestInit) => {
    if (!path.endsWith('/pipeline') && !options?.method) return Response.json([]);
    if (!options?.method) {
      requests.push('read');
      return Response.json(board);
    }
    const id = Number(path.split('/')[3]);
    requests.push(`move ${id}`);
    const works = await new Promise<boolean>((resolve) => waiting.push(resolve));
    if (!works) return Response.json({ message: 'It went wrong.', field: null }, { status: 500 });
    board = moveCard(board, { id, ...JSON.parse(String(options.body)) });
    return Response.json({});
  });
  const answer = (works: boolean) => act(async () => waiting.shift()!(works));
  return { requests, answer };
}

async function openBoard() {
  const client = createQueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      {children}
      <Toaster />
    </QueryClientProvider>
  );
  const { result } = renderHook(() => ({ board: usePipeline().data, move: useMoveCard() }), { wrapper });
  await waitFor(() => expect(names(result.current.board)).toBe('123|||||'));
  return result;
}

test('a move shows at once, before it is saved', async () => {
  const { requests, answer } = slowBackend();
  const result = await openBoard();
  act(() => result.current.move({ id: 2, stage: 'won', before_id: null }));
  await waitFor(() => expect(names(result.current.board)).toBe('13||||2|'));
  await answer(true);
  await waitFor(() => expect(requests).toEqual(['read', 'move 2', 'read']));
  expect(names(result.current.board)).toBe('13||||2|');
});

test('a move that fails goes back, and says why', async () => {
  const { answer } = slowBackend();
  const result = await openBoard();
  act(() => result.current.move({ id: 2, stage: 'won', before_id: null }));
  await waitFor(() => expect(names(result.current.board)).toBe('13||||2|'));
  await answer(false);
  await waitFor(() => expect(names(result.current.board)).toBe('123|||||'));
  expect(await screen.findByText("The deal wasn't moved. It went wrong.")).toBeVisible();
});

test('quick moves are saved in order, and only the one that fails goes back', async () => {
  const { requests, answer } = slowBackend();
  const result = await openBoard();
  act(() => result.current.move({ id: 1, stage: 'won', before_id: null }));
  act(() => result.current.move({ id: 2, stage: 'won', before_id: 1 }));
  act(() => result.current.move({ id: 3, stage: 'lost', before_id: null }));
  await waitFor(() => expect(names(result.current.board)).toBe('||||21|3'));
  // One at a time
  expect(requests).toEqual(['read', 'move 1']);
  await answer(true);
  await waitFor(() => expect(requests.at(-1)).toBe('move 2'));
  expect(names(result.current.board)).toBe('||||21|3');
  await answer(false);
  await waitFor(() => expect(names(result.current.board)).toBe('2||||1|3'));
  await waitFor(() => expect(requests.at(-1)).toBe('move 3'));
  await answer(true);
  // Read again only once they're all done
  await waitFor(() => expect(requests).toEqual(['read', 'move 1', 'move 2', 'move 3', 'read']));
  expect(names(result.current.board)).toBe('2||||1|3');
});

test('the board shows its columns, cards and figures', async () => {
  slowBackend();
  openApp('/pipeline');
  const column = within(await screen.findByRole('region', { name: 'New' }));
  expect(column.getByRole('heading')).toHaveTextContent('New 3');
  expect(column.getByText('$6,000')).toBeVisible();
  expect(column.getByText('$300')).toBeVisible();
  expect(column.getByRole('link', { name: 'D2' })).toHaveAttribute('href', '/deals/2');
  expect(column.getByRole('button', { name: 'Move D2' })).toBeInTheDocument();
  expect(screen.getByText('Open value, 3 deals')).toBeVisible();
  expect(screen.getAllByText('last 90 days')).toHaveLength(2);
  await userEvent.click(
    within(screen.getByRole('region', { name: 'Proposal' })).getByRole('button', { name: 'Add a deal to Proposal' }),
  );
  expect(screen.getByRole('combobox', { name: 'Stage' })).toHaveValue('proposal');
  expect(screen.getByRole('textbox', { name: 'Probability' })).toHaveValue('35');
});

test('with no deals, it says how to add the first one', async () => {
  const empty = { ...BOARD, columns: STAGES.map((stage) => ({ stage, deals: [] })) };
  vi.stubGlobal('fetch', async (path: string) => Response.json(path.endsWith('/pipeline') ? empty : []));
  openApp('/pipeline');
  await userEvent.click(await screen.findByRole('button', { name: 'Add your first deal' }));
  expect(await screen.findByRole('dialog', { name: 'Add deal' })).toBeVisible();
});
