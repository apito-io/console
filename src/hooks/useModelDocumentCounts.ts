import { useQuery, type UseQueryOptions } from "@tanstack/react-query";
import { useCookies } from "react-cookie";
import { useAuth } from "../contexts/AuthContext";
import { graphqlFetcher } from "../lib/graphqlFetcher";
import { MODEL_DOCUMENT_COUNTS_KEY } from "../lib/schemaCache";
import { MODEL_DOCUMENT_COUNTS } from "../graphql/queries/models";

export type ModelDocumentCountItem = {
  model: string;
  count: number;
};

export type ModelDocumentCountsQuery = {
  modelDocumentCounts?: Array<ModelDocumentCountItem | null> | null;
};

export type ModelDocumentCountsQueryVariables = {
  models?: string[] | null;
};

/** Counts belong to one project and tenant, so both are part of the cache key. */
export type ModelDocumentCountsScope = {
  projectId?: string;
  tenantId?: string;
};

export const modelDocumentCountsQueryKey = (
  scope: ModelDocumentCountsScope,
  variables?: ModelDocumentCountsQueryVariables
) => [...MODEL_DOCUMENT_COUNTS_KEY, scope, variables ?? {}] as const;

/**
 * Batch per-model document counts for console sidebar badges.
 *
 * The engine runs one COUNT per model, so the result never goes stale by itself. Code that
 * inserts or deletes rows calls `invalidateContentQueries` or `invalidateDocumentCounts`.
 */
export function useModelDocumentCountsQuery<
  TData = ModelDocumentCountsQuery,
  TError = unknown,
>(
  variables?: ModelDocumentCountsQueryVariables,
  options?: Omit<
    UseQueryOptions<ModelDocumentCountsQuery, TError, TData>,
    "queryKey" | "queryFn"
  >
) {
  const { decodeTokenData } = useAuth();
  const [cookies] = useCookies(["temp_tenant_id"]);
  const scope: ModelDocumentCountsScope = {
    projectId: decodeTokenData()?.project_id,
    tenantId: cookies.temp_tenant_id,
  };

  return useQuery<ModelDocumentCountsQuery, TError, TData>({
    queryKey: modelDocumentCountsQueryKey(scope, variables),
    queryFn: graphqlFetcher<
      ModelDocumentCountsQuery,
      ModelDocumentCountsQueryVariables
    >(MODEL_DOCUMENT_COUNTS, variables),
    staleTime: Infinity,
    ...options,
  });
}
