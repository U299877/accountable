import { Link } from 'react-router';
import type { Entry } from '../api/activities';

/** The contact or deal an activity belongs to, as a link. */
export function EntryOwner({ entry }: { entry: Entry }) {
  const [to, name] =
    entry.deal_id !== null
      ? [`/deals/${entry.deal_id}`, entry.deal_name]
      : [`/contacts/${entry.contact_id}`, entry.contact_name];
  return (
    <Link to={to} className="rounded-sm text-[13.5px] text-quiet wrap-anywhere hover:text-midnight hover:underline">
      {name}
    </Link>
  );
}
