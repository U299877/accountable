import { useMutation, useQuery } from '@tanstack/react-query';
import type { Stage } from '../lib/stages';
import { get, remove, send } from './client';

export type ActivityType = 'note' | 'call' | 'email';

/** Something in a timeline: a logged activity or a change of stage. */
export interface Entry {
  id: number;
  type: ActivityType | 'stage_change';
  description: string;
  occurred_at: string;
  from_stage: Stage | null;
  to_stage: Stage | null;
  follow_up_date: string | null;
  done: boolean;
  follow_up_state: 'upcoming' | 'due_today' | 'overdue' | 'done' | null;
  contact_id: number | null;
  contact_name: string | null;
  deal_id: number | null;
  deal_name: string | null;
}

/** The one record an activity belongs to (A1). */
export type Owner = { contact_id: number } | { deal_id: number };

export type ActivityInput = Partial<
  Pick<Entry, 'description' | 'occurred_at' | 'follow_up_date' | 'done'> & { type: ActivityType }
>;

export const useTimeline = (kind: 'contacts' | 'deals', id: number) =>
  useQuery({ queryKey: [kind, id, 'timeline'], queryFn: () => get<Entry[]>(`/${kind}/${id}/timeline`) });

export const useLogActivity = (owner: Owner) =>
  useMutation({ mutationFn: (values: ActivityInput) => send<Entry>('POST', '/activities', { ...owner, ...values }) });

export const useEditActivity = (id: number) =>
  useMutation({ mutationFn: (values: ActivityInput) => send<Entry>('PATCH', `/activities/${id}`, values) });

export const useDeleteActivity = () => useMutation({ mutationFn: (id: number) => remove(`/activities/${id}`) });
