import { useMemo, useState } from "react";
import { Alert, Result, message } from "antd";
import { useLocation } from "../../router/navigation";
import { useProjectsQuery } from "../projects/queries";
import {
  useAccessTokenCatalogQuery,
  useAdministrableProjectsQuery,
} from "./queries";
import {
  CreateAccessTokenForm,
  type SimpleProjectOption,
} from "./CreateAccessTokenForm";
import { httpService } from "../../services/httpService";
import type { CreateAccessTokenPayload } from "./types";
import { parseDeviceAccessRequest } from "./deviceAccessRequest";
import "../../components/console/ConsoleShell.css";
import "./DeviceApprovalPage.css";

export type DeviceApprovalAudience = "cli" | "mcp";

type DeviceApprovalPageProps = {
  audience: DeviceApprovalAudience;
};

const copy: Record<
  DeviceApprovalAudience,
  {
    approvePath: string;
    allowedPresets: string[];
    cardLabel: string;
    submitLabel: string;
    successTitle: string;
    missingMessage: string;
    missingDescription: string;
    intro: string;
    grantNote: string;
    namePrefix: string;
    errorFallback: string;
  }
> = {
  cli: {
    approvePath: "/system/cli/v1/login/approve",
    allowedPresets: ["cli_sync", "cli_login", "cli_plugin", "custom"],
    cardLabel: "Give CLI access",
    submitLabel: "Give CLI access",
    successTitle: "CLI access granted",
    missingMessage: "This page was opened without a CLI device code.",
    missingDescription: "Run apito login again and open the link it prints.",
    intro: "Approve only if you just ran apito login.",
    grantNote: "",
    namePrefix: "CLI",
    errorFallback: "Could not approve the CLI",
  },
  mcp: {
    approvePath: "/system/mcp/v1/login/approve",
    allowedPresets: ["mcp_assistant", "mcp_advanced", "custom"],
    cardLabel: "Give MCP access",
    submitLabel: "Give MCP access",
    successTitle: "MCP access granted",
    missingMessage: "This page was opened without an MCP device code.",
    missingDescription:
      "Run apito mcp connect again and open the link it prints.",
    intro:
      "An AI app is asking to connect to Apito as you. It gets only what you choose here. If you did not start this, close the page.",
    grantNote: "",
    namePrefix: "MCP",
    errorFallback: "Could not approve MCP",
  },
};

function errorText(err: unknown, fallback: string): string {
  if (err && typeof err === "object" && "response" in err) {
    const data = (err as { response?: { data?: { message?: string } } })
      .response?.data;
    if (data?.message) return data.message;
  }
  return err instanceof Error ? err.message : fallback;
}

function plural(n: number, word: string): string {
  return `${n} ${n === 1 ? word : `${word}s`}`;
}

