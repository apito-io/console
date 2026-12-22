import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { graphqlFetcher } from "../../lib/graphqlFetcher";
import { pluginEventKeys } from "../../lib/queryKeys";

export type PluginEventType = {
  name: string;
  scope: "project" | "system";
  description: string;
};

export type PluginEventDelivery = {
  event_id: string;
  type: string;
  project_id?: string;
  tenant_id?: string;
  at: string;
  result: "delivered" | "retrying" | "failed";
  attempt: number;
  next_at?: string;
  error?: string;
  data?: Record<string, unknown>;
};

export type PluginEventEnvelope = {
  id: string;
  type: string;
  version?: number;
  occurred_at?: string;
  project_id?: string;
  tenant_id?: string;
  actor?: string;
  idempotency_key?: string;
  data?: Record<string, unknown>;
};

export type PluginEventFailure = {
  event: PluginEventEnvelope;
  attempts: number;
  error: string;
  failed_at: string;
};

export type PluginEventsInfo = {
  plugin_id: string;
  listens: boolean;
  legacy: boolean;
  scope?: string;
  listens_to: { pattern: string; description: string }[];
  recent: PluginEventDelivery[];
  failed: PluginEventFailure[];
  can_test: boolean;
};

const TYPES = `query PluginEventTypes { pluginEventTypes }`;
const COUNTS = `query PluginEventFailureCounts { pluginEventFailureCounts }`;
const INFO = `query PluginEvents($plugin_id: String!) { pluginEvents(plugin_id: $plugin_id) }`;
const RETRY = `mutation RetryPluginEvents($plugin_id: String!, $ids: [String]) { retryPluginEvents(plugin_id: $plugin_id, ids: $ids) }`;
const DISCARD = `mutation DiscardPluginEvents($plugin_id: String!, $ids: [String]) { discardPluginEvents(plugin_id: $plugin_id, ids: $ids) }`;
const TEST = `mutation SendPluginTestEvent($plugin_id: String!) { sendPluginTestEvent(plugin_id: $plugin_id) }`;

/** Every event type plugins can listen to (registered by the engine). */
export function usePluginEventTypes(enabled = true) {
  return useQuery({
    queryKey: pluginEventKeys.types(),
    enabled,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const res = await graphqlFetcher<{
        pluginEventTypes: PluginEventType[] | null;
      }>(TYPES)();
      return res.pluginEventTypes ?? [];
    },
  });
}

/**
 * Plugins that listen to events, with their failed deliveries in this project.
 * A plugin id present in the map listens to events; the number is its failed count.
 */
export function usePluginEventFailureCounts(projectId: string) {
  return useQuery({
    queryKey: pluginEventKeys.counts(projectId),
    enabled: Boolean(projectId),
    staleTime: 30_000,
    queryFn: async () => {
      const res = await graphqlFetcher<{
        pluginEventFailureCounts: Record<string, number> | null;
      }>(COUNTS)();
      return res.pluginEventFailureCounts ?? {};
    },
  });
}

export function usePluginEvents(
  projectId: string,
  pluginId: string | undefined,
  enabled = true,
) {
  return useQuery({
    queryKey: pluginEventKeys.plugin(projectId, pluginId ?? ""),
    enabled: enabled && Boolean(projectId && pluginId),
    refetchInterval: 15_000,
    queryFn: async () => {
      const res = await graphqlFetcher<
        { pluginEvents: PluginEventsInfo | null },
        { plugin_id: string }
      >(INFO, { plugin_id: pluginId! })();
      return res.pluginEvents;
    },
  });
}

function useInvalidate(projectId: string, pluginId: string) {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({
      queryKey: pluginEventKeys.plugin(projectId, pluginId),
    });
    void qc.invalidateQueries({ queryKey: pluginEventKeys.counts(projectId) });
  };
}

export function useRetryPluginEvents(projectId: string, pluginId: string) {
  const invalidate = useInvalidate(projectId, pluginId);
  return useMutation({
    mutationFn: async (ids: string[]) => {
      const res = await graphqlFetcher<
        { retryPluginEvents: number },
        { plugin_id: string; ids: string[] }
      >(RETRY, { plugin_id: pluginId, ids })();
      return res.retryPluginEvents ?? 0;
    },
    // Retries run in the background; look again shortly after.
    onSuccess: () => {
      invalidate();
      window.setTimeout(invalidate, 3000);
    },
  });
}

export function useDiscardPluginEvents(projectId: string, pluginId: string) {
  const invalidate = useInvalidate(projectId, pluginId);
  return useMutation({
    mutationFn: async (ids: string[]) => {
      const res = await graphqlFetcher<
        { discardPluginEvents: number },
        { plugin_id: string; ids: string[] }
      >(DISCARD, { plugin_id: pluginId, ids })();
      return res.discardPluginEvents ?? 0;
    },
    onSuccess: invalidate,
  });
}

export function useSendPluginTestEvent(projectId: string, pluginId: string) {
  const invalidate = useInvalidate(projectId, pluginId);
  return useMutation({
    mutationFn: async () => {
      const res = await graphqlFetcher<
        { sendPluginTestEvent: { ok: boolean; error?: string } | null },
        { plugin_id: string }
      >(TEST, { plugin_id: pluginId })();
      return res.sendPluginTestEvent ?? { ok: false, error: "No answer" };
    },
    onSuccess: invalidate,
  });
}

/** Same rules as the engine: "*", "prefix.*" or an exact type. */
export function matchEventPattern(pattern: string, type: string): boolean {
  const p = pattern.trim();
  if (!p || !type) return false;
  if (p === "*") return true;
  if (p.endsWith(".*")) return type.startsWith(p.slice(0, -1));
  return p === type;
}
