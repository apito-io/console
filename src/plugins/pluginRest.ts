import pluginRegistry from "./PluginRegistry";
import { getRestUrl } from "../constants/api";

/**
 * Engine path of a plugin REST route. A plugin that serves only workspace routes
 * (capability system.rest without project.rest) is mounted at /plugin<route>; any
 * other plugin at /plugin/<id><route> (engine pluginRESTMountPath).
 */
export function pluginRestPath(
  pluginId: string,
  route: string,
  capabilities?: string[],
): string {
  const path = `/${route.replace(/^\/+/, "")}`;
  const caps =
    capabilities ?? pluginRegistry.getPlugin(pluginId)?.config.capabilities ?? [];
  const systemOnly = caps.includes("system.rest") && !caps.includes("project.rest");
  return systemOnly ? `/plugin${path}` : `/plugin/${pluginId}${path}`;
}

/** Calls a plugin REST route with the console session and the selected project. */
export function pluginFetch(pluginId: string, path: string, init?: RequestInit) {
  const projectId =
    typeof window !== "undefined"
      ? window.ApitoPluginSDK?.projectId() ?? ""
      : "";
  const url = getRestUrl(pluginRestPath(pluginId, path));
  const sep = url.includes("?") ? "&" : "?";
  const withProject = projectId
    ? `${url}${sep}project_id=${encodeURIComponent(projectId)}`
    : url;
  return fetch(withProject, {
    credentials: "include",
    ...init,
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      "X-Use-Cookies": "true",
      ...(projectId ? { "X-Apito-Project-ID": projectId } : {}),
      ...(init?.headers as Record<string, string> | undefined),
    },
  }).then(async (res) => {
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error((body as { error?: string }).error || `HTTP ${res.status}`);
    }
    return body;
  });
}
