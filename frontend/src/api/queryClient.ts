import { MutationCache, QueryClient, type QueryKey } from '@tanstack/react-query';
import { ApiError } from './client';
import { MOVES } from './pipeline';

export function createQueryClient(): QueryClient {
  const queryClient: QueryClient = new QueryClient({
    // Any change can show up on several screens, so they all get fresh data. A failed one
    // can mean that what's on screen is out of date, so it does the same. A record that was
    // just deleted is left out, because asking for it again would only fail.
    mutationCache: new MutationCache({
      onSettled: (_data, error, id, _result, mutation) => {
        const kind = error ? undefined : mutation.meta?.deletes;
        const deleted = (key: QueryKey) => kind !== undefined && key[0] === kind && key[1] === id;
        // The board waits for the last of several quick moves, or a card not saved yet would
        // jump back for a moment. This change still counts as one of them.
        const isMove = mutation.options.mutationKey === MOVES;
        const moving = queryClient.isMutating({ mutationKey: MOVES }) > (isMove ? 1 : 0);
        const waits = (key: QueryKey) => moving && key[0] === 'pipeline';
        void queryClient.invalidateQueries({ predicate: ({ queryKey }) => !deleted(queryKey) && !waits(queryKey) });
      },
    }),
    // Everything runs on this computer, so requests go ahead without the internet.
    defaultOptions: {
      queries: {
        networkMode: 'always',
        retry: (failures, error) => failures < 1 && !(error instanceof ApiError && error.status === 404),
      },
      mutations: { networkMode: 'always' },
    },
  });
  return queryClient;
}
