import { describe, expect, it } from "vitest";
import {
  canInstall,
  catalogVersionLabel,
  filterMarketplace,
  installSourceLabel,
  installedVersionLabel,
  localNewerNote,
  pluginActionLabel,
  projectAttachablePlugins,
  updateButtonLabel,
  withInstalledManifest,
  type CatalogPlugin,
} from "../services/pluginCatalog";

const discord: CatalogPlugin = {
  id: "hc-discord-plugin",
  name: "Discord Notifications",
  description: "webhooks",
  category: "communication",
  trust: "official",
  status: "available",
  tags: ["discord"],
  capabilities: ["system.events"],
  installed: false,
  compatible: true,
  platform_supported: true,
};

describe("filterMarketplace", () => {
  it("filters browse by query and category", () => {
    const list = filterMarketplace(
      [discord, { ...discord, id: "hc-stripe-plugin", name: "Stripe", category: "data" }],
      "browse",
      "discord",
      "communication",
      "official",
    );
    expect(list.map((p) => p.id)).toEqual(["hc-discord-plugin"]);
  });

  it("installed tab hides uninstalled", () => {
    const list = filterMarketplace(
      [discord, { ...discord, id: "hc-stripe-plugin", installed: true }],
      "installed",
      "",
      "all",
      "all",
    );
    expect(list.map((p) => p.id)).toEqual(["hc-stripe-plugin"]);
  });
});

describe("projectAttachablePlugins", () => {
  it("lists engine installs only", () => {
    const list = projectAttachablePlugins([
      discord,
      { ...discord, id: "hc-cloudinary-plugin", name: "Cloudinary", installed: true },
      { ...discord, id: "hc-blocked", installed: true, status: "blocked" },
    ]);
    expect(list.map((p) => p.id)).toEqual(["hc-cloudinary-plugin"]);
  });
});

describe("role labels", () => {
  it("project admin cannot install", () => {
    expect(canInstall(discord, false)).toBe(false);
    expect(pluginActionLabel(discord, false)).toBe("Requires super-admin installation");
  });

  it("super-admin can install available platform-supported plugins", () => {
    expect(canInstall(discord, true)).toBe(true);
    expect(pluginActionLabel(discord, true)).toBe("Install");
  });
});

describe("version labels", () => {
  it("keeps catalog version distinct from installed version", () => {
    const p: CatalogPlugin = {
      ...discord,
      plugin_version: "0.0.4",
      installed: true,
      installed_version: "0.0.3",
      update_available: true,
    };
    expect(catalogVersionLabel(p)).toBe("latest v0.0.4");
    expect(installedVersionLabel(p)).toBe("installed v0.0.3");
    expect(updateButtonLabel(p)).toBe("Update to v0.0.4");
  });

  it("never calls an older release latest next to a newer local build", () => {
    const p: CatalogPlugin = {
      ...discord,
      status: "available",
      plugin_version: "0.1.1",
      installed: true,
      installed_version: "0.2.0",
      local_newer: true,
    };
    expect(catalogVersionLabel(p)).toBe("published v0.1.1");
    expect(installedVersionLabel(p)).toBe("installed v0.2.0");
  });

  it("shows one version when the install is up to date", () => {
    const p: CatalogPlugin = {
      ...discord,
      plugin_version: "0.1.1",
      installed: true,
      installed_version: "v0.1.1",
    };
    expect(catalogVersionLabel(p)).toBeNull();
    expect(installedVersionLabel(p)).toBe("installed v0.1.1");
  });

  it("omits installed label when not installed", () => {
    expect(installedVersionLabel({ ...discord, plugin_version: "0.0.4" })).toBeNull();
    expect(catalogVersionLabel({ ...discord, plugin_version: "0.0.4" })).toBe("latest v0.0.4");
  });
});

describe("installed plugins", () => {
  const local: CatalogPlugin = {
    id: "hc-webhook-plugin",
    name: "Webhook Dispatcher",
    description: "Catalog text",
    status: "catalog-stub",
    plugin_version: "1.0.0",
    installed: true,
    installed_version: "0.2.0",
    source: "local",
    installed_manifest: { name: "Webhooks", description: "Send engine events", author: "Apito" },
  };

  it("shows a local install's own manifest", () => {
    const p = withInstalledManifest(local);
    expect(p.name).toBe("Webhooks");
    expect(p.description).toBe("Send engine events");
    expect(p.publisher).toBe("Apito");
    expect(installSourceLabel(p)).toBe("Local");
    expect(catalogVersionLabel(p)).toBeNull();
  });

  it("keeps catalog metadata for catalog installs", () => {
    const p = withInstalledManifest({ ...local, source: "catalog", status: "available" });
    expect(p.name).toBe("Webhook Dispatcher");
    expect(installSourceLabel(p)).toBe("From catalog");
    expect(catalogVersionLabel(p)).toBe("latest v1.0.0");
  });

  it("notes a local build newer than the catalog", () => {
    expect(localNewerNote({ ...local, plugin_version: "0.0.1", local_newer: true })).toBe(
      "v0.2.0 is a local build, newer than the published v0.0.1.",
    );
    expect(localNewerNote(local)).toBeNull();
    expect(installSourceLabel({ id: "x", name: "x" })).toBeNull();
    expect(installSourceLabel({ id: "x", name: "x", installed: true })).toBeNull();
  });
});
