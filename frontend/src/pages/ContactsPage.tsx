import { UserRound } from 'lucide-react';
import { type Contact, contactsApi, type Status } from '../api/contacts';
import { ContactForm } from '../components/ContactForm';
import type { Column, Filter } from '../components/DataTable';
import { StatusLabel } from '../components/Label';
import { RecordLink } from '../components/RecordLink';
import { RecordsPage } from '../components/RecordsPage';
import { contactDeleteMessage } from '../lib/deleteMessages';
import { useFilter } from '../lib/tableSettings';

const STATUSES: Status[] = ['lead', 'qualified', 'customer'];

const COLUMNS: Column<Contact>[] = [
  {
    id: 'name',
    heading: 'Name',
    width: 'w-[17%] xl:w-[15%]',
    searched: true,
    value: (row) => row.name,
    show: (row) => <RecordLink to={`/contacts/${row.id}`}>{row.name}</RecordLink>,
  },
  { id: 'job-title', heading: 'Job title', width: 'w-[15%]', searched: true, value: (row) => row.job_title },
  {
    id: 'organization',
    heading: 'Organization',
    width: 'w-[16%]',
    searched: true,
    value: (row) => row.organization_name,
  },
  { id: 'email', heading: 'Email', searched: true, value: (row) => row.email },
  { id: 'phone', heading: 'Phone', width: 'w-22 xl:w-37', searched: true, value: (row) => row.phone },
  {
    id: 'status',
    heading: 'Status',
    width: 'w-25 xl:w-26',
    value: (row) => row.status,
    order: (row) => STATUSES.indexOf(row.status),
    show: (row) => <StatusLabel status={row.status} />,
  },
];

const FILTER: Filter<Contact> = {
  name: 'status',
  label: 'Status',
  value: (row) => row.status,
  options: [
    { value: 'lead', label: 'Leads', noun: 'leads' },
    { value: 'qualified', label: 'Qualified', noun: 'qualified contacts' },
    { value: 'customer', label: 'Customers', noun: 'customers' },
  ],
};

export function ContactsPage() {
  const status = useFilter(FILTER) as Status | '';
  return (
    <RecordsPage
      title="Contacts"
      one="contact"
      many="contacts"
      icon={UserRound}
      emptyText="Add the people you deal with, from new leads to customers."
      api={contactsApi}
      columns={COLUMNS}
      firstSort="name"
      filter={FILTER}
      describeDelete={contactDeleteMessage}
      form={(contact, close) => <ContactForm contact={contact} status={status || undefined} onClose={close} />}
    />
  );
}
