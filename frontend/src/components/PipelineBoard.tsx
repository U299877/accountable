import { CollisionPriority } from '@dnd-kit/abstract';
import {
  Accessibility,
  type Draggable,
  KeyboardSensor,
  PointerActivationConstraints,
  PointerSensor,
} from '@dnd-kit/dom';
import { isSortable } from '@dnd-kit/dom/sortable';
import { move } from '@dnd-kit/helpers';
import { DragDropProvider, useDroppable } from '@dnd-kit/react';
import { useSortable } from '@dnd-kit/react/sortable';
import { GripVertical, Plus } from 'lucide-react';
import { memo, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import type { Deal } from '../api/deals';
import { type Board, type Column, figures, type Move } from '../lib/board';
import { formatDate, formatMoney, formatTotal } from '../lib/format';
import { isClosed, STAGE_NAMES, type Stage } from '../lib/stages';
import { LateLabel } from './Label';
import { STAGE_BARS } from './stageColors';
import { IconButton } from './ui/Button';

/** How many cards a column draws at first, and adds each time you scroll near the last one. */
const BATCH = 15;

/** The IDs of the cards in each column, from the top. */
type Order = Record<string, number[]>;

const orderOf = (columns: Column[]): Order =>
  Object.fromEntries(columns.map((column) => [column.stage, column.deals.map((deal) => deal.id)]));

/** What a drag did, or null if the card ended where it started. */
export function findMove(before: Order, after: Order, id: number): Move | null {
  const stage = Object.keys(after).find((name) => after[name].includes(id));
  if (!stage || after[stage].join() === before[stage].join()) return null;
  return { id, stage: stage as Stage, before_id: after[stage][after[stage].indexOf(id) + 1] ?? null };
}

const SENSORS = [
  PointerSensor.configure({
    // A drag can start anywhere on the card, once it's clear that it isn't a click
    activatorElements: (source) => [source.element, source.handle],
    activationConstraints: [new PointerActivationConstraints.Distance({ value: 6 })],
    preventActivation: () => false,
  }),
  KeyboardSensor,
];

/** Where a card is during a drag, for screen readers. */
const place = (source: Draggable): string =>
  isSortable(source) ? `${STAGE_NAMES[source.group as Stage]}, place ${source.index + 1}` : 'the board';

type Spoken = { operation: { source: Draggable | null } };

const SPOKEN = Accessibility.configure({
  screenReaderInstructions: {
    draggable:
      'Press Space to pick up this deal, then the arrow keys to move it. Press Space again to drop it, or Escape to put it back.',
  },
  announcements: {
    dragstart: ({ operation: { source } }: Spoken) =>
      source ? `Picked up ${source.data.name} from ${place(source)}.` : undefined,
    dragover: ({ operation: { source } }: Spoken) =>
      source ? `${source.data.name} is over ${place(source)}.` : undefined,
    dragend: ({ operation: { source }, canceled }: Spoken & { canceled: boolean }) => {
      if (!source) return undefined;
      return canceled ? `${source.data.name} was put back.` : `Dropped ${source.data.name} in ${place(source)}.`;
    },
  },
});

interface Props {
  board: Board;
  onMove: (move: Move) => void;
  onAdd: (stage: Stage) => void;
}

/** Deals as cards, in a column for each stage, to drag or move with the keyboard (P1 to P5). */
export function PipelineBoard({ board, onMove, onAdd }: Props) {
  const saved = orderOf(board.columns);
  // Where the cards are during a drag. The figures don't change until the card is dropped.
  const [dragged, setDragged] = useState<Order | null>(null);
  const latest = useRef<Order | null>(null);
  const [draggedId, setDraggedId] = useState<number | null>(null);
  const order = dragged ?? saved;
  const cards = new Map(board.columns.flatMap((column) => column.deals.map((deal) => [deal.id, deal])));
  const most = Math.max(1, ...board.columns.map((column) => figures(column.deals).value_cents));

  function show(next: Order | null) {
    latest.current = next;
    setDragged(next);
  }

  return (
    <DragDropProvider
      sensors={SENSORS}
      plugins={(defaults) => [...defaults.filter((plugin) => plugin !== Accessibility), SPOKEN]}
      onDragStart={({ operation }) => {
        setDraggedId(Number(operation.source?.id));
        show(saved);
      }}
      onDragOver={(event) => show(move(latest.current ?? saved, event))}
      onDragEnd={({ operation, canceled }) => {
        const change = !canceled && latest.current && findMove(saved, latest.current, Number(operation.source?.id));
        if (change) onMove(change);
        setDraggedId(null);
        show(null);
      }}
    >
      <div className="-mx-1 overflow-x-auto px-1 pb-1">
        <div className="grid h-[calc(100vh-126px)] min-h-[480px] min-w-[1010px] grid-cols-6 gap-2.5">
          {board.columns.map((column) => (
            <BoardColumn
              key={column.stage}
              column={column}
              share={figures(column.deals).value_cents / most}
              closedDays={board.closed_days}
              deals={order[column.stage].flatMap((id) => cards.get(id) ?? [])}
              draggedId={draggedId}
              onAdd={() => onAdd(column.stage)}
            />
          ))}
        </div>
      </div>
    </DragDropProvider>
  );
}

interface ColumnProps {
  /** The column as it's saved, for the figures. */
  column: Column;
  /** Its value compared with the largest column's, from 0 to 1. */
  share: number;
  closedDays: number;
  /** The cards to show in it now, which can include one being dragged. */
  deals: Deal[];
  draggedId: number | null;
  onAdd: () => void;
}

function BoardColumn({ column, share, closedDays, deals, draggedId, onAdd }: ColumnProps) {
  const { stage } = column;
  const name = STAGE_NAMES[stage];
  const { count, value_cents, expected_cents } = figures(column.deals);
  const { ref, isDropTarget } = useDroppable({
    id: stage,
    type: 'column',
    accept: 'card',
    // A card in the column is a better place to aim for than the column itself
    collisionPriority: CollisionPriority.Low,
  });
  // The card being dragged is always drawn, or the drag would end
  const [batches, setBatches] = useState(1);
  const drawn = Math.max(batches * BATCH, deals.findIndex((deal) => deal.id === draggedId) + 1);
  const over = isDropTarget || deals.length > column.deals.length;

  return (
    <section
      aria-label={name}
      className={`flex min-h-0 min-w-0 flex-col rounded-2xl bg-white px-2.5 pt-3.5 pb-2.5 ${over ? 'outline-2 -outline-offset-2 outline-cerulean-dark' : ''}`}
    >
      <div className="px-1 pb-3">
        <div className="flex items-center justify-between gap-1">
          <h2 className="font-semibold whitespace-nowrap">
            {name} <span className="figures font-normal text-quiet">{count}</span>{' '}
            {isClosed(stage) && (
              <span className="text-[12px] font-normal tracking-tight text-quiet">last {closedDays} days</span>
            )}
          </h2>
          <IconButton label={`Add a deal to ${name}`} onClick={onAdd} className="-mr-1 size-7">
            <Plus size={17} aria-hidden />
          </IconButton>
        </div>
        <div aria-hidden className={`mt-1.5 mb-2 h-2.5 overflow-hidden rounded-sm ${STAGE_BARS[stage].behind}`}>
          <div
            className={`h-full rounded-sm motion-safe:transition-[width] ${STAGE_BARS[stage].bar}`}
            style={{ width: `${share * 100}%` }}
          />
        </div>
        <dl className="grid grid-cols-[auto_auto] justify-between text-[13px]">
          <dt className="text-quiet">Value</dt>
          <dd className="figures text-right text-[13px] font-medium">{formatTotal(value_cents)}</dd>
          <dt className="text-quiet">Expected</dt>
          <dd className="figures text-right text-[13px] font-medium">{formatTotal(expected_cents)}</dd>
        </dl>
      </div>
      <ul ref={ref} className="thin-scroll flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
        {deals.slice(0, drawn).map((deal, index) => (
          <Card key={deal.id} deal={deal} index={index} stage={stage} />
        ))}
        {drawn < deals.length && <DrawMore key={drawn} onNear={() => setBatches((number) => number + 1)} />}
        {deals.length === 0 && <li className="px-1 py-6 text-center text-sm text-quiet">No deals</li>}
      </ul>
    </section>
  );
}

/** Below the last card drawn. Drawing hundreds at once would make the board slow (S5). */
function DrawMore({ onNear }: { onNear: () => void }) {
  const mark = useRef<HTMLLIElement>(null);
  useEffect(() => {
    // Well before it's in sight, so that nobody sees the end
    const watcher = new IntersectionObserver(([seen]) => seen.isIntersecting && onNear(), {
      root: mark.current!.parentElement,
      rootMargin: '1000px 0px',
    });
    watcher.observe(mark.current!);
    return () => watcher.disconnect();
  });
  return <li ref={mark} aria-hidden className="h-px shrink-0" />;
}

/** Remembered, so that during a drag only the cards that change are drawn again. */
const Card = memo(function Card({ deal, index, stage }: { deal: Deal; index: number; stage: Stage }) {
  const { ref, handleRef, isDragSource } = useSortable({
    id: deal.id,
    index,
    group: stage,
    type: 'card',
    accept: 'card',
    data: { name: deal.name },
  });
  const when = deal.close_date
    ? `${isClosed(deal.stage) ? 'Closed' : 'Closes'} ${formatDate(deal.close_date)}`
    : 'No close date';

  return (
    <li
      ref={ref}
      className={`board-card group relative shrink-0 cursor-grab rounded-xl bg-page px-3 py-2.5 ${isDragSource ? 'shadow-[0_8px_24px_rgb(7_59_76/0.25)]' : ''}`}
    >
      <div className="flex">
        {/* The link covers the card, so a click anywhere opens the deal */}
        <Link
          to={`/deals/${deal.id}`}
          draggable={false}
          className="line-clamp-3 min-w-0 text-[14.5px] leading-[1.3] font-semibold wrap-anywhere after:absolute after:inset-0 after:cursor-grab after:rounded-xl focus-visible:outline-none focus-visible:after:outline-[2.5px] focus-visible:after:outline-cerulean-dark"
        >
          {deal.name}
        </Link>
        <button
          ref={handleRef}
          type="button"
          aria-label={`Move ${deal.name}`}
          className="absolute top-1.5 right-1 z-1 cursor-grab rounded-md bg-page p-0.5 text-quiet opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
        >
          <GripVertical size={16} aria-hidden />
        </button>
      </div>
      {deal.organization_name && <p className="truncate text-[13px] text-quiet">{deal.organization_name}</p>}
      <p className="figures mt-2 flex flex-wrap items-baseline justify-between gap-x-2">
        <span>{formatMoney(deal.value_cents)}</span>
        <span className="text-[13px] text-quiet">{deal.probability}%</span>
      </p>
      <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[12.5px] text-quiet">
        {deal.late && <LateLabel />}
        {when}
      </p>
    </li>
  );
});
