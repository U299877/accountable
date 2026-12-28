import { useState } from 'react';
import { type OrganizationDetails, organizationsApi } from '../api/organizations';
import { ContactForm } from '../components/ContactForm';
import { DealForm } from '../components/DealForm';
import { Details, Figures } from '../components/Details';
import { ContactList, DealList } from '../components/LinkedRecords';
import { OrganizationForm } from '../components/OrganizationForm';
import { Panel } from '../components/Page';
import { RecordPage } from '../components/RecordPage';
import { Button } from '../components/ui/Button';
import { organizationDeleteMessage } from '../lib/deleteMessages';
import { formatTotal, shortWebsite } from '../lib/format';

export function OrganizationPage() {
  return (
    <RecordPage
      section={{ title: 'Organizations', to: '/organizations' }}
      one="organization"
      api={organizationsApi}
      describeDelete={organizationDeleteMessage}
      editForm={(organization, close) => <OrganizationForm organization={organization} onClose={close} />}
    >
      {(organization) => <Content organization={organization} />}
    </RecordPage>
  );
}

function Content({ organization }: { organization: OrganizationDetails }) {
  const [adding, setAdding] = useState<'contact' | 'deal' | null>(null);
  const { website, industry, notes, contacts, deals } = organization;
  const close = () => setAdding(null);

  return (
    <div className="grid gap-4.5">
      <Panel>
        <Figures
          figures={[
            ['Open value', formatTotal(organization.open_value_cents)],
            ['Won value', formatTotal(organization.won_value_cents)],
            ['Open deals', organization.open_deal_count],
          ]}
        />
      </Panel>
      <div className="grid items-start gap-4.5 lg:grid-cols-2 xl:grid-cols-[300px_1fr_1fr]">
        <Panel title="Details">
          <Details
            fields={[
              [
                'Website',
                website && (
                  <a href={website} target="_blank" rel="noreferrer" className="text-cerulean-dark hover:underline">
                    {shortWebsite(website)}
                  </a>
                ),
              ],
              ['Industry', industry],
              ['Notes', notes],
            ]}
          />
        </Panel>
        <Panel
          title="Contacts"
          action={
            <Button look="plain" small onClick={() => setAdding('contact')}>
              Add contact
            </Button>
          }
        >
          {contacts.length ? <ContactList contacts={contacts} /> : <p className="text-quiet">No contacts here yet.</p>}
        </Panel>
        <Panel
          title="Deals"
          action={
            <Button look="plain" small onClick={() => setAdding('deal')}>
              Add deal
            </Button>
          }
        >
          {deals.length ? <DealList deals={deals} /> : <p className="text-quiet">No deals here yet.</p>}
        </Panel>
      </div>
      {adding === 'contact' && <ContactForm organization={organization} onClose={close} />}
      {adding === 'deal' && <DealForm organization={organization} onClose={close} />}
    </div>
  );
}
