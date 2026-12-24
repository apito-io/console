import { httpService } from "./httpService";

export const PLUGIN_CATALOG_PATH = "/system/plugin/catalog";
export const PLUGIN_INSTALL_PATH = "/system/plugin/install";

export type CatalogHandshake = {
  protocol_version: number;
  magic_cookie_key: string;
  magic_cookie_value: string;
};

export type CatalogRelease = {
  os: string;
  arch: string;
  url: string;
  size: number;
  sha256: string;
};

export type CatalogPlugin = {
  id: string;
  name: string;
  publisher?: string;
  repository?: string;
  license?: string;
  description?: string;
  long_description?: string;
  icon?: string;
  tags?: string[];
  category?: string;
  language?: string;
  capabilities?: string[];
  engine_semver?: string;
  plugin_version?: string;
  trust?: string;
  status?: string;
  documentation_url?: string;
  contributions?: import("../plugins/contributions").PluginContributions;
  runtime?: {
    id: string;
    version: string;
    binary_path: string;
    capabilities?: string[];
    handshake?: CatalogHandshake;
  };
  releases?: CatalogRelease[];
  installed?: boolean;
  installed_version?: string;
  health?: string;
  update_available?: boolean;
  compatible?: boolean;
  platform_supported?: boolean;
  blocked_reason?: string;
  /** Installed plugins: "catalog" (signed catalog), "repository" (a plugin repository) or "local" (plugins folder). */
  source?: "catalog" | "repository" | "local";
  /** The plugin repository this entry comes from (empty: the signed catalog). */
  source_repository?: string;
  /** What the installed plugin's own config.yml says. */
  installed_manifest?: {
    name?: string;
    description?: string;
    icon?: string;
    author?: string;
  };
  /** The installed version is newer than the catalog's (a local build). */
  local_newer?: boolean;
};

export type PluginCatalogResponse = {
  success: boolean;
  message?: string;
  registry_enabled?: boolean;
  catalog_digest?: string;
  registry_error?: string;
  os?: string;
  arch?: string;
  engine_version?: string;
  plugins?: CatalogPlugin[];
  official?: OfficialRepository;
  repositories?: PluginRepository[];
};

/** The default signed repository: always first, cannot be removed. */
export type OfficialRepository = { url: string; enabled: boolean; error?: string };

export type PluginRepositoryKind = "community" | "third_party" | "private";

/** A GitHub repository whose releases carry a plugin. The token is never returned. */
export type PluginRepository = {
  id: string;
  name: string;
  kind: PluginRepositoryKind;
  url: string;
  enabled: boolean;
  include_prereleases?: boolean;
  has_token: boolean;
  token_hint?: string;
  created_by?: string;
  created_at?: string;
  updated_at?: string;
  plugin_id?: string;
  latest_version?: string;
  checked_at?: string;
  error?: string;
};

export type PluginRepositoryInput = {
  name?: string;
  kind?: PluginRepositoryKind;
  url?: string;
  enabled?: boolean;
  include_prereleases?: boolean;
  /** Omit to keep the saved token; "" removes it. */
  token?: string;
};

export const PLUGIN_REPOSITORIES_PATH = "/system/plugin/repositories";

export async function fetchPluginRepositories(
  refresh = false,
): Promise<{ official: OfficialRepository; repositories: PluginRepository[] }> {
  const { data } = await httpService.get<{ official: OfficialRepository; repositories: PluginRepository[] }>(
    refresh ? `${PLUGIN_REPOSITORIES_PATH}?refresh=1` : PLUGIN_REPOSITORIES_PATH,
  );
  return data;
}

export async function createPluginRepository(input: PluginRepositoryInput): Promise<PluginRepository> {
  const { data } = await httpService.post<{ repository: PluginRepository }>(PLUGIN_REPOSITORIES_PATH, input);
  return data.repository;
}

export async function updatePluginRepository(id: string, input: PluginRepositoryInput): Promise<PluginRepository> {
  const { data } = await httpService.patch<{ repository: PluginRepository }>(
    `${PLUGIN_REPOSITORIES_PATH}/${encodeURIComponent(id)}`,
    input,
  );
  return data.repository;
}

export async function deletePluginRepository(id: string): Promise<void> {
  await httpService.delete(`${PLUGIN_REPOSITORIES_PATH}/${encodeURIComponent(id)}`);
}

export async function checkPluginRepository(id: string): Promise<PluginRepository> {
  const { data } = await httpService.post<{ repository: PluginRepository }>(
    `${PLUGIN_REPOSITORIES_PATH}/${encodeURIComponent(id)}/check`,
  );
  return data.repository;
}

export type PluginOpResponse = {
  success: boolean;
  message?: string;
  code?: string;
  error?: string;
};

export async function fetchPluginCatalog(): Promise<PluginCatalogResponse> {
  const { data } = await httpService.get<PluginCatalogResponse>(PLUGIN_CATALOG_PATH);
  return data;
}

/** The catalog with every plugin repository read again from GitHub now. */
export async function fetchPluginCatalogFresh(): Promise<PluginCatalogResponse> {
  const { data } = await httpService.get<PluginCatalogResponse>(`${PLUGIN_CATALOG_PATH}?refresh=1`);
  return data;
}

