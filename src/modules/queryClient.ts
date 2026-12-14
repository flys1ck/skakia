import { QueryClient } from "@tanstack/vue-query";

// First part of the key of every query that reads study tables
export const STUDIES_QUERY_KEY = "studies";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000,
      // Lichess rate-limits aggressively; repeated retries on a 429 only extend the lockout.
      retry: 1,
    },
  },
});

export default queryClient;

/**
 * Has to follow every change to studies, chapters or lines. Not awaited, so a change doesn't wait for open queries to
 * load again.
 */
export function invalidateStudyQueries() {
  void queryClient.invalidateQueries({ queryKey: [STUDIES_QUERY_KEY] });
}
