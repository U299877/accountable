import type { Stage } from '../lib/stages';
import { recordApi } from './records';

export interface Deal {
  id: number;
  name: string;
  organization_id: number | null;
  organization_name: string | null;
  contact_id: number | null;
  contact_name: string | null;
  stage: Stage;
  value_cents: number;
  probability: number;
  expected_cents: number;
  close_date: string | null;
  late: boolean;
}

export interface DealLinks {
  activities: number;
}

export interface DealDetails extends Deal {
  links: DealLinks;
}

export type DealInput = Partial<
  Pick<Deal, 'name' | 'organization_id' | 'contact_id' | 'stage' | 'value_cents' | 'probability' | 'close_date'>
>;

export const dealsApi = recordApi<Deal, DealDetails, DealInput>('deals');
