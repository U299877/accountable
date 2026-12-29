import { expect, test } from 'vitest';
import examples from '../../../test-data/board-figures.json';
import { findMove } from '../components/PipelineBoard';
import { deal } from '../test-app';
import { type Board, figures, type Move, moveCard, openDeals } from './board';
import { today } from './format';
import { STAGES, type Stage } from './stages';

const NOTHING = { count: 0, value_cents: 0, expected_cents: 0 };

/** A board with the cards named, such as { new: 'ABC' }. A card's ID is its letter's code. */
const id = (name: string) => name.charCodeAt(0);
const boardOf = (names: Partial<Record<Stage, string>>): Board => ({
  closed_days: 90,
  columns: STAGES.map((stage) => ({
    stage,
    deals: [...(names[stage] ?? '')].map((name) =>
      deal(id(name), name, { stage, value_cents: 10_000, probability: 42, close_date: '2027-05-01' }),
    ),
  })),
});
const names = (board: Board) =>
  Object.fromEntries(
    board.columns
      .filter((column) => column.deals.length)
      .map((column) => [column.stage, column.deals.map((card) => card.name).join('')]),
  );
const card = (board: Board, name: string) =>
  board.columns.flatMap((column) => column.deals).find((other) => other.name === name)!;

test.each(examples.examples)("the figures match the backend's: $name", ({ deals, columns, open }) => {
  const board = STAGES.map((stage) => ({
    stage,
    deals: deals.filter((each) => each.stage === stage).map((each, index) => deal(index, '', each as object)),
  }));
  expect(figures(openDeals(board))).toEqual(open);
  for (const column of board)
    expect(figures(column.deals)).toEqual((columns as Record<string, object>)[column.stage] ?? NOTHING);
});

test.each([
  ['A', 'new', 'C', { new: 'BAC', won: 'X' }],
  ['C', 'new', 'A', { new: 'CAB', won: 'X' }],
  ['A', 'new', null, { new: 'BCA', won: 'X' }],
  ['B', 'won', 'X', { new: 'AC', won: 'BX' }],
  ['B', 'won', null, { new: 'AC', won: 'XB' }],
  ['B', 'lost', null, { new: 'AC', lost: 'B', won: 'X' }],
  // The card it was dropped above has gone
  ['B', 'won', '?', { new: 'AC', won: 'XB' }],
] as const)('moving %s to %s above %s', (name, stage, above, expected) => {
  const board = boardOf({ new: 'ABC', won: 'X' });
  expect(names(moveCard(board, { id: id(name), stage, before_id: above && id(above) }))).toEqual(expected);
  // The board it started from is not changed
  expect(names(board)).toEqual({ new: 'ABC', won: 'X' });
});

test('a moved card takes what comes with its stage, and the figures follow', () => {
  const move = (board: Board, stage: Stage) => moveCard(board, { id: id('A'), stage, before_id: null });
  const start = boardOf({ new: 'AB' });
  start.columns[0].deals[0].late = true;

  expect(card(moveCard(start, { id: id('A'), stage: 'new', before_id: null }), 'A')).toMatchObject({
    probability: 42,
    late: true,
  });
  const proposal = move(start, 'proposal');
  expect(card(proposal, 'A')).toMatchObject({
    probability: 35,
    expected_cents: 3_500,
    close_date: '2027-05-01',
    late: true,
  });
  expect(figures(openDeals(proposal.columns))).toEqual({ count: 2, value_cents: 20_000, expected_cents: 7_700 });
  const won = move(proposal, 'won');
  expect(card(won, 'A')).toMatchObject({ probability: 100, close_date: today(), late: false });
  expect(figures(openDeals(won.columns)).count).toBe(1);
  expect(card(move(won, 'negotiation'), 'A')).toMatchObject({ probability: 60, close_date: null });
  expect(moveCard(start, { id: 999, stage: 'won', before_id: null })).toBe(start);
});

test.each<[string, Record<string, number[]>, Move | null]>([
  ['back where it started', { new: [1, 2, 3], won: [] }, null],
  ['above another', { new: [2, 1, 3], won: [] }, { id: 1, stage: 'new', before_id: 3 }],
  ['at the end', { new: [2, 3, 1], won: [] }, { id: 1, stage: 'new', before_id: null }],
  ['into an empty column', { new: [2, 3], won: [1] }, { id: 1, stage: 'won', before_id: null }],
])('a card dropped %s', (_name, after, move) => {
  expect(findMove({ new: [1, 2, 3], won: [] }, after, 1)).toEqual(move);
});
