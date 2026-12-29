import {
  columnFilteringFeature,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFn_includesString,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSortingFeature,
  tableFeatures,
  useTable,
} from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Pencil, Search, SearchX, Trash2, X } from 'lucide-react';
import { memo, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { countOf } from '../lib/format';
import { useTableSettings } from '../lib/tableSettings';
import { Notice } from './Notice';
import { Button, IconButton } from './ui/Button';

export const PAGE_SIZE = 50;

export interface Column<Row> {
  id: string;
  heading: string;
  /** What the column is searched and sorted by. Null is blank, which sorts last both ways. */
  value: (row: Row) => string | number | null;
  /** What it's sorted by, if that isn't its value, such as a stage's place in the pipeline. */
  order?: (row: Row) => number;
  /** What it shows, if that's more than the value. */
  show?: (row: Row) => ReactNode;
  searched?: boolean;
  /** Lines figures up on the right, in the number font. */
  numeric?: boolean;
  /** Its width class: a share of the table, or fixed for figures, which must never be cut off. */
  width?: string;
}

/** Buttons above the table that show only some of the rows, each with its count (T5). */
export interface Filter<Row> {
  /** Its name in the address. */
  name: string;
  label: string;
  value: (row: Row) => string;
  /** `noun` is what these rows are called, such as "leads". */
  options: { value: string; label: string; noun: string }[];
}

interface Props<Row> {
  rows: Row[];
  /** Keep this outside the component, so the table isn't worked out again each time. */
  columns: Column<Row>[];
  firstSort: string;
  filter?: Filter<Row>;
  one: string;
  many: string;
  /** Keep these two the same between renders, so that rows aren't drawn again. */
  onEdit: (row: Row) => void;
  onDelete: (row: Row) => void;
}

const features = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  rowPaginationFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  filterFns: { includesString: filterFn_includesString },
});

const collator = new Intl.Collator('en', { sensitivity: 'base', numeric: true });
const compare = (a: unknown, b: unknown) =>
  typeof a === 'number' && typeof b === 'number' ? a - b : collator.compare(String(a), String(b));

/**
 * The text in the search box. The table keeps it, because the address changes a moment after each
 * key press. It follows the address only when something else changed it, such as going back.
 */
function useSearchText({ search, typed, visit }: ReturnType<typeof useTableSettings>) {
  const [text, setText] = useState(search);
  const [address, setAddress] = useState({ search, typed, visit });
  if (address.search !== search || address.typed !== typed || address.visit !== visit) {
    setAddress({ search, typed, visit });
    if (!typed) setText(search);
  }
  return [text, setText] as const;
}

