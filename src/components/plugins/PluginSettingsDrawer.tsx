import React, { useEffect, useMemo, useState } from "react";
import {
  Typography,
  Badge,
  Button,
  Drawer,
  Alert,
  message,
  Input,
  Divider,
  Select,
  Space,
  Empty,
  Tabs,
} from "antd";
import {
  useUpsertPluginDetailsMutation,
  useGetSystemPluginsQuery,
  Plugin_Activation_Type_Enum,
  type PluginConfigEnvVarsPayload,
} from "../../generated_gql/tanstack-query";
import type { PluginDetailsRow } from "./pluginTypes";
import { isProjectPluginActivated } from "./pluginActivation";
import { Eye, EyeOff, Plus } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { getRestUrl } from "../../constants/api";
import { mergePluginEnvVars } from "../../plugins/envDefaults";
import { useQueryClient } from "@tanstack/react-query";
import { refreshPluginRegistry } from "../../plugins/queries";
import pluginRegistry from "../../plugins/PluginRegistry";
import ContributionBadges from "./ContributionBadges";
import PluginEventsPanel from "./PluginEventsPanel";
import {
  matchEventPattern,
  usePluginEventFailureCounts,
  usePluginEvents,
  usePluginEventTypes,
} from "./pluginEventsApi";

/** Settings whose value is a comma-separated list of event types or families. */
const isEventFilterKey = (key: string) => /(^|_)EVENTS$/.test(key);

const { Title, Text } = Typography;

const formatLoadStatus = (status: string | null | undefined) => {
  if (!status) return "—";
  return String(status)
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
};

export type PluginSettingsDrawerVariant = "system" | "project";

export interface PluginSettingsDrawerProps {
  open: boolean;
  onClose: () => void;
  selectedPlugin: PluginDetailsRow | null;
  variant: PluginSettingsDrawerVariant;
  onAfterMutation?: () => void | Promise<void>;
}

