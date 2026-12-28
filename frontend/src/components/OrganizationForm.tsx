import { toast } from 'sonner';
import { z } from 'zod';
import { type Organization, organizationsApi } from '../api/organizations';
import { requiredText, text, website } from '../lib/fields';
import { RecordForm } from './RecordForm';
import { TextField } from './ui/fields';

const schema = z.object({
  name: requiredText('Name', 200),
  website: website(),
  industry: text('Industry', 200),
  notes: text('Notes', 10_000),
});

/** Adds an organization, or edits the one it's given. */
export function OrganizationForm({ organization, onClose }: { organization?: Organization; onClose: () => void }) {
  const save = organizationsApi.useSave(organization?.id);
  return (
    <RecordForm
      title={organization ? 'Edit organization' : 'Add organization'}
      action={organization ? 'Save changes' : 'Add organization'}
      schema={schema}
      start={{
        name: organization?.name ?? '',
        website: organization?.website ?? '',
        industry: organization?.industry ?? '',
        notes: organization?.notes ?? '',
      }}
      onSave={async (changed) => {
        const saved = await save.mutateAsync(changed);
        toast(organization ? `Saved ${saved.name}` : `Added ${saved.name}`);
      }}
      onClose={onClose}
    >
      <TextField name="name" label="Name" required />
      <TextField name="website" label="Website" placeholder="example.com" inputMode="url" />
      <TextField name="industry" label="Industry" />
      <TextField name="notes" label="Notes" multiline />
    </RecordForm>
  );
}
