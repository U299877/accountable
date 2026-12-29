import { useWatch } from 'react-hook-form';
import { type Contact, contactsApi } from '../api/contacts';
import { organizationsApi } from '../api/organizations';
import { type OptionGroup, PickerField } from './ui/fields';

interface LinkedOrganization {
  organization_id: number | null;
  organization_name: string | null;
}

export const linkedTo = (organization?: { id: number; name: string }): LinkedOrganization | undefined =>
  organization && { organization_id: organization.id, organization_name: organization.name };

/** Chooses an organization. `of` is the record being edited, or what a new one starts with. */
export function OrganizationPicker({ of }: { of?: LinkedOrganization }) {
  const { data = [] } = organizationsApi.useAll();
  const items = data.map(({ id, name, industry }) => ({ id, label: name, detail: industry }));
  const chosen = of?.organization_id ? { id: of.organization_id, label: of.organization_name ?? '' } : undefined;
  return (
    <PickerField
      name="organization_id"
      label="Organization"
      groups={[{ label: 'Organizations', items }]}
      chosen={chosen}
    />
  );
}

/** The people at an organization first, and then everyone else (F3). */
export function groupContacts(contacts: Contact[], organizationId: number | null): OptionGroup[] {
  const option = ({ id, name, job_title, organization_name }: Contact) => ({
    id,
    label: name,
    detail: [job_title, organization_name].filter(Boolean).join(', '),
  });
  const there = organizationId === null ? [] : contacts.filter((contact) => contact.organization_id === organizationId);
  const others = contacts.filter((contact) => !there.includes(contact));
  return [
    { label: `At ${there[0]?.organization_name}`, items: there.map(option) },
    { label: there.length ? 'Everyone else' : 'Contacts', items: others.map(option) },
  ].filter((group) => group.items.length > 0);
}

/** Chooses a deal's main contact, inside a form that has an organization picker too. */
export function ContactPicker({ of }: { of?: { contact_id: number | null; contact_name: string | null } }) {
  const { data = [] } = contactsApi.useAll();
  const organizationId: number | null = useWatch({ name: 'organization_id' });
  const chosen = of?.contact_id ? { id: of.contact_id, label: of.contact_name ?? '' } : undefined;
  return (
    <PickerField name="contact_id" label="Main contact" groups={groupContacts(data, organizationId)} chosen={chosen} />
  );
}
