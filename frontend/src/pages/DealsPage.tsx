import { BriefcaseBusiness } from 'lucide-react';
import { type Deal, dealsApi } from '../api/deals';
import type { Column } from '../components/DataTable';
import { DealForm } from '../components/DealForm';
import { LateLabel, StageLabel } from '../components/Label';
import { RecordLink } from '../components/RecordLink';
import { RecordsPage } from '../components/RecordsPage';
import { dealDeleteMessage } from '../lib/deleteMessages';
import { formatDate, formatMoney } from '../lib/format';
import { STAGE_NAMES, STAGES } from '../lib/stages';

const COLUMNS: Column<Deal>[] = [
  {
    id: 'name',
    heading: 'Name',
    searched: true,
    value: (row) => row.name,
    show: (row) => <RecordLink to={`/deals/${row.id}`}>{row.name}</RecordLink>,
  },
  {
    id: 'organization',
    heading: 'Organization',
    width: 'w-[14%] xl:w-[16%]',
    searched: true,
    value: (row) => row.organization_name,
  },
  {
    id: 'contact',
    heading: 'Main contact',
    width: 'w-[12%] xl:w-[14%]',
    searched: true,
    value: (row) => row.contact_name,
  },
  {
    id: 'stage',
    heading: 'Stage',
    width: 'w-26 xl:w-28',
    searched: true,
    value: (row) => STAGE_NAMES[row.stage],
    order: (row) => STAGES.indexOf(row.stage),
    show: (row) => <StageLabel stage={row.stage} />,
  },
  {
    id: 'value',
    heading: 'Value',
    width: 'w-23 xl:w-27',
    numeric: true,
    value: (row) => row.value_cents,
    show: (row) => formatMoney(row.value_cents),
  },
  {
    id: 'probability',
    heading: 'Probability',
    width: 'w-22 xl:w-26',
    numeric: true,
    value: (row) => row.probability,
    show: (row) => `${row.probability}%`,
  },
  {
    id: 'close-date',
    heading: 'Close date',
    width: 'w-28 xl:w-30 min-[87.5rem]:w-46',
    numeric: true,
    value: (row) => row.close_date,
    show: (row) =>
      row.close_date && (
        <span className="flex flex-wrap items-center justify-end gap-x-2">
          {row.late && <LateLabel />}
          {formatDate(row.close_date)}
        </span>
      ),
  },
];

export function DealsPage() {
  return (
    <RecordsPage
      title="Deals"
      one="deal"
      many="deals"
      icon={BriefcaseBusiness}
      emptyText="Add a sale you're working on, with its value and when you expect it to close."
      api={dealsApi}
      columns={COLUMNS}
      firstSort="close-date"
      describeDelete={dealDeleteMessage}
      form={(deal, close) => <DealForm deal={deal} onClose={close} />}
    />
  );
}
