import { MutationCache, partialMatchKey, QueryClient, type QueryKey } from "@tanstack/react-query";
import { ApiError } from "../lib/api";

declare module "@tanstack/react-query" {
  interface Register {
    mutationMeta: {
      /** Queries not to refresh after this change, such as a record that was just deleted. */
      skipRefresh?: QueryKey[];
    };
  }
}

/**
 * The data is small, and one change can touch deals, activities, organizations and the
 * dashboard at once, so every query is refreshed after any change. No mutation has to
 * list what to refresh.
 */
export function makeQueryClient(): QueryClient {
  const queryClient: QueryClient = new QueryClient({
    defaultOptions: {
      queries: {
        // A 404 or a 422 won't change on a second try.
        retry: (failures, error) => !(error instanceof ApiError && error.status >= 400 && error.status < 500) && failures < 2,
      },
    },
    mutationCache: new MutationCache({
      onSettled: (_data, _error, _variables, _result, mutation) => {
        const skip = mutation.meta?.skipRefresh;
        return queryClient.invalidateQueries({
          predicate: (query) => !skip?.some((key) => partialMatchKey(query.queryKey, key)),
        });
      },
    }),
  });
  return queryClient;
}
