import { History, Pencil, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  type Entry,
  type Owner,
  useDeleteActivity,
  useEditActivity,
  useLogActivity,
  useTimeline,
} from '../api/activities';
import { formatDate, formatMoment } from '../lib/format';
import { ActivityForm } from './ActivityForm';
import { TYPE_NAMES, TypeLabel } from './Label';
import { Notice } from './Notice';
import { Panel } from './Page';
import { Problem } from './Problem';
import { RecordLink } from './RecordLink';
import { Button, IconButton } from './ui/Button';
import { ConfirmDialog } from './ui/ConfirmDialog';

type Open = { kind: 'log' } | { kind: 'edit' | 'delete'; entry: Entry };

/** Everything that has happened with a contact or a deal, newest first (A1 to A5). */
export function Timeline({ kind, id }: { kind: 'contacts' | 'deals'; id: number }) {
  const { data, error, refetch } = useTimeline(kind, id);
  const [open, setOpen] = useState<Open | null>(null);
  const logButton = useRef<HTMLButtonElement>(null);
  const close = () => setOpen(null);
  const log = () => setOpen({ kind: 'log' });

  return (
    <Panel
      title="Timeline"
      action={
        <Button ref={logButton} small onClick={log}>
          Log activity
        </Button>
      }
    >
      {data?.length ? (
        <ol>
          {data.map((entry) => (
            <TimelineEntry
              key={entry.id}
              entry={entry}
              // On a contact's timeline, an entry from a deal says which one
              showDeal={kind === 'contacts'}
              onEdit={() => setOpen({ kind: 'edit', entry })}
              onDelete={() => setOpen({ kind: 'delete', entry })}
            />
          ))}
        </ol>
      ) : data ? (
        <Notice
          icon={History}
          title="Nothing logged yet"
          text="Log a note, call or email, and add a date if you need to follow up."
        >
          <Button onClick={log}>Log your first activity</Button>
        </Notice>
      ) : error ? (
        <>
          <Problem>{error.message}</Problem>
          <Button look="plain" small className="mt-3" onClick={() => void refetch()}>
            Try again
          </Button>
        </>
      ) : (
        <p className="py-10 text-center text-quiet">Loading the timeline</p>
      )}

      {open?.kind === 'log' && (
        <LogForm owner={kind === 'contacts' ? { contact_id: id } : { deal_id: id }} onClose={close} />
      )}
      {open?.kind === 'edit' && <EditForm entry={open.entry} onClose={close} />}
      {open?.kind === 'delete' && (
        <DeleteActivity entry={open.entry} onClose={close} focusAfter={() => logButton.current} />
      )}
    </Panel>
  );
}

function LogForm({ owner, onClose }: { owner: Owner; onClose: () => void }) {
  const log = useLogActivity(owner);
  return <ActivityForm onSave={log.mutateAsync} onClose={onClose} />;
}

function EditForm({ entry, onClose }: { entry: Entry; onClose: () => void }) {
  const edit = useEditActivity(entry.id);
  return <ActivityForm entry={entry} onSave={edit.mutateAsync} onClose={onClose} />;
}

/** The start of a long description, to tell one activity from another. */
const short = (text: string) => (text.length > 60 ? `${text.slice(0, 60).trimEnd()}…` : text);

function DeleteActivity({
  entry,
  onClose,
  focusAfter,
}: {
  entry: Entry;
  onClose: () => void;
  focusAfter: () => HTMLElement | null;
}) {
  const deletion = useDeleteActivity();
  const deleted = useRef(false);
  const name = TYPE_NAMES[entry.type].toLowerCase();

  async function confirm() {
    try {
      await deletion.mutateAsync(entry.id);
    } catch {
      return; // The dialog stays open and says why
    }
    deleted.current = true;
    toast(`Deleted the ${name}`);
    onClose();
  }

  return (
    <ConfirmDialog
      title={`Delete this ${name}?`}
      cancel="Cancel"
      confirm={`Delete ${name}`}
      busy={deletion.isPending}
      onCancel={() => !deletion.isPending && onClose()}
      onConfirm={() => void confirm()}
      focusAfter={() => (deleted.current ? focusAfter() : null)}
    >
      <p className="wrap-anywhere">
        “{short(entry.description)}”{entry.follow_up_date && !entry.done && ' and its follow-up'} will be deleted. This
        can't be undone.
      </p>
      {deletion.error && <Problem>{deletion.error.message}</Problem>}
    </ConfirmDialog>
  );
}

