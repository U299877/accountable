import type { Deal } from './deals';
import { recordApi } from './records';

export type Status = 'lead' | 'qualified' | 'customer';

export interface Contact {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number | null;
  organization_name: string | null;
  status: Status;
}

export interface ContactLinks {
  deals: number;
  activities: number;
}

export interface ContactDetails extends Contact {
  deals: Deal[];
  links: ContactLinks;
}

export type ContactInput = Partial<
  Record<'name' | 'email' | 'phone' | 'job_title', string> & { organization_id: number | null; status: Status }
>;

export const contactsApi = recordApi<Contact, ContactDetails, ContactInput>('contacts');
