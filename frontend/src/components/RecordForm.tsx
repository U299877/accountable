import { Dialog } from '@base-ui/react/dialog';
import { zodResolver } from '@hookform/resolvers/zod';
import { X } from 'lucide-react';
import { type KeyboardEvent, type ReactNode, type SubmitEvent, useEffect, useRef, useState } from 'react';
import { type DefaultValues, type FieldValues, FormProvider, type Path, type Resolver, useForm } from 'react-hook-form';
import { useBlocker } from 'react-router';
import type { z } from 'zod';
import { ApiError } from '../api/client';
import { Problem } from './Problem';
import { Button, IconButton } from './ui/Button';
import { ConfirmDialog } from './ui/ConfirmDialog';

interface Props<Values extends FieldValues> {
  title: string;
  /** What the save button says, such as "Add organization". */
  action: string;
  schema: z.ZodType<Values, Values>;
  /** What the fields start with. */
  start: Values;
  /** Saves the fields that were changed. If it fails, the form stays open and says why. */
  onSave: (changed: Partial<Values>, all: Values) => Promise<unknown>;
  onClose: () => void;
  children: ReactNode;
}

/** A form over the current screen, for adding or editing a record (F1, F2). */
export function RecordForm<Values extends FieldValues>(props: Props<Values>) {
  const { title, action, schema, onSave, onClose, children } = props;
  // Kept from when the form opened, because the time now or fresh data could change it
  const [start] = useState(props.start);
  const form = useForm<Values>({
    resolver: zodResolver(schema) as unknown as Resolver<Values>,
    defaultValues: start as DefaultValues<Values>,
  });
  const { isSubmitting, errors } = form.formState;
  const saving = useRef(false);
  const [asking, setAsking] = useState(false);

  // Compared with the start, so something typed and then undone doesn't count.
  const changes = (values: Values) =>
    Object.fromEntries(Object.entries(values).filter(([name, value]) => value !== start[name])) as Partial<Values>;
  const isChanged = () => Object.keys(changes(form.getValues())).length > 0;

  const leaving = useBlocker(
    ({ currentLocation, nextLocation }) => currentLocation.pathname !== nextLocation.pathname && isChanged(),
  );

  useEffect(() => {
    // The browser asks before a refresh or closing the tab
    const warn = (event: BeforeUnloadEvent) => {
      if (isChanged()) event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  });

  function close() {
    if (saving.current) return;
    if (isChanged()) setAsking(true);
    else onClose();
  }

  async function save(values: Values) {
    // A second press of Enter
    if (saving.current) return;
    saving.current = true;
    const changed = changes(values);
    try {
      if (Object.keys(changed).length > 0) await onSave(changed, values);
      onClose();
    } catch (error) {
      const message = error instanceof ApiError ? error.message : 'Something went wrong. Try again.';
      const field = error instanceof ApiError ? error.field : null;
      if (field && field in start) form.setError(field as Path<Values>, { message }, { shouldFocus: true });
      else form.setError('root', { message });
    } finally {
      saving.current = false;
    }
  }

  /** Enter makes a new line in a long text field, so there it's Ctrl or Cmd with Enter. */
  function saveFromTextArea(event: KeyboardEvent<HTMLFormElement>) {
    if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey)) return;
    event.preventDefault();
    event.currentTarget.requestSubmit();
  }

  function submit(event: SubmitEvent<HTMLFormElement>) {
    // A date that's half typed reads as blank, and would be saved as no date
    const unfinished = [...event.currentTarget.querySelectorAll('input')].find((input) => input.validity.badInput);
    if (!unfinished) return void form.handleSubmit(save)(event);
    event.preventDefault();
    form.setError(unfinished.name as Path<Values>, { message: 'Enter a real date.' }, { shouldFocus: true });
  }

  return (
    <Dialog.Root open onOpenChange={(open) => !open && close()}>
      <Dialog.Portal>
        <Dialog.Backdrop className="overlay z-20" />
        <Dialog.Popup className="dialog z-20 max-w-[540px]">
          <Dialog.Title className="mb-5 pr-8 text-[21px] leading-tight font-semibold tracking-tight">{title}</Dialog.Title>
          <FormProvider {...form}>
            <form noValidate onSubmit={submit} onKeyDown={saveFromTextArea}>
              <div className="grid gap-4.5">{children}</div>
              {errors.root?.message && <Problem>{errors.root.message}</Problem>}
              <div className="mt-6 flex justify-end gap-2.5">
                <Button look="plain" onClick={close}>
                  Cancel
                </Button>
                <Button type="submit" aria-disabled={isSubmitting}>
                  {action}
                </Button>
              </div>
            </form>
          </FormProvider>
          {/* Last, so that the first field gets the focus */}
          <IconButton label="Close" onClick={close} className="absolute top-5 right-5">
            <X size={18} aria-hidden />
          </IconButton>
        </Dialog.Popup>
      </Dialog.Portal>
      {(asking || leaving.state === 'blocked') && (
        <ConfirmDialog
          title="Discard your changes?"
          cancel="Keep editing"
          confirm="Discard changes"
          onCancel={() => {
            setAsking(false);
            leaving.reset?.();
          }}
          onConfirm={() => {
            onClose();
            leaving.proceed?.();
          }}
        >
          What you typed hasn't been saved.
        </ConfirmDialog>
      )}
    </Dialog.Root>
  );
}
