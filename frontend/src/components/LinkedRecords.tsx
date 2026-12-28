import type { Contact } from '../api/contacts';
import type { Deal } from '../api/deals';
import { formatDate, formatMoney } from '../lib/format';
import { LateLabel, StageLabel, StatusLabel } from './Label';
import { RecordLink } from './RecordLink';

const ROW = 'flex items-center justify-between gap-4 border-t border-hairline py-3 first:border-0 first:pt-0 last:pb-0';

/** The people at an organization, with their status (R1). */
export function ContactList({ contacts }: { contacts: Contact[] }) {
  return (
    <ul>
      {contacts.map((contact) => (
        <li key={contact.id} className={ROW}>
          <div className="min-w-0 wrap-anywhere">
            <RecordLink to={`/contacts/${contact.id}`}>{contact.name}</RecordLink>
            {contact.job_title && <p className="text-sm text-quiet">{contact.job_title}</p>}
          </div>
          <StatusLabel status={contact.status} />
        </li>
      ))}
    </ul>
  );
}

/** An organization's or a contact's deals, with their stage, value and close date (R1, R2). */
export function DealList({ deals }: { deals: Deal[] }) {
  return (
    <ul>
      {deals.map((deal) => (
        <li key={deal.id} className={ROW}>
          <div className="min-w-0 wrap-anywhere">
            <RecordLink to={`/deals/${deal.id}`}>{deal.name}</RecordLink>
            <p className="figures">{formatMoney(deal.value_cents)}</p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            <StageLabel stage={deal.stage} />
            <span className="flex items-center gap-2 text-[13px] text-quiet">
              {deal.late && <LateLabel />}
              {deal.close_date ? formatDate(deal.close_date) : 'No close date'}
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}