const DeviceApprovalPage = ({ audience }: DeviceApprovalPageProps) => {
  const text = copy[audience];
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const deviceCode = params.get("device_code")?.trim() ?? "";
  const requestId =
    audience === "mcp" ? (params.get("request_id")?.trim() ?? "") : "";
  const userCode = params.get("user_code")?.trim() ?? "";
  const accessRequest = useMemo(
    () =>
      parseDeviceAccessRequest(
        new URLSearchParams(location.search),
        text.allowedPresets,
      ),
    [location.search, text.allowedPresets],
  );
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const { data: catalog, isLoading: catalogLoading } =
    useAccessTokenCatalogQuery();
  const capabilityName = (id: string) =>
    catalog?.capabilities?.find((c) => c.id === id)?.label ?? id;
  const { data: administrableData, isLoading: administrableLoading } =
    useAdministrableProjectsQuery();
  const { data: projectListData, isLoading: projectListLoading } =
    useProjectsQuery();

  const administrableProjects = useMemo(
    () =>
      administrableData?.projects.filter(
        (p, i, self) => i === self.findIndex((x) => x.id === p.id),
      ) ?? [],
    [administrableData],
  );

  const projectTypeById = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of projectListData?.body ?? []) {
      map.set(p.id, p.project_type ?? 0);
    }
    return map;
  }, [projectListData]);

  const projectOptions: SimpleProjectOption[] = useMemo(() => {
    const fromList = (projectListData?.body ?? []).map((p) => ({
      id: p.id,
      name: p.name,
      isSaas: projectTypeById.get(p.id) === 1,
    }));
    if (fromList.length > 0) {
      return fromList.filter(
        (p, i, self) => i === self.findIndex((x) => x.id === p.id),
      );
    }
    return administrableProjects.map((p) => ({
      id: p.id,
      name: p.name,
      isSaas: projectTypeById.get(p.id) === 1,
    }));
  }, [administrableProjects, projectListData, projectTypeById]);

  const approve = async (payload: CreateAccessTokenPayload) => {
    setSubmitting(true);
    try {
      const response = await httpService.post(
        requestId ? "/system/oauth/mcp/approve" : text.approvePath,
        requestId
          ? {
              request_id: requestId,
              name: payload.name,
              description: payload.description,
              duration: payload.duration,
              preset: payload.preset,
              capabilities:
                payload.preset === "custom" ? payload.capabilities : [],
              project_grant_mode: payload.project_grant_mode,
              project_ids: payload.project_ids,
              tenant_grant_mode: payload.tenant_grant_mode,
              tenant_ids: payload.tenant_ids,
              acknowledge_danger: Boolean(payload.acknowledge_danger),
            }
          : {
              device_code: deviceCode,
              name: payload.name,
              description: payload.description,
              duration: payload.duration,
              preset: payload.preset,
              capabilities:
                payload.preset === "custom" ? payload.capabilities : [],
              project_grant_mode: payload.project_grant_mode,
              project_ids: payload.project_ids,
              tenant_grant_mode: payload.tenant_grant_mode,
              tenant_ids: payload.tenant_ids,
              acknowledge_danger: Boolean(payload.acknowledge_danger),
            },
      );
      const redirectTo = (response.data as { redirect_to?: string } | undefined)
        ?.redirect_to;
      if (redirectTo) {
        window.location.assign(redirectTo);
        return;
      }
      setDone(true);
    } catch (err) {
      message.error(errorText(err, text.errorFallback));
    } finally {
      setSubmitting(false);
    }
  };

  if (!deviceCode && !requestId) {
    return (
      <div className="console-page">
        <Alert
          type="error"
          showIcon
          title={text.missingMessage}
          description={text.missingDescription}
        />
      </div>
    );
  }

  if (done) {
    return (
      <div className="console-page">
        <Result
          status="success"
          title={text.successTitle}
          subTitle={
            requestId
              ? "Return to the MCP client. The access token stays on the server."
              : "Return to the terminal. The access token is delivered there once."
          }
        />
      </div>
    );
  }

  return (
    <div className="console-page">
      <CreateAccessTokenForm
        catalog={catalog}
        catalogLoading={catalogLoading}
        administrableProjects={administrableProjects}
        projectOptions={projectOptions}
        projectsLoading={administrableLoading || projectListLoading}
        isSubmitting={submitting}
        allowedPresets={text.allowedPresets}
        grantNote={text.grantNote}
        defaultName={
          userCode ? `${text.namePrefix} ${userCode}` : text.namePrefix
        }
        initialValues={accessRequest?.initialValues}
        highlightCapabilities={accessRequest?.missing}
        cardLabel={text.cardLabel}
        intro={
          <>
            <p className="approval-page__intro">
              {text.intro}
              {userCode ? (
                <>
                  {" "}
                  Check that this code matches the one in your terminal:
                  <strong className="approval-page__code">{userCode}</strong>
                </>
              ) : null}
            </p>
            {accessRequest && accessRequest.missing.length > 0 ? (
              <Alert
                className="approval-page__request"
                type="info"
                showIcon
                title={`${accessRequest.reason || "The CLI"} needs ${plural(accessRequest.missing.length, "more permission")}`}
                description={
                  <>
                    Your token has{" "}
                    {plural(accessRequest.had.length, "permission")}. Approving
                    adds{" "}
                    <strong>
                      {accessRequest.missing.map(capabilityName).join(", ")}
                    </strong>
                    , so the new token will have{" "}
                    {plural(
                      accessRequest.had.length + accessRequest.missing.length,
                      "permission",
                    )}
                    : the same ones plus the new one
                    {accessRequest.missing.length === 1 ? "" : "s"}, marked New
                    below. Nothing else changes.
                  </>
                }
              />
            ) : null}
          </>
        }
        submitLabel={text.submitLabel}
        onSubmit={approve}
      />
    </div>
  );
};

export default DeviceApprovalPage;
