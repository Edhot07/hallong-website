import {
  QueryClient,
  defaultShouldDehydrateQuery,
  isServer,
} from "@tanstack/react-query";

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Cart/member/inventory queries already opt into 30s freshness;
        // make that the global default instead of staleTime: 0.
        staleTime: 30_000,
      },
      dehydrate: {
        // Also dehydrate pending queries so a future HydrationBoundary
        // can stream in-flight prefetches from the server.
        shouldDehydrateQuery: (query) =>
          defaultShouldDehydrateQuery(query) ||
          query.state.status === "pending",
      },
    },
  });
}

let browserQueryClient: QueryClient | undefined;

/**
 * TanStack Query's official Next.js accessor: a fresh client per request on
 * the server, and a single stable instance in the browser (so HMR / remounts
 * don't wipe the cache).
 */
export function getQueryClient() {
  if (isServer) return makeQueryClient();
  if (!browserQueryClient) browserQueryClient = makeQueryClient();
  return browserQueryClient;
}
