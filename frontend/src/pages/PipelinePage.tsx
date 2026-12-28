import { CircleAlert, SquareKanban } from 'lucide-react';
import { useState } from 'react';
import { useMoveCard, usePipeline } from '../api/pipeline';
import { DealForm } from '../components/DealForm';
import { Notice } from '../components/Notice';
import { Page, Panel } from '../components/Page';
import { PipelineBoard } from '../components/PipelineBoard';
import { Button } from '../components/ui/Button';
import { figures, openDeals } from '../lib/board';
import { countOf, formatTotal } from '../lib/format';
import type { Stage } from '../lib/stages';

export function PipelinePage() {
  const { data: board, error, refetch } = usePipeline();
  const moveCard = useMoveCard();
  const [adding, setAdding] = useState<Stage | null>(null);
  const open = figures(openDeals(board?.columns ?? []));
  const empty = board?.columns.every((column) => column.deals.length === 0);

  return (
    <Page
      title="Pipeline"
      action={
        <div className="flex items-center gap-8">
          {board && !empty && (
            <dl className="flex gap-8">
              <Total name={`Open value, ${countOf(open.count, 'deal')}`} cents={open.value_cents} />
              <Total name="Expected revenue" cents={open.expected_cents} />
            </dl>
          )}
          <Button onClick={() => setAdding('new')}>Add deal</Button>
        </div>
      }
    >
      {board && !empty ? (
        <PipelineBoard board={board} onMove={moveCard} onAdd={setAdding} />
      ) : (
        <Panel>
          {board ? (
            <Notice
              icon={SquareKanban}
              title="No deals on the board yet"
              text="Add a sale you're working on, then drag it from stage to stage until it's won."
            >
              <Button onClick={() => setAdding('new')}>Add your first deal</Button>
            </Notice>
          ) : error ? (
            <Notice icon={CircleAlert} title="Your pipeline can't be shown" text={error.message}>
              <Button onClick={() => void refetch()}>Try again</Button>
            </Notice>
          ) : (
            <p className="py-16 text-center text-quiet">Loading the pipeline</p>
          )}
        </Panel>
      )}
      {adding && <DealForm stage={adding} onClose={() => setAdding(null)} />}
    </Page>
  );
}

const Total = ({ name, cents }: { name: string; cents: number }) => (
  <div className="flex flex-col-reverse">
    <dt className="text-[13.5px] text-quiet">{name}</dt>
    <dd className="font-mono text-xl leading-tight font-medium tracking-tight tabular-nums">{formatTotal(cents)}</dd>
  </div>
);
