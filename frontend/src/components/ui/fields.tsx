import { Combobox } from '@base-ui/react/combobox';
import { Check, ChevronDown, X } from 'lucide-react';
import { type ComponentProps, type KeyboardEvent, type ReactNode, useId } from 'react';
import { useController, useFormContext } from 'react-hook-form';

// The fields inside a RecordForm. Each has its label above it and its error below it.

interface FieldProps {
  name: string;
  label: string;
  required?: boolean;
}

function useField(name: string) {
  const id = useId();
  const { getFieldState, formState } = useFormContext();
  const { error } = getFieldState(name, formState);
  return {
    id,
    error: error?.message,
    attributes: { id, 'aria-invalid': Boolean(error), 'aria-describedby': error ? `${id}-error` : undefined },
  };
}

function Labeled({
  id,
  label,
  required,
  error,
  children,
}: Omit<FieldProps, 'name'> & { id: string; error?: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1.5 flex justify-between text-sm font-semibold">
        {label}
        {required && (
          <span aria-hidden className="font-normal text-quiet">
            Required
          </span>
        )}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-sm font-medium text-raspberry-dark">
          {error}
        </p>
      )}
    </div>
  );
}

type TextProps = FieldProps & {
  multiline?: boolean;
  /** Shown inside the field, such as $ or %. */
  before?: string;
  after?: string;
  /** Called when someone types in it, and not when the form fills it in. */
  onTyped?: (value: string) => void;
} & Pick<ComponentProps<'input'>, 'type' | 'placeholder' | 'inputMode' | 'readOnly' | 'max'>;

/** Enter makes a new line in a field with several, so there it's Ctrl or Cmd with Enter that saves (F1). */
function saveFromTextArea(event: KeyboardEvent<HTMLTextAreaElement>) {
  if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey)) return;
  event.preventDefault();
  event.currentTarget.form?.requestSubmit();
}

export function TextField({ name, label, required, multiline, before, after, onTyped, ...props }: TextProps) {
  const { id, error, attributes } = useField(name);
  const { register } = useFormContext();
  const registered = register(name, { onChange: (event) => onTyped?.(event.target.value) });
  const shared = { ...attributes, 'aria-required': required, ...registered };
  return (
    <Labeled id={id} label={label} required={required} error={error}>
      {multiline ? (
        <textarea rows={4} {...shared} onKeyDown={saveFromTextArea} className="field min-h-28 resize-y" />
      ) : (
        <div className="relative">
          {before && (
            <span className="figures absolute inset-y-0 left-3 grid place-items-center text-quiet">{before}</span>
          )}
          <input
            type="text"
            autoComplete="off"
            {...props}
            {...shared}
            className={`field read-only:bg-page ${before ? 'figures pl-7' : ''} ${after ? 'figures pr-8' : ''}`}
          />
          {after && (
            <span className="figures absolute inset-y-0 right-3 grid place-items-center text-quiet">{after}</span>
          )}
        </div>
      )}
    </Labeled>
  );
}

/** A choice from a short, fixed list. */
export function SelectField({
  name,
  label,
  options,
  onChosen,
}: FieldProps & { options: Record<string, string>; onChosen?: (value: string) => void }) {
  const { id, error, attributes } = useField(name);
  const { register } = useFormContext();
  return (
    <Labeled id={id} label={label} error={error}>
      <div className="relative">
        <select
          {...attributes}
          {...register(name, { onChange: (event) => onChosen?.(event.target.value) })}
          className="field appearance-none pr-9"
        >
          {Object.entries(options).map(([value, text]) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </select>
        <ChevronDown
          size={17}
          aria-hidden
          className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-quiet"
        />
      </div>
    </Labeled>
  );
}

export function CheckboxField({ name, label }: FieldProps) {
  const { id, error, attributes } = useField(name);
  const { register } = useFormContext();
  return (
    <div>
      <label htmlFor={id} className="flex w-fit items-center gap-2.5 font-medium">
        <input type="checkbox" {...attributes} {...register(name)} className="checkbox" />
        {label}
      </label>
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-sm font-medium text-raspberry-dark">
          {error}
        </p>
      )}
    </div>
  );
}

