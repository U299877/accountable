import type { ContactLinks } from '../api/contacts';
import type { DealLinks } from '../api/deals';
import type { OrganizationLinks } from '../api/organizations';
import { countOf } from './format';

// What will happen to the records linked to one, before it's deleted (F7)

export function organizationDeleteMessage({ contacts, deals }: OrganizationLinks): string {
  const kept = [contacts && countOf(contacts, 'contact'), deals && countOf(deals, 'deal')].filter(Boolean);
  if (kept.length === 0) return 'It has no contacts or deals.';
  return `Its ${kept.join(' and ')} will be kept, with no organization.`;
}

export function contactDeleteMessage({ deals, activities }: ContactLinks): string {
  const sentences = [
    deals && `Their ${countOf(deals, 'deal')} will be kept, with no main contact.`,
    activities && `The ${countOf(activities, 'activity', 'activities')} logged on them will be deleted.`,
  ].filter(Boolean);
  return sentences.join(' ') || 'They have no deals or activities.';
}

export function dealDeleteMessage({ activities }: DealLinks): string {
  if (activities === 0) return 'Its stage history will be deleted.';
  return `The ${countOf(activities, 'activity', 'activities')} logged on it and its stage history will be deleted.`;
}
