import type { Deal } from '../api/deals';
import { today } from './format';
import { isClosed, type Stage, usualProbability } from './stages';

export interface Column {
  stage: Stage;
  deals: Deal[];
}

export interface Board {
  columns: Column[];
  /** Won and Lost show the deals closed in this many days. */
  closed_days: number;
}

/** A card dropped in a column, above another card or at the end. */
export interface Move {
  id: number;
  stage: Stage;
  before_id: number | null;
}

/**
 * The number of deals, their value and their expected revenue, in cents and not rounded. The
 * backend's version is `totals` in figures.py. Both are tested with test-data/board-figures.json.
 */
export function figures(deals: Pick<Deal, 'value_cents' | 'probability'>[]) {
  let value_cents = 0;
  // In hundredths of a cent, so that it's added up in whole numbers
  let expected = 0;
  for (const deal of deals) {
    value_cents += deal.value_cents;
    expected += deal.value_cents * deal.probability;
  }
  return { count: deals.length, value_cents, expected_cents: expected / 100 };
}

export const openDeals = (columns: Column[]) =>
  columns.filter((column) => !isClosed(column.stage)).flatMap((column) => column.deals);

/** The board after a move, as the backend will have it (D1 to D3), so it can show at once. */
export function moveCard(board: Board, { id, stage, before_id }: Move): Board {
  const from = board.columns.find((column) => column.deals.some((deal) => deal.id === id));
  const deal = from?.deals.find((other) => other.id === id);
  if (!from || !deal) return board;
  const moved = from.stage === stage ? deal : enterStage(deal, stage);
  return {
    ...board,
    columns: board.columns.map((column) => {
      const others = column.deals.filter((other) => other.id !== id);
      if (column.stage !== stage) return others.length === column.deals.length ? column : { ...column, deals: others };
      const index = others.findIndex((other) => other.id === before_id);
      return { ...column, deals: others.toSpliced(index === -1 ? others.length : index, 0, moved) };
    }),
  };
}

function enterStage(deal: Deal, stage: Stage): Deal {
  const reopened = isClosed(deal.stage) && !isClosed(stage);
  const probability = Number(usualProbability(stage));
  return {
    ...deal,
    stage,
    probability,
    expected_cents: (deal.value_cents * probability) / 100,
    close_date: isClosed(stage) ? today() : reopened ? null : deal.close_date,
    late: deal.late && !isClosed(stage),
  };
}
