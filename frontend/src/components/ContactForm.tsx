import { toast } from 'sonner';
import { z } from 'zod';
import { type Contact, contactsApi, type Status } from '../api/contacts';
import type { Organization } from '../api/organizations';
import { email, link, requiredText, text } from '../lib/fields';
import { STATUS_NAMES } from './Label';
import { linkedTo, OrganizationPicker } from './pickers';
import { RecordForm } from './RecordForm';
import { SelectField, TextField } from './ui/fields';

const schema = z.object({
  name: requiredText('Name', 200),
  job_title: text('Job title', 200),
  organization_id: link('an organization'),
  status: z.enum(['lead', 'qualified', 'customer']),
  email: email(),
  phone: text('Phone', 200),
});

interface Props {
  contact?: Contact;
  /** The status a new contact starts at (T5). */
  status?: Status;
  /** The organization a new contact starts with. */
  organization?: Pick<Organization, 'id' | 'name'>;
  onClose: () => void;
}

function startingValues({ contact, status = 'lead', organization }: Omit<Props, 'onClose'>): z.infer<typeof schema> {
  if (!contact) {
    return { name: '', job_title: '', organization_id: organization?.id ?? null, status, email: '', phone: '' };
  }
  return {
    name: contact.name,
    job_title: contact.job_title ?? '',
    organization_id: contact.organization_id,
    status: contact.status,
    email: contact.email ?? '',
    phone: contact.phone ?? '',
  };
}

/** Adds a contact, or edits the one it's given. */
export function ContactForm({ contact, status = 'lead', organization, onClose }: Props) {
  const save = contactsApi.useSave(contact?.id);
  return (
    <RecordForm
      title={contact ? 'Edit contact' : 'Add contact'}
      action={contact ? 'Save changes' : 'Add contact'}
      schema={schema}
      start={startingValues({ contact, status, organization })}
      onSave={async (changed) => {
        const saved = await save.mutateAsync(
          contact ? changed : { status, organization_id: organization?.id ?? null, ...changed },
        );
        toast(contact ? `Saved ${saved.name}` : `Added ${saved.name}`);
      }}
      onClose={onClose}
    >
      <TextField name="name" label="Name" required />
      <TextField name="job_title" label="Job title" />
      <OrganizationPicker of={contact ?? linkedTo(organization)} />
      <SelectField name="status" label="Status" options={STATUS_NAMES} />
      <div className="grid grid-cols-2 gap-4">
        <TextField name="email" label="Email" placeholder="name@example.com" inputMode="email" />
        <TextField name="phone" label="Phone" inputMode="tel" />
      </div>
    </RecordForm>
  );
}
