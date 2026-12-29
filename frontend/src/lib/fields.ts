import { z } from 'zod';

/** Text with the spaces around it removed, up to the length the backend accepts (F4, F5). */
export const text = (label: string, limit: number) =>
  z
    .string()
    .trim()
    .max(limit, `${label} can be up to ${limit.toLocaleString('en-US')} characters.`);

export const requiredText = (label: string, limit: number) => text(label, limit).min(1, `${label} is required.`);

// Mistakes in these are caught while the form is open. The backend checks them again, more
// strictly for websites, and what it says is shown beside the field too.
export const email = () =>
  text('Email', 500).refine(
    (typed) => typed === '' || /^[^@\s]+@[^@\s.]+(\.[^@\s.]+)+$/.test(typed),
    'Enter an email address like name@example.com.',
  );

export const website = () =>
  text('Website', 500).refine(
    (typed) => typed === '' || /^(https?:\/\/)?[^\s/@:?#]+\.[^\s/@:?#]+(:\d+)?([/?#]\S*)?$/i.test(typed),
    'Enter a website like example.com. Only http and https addresses work.',
  );

/** A record chosen in a picker, or null for none. Text that isn't a choice is refused. */
export const link = (one: string) =>
  z.number({ error: `Choose ${one} from the list, or clear this field.` }).nullable();

const MOST_CENTS = 99_999_999_999;

/**
 * Turns a typed amount such as "12,500", "$99.95" or ".5" into cents, or null if it isn't one.
 * Commas must be in the right places, so that "1,5" isn't taken for 15.
 */
export function parseCents(typed: string): number | null {
  const amount = typed.trim().replace(/^\$\s*/, '');
  if (!/^(\d+|\d{1,3}(,\d{3})+)?(\.\d{1,2})?$/.test(amount) || !/\d/.test(amount)) return null;
  const [dollars, cents = ''] = amount.replaceAll(',', '').split('.');
  return Number(dollars) * 100 + Number(cents.padEnd(2, '0'));
}

/** Cents as they're typed in a form, such as "12,500" or "99.95". */
export const typedCents = (cents: number) =>
  (cents / 100).toLocaleString('en-US', { minimumFractionDigits: cents % 100 === 0 ? 0 : 2 });

export const money = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required.`)
    .refine((typed) => typed === '' || parseCents(typed) !== null, 'Enter an amount like 12,500 or 99.95.')
    .refine((typed) => (parseCents(typed) ?? 0) <= MOST_CENTS, `${label} can be up to $999,999,999.99.`);

export const percentage = (label: string) =>
  z
    .string()
    .trim()
    .refine(
      (typed) => /^\d{1,3}$/.test(typed) && Number(typed) <= 100,
      `${label} must be a whole number from 0 to 100.`,
    );
