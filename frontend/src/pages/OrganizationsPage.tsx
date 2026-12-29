import { Building2 } from 'lucide-react';
import { type Organization, organizationsApi } from '../api/organizations';
import type { Column } from '../components/DataTable';
import { OrganizationForm } from '../components/OrganizationForm';
import { RecordLink } from '../components/RecordLink';
import { RecordsPage } from '../components/RecordsPage';
import { organizationDeleteMessage } from '../lib/deleteMessages';
import { formatTotal, shortWebsite } from '../lib/format';

const COLUMNS: Column<Organization>[] = [
  {
    id: 'name',
    heading: 'Name',
    width: 'w-[23%]',
    searched: true,
    value: (row) => row.name,
    show: (row) => <RecordLink to={`/organizations/${row.id}`}>{row.name}</RecordLink>,
  },
  { id: 'industry', heading: 'Industry', width: 'w-[15%]', searched: true, value: (row) => row.industry },
  {
    id: 'website',
    heading: 'Website',
    searched: true,
    value: (row) => row.website && shortWebsite(row.website),
    show: (row) =>
      row.website && (
        <a href={row.website} target="_blank" rel="noreferrer" className="text-cerulean-dark hover:underline">
          {shortWebsite(row.website)}
        </a>
      ),
  },
  { id: 'contacts', heading: 'Contacts', width: 'w-21', numeric: true, value: (row) => row.contact_count },
  {
    id: 'open-deals',
    heading: 'Open deals',
    width: 'w-16 xl:w-28',
    numeric: true,
    value: (row) => row.open_deal_count,
  },
  {
    id: 'open-value',
    heading: 'Open value',
    width: 'w-27 xl:w-36',
    numeric: true,
    value: (row) => row.open_value_cents,
    show: (row) => formatTotal(row.open_value_cents),
  },
];

export function OrganizationsPage() {
  return (
    <RecordsPage
      title="Organizations"
      one="organization"
      many="organizations"
      icon={Building2}
      emptyText="Add the companies you do business with. You can link contacts and deals to them."
      api={organizationsApi}
      columns={COLUMNS}
      firstSort="name"
      describeDelete={organizationDeleteMessage}
      form={(organization, close) => <OrganizationForm organization={organization} onClose={close} />}
    />
  );
}
