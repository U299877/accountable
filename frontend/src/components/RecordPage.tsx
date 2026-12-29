import { CircleAlert } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { ApiError } from '../api/client';
import type { OneResult, RecordApi } from '../api/records';
import { NotFoundPage } from '../pages/NotFoundPage';
import { DeleteRecord } from './DeleteRecord';
import { Notice } from './Notice';
import { Page, Panel, type Section } from './Page';
import { Button } from './ui/Button';

interface Props<
  Row extends { id: number; name: string },
  Links extends object,
  Details extends Row & { links: Links },
> {
  section: Section;
  /** What it's called, such as "contact". */
  one: string;
  api: Pick<RecordApi<Row, Links>, 'useDelete'> & {
    useOne: (id: number) => OneResult<Details>;
  };
  label?: (record: Details) => ReactNode;
  describeDelete: (links: Links) => string;
  editForm: (record: Details, close: () => void) => ReactNode;
  children: (record: Details) => ReactNode;
}

/** One record's own page, with edit and delete (R4). */
export function RecordPage<
  Row extends { id: number; name: string },
  Links extends object,
  Details extends Row & { links: Links },
>(props: Props<Row, Links, Details>) {
  const { id = '' } = useParams();
  if (!/^[1-9]\d{0,8}$/.test(id)) return <NotFoundPage section={props.section} one={props.one} />;
  // A new key for each record, so that nothing left open on one shows on the next
  return <ExistingRecord key={id} id={Number(id)} {...props} />;
}

function ExistingRecord<
  Row extends { id: number; name: string },
  Links extends object,
  Details extends Row & { links: Links },
>(props: Props<Row, Links, Details> & { id: number }) {
  const { id, section, one, api, label, describeDelete, editForm, children } = props;
  const { data, error, refetch } = api.useOne(id);
  const [open, setOpen] = useState<'edit' | 'delete' | null>(null);
  const navigate = useNavigate();
  const close = () => setOpen(null);

  if (error instanceof ApiError && error.status === 404) return <NotFoundPage section={section} one={one} />;
  if (!data) {
    return (
      <Page title={section.title} section={section}>
        <Panel>
          {error ? (
            <Notice icon={CircleAlert} title={`This ${one} can't be shown`} text={error.message}>
              <Button onClick={() => void refetch()}>Try again</Button>
            </Notice>
          ) : (
            <p className="py-16 text-center text-quiet">Loading</p>
          )}
        </Panel>
      </Page>
    );
  }
  return (
    <Page
      title={data.name}
      section={section}
      label={label?.(data)}
      action={
        <>
          <Button look="white" onClick={() => setOpen('edit')}>
            Edit
          </Button>
          <Button look="white" onClick={() => setOpen('delete')}>
            Delete
          </Button>
        </>
      }
    >
      {children(data)}
      {open === 'edit' && editForm(data, close)}
      {open === 'delete' && (
        <DeleteRecord
          record={data}
          kind={one}
          api={api}
          describe={describeDelete}
          onClose={close}
          // Replaced, so that going back doesn't lead to a record that's gone
          onDeleted={() => void navigate(section.to, { replace: true })}
        />
      )}
    </Page>
  );
}