/** A table with a search box, sorting by heading, and 50 rows a page (T1 to T4). */
export function DataTable<Row extends { id: number; name: string }>(props: Props<Row>) {
  const { rows, columns, firstSort, filter, one, many, onEdit, onDelete } = props;
  const settings = useTableSettings(
    columns.map((column) => column.id),
    firstSort,
    filter,
  );
  const { sort } = settings;
  const [text, setText] = useSearchText(settings);
  const search = text.trim();
  // A new search starts from the first page, before the address says so
  const page = text === settings.search ? settings.page : 1;

  function type(value: string) {
    setText(value);
    settings.typeSearch(value);
  }

  const chosen = filter?.options.find((option) => option.value === settings.filter);
  const shown = useMemo(
    () => (filter && settings.filter ? rows.filter((row) => filter.value(row) === settings.filter) : rows),
    [rows, filter, settings.filter],
  );

  const tableColumns = useMemo(
    () =>
      columns.map((column) => ({
        id: column.id,
        // The table puts undefined last in both directions
        accessorFn: (row: Row) => column.value(row) ?? undefined,
        sortUndefined: 'last' as const,
        sortFn: (a: { original: Row }, b: { original: Row }) => {
          const by = column.order ?? column.value;
          return compare(by(a.original), by(b.original));
        },
        enableGlobalFilter: column.searched ?? false,
      })),
    [columns],
  );
  const sorting = useMemo(() => [{ id: sort.id, desc: sort.desc }], [sort.id, sort.desc]);
  const table = useTable({
    features,
    data: shown,
    columns: tableColumns,
    getRowId: (row: Row) => String(row.id),
    state: { globalFilter: search, sorting, pagination: { pageIndex: page - 1, pageSize: PAGE_SIZE } },
    globalFilterFn: 'includesString',
    // Otherwise a column is left out of the search when its first row is blank
    getColumnCanGlobalFilter: () => true,
    autoResetPageIndex: false,
  });

  const matches = table.getFilteredRowModel().rows.length;
  const pages = Math.max(1, Math.ceil(matches / PAGE_SIZE));
  // The last page can empty out after a delete, or an old bookmark can point past the end
  const { setPage } = settings;
  const tooFar = page > pages;
  useEffect(() => {
    if (tooFar) setPage(pages);
  });
  const total = countOf(rows.length, one, many);

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <SearchBox label={`Search ${many}`} text={text} onType={type} />
          {filter && (
            <div role="group" aria-label={filter.label} className="flex gap-1">
              {[{ value: '', label: 'All' }, ...filter.options].map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={settings.filter === value}
                  onClick={() => settings.setFilter(value)}
                  className="rounded-[10px] px-3 py-2 text-sm font-semibold text-quiet hover:bg-page aria-pressed:bg-midnight aria-pressed:text-white"
                >
                  {label}{' '}
                  <span className="figures text-[13px] font-normal">
                    {value ? rows.filter((row) => filter.value(row) === value).length : rows.length}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
        <p role="status" className="text-sm whitespace-nowrap text-quiet">
          {search || chosen ? `${matches.toLocaleString('en-US')} of ${total}` : total}
        </p>
      </div>

      {matches === 0 && !search ? (
        <Notice
          icon={SearchX}
          title={`No ${chosen?.noun} yet`}
          text={`They'll show here once a ${one} has this status.`}
        >
          <Button look="plain" onClick={() => settings.setFilter('')}>
            Show all {many}
          </Button>
        </Notice>
      ) : matches === 0 ? (
        <Notice
          icon={SearchX}
          title={`No ${chosen?.noun ?? many} match “${search}”`}
          text="Check the spelling, or try part of a word."
        >
          <Button look="plain" onClick={settings.clearSearch}>
            Clear search
          </Button>
        </Notice>
      ) : (
        <table className="w-full table-fixed">
          <colgroup>
            {columns.map((column) => (
              <col key={column.id} className={column.width} />
            ))}
            <col className="w-19" />
          </colgroup>
          <thead>
            <tr>
              {columns.map((column) => {
                const sorted = sort.id === column.id;
                const Arrow = sort.desc ? ArrowDown : ArrowUp;
                return (
                  <th
                    key={column.id}
                    scope="col"
                    aria-sort={sorted ? (sort.desc ? 'descending' : 'ascending') : undefined}
                    className="pb-2 align-bottom"
                  >
                    <button
                      type="button"
                      onClick={() => settings.sortBy(column.id)}
                      className={`flex w-full items-center gap-1 rounded-md px-1.5 py-1 text-[13px] xl:px-2.5 font-semibold hover:text-midnight ${
                        column.numeric ? 'flex-row-reverse text-right' : 'text-left'
                      } ${sorted ? 'text-midnight' : 'text-quiet'}`}
                    >
                      {column.heading}
                      {/* Always takes its space, so headings don't jump */}
                      <Arrow size={14} aria-hidden className={`shrink-0 ${sorted ? '' : 'invisible'}`} />
                    </button>
                  </th>
                );
              })}
              <th scope="col">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {table.getRowModel().rows.map(({ original: row }) => (
              <TableRow key={row.id} row={row} columns={columns} onEdit={onEdit} onDelete={onDelete} />
            ))}
          </tbody>
        </table>
      )}

      {pages > 1 && (
        <nav aria-label="Pages" className="mt-4 flex items-center justify-end gap-2 text-sm">
          <IconButton
            label="Previous page"
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
            className="disabled:opacity-35"
          >
            <ChevronLeft size={18} aria-hidden />
          </IconButton>
          <span>
            Page <span className="figures">{page}</span> of <span className="figures">{pages}</span>
          </span>
          <IconButton
            label="Next page"
            disabled={page >= pages}
            onClick={() => setPage(page + 1)}
            className="disabled:opacity-35"
          >
            <ChevronRight size={18} aria-hidden />
          </IconButton>
        </nav>
      )}
    </>
  );
}

function SearchBox({ label, text, onType }: { label: string; text: string; onType: (text: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="relative w-[320px]">
      <Search size={17} aria-hidden className="absolute top-1/2 left-3 -translate-y-1/2 text-quiet" />
      <input
        ref={input}
        type="text"
        role="searchbox"
        aria-label={label}
        placeholder={label}
        value={text}
        onChange={(event) => onType(event.target.value)}
        className="field px-9.5"
      />
      {text && (
        <IconButton
          label="Clear"
          onClick={() => {
            onType('');
            input.current?.focus();
          }}
          className="absolute top-1/2 right-1.5 size-7 -translate-y-1/2"
        >
          <X size={16} aria-hidden />
        </IconButton>
      )}
    </div>
  );
}

interface RowProps<Row> {
  row: Row;
  columns: Column<Row>[];
  onEdit: (row: Row) => void;
  onDelete: (row: Row) => void;
}

/** Remembered, so that a search or sort draws only the rows that weren't there before (S5). */
const TableRow = memo(function TableRow<Row extends { id: number; name: string }>({
  row,
  columns,
  onEdit,
  onDelete,
}: RowProps<Row>) {
  return (
    <tr className="border-t border-hairline hover:bg-page/60">
      {columns.map((column) => {
        const value = column.value(row);
        return (
          <td
            key={column.id}
            title={typeof value === 'string' ? value : undefined}
            className={`px-1.5 py-3 xl:px-2.5 ${column.numeric ? 'figures text-right wrap-anywhere' : ''}`}
          >
            {column.numeric ? (
              (column.show?.(row) ?? value)
            ) : (
              // Long text wraps onto a second line, and the rest shows on hover
              <div className="line-clamp-2 wrap-anywhere">{column.show ? column.show(row) : value}</div>
            )}
          </td>
        );
      })}
      <td className="py-1.5 pr-1">
        <div className="flex justify-end gap-0.5">
          <IconButton label={`Edit ${row.name}`} onClick={() => onEdit(row)}>
            <Pencil size={16} aria-hidden />
          </IconButton>
          <IconButton
            label={`Delete ${row.name}`}
            onClick={() => onDelete(row)}
            className="hover:bg-raspberry-pale hover:text-raspberry-dark"
          >
            <Trash2 size={16} aria-hidden />
          </IconButton>
        </div>
      </td>
    </tr>
  );
}) as <Row extends { id: number; name: string }>(props: RowProps<Row>) => ReactNode;
