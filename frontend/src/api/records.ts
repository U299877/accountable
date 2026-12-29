import { useMutation, useQuery } from '@tanstack/react-query';
import { get, remove, send } from './client';

/**
 * The calls every kind of record has: list, read one, save and delete.
 * `Details` is what reading one returns. Its `links` are the counts to show before a delete.
 */
export function recordApi<
  Row extends { id: number; name: string },
  Details extends Row & { links: object },
  Input extends object,
>(kind: string) {
  const details = (id: number) => ({ queryKey: [kind, id], queryFn: () => get<Details>(`/${kind}/${id}`) });

  return {
    useAll: () => useQuery({ queryKey: [kind], queryFn: () => get<Row[]>(`/${kind}`) }),

    useOne: (id: number) => useQuery(details(id)),

    /** Adds a record, or changes the one with the ID given. */
    useSave: (id?: number) =>
      useMutation({
        mutationFn: (values: Input) =>
          id === undefined
            ? send<Details>('POST', `/${kind}`, values)
            : send<Details>('PATCH', `/${kind}/${id}`, values),
      }),

    useDelete: () => useMutation({ mutationFn: (id: number) => remove(`/${kind}/${id}`), meta: { deletes: kind } }),
  };
}

/** The part of reading one record that the shared screens use. */
export interface OneResult<Details> {
  data?: Details;
  error: Error | null;
  isFetching: boolean;
  refetch: () => unknown;
}

export type RecordApi<Row extends { id: number; name: string }, Links extends object> = ReturnType<
  typeof recordApi<Row, Row & { links: Links }, never>
>;