export interface Option {
  id: number;
  label: string;
  /** Tells apart two with the same name. */
  detail?: string | null;
}

export interface OptionGroup {
  label: string;
  items: Option[];
}

/**
 * A record chosen by typing part of its name. It can be cleared (F3).
 *
 * The field holds the record's ID, or null for none. While the text isn't a choice, it holds the
 * text itself, which `link` in lib/fields.ts refuses, so a typing mistake is never saved as none.
 */
export function PickerField({ name, label, groups, chosen }: FieldProps & { groups: OptionGroup[]; chosen?: Option }) {
  const { id, error, attributes } = useField(name);
  const {
    field: { value: held, onChange, onBlur, ref },
  } = useController({ name });
  const all = groups.flatMap((group) => group.items);
  // `chosen` is the one the record already has, for until the list has loaded
  const value = all.find((option) => option.id === held) ?? (chosen?.id === held ? chosen : null);
  const typed = typeof held === 'string' ? held : null;
  const headings = groups.length > 1;

  return (
    <Labeled id={id} label={label} error={error}>
      <Combobox.Root<Option>
        items={groups}
        value={value}
        onValueChange={(option, details) => {
          if (details.reason === 'escape-key') {
            // Escape closes the form (F1). The picker would clear the choice instead.
            details.cancel();
            details.allowPropagation();
          } else onChange(option?.id ?? null);
        }}
        inputValue={typed ?? value?.label ?? ''}
        onInputValueChange={(text, details) => {
          if (details.reason === 'input-change') onChange(text.trim() ? text : null);
        }}
        isItemEqualToValue={(option, other) => option.id === other.id}
        itemToStringLabel={(option) => option.label}
        autoHighlight
      >
        <Combobox.InputGroup className="relative">
          <Combobox.Input
            {...attributes}
            ref={ref}
            onBlur={onBlur}
            placeholder="Type to search"
            className="field pr-16"
          />
          <div className="absolute inset-y-0 right-1.5 flex items-center text-quiet">
            <Combobox.Clear
              aria-label={`Clear ${label.toLowerCase()}`}
              className="grid size-7 place-items-center rounded-lg hover:bg-midnight/8"
            >
              <X size={16} aria-hidden />
            </Combobox.Clear>
            <Combobox.Trigger
              aria-label={`Show ${label.toLowerCase()} choices`}
              className="grid size-7 place-items-center rounded-lg hover:bg-midnight/8"
            >
              <ChevronDown size={17} aria-hidden />
            </Combobox.Trigger>
          </div>
        </Combobox.InputGroup>
        <Combobox.Portal>
          <Combobox.Positioner sideOffset={6} className="z-40 outline-none">
            <Combobox.Popup className="popup max-h-[min(300px,var(--available-height))] w-(--anchor-width) overflow-y-auto">
              <Combobox.Empty className="px-3 py-2.5 text-sm text-quiet empty:hidden">No matches</Combobox.Empty>
              <Combobox.List className="p-1.5 data-empty:p-0">
                {(group: OptionGroup) => (
                  <Combobox.Group key={group.label} items={group.items}>
                    {headings && (
                      <Combobox.GroupLabel className="px-2.5 pt-2 pb-1 text-[13px] font-semibold text-quiet">
                        {group.label}
                      </Combobox.GroupLabel>
                    )}
                    <Combobox.Collection>
                      {(option: Option) => (
                        <Combobox.Item
                          key={option.id}
                          value={option}
                          className="flex cursor-pointer items-center justify-between gap-3 rounded-lg px-2.5 py-1.5 data-highlighted:bg-green-pale"
                        >
                          <span className="min-w-0">
                            <span className="block font-medium wrap-anywhere">{option.label}</span>
                            {option.detail && (
                              <span className="block text-[13px] text-quiet wrap-anywhere">{option.detail}</span>
                            )}
                          </span>
                          <Combobox.ItemIndicator>
                            <Check size={16} aria-hidden />
                          </Combobox.ItemIndicator>
                        </Combobox.Item>
                      )}
                    </Combobox.Collection>
                  </Combobox.Group>
                )}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    </Labeled>
  );
}
