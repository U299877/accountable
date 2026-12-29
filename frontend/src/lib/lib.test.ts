import { expect, test } from 'vitest';
import { contactDeleteMessage, dealDeleteMessage, organizationDeleteMessage } from './deleteMessages';
import { email, parseCents, typedCents, website } from './fields';
import {
  countOf,
  daysBetween,
  formatDate,
  formatDay,
  formatMonth,
  formatShortMoney,
  formatMoment,
  formatMoney,
  formatTotal,
  shortWebsite,
  today,
  typedMoment,
} from './format';
import { fieldsForStage } from './stages';
import { readSettings } from './tableSettings';

test('totals are in whole dollars', () => {
  expect([0, 1_250_000, 49, 50, 99_999_999_999].map(formatTotal)).toEqual([
    '$0',
    '$12,500',
    '$0',
    '$1',
    '$1,000,000,000',
  ]);
});

test('numbers agree with their words', () => {
  expect([0, 1, 2, 1200].map((count) => countOf(count, 'contact'))).toEqual([
    '0 contacts',
    '1 contact',
    '2 contacts',
    '1,200 contacts',
  ]);
});

test('websites are shown without their scheme', () => {
  expect(['https://example.com', 'HTTP://example.com/', 'https://example.com/a/b'].map(shortWebsite)).toEqual([
    'example.com',
    'example.com',
    'example.com/a/b',
  ]);
});

test.each([
  [3, 2, 'Its 3 contacts and 2 deals will be kept, with no organization.'],
  [1, 1, 'Its 1 contact and 1 deal will be kept, with no organization.'],
  [0, 1, 'Its 1 deal will be kept, with no organization.'],
  [2, 0, 'Its 2 contacts will be kept, with no organization.'],
  [0, 0, 'It has no contacts or deals.'],
])('deleting an organization with %i contacts and %i deals', (contacts, deals, message) => {
  expect(organizationDeleteMessage({ contacts, deals })).toBe(message);
});

test("a table's settings come from its address, and nonsense is ignored", () => {
  const read = (address: string) => readSettings(new URLSearchParams(address), ['name', 'industry'], 'name');
  expect(read('')).toEqual({ search: '', sort: { id: 'name', desc: false }, page: 1 });
  expect(read('search=bell&sort=-industry&page=3')).toEqual({
    search: 'bell',
    sort: { id: 'industry', desc: true },
    page: 3,
  });
  for (const wrong of ['sort=secret&page=-1', 'sort=-&page=x', 'sort=&page=1.5']) expect(read(wrong)).toEqual(read(''));
});

test('money shows cents only when there are some', () => {
  expect([0, 1_250_000, 9_995, 9_950, 5, 99_999_999_999].map(formatMoney)).toEqual([
    '$0',
    '$12,500',
    '$99.95',
    '$99.50',
    '$0.05',
    '$999,999,999.99',
  ]);
});

test('dates are the same day in every time zone', () => {
  expect(['2027-03-14', '2027-01-01', '2028-02-29', '2027-12-31'].map(formatDate)).toEqual([
    'Mar 14, 2027',
    'Jan 1, 2027',
    'Feb 29, 2028',
    'Dec 31, 2027',
  ]);
});

test("today is this computer's date, just before and after midnight", () => {
  expect(today(new Date(2027, 11, 31, 23, 59, 59))).toBe('2027-12-31');
  expect(today(new Date(2028, 0, 1, 0, 0, 0))).toBe('2028-01-01');
});

test.each([
  ['12500', 1_250_000],
  ['12,500', 1_250_000],
  [' $1,234,567.89 ', 123_456_789],
  ['99.9', 9_990],
  ['.5', 50],
  ['0', 0],
  ['19.99', 1_999],
  ['999,999,999.99', 99_999_999_999],
])('%s is an amount', (typed, cents) => {
  expect(parseCents(typed)).toBe(cents);
  expect(parseCents(typedCents(cents))).toBe(cents);
});

test.each(['', '$', '.', '-5', '1,5', '12,50', '1.234', '1.', 'ten', '1e5', '1 000'])(
  '%s is not an amount',
  (typed) => {
    expect(parseCents(typed)).toBeNull();
  },
);

