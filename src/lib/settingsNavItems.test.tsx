import { describe, expect, it } from "vitest";
import { buildSettingsNavItems, partitionSettingsNavItems } from "./settingsNavItems";

describe("buildSettingsNavItems plugin groups", () => {
  it("puts a plugin settings page in the section it names", () => {
    const items = buildSettingsNavItems({
      pluginSettingsItems: [
        { pluginName: "hc-a", label: "A", path: "/console/settings/plugins/hc-a" },
        { pluginName: "hc-b", label: "B", path: "/console/settings/plugins/hc-b", group: "monetization" },
        { pluginName: "hc-c", label: "C", path: "/console/settings/plugins/hc-c", group: "elsewhere" },
      ],
    });
    const { project, monetization } = partitionSettingsNavItems(items);
    expect(project.map((i) => i.key)).toEqual(expect.arrayContaining(["plugin-hc-a", "plugin-hc-c"]));
    expect(monetization.map((i) => i.key)).toEqual(["plugin-hc-b"]);
  });
});
