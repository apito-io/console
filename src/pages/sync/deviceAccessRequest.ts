import type { AccessTokenFormInitialValues } from "./CreateAccessTokenForm";
import type { ProjectGrantMode, TenantGrantMode } from "./types";

/**
 * What a CLI asked for when it opened the approval page, read from the URL.
 * The CLI sends it when a command hit CAPABILITY_DENIED, so the user can grant
 * the missing access without hunting for it. Nothing is granted until the user
 * reviews the form and submits it.
 */
export interface DeviceAccessRequest {
  initialValues: AccessTokenFormInitialValues;
  /** Capabilities the command is missing, shown to the user. */
  missing: string[];
  /** Capabilities the current token already has (requested minus missing). */
  had: string[];
  /** Command that asked, e.g. "apito migrate". */
  reason: string;
}

const CAPABILITY_ID = /^[a-z][a-z_]*\.[a-z][a-z_]*$/;
const PROJECT_MODES: ProjectGrantMode[] = ["selected", "all_admin_projects"];
const TENANT_MODES: TenantGrantMode[] = ["all", "selected", "none"];

function list(raw: string | null): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  for (const part of raw.split(",")) {
    const v = part.trim();
    if (v) seen.add(v);
  }
  return [...seen];
}

export function parseDeviceAccessRequest(
  params: URLSearchParams,
  allowedPresets: string[],
): DeviceAccessRequest | null {
  const preset = params.get("preset")?.trim() ?? "";
  const capabilities = list(params.get("capabilities")).filter((c) =>
    CAPABILITY_ID.test(c),
  );
  const missing = list(params.get("missing")).filter((c) =>
    CAPABILITY_ID.test(c),
  );
  const projectMode = params.get("project_grant_mode")?.trim() as
    ProjectGrantMode | undefined;
  const tenantMode = params.get("tenant_grant_mode")?.trim() as
    TenantGrantMode | undefined;
  const projectIds = list(params.get("project_ids"));
  const reason = (params.get("reason") ?? "").trim().slice(0, 80);

  if (!preset && capabilities.length === 0) return null;

  const initialValues: AccessTokenFormInitialValues = {};
  if (preset && allowedPresets.includes(preset)) initialValues.preset = preset;
  if (capabilities.length > 0 && allowedPresets.includes("custom")) {
    initialValues.preset = "custom";
    initialValues.capabilities = capabilities;
  }
  if (projectMode && PROJECT_MODES.includes(projectMode)) {
    initialValues.projectGrantMode = projectMode;
    if (projectMode === "selected" && projectIds.length > 0)
      initialValues.projectIds = projectIds;
  }
  if (tenantMode && TENANT_MODES.includes(tenantMode))
    initialValues.tenantGrantMode = tenantMode;

  if (!initialValues.preset) return null;
  const had = (initialValues.capabilities ?? []).filter(
    (c) => !missing.includes(c),
  );
  return { initialValues, missing, had, reason };
}
