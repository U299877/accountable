import { CircleAlert, type LucideIcon } from 'lucide-react';
import { type ReactNode, useCallback, useRef, useState } from 'react';
import type { RecordApi } from '../api/records';
import { type Column, DataTable, type Filter } from './DataTable';
import { DeleteRecord } from './DeleteRecord';
import { Notice } from './Notice';
import { Page, Panel } from './Page';
import { Button } from './ui/Button';

interface Props<Row extends { id: number; name: string }, Links extends object> {
  title: string;
  one: string;
  many: string;
  icon: LucideIcon;
  /** Says what to add, when there are none. */
  emptyText: string;
  api: Pick<RecordApi<Row, Links>, 'useAll' | 'useOne' | 'useDelete'>;
  columns: Column<Row>[];
  firstSort: string;
  filter?: Filter<Row>;
  describeDelete: (links: Links) => string;
  /** The form that adds a record, or edits the one it's given. */
  form: (record: Row | undefined, close: () => void) => ReactNode;
}

type Open<Row> = { kind: 'add' } | { kind: 'edit' | 'delete'; record: Row };

/** A section with a table of records, and adding, editing and deleting them. */
export function RecordsPage<Row extends { id: number; name: string }, Links extends object>(props: Props<Row, Links>) {
  const { title, one, many, icon, emptyText, api, describeDelete, form } = props;
  const { data, error, refetch } = api.useAll();
  const [open, setOpen] = useState<Open<Row> | null>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const deleted = useRef(false);
  const close = () => setOpen(null);
  const add = () => setOpen({ kind: 'add' });
  const edit = useCallback((record: Row) => setOpen({ kind: 'edit', record }), []);
  const remove = useCallback((record: Row) => {
    deleted.current = false;
    setOpen({ kind: 'delete', record });
  }, []);

  return (
    <Page
      title={title}
      action={
        <Button ref={addButton} onClick={add}>
          Add {one}
        </Button>
      }
    >
      <Panel>
        {data?.length ? (
          <DataTable
            rows={data}
            columns={props.columns}
            firstSort={props.firstSort}
            filter={props.filter}
            one={one}
            many={many}
            onEdit={edit}
            onDelete={remove}
          />
        ) : data ? (
          <Notice icon={icon} title={`No ${many} yet`} text={emptyText}>
            <Button onClick={add}>Add your first {one}</Button>
          </Notice>
        ) : error ? (
          <Notice icon={CircleAlert} title={`Your ${many} can't be shown`} text={error.message}>
            <Button onClick={() => void refetch()}>Try again</Button>
          </Notice>
        ) : (
          <p className="py-16 text-center text-quiet">Loading {many}</p>
        )}
      </Panel>

      {open?.kind === 'add' && form(undefined, close)}
      {open?.kind === 'edit' && form(open.record, close)}
      {open?.kind === 'delete' && (
        <DeleteRecord
          record={open.record}
          kind={one}
          api={api}
          describe={describeDelete}
          onClose={close}
          onDeleted={() => {
            deleted.current = true;
          }}
          // The row's button goes with the row, and the focus shouldn't be lost with it
          focusAfter={() => (deleted.current ? addButton.current : null)}
        />
      )}
    </Page>
  );
}
