import type { Entry } from '../api/activities';
import type { Status } from '../api/contacts';
import { STAGE_NAMES, type Stage } from '../lib/stages';

const TAG = 'inline-block rounded-md px-2 py-0.5 text-[13px] font-semibold whitespace-nowrap';

const STAGE_COLORS: Record<Stage, string> = {
  new: 'bg-green-pale text-green-dark',
  qualified: 'bg-marigold-pale text-marigold-dark',
  proposal: 'bg-coral-pale text-coral-dark',
  negotiation: 'bg-cerulean-pale text-cerulean-dark',
  won: 'bg-midnight text-white',
  lost: 'bg-page text-quiet',
};

export const STATUS_NAMES: Record<Status, string> = { lead: 'Lead', qualified: 'Qualified', customer: 'Customer' };

const STATUS_COLORS: Record<Status, string> = {
  lead: 'bg-coral-pale text-coral-dark',
  qualified: 'bg-marigold-pale text-marigold-dark',
  customer: 'bg-green-pale text-green-dark',
};

export const StageLabel = ({ stage }: { stage: Stage }) => (
  <span className={`${TAG} ${STAGE_COLORS[stage]}`}>{STAGE_NAMES[stage]}</span>
);

export const StatusLabel = ({ status }: { status: Status }) => (
  <span className={`${TAG} ${STATUS_COLORS[status]}`}>{STATUS_NAMES[status]}</span>
);

export const LateLabel = () => (
  <span className={`${TAG} bg-raspberry-pale font-sans tracking-normal text-raspberry-dark`}>Late</span>
);

export const TYPE_NAMES: Record<Entry['type'], string> = {
  note: 'Note',
  call: 'Call',
  email: 'Email',
  stage_change: 'Stage',
};

/** What kind of entry it is, all the same width so that they line up. */
export const TypeLabel = ({ type }: { type: Entry['type'] }) => (
  <span
    className={`h-fit w-13 rounded-md py-0.5 text-center text-[13px] font-semibold ${
      type === 'stage_change' ? 'bg-cerulean-pale text-cerulean-dark' : 'bg-page text-quiet'
    }`}
  >
    {TYPE_NAMES[type]}
  </span>
);