test.each([
  [2, 5, 'Their 2 deals will be kept, with no main contact. The 5 activities logged on them will be deleted.'],
  [1, 0, 'Their 1 deal will be kept, with no main contact.'],
  [0, 1, 'The 1 activity logged on them will be deleted.'],
  [0, 0, 'They have no deals or activities.'],
])('deleting a contact with %i deals and %i activities', (deals, activities, message) => {
  expect(contactDeleteMessage({ deals, activities })).toBe(message);
});

test.each([
  [4, 'The 4 activities logged on it and its stage history will be deleted.'],
  [1, 'The 1 activity logged on it and its stage history will be deleted.'],
  [0, 'Its stage history will be deleted.'],
])('deleting a deal with %i activities', (activities, message) => {
  expect(dealDeleteMessage({ activities })).toBe(message);
});

const TODAY = '2027-03-10';
const OPEN = { stage: 'proposal', probability: '42', close_date: '2027-05-01' } as const;
const WON = { stage: 'won', probability: '100', close_date: '2027-01-05' } as const;

test.each([
  ['a new open stage takes its probability and keeps the date', 'negotiation', OPEN, {}, ['60', '2027-05-01']],
  ['closing takes today', 'won', OPEN, {}, ['100', TODAY]],
  ['from Won to Lost takes today', 'lost', WON, {}, ['0', TODAY]],
  ['reopening clears the date', 'new', WON, {}, ['5', '']],
  ['what was typed wins', 'negotiation', OPEN, { probability: '80', close_date: '2027-06-01' }, ['80', '2027-06-01']],
  ['a date typed as blank stays blank', 'negotiation', OPEN, { close_date: '' }, ['60', '']],
  ['Won and Lost have fixed probabilities', 'lost', OPEN, { probability: '80' }, ['0', TODAY]],
  ['going back to the first stage brings back what it had', 'proposal', OPEN, {}, ['42', '2027-05-01']],
] as const)("the form's fields follow its stage: %s", (_name, stage, start, typed, [probability, close_date]) => {
  expect(fieldsForStage(stage, start, typed, TODAY)).toEqual({ probability, close_date });
});

test('emails and websites are checked while typing, and can be blank', () => {
  const accepted = (check: ReturnType<typeof email>, typed: string[]) =>
    typed.filter((text) => check.safeParse(text).success);
  const emails = ['', ' ada+crm@mail.example.co.uk ', 'ada', 'ada@example', 'a b@example.com', 'ada@.com', 'a@b@c.com'];
  expect(accepted(email(), emails)).toEqual(emails.slice(0, 2));
  const sites = ['', 'example.com', 'HTTPS://www.example.com/a?b=http://c', 'example.com:8080', 'example.com?a=1'];
  const wrong = [
    'none',
    'javascript:alert(1)',
    'ftp://example.com',
    'mailto:ada@example.com',
    'ada@example.com',
    'exam ple.com',
  ];
  expect(accepted(website(), [...sites, ...wrong])).toEqual(sites);
});

test("moments are in this computer's time, and today says so", () => {
  const now = new Date(2027, 2, 14, 23, 59);
  const show = (date: Date) => formatMoment(date.toISOString(), now).replace(/\s/g, ' ');
  expect(show(new Date(2027, 2, 14, 9, 40))).toBe('Today, 9:40 AM');
  expect(show(new Date(2027, 2, 13, 23, 59))).toBe('Mar 13, 2027, 11:59 PM');
  expect(typedMoment(new Date(2027, 2, 4, 9, 5))).toBe('2027-03-04T09:05');
});

test('the dashboard says dates and money in short', () => {
  expect(formatDay('2027-03-14')).toBe('Sunday, March 14, 2027');
  expect([formatMonth('2027-01-01'), formatMonth('2026-12-01', 'long')]).toEqual(['Jan', 'December 2026']);
  expect([0, 4_000_000, 125_000_000, 9_999].map(formatShortMoney)).toEqual(['$0', '$40K', '$1.3M', '$100']);
  expect(daysBetween('2028-02-28', '2028-03-01')).toBe(2);
  expect(daysBetween('2027-01-01', '2026-12-31')).toBe(-1);
  // Across a change of the clocks
  expect(daysBetween('2027-03-01', '2027-04-01')).toBe(31);
});
