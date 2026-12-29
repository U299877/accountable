import { toast } from 'sonner';
import type { OneResult, RecordApi } from '../api/records';
import { Problem } from './Problem';
import { ConfirmDialog } from './ui/ConfirmDialog';

interface Props<Row extends { id: number; name: string }, Links extends object> {
  record: Row;
  /** What it's called, such as "organization". */
  kind: string;
  api: Pick<RecordApi<Row, Links>, 'useDelete'> & { useOne: (id: number) => OneResult<{ links: Links }> };
  /** What will happen to what's linked to it. */
  describe: (links: Links) => string;
  onClose: () => void;
  onDeleted?: () => void;
  focusAfter?: () => HTMLElement | null;
}

/** Asks before deleting a record, and says what will happen to what's linked to it (F7, F8). */
export function DeleteRecord<Row extends { id: number; name: string }, Links extends object>(props: Props<Row, Links>) {
  const { record, kind, api, describe, onClose, onDeleted, focusAfter } = props;
  const details = api.useOne(record.id);
  const deletion = api.useDelete();
  // Counts from before are out of date while new ones are on their way
  const links = details.data && !details.isFetching ? details.data.links : undefined;
  const problem = deletion.error ?? details.error;

  async function confirm() {
    try {
      await deletion.mutateAsync(record.id);
    } catch {
      return; // The dialog stays open, and `problem` says why
    }
    toast(`Deleted ${record.name}`);
    onDeleted?.();
    onClose();
  }

  return (
    <ConfirmDialog
      title={`Delete ${record.name}?`}
      cancel="Cancel"
      confirm={`Delete ${kind}`}
      // It can't be deleted until the counts are known
      busy={deletion.isPending || !links}
      onCancel={() => !deletion.isPending && onClose()}
      onConfirm={() => void confirm()}
      focusAfter={focusAfter}
    >
      {links ? (
        <p>{describe(links)} This can't be undone.</p>
      ) : (
        !problem && <p className="text-quiet">Checking what's linked to it</p>
      )}
      {problem && <Problem>{problem.message}</Problem>}
    </ConfirmDialog>
  );
}