const PluginSettingsDrawer: React.FC<PluginSettingsDrawerProps> = ({
  open,
  onClose,
  selectedPlugin,
  variant,
  onAfterMutation,
}) => {
  const [envVarsVisible, setEnvVarsVisible] = useState<Record<string, boolean>>(
    {}
  );
  const [envVarsValues, setEnvVarsValues] = useState<
    Record<string, { key: string; value: string }>
  >({});
  const { mutateAsync: upsertPluginDetails, isPending: saving } =
    useUpsertPluginDetailsMutation();
  const [toggling, setToggling] = useState(false);
  const activated = selectedPlugin
    ? isProjectPluginActivated(selectedPlugin)
    : false;
  const [newEnvKey, setNewEnvKey] = useState("");
  const { decodeTokenData } = useAuth();
  const projectId = decodeTokenData()?.project_id ?? "";
  const queryClient = useQueryClient();
  const { data: systemPluginsData } = useGetSystemPluginsQuery(
    { limit: 100, page: 1 },
    { enabled: open && !!selectedPlugin?.id },
  );

  useEffect(() => {
    if (!open || !selectedPlugin) {
      setEnvVarsVisible({});
      setEnvVarsValues({});
      setNewEnvKey("");
      return;
    }
    const yamlTemplates =
      (systemPluginsData?.getSystemPlugins ?? []).find(
        (row) => row?.id === selectedPlugin.id,
      )?.env_vars ?? [];
    const merged = mergePluginEnvVars(
      selectedPlugin.id,
      selectedPlugin.env_vars,
      yamlTemplates,
    );
    const initialVisibility: Record<string, boolean> = {};
    const initialValues: Record<string, { key: string; value: string }> = {};
    merged.forEach((envVar) => {
      initialVisibility[envVar.key] = false;
      initialValues[envVar.key] = {
        key: envVar.key,
        value: envVar.value || "",
      };
    });
    setEnvVarsVisible(initialVisibility);
    setEnvVarsValues(initialValues);
  }, [open, selectedPlugin, systemPluginsData]);

  const [tab, setTab] = useState<"settings" | "events">("settings");
  useEffect(() => {
    if (!open) setTab("settings");
  }, [open, selectedPlugin?.id]);
  const eventsProjectId = variant === "project" ? projectId : "";
  const { data: eventCounts } = usePluginEventFailureCounts(open ? eventsProjectId : "");
  const listensToEvents = Boolean(
    selectedPlugin?.id && eventCounts && selectedPlugin.id in eventCounts,
  );
  const failedEvents = (selectedPlugin?.id && eventCounts?.[selectedPlugin.id]) || 0;
  const { data: eventsInfo } = usePluginEvents(
    eventsProjectId,
    selectedPlugin?.id ?? undefined,
    open && listensToEvents,
  );
  const { data: eventTypes } = usePluginEventTypes(open && listensToEvents);
  const eventFilterOptions = useMemo(() => {
    const patterns = (eventsInfo?.listens_to ?? []).map((l) => l.pattern);
    if (patterns.length === 0) return [];
    const families = patterns
      .filter((p) => p.endsWith(".*"))
      .map((p) => ({ value: p, label: `${p} (all of them)` }));
    const exact = (eventTypes ?? [])
      .filter((t) => patterns.some((p) => matchEventPattern(p, t.name)))
      .map((t) => ({ value: t.name, label: t.description ? `${t.name} — ${t.description}` : t.name }));
    return [...families, ...exact];
  }, [eventsInfo, eventTypes]);

  const toggleEnvVarVisibility = (key: string) => {
    setEnvVarsVisible((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const updateEnvVarValue = (key: string, value: string) => {
    setEnvVarsValues((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        value,
      },
    }));
  };

  const addEnvVar = () => {
    const key = newEnvKey.trim();
    if (!key || envVarsValues[key]) {
      return;
    }
    setEnvVarsValues((prev) => ({
      ...prev,
      [key]: { key, value: "" },
    }));
    setEnvVarsVisible((prev) => ({ ...prev, [key]: false }));
    setNewEnvKey("");
  };

  const handleSaveSettings = async () => {
    if (!selectedPlugin?.id) return;

    try {
      const envVarsPayload: PluginConfigEnvVarsPayload[] = Object.values(
        envVarsValues
      ).map((envVar) => ({
        key: envVar.key,
        value: envVar.value,
      }));

      await upsertPluginDetails({
        id: selectedPlugin.id,
        env_vars: envVarsPayload,
      });

      message.success("Plugin settings updated successfully");
      await refreshPluginRegistry(queryClient, projectId);
      await onAfterMutation?.();
      onClose();
    } catch (error) {
      console.error("Failed to update plugin settings:", error);
      message.error("Failed to update plugin settings");
    }
  };

  const setActivation = async (turnOn: boolean) => {
    if (!selectedPlugin?.id || turnOn === activated) return;
    setToggling(true);
    try {
      await upsertPluginDetails({
        id: selectedPlugin.id,
        enable: turnOn,
        activate_status: turnOn
          ? Plugin_Activation_Type_Enum.Activated
          : Plugin_Activation_Type_Enum.Deactivated,
      });
      message.success(turnOn ? "Plugin activated" : "Plugin deactivated");
      await refreshPluginRegistry(queryClient, projectId);
      await onAfterMutation?.();
      onClose();
    } catch (error) {
      console.error("Failed to change plugin activation:", error);
      message.error(
        turnOn ? "Failed to activate plugin" : "Failed to deactivate plugin",
      );
    } finally {
      setToggling(false);
    }
  };

  const settingsBody = selectedPlugin ? (
    <div>
      <Alert
        message="Plugin Configuration"
        description="Per-project env vars. Saved on this project, used for GraphQL/REST calls. Keys come from the plugin config.yml. Open a project first — Administrator Install does not activate the plugin."
        type="info"
        showIcon
        style={{ marginBottom: "24px" }}
      />

      {selectedPlugin.id === "hc-stripe-plugin" && projectId ? (
        <Alert
          message="Stripe webhook URL"
          description={
            <Text copyable style={{ fontSize: 13 }}>
              {getRestUrl(
                `/plugin/hc-stripe-plugin/webhook?project_id=${encodeURIComponent(projectId)}`,
              )}
            </Text>
          }
          type="success"
          showIcon
          style={{ marginBottom: "24px" }}
        />
      ) : null}

      {selectedPlugin.id === "hc-discord-plugin" ? (
        <Alert
          message="Discord events"
          description="Set DISCORD_WEBHOOK_URL, then pick the events to post in DISCORD_EVENTS. Leave it empty to post every event the plugin listens to."
          type="success"
          showIcon
          style={{ marginBottom: "24px" }}
        />
      ) : null}

      {variant === "project" && (
        <Space
          direction="vertical"
          style={{ width: "100%", marginBottom: "24px" }}
          size="middle"
        >
          <Space wrap>
            <Button
              type="primary"
              onClick={() => void setActivation(true)}
              loading={toggling && !activated}
              disabled={activated || toggling}
            >
              Activate
            </Button>
            <Button
              onClick={() => void setActivation(false)}
              loading={toggling && activated}
              disabled={!activated || toggling}
            >
              Deactivate
            </Button>
          </Space>
        </Space>
      )}

      <div style={{ marginBottom: "24px" }}>
        <Title level={5} style={{ marginBottom: "16px" }}>
          Plugin Details
        </Title>

        <Divider style={{ margin: "12px 0" }} />

        <div style={{ marginBottom: "12px" }}>
          <Text strong>Plugin ID:</Text>
          <br />
          <Text code style={{ fontSize: "13px" }}>
            {selectedPlugin.id}
          </Text>
        </div>
        <div style={{ marginBottom: "12px" }}>
          <ContributionBadges
            contributions={
              pluginRegistry.getPlugin(selectedPlugin.id ?? "")?.config
                .contributions
            }
          />
        </div>

        <div style={{ marginBottom: "12px" }}>
          <Text strong>Load status:</Text>
          <br />
          <Text style={{ fontSize: "13px" }}>
            {formatLoadStatus(selectedPlugin.load_status ?? undefined)}
          </Text>
        </div>

        {selectedPlugin.description && (
          <div style={{ marginBottom: "12px" }}>
            <Text strong>Description:</Text>
            <br />
            <Text style={{ fontSize: "13px" }}>
              {selectedPlugin.description}
            </Text>
          </div>
        )}

        {selectedPlugin.version && (
          <div style={{ marginBottom: "12px" }}>
            <Text strong>Version:</Text>
            <br />
            <Text style={{ fontSize: "13px" }}>
              {selectedPlugin.version}
            </Text>
          </div>
        )}

        {selectedPlugin.author && (
          <div style={{ marginBottom: "12px" }}>
            <Text strong>Author:</Text>
            <br />
            <Text style={{ fontSize: "13px" }}>
              {selectedPlugin.author}
            </Text>
          </div>
        )}
      </div>

      <Divider />

      <div>
        <Title level={5} style={{ marginBottom: "16px" }}>
          Environment Variables
        </Title>

        <Space.Compact style={{ width: "100%", marginBottom: 16 }}>
          <Input
            value={newEnvKey}
            onChange={(e) => setNewEnvKey(e.target.value)}
            onPressEnter={addEnvVar}
            placeholder="Add variable name"
            aria-label="New environment variable name"
          />
          <Button
            icon={<Plus size={16} strokeWidth={1.75} />}
            onClick={addEnvVar}
            disabled={!newEnvKey.trim()}
          >
            Add
          </Button>
        </Space.Compact>

        {Object.keys(envVarsValues).length > 0 ? (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "12px",
            }}
          >
            {Object.values(envVarsValues).map((envVar) => {
              if (!envVar?.key) return null;
              const isVisible = envVarsVisible[envVar.key] || false;
              const currentValue = envVar.value ?? "";

              return (
                <div
                  key={envVar.key}
                  style={{
                    padding: "12px",
                    border: "1px solid #d9d9d9",
                    borderRadius: "4px",
                    backgroundColor: "#fafafa",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: "8px",
                    }}
                  >
                    <Text strong style={{ fontSize: "13px" }}>
                      {envVar.key}
                    </Text>
                    <Button
                      type="text"
                      size="small"
                      icon={
                        isVisible ? (
                          <EyeOff size={16} strokeWidth={1.75} />
                        ) : (
                          <Eye size={16} strokeWidth={1.75} />
                        )
                      }
                      onClick={() => toggleEnvVarVisibility(envVar.key!)}
                    >
                      {isVisible ? "Hide" : "Show"}
                    </Button>
                  </div>
                  {listensToEvents && isEventFilterKey(envVar.key) ? (
                    <Select
                      mode="tags"
                      allowClear
                      style={{ width: "100%" }}
                      placeholder="Every event the plugin listens to"
                      value={currentValue
                        .split(",")
                        .map((v) => v.trim())
                        .filter(Boolean)}
                      onChange={(vals: string[]) =>
                        updateEnvVarValue(envVar.key!, vals.join(","))
                      }
                      options={eventFilterOptions}
                      optionFilterProp="label"
                      tokenSeparators={[","]}
                      aria-label={envVar.key}
                    />
                  ) : (
                    <Input
                      type={isVisible ? "text" : "password"}
                      value={currentValue}
                      onChange={(e) =>
                        updateEnvVarValue(envVar.key!, e.target.value)
                      }
                      placeholder="Enter value"
                      style={{ fontSize: "13px" }}
                    />
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <Text type="secondary" style={{ fontSize: "13px" }}>
            No keys in plugin config.yml yet. Add a variable name above.
          </Text>
        )}
      </div>
    </div>
  ) : null;

  return (
    <Drawer
      title={
        selectedPlugin
          ? `${selectedPlugin.title || selectedPlugin.id} Settings`
          : "Plugin Settings"
      }
      placement="right"
      width={listensToEvents ? 620 : 500}
      closable
      onClose={onClose}
      open={open}
      footer={
        selectedPlugin && tab === "settings" ? (
          <div
            style={{
              display: "flex",
              gap: "8px",
              justifyContent: "flex-end",
            }}
          >
            <Button onClick={onClose}>Cancel</Button>
            <Button
              type="primary"
              onClick={handleSaveSettings}
              loading={saving}
            >
              Save Settings
            </Button>
          </div>
        ) : null
      }
    >
      {selectedPlugin ? (
        listensToEvents && variant === "project" ? (
          <Tabs
            activeKey={tab}
            onChange={(k) => setTab(k as "settings" | "events")}
            items={[
              { key: "settings", label: "Settings", children: settingsBody },
              {
                key: "events",
                label: (
                  <span>
                    Events{" "}
                    {failedEvents > 0 ? (
                      <Badge count={failedEvents} size="small" title={`${failedEvents} failed deliveries`} />
                    ) : null}
                  </span>
                ),
                children: (
                  <PluginEventsPanel
                    pluginId={selectedPlugin.id ?? ""}
                    projectId={eventsProjectId}
                    activated={activated}
                  />
                ),
              },
            ]}
          />
        ) : (
          settingsBody
        )
      ) : (
        <Empty description="No plugin selected" />
      )}
    </Drawer>
  );
};

export default PluginSettingsDrawer;
