import { useRef } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { type Deal, type DealInput, dealsApi } from '../api/deals';
import type { Organization } from '../api/organizations';
import { link, money, parseCents, percentage, requiredText, typedCents } from '../lib/fields';
import { today } from '../lib/format';
import {
  fieldsForStage,
  isClosed,
  STAGE_NAMES,
  STAGES,
  type Stage,
  type StageFields,
  usualProbability,
} from '../lib/stages';
import { ContactPicker, linkedTo, OrganizationPicker } from './pickers';
import { RecordForm } from './RecordForm';
import { SelectField, TextField } from './ui/fields';

const schema = z.object({
  name: requiredText('Name', 200),
  value_cents: money('Value'),
  organization_id: link('an organization'),
  contact_id: link('a contact'),
  stage: z.enum(STAGES),
  probability: percentage('Probability'),
  close_date: z.string(),
});
type Values = z.infer<typeof schema>;

/**
 * What to send for a deal. Anything about the stage goes with a change of stage, so that what's
 * saved is what the form shows, even where it's the same as before.
 */
export function dealInput(changed: Partial<Values>, all: Values): DealInput {
  const { value_cents, probability, close_date, ...rest } =
    'stage' in changed ? { ...changed, probability: all.probability, close_date: all.close_date } : changed;
  return {
    ...rest,
    ...(value_cents !== undefined && { value_cents: parseCents(value_cents) ?? undefined }),
    ...(probability !== undefined && { probability: Number(probability) }),
    ...(close_date !== undefined && { close_date: close_date || null }),
  };
}

interface Props {
  deal?: Deal;
  /** What a new deal starts with. */
  stage?: Stage;
  organization?: Pick<Organization, 'id' | 'name'>;
  onClose: () => void;
}

function startingValues({ deal, stage = 'new', organization }: Omit<Props, 'onClose'>): Values {
  if (!deal) {
    return {
      name: '',
      value_cents: '',
      organization_id: organization?.id ?? null,
      contact_id: null,
      stage,
      probability: usualProbability(stage),
      close_date: isClosed(stage) ? today() : '',
    };
  }
  return {
    name: deal.name,
    value_cents: typedCents(deal.value_cents),
    organization_id: deal.organization_id,
    contact_id: deal.contact_id,
    stage: deal.stage,
    probability: String(deal.probability),
    close_date: deal.close_date ?? '',
  };
}

/** Adds a deal, or edits the one it's given. */
export function DealForm({ deal, stage, organization, onClose }: Props) {
  const save = dealsApi.useSave(deal?.id);
  const start = startingValues({ deal, stage, organization });
  return (
    <RecordForm
      title={deal ? 'Edit deal' : 'Add deal'}
      action={deal ? 'Save changes' : 'Add deal'}
      schema={schema}
      start={start}
      onSave={async (changed, all) => {
        const saved = await save.mutateAsync(
          dealInput(deal ? changed : { ...changed, stage: all.stage, organization_id: all.organization_id }, all),
        );
        toast(deal ? `Saved ${saved.name}` : `Added ${saved.name}`);
      }}
      onClose={onClose}
    >
      <TextField name="name" label="Name" required />
      <TextField name="value_cents" label="Value" required before="$" inputMode="decimal" />
      <OrganizationPicker of={deal ?? linkedTo(organization)} />
      <ContactPicker of={deal} />
      <StageFieldset start={start} />
    </RecordForm>
  );
}

/** The stage, with the probability and close date that follow it. */
function StageFieldset({ start }: { start: Values }) {
  const { setValue, clearErrors } = useFormContext<Values>();
  const stage = useWatch<Values, 'stage'>({ name: 'stage' });
  const typed = useRef<Partial<StageFields>>({});
  const closed = isClosed(stage);

  function follow(next: Stage) {
    const fields = fieldsForStage(next, start, typed.current, today());
    setValue('probability', fields.probability);
    setValue('close_date', fields.close_date);
    clearErrors(['probability', 'close_date']);
  }

  return (
    <div className="grid grid-cols-[1fr_120px_170px] items-start gap-4">
      <SelectField name="stage" label="Stage" options={STAGE_NAMES} onChosen={(value) => follow(value as Stage)} />
      <TextField
        name="probability"
        label="Probability"
        after="%"
        inputMode="numeric"
        readOnly={closed}
        onTyped={(value) => {
          typed.current.probability = value;
        }}
      />
      <TextField
        name="close_date"
        label={closed ? 'Close date' : 'Expected close'}
        type="date"
        max="9999-12-31"
        onTyped={(value) => {
          typed.current.close_date = value;
        }}
      />
    </div>
  );
}
