import { useQuery } from '@tanstack/react-query';
import type { Stage } from '../lib/stages';
import type { Entry } from './activities';
import { get } from './client';

export interface Month {
  /** Its first day, such as 2027-03-01. */
  month: string;
  count: number;
  value_cents: number;
}

export interface FunnelStep {
  stage: Stage;
  count: number;
  value_cents: number;
}

export interface Totals {
  count: number;
  value_cents: number;
  expected_cents: number;
}

export interface Dashboard {
  today: string;
  won_this_month: Month;
  open: Totals;
  won_by_month: Month[];
  open_by_stage: (Totals & { stage: Stage })[];
  funnel: FunnelStep[];
  follow_ups: Entry[];
  recent_activity: Entry[];
}

export const useDashboard = () => useQuery({ queryKey: ['dashboard'], queryFn: () => get<Dashboard>('/dashboard') });
