const wholeDollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const dollarsAndCents = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const number = new Intl.NumberFormat('en-US');
// A plain date has no time zone, so it's read and shown in the same one.
const day = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

/** One deal's value in cents, such as $12,500. Cents show only when there are some (G7). */
export const formatMoney = (cents: number) => (cents % 100 === 0 ? wholeDollars : dollarsAndCents).format(cents / 100);

/** A total in cents, shown in whole dollars. */
export const formatTotal = (cents: number) => wholeDollars.format(cents / 100);

/** A plain date such as 2027-03-14, shown as Mar 14, 2027 (G8). */
export const formatDate = (date: string) => day.format(plainDate(date));

const weekday = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});
const shortMonth = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' });
const longMonth = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const compact = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumFractionDigits: 1,
});

const plainDate = (date: string) => new Date(`${date}T00:00:00Z`);

/** Cents as a chart's axis shows them, such as $40K. */
export const formatShortMoney = (cents: number) => compact.format(cents / 100);

/** A plain date in full, such as Sunday, March 14, 2027. */
export const formatDay = (date: string) => weekday.format(plainDate(date));

/** The month of a plain date, such as Mar or March 2027. */
export const formatMonth = (date: string, length: 'short' | 'long' = 'short') =>
  (length === 'short' ? shortMonth : longMonth).format(plainDate(date));

/** How many days after the first date the second one is. */
export const daysBetween = (first: string, second: string) =>
  Math.round((plainDate(second).getTime() - plainDate(first).getTime()) / 86_400_000);

const time = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' });

/** A moment in this computer's own time, such as "Today, 9:40 AM" or "Mar 14, 2027, 4:20 PM". */
export function formatMoment(moment: string, now = new Date()): string {
  const date = new Date(moment);
  const day = today(date);
  return `${day === today(now) ? 'Today' : formatDate(day)}, ${time.format(date)}`;
}

/** A moment as a date and time field holds it, in this computer's own time. */
export function typedMoment(date: Date): string {
  const two = (value: number) => String(value).padStart(2, '0');
  return `${today(date)}T${two(date.getHours())}:${two(date.getMinutes())}`;
}

/** Today on this computer, as a plain date. */
export function today(now = new Date()): string {
  const two = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

/** A number with its word, such as "1 contact" or "1,200 contacts". */
export const countOf = (count: number, one: string, many = `${one}s`) =>
  `${number.format(count)} ${count === 1 ? one : many}`;

/** A web address without its scheme, which is how people say it. */
export const shortWebsite = (website: string) => website.replace(/^https?:\/\//i, '').replace(/\/$/, '');