interface EntryProps {
  entry: Entry;
  showDeal: boolean;
  onEdit: () => void;
  onDelete: () => void;
}

function TimelineEntry({ entry, showDeal, onEdit, onDelete }: EntryProps) {
  const moved = entry.type === 'stage_change';
  return (
    <li className="grid grid-cols-[52px_minmax(0,1fr)_auto] gap-x-3.5 border-t border-hairline py-3.5 first:border-0 first:pt-0 last:pb-0">
      <TypeLabel type={entry.type} />
      <div className="min-w-0">
        <p className="font-medium whitespace-pre-wrap wrap-anywhere">{entry.description}</p>
        <p className="mt-0.5 text-sm text-quiet wrap-anywhere">
          <time dateTime={entry.occurred_at}>{formatMoment(entry.occurred_at)}</time>
          {showDeal && entry.deal_id !== null && (
            <>
              {' on '}
              <RecordLink to={`/deals/${entry.deal_id}`}>{entry.deal_name}</RecordLink>
            </>
          )}
        </p>
        {entry.follow_up_date && <FollowUp entry={entry} />}
      </div>
      {/* A change of stage is the deal's history, so it stays as it is */}
      {!moved && (
        <div className="flex gap-0.5">
          <IconButton label={`Edit ${short(entry.description)}`} onClick={onEdit}>
            <Pencil size={16} aria-hidden />
          </IconButton>
          <IconButton
            label={`Delete ${short(entry.description)}`}
            onClick={onDelete}
            className="hover:bg-raspberry-pale hover:text-raspberry-dark"
          >
            <Trash2 size={16} aria-hidden />
          </IconButton>
        </div>
      )}
    </li>
  );
}

const STATES = {
  overdue: { name: 'Overdue', color: 'bg-raspberry-pale text-raspberry-dark' },
  due_today: { name: 'Due today', color: 'bg-cerulean-pale text-cerulean-dark' },
  upcoming: { name: 'Upcoming', color: 'bg-page text-quiet' },
  done: { name: 'Done', color: 'bg-green-pale text-green-dark' },
};

/** An entry's follow-up, which one click marks done or not done. */
function FollowUp({ entry }: { entry: Entry }) {
  const edit = useEditActivity(entry.id);
  const state = entry.follow_up_state && STATES[entry.follow_up_state];
  // The click shows at once, until the saved entry arrives. If it can't be saved, it goes back.
  const [clicked, setClicked] = useState<{ entry: Entry; done: boolean } | null>(null);
  const done = clicked?.entry === entry ? clicked.done : entry.done;

  function mark(done: boolean) {
    if (edit.isPending) return;
    setClicked({ entry, done });
    const onError = (error: Error) => {
      setClicked(null);
      toast(error.message);
    };
    edit.mutate({ done }, { onError });
  }

  return (
    <label className="mt-2 flex w-fit items-center gap-2.5 text-sm font-medium">
      <input
        type="checkbox"
        className="checkbox"
        checked={done}
        aria-label={`Follow-up done: ${short(entry.description)}`}
        onChange={(event) => mark(event.target.checked)}
      />
      Follow up on {formatDate(entry.follow_up_date!)}
      {state && <span className={`rounded-md px-2 py-0.5 text-[13px] font-semibold ${state.color}`}>{state.name}</span>}
    </label>
  );
}
