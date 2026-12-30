import { describe, expect, it } from "vitest";
import {
  type AuthSettingsSnapshot,
  buildAuthSettingsInput,
  storedAuthFormValues,
} from "./authSettingsInput";

function snapshot(over: Partial<AuthSettingsSnapshot> = {}): AuthSettingsSnapshot {
  return {
    enable_general_auth: true,
    enable_google_auth: false,
    enable_facebook_auth: false,
    enable_github_auth: false,
    enable_x_auth: false,
    enable_linkedin_auth: false,
    general_authentication_method: "email",
    has_google_client_secret: false,
    has_facebook_client_secret: false,
    has_github_client_secret: false,
    has_x_client_secret: false,
    has_linkedin_client_secret: false,
    default_registration_role: "member",
    ...over,
  } as AuthSettingsSnapshot;
}

describe("buildAuthSettingsInput", () => {
  it("saving the password tab unchanged keeps the stored role (sends nothing)", () => {
    const stored = storedAuthFormValues(snapshot({ default_registration_role: "member" }));
    expect(buildAuthSettingsInput("general", { ...stored }, stored)).toBeNull();
  });

  it("never sends a null role unless the admin cleared it", () => {
    const stored = storedAuthFormValues(snapshot({ default_registration_role: "member" }));
    const input = buildAuthSettingsInput(
      "general",
      { ...stored, enable_general_auth: false },
      stored,
    );
    expect(input).toEqual({ enable_general_auth: false });

    const cleared = buildAuthSettingsInput(
      "general",
      { ...stored, default_registration_role: "" },
      stored,
    );
    expect(cleared).toEqual({ default_registration_role: null });
  });

  it("keeps a saved Phone method when another password field changes", () => {
    const stored = storedAuthFormValues(
      snapshot({ general_authentication_method: "phone", default_registration_role: "member" }),
    );
    const input = buildAuthSettingsInput(
      "general",
      { ...stored, default_registration_role: "editor" },
      stored,
    );
    expect(input).toEqual({ default_registration_role: "editor" });
    expect(input).not.toHaveProperty("general_authentication_method");
  });

  it("keeps password sign-in off when the role changes", () => {
    const stored = storedAuthFormValues(snapshot({ enable_general_auth: false }));
    const input = buildAuthSettingsInput(
      "general",
      { ...stored, default_registration_role: "editor" },
      stored,
    );
    expect(input).toEqual({ default_registration_role: "editor" });
    expect(input).not.toHaveProperty("enable_general_auth");
  });

  it("an OAuth save sends only that provider's changed fields and never the role", () => {
    const stored = storedAuthFormValues(
      snapshot({ enable_google_auth: true, google_client_id: "cid", google_oauth_redirect_uri: "" }),
    );
    expect(buildAuthSettingsInput("google", { ...stored }, stored)).toBeNull();
    expect(
      buildAuthSettingsInput("google", { ...stored, google_client_secret: " s3cret " }, stored),
    ).toEqual({ google_client_secret: "s3cret" });
    expect(
      buildAuthSettingsInput("google", { ...stored, google_client_id: "new-id" }, stored),
    ).toEqual({ google_client_id: "new-id" });
  });

  it("compares against the open project's stored values, not another project's", () => {
    const projectA = storedAuthFormValues(snapshot({ default_registration_role: "member" }));
    const projectB = storedAuthFormValues(
      snapshot({
        general_authentication_method: "phone",
        enable_general_auth: false,
        default_registration_role: "customer",
      }),
    );
    // B's form, filled from B, saved unchanged: nothing goes out.
    expect(buildAuthSettingsInput("general", { ...projectB }, projectB)).toBeNull();
    // A's values left in the form would be a full overwrite of B; the form remounts per
    // project (keyed by project id) so this cannot happen, and the diff shows why it matters.
    expect(buildAuthSettingsInput("general", { ...projectA }, projectB)).toEqual({
      enable_general_auth: true,
      general_authentication_method: "email",
      default_registration_role: "member",
    });
  });

  it("ignores fields of tabs that are not mounted", () => {
    const stored = storedAuthFormValues(snapshot());
    expect(buildAuthSettingsInput("general", {}, stored)).toBeNull();
    expect(buildAuthSettingsInput("unknown", { ...stored }, stored)).toBeNull();
  });
});
