import { contactsApi } from '../api/contacts';
import { ContactForm } from '../components/ContactForm';
import { Details } from '../components/Details';
import { StatusLabel } from '../components/Label';
import { DealList } from '../components/LinkedRecords';
import { Panel } from '../components/Page';
import { RecordLink } from '../components/RecordLink';
import { RecordPage } from '../components/RecordPage';
import { Timeline } from '../components/Timeline';
import { contactDeleteMessage } from '../lib/deleteMessages';

const LINK = 'text-cerulean-dark hover:underline';

/** Encoded, so that nothing in an email address can add to the message it opens. */
const mailTo = (email: string) => `mailto:${encodeURIComponent(email).replace('%40', '@')}`;

export function ContactPage() {
  return (
    <RecordPage
      section={{ title: 'Contacts', to: '/contacts' }}
      one="contact"
      api={contactsApi}
      label={(contact) => <StatusLabel status={contact.status} />}
      describeDelete={contactDeleteMessage}
      editForm={(contact, close) => <ContactForm contact={contact} onClose={close} />}
    >
      {({ id, job_title, organization_id, organization_name, email, phone, deals }) => (
        <div className="grid grid-cols-[290px_minmax(0,1fr)] items-start gap-4.5 xl:grid-cols-[360px_minmax(0,1fr)]">
          <div className="grid min-w-0 gap-4.5">
            <Panel title="Details">
              <Details
                fields={[
                  ['Job title', job_title],
                  [
                    'Organization',
                    organization_id && (
                      <RecordLink to={`/organizations/${organization_id}`}>{organization_name}</RecordLink>
                    ),
                  ],
                  [
                    'Email',
                    email && (
                      <a href={mailTo(email)} className={LINK}>
                        {email}
                      </a>
                    ),
                  ],
                  [
                    'Phone',
                    phone && (
                      <a href={`tel:${encodeURIComponent(phone.replace(/[\s().-]/g, ''))}`} className={LINK}>
                        {phone}
                      </a>
                    ),
                  ],
                ]}
              />
            </Panel>
            <Panel title="Deals">
              {deals.length ? (
                <DealList deals={deals} />
              ) : (
                <p className="text-quiet">Not the main contact on any deals.</p>
              )}
            </Panel>
          </div>
          <Timeline kind="contacts" id={id} />
        </div>
      )}
    </RecordPage>
  );
}
