import { describe, expect, it } from "vitest";
import { pluginRestPath } from "./pluginRest";

describe("pluginRestPath", () => {
  it("mounts workspace-only plugins without their id", () => {
    expect(pluginRestPath("hc-x", "/partner/options", ["system.rest"])).toBe("/plugin/partner/options");
  });
  it("mounts project plugins under their id", () => {
    expect(pluginRestPath("hc-x", "options", ["project.rest"])).toBe("/plugin/hc-x/options");
    expect(pluginRestPath("hc-x", "/options", ["system.rest", "project.rest"])).toBe("/plugin/hc-x/options");
    expect(pluginRestPath("hc-x", "/options", [])).toBe("/plugin/hc-x/options");
  });
});
