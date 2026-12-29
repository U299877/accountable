import { toast } from 'sonner';
import { type DealDetails, dealsApi } from '../api/deals';
import { DealForm } from '../components/DealForm';
import { Details, Figures } from '../components/Details';
import { LateLabel } from '../components/Label';
import { Panel } from '../components/Page';
import { RecordLink } from '../components/RecordLink';
import { RecordPage } from '../components/RecordPage';
import { Timeline } from '../components/Timeline';
import { dealDeleteMessage } from '../lib/deleteMessages';
import { formatDate, formatMoney, formatTotal } from '../lib/format';
import { isClosed, STAGE_NAMES, STAGES, type Stage } from '../lib/stages';

export function DealPage() {
  return (
    <RecordPage
      section={{ title: 'Deals', to: '/deals' }}
      one="deal"
      api={dealsApi}
      label={(deal) => deal.late && <LateLabel />}
      describeDelete={dealDeleteMessage}
      editForm={(deal, close) => <DealForm deal={deal} onClose={close} />}
    >
      {(deal) => (
        <div className="grid gap-4.5">
          <Panel>
            <Figures
              figures={[
                ['Value', formatMoney(deal.value_cents)],
                ['Expected revenue', formatTotal(deal.expected_cents)],
                ['Probability', `${deal.probability}%`],
                [
                  isClosed(deal.stage) ? 'Close date' : 'Expected close',
                  deal.close_date ? formatDate(deal.close_date) : 'Not set',
                ],
              ]}
            />
            <StageButtons deal={deal} />
          </Panel>
          <div className="grid grid-cols-[290px_minmax(0,1fr)] items-start gap-4.5 xl:grid-cols-[360px_minmax(0,1fr)]">
            <Panel title="Details">
              <Details
                fields={[
                  [
                    'Organization',
                    deal.organization_id && (
                      <RecordLink to={`/organizations/${deal.organization_id}`}>{deal.organization_name}</RecordLink>
                    ),
                  ],
                  [
                    'Main contact',
                    deal.contact_id && <RecordLink to={`/contacts/${deal.contact_id}`}>{deal.contact_name}</RecordLink>,
                  ],
                ]}
              />
            </Panel>
            <Timeline kind="deals" id={deal.id} />
          </div>
        </div>
      )}
    </RecordPage>
  );
}

const CURRENT: Record<Stage, string> = {
  new: 'aria-pressed:bg-green',
  qualified: 'aria-pressed:bg-marigold',
  proposal: 'aria-pressed:bg-coral',
  negotiation: 'aria-pressed:bg-cerulean-dark aria-pressed:text-white',
  won: 'aria-pressed:bg-midnight aria-pressed:text-white',
  lost: 'aria-pressed:bg-quiet aria-pressed:text-white',
};

/** The six stages in order, with the current one filled in. Another one moves the deal there. */
function StageButtons({ deal }: { deal: DealDetails }) {
  const save = dealsApi.useSave(deal.id);

  function moveTo(stage: Stage) {
    if (stage === deal.stage || save.isPending) return;
    save.mutate(
      { stage },
      { onSuccess: () => toast(`Moved to ${STAGE_NAMES[stage]}`), onError: (error) => toast(error.message) },
    );
  }

  return (
    <div role="group" aria-label="Stage" className="mt-5 grid grid-cols-6 gap-1.5">
      {STAGES.map((stage) => (
        <button
          key={stage}
          type="button"
          aria-pressed={stage === deal.stage}
          onClick={() => moveTo(stage)}
          className={`rounded-[10px] bg-page px-2 py-2.5 text-sm font-semibold text-quiet hover:bg-mist/60 aria-pressed:cursor-default aria-pressed:text-midnight ${CURRENT[stage]}`}
        >
          {STAGE_NAMES[stage]}
        </button>
      ))}
    </div>
  );
}
