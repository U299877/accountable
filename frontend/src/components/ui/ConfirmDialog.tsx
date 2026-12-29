import { AlertDialog } from '@base-ui/react/alert-dialog';
import { type ReactNode, useRef } from 'react';
import { Button } from './Button';

interface Props {
  title: string;
  children: ReactNode;
  /** The safe choice, which has the focus (F8). */
  cancel: string;
  confirm: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  /** What gets the focus afterwards, if it isn't what had it before. */
  focusAfter?: () => HTMLElement | null;
}

/** Asks before something that can't be undone. */
export function ConfirmDialog({ title, children, cancel, confirm, busy, onCancel, onConfirm, focusAfter }: Props) {
  const safe = useRef<HTMLButtonElement>(null);
  return (
    <AlertDialog.Root open onOpenChange={(open) => !open && onCancel()}>
      <AlertDialog.Portal>
        {/* Shown over a form too, which Base UI would leave out */}
        <AlertDialog.Backdrop forceRender className="overlay z-30" />
        <AlertDialog.Popup
          className="dialog z-30 max-w-[440px]"
          initialFocus={safe}
          finalFocus={() => focusAfter?.() ?? true}
        >
          <AlertDialog.Title className="text-[19px] leading-snug font-semibold tracking-tight wrap-anywhere">
            {title}
          </AlertDialog.Title>
          <AlertDialog.Description render={<div className="mt-2" />}>{children}</AlertDialog.Description>
          <div className="mt-6 flex justify-end gap-2.5">
            <Button ref={safe} look="plain" onClick={onCancel}>
              {cancel}
            </Button>
            <Button look="danger" disabled={busy} onClick={onConfirm}>
              {confirm}
            </Button>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
