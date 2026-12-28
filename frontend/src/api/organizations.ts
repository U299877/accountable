import type { Contact } from './contacts';
import type { Deal } from './deals';
import { recordApi } from './records';

export interface Organization {
  id: number;
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
  contact_count: number;
  open_deal_count: number;
  open_value_cents: number;
}

export interface OrganizationLinks {
  contacts: number;
  deals: number;
}

export interface OrganizationDetails extends Organization {
  contacts: Contact[];
  deals: Deal[];
  won_value_cents: number;
  links: OrganizationLinks;
}

export type OrganizationInput = Partial<Record<'name' | 'website' | 'industry' | 'notes', string>>;

export const organizationsApi = recordApi<Organization, OrganizationDetails, OrganizationInput>('organizations');
