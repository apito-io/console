import type { LucideIcon } from "lucide-react";
import {
  Bot,
  FolderKanban,
  KeyRound,
  Terminal,
} from "lucide-react";
import {
  getHeaderTitle,
  getHeaderSubtitle,
  type NavigationConfig,
} from "./navigation";
import { getActiveMenuKey } from "../navigation/getActiveMenuKey";
import type { PluginNavPlacement } from "../plugins/contributions";
import { insertByPlacement } from "../plugins/navPlacement";

export type ProjectNavGroupKey =
  | "main"
  | "build"
  | "people"
  | "developers"
  | "billing"
  | "platform"
  | "engine"
  | "footer";

export interface ProjectNavGroup {
  key: ProjectNavGroupKey;
  /** No label: the items show without a heading. */
  label?: string;
  /** Closed until opened by the user or by visiting one of its pages. */
  collapsible?: boolean;
  /** "icons": a compact row of small buttons, each an icon with its short name under it. */
  layout?: "list" | "icons";
  items: ProjectNavItem[];
}

const PROJECT_NAV_GROUPS: Omit<ProjectNavGroup, "items">[] = [
  { key: "main" },
  { key: "build", label: "Build" },
  { key: "people", label: "People" },
  { key: "billing", label: "Billing" },
  { key: "platform", label: "Platform", collapsible: true },
  { key: "engine", label: "Engine", collapsible: true },
  { key: "developers", label: "Developers", layout: "icons" },
  { key: "footer" },
];

export interface ProjectNavItem {
  key: string;
  label: string;
  path: string;
  icon: LucideIcon;
  /** Short name under the icon in an icon-row group ("Tokens"); defaults to label. */
  shortLabel?: string;
  /** Sidebar group. Items without one sit at the top. */
  group?: ProjectNavGroupKey;
  /** Optional sub-pages, shown under the item while one of its paths is open. */
  children?: ProjectNavChild[];
}

export interface ProjectNavChild {
  key: string;
  label: string;
  path: string;
  /** Match only this exact path (use for the parent's landing page). */
  exact?: boolean;
}

/** True when `child` is the open sub-page. */
export function isProjectNavChildActive(
  child: ProjectNavChild,
  pathname: string,
): boolean {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (child.exact) return path === child.path;
  return path === child.path || path.startsWith(`${child.path}/`);
}

export interface ProjectBreadcrumbSegment {
  label: string;
  path?: string;
}

export interface ProjectExtensionNavItem {
  key: string;
  label: string;
  path: string;
  icon?: React.ReactNode;
  onClick?: () => void;
}

export const PROJECT_PRIMARY_NAV: ProjectNavItem[] = [
  {
    key: "projects",
    label: "Projects",
    path: "/projects",
    icon: FolderKanban,
  },
  {
    key: "access-token",
    label: "Access Tokens",
    shortLabel: "Tokens",
    path: "/access-token",
    icon: KeyRound,
    group: "developers",
  },
  {
    key: "mcp",
    label: "MCP",
    path: "/mcp",
    icon: Bot,
    group: "developers",
  },
  {
    key: "cli",
    label: "CLI",
    path: "/cli",
    icon: Terminal,
    group: "developers",
  },
];

/** A plugin's workspace sidebar entry: its group and anchor come from the plugin manifest. */
export type ProjectPluginNavItem = Omit<ProjectNavItem, "group"> & {
  placement?: PluginNavPlacement;
};

/** The group a plugin item asks for; unknown groups and the footer fall back to main. */
export function pluginNavGroup(placement?: PluginNavPlacement): ProjectNavGroupKey {
  const key = placement?.group;
  const known = PROJECT_NAV_GROUPS.some((g) => g.key === key);
  return known && key !== "footer" ? (key as ProjectNavGroupKey) : "main";
}

/**
 * Built-in items plus the host app's, in the fixed group order. Items keep the
 * order they come in, empty groups are left out, and a repeated key counts once.
 * Plugin items go into their group, after/before the item they name (else at its end).
 */
export function buildProjectNavGroups(
  extraItems: ProjectNavItem[] = [],
  pluginItems: ProjectPluginNavItem[] = [],
): ProjectNavGroup[] {
  const seen = new Set<string>();
  const items = [...PROJECT_PRIMARY_NAV, ...extraItems].filter((item) => {
    if (seen.has(item.key)) return false;
    seen.add(item.key);
    return true;
  });
  const plugins = pluginItems.filter((item) => {
    if (seen.has(item.key)) return false;
    seen.add(item.key);
    return true;
  });
  return PROJECT_NAV_GROUPS.map((group) => {
    const core = items.filter((item) => (item.group ?? "main") === group.key);
    const extras = plugins
      .filter((item) => pluginNavGroup(item.placement) === group.key)
      .map((item) => ({ ...item, group: group.key }));
    return { ...group, items: insertByPlacement(core, extras) };
  }).filter((group) => group.items.length > 0);
}

/** Default title and subtitle of a page. Undefined on pages the menu does not know. */
export function getProjectPageConfig(
  pathname: string,
  navigationOverride?: NavigationConfig,
): NavigationConfig | undefined {
  if (navigationOverride) return navigationOverride;

  const menuKey = getActiveMenuKey(pathname);
  if (menuKey === "active-projects" && !pathname.startsWith("/projects")) {
    return undefined;
  }
  return { title: getHeaderTitle(menuKey), subtitle: getHeaderSubtitle(menuKey) };
}

export function getProjectBreadcrumbs(
  pathname: string,
  navigationOverride?: NavigationConfig,
): ProjectBreadcrumbSegment[] {
  const menuKey = getActiveMenuKey(pathname);

  if (pathname === "/projects/new") {
    return [
      { label: "Workspace", path: "/projects" },
      { label: "New Project" },
    ];
  }

  if (menuKey === "active-projects" || pathname === "/projects") {
    return [{ label: "Projects" }];
  }

  const navItem = PROJECT_PRIMARY_NAV.find((item) => item.key === menuKey);

  const label =
    navigationOverride?.title ??
    navItem?.label ??
    getHeaderTitle(menuKey);

  return [
    { label: "Workspace", path: "/projects" },
    { label },
  ];
}

/** True on the item's own page and everything below it, not on look-alike paths. */
export function isProjectNavActive(
  item: ProjectNavItem,
  pathname: string,
): boolean {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (path === item.path || path.startsWith(`${item.path}/`)) return true;
  // Older URLs of the same page, such as /sync for access tokens.
  return item.key !== "projects" && getActiveMenuKey(path) === item.key;
}
