import { describe, expect, it } from "vitest";
import { groupSidebarItems } from "./sidebarGroups";

const n = (key: string) => ({ key });

describe("groupSidebarItems", () => {
  const nav = ["tenants", "content", "model", "users", "storage", "graphql", "rest", "realtime", "logic", "plugin-crm"].map(n);
  const settings = ["general", "plugins", "authentication", "storage", "payments", "api-secrets", "webhooks", "roles", "schema-changes", "db-explorer", "plans"].map(n);
  const groups = groupSidebarItems(nav, settings);
  const keys = (g: string) =>
    groups.find((x) => x.key === g)?.entries.map((e) => `${e.list}:${e.item.key}`);

  it("puts each item in its group, in order", () => {
    expect(groups.map((g) => g.label)).toEqual(["Build", "Users & access", "API", "Data", "Project"]);
    expect(keys("build")).toEqual(["nav:model", "nav:content", "nav:storage", "nav:logic", "nav:plugin-crm"]);
    expect(keys("access")).toEqual(["nav:users", "nav:tenants", "settings:roles", "settings:authentication"]);
    expect(keys("api")).toEqual(["nav:graphql", "nav:rest", "nav:realtime", "settings:webhooks", "settings:api-secrets"]);
    expect(keys("data")).toEqual(["settings:schema-changes", "settings:db-explorer", "settings:storage"]);
    expect(keys("project")).toEqual(["settings:general", "settings:plugins", "settings:payments", "settings:plans"]);
  });

  it("never drops or repeats an item", () => {
    const all = groups.flatMap((g) => g.entries.map((e) => `${e.list}:${e.item.key}`));
    expect(all).toHaveLength(nav.length + settings.length);
    expect(new Set(all).size).toBe(all.length);
  });

  it("leaves out empty groups (no Tenants on a General project is fine)", () => {
    const g = groupSidebarItems([n("model")], [n("general")]);
    expect(g.map((x) => x.key)).toEqual(["build", "project"]);
  });
});
