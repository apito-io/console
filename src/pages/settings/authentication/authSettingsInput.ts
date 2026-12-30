import type {
  GetProjectAuthenticationQuery,
  UpdateProjectAuthenticationInput,
} from "../../../generated_gql/tanstack-query";
import { OAUTH_PROVIDER_META, type OAuthProviderId } from "./OAuthProviderTab";

export type AuthSettingsSnapshot = NonNullable<
  NonNullable<GetProjectAuthenticationQuery["getProject"]>["authentication_settings"]
>;

export type AuthFormValues = Record<string, unknown>;

export const OAUTH_PROVIDERS: OAuthProviderId[] = ["google", "facebook", "github", "x", "linkedin"];

/** The form values that match what the project has stored. */
export function storedAuthFormValues(snapshot: AuthSettingsSnapshot): AuthFormValues {
  return {
    enable_general_auth: Boolean(snapshot.enable_general_auth),
    enable_google_auth: Boolean(snapshot.enable_google_auth),
    enable_facebook_auth: Boolean(snapshot.enable_facebook_auth),
    enable_github_auth: Boolean(snapshot.enable_github_auth),
    enable_x_auth: Boolean(snapshot.enable_x_auth),
    enable_linkedin_auth: Boolean(snapshot.enable_linkedin_auth),
    general_authentication_method: snapshot.general_authentication_method || "email",
    google_client_id: snapshot.google_client_id ?? "",
    google_oauth_redirect_uri: snapshot.google_oauth_redirect_uri ?? "",
    facebook_client_id: snapshot.facebook_client_id ?? "",
    facebook_oauth_redirect_uri: snapshot.facebook_oauth_redirect_uri ?? "",
    github_client_id: snapshot.github_client_id ?? "",
    github_oauth_redirect_uri: snapshot.github_oauth_redirect_uri ?? "",
    x_client_id: snapshot.x_client_id ?? "",
    x_oauth_redirect_uri: snapshot.x_oauth_redirect_uri ?? "",
    linkedin_client_id: snapshot.linkedin_client_id ?? "",
    linkedin_oauth_redirect_uri: snapshot.linkedin_oauth_redirect_uri ?? "",
    default_registration_role: snapshot.default_registration_role ?? "",
  };
}

function text(v: unknown): string {
  return String(v ?? "").trim();
}

/** The fields one tab saves, compared as the server stores them. */
function tabFields(tab: string): { bools: string[]; texts: string[]; secret?: string } | null {
  if (tab === "general") {
    return {
      bools: ["enable_general_auth"],
      texts: ["general_authentication_method", "default_registration_role"],
    };
  }
  if ((OAUTH_PROVIDERS as string[]).includes(tab)) {
    const meta = OAUTH_PROVIDER_META[tab as OAuthProviderId];
    return {
      bools: [meta.enableField],
      texts: [meta.clientIdField, meta.redirectUriField],
      secret: meta.clientSecretField,
    };
  }
  return null;
}

/**
 * The update for one tab: only the fields that differ from what is stored, so a
 * save never writes a value the admin did not change. Null when nothing changed.
 */
export function buildAuthSettingsInput(
  tab: string,
  values: AuthFormValues,
  stored: AuthFormValues,
): UpdateProjectAuthenticationInput | null {
  const fields = tabFields(tab);
  if (!fields) return null;
  const input: Record<string, unknown> = {};

  for (const name of fields.bools) {
    if (values[name] === undefined) continue;
    const next = Boolean(values[name]);
    if (next !== Boolean(stored[name])) input[name] = next;
  }
  for (const name of fields.texts) {
    if (values[name] === undefined) continue;
    const next = text(values[name]);
    if (next === text(stored[name])) continue;
    // An empty role clears it; the server reads null as "no default role".
    input[name] = name === "default_registration_role" && next === "" ? null : next;
  }
  if (fields.secret) {
    const secret = text(values[fields.secret]);
    if (secret !== "") input[fields.secret] = secret;
  }

  return Object.keys(input).length > 0 ? (input as UpdateProjectAuthenticationInput) : null;
}
