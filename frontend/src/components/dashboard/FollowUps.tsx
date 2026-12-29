import { useMutation } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import type { Entry } from '../../api/activities';
import { send } from '../../api/client';
import { countOf, daysBetween, formatDate } from '../../lib/format';
import { EntryOwner } from '../EntryOwner';
import { Button } from '../ui/Button';
import { EmptyPanel } from './ChartParts';

const FIRST = 8;

const GROUPS = [
  { state: 'overdue', name: 'Overdue', due: 'bg-raspberry-pale text-raspberry-dark px-2 font-semibold' },
  { state: 'due_today', name: 'Today', due: 'bg-cerulean-pale text-cerulean-dark px-2 font-semibold' },
  { state: 'upcoming', name: 'Coming up', due: 'text-quiet' },
] as const;

function whenDue(date: string, today: string): string {
  const late = daysBetween(date, today);
  if (late > 0) return `${countOf(late, 'day')} overdue`;
  return late === 0 ? 'Due today' : formatDate(date);
}

/** Everything still to follow up, overdue first. One click marks one done (H6). */
export function FollowUps({ entries, today }: { entries: Entry[]; today: string }) {
  const [all, setAll] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  // Those marked done on screen, until the saved list arrives without them
  const [done, setDone] = useState<number[]>([]);
  const [listed, setListed] = useState(entries);
  if (listed !== entries) {
    setListed(entries);
    setDone(done.filter((id) => entries.some((entry) => entry.id === id)));
  }
  const undone = (id: number) => setDone((ids) => ids.filter((other) => other !== id));

  const save = useMutation({
    mutationFn: ({ entry, done }: { entry: Entry; done: boolean }) =>
      send<Entry>('PATCH', `/activities/${entry.id}`, { done }),
    onSuccess: (_saved, change) => {
      if (!change.done) return;
      // The box goes with its row, and the focus shouldn't be lost with it
      heading.current?.focus();
      toast('Marked as done', { action: { label: 'Undo', onClick: () => mark(change.entry, false) } });
    },
    onError: (error, { entry }) => {
      undone(entry.id);
      toast(error.message);
    },
  });

  function mark(entry: Entry, isDone: boolean) {
    if (isDone) setDone((ids) => [...ids, entry.id]);
    else undone(entry.id);
    save.mutate({ entry, done: isDone });
  }

  const shown = all ? entries : entries.slice(0, FIRST);
  return (
    <section aria-label="Follow-ups" className="rounded-[18px] bg-white p-4 xl:p-6">
      <h2 ref={heading} tabIndex={-1} className="mb-3.5 text-[17px] font-semibold tracking-tight outline-none">
        Follow-ups
      </h2>
      {entries.length === 0 && (
        <EmptyPanel>
          Nothing to follow up. Set a follow-up date when you log an activity on a contact or deal, and it shows here.
        </EmptyPanel>
      )}
      <div className="grid gap-4">
        {GROUPS.map(({ state, name, due }) => {
          const group = shown.filter((entry) => entry.follow_up_state === state);
          if (group.length === 0) return null;
          return (
            <section key={state} aria-label={name}>
              <h3 className="text-sm font-semibold">{name}</h3>
              <ul>
                {group.map((entry) => {
                  const checked = done.includes(entry.id);
                  return (
                    <li key={entry.id} className="grid grid-cols-[18px_minmax(0,1fr)_auto] gap-x-3 py-2">
                      <input
                        type="checkbox"
                        className="checkbox mt-0.5"
                        aria-label={`Mark done: ${entry.description}`}
                        checked={checked}
                        onChange={() => !checked && mark(entry, true)}
                      />
                      <div className="min-w-0">
                        <p
                          className={`line-clamp-3 font-medium wrap-anywhere ${checked ? 'text-quiet line-through' : ''}`}
                        >
                          {entry.description}
                        </p>
                        <EntryOwner entry={entry} />
                      </div>
                      <span className={`h-fit rounded-md py-0.5 text-[13px] whitespace-nowrap ${due}`}>
                        {whenDue(entry.follow_up_date!, today)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
      {entries.length > FIRST && (
        <Button look="plain" small className="mt-3" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? 'Show fewer' : `See all ${entries.length}`}
        </Button>
      )}
    </section>
  );
}
