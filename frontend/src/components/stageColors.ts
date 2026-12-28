import type { Stage } from '../lib/stages';

/** Each stage's color for bars and charts, with the pale one behind it. */
export const STAGE_BARS: Record<Stage, { bar: string; behind: string }> = {
  new: { bar: 'bg-green', behind: 'bg-green-pale' },
  qualified: { bar: 'bg-marigold', behind: 'bg-marigold-pale' },
  proposal: { bar: 'bg-coral', behind: 'bg-coral-pale' },
  negotiation: { bar: 'bg-cerulean', behind: 'bg-cerulean-pale' },
  won: { bar: 'bg-midnight', behind: 'bg-mist/70' },
  lost: { bar: 'bg-field', behind: 'bg-hairline' },
};
