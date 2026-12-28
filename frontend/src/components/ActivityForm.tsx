import { useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import type { ActivityInput, ActivityType, Entry } from '../api/activities';
import { requiredText } from '../lib/fields';
import { typedMoment } from '../lib/format';
import { RecordForm } from './RecordForm';
import { CheckboxField, SelectField, TextField } from './ui/fields';

const LOGGED: Record<ActivityType, string> = { note: 'Note', call: 'Call', email: 'Email' };

const schema = z.object({
  description: requiredText('Description', 10_000),
  type: z.enum(['note', 'call', 'email']),
  occurred_at: z
    .string()
    .min(1, 'When it happened is required.')
    .refine((typed) => !typed || new Date(typed) <= new Date(), "An activity can't have happened in the future."),
  follow_up_date: z.string(),
  done: z.boolean(),
});
type Values = z.infer<typeof schema>;

/** What to send. The time goes only if it was changed, so a new activity happens now. */
export function activityInput({ occurred_at, follow_up_date, ...changed }: Partial<Values>): ActivityInput {
  const values: ActivityInput = { ...changed };
  if (occurred_at !== undefined) values.occurred_at = new Date(occurred_at).toISOString();
  if (follow_up_date !== undefined) values.follow_up_date = follow_up_date || null;
  return values;
}

interface Props {
  /** The one to edit. Without it, a new one is logged. */
  entry?: Entry;
  onSave: (values: ActivityInput) => Promise<unknown>;
  onClose: () => void;
}

/** Logs a note, call or email, or edits one. */
export function ActivityForm({ entry, onSave, onClose }: Props) {
  const start: Values = {
    description: entry?.description ?? '',
    type: !entry || entry.type === 'stage_change' ? 'note' : entry.type,
    occurred_at: typedMoment(entry ? new Date(entry.occurred_at) : new Date()),
    follow_up_date: entry?.follow_up_date ?? '',
    done: entry?.done ?? false,
  };
  return (
    <RecordForm
      title={entry ? 'Edit activity' : 'Log activity'}
      action={entry ? 'Save changes' : 'Log activity'}
      schema={schema}
      start={start}
      onSave={async ({ done: _, ...changed }, all) => {
        // Without a date there's no follow-up to be done
        const done = all.done && all.follow_up_date !== '';
        const values = activityInput({ ...changed, ...(done !== start.done && { done }) });
        await onSave(entry ? values : { type: all.type, ...values });
        toast(entry ? 'Saved the activity' : `Logged the ${LOGGED[all.type].toLowerCase()}`);
      }}
      onClose={onClose}
    >
      <TextField name="description" label="Description" required multiline />
      <div className="grid grid-cols-[1fr_1.6fr] gap-4">
        <SelectField name="type" label="Type" options={LOGGED} />
        <TextField name="occurred_at" label="When it happened" type="datetime-local" max={typedMoment(new Date())} />
      </div>
      <FollowUpFields />
    </RecordForm>
  );
}

function FollowUpFields() {
  const date: string = useWatch({ name: 'follow_up_date' });
  return (
    <div className="grid grid-cols-[1fr_1.6fr] items-end gap-4">
      <TextField name="follow_up_date" label="Follow up on" type="date" max="9999-12-31" />
      {date && (
        <div className="pb-2.5">
          <CheckboxField name="done" label="Follow-up is done" />
        </div>
      )}
    </div>
  );
}
