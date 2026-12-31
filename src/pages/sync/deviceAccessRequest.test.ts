import { describe, expect, it } from "vitest";
import { parseDeviceAccessRequest } from "./deviceAccessRequest";

const CLI = ["cli_sync", "cli_login", "cli_plugin", "custom"];

describe("parseDeviceAccessRequest", () => {
  it("returns null for a plain login link", () => {
    expect(
      parseDeviceAccessRequest(
        new URLSearchParams("device_code=x&user_code=Y"),
        CLI,
      ),
    ).toBeNull();
  });

  it("prefills custom capabilities, grant modes and the missing list", () => {
    const req = parseDeviceAccessRequest(
      new URLSearchParams(
        "device_code=x&preset=custom&capabilities=projects.read,tenants.read,projects.read" +
          "&missing=tenants.read&project_grant_mode=all_admin_projects&tenant_grant_mode=all&reason=apito%20migrate",
      ),
      CLI,
    );
    expect(req).toEqual({
      initialValues: {
        preset: "custom",
        capabilities: ["projects.read", "tenants.read"],
        projectGrantMode: "all_admin_projects",
        tenantGrantMode: "all",
      },
      missing: ["tenants.read"],
      had: ["projects.read"],
      reason: "apito migrate",
    });
  });

  it("drops capability ids that are not well formed", () => {
    const req = parseDeviceAccessRequest(
      new URLSearchParams("capabilities=tenants.read,<script>,ALL"),
      CLI,
    );
    expect(req?.initialValues.capabilities).toEqual(["tenants.read"]);
  });

  it("ignores presets the page does not offer", () => {
    expect(
      parseDeviceAccessRequest(new URLSearchParams("preset=full_access"), CLI),
    ).toBeNull();
  });

  it("keeps selected projects only in selected mode", () => {
    const req = parseDeviceAccessRequest(
      new URLSearchParams(
        "capabilities=tenants.read&project_grant_mode=selected&project_ids=p1,p2",
      ),
      CLI,
    );
    expect(req?.initialValues.projectIds).toEqual(["p1", "p2"]);
  });

  it("does not prefill capabilities when custom is not allowed", () => {
    expect(
      parseDeviceAccessRequest(
        new URLSearchParams("capabilities=tenants.read"),
        ["cli_sync"],
      ),
    ).toBeNull();
  });
});
