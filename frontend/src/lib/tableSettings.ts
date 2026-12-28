import { useLocation, useNavigationType, useSearchParams } from 'react-router';

interface FilterChoices {
  name: string;
  options: { value: string }[];
}

/** The filter chosen in the address, or blank for all. */
export function readFilter(params: URLSearchParams, filter?: FilterChoices): string {
  const chosen = filter && params.get(filter.name);
  return filter?.options.some((option) => option.value === chosen) ? chosen! : '';
}

export const useFilter = (filter: FilterChoices) => readFilter(useSearchParams()[0], filter);

export interface TableSettings {
  search: string;
  sort: { id: string; desc: boolean };
  page: number;
}

/** Reads a table's settings from its address, such as ?search=bell&sort=-industry&page=2 */
export function readSettings(params: URLSearchParams, columns: string[], firstSort: string): TableSettings {
  const typed = params.get('sort') ?? '';
  const id = typed.replace(/^-/, '');
  const known = columns.includes(id);
  const page = Number(params.get('page'));
  return {
    search: params.get('search') ?? '',
    sort: known ? { id, desc: typed.startsWith('-') } : { id: firstSort, desc: false },
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
}

/** A table's search, filter, sort and page, kept in the address so refresh, back and bookmarks work (G2). */
export function useTableSettings(columns: string[], firstSort: string, filter?: FilterChoices) {
  const [params, setParams] = useSearchParams();
  const settings = readSettings(params, columns, firstSort);

  const location = useLocation();
  const arrivedBy = useNavigationType();

  function change(changes: Record<string, string>, options: { replace?: boolean; state?: object } = {}) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        // A new search or sort starts again from the first page
        next.delete('page');
        for (const [name, value] of Object.entries(changes)) {
          if (value) next.set(name, value);
          else next.delete(name);
        }
        return next;
      },
      { ...options, preventScrollReset: true },
    );
  }

  return {
    ...settings,
    filter: readFilter(params, filter),
    setFilter: (value: string) => change({ [filter!.name]: value }),
    /** Different for every visit, going back included. */
    visit: location.key,
    /** Whether this address came from typing in the search box. */
    typed: arrivedBy !== 'POP' && location.state?.typed === true,
    // Typing replaces the address, so going back doesn't undo one letter at a time.
    typeSearch: (search: string) => change({ search }, { replace: true, state: { typed: true } }),
    clearSearch: () => change({ search: '' }, { replace: true }),
    sortBy: (id: string) => change({ sort: settings.sort.id === id && !settings.sort.desc ? `-${id}` : id }),
    setPage: (page: number) => change({ page: page > 1 ? String(page) : '' }),
  };
}
