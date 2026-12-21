import { useCallback, useEffect, useMemo, useState } from "react";
import { Button, Tabs, Tag, message } from "antd";
import { useQueryClient } from "@tanstack/react-query";
import { useCookies } from "react-cookie";
import FormDrawer from "../../../components/ui/FormDrawer";
import { useCompactShell } from "../../../components/mobile/useCompactShell";
import { LogicCodeEditor } from "./LogicCodeEditor";
import { FunctionTestPanel } from "./FunctionTestPanel";
import { FunctionDeploymentsPanel } from "./FunctionDeploymentsPanel";
import { FunctionSettingsForm } from "./FunctionSettingsForm";
import {
  deployProjectFunction,
  statusColor,
  statusLabel,
  upsertProjectFunction,
  type FunctionDeployStatus,
  type ProjectFunctionRow,
} from "../logicApi";
import { settingsKey, type EditorDraft } from "../draft";

const LOGIC_QUERY_KEY = ["logic", "projectFunctions"];

type Props = {
  open: boolean;
  draft: EditorDraft | null;
  projectId: string;
  onClose: () => void;
  onDraftChange: (patch: Partial<EditorDraft>) => void;
};

export function FunctionEditorDrawer({ open, draft, projectId, onClose, onDraftChange }: Props) {
  const compact = useCompactShell();
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [deploying, setDeploying] = useState(false);
  const [cookies] = useCookies(["temp_tenant_id"]);
  const [tenantId, setTenantId] = useState("");
  const [activeTab, setActiveTab] = useState("code");

  useEffect(() => {
    if (open) setActiveTab("code");
  }, [open, draft?.name]);

  // Default draft-test tenant from Console cookie without mutating it.
  useEffect(() => {
    if (!open) return;
    const fromCookie =
      typeof cookies.temp_tenant_id === "string" ? cookies.temp_tenant_id.trim() : "";
    if (fromCookie) {
      setTenantId(fromCookie);
    }
  }, [open, draft?.name, cookies.temp_tenant_id]);

  const codeChanged = !!draft && draft.source !== draft.baselineSource;
  const settingsChanged = !!draft && settingsKey(draft) !== draft.baselineSettings;
  const dirty = codeChanged || settingsChanged;

  const deployStatus: FunctionDeployStatus = useMemo(() => {
    if (!draft) return "never_deployed";
    if (!draft.activeRevisionId) return "never_deployed";
    if (codeChanged) return "draft_changes";
    return "deployed";
  }, [draft, codeChanged]);

  const saveDraft = useCallback(async () => {
    if (!draft) return;
    const trimmed = draft.name.trim();
    if (!trimmed) {
      message.error("Function name is required");
      return;
    }
    setSaving(true);
    try {
      const saved = await upsertProjectFunction({
        name: trimmed,
        description: draft.description,
        graphqlSchemaType: draft.graphqlExposure,
        runtime: draft.runtime,
        source: draft.source,
        update: draft.existsOnServer,
        capabilities: draft.capabilities,
      });
      onDraftChange({
        name: saved.name ?? trimmed,
        restSecret: saved.rest_api_secret_url_key ?? draft.restSecret,
        activeRevisionId: saved.active_revision_id,
        baselineSource: draft.source,
        baselineSettings: settingsKey(draft),
        isCreate: false,
        existsOnServer: true,
      });
      await queryClient.invalidateQueries({ queryKey: LOGIC_QUERY_KEY });
      message.success("Draft saved");
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }, [draft, onDraftChange, queryClient]);

  const deploy = useCallback(async () => {
    if (!draft) return;
    const trimmed = draft.name.trim();
    if (!trimmed) {
      message.error("Function name is required");
      return;
    }
    setDeploying(true);
    try {
      if (dirty || !draft.existsOnServer) {
        await upsertProjectFunction({
          name: trimmed,
          description: draft.description,
          graphqlSchemaType: draft.graphqlExposure,
          runtime: draft.runtime,
          source: draft.source,
          update: draft.existsOnServer,
          capabilities: draft.capabilities,
        });
      }
      const out = await deployProjectFunction(trimmed, draft.source);
      const fn = out.function as ProjectFunctionRow | undefined;
      onDraftChange({
        activeRevisionId: fn?.active_revision_id ?? out.revision?.id,
        restSecret: fn?.rest_api_secret_url_key ?? draft.restSecret,
        baselineSource: draft.source,
        baselineSettings: settingsKey(draft),
        existsOnServer: true,
        isCreate: false,
      });
      await queryClient.invalidateQueries({ queryKey: LOGIC_QUERY_KEY });
      await queryClient.invalidateQueries({
        queryKey: ["logic", "revisions", trimmed],
      });
      await queryClient.invalidateQueries({
        queryKey: ["logic", "deployments", trimmed],
      });
      message.success(`Deployed revision ${String(out.revision?.id ?? "").slice(0, 8)}…`);
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Deploy failed");
    } finally {
      setDeploying(false);
    }
  }, [draft, dirty, onDraftChange, queryClient]);

  if (!draft) return null;

  return (
    <FormDrawer
      open={open}
      onClose={onClose}
      dirty={dirty}
      saving={saving || deploying}
      width={1040}
      title={
        <span className="logic-title">
          {draft.isCreate ? "New function" : draft.name}
          <Tag color={statusColor(deployStatus)}>{statusLabel(deployStatus)}</Tag>
          {dirty ? <Tag color="orange">Unsaved</Tag> : null}
        </span>
      }
      description={
        draft.activeRevisionId ? `Live revision ${draft.activeRevisionId.slice(0, 8)}` : undefined
      }
      footer={
        <div className="form-drawer__footer">
          <Button loading={saving} disabled={deploying} onClick={saveDraft}>
            Save draft
          </Button>
          <Button type="primary" loading={deploying} disabled={saving} onClick={deploy}>
            Deploy
          </Button>
        </div>
      }
    >
      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        items={[
          {
            key: "code",
            label: "Code",
            children: (
              <LogicCodeEditor
                value={draft.source}
                onChange={(source) => onDraftChange({ source })}
                language="typescript"
                height={compact ? "360px" : "60vh"}
                ariaLabel="Function TypeScript source"
              />
            ),
          },
          {
            key: "test",
            label: "Test",
            children: (
              <FunctionTestPanel
                functionName={draft.name}
                source={draft.source}
                tenantId={tenantId}
                onTenantIdChange={setTenantId}
                saved={draft.existsOnServer}
              />
            ),
          },
          {
            key: "deployments",
            label: "Deployments",
            children: (
              <FunctionDeploymentsPanel
                functionName={draft.name}
                activeRevisionId={draft.activeRevisionId}
                enabled={open && draft.existsOnServer}
              />
            ),
          },
          {
            key: "settings",
            label: "Settings",
            children: (
              <FunctionSettingsForm
                projectId={projectId}
                name={draft.name}
                isCreate={draft.isCreate}
                onNameChange={(name) => onDraftChange({ name })}
                graphqlExposure={draft.graphqlExposure}
                onGraphqlExposureChange={(graphqlExposure) => onDraftChange({ graphqlExposure })}
                runtime={draft.runtime}
                onRuntimeChange={(runtime) => onDraftChange({ runtime })}
                capabilities={draft.capabilities}
                onCapabilitiesChange={(capabilities) => onDraftChange({ capabilities })}
                restSecret={draft.restSecret}
                description={draft.description}
                onDescriptionChange={(description) => onDraftChange({ description })}
              />
            ),
          },
        ]}
      />
    </FormDrawer>
  );
}
