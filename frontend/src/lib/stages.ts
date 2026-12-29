export const STAGES = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost'] as const;
export type Stage = (typeof STAGES)[number];

export const STAGE_NAMES: Record<Stage, string> = {
  new: 'New',
  qualified: 'Qualified',
  proposal: 'Proposal',
  negotiation: 'Negotiation',
  won: 'Won',
  lost: 'Lost',
};

/** The same as USUAL_PROBABILITY in backend/app/stages.py, to fill in the form. The backend decides. */
const USUAL_PROBABILITY: Record<Stage, number> = {
  new: 5,
  qualified: 15,
  proposal: 35,
  negotiation: 60,
  won: 100,
  lost: 0,
};

export const isClosed = (stage: Stage) => stage === 'won' || stage === 'lost';

export interface StageFields {
  probability: string;
  close_date: string;
}

/**
 * What the form's probability and close date become when its stage changes (D1 to D5).
 * `start` is what the deal had when the form opened. Anything typed since then wins, except
 * that Won and Lost have fixed probabilities.
 */
export function fieldsForStage(
  stage: Stage,
  start: StageFields & { stage: Stage },
  typed: Partial<StageFields>,
  today: string,
): StageFields {
  const usual: StageFields =
    stage === start.stage
      ? start
      : {
          probability: String(USUAL_PROBABILITY[stage]),
          close_date: isClosed(stage) ? today : isClosed(start.stage) ? '' : start.close_date,
        };
  return {
    probability: isClosed(stage) ? String(USUAL_PROBABILITY[stage]) : (typed.probability ?? usual.probability),
    close_date: typed.close_date ?? usual.close_date,
  };
}

export const usualProbability = (stage: Stage) => String(USUAL_PROBABILITY[stage]);