export async function installCatalogPlugin(id: string, version?: string): Promise<PluginOpResponse> {
  const { data } = await httpService.post<PluginOpResponse>(PLUGIN_INSTALL_PATH, {
    id,
    version: version || undefined,
  });
  return data;
}

export async function updateCatalogPlugin(id: string): Promise<PluginOpResponse> {
  const { data } = await httpService.post<PluginOpResponse>(`/system/plugin/${id}/update`, {});
  return data;
}

export async function uninstallCatalogPlugin(id: string, force?: boolean): Promise<PluginOpResponse> {
  const { data } = await httpService.delete<PluginOpResponse>(`/system/plugin/${id}`, {
    params: force ? { force: true } : undefined,
  });
  return data;
}

export async function restartCatalogPlugin(id: string): Promise<PluginOpResponse> {
  const { data } = await httpService.post<PluginOpResponse>(`/system/plugin/${id}/restart`, {});
  return data;
}

export type MarketplaceTab = "browse" | "installed" | "updates";

/** Engine installs only. One install can be activated on many projects. */
export function projectAttachablePlugins(plugins: CatalogPlugin[]): CatalogPlugin[] {
  return plugins.filter((p) => p.installed && p.status !== "blocked");
}

export function filterMarketplace(
  plugins: CatalogPlugin[],
  tab: MarketplaceTab,
  query: string,
  category: string,
  trust: string,
): CatalogPlugin[] {
  const q = query.trim().toLowerCase();
  return plugins.filter((p) => {
    if (tab === "installed" && !p.installed) return false;
    if (tab === "updates" && !p.update_available) return false;
    if (tab === "browse" && (p.status === "catalog-stub" || p.status === "blocked")) {
      // still show stubs in browse so admins see the roadmap
    }
    if (category && category !== "all" && p.category !== category) return false;
    if (trust && trust !== "all" && p.trust !== trust) return false;
    if (!q) return true;
    const hay = [p.id, p.name, p.description, p.publisher, ...(p.tags ?? []), ...(p.capabilities ?? [])]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return hay.includes(q);
  });
}

export function pluginActionLabel(p: CatalogPlugin, isSuperAdmin: boolean): string {
  if (p.installed && p.update_available) return isSuperAdmin ? "Update" : "Update available";
  if (p.installed) return "Installed";
  if (!isSuperAdmin) return "Requires super-admin installation";
  if (p.status === "catalog-stub" || p.status === "blocked") return "Not installable";
  if (!p.platform_supported) return "Unsupported platform";
  if (!p.compatible) return "Incompatible Engine";
  return "Install";
}

function withV(version?: string): string {
  if (!version) return "";
  return version.startsWith("v") ? version : `v${version}`;
}

/** Catalog / registry version. Never show this as the installed version. */
/**
 * A local install shows what is actually installed: its own name, description and icon,
 * not the catalog entry that happens to share its id.
 */
export function withInstalledManifest(p: CatalogPlugin): CatalogPlugin {
  const mf = p.installed_manifest;
  if (!p.installed || p.source !== "local" || !mf) return p;
  return {
    ...p,
    name: mf.name?.trim() || p.name,
    description: mf.description?.trim() || p.description,
    icon: mf.icon?.trim() || p.icon,
    publisher: mf.author?.trim() || p.publisher,
  };
}

/** Short source label for installed plugins. */
export function installSourceLabel(p: CatalogPlugin): string | null {
  // Engines before the source field report nothing: show no label rather than a guess.
  if (!p.installed || !p.source) return null;
  if (p.source === "repository") return "From repository";
  return p.source === "catalog" ? "From catalog" : "Local";
}

/** Note for a local build newer than the catalog's release. */
export function localNewerNote(p: CatalogPlugin): string | null {
  if (!p.installed || !p.local_newer || !p.plugin_version) return null;
  const installed = p.installed_version ? withV(p.installed_version) : "This build";
  return `${installed} is a local build, newer than the published ${withV(p.plugin_version)}.`;
}

export function catalogVersionLabel(p: CatalogPlugin): string | null {
  if (!p.plugin_version) return null;
  if (p.status === "catalog-stub" || p.status === "installed-local") return null;
  if (p.installed) {
    // A local build ahead of the release: that release is not "latest" here.
    if (p.local_newer) return `published ${withV(p.plugin_version)}`;
    // Up to date: the installed label already says the version.
    if (p.installed_version && withV(p.installed_version) === withV(p.plugin_version)) return null;
  }
  return `latest ${withV(p.plugin_version)}`;
}

/** Local Engine install. Empty when not installed. */
export function installedVersionLabel(p: CatalogPlugin): string | null {
  if (!p.installed) return null;
  if (!p.installed_version) return "installed";
  return `installed ${withV(p.installed_version)}`;
}

export function updateButtonLabel(p: CatalogPlugin): string {
  if (p.plugin_version) return `Update to ${withV(p.plugin_version)}`;
  return "Update";
}

export function canInstall(p: CatalogPlugin, isSuperAdmin: boolean): boolean {
  return (
    isSuperAdmin &&
    !p.installed &&
    p.status === "available" &&
    p.compatible !== false &&
    p.platform_supported === true
  );
}
