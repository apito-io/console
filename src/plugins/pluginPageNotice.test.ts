import { describe, expect, it } from "vitest";
import { pluginPageNotice } from "./pluginPageNotice";

describe("pluginPageNotice", () => {
  const base = { name: "hc-demo", displayName: "Demo", activated: true, declarative: false };

  it("renders an activated plugin with a bundle", () => {
    expect(pluginPageNotice(base)).toBeNull();
  });

  it("explains a plugin that is not activated here (no project, or off in this project)", () => {
    const n = pluginPageNotice({ ...base, activated: false, declarative: true });
    expect(n?.kind).toBe("inactive");
    expect(n?.message).toContain("Demo is not turned on here");
  });

  it("leaves a plugin the manifest did not describe (a bundle registered on its own) alone", () => {
    expect(pluginPageNotice({ name: "hc-dev", displayName: "Dev" })).toBeNull();
  });

  it("shows the block reason first", () => {
    expect(pluginPageNotice({ ...base, activated: false, blockedReason: "unsigned" })).toEqual({ kind: "blocked", message: "unsigned" });
  });

  it("explains a declarative plugin", () => {
    expect(pluginPageNotice({ ...base, declarative: true })?.kind).toBe("declarative");
  });
});
