import { describe, expect, it } from "vitest";
import { User } from "lucide-react";
import {
  buildProjectNavGroups,
  getProjectPageConfig,
  isProjectNavActive,
  isProjectNavChildActive,
  type ProjectNavItem,
} from "./projectNavigation";

describe("isProjectNavChildActive", () => {
  const overview = { key: "o", label: "Overview", path: "/administrator/backups", exact: true };
  const targets = { key: "t", label: "Targets", path: "/administrator/backups/targets" };

  it("matches the landing page only exactly", () => {
    expect(isProjectNavChildActive(overview, "/administrator/backups")).toBe(true);
    expect(isProjectNavChildActive(overview, "/administrator/backups/")).toBe(true);
    expect(isProjectNavChildActive(overview, "/administrator/backups/targets")).toBe(false);
  });

  it("matches nested pages by prefix, not by string start", () => {
    expect(isProjectNavChildActive(targets, "/administrator/backups/targets")).toBe(true);
    expect(isProjectNavChildActive(targets, "/administrator/backups/targets/abc")).toBe(true);
    expect(isProjectNavChildActive(targets, "/administrator/backups/targetsx")).toBe(false);
  });
});

describe("isProjectNavActive", () => {
  const nav = (key: string, path: string): ProjectNavItem => ({ key, label: key, path, icon: User });

  it("covers the page and its sub-pages only", () => {
    const system = nav("system-monitor", "/administrator/system");
    expect(isProjectNavActive(system, "/administrator/system")).toBe(true);
    expect(isProjectNavActive(system, "/administrator/system-db")).toBe(false);
    expect(isProjectNavActive(nav("projects", "/projects"), "/projects/new")).toBe(true);
  });

  it("does not light up Projects on an unknown page", () => {
    expect(isProjectNavActive(nav("projects", "/projects"), "/somewhere")).toBe(false);
  });

  it("still matches older URLs", () => {
    expect(isProjectNavActive(nav("access-token", "/access-token"), "/sync")).toBe(true);
  });
});

describe("buildProjectNavGroups", () => {
  const item = (key: string, group?: ProjectNavItem["group"]): ProjectNavItem => ({
    key,
    label: key,
    path: `/${key}`,
    icon: User,
    group,
  });
  const shape = (extra?: ProjectNavItem[]) =>
    buildProjectNavGroups(extra).map((g) => [g.key, g.items.map((i) => i.key)]);

  it("shows only the groups that have items", () => {
    expect(shape()).toEqual([
      ["main", ["projects"]],
      ["developers", ["access-token", "mcp", "cli"]],
    ]);
  });

  it("places host items in the fixed group order", () => {
    expect(shape([item("logs", "platform"), item("plugins", "engine"), item("plans", "billing"), item("teams", "people"), item("home")])).toEqual([
      ["main", ["projects", "home"]],
      ["people", ["teams"]],
      ["billing", ["plans"]],
      ["platform", ["logs"]],
      ["engine", ["plugins"]],
      ["developers", ["access-token", "mcp", "cli"]],
    ]);
  });

  it("shows the developer tools as an icon row", () => {
    expect(buildProjectNavGroups().find((g) => g.key === "developers")?.layout).toBe("icons");
  });

  it("keeps one item per key", () => {
    expect(shape([item("mcp", "build")])).toEqual(shape());
  });

  it("puts plugin items in their group, after or before the item they name", () => {
    const plugin = (key: string, placement: Record<string, string>) => ({
      key,
      label: key,
      path: `/plugin/${key}`,
      icon: User,
      placement,
    });
    const groups = buildProjectNavGroups(
      [item("subscriptions", "billing"), item("invoice-settings", "billing")],
      [
        plugin("plugin-a", { group: "billing", after: "subscriptions" }),
        plugin("plugin-b", { group: "billing", before: "subscriptions" }),
        plugin("plugin-c", { group: "billing", after: "missing" }),
        plugin("plugin-d", { group: "people" }),
        plugin("plugin-e", { group: "footer" }),
        plugin("subscriptions", { group: "billing" }),
      ],
    );
    expect(groups.map((g) => [g.key, g.items.map((i) => i.key)])).toEqual([
      ["main", ["projects", "plugin-e"]],
      ["people", ["plugin-d"]],
      ["billing", ["plugin-b", "subscriptions", "plugin-a", "invoice-settings", "plugin-c"]],
      ["developers", ["access-token", "mcp", "cli"]],
    ]);
    expect(groups.find((g) => g.key === "people")?.items[0].group).toBe("people");
  });
});

describe("getProjectPageConfig", () => {
  it("names known pages and leaves unknown ones alone", () => {
    expect(getProjectPageConfig("/projects")?.title).toBeTruthy();
    expect(getProjectPageConfig("/projects/new")?.title).not.toBe(
      getProjectPageConfig("/projects")?.title,
    );
    expect(getProjectPageConfig("/plugin/some-plugin")).toBeUndefined();
  });
  it("prefers the host app's title", () => {
    expect(getProjectPageConfig("/plans", { title: "Plans" })?.title).toBe("Plans");
  });
});
