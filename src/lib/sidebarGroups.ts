/**
 * Project sidebar groups. Items come from two lists that can share a key
 * ("storage" is Files in the main list and Storage in settings), so each slot
 * names its list. Items with no slot (plugins, edition extras) are kept: main
 * items join Build, settings items join Project.
 */
export type SidebarList = "nav" | "settings";

export type SidebarSlot = { list: SidebarList; key: string };

export type SidebarGroupDef = { key: string; label: string; slots: SidebarSlot[] };

const nav = (key: string): SidebarSlot => ({ list: "nav", key });
const settings = (key: string): SidebarSlot => ({ list: "settings", key });

export const PROJECT_SIDEBAR_GROUPS: SidebarGroupDef[] = [
  { key: "build", label: "Build", slots: [nav("model"), nav("content"), nav("storage"), nav("logic")] },
  {
    key: "access",
    label: "Users & access",
    slots: [nav("users"), nav("tenants"), settings("roles"), settings("authentication")],
  },
  {
    key: "api",
    label: "API",
    slots: [nav("graphql"), nav("rest"), nav("realtime"), settings("webhooks"), settings("api-secrets")],
  },
  {
    key: "data",
    label: "Data",
    slots: [settings("schema-changes"), settings("db-explorer"), settings("storage")],
  },
  { key: "project", label: "Project", slots: [settings("general"), settings("plugins"), settings("payments")] },
];

const LEFTOVER_GROUP: Record<SidebarList, string> = { nav: "build", settings: "project" };

export type SidebarEntry<N, S> = { list: "nav"; item: N } | { list: "settings"; item: S };

export type SidebarGroup<N, S> = { key: string; label: string; entries: SidebarEntry<N, S>[] };

/** Places every item once, in group order; empty groups are left out. */
export function groupSidebarItems<N extends { key: string }, S extends { key: string }>(
  navItems: N[],
  settingsItems: S[],
  groups: SidebarGroupDef[] = PROJECT_SIDEBAR_GROUPS,
): SidebarGroup<N, S>[] {
  const navByKey = new Map(navItems.map((it) => [it.key, it]));
  const settingsByKey = new Map(settingsItems.map((it) => [it.key, it]));
  const placed = { nav: new Set<string>(), settings: new Set<string>() };

  const out: SidebarGroup<N, S>[] = groups.map((g) => {
    const entries: SidebarEntry<N, S>[] = [];
    for (const slot of g.slots) {
      if (slot.list === "nav") {
        const item = navByKey.get(slot.key);
        if (item && !placed.nav.has(slot.key)) {
          placed.nav.add(slot.key);
          entries.push({ list: "nav", item });
        }
      } else {
        const item = settingsByKey.get(slot.key);
        if (item && !placed.settings.has(slot.key)) {
          placed.settings.add(slot.key);
          entries.push({ list: "settings", item });
        }
      }
    }
    return { key: g.key, label: g.label, entries };
  });

  const byKey = new Map(out.map((g) => [g.key, g]));
  const fallback = (list: SidebarList) => byKey.get(LEFTOVER_GROUP[list]) ?? out[out.length - 1];
  for (const item of navItems) {
    if (!placed.nav.has(item.key)) fallback("nav")?.entries.push({ list: "nav", item });
  }
  for (const item of settingsItems) {
    if (!placed.settings.has(item.key)) fallback("settings")?.entries.push({ list: "settings", item });
  }
  return out.filter((g) => g.entries.length > 0);
}
