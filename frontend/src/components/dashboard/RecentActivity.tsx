import type { Entry } from '../../api/activities';
import { formatMoment } from '../../lib/format';
import { EntryOwner } from '../EntryOwner';
import { TypeLabel } from '../Label';
import { Panel } from '../Page';
import { EmptyPanel } from './ChartParts';

/** The latest entries across every contact and deal (H7). */
export function RecentActivity({ entries }: { entries: Entry[] }) {
  return (
    <Panel title="Recent activity">
      {entries.length ? (
        // Down the first column, and then the second
        <ol className="gap-x-12 lg:columns-2">
          {entries.map((entry) => (
            <li key={entry.id} className="grid break-inside-avoid grid-cols-[52px_minmax(0,1fr)] gap-x-3 py-2">
              <TypeLabel type={entry.type} />
              <div className="min-w-0">
                <p className="line-clamp-2 font-medium wrap-anywhere">{entry.description}</p>
                <div className="flex flex-wrap justify-between gap-x-3">
                  <EntryOwner entry={entry} />
                  <time dateTime={entry.occurred_at} className="text-[13px] whitespace-nowrap text-quiet">
                    {formatMoment(entry.occurred_at)}
                  </time>
                </div>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <EmptyPanel>Nothing has happened yet. Notes, calls, emails and changes of stage show here.</EmptyPanel>
      )}
    </Panel>
  );
}
